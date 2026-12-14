import { computed, inject, Service, signal } from '@angular/core';
import { catchError, map, Observable, of, switchMap, tap } from 'rxjs';
import {
  isTimezone,
  SYSTEM_TIME_ZONE_SETTING_NAME,
  Timezones,
  toIntlTimeZone,
} from '../model/date.model';
import { Setting } from '../../features/setting/model';
import { SettingService } from '../../features/setting/services/setting.service';

/**
 * 系統時區（setting 表的 system_time_zone）：後端時間點一律為 UTC，畫面依此時區顯示。
 * 啟動時讀取一次，修改後重新載入；讀不到或值不合法時當成 UTC。
 */
@Service()
export class SystemTimeZoneService {
  private readonly settingService = inject(SettingService);

  private readonly setting = signal<Setting | null>(null);
  readonly timeZone = computed(() => {
    const value = this.setting()?.value;
    return isTimezone(value) ? value : Timezones.UTC;
  });
  /** 提供給 Intl.DateTimeFormat 的 timeZone */
  readonly intlTimeZone = computed(() => toIntlTimeZone(this.timeZone()));

  load(): Observable<Timezones> {
    return this.settingService.getByName(SYSTEM_TIME_ZONE_SETTING_NAME).pipe(
      catchError(() => of(null)),
      tap(setting => this.setting.set(setting ?? null)),
      map(() => this.timeZone())
    );
  }

  /** 寫入系統時區後重新載入；不合法的值後端回 400（SYSTEM_TIME_ZONE_INVALID） */
  update(value: Timezones): Observable<Timezones> {
    const current = this.setting();
    return this.settingService
      .update({
        description: '',
        enabled: true,
        ...current,
        name: SYSTEM_TIME_ZONE_SETTING_NAME,
        value,
      } as Setting)
      .pipe(switchMap(() => this.load()));
  }
}
