import {
  SpiderJob,
  SpiderJobProgress,
} from '../../spider/model/spider-job.model';

/** 通知類型 */
export enum NotificationType {
  CHALLENGE_REQUIRED = 'CHALLENGE_REQUIRED',
  /** 爬蟲背景任務結束；params 含 jobId、jobType、status 與任務參數 */
  SPIDER_JOB_FINISHED = 'SPIDER_JOB_FINISHED',
}

/** 通知嚴重程度 */
export enum NotificationSeverity {
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
}

/** 嚴重程度對應的 Material icon；以 string 為 key 方便 template 中以 any 型別索引 */
export const NOTIFICATION_SEVERITY_ICON: Readonly<Record<string, string>> = {
  [NotificationSeverity.INFO]: 'info',
  [NotificationSeverity.WARN]: 'warning',
  [NotificationSeverity.ERROR]: 'error',
};

/**
 * 後端 NotificationTO。
 * 時間欄位為後端回傳帶 Z 的 UTC 時間點（例如 2026-12-05T07:35:50.123456Z），顯示時以系統時區換算；
 * 呼叫 read-all 的 before 參數時需直接帶原始字串，不可轉成 Date 再 toISOString()（會遺失微秒）。
 */
export interface AppNotification {
  notificationId: string;
  type: NotificationType;
  severity: NotificationSeverity;
  message: string;
  params: Record<string, unknown> | null;
  dedupKey: string;
  /** 未讀期間累計發生次數；標成已讀後歸 0 */
  occurrenceCount: number;
  readTime: string | null;
  createdTime: string;
  updatedTime: string;
}

/**
 * SSE 串流事件：open 於首次連線與每次重連成功時觸發；
 * spider-job 為目前所有進行中任務的完整清單，收到後整份取代本地狀態；
 * spider-job-progress 為單一執行中任務的處理進度。
 */
export type NotificationStreamEvent =
  | { kind: 'open' }
  | { kind: 'notification'; list: AppNotification[] }
  | { kind: 'spider-job'; list: SpiderJob[] }
  | { kind: 'spider-job-progress'; progress: SpiderJobProgress };
