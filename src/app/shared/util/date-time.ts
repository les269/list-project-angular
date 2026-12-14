import { formatDate } from '@angular/common';

/** 預設的時間顯示格式 */
export const DEFAULT_DATE_TIME_FORMAT = 'yyyy-MM-dd HH:mm:ss';

/** 字串結尾帶 Z 或 ±hh:mm（±hhmm）即視為帶 offset 的時間點 */
const OFFSET_PATTERN = /(?:Z|[+-]\d{2}:?\d{2})$/i;

/** 支援的格式代號；未列出的字元原樣輸出 */
const TOKEN_PATTERN = /yyyy|MM|dd|HH|mm|ss|SSS/g;

const formatterCache = new Map<string, Intl.DateTimeFormat>();

export function hasTimeZoneOffset(value: string): boolean {
  return OFFSET_PATTERN.test(value.trim());
}

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        fractionalSecondDigits: 3,
        hourCycle: 'h23',
      });
    } catch {
      // 不合法的 timeZone 退回 UTC
      return getFormatter('UTC');
    }
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

/** 將時間點換算到指定的 IANA 時區後依 pattern 輸出 */
function formatInTimeZone(
  date: Date,
  timeZone: string,
  pattern: string
): string {
  const parts: Record<string, string> = {};
  for (const part of getFormatter(timeZone).formatToParts(date)) {
    parts[part.type] = part.value;
  }
  const tokens: Record<string, string> = {
    yyyy: parts['year'].padStart(4, '0'),
    MM: parts['month'],
    dd: parts['day'],
    HH: parts['hour'],
    mm: parts['minute'],
    ss: parts['second'],
    SSS: parts['fractionalSecond'] ?? '000',
  };
  return pattern.replace(TOKEN_PATTERN, token => tokens[token]);
}

/**
 * 顯示時間點：帶 Z 或 ±hh:mm 的字串、Date 與 timestamp 會換算到 timeZone；
 * 不帶 offset 的字串（當地時間、只有日期的值）不換算，照原本的值依 pattern 輸出。
 * 不使用 DatePipe 的 timezone 參數，因其只接受固定偏移，無法處理 IANA 時區的日光節約。
 * 空值回傳 null；無法解析的字串原樣回傳。
 *
 * @param timeZone Intl 可接受的時區，例如 Asia/Taipei、Etc/GMT-8
 * @param pattern 支援 yyyy、MM、dd、HH、mm、ss、SSS
 */
export function formatDateTime(
  value: string | number | Date | null | undefined,
  timeZone: string,
  pattern = DEFAULT_DATE_TIME_FORMAT
): string | null {
  if (value === null || value === undefined || value === '') return null;

  if (typeof value === 'string' && !hasTimeZoneOffset(value)) {
    try {
      return formatDate(value, pattern, 'en-US');
    } catch {
      return value;
    }
  }

  // 後端可能回傳超過毫秒的小數位數，先截成 3 位再交給 Date 解析
  const date =
    typeof value === 'string'
      ? new Date(value.trim().replace(/(\.\d{3})\d+/, '$1'))
      : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return typeof value === 'string' ? value : null;
  }
  return formatInTimeZone(date, timeZone, pattern);
}
