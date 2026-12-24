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
import { EVENT_SOURCE_FACTORY } from '../tokens/event-source-factory.token';
import { SnackbarService } from '../services/snackbar.service';
import { API_BASE_URL } from '../tokens/api-base-url.token';
import {
  SpiderJob,
  SpiderJobStatus,
  SpiderJobType,
} from '../../features/spider/model/spider-job.model';
import { NOTIFICATION_SEEN_TIME_STORAGE_KEY } from '../model/notification-state.model';
import { NotificationStore } from './notification.store';
import { SpiderJobStore } from './spider-job.store';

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
    type: NotificationType.CHALLENGE_REQUIRED,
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
  let snackbar: {
    openSnackBar: ReturnType<typeof vi.fn>;
    openErrorSnackbar: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    localStorage.clear();
    sources = [];
    snackbar = { openSnackBar: vi.fn(), openErrorSnackbar: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: SnackbarService, useValue: snackbar },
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

  /** open 時除了通知，也會補查進行中的爬蟲任務 */
  function flushOpen(
    list: AppNotification[],
    count: number,
    jobs: SpiderJob[] = []
  ) {
    flushRefresh(list, count);
    http.expectOne(`/spider-job/active`).flush(jobs);
  }

  function createJob(jobId: string, lockKeys: string[]): SpiderJob {
    return {
      jobId,
      jobType: SpiderJobType.DATASET,
      description: '',
      lockKeys,
      databaseKey: 'db',
      params: {},
      status: SpiderJobStatus.RUNNING,
      message: null,
      createTime: '2026-12-07T10:00:00',
      startTime: null,
      endTime: null,
      progress: null,
    };
  }

  it('爬蟲任務結束通知依 params.status 以 snackbar 提示成功或失敗，同一則只提示一次', () => {
    const { source } = setup();
    source.emitOpen();
    flushOpen([], 0);
    const finished = (
      notificationId: string,
      status: string,
      message: string
    ) =>
      createNotification({
        notificationId,
        type: NotificationType.SPIDER_JOB_FINISHED,
        severity:
          status === 'FAILED'
            ? NotificationSeverity.ERROR
            : NotificationSeverity.INFO,
        message,
        params: { jobId: notificationId, status },
      });

    source.emit('notification', [
      finished('ok', 'SUCCESS', '分頁爬蟲 anime 完成：共 12 筆資料'),
      finished('ng', 'FAILED', '刷新資料集 xxx 失敗：timeout'),
      // 其他類型與已讀的通知不提示
      createNotification(),
      { ...finished('read', 'SUCCESS', 'read'), readTime: '2026-12-08T00:00' },
    ]);
    http.expectOne(`/notification/unread-count`).flush(2);
    expect(snackbar.openSnackBar).toHaveBeenCalledExactlyOnceWith(
      '分頁爬蟲 anime 完成：共 12 筆資料'
    );
    expect(snackbar.openErrorSnackbar).toHaveBeenCalledExactlyOnceWith(
      '刷新資料集 xxx 失敗：timeout'
    );

    // 同一則通知再次推送不重複提示
    source.emit('notification', [
      finished('ok', 'SUCCESS', '分頁爬蟲 anime 完成：共 12 筆資料'),
    ]);
    http.expectOne(`/notification/unread-count`).flush(2);
    expect(snackbar.openSnackBar).toHaveBeenCalledTimes(1);
  });

  it('重連時重新載入的任務結束通知不提示', () => {
    const { source } = setup();
    source.emitOpen();
    flushOpen(
      [
        createNotification({
          type: NotificationType.SPIDER_JOB_FINISHED,
          params: { status: 'SUCCESS' },
        }),
      ],
      1
    );
    expect(snackbar.openSnackBar).not.toHaveBeenCalled();
  });

  it('open 時補查進行中任務；spider-job 事件整份取代，消失的任務經 jobEnded$ 發出', () => {
    const { source } = setup();
    const jobStore = TestBed.inject(SpiderJobStore);
    const ended: string[] = [];
    jobStore.jobEnded$.subscribe(job => ended.push(job.jobId));
    const a = createJob('a', ['DATASET:a']);
    const b = createJob('b', ['GROUP:g', 'DATASET:b']);

    source.emitOpen();
    flushOpen([], 0, [a]);
    expect(jobStore.activeJobs()).toEqual([a]);
    expect(jobStore.isLocked(['DATASET:a'])).toBe(true);

    source.emit('spider-job', [b]);
    expect(jobStore.activeJobs()).toEqual([b]);
    expect(ended).toEqual(['a']);
    expect(jobStore.isLocked(['DATASET:a'])).toBe(false);
    expect(jobStore.isLocked(['GROUP:g'])).toBe(true);
    expect(jobStore.findJob('DATASET:b')).toEqual(b);
    expect(jobStore.hasActiveJobs()).toBe(true);
    // spider-job 事件不影響通知清單與未讀數
    http.expectNone(`/notification/unread-count`);

    source.emit('spider-job', []);
    expect(ended).toEqual(['a', 'b']);
    expect(jobStore.hasActiveJobs()).toBe(false);
  });

  it('spider-job-progress 事件只更新進行中任務的進度，任務結束後移除', () => {
    const { source } = setup();
    const jobStore = TestBed.inject(SpiderJobStore);
    source.emitOpen();
    flushOpen([], 0, [createJob('a', ['DATASET:a'])]);
    const progress = (jobId: string, current: number) => ({
      jobId,
      current,
      total: 168,
      primeKey: `key-${current}`,
    });

    source.emit('spider-job-progress', progress('a', 1));
    source.emit('spider-job-progress', progress('a', 33));
    // 不在進行中清單的任務直接忽略
    source.emit('spider-job-progress', progress('ghost', 5));
    expect(jobStore.progressByJobId()).toEqual({ a: progress('a', 33) });
    // 進度事件不更新 activeJobs，避免頁面以 activeJobs 為依據重新查詢
    expect(jobStore.activeJobs()[0].progress).toBeNull();
    http.expectNone(`/notification/unread-count`);

    source.emit('spider-job', []);
    expect(jobStore.progressByJobId()).toEqual({});
    // 已結束的任務再收到遲到的進度也不殘留
    source.emit('spider-job-progress', progress('a', 34));
    expect(jobStore.progressByJobId()).toEqual({});
  });

  it('spider-job 事件帶的進度會寫入；沒帶進度時保留先前收到的進度', () => {
    const { source } = setup();
    const jobStore = TestBed.inject(SpiderJobStore);
    const a = createJob('a', ['DATASET:a']);
    const b = createJob('b', ['DATASET:b']);
    source.emitOpen();
    flushOpen([], 0, [a, b]);
    const progressA = { jobId: 'a', current: 10, total: 20, primeKey: 'k10' };
    source.emit('spider-job-progress', progressA);

    const progressB = { jobId: 'b', current: 3, total: 9, primeKey: 'k3' };
    source.emit('spider-job', [a, { ...b, progress: progressB }]);
    expect(jobStore.progressByJobId()).toEqual({ a: progressA, b: progressB });

    // 清單帶的進度優先於先前收到的進度
    const newerA = { ...progressA, current: 12, primeKey: 'k12' };
    source.emit('spider-job', [{ ...a, progress: newerA }, b]);
    expect(jobStore.progressByJobId()).toEqual({ a: newerA, b: progressB });
  });

  it('初始化時以 API_BASE_URL 連線 SSE，open 後才取得清單與未讀數', () => {
    const { store, source } = setup();

    expect(source.url).toBe(`${BASE}/notification/stream`);
    http.expectNone(`/notification/all`);

    source.emitOpen();
    flushOpen([createNotification()], 1);

    expect(store.list()).toHaveLength(1);
    expect(store.unreadCount()).toBe(1);
  });

  it('每次重連成功（open）都重新取得資料', () => {
    const { source } = setup();
    source.emitOpen();
    flushOpen([], 0);

    source.emitOpen();
    flushOpen([], 0);
  });

  it('收到 notification 事件時以 notificationId 取代並移到最前面，未讀數以後端為準', () => {
    const { store, source } = setup();
    source.emitOpen();
    flushOpen(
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
    flushOpen([], 9);
    expect(store.badgeText()).toBe('9');

    store.refresh();
    flushRefresh([], 10);
    expect(store.badgeText()).toBe('9+');
  });

  it('開啟選單後清除徽章但不標成已讀，之後的新通知重新計入', () => {
    const { store, source } = setup();
    source.emitOpen();
    flushOpen([createNotification()], 1);
    expect(store.badgeCount()).toBe(1);

    store.markBadgeSeen();
    expect(store.badgeCount()).toBe(0);
    expect(store.unreadCount()).toBe(1);
    expect(store.list()[0].readTime).toBeNull();
    http.expectNone(`/notification/read`);
    http.expectNone(`/notification/read-all`);

    source.emit('notification', [
      createNotification({
        notificationId: 'n2',
        updatedTime: '2026-12-05T11:00:00',
      }),
    ]);
    http.expectOne(`/notification/unread-count`).flush(2);
    expect(store.unreadCount()).toBe(2);
    expect(store.badgeCount()).toBe(1);
  });

  it('已看過時間保存於 localStorage，重新建立 store 後沿用', () => {
    localStorage.setItem(
      NOTIFICATION_SEEN_TIME_STORAGE_KEY,
      '2026-12-05T10:00:00.000001'
    );
    const { store, source } = setup();
    source.emitOpen();
    flushOpen(
      [
        createNotification({
          notificationId: 'n2',
          updatedTime: '2026-12-05T11:00:00',
        }),
        createNotification(),
      ],
      2
    );
    expect(store.badgeCount()).toBe(1);

    store.markBadgeSeen();
    expect(localStorage.getItem(NOTIFICATION_SEEN_TIME_STORAGE_KEY)).toBe(
      '2026-12-05T11:00:00'
    );
    expect(store.badgeCount()).toBe(0);
  });

  it('單筆已讀呼叫 read 後重新取得資料', () => {
    const { store, source } = setup();
    source.emitOpen();
    flushOpen([createNotification()], 1);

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
    flushOpen(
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
    flushOpen([], 0);

    store.markAllRead();
    http.expectNone(r => r.url === `/notification/read-all`);
  });
});
