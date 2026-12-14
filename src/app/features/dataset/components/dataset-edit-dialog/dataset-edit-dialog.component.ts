import { Component, inject, signal } from '@angular/core';
import { disabled, form, FormField, readonly } from '@angular/forms/signals';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { filter, finalize, switchMap } from 'rxjs';
import { SignalCodeEditorComponent } from '../../../../core/components/signal-code-editor/signal-code-editor.component';
import { SignalFieldComponent } from '../../../../core/components/signal-field/signal-field.component';
import { SignalFieldType } from '../../../../core/model/signal-field.model';
import { SelectTableService } from '../../../../core/services/select-table.service';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { SpiderPaginationDataService } from '../../../spider/services/spider-pagination-data.service';
import { SpiderPaginationService } from '../../../spider/services/spider-pagination.service';
import { Dataset, DatasetConfigType } from '../../model';
import { DatasetService } from '../../service/dataset.service';
import {
  applyDatasetConfigSchema,
  isFilingSupported,
  toDatasetFormModel,
} from '../../util/dataset-form';
import { DatasetFieldTableComponent } from '../dataset-field-table/dataset-field-table.component';
import { ExtractionConditionTableComponent } from '../extraction-condition-table/extraction-condition-table.component';

export interface DatasetEditDialogData {
  dataset: Dataset;
}

/** dialog 關閉結果：saved 表示已儲存，openFull 表示要改到完整編輯頁；直接關閉為 undefined */
export type DatasetEditDialogResult = 'saved' | 'openFull' | undefined;

/**
 * 以 dialog 編輯單一 dataset。
 * 名稱與群組不可修改；需要匯入檔案等完整功能時以 openFull 關閉，由開啟者導向編輯頁。
 */
@Component({
  selector: 'app-dataset-edit-dialog',
  imports: [
    FormField,
    TranslatePipe,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatCheckboxModule,
    SignalFieldComponent,
    SignalCodeEditorComponent,
    DatasetFieldTableComponent,
    ExtractionConditionTableComponent,
  ],
  templateUrl: './dataset-edit-dialog.component.html',
  styleUrl: './dataset-edit-dialog.component.scss',
})
export class DatasetEditDialogComponent {
  // inject
  readonly dialogRef =
    inject<MatDialogRef<DatasetEditDialogComponent, DatasetEditDialogResult>>(
      MatDialogRef
    );
  readonly data = inject<DatasetEditDialogData>(MAT_DIALOG_DATA);
  readonly datasetService = inject(DatasetService);
  readonly snackbarService = inject(SnackbarService);
  readonly selectTableService = inject(SelectTableService);
  readonly spiderPaginationService = inject(SpiderPaginationService);
  readonly spiderPaginationDataService = inject(SpiderPaginationDataService);
  // enum and constant
  readonly eDatasetConfigType = DatasetConfigType;
  readonly fieldType = SignalFieldType;
  readonly configTypeOptions = Object.values(DatasetConfigType)
    .sort()
    .map(value => ({ value, label: `dataset.${value}` }));
  // signal
  readonly isProcessing = signal(false);
  readonly formModel = signal(toDatasetFormModel(this.data.dataset));
  readonly form = form(this.formModel, p => {
    disabled(p.config.groupName);
    readonly(p, { when: () => this.isProcessing() });
    applyDatasetConfigSchema(p.config);
  });

  get configType(): DatasetConfigType {
    return this.form.config.type().value();
  }

  get spiderPaginationControl() {
    return this.form.config.spiderPaginationId;
  }

  changeType() {
    if (!isFilingSupported(this.configType)) {
      this.form.config.filing().value.set(false);
      this.form.config.filingRegular().value.set('');
      this.form.config.filingTrashEmptyFolder().value.set(false);
    }
  }

  readonly selectSpiderPagination = () =>
    this.spiderPaginationService.getAll().pipe(
      switchMap(res =>
        this.selectTableService.selectSingleSpiderPagination(res)
      ),
      filter(res => !!res)
    );

  readonly selectPaginationGroups = (selected: { groupId: string }[]) =>
    this.spiderPaginationDataService
      .getGroupIds(this.spiderPaginationControl().value())
      .pipe(
        switchMap(res =>
          this.selectTableService.selectMultiplePaginationGroup(
            res,
            selected.map(x => x.groupId)
          )
        )
      );

  /** 分頁設定由使用者更換或清除時，原 groupId 清單不再適用 */
  onSpiderPaginationChange() {
    this.form.config.spiderPaginationGroupIds().value.set([]);
  }

  close(result?: DatasetEditDialogResult) {
    this.dialogRef.close(result);
  }

  onSave() {
    if (this.isProcessing()) return;
    if (this.form().invalid()) {
      this.form().markAsTouched();
      return;
    }
    this.isProcessing.set(true);
    this.datasetService
      .updateDataset(this.form().value())
      .pipe(finalize(() => this.isProcessing.set(false)))
      .subscribe(() => {
        this.snackbarService.openI18N('msg.saveSuccess');
        this.close('saved');
      });
  }
}
