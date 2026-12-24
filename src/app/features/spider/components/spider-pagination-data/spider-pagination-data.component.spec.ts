import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { Observable, of, Subject, throwError } from 'rxjs';
import { MessageBoxService } from '../../../../core/services/message-box.service';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { SpiderJobStore } from '../../../../core/stores/spider-job.store';
import {
  SpiderJob,
  SpiderJobStatus,
  SpiderJobType,
  SpiderPaginationData,
} from '../../model';
import {
  SpiderJobService,
  SpiderPaginationDataService,
  SpiderService,
} from '../../services';
import { SpiderPaginationDataJsonComponent } from '../spider-pagination-data-json/spider-pagination-data-json.component';
import { SpiderPaginationDataComponent } from './spider-pagination-data.component';

const records: SpiderPaginationData[] = [
  {
    spiderPaginationId: 'anime',
    groupId: '2025',
    dataId: 'same-id',
    data: { title: 'Previous year' },
  },
  {
    spiderPaginationId: 'anime',
    groupId: '2026',
    dataId: 'same-id',
    data: { title: 'Current year' },
    lastSuccessTime: new Date('2026-11-09T00:00:00Z'),
  },
  {
    spiderPaginationId: 'anime',
    groupId: '2026',
    dataId: 'another-id',
    data: { title: 'Another record' },
  },
];

function createJob(force = false, groupId?: string): SpiderJob {
  return {
    jobId: 'job-1',
    jobType: SpiderJobType.PAGINATION,
    description: '分頁爬蟲 anime',
    lockKeys: ['PAGINATION:anime'],
    databaseKey: 'db',
    params: { spiderPaginationId: 'anime', force, groupId },
    status: SpiderJobStatus.QUEUED,
    message: null,
    createTime: '2026-12-07T10:00:00',
    startTime: null,
    endTime: null,
    progress: null,
  };
}

// 模擬任務送出後經 SSE 出現在進行中清單，再結束消失
function finishJob(
  refresh: Subject<SpiderJob>,
  jobStore: InstanceType<typeof SpiderJobStore>,
  job = createJob()
) {
  refresh.next(job);
  refresh.complete();
  jobStore.setActiveJobs([job]);
  jobStore.setActiveJobs([]);
}

async function setup(
  options: {
    pending?: Subject<SpiderPaginationData[]>;
    error?: boolean;
    records?: SpiderPaginationData[];
  } = {}
) {
  const refresh = new Subject<SpiderJob>();
  const dataService = {
    getBySpiderPaginationId: vi.fn((): Observable<SpiderPaginationData[]> => {
      if (options.pending) return options.pending;
      if (options.error) return throwError(() => new Error('Load failed'));
      return of(structuredClone(options.records ?? records));
    }),
  };
  const spiderService = {
    executePagination: vi.fn((): Observable<SpiderJob> => refresh),
  };
  const dialog = { open: vi.fn() };
  const snackbar = { openI18N: vi.fn() };
  // 預設確認強制刷新
  const messageBox = { openI18N: vi.fn(() => of('ok')) };
  await TestBed.configureTestingModule({
    imports: [SpiderPaginationDataComponent],
    providers: [
      provideTranslateService(),
      { provide: MAT_DIALOG_DATA, useValue: { spiderPaginationId: 'anime' } },
      { provide: MatDialogRef, useValue: { close: vi.fn() } },
      { provide: MatDialog, useValue: dialog },
      { provide: SpiderPaginationDataService, useValue: dataService },
      { provide: SpiderService, useValue: spiderService },
      { provide: SnackbarService, useValue: snackbar },
      { provide: MessageBoxService, useValue: messageBox },
      { provide: SpiderJobService, useValue: { getActive: () => of([]) } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(SpiderPaginationDataComponent);
  if (options.pending) {
    TestBed.tick();
  } else {
    await fixture.whenStable();
  }
  return {
    fixture,
    jobStore: TestBed.inject(SpiderJobStore),
    component: fixture.componentInstance,
    dataService,
    spiderService,
    refresh,
    dialog,
    snackbar,
    messageBox,
  };
}

// 依序為「刷新」與「強制刷新」按鈕
function refreshButtons(element: HTMLElement) {
  return [
    ...element.querySelectorAll<HTMLButtonElement>(
      'mat-dialog-content > div > button'
    ),
  ];
}

describe('SpiderPaginationDataComponent', () => {
  it('使用 mat-table 與 Material 分頁，可換頁及調整每頁筆數', async () => {
    const manyRecords = Array.from({ length: 55 }, (_, index) => ({
      ...records[0],
      dataId: `item-${index}`,
    }));
    const { fixture, dataService } = await setup({ records: manyRecords });
    const paginator =
      await TestbedHarnessEnvironment.loader(fixture).getHarness(
        MatPaginatorHarness
      );
    const rows = () => fixture.nativeElement.querySelectorAll('tbody tr');
    const firstId = () =>
      fixture.nativeElement.querySelector('tbody button').textContent.trim();
    expect(
      fixture.nativeElement.querySelector('table[mat-table]')
    ).not.toBeNull();
    expect(await paginator.getPageSize()).toBe(50);
    expect(rows()).toHaveLength(50);
    expect(firstId()).toBe('item-0');
    await paginator.goToNextPage();
    expect(rows()).toHaveLength(5);
    expect(firstId()).toBe('item-50');
    expect(await paginator.isNextPageDisabled()).toBe(true);
    await paginator.goToFirstPage();
    await paginator.setPageSize(25);
    expect(rows()).toHaveLength(25);
    expect(firstId()).toBe('item-0');
    expect(dataService.getBySpiderPaginationId).toHaveBeenCalledTimes(1);
  });

  it('分頁後切換 groupId，分頁筆數更新並回到第一頁', async () => {
    const manyRecords = Array.from({ length: 55 }, (_, index) => ({
      ...records[0],
      groupId: index < 30 ? '2025' : '2026',
      dataId: `item-${index}`,
    }));
    const { fixture, component } = await setup({ records: manyRecords });
    const paginator =
      await TestbedHarnessEnvironment.loader(fixture).getHarness(
        MatPaginatorHarness
      );
    await paginator.goToLastPage();
    const select: HTMLSelectElement =
      fixture.nativeElement.querySelector('select');
    select.value = '2026';
    select.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(component.dataSource.paginator?.pageIndex).toBe(0);
    expect(component.dataSource.filteredData).toHaveLength(25);
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(25);
    expect(
      fixture.nativeElement.querySelector('tbody button').textContent.trim()
    ).toBe('item-30');
    expect(await paginator.isPreviousPageDisabled()).toBe(true);
    expect(await paginator.isNextPageDisabled()).toBe(true);
  });

  it('刷新後資料縮減時回到第一頁，顯示完整剩餘資料', async () => {
    const manyRecords = Array.from({ length: 55 }, (_, index) => ({
      ...records[0],
      dataId: `item-${index}`,
    }));
    const { fixture, component, dataService, refresh, jobStore } = await setup({
      records: manyRecords,
    });
    const paginator =
      await TestbedHarnessEnvironment.loader(fixture).getHarness(
        MatPaginatorHarness
      );
    await paginator.goToLastPage();
    dataService.getBySpiderPaginationId.mockReturnValue(of(records));
    component.onForceRefresh();
    finishJob(refresh, jobStore, createJob(true));
    await fixture.whenStable();
    expect(component.dataSource.paginator?.pageIndex).toBe(0);
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(3);
    const reloadedPaginator =
      await TestbedHarnessEnvironment.loader(fixture).getHarness(
        MatPaginatorHarness
      );
    expect(await reloadedPaginator.isNextPageDisabled()).toBe(true);
  });

  it('點擊表頭依欄位排序，日期依時間先後，刷新後保留排序與每頁筆數', async () => {
    const sortRecords = [
      { ...records[0], dataId: 'b', createdTime: new Date('2026-03-01') },
      { ...records[0], dataId: 'c', createdTime: new Date('2026-01-01') },
      { ...records[0], dataId: 'a', createdTime: new Date('2026-02-01') },
    ];
    const { fixture, component, refresh, jobStore } = await setup({
      records: sortRecords,
    });
    const ids = () =>
      [...fixture.nativeElement.querySelectorAll('tbody button')].map(
        (button: HTMLElement) => button.textContent!.trim()
      );
    const header = (index: number) =>
      fixture.nativeElement.querySelectorAll('.mat-sort-header-container')[
        index
      ] as HTMLElement;
    header(1).click();
    await fixture.whenStable();
    expect(ids()).toEqual(['a', 'b', 'c']);
    header(2).click();
    await fixture.whenStable();
    expect(ids()).toEqual(['c', 'a', 'b']);
    header(2).click();
    await fixture.whenStable();
    expect(ids()).toEqual(['b', 'a', 'c']);
    component.pageSize.set(100);
    component.onRefresh();
    finishJob(refresh, jobStore);
    await fixture.whenStable();
    expect(component.sortState()).toEqual({
      active: 'createdTime',
      direction: 'desc',
    });
    expect(ids()).toEqual(['b', 'a', 'c']);
    expect(component.dataSource.paginator?.pageSize).toBe(100);
  });

  it('文字欄位排序不分大小寫', async () => {
    const { fixture } = await setup({
      records: ['Yuusha Ou GaoGaiGar Final', 'eX-Driver', 'Air'].map(
        dataId => ({ ...records[0], dataId })
      ),
    });
    const ids = () =>
      [...fixture.nativeElement.querySelectorAll('tbody button')].map(
        (button: HTMLElement) => button.textContent!.trim()
      );
    const header: HTMLElement = fixture.nativeElement.querySelectorAll(
      '.mat-sort-header-container'
    )[1];
    header.click();
    await fixture.whenStable();
    expect(ids()).toEqual(['Air', 'eX-Driver', 'Yuusha Ou GaoGaiGar Final']);
    header.click();
    await fixture.whenStable();
    expect(ids()).toEqual(['Yuusha Ou GaoGaiGar Final', 'eX-Driver', 'Air']);
  });

  it('預設顯示所選爬蟲的全部資料，依 groupId 篩選並可恢復全部', async () => {
    const { fixture, component, dataService } = await setup();
    expect(dataService.getBySpiderPaginationId).toHaveBeenCalledExactlyOnceWith(
      'anime'
    );
    const rows = () => fixture.nativeElement.querySelectorAll('tbody tr');
    const select: HTMLSelectElement =
      fixture.nativeElement.querySelector('select');
    expect(Array.from(select.options).map(option => option.value)).toEqual([
      '',
      '2025',
      '2026',
    ]);
    expect(rows()).toHaveLength(3);
    select.value = '2026';
    select.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(rows()).toHaveLength(2);
    expect(
      component.dataSource.filteredData.every(row => row.groupId === '2026')
    ).toBe(true);
    select.value = '';
    select.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(rows()).toHaveLength(3);
    expect(dataService.getBySpiderPaginationId).toHaveBeenCalledTimes(1);
  });

  it('相同 dataId 在不同分組時，點擊後開啟正確資料的 JSON dialog', async () => {
    const { fixture, component, dialog } = await setup();
    component.filterModel.set({ groupId: '2026' });
    await fixture.whenStable();
    const dataId: HTMLButtonElement =
      fixture.nativeElement.querySelector('tbody button');
    dataId.click();
    expect(dialog.open).toHaveBeenCalledWith(
      SpiderPaginationDataJsonComponent,
      {
        data: records[1],
        width: '900px',
        maxWidth: '95vw',
      }
    );
  });

  it('選擇分組時強制刷新確認後只刷新該分組，防止重複請求並重新取得全部資料', async () => {
    const {
      fixture,
      component,
      dataService,
      spiderService,
      refresh,
      snackbar,
      messageBox,
      jobStore,
    } = await setup();
    component.filterModel.set({ groupId: '2026' });
    const pending = new Subject<SpiderPaginationData[]>();
    dataService.getBySpiderPaginationId.mockReturnValue(pending);
    const [normalButton, button] = refreshButtons(fixture.nativeElement);
    button.click();
    await fixture.whenStable();
    expect(messageBox.openI18N).toHaveBeenCalledExactlyOnceWith(
      'msg.sureForceRefreshGroup',
      { params: { groupId: '2026' } }
    );
    expect(button.textContent).toContain('spiderPagination.refreshing');
    expect(normalButton.textContent).toContain('g.refresh');
    expect(normalButton.disabled).toBe(true);
    expect(spiderService.executePagination).toHaveBeenCalledExactlyOnceWith(
      'anime',
      true,
      '2026'
    );
    expect(button.disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('select').disabled).toBe(true);
    component.onForceRefresh();
    expect(spiderService.executePagination).toHaveBeenCalledTimes(1);
    const job = createJob(true, '2026');
    refresh.next(job);
    refresh.complete();
    jobStore.setActiveJobs([job]);
    TestBed.tick();
    // 背景執行中只提示已送出，不重新查詢；按鈕依任務鎖維持停用
    expect(snackbar.openI18N).toHaveBeenCalledWith('msg.jobSubmitted');
    expect(dataService.getBySpiderPaginationId).toHaveBeenCalledTimes(1);
    expect(button.textContent).toContain('spiderPagination.refreshing');
    expect(button.disabled).toBe(true);
    jobStore.setActiveJobs([]);
    TestBed.tick();
    expect(dataService.getBySpiderPaginationId).toHaveBeenCalledTimes(2);
    expect(button.disabled).toBe(true);
    const nextRecords = [...records, { ...records[2], dataId: 'new-id' }];
    pending.next(nextRecords);
    pending.complete();
    await fixture.whenStable();
    expect(component.rows()).toEqual(nextRecords);
    expect(component.filterModel().groupId).toBe('2026');
    expect(component.dataSource.filteredData).toHaveLength(3);
    expect(button.disabled).toBe(false);
  });

  it('未選分組時強制刷新使用全部資料的確認訊息', async () => {
    const { fixture, spiderService, messageBox } = await setup();
    refreshButtons(fixture.nativeElement)[1].click();
    await fixture.whenStable();
    expect(messageBox.openI18N).toHaveBeenCalledExactlyOnceWith(
      'msg.sureForceRefresh',
      { params: { groupId: '' } }
    );
    expect(spiderService.executePagination).toHaveBeenCalledExactlyOnceWith(
      'anime',
      true,
      undefined
    );
  });

  it('選擇分組時一般刷新只刷新該分組', async () => {
    const { fixture, component, spiderService } = await setup();
    component.filterModel.set({ groupId: '2025' });
    await fixture.whenStable();
    refreshButtons(fixture.nativeElement)[0].click();
    expect(spiderService.executePagination).toHaveBeenCalledExactlyOnceWith(
      'anime',
      false,
      '2025'
    );
  });

  it('取消強制刷新確認時不執行', async () => {
    const { fixture, spiderService, messageBox } = await setup();
    messageBox.openI18N.mockReturnValue(of(''));
    refreshButtons(fixture.nativeElement)[1].click();
    await fixture.whenStable();
    expect(messageBox.openI18N).toHaveBeenCalledTimes(1);
    expect(spiderService.executePagination).not.toHaveBeenCalled();
  });

  it('未選分組時一般刷新不需確認，傳送 force=false 且不指定分組', async () => {
    const {
      fixture,
      spiderService,
      dataService,
      refresh,
      messageBox,
      jobStore,
    } = await setup();
    const [button, forceButton] = refreshButtons(fixture.nativeElement);
    button.click();
    await fixture.whenStable();
    expect(messageBox.openI18N).not.toHaveBeenCalled();
    expect(spiderService.executePagination).toHaveBeenCalledExactlyOnceWith(
      'anime',
      false,
      undefined
    );
    expect(button.textContent).toContain('spiderPagination.refreshing');
    expect(forceButton.disabled).toBe(true);
    const job = createJob();
    refresh.next(job);
    refresh.complete();
    jobStore.setActiveJobs([job]);
    await fixture.whenStable();
    expect(dataService.getBySpiderPaginationId).toHaveBeenCalledTimes(1);
    expect(button.disabled).toBe(true);
    jobStore.setActiveJobs([]);
    await fixture.whenStable();
    expect(dataService.getBySpiderPaginationId).toHaveBeenCalledTimes(2);
    expect(button.disabled).toBe(false);
  });

  it('刷新後選取的分組已不存在時恢復全部資料', async () => {
    const { fixture, component, dataService, refresh, jobStore } =
      await setup();
    component.filterModel.set({ groupId: '2025' });
    dataService.getBySpiderPaginationId.mockReturnValue(of(records.slice(1)));
    component.onForceRefresh();
    const job = createJob(true);
    refresh.next(job);
    refresh.complete();
    jobStore.setActiveJobs([job]);
    jobStore.setActiveJobs([]);
    await fixture.whenStable();
    expect(component.filterModel().groupId).toBe('');
    expect(component.dataSource.filteredData).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('select').value).toBe('');
  });

  it('強制刷新失敗保留清單與篩選，解除鎖定並允許重試', async () => {
    const {
      fixture,
      component,
      dataService,
      spiderService,
      refresh,
      snackbar,
    } = await setup();
    component.filterModel.set({ groupId: '2026' });
    component.onForceRefresh();
    refresh.error(new Error('Execution failed'));
    await fixture.whenStable();
    expect(component.refreshing()).toBe(false);
    expect(component.dataSource.filteredData).toHaveLength(2);
    expect(component.filterModel().groupId).toBe('2026');
    expect(fixture.nativeElement.querySelector('button').disabled).toBe(false);
    expect(dataService.getBySpiderPaginationId).toHaveBeenCalledTimes(1);
    expect(snackbar.openI18N).not.toHaveBeenCalled();
    spiderService.executePagination.mockReturnValue(of(createJob(true)));
    component.onForceRefresh();
    await fixture.whenStable();
    expect(spiderService.executePagination).toHaveBeenCalledTimes(2);
    expect(snackbar.openI18N).toHaveBeenCalledWith('msg.jobSubmitted');
    // 任務尚未結束，不重新查詢
    expect(dataService.getBySpiderPaginationId).toHaveBeenCalledTimes(1);
  });

  it('其他畫面送出的任務佔用同一分頁爬蟲時停用按鈕，結束後重新查詢', async () => {
    const { fixture, dataService, spiderService, jobStore } = await setup();
    const [button, forceButton] = refreshButtons(fixture.nativeElement);
    jobStore.setActiveJobs([
      { ...createJob(true), jobId: 'other', lockKeys: ['PAGINATION:other'] },
    ]);
    await fixture.whenStable();
    expect(button.disabled).toBe(false);
    jobStore.setActiveJobs([createJob(true)]);
    await fixture.whenStable();
    expect(button.disabled).toBe(true);
    expect(forceButton.textContent).toContain('spiderPagination.refreshing');
    expect(button.textContent).toContain('g.refresh');
    button.click();
    expect(spiderService.executePagination).not.toHaveBeenCalled();
    jobStore.setActiveJobs([]);
    await fixture.whenStable();
    expect(dataService.getBySpiderPaginationId).toHaveBeenCalledTimes(2);
    expect(button.disabled).toBe(false);
  });

  it('載入期間顯示狀態並禁止強制刷新', async () => {
    const pending = new Subject<SpiderPaginationData[]>();
    const { fixture, component, spiderService } = await setup({ pending });
    expect(
      fixture.nativeElement.querySelector('[role="status"]').textContent
    ).toContain('g.loading');
    component.onForceRefresh();
    expect(spiderService.executePagination).not.toHaveBeenCalled();
    pending.next([]);
    pending.complete();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('tbody').textContent).toContain(
      'g.noData'
    );
  });

  it('載入失敗顯示重試入口，重試成功後顯示資料', async () => {
    const { fixture, component, dataService } = await setup({ error: true });
    const alert: HTMLElement =
      fixture.nativeElement.querySelector('[role="alert"]');
    expect(alert.textContent).toContain('spiderPagination.loadFailed');
    dataService.getBySpiderPaginationId.mockReturnValue(of(records));
    alert.querySelector('button')!.click();
    await fixture.whenStable();
    expect(component.rows()).toEqual(records);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('關閉 dialog 後停止訂閱，不顯示已送出訊息，任務結束也不重新查詢', async () => {
    const { fixture, component, refresh, snackbar, dataService, jobStore } =
      await setup();
    component.onForceRefresh();
    fixture.destroy();
    finishJob(refresh, jobStore, createJob(true));
    expect(snackbar.openI18N).not.toHaveBeenCalled();
    expect(dataService.getBySpiderPaginationId).toHaveBeenCalledTimes(1);
  });
});
