import { AppNotification } from '../../features/setting/model';

/** NotificationStore 的狀態 */
export interface NotificationState {
  /** 依 updatedTime 由新到舊 */
  list: AppNotification[];
  unreadCount: number;
  /**
   * 上次開啟通知選單時最新一筆的 updatedTime，保存於 localStorage，不影響後端已讀狀態；
   * null 表示尚未開啟過，徽章以後端未讀數為準
   */
  seenTime: string | null;
  isLoading: boolean;
}

/** localStorage 中保存通知徽章已看過時間的 key */
export const NOTIFICATION_SEEN_TIME_STORAGE_KEY = 'notificationSeenTime';
