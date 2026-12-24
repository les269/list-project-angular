import { Component, computed, inject, signal } from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import {
  DatasetConfigType,
  DatasetRefreshOption,
  ForceRefreshDatasetDialogData,
} from '../../model';

/** 強制刷新資料集前的確認視窗；分頁類型可另外選擇是否強制執行分頁爬蟲 */
@Component({
  selector: 'app-force-refresh-dataset-dialog',
  imports: [
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatCheckboxModule,
    TranslatePipe,
  ],
  templateUrl: './force-refresh-dataset-dialog.component.html',
  styleUrl: './force-refresh-dataset-dialog.component.scss',
})
export class ForceRefreshDatasetDialogComponent {
  readonly dialogRef =
    inject<
      MatDialogRef<ForceRefreshDatasetDialogComponent, DatasetRefreshOption>
    >(MatDialogRef);
  readonly data = inject<ForceRefreshDatasetDialogData>(MAT_DIALOG_DATA);

  // 只有分頁類型的資料集會執行分頁爬蟲，其他類型固定只重爬主鍵
  readonly isPagination =
    this.data.dataset.config.type === DatasetConfigType.pagination;

  readonly force = signal(true);
  readonly forcePagination = signal(false);
  readonly canSubmit = computed(
    () => !this.isPagination || this.force() || this.forcePagination()
  );

  ok() {
    if (!this.canSubmit()) return;
    this.dialogRef.close(
      this.isPagination
        ? { force: this.force(), forcePagination: this.forcePagination() }
        : { force: true, forcePagination: false }
    );
  }

  // 不使用無值的 mat-dialog-close，否則會以空字串關閉而被呼叫端視為確認
  cancel() {
    this.dialogRef.close();
  }
}
