import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import {
  applyEach,
  disabled,
  form,
  readonly,
  required,
} from '@angular/forms/signals';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { EMPTY, filter, Observable, of, switchMap } from 'rxjs';
import { GenericTableComponent } from '../../../../core/components/generic-table/generic-table.component';
import { SignalFieldComponent } from '../../../../core/components/signal-field/signal-field.component';
import {
  GenericColumnType,
  GenericTableColumn,
} from '../../../../core/model/generic-table';
import { EditMode } from '../../../../core/model/global.model';
import { KeyValue } from '../../../../core/model/key-value.model';
import { MessageBoxService } from '../../../../core/services/message-box.service';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { isBlank } from '../../../../shared/util/helper';
import {
  HostCredential,
  HostCredentialEditData,
  HostCredentialTestResult,
} from '../../model';
import { HostCredentialService } from '../../services/host-credential.service';
import { createOperationRunner } from '../../../../shared/util/operation';

@Component({
  selector: 'app-host-credential-edit',
  imports: [
    GenericTableComponent,
    MatDialogModule,
    SignalFieldComponent,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './host-credential-edit.component.html',
  styleUrl: './host-credential-edit.component.scss',
})
export class HostCredentialEditComponent {
  private readonly hostCredentialService = inject(HostCredentialService);
  private readonly messageBoxService = inject(MessageBoxService);
  private readonly snackbarService = inject(SnackbarService);
  private readonly injector = inject(Injector);
  readonly dialogRef = inject(MatDialogRef<HostCredentialEditComponent>);
  readonly data = inject<HostCredentialEditData>(MAT_DIALOG_DATA);

  readonly isEdit = this.data.mode === EditMode.EDIT;
  readonly cols: GenericTableColumn[] = [
    // 名稱較短，固定比例讓值（如 User-Agent、cf_clearance）有較多空間
    {
      key: 'key',
      label: 'g.name',
      columnType: GenericColumnType.input,
      width: '35%',
    },
    { key: 'value', label: 'g.value', columnType: GenericColumnType.input },
  ];
  readonly displayedColumns = ['key', 'value'];
  readonly createRow = (row?: Partial<KeyValue>): KeyValue => ({
    key: row?.key ?? '',
    value: row?.value ?? '',
  });

  readonly isProcessing = signal(false);
  private readonly runOperation = createOperationRunner(this.isProcessing);
  readonly formModel = signal({
    host: this.data.credential?.host ?? '',
    testUrl: this.data.testUrl ?? '',
    headers: (this.data.credential?.headers ?? []).map(item => ({ ...item })),
    cookies: (this.data.credential?.cookies ?? []).map(item => ({ ...item })),
  });
  readonly form = form(this.formModel, p => {
    readonly(p, { when: () => this.isProcessing() });
    disabled(p.headers, { when: () => this.isProcessing() });
    disabled(p.cookies, { when: () => this.isProcessing() });
    // host 為主鍵，建立後不可修改
    disabled(p.host, { when: () => this.isEdit });
    required(p.host, { message: 'hostCredential.hostRequired' });
    applyEach(p.headers, row => required(row.key));
    applyEach(p.cookies, row => required(row.key));
  });

  readonly isTesting = signal(false);
  readonly testResult = signal<HostCredentialTestResult | null>(null);
  readonly testResultKey = computed(() => {
    const result = this.testResult();
    if (!result) return null;
    return result.success
      ? 'hostCredential.testSuccess'
      : result.challenged
        ? 'hostCredential.testChallenged'
        : 'hostCredential.testFailed';
  });
  private readonly testResultRef =
    viewChild<ElementRef<HTMLElement>>('testResultEl');

  onTest(): void {
    if (!this.validateForm()) return;
    const value = this.form().value();
    const url = value.testUrl.trim();
    if (isBlank(url)) {
      this.snackbarService.isBlankMessage('hostCredential.testUrl');
      this.form.testUrl().focusBoundControl();
      return;
    }
    this.testResult.set(null);
    this.isTesting.set(true);
    this.runOperation(
      () =>
        this.hostCredentialService.test({
          url,
          headers: value.headers,
          cookies: value.cookies,
        }),
      result => {
        this.isTesting.set(false);
        this.testResult.set(result);
        this.snackbarService.openI18N(this.testResultKey()!);
        // 結果位於可捲動內容底部，headers / cookies 較多時不在可視範圍，渲染後捲動至結果
        afterNextRender(
          () =>
            this.testResultRef()?.nativeElement.scrollIntoView({
              block: 'nearest',
              behavior: 'smooth',
            }),
          { injector: this.injector }
        );
      },
      () => this.isTesting.set(false)
    );
  }

  onSubmit(): void {
    if (!this.validateForm()) return;
    const value = this.form().value();
    const credential: HostCredential = {
      host: this.isEdit ? this.data.credential!.host : value.host.trim(),
      headers: value.headers,
      cookies: value.cookies,
    };
    this.runOperation(
      () =>
        this.confirmUntested().pipe(
          switchMap(() => this.checkDuplicateHost(credential.host)),
          switchMap(() => this.hostCredentialService.update(credential))
        ),
      () => {
        this.snackbarService.openI18N('msg.saveSuccess');
        this.dialogRef.close(true);
      }
    );
  }

  /** 需要測試但尚未測試成功時，詢問是否仍要保存 */
  private confirmUntested(): Observable<unknown> {
    const passed = this.testResult()?.success;
    if (!this.data.requireTest || passed) return of(true);
    return this.messageBoxService
      .openI18N('hostCredential.sureSaveWithoutTest')
      .pipe(filter(result => result === 'ok'));
  }

  /** 後端 update 以 host 覆寫，新增時先確認 host 不存在，避免蓋掉既有資料 */
  private checkDuplicateHost(host: string): Observable<unknown> {
    if (this.isEdit) return of(true);
    return this.hostCredentialService.getByHost(host).pipe(
      switchMap(existing =>
        existing
          ? this.messageBoxService
              .openI18N('msg.itemIdExist', {
                params: { text: 'Host' },
                onlyOk: true,
              })
              .pipe(switchMap(() => EMPTY))
          : of(true)
      )
    );
  }

  private validateForm(): boolean {
    if (this.isProcessing()) return false;
    if (this.form().invalid()) {
      this.form().markAsTouched();
      this.form().errorSummary()[0]?.fieldTree().focusBoundControl();
      return false;
    }
    return true;
  }
}
