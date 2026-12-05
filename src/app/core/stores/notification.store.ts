import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import {
  catchError,
  EMPTY,
  exhaustMap,
  finalize,
  mergeMap,
  pipe,
  retry,
  switchMap,
  tap,
} from 'rxjs';
import { AppNotification } from '../../features/setting/model';
import { NotificationService } from '../../features/setting/services/notification.service';

/** 與後端 /notification/all 的上限一致 */
const MAX_NOTIFICATIONS = 200;
/** 串流被關閉（非自動重連的情況）後重新建立連線的間隔 */
const STREAM_RETRY_DELAY_MS = 10_000;
/** 徽章最多顯示的數字，超過顯示為 N+ */
const BADGE_MAX = 9;

interface NotificationState {
  /** 依 updatedTime 由新到舊 */
  list: AppNotification[];
  unreadCount: number;
  isLoading: boolean;
}

const initialState: NotificationState = {
  list: [],
  unreadCount: 0,
  isLoading: false,
};

/** 以 notificationId 取代既有通知並移到最前面 */
function upsertNotifications(
  list: AppNotification[],
  incoming: AppNotification[]
): AppNotification[] {
  const ids = new Set(incoming.map(n => n.notificationId));
  const sorted = [...incoming].sort((a, b) =>
    b.updatedTime.localeCompare(a.updatedTime)
  );
  return [...sorted, ...list.filter(n => !ids.has(n.notificationId))].slice(
    0,
    MAX_NOTIFICATIONS
  );
}

export const NotificationStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withProps(() => ({
    notificationService: inject(NotificationService),
  })),
  withComputed(({ unreadCount }) => ({
    badgeText: computed(() => {
      const count = unreadCount();
      return count > BADGE_MAX ? `${BADGE_MAX}+` : `${count}`;
    }),
  })),
  withMethods(({ notificationService, ...store }) => {
    // 錯誤訊息由 errorInterceptor 統一顯示，這裡只吞掉錯誤避免 rxMethod 中斷
    const loadAll = rxMethod<void>(
      pipe(
        tap(() => patchState(store, { isLoading: true })),
        switchMap(() =>
          notificationService.getAll().pipe(
            tap(list => patchState(store, { list })),
            catchError(() => EMPTY),
            finalize(() => patchState(store, { isLoading: false }))
          )
        )
      )
    );
    // 未讀數以後端為準，不在前端自行累加
    const loadUnreadCount = rxMethod<void>(
      pipe(
        switchMap(() =>
          notificationService.getUnreadCount().pipe(
            tap(unreadCount => patchState(store, { unreadCount })),
            catchError(() => EMPTY)
          )
        )
      )
    );
    const refresh = () => {
      loadAll();
      loadUnreadCount();
    };

    return {
      refresh,
      /**
       * 先連 SSE，於 open（首次連線與每次重連成功）時重新取得資料，
       * 補回斷線期間未收到的通知。
       */
      connect: rxMethod<void>(
        pipe(
          switchMap(() =>
            notificationService
              .stream()
              .pipe(retry({ delay: STREAM_RETRY_DELAY_MS }))
          ),
          tap(event => {
            if (event.kind === 'open') {
              refresh();
              return;
            }
            patchState(store, state => ({
              list: upsertNotifications(state.list, event.list),
            }));
            loadUnreadCount();
          })
        )
      ),
      markRead: rxMethod<string>(
        pipe(
          mergeMap(notificationId =>
            notificationService.read([notificationId]).pipe(
              tap(() => refresh()),
              catchError(() => EMPTY)
            )
          )
        )
      ),
      /** 以目前最新一筆的 updatedTime 為界，避免把尚未載入的新通知一起標成已讀 */
      markAllRead: rxMethod<void>(
        pipe(
          exhaustMap(() => {
            const before = store.list()[0]?.updatedTime;
            if (!before) {
              return EMPTY;
            }
            return notificationService.readAll(before).pipe(
              tap(() => refresh()),
              catchError(() => EMPTY)
            );
          })
        )
      ),
    };
  }),
  withHooks({
    onInit(store) {
      store.connect();
    },
  })
);
