import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import {
  EndTimeType,
  ExtractionRuleMode,
  LastUpdateMode,
  ParamType,
  TimeUnit,
  UpdateIntervalMode,
} from '../model';
import { SpiderPaginationService } from './spider-pagination.service';

it.each([
  [undefined, true],
  [null, true],
  [true, true],
  [false, false],
])('getById 將 retainHistory %s 正規化為 %s', async (value, expected) => {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      SpiderPaginationService,
    ],
  });
  const service = TestBed.inject(SpiderPaginationService);
  const http = TestBed.inject(HttpTestingController);
  const result = firstValueFrom(service.getById('history'));
  http.expectOne('/spider-pagination?spiderPaginationId=history').flush({
    spiderPaginationId: 'history',
    paginationConfig: {
      ...(value === undefined ? {} : { retainHistory: value }),
      paramSettings: [],
      updateControl: { lastUpdateDate: '2026-11-08T00:00:00+08:00' },
    },
  });
  expect((await result).paginationConfig.retainHistory).toBe(expected);
  http.verify();
});

it('getById 將表單需要的日期還原為 Date，並保留其他設定', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      SpiderPaginationService,
    ],
  });
  const service = TestBed.inject(SpiderPaginationService);
  const http = TestBed.inject(HttpTestingController);
  const result = firstValueFrom(service.getById('anidb/years'));
  const response = {
    spiderPaginationId: 'anidb/years',
    paginationConfig: {
      groupIdTemplate: 'anidb-{year}',
      itemRuleKey: 'items',
      itemIdPath: 'id',
      startUrl: 'https://example.com/{year}',
      nextPageUrlKey: 'nextUrl',
      requestIntervalMs: 1000,
      extractionRuleMode: ExtractionRuleMode.SELECT,
      extractionRuleList: [],
      paramSettings: [
        {
          seq: 1,
          paramKey: '{year}',
          type: ParamType.TIME_RANGE,
          staticList: [],
          startNumStr: '',
          endNumStr: '',
          numStep: 1,
          padZeros: false,
          startTime: '2026-01-01T00:00:00+08:00',
          timeFormat: 'yyyy',
          timeInterval: 1,
          timeIntervalUnit: TimeUnit.YEAR,
          endTimeConfig: {
            endTimeType: EndTimeType.FIXED,
            endTime: '2026-11-03T12:34:56+08:00',
            timeFormat: 'yyyy-MM-dd',
            offsetInterval: 0,
            offsetUnit: TimeUnit.DAY,
          },
        },
      ],
      updateControl: {
        lastUpdateMode: LastUpdateMode.FIXED,
        lastUpdateDate: '2026-11-02T10:00:00+08:00',
        lastUpdateTemplate: '',
        lastUpdateFormat: '',
        lastUpdateOffset: null,
        lastUpdateOffsetUnit: TimeUnit.DAY,
        updateIntervalMode: UpdateIntervalMode.FIXED,
        updateInterval: 1,
        updateIntervalUnit: TimeUnit.DAY,
        updateIntervalParamKey: '',
      },
    },
  };
  const expectedStartTime = new Date(
    response.paginationConfig.paramSettings[0].startTime
  );
  const expectedEndTime = new Date(
    response.paginationConfig.paramSettings[0].endTimeConfig.endTime
  );
  const expectedLastUpdateDate = new Date(
    response.paginationConfig.updateControl.lastUpdateDate
  );
  http
    .expectOne('/spider-pagination?spiderPaginationId=anidb%2Fyears')
    .flush(response);
  const actual = await result;
  const param = actual.paginationConfig.paramSettings[0];
  expect(param.startTime).toEqual(expectedStartTime);
  expect(param.endTimeConfig.endTime).toEqual(expectedEndTime);
  expect(actual.paginationConfig.updateControl.lastUpdateDate).toEqual(
    expectedLastUpdateDate
  );
  expect(actual.paginationConfig.groupIdTemplate).toBe('anidb-{year}');
  expect(actual.paginationConfig.itemRuleKey).toBe('items');
  expect(actual.paginationConfig.itemIdPath).toBe('id');
  expect(actual.paginationConfig.requestIntervalMs).toBe(1000);
  http.verify();
});

it('getById 將缺少的項目設定還原為空字串，避免文字欄位以數字解析', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      SpiderPaginationService,
    ],
  });
  const service = TestBed.inject(SpiderPaginationService);
  const http = TestBed.inject(HttpTestingController);
  const result = firstValueFrom(service.getById('legacy'));
  http.expectOne('/spider-pagination?spiderPaginationId=legacy').flush({
    spiderPaginationId: 'legacy',
    paginationConfig: {
      itemRuleKey: null,
      itemIdPath: null,
      paramSettings: [],
      updateControl: { lastUpdateDate: null },
    },
  });
  const actual = await result;
  expect(actual.paginationConfig.itemRuleKey).toBe('');
  expect(actual.paginationConfig.itemIdPath).toBe('');
  http.verify();
});

it('previewParams 以 POST 送出目前設定，不帶 limit', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      SpiderPaginationService,
    ],
  });
  const service = TestBed.inject(SpiderPaginationService);
  const http = TestBed.inject(HttpTestingController);
  const body = { spiderPaginationId: 'anime' } as never;
  const result = firstValueFrom(service.previewParams(body));
  const req = http.expectOne('/spider-pagination/preview-params');
  expect(req.request.method).toBe('POST');
  expect(req.request.body).toEqual(body);
  const response = [
    { params: { year: '2026' }, groupId: 'anime-2026', startUrl: 'u' },
  ];
  req.flush(response);
  expect(await result).toEqual(response);
  http.verify();
});

it('update 與 previewParams 將 Date 轉為不帶時區的本地時間字串', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      SpiderPaginationService,
    ],
  });
  const service = TestBed.inject(SpiderPaginationService);
  const http = TestBed.inject(HttpTestingController);
  const body = {
    spiderPaginationId: 'anime',
    paginationConfig: {
      paramSettings: [
        {
          startTime: new Date(2026, 0, 1, 8, 30, 0, 5),
          endTimeConfig: { endTime: new Date('invalid') },
        },
      ],
      updateControl: { lastUpdateDate: new Date(2026, 11, 31, 23, 59, 59) },
    },
  } as never;
  service.update(body).subscribe();
  service.previewParams(body).subscribe();
  for (const url of [
    '/spider-pagination/update',
    '/spider-pagination/preview-params',
  ]) {
    const req = http.expectOne(url);
    const config = req.request.body.paginationConfig;
    expect(config.paramSettings[0].startTime).toBe('2026-01-01T08:30:00.005');
    expect(config.paramSettings[0].endTimeConfig.endTime).toBeNull();
    expect(config.updateControl.lastUpdateDate).toBe('2026-12-31T23:59:59.000');
    req.flush(null);
  }
  // 原物件不被修改，表單仍持有 Date
  expect(
    (body as any).paginationConfig.paramSettings[0].startTime
  ).toBeInstanceOf(Date);
  http.verify();
});
