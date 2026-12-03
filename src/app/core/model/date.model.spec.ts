import { currentTimezone, Timezones } from './date.model';

describe('時區工具', () => {
  it('依 UTC 偏移取得目前時區，非整點偏移時回傳 GMT_P00', () => {
    const at = (offsetMinutes: number) =>
      ({ getTimezoneOffset: () => offsetMinutes }) as Date;
    expect(currentTimezone(at(-480))).toBe(Timezones.GMT_P08);
    expect(currentTimezone(at(300))).toBe(Timezones.GMT_M05);
    expect(currentTimezone(at(0))).toBe(Timezones.GMT_P00);
    expect(currentTimezone(at(-330))).toBe(Timezones.GMT_P00);
  });
});
