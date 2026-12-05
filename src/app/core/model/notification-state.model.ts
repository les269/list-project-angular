import { AppNotification } from '../../features/setting/model';

/** NotificationStore 的狀態 */
export interface NotificationState {
  /** 依 updatedTime 由新到舊 */
  list: AppNotification[];
  unreadCount: number;
  isLoading: boolean;
}
