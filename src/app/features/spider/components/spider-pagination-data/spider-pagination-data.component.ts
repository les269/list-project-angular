import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { disabled, form, FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogTitle,
} from '@angular/material/dialog';
import {
  MatPaginator,
  MatPaginatorIntl,
  MatPaginatorModule,
  PageEvent,
} from '@angular/material/paginator';
import { MatSort, MatSortModule, Sort } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, EMPTY, filter, finalize } from 'rxjs';
import { CustomMatPaginatorIntl } from '../../../../core/components/custom-mat-paginatorIntl/custom-mat-paginatorIntl';
import { MessageBoxService } from '../../../../core/services/message-box.service';
import { SpiderJobStore } from '../../../../core/stores/spider-job.store';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { isNotBlank } from '../../../../shared/util/helper';
import { SPIDER_JOB_LOCK, SpiderPaginationData } from '../../model';
import { SpiderPaginationDataService, SpiderService } from '../../services';
import { SpiderPaginationDataJsonComponent } from '../spider-pagination-data-json/spider-pagination-data-json.component';
import { DateTimePipe } from '../../../../shared/util/util.pipe';

export interface SpiderPaginationDataDialogData {
  spiderPaginationId: string;
}

@Component({
  imports: [
    DateTimePipe,
    FormField,
    MatButtonModule,
    MatDialogActions,
    MatDialogClose,
    MatDialogContent,
    MatDialogTitle,
    MatPaginatorModule,
    MatSortModule,
    MatTableModule,
    TranslatePipe,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: CustomMatPaginatorIntl }],
  selector: 'app-spider-pagination-data',
  templateUrl: './spider-pagination-data.component.html',
})
export class SpiderPaginationDataComponent {
  readonly displayedColumns = [
    'groupId',
    'dataId',
    'createdTime',
    'updatedTime',
    'lastSuccessTime',
  ];
  readonly data = inject<SpiderPaginationDataDialogData>(MAT_DIALOG_DATA);
  readonly dataService = inject(SpiderPaginationDataService);
  readonly spiderService = inject(SpiderService);
  readonly snackbarService = inject(SnackbarService);
  readonly messageBoxService = inject(MessageBoxService);
  readonly matDialog = inject(MatDialog);
  readonly destroyRef = inject(DestroyRef);
  readonly spiderJobStore = inject(SpiderJobStore);
  readonly lockKey = SPIDER_JOB_LOCK.pagination(this.data.spiderPaginationId);
  // 送出請求到收到任務之間，避免重複送出
  readonly submitting = signal(false);
  readonly submittingForce = signal(false);
  // 同一分頁爬蟲的任務不分 groupId 共用一個鎖，可能由其他畫面送出
  readonly runningJob = computed(() =>
    this.spiderJobStore.findJob(this.lockKey)
  );
  readonly refreshing = computed(
    () => this.submitting() || !!this.runningJob()
  );
  // 送出中依本次模式，之後依進行中任務的 force 參數決定哪個按鈕顯示進行中文字
  readonly forceRefreshing = computed(() =>
    this.submitting()
      ? this.submittingForce()
      : this.runningJob()?.params['force'] === true
  );
  readonly records = rxResource({
    stream: () =>
      this.dataService.getBySpiderPaginationId(this.data.spiderPaginationId),
    defaultValue: [] as SpiderPaginationData[],
  });
  readonly rows = computed(() =>
    this.records.hasValue() ? this.records.value() : []
  );
  readonly groupIds = computed(() =>
    [...new Set(this.rows().map(row => row.groupId))].sort()
  );
  readonly filterModel = linkedSignal<string[], { groupId: string }>({
    source: this.groupIds,
    computation: (groups, previous) => {
      const groupId = previous?.value.groupId ?? '';
      return { groupId: groups.includes(groupId) ? groupId : '' };
    },
  });
  readonly filterForm = form(this.filterModel, path => {
    disabled(path, {
      when: () => this.records.isLoading() || this.refreshing(),
    });
  });
  readonly dataSource = new MatTableDataSource<SpiderPaginationData>();
  // 表格在載入期間會被移除，每頁筆數與排序另存，重新建立後沿用
  readonly pageSize = signal(50);
  readonly sortState = signal<Sort>({ active: '', direction: '' });
  private readonly sort = viewChild(MatSort);
  private readonly paginator = viewChild(MatPaginator);

  constructor() {
    // groupId 完全比對；filter 為空字串時 MatTableDataSource 不過濾，顯示全部
    this.dataSource.filterPredicate = (row, groupId) => row.groupId === groupId;
    this.dataSource.sortingDataAccessor = (row, column) => {
      switch (column) {
        // 預設比較字元編碼會讓大寫排在所有小寫之前，轉小寫以不分大小寫排序
        case 'groupId':
        case 'dataId':
          return row[column].toLocaleLowerCase();
        case 'createdTime':
        case 'updatedTime':
        case 'lastSuccessTime':
          return row[column] ? new Date(row[column]).getTime() : 0;
        default:
          return '';
      }
    };
    effect(() => {
      this.dataSource.data = this.rows();
      this.dataSource.filter = this.filterModel().groupId;
      // 資料或分組變更時回到第一頁
      untracked(() => this.paginator()?.firstPage());
    });
    effect(() => {
      this.dataSource.sort = this.sort() ?? null;
      this.dataSource.paginator = this.paginator() ?? null;
    });
    // 任務結束（成功或失敗）後重新查詢，取得完整清單
    this.spiderJobStore.jobEnded$
      .pipe(
        filter(job => job.lockKeys.includes(this.lockKey)),
        takeUntilDestroyed()
      )
      .subscribe(() => this.records.reload());
  }

  onPageChange(event: PageEvent) {
    this.pageSize.set(event.pageSize);
  }

  onForceRefresh() {
    if (this.refreshing() || this.records.isLoading()) return;
    // 強制刷新會略過更新期限與間隔限制，執行前先確認
    const groupId = this.filterModel().groupId;
    this.messageBoxService
      .openI18N(
        groupId ? 'msg.sureForceRefreshGroup' : 'msg.sureForceRefresh',
        { params: { groupId } }
      )
      .pipe(
        filter(result => isNotBlank(result)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.onRefresh(true));
  }

  onRefresh(force = false) {
    if (this.refreshing() || this.records.isLoading()) return;
    this.submitting.set(true);
    this.submittingForce.set(force);
    this.spiderService
      // 有選擇分組時只刷新該分組，否則刷新全部
      .executePagination(
        this.data.spiderPaginationId,
        force,
        this.filterModel().groupId || undefined
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        // HTTP 錯誤（含 409 任務衝突）由共用 interceptor 顯示，原有清單保留供再次刷新。
        catchError(() => EMPTY),
        finalize(() => this.submitting.set(false))
      )
      // 任務於背景執行，結束後由 jobEnded$ 觸發重新查詢
      .subscribe(() => this.snackbarService.openI18N('msg.jobSubmitted'));
  }

  onOpenData(row: SpiderPaginationData) {
    this.matDialog.open(SpiderPaginationDataJsonComponent, {
      data: row,
      width: '900px',
      maxWidth: '95vw',
    });
  }
}
