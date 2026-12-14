import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { filter, switchMap } from 'rxjs';
import { EditMode } from '../../../../core/model/global.model';
import { KeyValue } from '../../../../core/model/key-value.model';
import { MessageBoxService } from '../../../../core/services/message-box.service';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { HostCredential } from '../../model';
import { HostCredentialDialogService } from '../../services/host-credential-dialog.service';
import { HostCredentialService } from '../../services/host-credential.service';
import { DateTimePipe } from '../../../../shared/util/util.pipe';

@Component({
  selector: 'app-host-credential',
  imports: [
    DateTimePipe,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatTooltipModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './host-credential.component.html',
  styleUrl: './host-credential.component.scss',
})
export class HostCredentialComponent {
  private readonly hostCredentialService = inject(HostCredentialService);
  private readonly hostCredentialDialogService = inject(
    HostCredentialDialogService
  );
  private readonly messageBoxService = inject(MessageBoxService);
  private readonly snackbarService = inject(SnackbarService);
  readonly route = inject(ActivatedRoute);

  readonly displayedColumns = [
    'host',
    'headers',
    'cookies',
    'updatedTime',
    'actions',
  ];

  private readonly credentials = rxResource({
    stream: () => this.hostCredentialService.getAll(),
    defaultValue: [],
  });
  // 載入失敗時 value() 會拋錯，改顯示空清單；錯誤訊息由 errorInterceptor 統一顯示
  readonly list = computed(() =>
    this.credentials.hasValue() ? this.credentials.value() : []
  );
  readonly isLoading = this.credentials.isLoading;

  loadList(): void {
    this.credentials.reload();
  }

  /** 列表只顯示名稱，不直接顯示 cookie 等敏感值 */
  keysOf(list: KeyValue[] | null): string {
    const keys = (list ?? []).map(item => item.key);
    return keys.length ? keys.join(', ') : '—';
  }

  onAdd(): void {
    this.hostCredentialDialogService
      .open({ mode: EditMode.CREATE })
      .subscribe(() => this.loadList());
  }

  onEdit(credential: HostCredential): void {
    this.hostCredentialDialogService
      .open({ mode: EditMode.EDIT, credential })
      .subscribe(() => this.loadList());
  }

  onDelete(credential: HostCredential): void {
    this.messageBoxService
      .openI18N('hostCredential.sureDelete', {
        params: { host: credential.host },
      })
      .pipe(
        filter(result => result === 'ok'),
        switchMap(() => this.hostCredentialService.delete(credential.host))
      )
      .subscribe(() => {
        this.snackbarService.openI18N('msg.deleteSuccess');
        this.loadList();
      });
  }
}
