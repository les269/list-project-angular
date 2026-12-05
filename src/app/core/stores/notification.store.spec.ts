import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  AppNotification,
  NotificationSeverity,
  NotificationType,
} from '../../features/setting/model';
import { EVENT_SOURCE_FACTORY } from '../../features/setting/services/notification.service';
import { API_BASE_URL } from '../tokens/api-base-url.token';
import { NotificationStore } from './notification.store';

/** 模擬 EventSource，手動觸發 open 與具名事件 */
class FakeEventSource {
  readonly CLOSED = 2;
  readyState = 0;
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;
  private readonly listeners = new Map<string, (event: Event) => void>();

  constructor(readonly url: string) {}

  addEventListener(type: string, listener: (event: Event) => void) {
    this.listeners.set(type, listener);
  }

  removeEventListener(type: string) {
    this.listeners.delete(type);
  }

  close() {
    this.closed = true;
  }

  emitOpen() {
    this.readyState = 1;
    this.onopen?.();
  }

  emit(type: string, data: unknown) {
    this.listeners.get(type)?.({ data: JSON.stringify(data) } as MessageEvent);
  }
}

const BASE = 'http://api';

function createNotification(
  overrides: Partial<AppNotification> = {}
): AppNotification {
  return {
    notificationId: 'n1',
    type: NotificationType.CF_CHALLENGE_REQUIRED,
    severity: NotificationSeverity.WARN,
    message: 'anidb.net 需要 Cloudflare 驗證',
    params: { host: 'anidb.net', url: 'https://anidb.net/a' },
    dedupKey: 'cf:anidb.net',
    occurrenceCount: 1,
    readTime: null,
    createdTime: '2026-12-05T10:00:00.000001',
    updatedTime: '2026-12-05T10:00:00.000001',
    ...overrides,
  };
}

describe('NotificationStore', () => {
  let sources: FakeEventSource[];
  let http: HttpTestingController;

  beforeEach(() => {
    sources = [];
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE },
        {
          provide: EVENT_SOURCE_FACTORY,
          useValue: (url: string) => {
            const source = new FakeEventSource(url);
            sources.push(source);
            return source as unknown as EventSource;
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function setup() {
    const store = TestBed.inject(NotificationStore);
    TestBed.tick();
    return { store, source: sources[0] };
  }

  function flushRefresh(list: AppNotification[], count: number) {
    http.expectOne(`/notification/all`).flush(list);
    http.expectOne(`/notification/unread-count`).flush(count);
  }

  it('初始化時以 API_BASE_URL 連線 SSE，open 後才取得清單與未讀數', () => {
    const { store, source } = setup();

    expect(source.url).toBe(`${BASE}/notification/stream`);
    http.expectNone(`/notification/all`);

    source.emitOpen();
    flushRefresh([createNotification()], 1);

    expect(store.list()).toHaveLength(1);
    expect(store.unreadCount()).toBe(1);
  });

  it('每次重連成功（open）都重新取得資料', () => {
    const { source } = setup();
    source.emitOpen();
    flushRefresh([], 0);

    source.emitOpen();
    flushRefresh([], 0);
  });

  it('收到 notification 事件時以 notificationId 取代並移到最前面，未讀數以後端為準', () => {
    const { store, source } = setup();
    source.emitOpen();
    flushRefresh(
      [
        createNotification({
          notificationId: 'n2',
          updatedTime: '2026-12-05T11:00:00',
        }),
        createNotification({ readTime: '2026-12-05T10:30:00' }),
      ],
      1
    );

    const updated = createNotification({
      occurrenceCount: 2,
      readTime: null,
      updatedTime: '2026-12-05T12:00:00',
    });
    source.emit('notification', [updated]);

    expect(store.list().map(n => n.notificationId)).toEqual(['n1', 'n2']);
    expect(store.list()[0]).toEqual(updated);
    // 未讀數不在前端自行累加，而是重新向後端取得
    expect(store.unreadCount()).toBe(1);
    http.expectOne(`/notification/unread-count`).flush(2);
    expect(store.unreadCount()).toBe(2);
  });

  it('徽章超過 9 顯示 9+', () => {
    const { store, source } = setup();
    source.emitOpen();
    flushRefresh([], 9);
    expect(store.badgeText()).toBe('9');

    store.refresh();
    flushRefresh([], 10);
    expect(store.badgeText()).toBe('9+');
  });

  it('單筆已讀呼叫 read 後重新取得資料', () => {
    const { store, source } = setup();
    source.emitOpen();
    flushRefresh([createNotification()], 1);

    store.markRead('n1');
    const req = http.expectOne(`/notification/read`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(['n1']);
    req.flush(null);

    flushRefresh([createNotification({ readTime: '2026-12-05T13:00:00' })], 0);
    expect(store.unreadCount()).toBe(0);
  });

  it('全部已讀以最新一筆的原始 updatedTime 字串作為 before', () => {
    const { store, source } = setup();
    source.emitOpen();
    flushRefresh(
      [
        createNotification({ updatedTime: '2026-12-05T15:35:50.123456' }),
        createNotification({
          notificationId: 'n2',
          updatedTime: '2026-12-05T09:00:00',
        }),
      ],
      2
    );

    store.markAllRead();
    const req = http.expectOne(r => r.url === `/notification/read-all`);
    expect(req.request.params.get('before')).toBe('2026-12-05T15:35:50.123456');
    req.flush(null);
    flushRefresh([], 0);
  });

  it('清單為空時全部已讀不送出請求', () => {
    const { store, source } = setup();
    source.emitOpen();
    flushRefresh([], 0);

    store.markAllRead();
    http.expectNone(r => r.url === `/notification/read-all`);
  });
});
