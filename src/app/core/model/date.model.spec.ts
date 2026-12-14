import { currentTimezone, Timezones, toIntlTimeZone } from './date.model';

describe('時區工具', () => {
  it('依 UTC 偏移取得目前時區，非整點偏移時回傳 GMT_P00', () => {
    const at = (offsetMinutes: number) =>
      ({ getTimezoneOffset: () => offsetMinutes }) as Date;
    expect(currentTimezone(at(-480))).toBe(Timezones.GMT_P08);
    expect(currentTimezone(at(300))).toBe(Timezones.GMT_M05);
    expect(currentTimezone(at(0))).toBe(Timezones.GMT_P00);
    expect(currentTimezone(at(-330))).toBe(Timezones.GMT_P00);
  });

  it('Timezones 轉成 Intl 可接受的時區，Etc/GMT 正負號相反', () => {
    expect(toIntlTimeZone(Timezones.ASIA_TAIPEI)).toBe('Asia/Taipei');
    expect(toIntlTimeZone(Timezones.AMERICA_NEW_YORK)).toBe('America/New_York');
    expect(toIntlTimeZone(Timezones.UTC)).toBe('UTC');
    expect(toIntlTimeZone(Timezones.GMT_P08)).toBe('Etc/GMT-8');
    expect(toIntlTimeZone(Timezones.GMT_M05)).toBe('Etc/GMT+5');
    expect(toIntlTimeZone(Timezones.GMT_P00)).toBe('Etc/GMT');
    expect(toIntlTimeZone(null)).toBe('UTC');
    expect(toIntlTimeZone('UNKNOWN')).toBe('UTC');
  });

  it('所有 Timezones 皆可交給 Intl.DateTimeFormat', () => {
    for (const value of Object.values(Timezones)) {
      expect(
        () =>
          new Intl.DateTimeFormat('en-US', { timeZone: toIntlTimeZone(value) })
      ).not.toThrow();
    }
  });
});
