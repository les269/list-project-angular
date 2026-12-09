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
import { TranslateService } from '@ngx-translate/core';
import { API_BASE_URL } from '../tokens/api-base-url.token';
import { apiInterceptor } from './api.interceptor';

describe('apiInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let currentLang: string | null;

  beforeEach(() => {
    currentLang = 'zh-tw';
    TestBed.configureTestingModule({
      providers: [
        { provide: API_BASE_URL, useValue: 'http://api.test' },
        {
          provide: TranslateService,
          useValue: { getCurrentLang: () => currentLang },
        },
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('相對路徑加上 API_BASE_URL 並帶入目前語系的 Accept-Language', () => {
    http.get('/setting').subscribe();
    const req = httpTesting.expectOne('http://api.test/setting');
    expect(req.request.headers.get('Accept-Language')).toBe('zh-tw');
    req.flush({});
  });

  it('切換語系後的請求帶入新的語系', () => {
    currentLang = 'en';
    http.get('/setting').subscribe();
    const req = httpTesting.expectOne('http://api.test/setting');
    expect(req.request.headers.get('Accept-Language')).toBe('en');
    req.flush({});
  });

  it('尚無目前語系時不設定 Accept-Language', () => {
    currentLang = null;
    http.get('/setting').subscribe();
    const req = httpTesting.expectOne('http://api.test/setting');
    expect(req.request.headers.has('Accept-Language')).toBe(false);
    req.flush({});
  });

  it.each(['./assets/i18n/zh-tw.json', 'https://example.com/a'])(
    '%s 不加前綴也不帶 Accept-Language',
    url => {
      http.get(url).subscribe();
      const req = httpTesting.expectOne(url);
      expect(req.request.headers.has('Accept-Language')).toBe(false);
      req.flush({});
    }
  );
});
