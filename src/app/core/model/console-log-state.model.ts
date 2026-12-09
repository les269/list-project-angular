import { ConsoleLogLine, ConsoleLogTO } from '../../features/setting/model';

/** 畫面上的行與目前最後一筆 seq，合併 log 時一起更新 */
export interface ConsoleLogLines {
  /** 畫面上的行，依 seq 由小到大，超過上限時移除最舊的行 */
  lines: ConsoleLogLine[];
  /** 目前收到的最後一筆 seq；清空畫面時保留，後端重啟時歸 0 */
  lastSeq: number;
}

/** ConsoleLogStore 的狀態 */
export interface ConsoleLogState extends ConsoleLogLines {
  /** 是否正在以 recent 補抓，期間收到的 SSE 事件先放進 pending */
  syncing: boolean;
  /** 補抓期間收到的 SSE 事件，補抓完成後依同樣規則合併 */
  pending: ConsoleLogTO[];
}
