/** 後端 log 等級 */
export enum ConsoleLogLevel {
  TRACE = 'TRACE',
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
}

/**
 * 後端 ConsoleLogTO：終端機輸出的一行 log。
 * seq 從 1 開始遞增，後端重啟後重新從 1 開始；
 * time 為帶 Z 的 UTC 時間點（例如 2026-12-09T01:42:43.5157037Z），顯示時以系統時區換算。
 */
export interface ConsoleLogTO {
  seq: number;
  time: string;
  level: ConsoleLogLevel;
  logger: string;
  thread: string;
  /** 已代入參數的訊息，可能含換行 */
  message: string;
  /** 有例外時為完整的 stack trace（多行） */
  stackTrace: string | null;
}

/**
 * 主控台畫面上的一行：一般 log，或補抓時發現中間有內容已不在後端緩衝中的提示。
 * key 供 @for track 使用，畫面清單內唯一。
 */
export type ConsoleLogLine =
  | { kind: 'log'; key: string; log: ConsoleLogTO }
  | { kind: 'gap'; key: string; fromSeq: number; toSeq: number };

/**
 * 主控台 SSE 串流事件：open 於首次連線與每次重連成功時觸發；
 * console-log 為後端約每 500ms 批次推送的新 log，依 seq 由小到大，不含連線前的內容。
 */
export type ConsoleLogStreamEvent =
  | { kind: 'open' }
  | { kind: 'console-log'; list: ConsoleLogTO[] };
