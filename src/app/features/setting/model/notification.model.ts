/** 通知類型 */
export enum NotificationType {
  CF_CHALLENGE_REQUIRED = 'CF_CHALLENGE_REQUIRED',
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
 * 時間欄位為後端回傳的不帶時區 ISO 字串（例如 2026-12-05T15:35:50.123456），
 * 呼叫 read-all 的 before 參數時需直接帶原始字串，不可轉成 Date 再 toISOString()。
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

/** SSE 串流事件：open 於首次連線與每次重連成功時觸發 */
export type NotificationStreamEvent =
  | { kind: 'open' }
  | { kind: 'notification'; list: AppNotification[] };
