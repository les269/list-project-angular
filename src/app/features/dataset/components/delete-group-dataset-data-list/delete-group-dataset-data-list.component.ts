import { Component, computed, inject, signal } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { filter, finalize, switchMap } from 'rxjs';
import { MessageBoxService } from '../../../../core/services/message-box.service';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { isNotBlank } from '../../../../shared/util/helper';
import { parsePrimeKeyList } from '../../util/prime-key-list';
import { GroupDatasetDataService } from '../../service/group-dataset-data.service';

/**
 * 貼上主鍵清單批次刪除群組資料。
 * 可直接貼上後端 log 印出的 JSON 陣列，也接受換行或逗號分隔。
 */
@Component({
  selector: 'app-delete-group-dataset-data-list',
  imports: [
    MatDialogActions,
    MatDialogClose,
    MatDialogTitle,
    MatDialogContent,
    TranslatePipe,
  ],
  templateUrl: './delete-group-dataset-data-list.component.html',
  styleUrl: './delete-group-dataset-data-list.component.scss',
})
export class DeleteGroupDatasetDataListComponent {
  // inject
  readonly dialogRef = inject(
    MatDialogRef<DeleteGroupDatasetDataListComponent, number>
  );
  readonly data = inject<{ groupName: string }>(MAT_DIALOG_DATA);
  private readonly groupDatasetDataService = inject(GroupDatasetDataService);
  private readonly messageBoxService = inject(MessageBoxService);
  private readonly snackbarService = inject(SnackbarService);
  // signals
  readonly text = signal('');
  readonly isProcessing = signal(false);
  readonly primeKeyList = computed(() => parsePrimeKeyList(this.text()));

  onInput(event: Event) {
    this.text.set((event.target as HTMLTextAreaElement).value);
  }

  ok() {
    const primeKeyList = this.primeKeyList();
    if (this.isProcessing() || primeKeyList.length === 0) return;
    this.messageBoxService
      .openI18N('msg.sureDeleteGroupDatasetDataList', {
        params: { groupName: this.data.groupName, count: primeKeyList.length },
      })
      .pipe(
        filter(result => isNotBlank(result)),
        switchMap(() => {
          this.isProcessing.set(true);
          this.dialogRef.disableClose = true;
          return this.groupDatasetDataService
            .deleteGroupDatasetDataList(this.data.groupName, primeKeyList)
            .pipe(
              finalize(() => {
                this.isProcessing.set(false);
                this.dialogRef.disableClose = false;
              })
            );
        })
      )
      .subscribe({
        next: count => {
          this.snackbarService.openI18N('msg.deleteGroupDatasetDataListDone', {
            count,
          });
          this.dialogRef.close(count);
        },
        // 錯誤訊息由 errorInterceptor 顯示，保留對話框讓使用者修正後重試
        error: () => {},
      });
  }
}
