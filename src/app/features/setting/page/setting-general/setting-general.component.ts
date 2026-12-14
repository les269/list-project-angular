import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Timezones } from '../../../../core/model/date.model';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { SystemTimeZoneService } from '../../../../core/services/system-time-zone.service';
import { TranslationService } from '../../../../core/services/translation.service';
import { createOperationRunner } from '../../../../shared/util/operation';

@Component({
  selector: 'app-setting-general',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './setting-general.component.html',
  styleUrl: './setting-general.component.scss',
})
export class SettingGeneralComponent {
  readonly route = inject(ActivatedRoute);
  readonly translationService = inject(TranslationService);
  readonly systemTimeZoneService = inject(SystemTimeZoneService);
  private readonly snackbarService = inject(SnackbarService);

  /** 與排程、TIME_FORMAT 共用 Timezones 選項，標籤沿用 timezones 的 i18n */
  readonly timeZoneOptions = Object.values(Timezones);

  readonly isSavingTimeZone = signal(false);
  private readonly runOperation = createOperationRunner(this.isSavingTimeZone);

  changeLang(event: Event) {
    this.translationService.changeLang(
      (event.target as HTMLSelectElement).value
    );
  }

  changeSystemTimeZone(event: Event) {
    const select = event.target as HTMLSelectElement;
    const value = select.value as Timezones;
    if (value === this.systemTimeZoneService.timeZone()) return;
    this.runOperation(
      () => this.systemTimeZoneService.update(value),
      () => this.snackbarService.openI18N('msg.saveSuccess'),
      // 寫入失敗（錯誤訊息由 errorInterceptor 顯示）時，下拉選單還原為目前設定
      () => (select.value = this.systemTimeZoneService.timeZone())
    );
  }
}
