import { isPlatformBrowser } from '@angular/common';
import { computed, inject, PLATFORM_ID } from '@angular/core';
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
import {
  AppNotification,
  NotificationType,
} from '../../features/setting/model';
import { SpiderJobStatus } from '../../features/spider/model/spider-job.model';
import { SnackbarService } from '../services/snackbar.service';
import {
  NOTIFICATION_SEEN_TIME_STORAGE_KEY,
  NotificationState,
} from '../model/notification-state.model';
import { NotificationService } from '../../features/setting/services/notification.service';
import { SpiderJobStore } from './spider-job.store';

/** 與後端 /notification/all 的上限一致 */
const MAX_NOTIFICATIONS = 200;
/** 串流被關閉（非自動重連的情況）後重新建立連線的間隔 */
const STREAM_RETRY_DELAY_MS = 10_000;
/** 徽章最多顯示的數字，超過顯示為 N+ */
const BADGE_MAX = 9;

const initialState: NotificationState = {
  list: [],
  unreadCount: 0,
  seenTime: null,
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
    spiderJobStore: inject(SpiderJobStore),
    snackbarService: inject(SnackbarService),
    isBrowser: isPlatformBrowser(inject(PLATFORM_ID)),
  })),
  withComputed(({ list, unreadCount, seenTime }) => {
    /** 徽章數：開啟過選單後只計算之後新增或更新的未讀通知，不影響後端已讀狀態 */
    const badgeCount = computed(() => {
      const seen = seenTime();
      if (seen === null) {
        return unreadCount();
      }
      return list().filter(n => !n.readTime && n.updatedTime > seen).length;
    });
    return {
      badgeCount,
      badgeText: computed(() => {
        const count = badgeCount();
        return count > BADGE_MAX ? `${BADGE_MAX}+` : `${count}`;
      }),
    };
  }),
  withMethods(
    ({
      notificationService,
      spiderJobStore,
      snackbarService,
      isBrowser,
      ...store
    }) => {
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
      // 同一則通知可能因更新再次推送，記錄已提示過的 id 避免重複顯示
      const announcedJobNotifications = new Set<string>();
      /**
       * 爬蟲任務結束時以 snackbar 提示結果；params.status 為最終狀態，message 為後端組好的結果文字。
       * 只處理 SSE 即時推送的未讀通知，重連時重新載入的清單不會重複提示。
       */
      const announceSpiderJobFinished = (list: AppNotification[]) => {
        list
          .filter(
            n =>
              n.type === NotificationType.SPIDER_JOB_FINISHED &&
              !n.readTime &&
              !announcedJobNotifications.has(n.notificationId)
          )
          .forEach(n => {
            announcedJobNotifications.add(n.notificationId);
            if (n.params?.['status'] === SpiderJobStatus.FAILED) {
              snackbarService.openErrorSnackbar(n.message);
            } else {
              snackbarService.openSnackBar(n.message);
            }
          });
      };

      return {
        refresh,
        /** 開啟通知選單時清除徽章，記錄於 localStorage，不標成已讀 */
        markBadgeSeen: () => {
          const seenTime = store.list()[0]?.updatedTime ?? '';
          patchState(store, { seenTime });
          if (isBrowser) {
            localStorage.setItem(NOTIFICATION_SEEN_TIME_STORAGE_KEY, seenTime);
          }
        },
        /**
         * 先連 SSE，於 open（首次連線與每次重連成功）時重新取得資料，
         * 補回斷線期間未收到的通知與進行中的爬蟲任務。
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
                spiderJobStore.loadActive();
                return;
              }
              if (event.kind === 'spider-job') {
                spiderJobStore.setActiveJobs(event.list);
                return;
              }
              if (event.kind === 'spider-job-progress') {
                spiderJobStore.setProgress(event.progress);
                return;
              }
              announceSpiderJobFinished(event.list);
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
    }
  ),
  withHooks({
    onInit(store) {
      // 還原上次開啟選單的時間，重新整理後已看過的通知不再顯示徽章
      if (store.isBrowser) {
        patchState(store, {
          seenTime: localStorage.getItem(NOTIFICATION_SEEN_TIME_STORAGE_KEY),
        });
      }
      store.connect();
    },
  })
);
