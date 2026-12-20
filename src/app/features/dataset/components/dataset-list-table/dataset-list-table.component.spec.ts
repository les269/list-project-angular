import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { Dataset } from '../../model';
import { DatasetListTableComponent } from './dataset-list-table.component';

const datasets = [
  {
    name: 'beta',
    config: { type: 'spider' },
    updatedTime: new Date('2026-01-02T00:00:00'),
  },
  {
    name: 'alpha',
    config: { type: 'file' },
    updatedTime: new Date('2026-01-03T00:00:00'),
  },
  {
    name: 'gamma',
    config: { type: 'file' },
    updatedTime: new Date('2026-01-01T00:00:00'),
  },
] as unknown as Dataset[];

async function setup() {
  await TestBed.configureTestingModule({
    imports: [DatasetListTableComponent],
    providers: [provideTranslateService()],
  }).compileComponents();
  const fixture = TestBed.createComponent(DatasetListTableComponent);
  fixture.componentRef.setInput('datasets', datasets);
  await fixture.whenStable();
  const host: HTMLElement = fixture.nativeElement;
  const rowNames = () =>
    [...host.querySelectorAll('tr[mat-row] td.mat-column-name')].map(td =>
      td.textContent?.trim()
    );
  return { fixture, component: fixture.componentInstance, host, rowNames };
}

it('依名稱或類型過濾，清除後還原', async () => {
  const { fixture, component, host, rowNames } = await setup();
  expect(rowNames()).toEqual(['beta', 'alpha', 'gamma']);

  const input = host.querySelector<HTMLInputElement>('.filter-input')!;
  input.value = 'ALP';
  input.dispatchEvent(new Event('input'));
  await fixture.whenStable();
  expect(rowNames()).toEqual(['alpha']);

  component.filterValue.set('file');
  await fixture.whenStable();
  expect(rowNames()).toEqual(['alpha', 'gamma']);

  component.filterValue.set('none');
  await fixture.whenStable();
  expect(rowNames()).toEqual([]);
  expect(host.querySelector('.no-data-row')).not.toBeNull();

  component.clearFilter();
  await fixture.whenStable();
  expect(rowNames()).toEqual(['beta', 'alpha', 'gamma']);
});

it('依欄位排序，取消排序時回到原始順序', async () => {
  const { fixture, component, rowNames } = await setup();

  component.onSortChange({ active: 'name', direction: 'asc' });
  await fixture.whenStable();
  expect(rowNames()).toEqual(['alpha', 'beta', 'gamma']);

  component.onSortChange({ active: 'updatedTime', direction: 'desc' });
  await fixture.whenStable();
  expect(rowNames()).toEqual(['alpha', 'beta', 'gamma']);

  component.onSortChange({ active: 'updatedTime', direction: 'asc' });
  await fixture.whenStable();
  expect(rowNames()).toEqual(['gamma', 'beta', 'alpha']);

  component.onSortChange({ active: 'updatedTime', direction: '' });
  await fixture.whenStable();
  expect(rowNames()).toEqual(['beta', 'alpha', 'gamma']);
});

it('新增、編輯、複製、重新整理、強制刷新、刪除只送出事件，重新整理中停用按鈕', async () => {
  const { fixture, component, host } = await setup();
  const add = vi.fn();
  const edit = vi.fn();
  const copy = vi.fn();
  const refresh = vi.fn();
  const forceRefresh = vi.fn();
  const remove = vi.fn();
  component.add.subscribe(add);
  component.edit.subscribe(edit);
  component.copyDataset.subscribe(copy);
  component.refresh.subscribe(refresh);
  component.forceRefresh.subscribe(forceRefresh);
  component.delete.subscribe(remove);

  host
    .querySelector<HTMLButtonElement>('.table-actions > .page-button')!
    .click();
  const buttons = () =>
    host.querySelectorAll<HTMLButtonElement>(
      'tr[mat-row]:first-of-type .row-action'
    );
  const [editButton, copyButton, refreshButton, forceButton, deleteButton] =
    buttons();
  editButton.click();
  copyButton.click();
  refreshButton.click();
  forceButton.click();
  deleteButton.click();

  expect(add).toHaveBeenCalledTimes(1);
  expect(edit).toHaveBeenCalledWith(datasets[0]);
  expect(copy).toHaveBeenCalledWith(datasets[0]);
  expect(refresh).toHaveBeenCalledWith(datasets[0]);
  expect(forceRefresh).toHaveBeenCalledWith(datasets[0]);
  expect(remove).toHaveBeenCalledWith(datasets[0]);

  fixture.componentRef.setInput('refreshing', true);
  await fixture.whenStable();
  expect(buttons()[2].disabled).toBe(true);
  expect(buttons()[3].disabled).toBe(true);
});
