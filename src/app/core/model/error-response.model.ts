/**
 * 後端錯誤回應（RFC 9457 ProblemDetail，擴充 code、args）。
 * 前端以 `error.<code>` 查翻譯檔，佔位符名稱與 args 欄位相同；查不到翻譯時顯示 detail。
 */
export interface ErrorResponse {
  type?: string;
  title?: string;
  status: number;
  /** 後端預設訊息（中文，參數已代入） */
  detail?: string;
  /** 請求路徑 */
  instance?: string;
  code: string;
  /** 佔位符參數；值可能為 null，清單類參數為陣列 */
  args: Record<string, unknown>;
}
