/** 對應後端 Global.Timezones：整點 GMT 偏移時區與 IANA 時區（含日光節約），標籤使用 i18n 的 `timezones.<key>` */
export enum Timezones {
  GMT_M12 = 'GMT_M12',
  GMT_M11 = 'GMT_M11',
  GMT_M10 = 'GMT_M10',
  GMT_M09 = 'GMT_M09',
  GMT_M08 = 'GMT_M08',
  GMT_M07 = 'GMT_M07',
  GMT_M06 = 'GMT_M06',
  GMT_M05 = 'GMT_M05',
  GMT_M04 = 'GMT_M04',
  GMT_M03 = 'GMT_M03',
  GMT_M02 = 'GMT_M02',
  GMT_M01 = 'GMT_M01',
  GMT_P00 = 'GMT_P00',
  GMT_P01 = 'GMT_P01',
  GMT_P02 = 'GMT_P02',
  GMT_P03 = 'GMT_P03',
  GMT_P04 = 'GMT_P04',
  GMT_P05 = 'GMT_P05',
  GMT_P06 = 'GMT_P06',
  GMT_P07 = 'GMT_P07',
  GMT_P08 = 'GMT_P08',
  GMT_P09 = 'GMT_P09',
  GMT_P10 = 'GMT_P10',
  GMT_P11 = 'GMT_P11',
  GMT_P12 = 'GMT_P12',
  UTC = 'UTC',
  ASIA_TAIPEI = 'ASIA_TAIPEI',
  ASIA_TOKYO = 'ASIA_TOKYO',
  ASIA_SHANGHAI = 'ASIA_SHANGHAI',
  ASIA_HONG_KONG = 'ASIA_HONG_KONG',
  AMERICA_NEW_YORK = 'AMERICA_NEW_YORK',
  AMERICA_CHICAGO = 'AMERICA_CHICAGO',
  AMERICA_LOS_ANGELES = 'AMERICA_LOS_ANGELES',
  EUROPE_LONDON = 'EUROPE_LONDON',
}

/** 依瀏覽器目前的 UTC 偏移取得對應時區；非整點偏移時回傳 GMT_P00 */
export function currentTimezone(date = new Date()): Timezones {
  const hours = -date.getTimezoneOffset() / 60;
  const key =
    `GMT_${hours >= 0 ? 'P' : 'M'}${Math.abs(hours).toString().padStart(2, '0')}` as keyof typeof Timezones;
  return Timezones[key] ?? Timezones.GMT_P00;
}

/** setting 表中系統時區的設定名稱，值為 Timezones enum 名稱 */
export const SYSTEM_TIME_ZONE_SETTING_NAME = 'system_time_zone';

/** 地區時區對應的 IANA 名稱；GMT_* 與 UTC 由 toIntlTimeZone 依規則換算 */
const REGION_TIME_ZONES: Partial<Record<Timezones, string>> = {
  [Timezones.ASIA_TAIPEI]: 'Asia/Taipei',
  [Timezones.ASIA_TOKYO]: 'Asia/Tokyo',
  [Timezones.ASIA_SHANGHAI]: 'Asia/Shanghai',
  [Timezones.ASIA_HONG_KONG]: 'Asia/Hong_Kong',
  [Timezones.AMERICA_NEW_YORK]: 'America/New_York',
  [Timezones.AMERICA_CHICAGO]: 'America/Chicago',
  [Timezones.AMERICA_LOS_ANGELES]: 'America/Los_Angeles',
  [Timezones.EUROPE_LONDON]: 'Europe/London',
};

/**
 * 將 Timezones 轉成 Intl.DateTimeFormat 可接受的 timeZone。
 * Intl 不接受 GMT+08:00，整點偏移改用 Etc/GMT±N；注意 Etc/GMT 的正負號與一般寫法相反（Etc/GMT-8 為 UTC+8）。
 * 無法辨識的值回傳 UTC。
 */
export function toIntlTimeZone(
  value: Timezones | string | null | undefined
): string {
  if (value === Timezones.UTC) return 'UTC';
  const region = REGION_TIME_ZONES[value as Timezones];
  if (region) return region;
  const match = /^GMT_([PM])(\d{2})$/.exec(value ?? '');
  if (!match) return 'UTC';
  const hours = Number(match[2]);
  if (hours === 0) return 'Etc/GMT';
  return `Etc/GMT${match[1] === 'P' ? '-' : '+'}${hours}`;
}

/** 判斷字串是否為 Timezones enum 名稱 */
export function isTimezone(value: unknown): value is Timezones {
  return Object.values(Timezones).includes(value as Timezones);
}
