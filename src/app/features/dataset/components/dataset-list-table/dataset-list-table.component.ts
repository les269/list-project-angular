import { Component, computed, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSortModule, Sort, SortDirection } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { Dataset } from '../../model';
import { DateTimePipe } from '../../../../shared/util/util.pipe';

type SortColumn = 'name' | 'filterType' | 'updatedTime';

/** dataset 清單，提供過濾與排序；新增／編輯／複製／重新整理／強制刷新／刪除交由父層處理 */
@Component({
  selector: 'app-dataset-list-table',
  imports: [
    TranslatePipe,
    DateTimePipe,
    MatTableModule,
    MatSortModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
  ],
  templateUrl: './dataset-list-table.component.html',
  styleUrl: './dataset-list-table.component.scss',
})
export class DatasetListTableComponent {
  // obj
  readonly displayedColumns = ['name', 'filterType', 'updatedTime', 'actions'];
  // signals
  readonly datasets = input.required<Dataset[]>();
  /** 重新整理進行中時停用 refresh 按鈕，避免重複送出 */
  readonly refreshing = input(false);
  /** 有進行中背景任務的 Dataset 名稱，對應的 refresh 按鈕停用 */
  readonly lockedNames = input<ReadonlySet<string>>(new Set());
  readonly add = output<void>();
  readonly edit = output<Dataset>();
  // 不可命名為 copy：會與原生 copy 事件（Ctrl+C）衝突，在元件內複製文字時誤觸發
  readonly copyDataset = output<Dataset>();
  readonly refresh = output<Dataset>();
  /** 強制刷新（重爬所有主鍵），確認框由父層處理 */
  readonly forceRefresh = output<Dataset>();
  readonly delete = output<Dataset>();

  readonly filterValue = signal('');
  readonly sortActive = signal<SortColumn | null>(null);
  readonly sortDirection = signal<SortDirection>('');

  readonly filteredDatasets = computed(() => {
    const filter = this.filterValue().trim().toLowerCase();
    const list = this.datasets();
    if (!filter) {
      return list;
    }
    return list.filter(
      data =>
        data.name.toLowerCase().includes(filter) ||
        (data.config.type?.toLowerCase().includes(filter) ?? false)
    );
  });

  readonly rows = computed(() => {
    const list = this.filteredDatasets();
    const active = this.sortActive();
    const direction = this.sortDirection();
    if (!active || !direction) {
      return list;
    }
    const factor = direction === 'asc' ? 1 : -1;
    return [...list].sort(
      (a, b) =>
        this.compareValue(
          this.getSortValue(a, active),
          this.getSortValue(b, active)
        ) * factor
    );
  });

  onFilterInput(event: Event) {
    this.filterValue.set((event.target as HTMLInputElement).value);
  }

  clearFilter() {
    this.filterValue.set('');
  }

  onSortChange(sort: Sort) {
    this.sortActive.set(sort.direction ? (sort.active as SortColumn) : null);
    this.sortDirection.set(sort.direction);
  }

  private getSortValue(item: Dataset, column: SortColumn): string | number {
    switch (column) {
      case 'filterType':
        return item.config.type ?? '';
      case 'updatedTime':
        return item.updatedTime ? new Date(item.updatedTime).getTime() : '';
      default:
        return item.name ?? '';
    }
  }

  /** 升冪時空值排在最後，與 dataset-list 的排序規則一致 */
  private compareValue(a: string | number, b: string | number): number {
    if (a === '') {
      return b === '' ? 0 : 1;
    }
    if (b === '') {
      return -1;
    }
    if (typeof a === 'number' && typeof b === 'number') {
      return a - b;
    }
    return String(a).localeCompare(String(b));
  }
}
