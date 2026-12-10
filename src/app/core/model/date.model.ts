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
