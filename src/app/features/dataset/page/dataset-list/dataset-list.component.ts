import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { TranslatePipe } from '@ngx-translate/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { SpiderJobStore } from '../../../../core/stores/spider-job.store';
import { SPIDER_JOB_LOCK } from '../../../spider/model/spider-job.model';
import { isNotBlank } from '../../../../shared/util/helper';
import {
  Dataset,
  DatasetRefreshOption,
  ForceRefreshDatasetDialogData,
} from '../../model/dataset.model';
import { ForceRefreshDatasetDialogComponent } from '../../components/force-refresh-dataset-dialog/force-refresh-dataset-dialog.component';
import { DatasetService } from '../../service/dataset.service';
import { CopyDatasetComponent } from '../../components/copy-dataset/copy-dataset.component';
import { MatTooltipModule } from '@angular/material/tooltip';
import { EditGroupDatasetDataComponent } from '../../components/edit-group-dataset-data/edit-group-dataset-data.component';
import { MatSortModule, Sort, SortDirection } from '@angular/material/sort';
import { MessageBoxService } from '../../../../core/services/message-box.service';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { DateTimePipe } from '../../../../shared/util/util.pipe';
import { filter, switchMap } from 'rxjs';

/** 群組標題列，資料列則直接使用 Dataset */
interface DatasetGroupRow {
  kind: 'group';
  groupName: string;
  count: number;
  collapsed: boolean;
}

type DatasetListRow = Dataset | DatasetGroupRow;

@Component({
  selector: 'app-dataset-list',

  imports: [
    DateTimePipe,
    TranslatePipe,
    CommonModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatSortModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './dataset-list.component.html',
  styleUrl: './dataset-list.component.scss',
})
export class DatasetListComponent implements OnInit {
  matDialog = inject(MatDialog);
  router = inject(Router);
  snackbarService = inject(SnackbarService);
  datasetService = inject(DatasetService);
  messageBoxService = inject(MessageBoxService);
  route = inject(ActivatedRoute);
  readonly spiderJobStore = inject(SpiderJobStore);
  readonly jobLock = SPIDER_JOB_LOCK;

  // groupName 改由群組標題列顯示，資料列不再重複
  displayedColumns = [
    'name',
    'filterType',
    'createdTime',
    'updatedTime',
    'other',
  ];

  datasets = signal<Dataset[]>([]);
  isRefreshing = signal(false);
  sortSignal = signal<string | null>(null);
  ascSignal = signal<boolean>(true);
  filterValue = signal<string>('');
  collapsedGroups = signal<ReadonlySet<string>>(new Set());

  sortDirection = computed<SortDirection>(() =>
    this.sortSignal() ? (this.ascSignal() ? 'asc' : 'desc') : ''
  );

  filteredDatasets = computed(() => {
    const filter = this.filterValue().trim().toLowerCase();
    const list = this.datasets();
    if (!filter) {
      return list;
    }
    return list.filter(
      data =>
        data.name.toLowerCase().includes(filter) ||
        (data.config.type?.toLowerCase().includes(filter) ?? false) ||
        (data.config.groupName?.toLowerCase().includes(filter) ?? false)
    );
  });

  rows = computed<DatasetListRow[]>(() => {
    const sort = this.sortSignal();
    const factor = this.ascSignal() ? 1 : -1;
    const collapsed = this.collapsedGroups();

    const groupMap = new Map<string, Dataset[]>();
    for (const data of this.filteredDatasets()) {
      const groupName = data.config.groupName ?? '';
      const items = groupMap.get(groupName);
      if (items) {
        items.push(data);
      } else {
        groupMap.set(groupName, [data]);
      }
    }

    // 群組依名稱排序，未設定群組者固定排在最後；排序欄位為 groupName 時套用方向
    const groupFactor = sort === 'groupName' ? factor : 1;
    const groupNames = [...groupMap.keys()].sort((a, b) => {
      if (!a || !b) {
        return a ? -1 : b ? 1 : 0;
      }
      return a.localeCompare(b) * groupFactor;
    });

    const rows: DatasetListRow[] = [];
    for (const groupName of groupNames) {
      const items = groupMap.get(groupName)!;
      const isCollapsed = collapsed.has(groupName);
      rows.push({
        kind: 'group',
        groupName,
        count: items.length,
        collapsed: isCollapsed,
      });
      if (isCollapsed) {
        continue;
      }
      if (sort && sort !== 'groupName') {
        items.sort(
          (a, b) =>
            this.compareValue(
              this.getSortValue(a, sort),
              this.getSortValue(b, sort)
            ) * factor
        );
      }
      rows.push(...items);
    }
    return rows;
  });

  isGroupRow = (_index: number, row: DatasetListRow): row is DatasetGroupRow =>
    'kind' in row && row.kind === 'group';

  ngOnInit() {
    this.getList();
    this.route.queryParamMap.subscribe(params => {
      const sort = params.get('sort');
      const asc = params.get('asc');
      const filter = params.get('filter');

      if (sort) {
        this.sortSignal.set(sort);
      }
      if (asc !== null) {
        this.ascSignal.set(asc === 'true');
      }
      if (filter) {
        this.filterValue.set(filter);
      }
    });
  }

  getList() {
    this.datasetService.getAllDataset().subscribe(res => {
      this.datasets.set(res);
    });
  }

  onAdd() {
    this.router.navigate(['dataset-edit'], {
      queryParams: this.route.snapshot.queryParams,
    });
  }
  onDelete(e: Dataset) {
    this.messageBoxService
      .openI18N('msg.sureDeleteDataset')
      .subscribe(result => {
        if (isNotBlank(result)) {
          this.datasetService.deleteDataset(e.name).subscribe(() => {
            this.snackbarService.openI18N('msg.deleteSuccess');
            this.getList();
          });
        }
      });
  }
  onEdit(e: Dataset) {
    this.router.navigate(['dataset-edit', e.name], {
      queryParams: this.route.snapshot.queryParams,
    });
  }
  onCopy(e: Dataset) {
    this.matDialog
      .open(CopyDatasetComponent, {
        width: '560px',
        maxWidth: 'calc(100vw - 32px)',
        autoFocus: 'input:not([readonly])',
        data: { source: e },
      })
      .afterClosed()
      .subscribe(result => {
        if (isNotBlank(result)) {
          this.snackbarService.openI18N('msg.copySuccess');
          this.getList();
        }
      });
  }
  onRefresh(e: Dataset) {
    if (
      this.isRefreshing() ||
      this.spiderJobStore.isLocked([SPIDER_JOB_LOCK.dataset(e.name)])
    ) {
      return;
    }
    this.isRefreshing.set(true);
    // 背景執行，結束後由通知告知結果
    this.datasetService.refreshData(e.name).subscribe(
      x => {
        this.snackbarService.openI18N('msg.jobSubmitted');
      },
      e => {
        this.isRefreshing.set(false);
      },
      () => {
        this.isRefreshing.set(false);
      }
    );
  }
  /** 強制刷新可能耗時較久，送出前先確認；分頁類型可另選是否強制分頁爬蟲 */
  onForceRefresh(e: Dataset) {
    this.matDialog
      .open<
        ForceRefreshDatasetDialogComponent,
        ForceRefreshDatasetDialogData,
        DatasetRefreshOption
      >(ForceRefreshDatasetDialogComponent, {
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
        data: { dataset: e },
      })
      .afterClosed()
      .pipe(
        filter(option => option !== undefined),
        switchMap(option =>
          this.datasetService.refreshData(
            e.name,
            option.force,
            option.forcePagination
          )
        )
      )
      .subscribe(() => this.snackbarService.openI18N('msg.jobSubmitted'));
  }
  onEditDatasetData(e: Dataset) {
    this.matDialog.open(EditGroupDatasetDataComponent, {
      data: {
        groupName: e.config.groupName,
        primeValue: '',
      },
      width: '960px',
      maxWidth: 'calc(100vw - 32px)',
      autoFocus: false,
    });
  }

  applyFilter(value: Event | string) {
    const filterValue =
      typeof value === 'string'
        ? value
        : (value.target as HTMLInputElement).value;
    this.filterValue.set(filterValue);
    this.updateQueryParams();
  }

  clearFilter() {
    this.filterValue.set('');
    this.updateQueryParams();
  }

  updateQueryParams() {
    const queryParams: any = {};

    if (this.sortSignal()) {
      queryParams['sort'] = this.sortSignal();
      queryParams['asc'] = this.ascSignal();
    }

    if (this.filterValue() !== null && this.filterValue() !== undefined) {
      queryParams['filter'] = this.filterValue();
    }

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: Object.keys(queryParams).length > 0 ? queryParams : null,
      queryParamsHandling: 'merge',
    });
  }

  toggleGroup(groupName: string) {
    this.collapsedGroups.update(groups => {
      const next = new Set(groups);
      if (!next.delete(groupName)) {
        next.add(groupName);
      }
      return next;
    });
  }

  private getSortValue(item: Dataset, property: string): unknown {
    switch (property) {
      case 'filterType':
        return item.config.type ?? '';
      case 'createdTime':
      case 'updatedTime':
        return item[property] ? new Date(item[property]).getTime() : null;
      default:
        return (item as unknown as Record<string, unknown>)[property];
    }
  }

  private compareValue(a: unknown, b: unknown): number {
    if (a == null || a === '') {
      return b == null || b === '' ? 0 : 1;
    }
    if (b == null || b === '') {
      return -1;
    }
    if (typeof a === 'number' && typeof b === 'number') {
      return a - b;
    }
    return String(a).localeCompare(String(b));
  }

  onSortChange(sort: Sort) {
    if (sort.direction) {
      this.sortSignal.set(sort.active);
      this.ascSignal.set(sort.direction === 'asc');
    } else {
      this.sortSignal.set(null);
    }
    this.updateQueryParams();
  }
}
