import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let snackbarOpen: ReturnType<typeof vi.fn>;
  let translations: Record<string, string>;

  // 模擬 ngx-translate：查不到時回傳 key，並以 {{name}} 代入參數
  const instant = (key: string, params?: Record<string, string>) => {
    const template = translations[key];
    if (template === undefined) {
      return key;
    }
    return template.replace(
      /\{\{\s*(\w+)\s*\}\}/g,
      (_, name: string) => params?.[name] ?? ''
    );
  };

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    snackbarOpen = vi.fn();
    translations = {
      'error.listSeparator': ', ',
      'error.FILE_NOT_FOUND': 'File not found: {{path}}',
      'error.SPIDER_JOB_CONFLICT': 'Jobs running: {{jobs}}',
      'error.SPIDER_PAGINATION_MISSING_DATA_ID':
        '{{itemRuleKey}}/{{itemIdPath}}/{{url}}',
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: MatSnackBar, useValue: { open: snackbarOpen } },
        { provide: TranslateService, useValue: { instant } },
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    vi.restoreAllMocks();
  });

  function flushError(body: object, status: number) {
    const errors: unknown[] = [];
    http.get('/api/test').subscribe({ error: e => errors.push(e) });
    httpTesting
      .expectOne('/api/test')
      .flush(body, { status, statusText: 'Error' });
    expect(errors).toHaveLength(1);
    return snackbarOpen.mock.calls[0][0] as string;
  }

  it('依 code 查翻譯並代入 args', () => {
    const message = flushError(
      {
        status: 404,
        detail: '檔案不存在: D:\\a.mp4',
        code: 'FILE_NOT_FOUND',
        args: { path: 'D:\\a.mp4' },
      },
      404
    );
    expect(message).toBe('File not found: D:\\a.mp4');
  });

  it('陣列參數以語系分隔符串接', () => {
    const message = flushError(
      {
        status: 409,
        code: 'SPIDER_JOB_CONFLICT',
        args: { jobs: ['a', 'b'] },
      },
      409
    );
    expect(message).toBe('Jobs running: a, b');
  });

  it('null 參數代入空字串', () => {
    const message = flushError(
      {
        status: 400,
        code: 'SPIDER_PAGINATION_MISSING_DATA_ID',
        args: { itemRuleKey: 'k', itemIdPath: null, url: 'u' },
      },
      400
    );
    expect(message).toBe('k//u');
  });

  it('查不到翻譯時顯示 detail', () => {
    const message = flushError(
      {
        status: 400,
        detail: '後端訊息',
        code: 'UNKNOWN_CODE',
        args: {},
      },
      400
    );
    expect(message).toBe('後端訊息');
  });

  it('非 ErrorResponse 格式維持原本的訊息格式', () => {
    const message = flushError({ message: 'boom', path: '/api/test' }, 500);
    expect(message).toBe('Error found (500): boom [/api/test]');
  });
});
