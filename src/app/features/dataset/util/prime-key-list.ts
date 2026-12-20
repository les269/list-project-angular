/**
 * 解析使用者貼上的主鍵清單，回傳去除空白與重複後的主鍵。
 * 以 `[` 開頭時視為 JSON 陣列（後端 log 印出的格式）；JSON 無效則回傳空陣列，
 * 避免把整段 JSON 字串誤當成主鍵刪除。其餘情況以換行或逗號分隔。
 */
export function parsePrimeKeyList(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  let values: unknown[];
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      values = Array.isArray(parsed) ? parsed : [];
    } catch {
      values = [];
    }
  } else {
    values = trimmed.split(/[\r\n,]+/);
  }
  const keys = values
    .filter(
      (value): value is string | number =>
        typeof value === 'string' || typeof value === 'number'
    )
    .map(value => String(value).trim())
    .filter(Boolean);
  return [...new Set(keys)];
}
