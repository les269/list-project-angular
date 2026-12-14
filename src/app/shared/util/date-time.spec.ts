import { formatDateTime, hasTimeZoneOffset } from './date-time';

describe('formatDateTime', () => {
  it('判斷字串是否帶 Z 或 ±hh:mm', () => {
    expect(hasTimeZoneOffset('2026-12-12T01:30:00Z')).toBe(true);
    expect(hasTimeZoneOffset('2026-12-12T09:30:00+08:00')).toBe(true);
    expect(hasTimeZoneOffset('2026-12-12T09:30:00-0500')).toBe(true);
    expect(hasTimeZoneOffset('2026-12-12T09:30:00')).toBe(false);
    expect(hasTimeZoneOffset('2026-12-12')).toBe(false);
  });

  it('帶 Z 的時間點換算到指定時區', () => {
    expect(formatDateTime('2026-12-12T01:30:00Z', 'Asia/Taipei')).toBe(
      '2026-12-12 09:30:00'
    );
    expect(formatDateTime('2026-12-12T01:30:00Z', 'UTC')).toBe(
      '2026-12-12 01:30:00'
    );
    // Etc/GMT 正負號與一般寫法相反：Etc/GMT+5 為 UTC-5
    expect(formatDateTime('2026-12-12T01:30:00Z', 'Etc/GMT+5')).toBe(
      '2026-12-11 20:30:00'
    );
  });

  it('IANA 時區依日光節約換算', () => {
    // 紐約冬令 UTC-5、夏令 UTC-4
    expect(
      formatDateTime('2026-01-15T12:00:00Z', 'America/New_York', 'HH:mm')
    ).toBe('07:00');
    expect(
      formatDateTime('2026-07-15T12:00:00Z', 'America/New_York', 'HH:mm')
    ).toBe('08:00');
  });

  it('帶 ±hh:mm 與超過毫秒的小數位數皆可解析', () => {
    expect(
      formatDateTime('2026-12-12T09:30:00+08:00', 'UTC', 'yyyy-MM-dd HH:mm')
    ).toBe('2026-12-12 01:30');
    expect(
      formatDateTime('2026-12-09T01:42:43.5157037Z', 'UTC', 'HH:mm:ss.SSS')
    ).toBe('01:42:43.515');
  });

  it('不帶 offset 的值不換算，照原樣依格式輸出', () => {
    expect(formatDateTime('2026-12-12T09:30:00', 'America/New_York')).toBe(
      '2026-12-12 09:30:00'
    );
    expect(formatDateTime('2026-12-12', 'America/New_York', 'yyyy-MM-dd')).toBe(
      '2026-12-12'
    );
  });

  it('空值回傳 null，無法解析的字串原樣回傳', () => {
    expect(formatDateTime(null, 'UTC')).toBeNull();
    expect(formatDateTime(undefined, 'UTC')).toBeNull();
    expect(formatDateTime('', 'UTC')).toBeNull();
    expect(formatDateTime('not-a-dateZ', 'UTC')).toBe('not-a-dateZ');
  });

  it('不合法的 timeZone 退回 UTC', () => {
    expect(formatDateTime('2026-12-12T01:30:00Z', 'GMT+08:00')).toBe(
      '2026-12-12 01:30:00'
    );
  });
});
