import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, EMPTY, pipe, Subject, switchMap, tap } from 'rxjs';
import {
  SpiderJob,
  SpiderJobProgress,
} from '../../features/spider/model/spider-job.model';
import { SpiderJobService } from '../../features/spider/services/spider-job.service';
import { SpiderJobState } from '../model/spider-job-state.model';

const initialState: SpiderJobState = {
  activeJobs: [],
  progressByJobId: {},
};

/**
 * 爬蟲背景任務狀態。
 * SSE 連線由 NotificationStore 管理：連線（含重連）時呼叫 loadActive，
 * 收到 spider-job 事件時呼叫 setActiveJobs 整份取代，收到 spider-job-progress 事件時呼叫 setProgress。
 */
export const SpiderJobStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withProps(() => {
    const jobEnded = new Subject<SpiderJob>();
    return {
      spiderJobService: inject(SpiderJobService),
      _jobEnded: jobEnded,
      /**
       * 任務從進行中清單消失（結束）時發出，內容為最後一次看到的任務資料，
       * status 不代表最終結果；頁面依 lockKeys 判斷是否重新查詢資料。
       */
      jobEnded$: jobEnded.asObservable(),
    };
  }),
  withComputed(({ activeJobs }) => ({
    lockedKeys: computed(
      () => new Set(activeJobs().flatMap(job => job.lockKeys))
    ),
    hasActiveJobs: computed(() => activeJobs().length > 0),
  })),
  withMethods(({ spiderJobService, _jobEnded, ...store }) => {
    const setActiveJobs = (activeJobs: SpiderJob[]) => {
      const ids = new Set(activeJobs.map(job => job.jobId));
      const ended = store.activeJobs().filter(job => !ids.has(job.jobId));
      // 只保留進行中任務的進度；完整清單的進度至少與先前收到的一樣新，有帶進度時優先使用
      const previous = store.progressByJobId();
      const progressByJobId: Record<string, SpiderJobProgress> = {};
      for (const job of activeJobs) {
        const progress = job.progress ?? previous[job.jobId];
        if (progress) {
          progressByJobId[job.jobId] = progress;
        }
      }
      patchState(store, { activeJobs, progressByJobId });
      ended.forEach(job => _jobEnded.next(job));
    };
    return {
      setActiveJobs,
      /** 只更新進行中任務的進度，忽略已結束或未知的任務，避免殘留進度 */
      setProgress(progress: SpiderJobProgress): void {
        if (!store.activeJobs().some(job => job.jobId === progress.jobId)) {
          return;
        }
        patchState(store, state => ({
          progressByJobId: {
            ...state.progressByJobId,
            [progress.jobId]: progress,
          },
        }));
      },
      /** 任一鎖出現在進行中任務的 lockKeys 即視為被佔用 */
      isLocked(lockKeys: readonly string[]): boolean {
        const locked = store.lockedKeys();
        return lockKeys.some(key => locked.has(key));
      },
      /** 取得佔用指定鎖的進行中任務 */
      findJob(lockKey: string): SpiderJob | undefined {
        return store.activeJobs().find(job => job.lockKeys.includes(lockKey));
      },
      // 錯誤訊息由 errorInterceptor 統一顯示，這裡只吞掉錯誤避免 rxMethod 中斷
      loadActive: rxMethod<void>(
        pipe(
          switchMap(() =>
            spiderJobService.getActive().pipe(
              tap(setActiveJobs),
              catchError(() => EMPTY)
            )
          )
        )
      ),
    };
  })
);
