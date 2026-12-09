import { inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withHooks,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { retry, Subscription } from 'rxjs';
import {
  ConsoleLogStreamEvent,
  ConsoleLogTO,
} from '../../features/setting/model';
import { ConsoleLogService } from '../../features/setting/services/console-log.service';
import {
  ConsoleLogLines,
  ConsoleLogState,
} from '../model/console-log-state.model';

/** 畫面最多保留的行數，超過時移除最舊的行 */
export const MAX_CONSOLE_LOG_LINES = 5000;
/** 串流被關閉（非自動重連的情況）後重新建立連線的間隔 */
const STREAM_RETRY_DELAY_MS = 10_000;

const EMPTY_LINES: ConsoleLogLines = { lines: [], lastSeq: 0 };

const initialState: ConsoleLogState = {
  ...EMPTY_LINES,
  syncing: false,
  pending: [],
};

/**
 * 附加 seq 大於 lastSeq 的行。
 * SSE 與 recent 的內容可能重疊，以 seq 去除重複；
 * 第一筆新行與 lastSeq 不連續時，代表中間內容已不在後端緩衝中，先插入一行提示。
 */
function appendLogs(
  current: ConsoleLogLines,
  incoming: ConsoleLogTO[]
): ConsoleLogLines {
  const fresh = incoming.filter(log => log.seq > current.lastSeq);
  if (fresh.length === 0) {
    return current;
  }

  const lines = [...current.lines];
  const firstSeq = fresh[0].seq;
  const hasGap = current.lastSeq > 0 && firstSeq > current.lastSeq + 1;
  if (hasGap) {
    lines.push({
      kind: 'gap',
      key: `gap-${firstSeq}`,
      fromSeq: current.lastSeq + 1,
      toSeq: firstSeq - 1,
    });
  }
  for (const log of fresh) {
    lines.push({ kind: 'log', key: `log-${log.seq}`, log });
  }

  return {
    lines: lines.slice(-MAX_CONSOLE_LOG_LINES),
    lastSeq: fresh[fresh.length - 1].seq,
  };
}

/** 後端重啟後 seq 從 1 重新開始：recent 為空，或最後一筆比目前的 lastSeq 小 */
function isBackendRestarted(recent: ConsoleLogTO[], lastSeq: number): boolean {
  const last = recent[recent.length - 1];
  return !last || last.seq < lastSeq;
}

/** 合併 recent：後端重啟過就整份取代，否則接在目前內容後面 */
function mergeRecent(
  current: ConsoleLogLines,
  recent: ConsoleLogTO[]
): ConsoleLogLines {
  return isBackendRestarted(recent, current.lastSeq)
    ? appendLogs(EMPTY_LINES, recent)
    : appendLogs(current, recent);
}

/**
 * 主控台 log 狀態。
 * 流程：activate 連上 /console-log/stream → 每次連線（含重連）成功就以 recent 補抓
 * → 補抓期間的 SSE 事件先暫存，補抓完成後一起合併 → deactivate 關閉連線。
 */
export const ConsoleLogStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withProps(() => ({
    consoleLogService: inject(ConsoleLogService),
  })),
  withMethods(({ consoleLogService, ...store }) => {
    let connection: Subscription | null = null;
    let recentRequest: Subscription | null = null;

    // ── 連線 ──
    const activate = () => {
      if (connection) {
        return;
      }
      connection = consoleLogService
        .stream()
        .pipe(retry({ delay: STREAM_RETRY_DELAY_MS }))
        .subscribe(onStreamEvent);
    };

    const deactivate = () => {
      connection?.unsubscribe();
      connection = null;
      recentRequest?.unsubscribe();
      recentRequest = null;
      patchState(store, { syncing: false, pending: [] });
    };

    const onStreamEvent = (event: ConsoleLogStreamEvent) => {
      if (event.kind === 'open') {
        startSync();
      } else {
        receive(event.list);
      }
    };

    // ── 補抓 ──
    const startSync = () => {
      // 補抓途中又重連時，以新的一次為準
      recentRequest?.unsubscribe();
      patchState(store, { syncing: true, pending: [] });
      recentRequest = consoleLogService.getRecent().subscribe({
        next: recent => finishSync(recent),
        // 錯誤訊息由 errorInterceptor 統一顯示；失敗時仍合併暫存的事件，避免畫面停住
        error: () => finishSync(null),
      });
    };

    const finishSync = (recent: ConsoleLogTO[] | null) => {
      patchState(store, state => {
        const merged = recent ? mergeRecent(state, recent) : state;
        return {
          ...appendLogs(merged, state.pending),
          syncing: false,
          pending: [],
        };
      });
    };

    // ── 接收 SSE ──
    const receive = (list: ConsoleLogTO[]) => {
      if (store.syncing()) {
        patchState(store, state => ({ pending: [...state.pending, ...list] }));
      } else {
        patchState(store, state => appendLogs(state, list));
      }
    };

    return {
      /** 主控台頁面開啟時呼叫：連上 SSE 串流，連線成功後補抓 */
      activate,
      /** 主控台頁面關閉時呼叫：關閉串流並取消補抓；已收到的行保留到下次開啟 */
      deactivate,
      /** 只清畫面，保留 lastSeq，避免重連後又把舊內容載回來 */
      clear(): void {
        patchState(store, { lines: [] });
      },
    };
  }),
  withHooks({
    onDestroy(store) {
      store.deactivate();
    },
  })
);
