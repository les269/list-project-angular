import { TestBed } from '@angular/core/testing';
import { SpiderJobService } from '../../../spider/services/spider-job.service';
import { SpiderJobStore } from '../../../../core/stores/spider-job.store';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { SelectTableService } from '../../../../core/services/select-table.service';
import { ApiRequestConfigService } from '../../../api-request-config/service/api-request-config.service';
import { SpiderConfigService } from '../../../spider/services/spider-config.service';
import { GroupDatasetService } from '../../service/group-dataset.service';
import { GroupDatasetConfigType, GroupDatasetFieldType } from '../../model';
import { GroupDatasetApiTableComponent } from '../../components/group-dataset-api-table/group-dataset-api-table.component';
import { GroupDatasetSpiderTableComponent } from '../../components/group-dataset-spider-table/group-dataset-spider-table.component';
import { GroupDatasetEditComponent } from './group-dataset-edit.component';
import { DatasetEditDialogComponent } from '../../components/dataset-edit-dialog/dataset-edit-dialog.component';
import { ForceRefreshDatasetDialogComponent } from '../../components/force-refresh-dataset-dialog/force-refresh-dataset-dialog.component';
import { DatasetService } from '../../service/dataset.service';
import { MessageBoxService } from '../../../../core/services/message-box.service';
import { Router } from '@angular/router';

it('完整載入隱藏清單，切換資料來源保留編輯，儲存包含所有清單', async () => {
  const source = {
    groupName: 'group',
    config: {
      byKey: 'id',
      imageSaveFolder: 'C:/images',
      autoImageDownload: true,
      imageByKey: 'imageUrl',
      type: GroupDatasetConfigType.spider,
      groupDatasetFieldList: [
        {
          seq: 1,
          key: 'id',
          label: 'ID',
          type: GroupDatasetFieldType.string,
          replaceValueMapName: 'legacy-map',
        },
      ],
      groupDatasetSpiderList: [
        {
          seq: 1,
          spiderId: 'crawler',
          label: 'Crawler',
          isDefault: true,
          visibleJson: true,
          visibleUrl: false,
        },
      ],
      groupDatasetApiList: [{ seq: 1, apiId: 'api', label: 'API' }],
      commonFieldList: [
        {
          seq: 1,
          type: 'fileName',
          key: 'common-key',
          label: 'Common',
          fixedString: '',
          replaceRegular: '',
          replaceRegularTo: '',
        },
      ],
    },
  };
  const expectedSource = {
    ...source,
    config: {
      ...source.config,
      groupDatasetFieldList: [
        {
          seq: 1,
          key: 'id',
          label: 'ID',
          type: GroupDatasetFieldType.string,
          required: false,
        },
      ],
      // 舊資料無 useRegular 且未設定替換正則，預設為 false
      commonFieldList: source.config.commonFieldList.map(field => ({
        ...field,
        useRegular: false,
      })),
    },
  };
  const service = {
    getGroupDataset: vi.fn(() => of(source)),
    existGroupDataset: vi.fn(() => of(true)),
    updateGroupDataset: vi.fn(() => of(undefined)),
  };
  const spiderConfigs = [{ spiderId: 'new-spider', description: 'New spider' }];
  const selectSingleSpider = vi.fn(() => of(spiderConfigs[0]));
  await TestBed.configureTestingModule({
    imports: [GroupDatasetEditComponent],
    providers: [
      provideTranslateService(),
      provideRouter([]),
      {
        provide: ActivatedRoute,
        useValue: { paramMap: of(convertToParamMap({ name: 'group' })) },
      },
      { provide: GroupDatasetService, useValue: service },
      { provide: SnackbarService, useValue: { openI18N: vi.fn() } },
      {
        provide: DatasetService,
        useValue: { getDatasetListByGroup: () => of([]) },
      },
      { provide: SelectTableService, useValue: { selectSingleSpider } },
      { provide: ApiRequestConfigService, useValue: { getAll: () => of([]) } },
      {
        provide: SpiderConfigService,
        useValue: { getAll: () => of(spiderConfigs) },
      },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(GroupDatasetEditComponent);
  await fixture.whenStable();
  const component = fixture.componentInstance;
  const page: HTMLElement = fixture.nativeElement;
  expect(component.isEditMode).toBe(true);
  expect(
    page.querySelector<HTMLInputElement>(
      'app-signal-field[label="dataset.groupName"] input'
    )!.disabled
  ).toBe(true);
  expect(page.querySelectorAll('.form-grid label.require')).toHaveLength(2);
  expect(page.querySelectorAll('.form-actions button')).toHaveLength(2);
  const sourceType = page.querySelector<HTMLSelectElement>(
    'app-signal-field[label="dataset.getDataType"] select'
  )!;
  const changeSource = (value: GroupDatasetConfigType) => {
    sourceType.value = value;
    sourceType.dispatchEvent(new Event('input', { bubbles: true }));
    sourceType.dispatchEvent(new Event('change'));
  };
  expect(JSON.parse(JSON.stringify(component.form().value()))).toEqual(
    expectedSource
  );
  expect(
    page.querySelector('app-group-dataset-field-table app-chip-select-button')
  ).toBeNull();
  expect(source.config.groupDatasetFieldList[0].replaceValueMapName).toBe(
    'legacy-map'
  );
  expect(component.form().dirty()).toBe(false);
  expect(
    fixture.debugElement.query(By.directive(GroupDatasetApiTableComponent))
  ).toBeNull();
  component.update(false, 'save');
  expect(
    JSON.parse(JSON.stringify(service.updateGroupDataset.mock.calls.at(-1)))
  ).toEqual([expectedSource]);
  component.form.config.groupDatasetSpiderList[0]
    .label()
    .value.set('Changed crawler');
  changeSource(GroupDatasetConfigType.api);
  await fixture.whenStable();
  expect(
    fixture.debugElement.query(By.directive(GroupDatasetSpiderTableComponent))
  ).toBeNull();
  component.form.config.groupDatasetApiList[0].label().value.set('Changed API');
  changeSource(GroupDatasetConfigType.spider);
  await fixture.whenStable();
  expect(component.form.config.groupDatasetSpiderList[0].label().value()).toBe(
    'Changed crawler'
  );
  changeSource(GroupDatasetConfigType.api);
  await fixture.whenStable();
  expect(component.form.config.groupDatasetApiList[0].label().value()).toBe(
    'Changed API'
  );
  component.update(false, 'save');
  expect(service.updateGroupDataset).toHaveBeenLastCalledWith(
    expect.objectContaining({
      config: expect.objectContaining({
        groupDatasetSpiderList: [
          expect.objectContaining({ label: 'Changed crawler' }),
        ],
        groupDatasetApiList: [
          expect.objectContaining({ label: 'Changed API' }),
        ],
      }),
    })
  );
  expect(source.config.groupDatasetSpiderList[0].label).toBe('Crawler');
  changeSource(GroupDatasetConfigType.spider);
  await fixture.whenStable();
  page
    .querySelector<HTMLButtonElement>(
      'app-group-dataset-spider-table app-chip-select-button .selection-button'
    )!
    .click();
  await fixture.whenStable();
  expect(selectSingleSpider).toHaveBeenCalledWith(spiderConfigs);
  expect(
    component.form.config.groupDatasetSpiderList[0].spiderId().value()
  ).toBe('new-spider');
  component.update(false, 'save');
  expect(service.updateGroupDataset).toHaveBeenLastCalledWith(
    expect.objectContaining({
      config: expect.objectContaining({
        type: 'spider',
        groupDatasetSpiderList: [
          expect.objectContaining({ spiderId: 'new-spider', isDefault: true }),
        ],
      }),
    })
  );
  const fieldType = page.querySelector<HTMLSelectElement>(
    'app-group-dataset-field-table select'
  )!;
  expect(Array.from(fieldType.options, option => option.value)).toEqual(
    expect.arrayContaining(['jsonObject', 'jsonArray'])
  );
  for (const type of ['jsonObject', 'jsonArray', 'number', 'date']) {
    fieldType.value = type;
    fieldType.dispatchEvent(new Event('input', { bubbles: true }));
    fieldType.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    component.update(false, 'save');
    expect(service.updateGroupDataset).toHaveBeenLastCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({
          groupDatasetFieldList: [expect.objectContaining({ type })],
        }),
      })
    );
  }
  expect(
    page.querySelector('app-group-dataset-field-table app-signal-field')
  ).toBeNull();
  const requiredCheckbox = page.querySelector<HTMLInputElement>(
    'app-group-dataset-field-table input[type="checkbox"]'
  )!;
  expect(requiredCheckbox.checked).toBe(false);
  requiredCheckbox.click();
  await fixture.whenStable();
  component.update(false, 'save');
  expect(service.updateGroupDataset).toHaveBeenLastCalledWith(
    expect.objectContaining({
      config: expect.objectContaining({
        groupDatasetFieldList: [expect.objectContaining({ required: true })],
      }),
    })
  );
  const autoDownload = page.querySelector<HTMLInputElement>(
    'app-signal-field[label="dataset.autoImageDownload"] input'
  )!;
  expect(autoDownload.checked).toBe(true);
  expect(
    page.querySelector<HTMLInputElement>(
      'app-signal-field[label="dataset.imageByKey"] input'
    )!.value
  ).toBe('imageUrl');
  component.form.config.imageByKey().value.set('');
  await fixture.whenStable();
  service.updateGroupDataset.mockClear();
  component.update(false, 'save');
  expect(component.form.config.imageByKey().invalid()).toBe(true);
  expect(service.updateGroupDataset).not.toHaveBeenCalled();
  autoDownload.click();
  await fixture.whenStable();
  expect(component.form.config.imageByKey().valid()).toBe(true);
  expect(
    page.querySelector('app-signal-field[label="dataset.imageByKey"]')
  ).toBeNull();
  component.update(false, 'save');
  expect(service.updateGroupDataset).toHaveBeenLastCalledWith(
    expect.objectContaining({
      config: expect.objectContaining({
        autoImageDownload: false,
        imageByKey: '',
        imageSaveFolder: 'C:/images',
      }),
    })
  );
  autoDownload.click();
  await fixture.whenStable();
  const imageKey = page.querySelector<HTMLInputElement>(
    'app-signal-field[label="dataset.imageByKey"] input'
  )!;
  imageKey.value = 'cover';
  imageKey.dispatchEvent(new Event('input', { bubbles: true }));
  await fixture.whenStable();
  component.update(false, 'save');
  expect(service.updateGroupDataset).toHaveBeenLastCalledWith(
    expect.objectContaining({
      config: expect.objectContaining({
        autoImageDownload: true,
        imageByKey: 'cover',
        imageSaveFolder: 'C:/images',
      }),
    })
  );
});

it.each([null, undefined])(
  '舊 API 列的識別值與標籤為 %s 時，切換 API 可重新選取並儲存',
  async emptyValue => {
    const legacyApi = {
      seq: 1,
      name: 'legacy-api',
      apiId: emptyValue,
      label: emptyValue,
    };
    const source = {
      groupName: 'group',
      config: {
        byKey: 'id',
        imageSaveFolder: '',
        type: GroupDatasetConfigType.spider,
        groupDatasetFieldList: [],
        groupDatasetSpiderList: [],
        groupDatasetApiList: [legacyApi],
      },
    };
    const updateGroupDataset = vi.fn(() => of(undefined));
    const selectedApi = { apiId: 'selected-api', description: 'API' };
    await TestBed.configureTestingModule({
      imports: [GroupDatasetEditComponent],
      providers: [
        provideTranslateService(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ name: 'group' })) },
        },
        {
          provide: GroupDatasetService,
          useValue: {
            getGroupDataset: () => of(source),
            existGroupDataset: () => of(true),
            updateGroupDataset,
          },
        },
        { provide: SnackbarService, useValue: { openI18N: vi.fn() } },
        {
          provide: DatasetService,
          useValue: { getDatasetListByGroup: () => of([]) },
        },
        {
          provide: SelectTableService,
          useValue: { selectSingleApi: () => of(selectedApi) },
        },
        {
          provide: ApiRequestConfigService,
          useValue: { getAll: () => of([selectedApi]) },
        },
        { provide: SpiderConfigService, useValue: { getAll: () => of([]) } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(GroupDatasetEditComponent);
    await fixture.whenStable();
    const component = fixture.componentInstance;
    expect(component.form.config.autoImageDownload().value()).toBe(false);
    expect(component.form.config.imageByKey().value()).toBe('');
    component.form.config.type().value.set(GroupDatasetConfigType.api);
    await fixture.whenStable();

    const row = component.form.config.groupDatasetApiList[0];
    expect(row.apiId().value()).toBe('');
    expect(row.label().value()).toBe('');
    expect(row.apiId().invalid()).toBe(true);
    component.update(false, 'save');
    expect(updateGroupDataset).not.toHaveBeenCalled();
    fixture.nativeElement
      .querySelector(
        'app-group-dataset-api-table app-chip-select-button .selection-button'
      )
      .click();
    row.label().value.set('Selected API');
    await fixture.whenStable();
    component.update(false, 'save');
    expect(updateGroupDataset).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({
          groupDatasetApiList: [
            expect.objectContaining({
              seq: 1,
              apiId: 'selected-api',
              label: 'Selected API',
            }),
          ],
        }),
      })
    );
    expect(legacyApi.apiId).toBe(emptyValue);
    expect(legacyApi.label).toBe(emptyValue);
  }
);

it('以 dataset/group 列出群組資料集，新增與編輯帶入來源群組，刪除與複製後重新載入', async () => {
  const source = {
    groupName: 'group',
    config: {
      byKey: 'id',
      imageSaveFolder: '',
      type: GroupDatasetConfigType.spider,
      groupDatasetFieldList: [],
      groupDatasetSpiderList: [],
      groupDatasetApiList: [],
    },
  };
  const datasets = [
    { name: 'dataset-a', config: { type: 'file', groupName: 'group' } },
  ];
  const datasetService = {
    getDatasetListByGroup: vi.fn(() => of(datasets)),
    deleteDataset: vi.fn(() => of(undefined)),
    refreshData: vi.fn(() => of(undefined)),
  };
  await TestBed.configureTestingModule({
    imports: [GroupDatasetEditComponent],
    providers: [
      provideTranslateService(),
      provideRouter([]),
      {
        provide: ActivatedRoute,
        useValue: { paramMap: of(convertToParamMap({ name: 'group' })) },
      },
      {
        provide: GroupDatasetService,
        useValue: { getGroupDataset: () => of(source) },
      },
      { provide: DatasetService, useValue: datasetService },
      { provide: MessageBoxService, useValue: { openI18N: () => of('ok') } },
      { provide: SnackbarService, useValue: { openI18N: vi.fn() } },
      { provide: SelectTableService, useValue: {} },
      { provide: ApiRequestConfigService, useValue: { getAll: () => of([]) } },
      { provide: SpiderConfigService, useValue: { getAll: () => of([]) } },
      { provide: SpiderJobService, useValue: { getActive: () => of([]) } },
    ],
  }).compileComponents();
  const navigate = vi
    .spyOn(TestBed.inject(Router), 'navigate')
    .mockResolvedValue(true);
  const fixture = TestBed.createComponent(GroupDatasetEditComponent);
  await fixture.whenStable();
  const component = fixture.componentInstance;
  const page: HTMLElement = fixture.nativeElement;
  expect(datasetService.getDatasetListByGroup).toHaveBeenCalledWith('group');
  const rows = page.querySelectorAll('app-dataset-list-table tr[mat-row]');
  expect(rows).toHaveLength(1);
  expect(rows[0].textContent).toContain('dataset-a');
  component.onAddDataset();
  expect(navigate).toHaveBeenLastCalledWith(['dataset-edit'], {
    queryParams: { fromGroup: 'group' },
  });
  component.openFullDatasetEdit(datasets[0] as any);
  expect(navigate).toHaveBeenLastCalledWith(['dataset-edit', 'dataset-a'], {
    queryParams: { fromGroup: 'group' },
  });
  component.onDeleteDataset(datasets[0] as any);
  await fixture.whenStable();
  expect(datasetService.deleteDataset).toHaveBeenCalledWith('dataset-a');
  expect(datasetService.getDatasetListByGroup).toHaveBeenCalledTimes(2);
  component.onRefreshDataset(datasets[0] as any);
  expect(datasetService.refreshData).toHaveBeenCalledWith('dataset-a');
  expect(component.isRefreshing()).toBe(false);
  // 群組任務佔用此 Dataset 時停用該列刷新按鈕且不送出
  TestBed.inject(SpiderJobStore).setActiveJobs([
    { jobId: 'j', lockKeys: ['GROUP:group', 'DATASET:dataset-a'] } as any,
  ]);
  await fixture.whenStable();
  expect(component.lockedDatasetNames().has('dataset-a')).toBe(true);
  expect(
    page.querySelector<HTMLButtonElement>(
      'app-dataset-list-table button[aria-label="g.refresh dataset-a"]'
    )?.disabled
  ).toBe(true);
  component.onRefreshDataset(datasets[0] as any);
  expect(datasetService.refreshData).toHaveBeenCalledTimes(1);
  TestBed.inject(SpiderJobStore).setActiveJobs([]);
  await fixture.whenStable();
  const open = vi.spyOn(component.matDialog, 'open').mockReturnValue({
    afterClosed: () => of('copied'),
  } as any);
  component.onCopyDataset(datasets[0] as any);
  expect(open).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ data: { source: datasets[0] } })
  );
  await fixture.whenStable();
  expect(datasetService.getDatasetListByGroup).toHaveBeenCalledTimes(3);
  // 強制刷新依 dialog 選擇的項目分別傳送 force 與 forcePagination
  open.mockReturnValue({
    afterClosed: () => of({ force: false, forcePagination: true }),
  } as any);
  component.onForceRefreshDataset(datasets[0] as any);
  expect(open).toHaveBeenLastCalledWith(
    ForceRefreshDatasetDialogComponent,
    expect.objectContaining({ data: { dataset: datasets[0] } })
  );
  expect(datasetService.refreshData).toHaveBeenLastCalledWith(
    'dataset-a',
    false,
    true
  );
  // 取消時不送出
  open.mockReturnValue({ afterClosed: () => of(undefined) } as any);
  component.onForceRefreshDataset(datasets[0] as any);
  expect(datasetService.refreshData).toHaveBeenCalledTimes(2);
});

it('編輯 dataset 以 dialog 開啟，儲存後重新載入，完整編輯時導向編輯頁', async () => {
  const datasets = [{ name: 'dataset-a', config: { groupName: 'group' } }];
  const datasetService = {
    getDatasetListByGroup: vi.fn(() => of(datasets)),
  };
  await TestBed.configureTestingModule({
    imports: [GroupDatasetEditComponent],
    providers: [
      provideRouter([]),
      provideTranslateService(),
      {
        provide: ActivatedRoute,
        useValue: {
          paramMap: of(convertToParamMap({ name: 'group' })),
          snapshot: { queryParams: {} },
        },
      },
      {
        provide: GroupDatasetService,
        useValue: {
          getGroupDataset: () =>
            of({
              groupName: 'group',
              config: {
                byKey: 'id',
                imageSaveFolder: '',
                type: GroupDatasetConfigType.spider,
                groupDatasetFieldList: [],
                groupDatasetSpiderList: [],
                groupDatasetApiList: [],
              },
            }),
        },
      },
      { provide: DatasetService, useValue: datasetService },
      { provide: MessageBoxService, useValue: { openI18N: () => of('ok') } },
      { provide: SnackbarService, useValue: { openI18N: vi.fn() } },
      { provide: SelectTableService, useValue: {} },
      { provide: ApiRequestConfigService, useValue: { getAll: () => of([]) } },
      { provide: SpiderConfigService, useValue: { getAll: () => of([]) } },
    ],
  }).compileComponents();
  const navigate = vi
    .spyOn(TestBed.inject(Router), 'navigate')
    .mockResolvedValue(true);
  const fixture = TestBed.createComponent(GroupDatasetEditComponent);
  await fixture.whenStable();
  const component = fixture.componentInstance;
  let result: string | undefined = 'saved';
  const open = vi
    .spyOn(component.matDialog, 'open')
    .mockImplementation(() => ({ afterClosed: () => of(result) }) as any);

  component.onEditDataset(datasets[0] as any);
  expect(open).toHaveBeenCalledWith(
    DatasetEditDialogComponent,
    expect.objectContaining({ data: { dataset: datasets[0] } })
  );
  await fixture.whenStable();
  expect(datasetService.getDatasetListByGroup).toHaveBeenCalledTimes(2);
  expect(navigate).not.toHaveBeenCalled();

  result = 'openFull';
  component.onEditDataset(datasets[0] as any);
  expect(navigate).toHaveBeenLastCalledWith(['dataset-edit', 'dataset-a'], {
    queryParams: { fromGroup: 'group' },
  });

  result = undefined;
  navigate.mockClear();
  component.onEditDataset(datasets[0] as any);
  await fixture.whenStable();
  expect(navigate).not.toHaveBeenCalled();
  expect(datasetService.getDatasetListByGroup).toHaveBeenCalledTimes(2);
});
