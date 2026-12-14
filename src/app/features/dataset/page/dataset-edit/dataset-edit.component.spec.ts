import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { API_BASE_URL } from '../../../../core/tokens/api-base-url.token';
import { DatasetConfigType, GroupDataset } from '../../model';
import { GroupDatasetService } from '../../service/group-dataset.service';
import { SelectTableService } from '../../../../core/services/select-table.service';
import { DatasetFieldTableComponent } from '../../components/dataset-field-table/dataset-field-table.component';
import { DatasetEditComponent } from './dataset-edit.component';
import { DatasetService } from '../../service/dataset.service';
import { of } from 'rxjs';
import { ExtractionStepCondition } from '../../../spider/model';

const groupWithCommonFields = {
  groupName: 'group',
  config: {
    commonFieldList: [
      {
        seq: 1,
        type: 'path',
        key: 'common-key',
        label: 'Common',
        fixedString: '',
        replaceRegular: '',
        replaceRegularTo: '',
      },
    ],
  },
} as unknown as GroupDataset;

describe('Dataset signal form validation', () => {
  it('reacts to configuration changes and includes nested table validation without subscriptions', async () => {
    await TestBed.configureTestingModule({
      imports: [DatasetEditComponent],
      providers: [
        provideTranslateService(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost' },
      ],
    }).compileComponents();
    vi.spyOn(
      TestBed.inject(GroupDatasetService),
      'getGroupDataset'
    ).mockReturnValue(of(groupWithCommonFields));
    const fixture = TestBed.createComponent(DatasetEditComponent);
    const component = fixture.componentInstance;
    const fields = component.form;
    fields.name().value.set('dataset');
    fields.config.groupName().value.set('group');
    fields.config.type().value.set(DatasetConfigType.text);
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('app-signal-code-editor code-editor')
    ).not.toBeNull();
    expect(fields().valid()).toBe(true);
    fields.config.type().value.set(DatasetConfigType.file);
    expect(fields.config.filePath().invalid()).toBe(true);
    fields.config.filePath().value.set('/data/file.json');
    fields.config.filing().value.set(true);
    expect(fields.config.filingRegular().invalid()).toBe(true);
    fields.config.type().value.set(DatasetConfigType.all);
    expect(fields.config.filingRegular().valid()).toBe(true);
    const table = fixture.debugElement.query(
      By.directive(DatasetFieldTableComponent)
    ).componentInstance as DatasetFieldTableComponent;
    fields.config.fieldList().value.set([table.createRow()]);
    expect(fields().invalid()).toBe(true);
    fields.config.fieldList[0].key().value.set('key');
    fields.config.fieldList[0].label().value.set('label');
    expect(fields().valid()).toBe(true);
    const service = TestBed.inject(DatasetService);
    vi.spyOn(service, 'existDataset').mockReturnValue(of(false));
    const save = vi
      .spyOn(service, 'updateDataset')
      .mockReturnValue(of(undefined));
    component.update(false, 'save');
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'dataset',
        config: expect.objectContaining({
          fieldList: [expect.objectContaining({ key: 'key', label: 'label' })],
        }),
      })
    );
    const groupService = TestBed.inject(GroupDatasetService);
    vi.spyOn(groupService, 'getAllGroupDataset').mockReturnValue(of([]));
    const selection = vi
      .spyOn(TestBed.inject(SelectTableService), 'selectSingleGroupDataset')
      .mockReturnValue(of({ groupName: 'selected-group' } as GroupDataset));
    const groupControl: HTMLElement = fixture.nativeElement.querySelector(
      'app-signal-field[label="dataset.groupName"] [role="group"]'
    );
    expect(groupControl.textContent).toContain('group');
    groupControl.querySelector<HTMLButtonElement>('.selection-button')!.click();
    await fixture.whenStable();
    expect(selection).toHaveBeenCalledWith([]);
    expect(fields.config.groupName().value()).toBe('selected-group');
    expect(groupControl.querySelectorAll('mat-chip-row')).toHaveLength(1);
    component.update(false, 'save');
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({ groupName: 'selected-group' }),
      })
    );
    groupControl
      .querySelector<HTMLButtonElement>('mat-chip-row button')!
      .click();
    await fixture.whenStable();
    expect(fields.config.groupName().value()).toBe('');
    expect(fields.config.groupName().invalid()).toBe(true);
    expect(groupControl.querySelector('mat-chip-row')).toBeNull();
    save.mockClear();
    component.update(false, 'save');
    expect(save).not.toHaveBeenCalled();
  });
});

it('載入資料時一次初始化欄位，編輯不被覆寫，重新載入清除缺少的舊值', async () => {
  await TestBed.configureTestingModule({
    imports: [DatasetEditComponent],
    providers: [
      provideTranslateService(),
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: 'http://localhost' },
      {
        provide: ActivatedRoute,
        useValue: {
          paramMap: of(convertToParamMap({ name: 'dataset' })),
          snapshot: { queryParamMap: convertToParamMap({}), queryParams: {} },
        },
      },
    ],
  }).compileComponents();
  const service = TestBed.inject(DatasetService);
  const source = {
    name: 'dataset',
    config: {
      type: DatasetConfigType.text,
      groupName: 'group',
      spiderText: 'loaded',
      autoImageDownload: true,
      imageByKey: 'legacy-image',
      fieldList: [{ seq: 1, key: 'key', label: 'Label' }],
    },
  };
  vi.spyOn(service, 'findDataset').mockReturnValue(of(source as any));
  const getGroup = vi
    .spyOn(TestBed.inject(GroupDatasetService), 'getGroupDataset')
    .mockReturnValue(of(groupWithCommonFields));
  const fixture = TestBed.createComponent(DatasetEditComponent);
  await fixture.whenStable();
  const component = fixture.componentInstance;
  expect(component.isEditMode).toBe(true);
  // 所屬群組的共用欄位唯讀顯示，不併入 dataset 自身的 fieldList
  expect(getGroup).toHaveBeenCalledWith('group');
  const commonRows = fixture.nativeElement.querySelectorAll(
    '.common-fields-table tbody tr'
  );
  expect(commonRows).toHaveLength(1);
  expect(commonRows[0].textContent).toContain('common-key');
  expect(component.form().value().config.fieldList).toHaveLength(1);
  expect(
    fixture.nativeElement.querySelector(
      'app-signal-field[label="g.name"] input'
    ).disabled
  ).toBe(true);
  expect(
    fixture.nativeElement.querySelectorAll('.form-actions button')
  ).toHaveLength(2);
  expect(component.form.config.fieldList[0].fixedString().value()).toBe('');
  expect(component.form().value().config).not.toHaveProperty(
    'autoImageDownload'
  );
  expect(component.form().value().config).not.toHaveProperty('imageByKey');
  expect(source.config.autoImageDownload).toBe(true);
  vi.spyOn(service, 'existDataset').mockReturnValue(of(true));
  const save = vi
    .spyOn(service, 'updateDataset')
    .mockReturnValue(of(undefined));
  component.update(false, 'save');
  expect(save).toHaveBeenCalledTimes(1);
  expect(save.mock.calls[0][0].config).not.toHaveProperty('autoImageDownload');
  expect(save.mock.calls[0][0].config).not.toHaveProperty('imageByKey');

  expect(component.form().dirty()).toBe(false);
  expect(
    fixture.nativeElement.querySelectorAll('app-generic-table tbody tr').length
  ).toBeGreaterThan(0);
  component.form.config.fieldList[0].label().value.set('Edited');
  await fixture.whenStable();
  expect(component.form.config.fieldList[0].label().value()).toBe('Edited');
  expect(source.config.fieldList[0].label).toBe('Label');
  component.form.config.filePath().value.set('old');
  component.dataset.set({
    ...source,
    config: { ...source.config, fieldList: [] },
  } as any);
  await fixture.whenStable();
  expect(component.form.config.filePath().value()).toBe('');
  expect(component.form.config.fieldList().value()).toEqual([]);
});

it('透過共用選單切換來源時保留條件欄位與歸檔清除行為', async () => {
  await TestBed.configureTestingModule({
    imports: [DatasetEditComponent],
    providers: [
      provideTranslateService(),
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: 'http://localhost' },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(DatasetEditComponent);
  const component = fixture.componentInstance;
  component.form.config.type().value.set(DatasetConfigType.file);
  component.form.config.filing().value.set(true);
  component.form.config.filingRegular().value.set('old-pattern');
  component.form.config.filingTrashEmptyFolder().value.set(true);
  await fixture.whenStable();
  const page: HTMLElement = fixture.nativeElement;
  const select = page.querySelector<HTMLSelectElement>(
    'app-signal-field[label="dataset.filterType"] select'
  )!;
  expect(
    page.querySelector('app-signal-field[label="dataset.filePath"]')
  ).not.toBeNull();
  select.value = DatasetConfigType.all;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change'));
  await fixture.whenStable();
  expect(component.configType).toBe(DatasetConfigType.all);
  expect(component.filingControl().value()).toBe(false);
  expect(component.filingRegularControl().value()).toBe('');
  expect(component.form.config.filingTrashEmptyFolder().value()).toBe(false);
  expect(
    page.querySelector('app-signal-field[label="dataset.filePath"]')
  ).toBeNull();

  expect(
    page.querySelector('app-signal-field[label="dataset.imageByKey"]')
  ).toBeNull();
  expect(component.form().value().config).not.toHaveProperty(
    'autoImageDownload'
  );
  expect(component.form().value().config).not.toHaveProperty('imageByKey');

  select.value = DatasetConfigType.pagination;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change'));
  await fixture.whenStable();
  expect(component.spiderPaginationControl().invalid()).toBe(true);
  expect(
    page.querySelector(
      'app-signal-field[label="dataset.pagination"] [role="group"]'
    )
  ).not.toBeNull();
});

it('從群組頁新增時預先帶入群組，返回與提交後回到群組編輯頁', async () => {
  await TestBed.configureTestingModule({
    imports: [DatasetEditComponent],
    providers: [
      provideTranslateService(),
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: 'http://localhost' },
      {
        provide: ActivatedRoute,
        useValue: {
          paramMap: of(convertToParamMap({})),
          snapshot: {
            queryParamMap: convertToParamMap({ fromGroup: 'group' }),
            queryParams: { fromGroup: 'group' },
          },
        },
      },
    ],
  }).compileComponents();
  vi.spyOn(
    TestBed.inject(GroupDatasetService),
    'getGroupDataset'
  ).mockReturnValue(of(groupWithCommonFields));
  const navigate = vi
    .spyOn(TestBed.inject(Router), 'navigate')
    .mockResolvedValue(true);
  const fixture = TestBed.createComponent(DatasetEditComponent);
  await fixture.whenStable();
  const component = fixture.componentInstance;
  expect(component.isCreateMode).toBe(true);
  expect(component.form.config.groupName().value()).toBe('group');
  // 從群組頁進入時群組不可修改
  expect(component.form.config.groupName().disabled()).toBe(true);
  expect(component.form.name().disabled()).toBe(false);
  component.onBack();
  expect(navigate).toHaveBeenLastCalledWith(['group-dataset-edit', 'group']);
  const service = TestBed.inject(DatasetService);
  vi.spyOn(service, 'existDataset').mockReturnValue(of(false));
  const save = vi
    .spyOn(service, 'updateDataset')
    .mockReturnValue(of(undefined));
  component.form.name().value.set('new-dataset');
  component.update(true, 'commit');
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      name: 'new-dataset',
      config: expect.objectContaining({ groupName: 'group' }),
    })
  );
  expect(navigate).toHaveBeenLastCalledWith(['group-dataset-edit', 'group']);
});

it('extractionConditions 不需 seq，載入與儲存維持契約欄位並依條件顯示欄位', async () => {
  await TestBed.configureTestingModule({
    imports: [DatasetEditComponent],
    providers: [
      provideTranslateService(),
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: 'http://localhost' },
      {
        provide: ActivatedRoute,
        useValue: {
          paramMap: of(convertToParamMap({ name: 'dataset' })),
          snapshot: { queryParamMap: convertToParamMap({}), queryParams: {} },
        },
      },
    ],
  }).compileComponents();
  const service = TestBed.inject(DatasetService);
  const conditions = [
    {
      conditionType: ExtractionStepCondition.CONTAINS,
      key: 'name',
      value: 'abc',
      ignoreCase: true,
    },
    {
      conditionType: ExtractionStepCondition.IF_KEY_EMPTY,
      key: 'size',
      value: '',
      ignoreCase: false,
    },
  ];
  vi.spyOn(service, 'findDataset').mockReturnValue(
    of({
      name: 'dataset',
      config: {
        type: DatasetConfigType.text,
        groupName: 'group',
        fieldList: [],
        extractionConditions: conditions,
      },
    } as any)
  );
  vi.spyOn(
    TestBed.inject(GroupDatasetService),
    'getGroupDataset'
  ).mockReturnValue(of(groupWithCommonFields));
  const fixture = TestBed.createComponent(DatasetEditComponent);
  await fixture.whenStable();
  const component = fixture.componentInstance;

  // Signal Forms 會在陣列項目加上追蹤用的 Symbol，以序列化結果（即送出內容）比對
  const plain = (value: unknown) => JSON.parse(JSON.stringify(value));
  expect(plain(component.form.config.extractionConditions().value())).toEqual(
    conditions
  );
  const rows: HTMLElement[] = [
    ...fixture.nativeElement.querySelectorAll(
      'app-extraction-condition-table tr[mat-row]'
    ),
  ];
  expect(rows).toHaveLength(2);
  // CONTAINS 顯示值與忽略大小寫；IF_KEY_EMPTY 只顯示 key
  expect(rows[0].querySelectorAll('input.form-control')).toHaveLength(2);
  expect(rows[0].querySelector('mat-checkbox')).not.toBeNull();
  expect(rows[1].querySelectorAll('input.form-control')).toHaveLength(1);
  expect(rows[1].querySelector('mat-checkbox')).toBeNull();

  vi.spyOn(service, 'existDataset').mockReturnValue(of(true));
  const save = vi
    .spyOn(service, 'updateDataset')
    .mockReturnValue(of(undefined));
  component.update(false, 'save');
  expect(plain(save.mock.calls[0][0].config!.extractionConditions)).toEqual(
    conditions
  );

  // 顯示中的 key／值不可為空；條件改為 ALWAYS 後不再要求
  const [first, second] = [
    component.form.config.extractionConditions[0],
    component.form.config.extractionConditions[1],
  ];
  second.key().value.set('');
  expect(second.key().invalid()).toBe(true);
  first.value().value.set('');
  expect(first.value().invalid()).toBe(true);
  expect(component.form().invalid()).toBe(true);
  second.conditionType().value.set(ExtractionStepCondition.ALWAYS);
  first.conditionType().value.set(ExtractionStepCondition.IF_KEY_EMPTY);
  expect(second.key().invalid()).toBe(false);
  expect(first.value().invalid()).toBe(false);
  expect(component.form().invalid()).toBe(false);
});
