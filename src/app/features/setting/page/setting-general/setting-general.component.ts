import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TranslationService } from '../../../../core/services/translation.service';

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

  changeLang(event: Event) {
    this.translationService.changeLang(
      (event.target as HTMLSelectElement).value
    );
  }
}
