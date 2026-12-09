import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ConsoleLogLevel, ConsoleLogTO } from '../../features/setting/model';
import { EVENT_SOURCE_FACTORY } from '../tokens/event-source-factory.token';
import { API_BASE_URL } from '../tokens/api-base-url.token';
import { ConsoleLogStore, MAX_CONSOLE_LOG_LINES } from './console-log.store';

/** 模擬 EventSource，手動觸發 open 與 console-log 事件 */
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

  emitLogs(list: ConsoleLogTO[]) {
    this.listeners.get('console-log')?.({
      data: JSON.stringify(list),
    } as MessageEvent);
  }
}

const BASE = 'http://api';

function createLog(seq: number): ConsoleLogTO {
  return {
    seq,
    time: '2026-12-09T01:42:43.5157037',
    level: ConsoleLogLevel.INFO,
    logger: 'com.example.Test',
    thread: 'main',
    message: `line ${seq}`,
    stackTrace: null,
  };
}

function range(from: number, to: number): ConsoleLogTO[] {
  return Array.from({ length: to - from + 1 }, (_, i) => createLog(from + i));
}

describe('ConsoleLogStore', () => {
  let http: HttpTestingController;
  let store: InstanceType<typeof ConsoleLogStore>;
  let sources: FakeEventSource[];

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
    store = TestBed.inject(ConsoleLogStore);
    TestBed.tick();
  });

  afterEach(() => http.verify());

  function seqs(): (number | string)[] {
    return store
      .lines()
      .map(line =>
        line.kind === 'log' ? line.log.seq : `gap ${line.fromSeq}-${line.toSeq}`
      );
  }

  function flushRecent(list: ConsoleLogTO[]) {
    http.expectOne('/console-log/recent').flush(list);
  }

  /** 開啟頁面並完成第一次連線與補抓 */
  function open(recent: ConsoleLogTO[] = []): FakeEventSource {
    store.activate();
    TestBed.tick();
    const source = sources[sources.length - 1];
    source.emitOpen();
    flushRecent(recent);
    return source;
  }

  it('未開啟頁面時不建立連線', () => {
    expect(sources).toEqual([]);
    http.expectNone('/console-log/recent');
  });

  it('開啟頁面時連上專用串流，關閉頁面時關閉連線並保留已收到的行', () => {
    const source = open([createLog(1)]);
    expect(source.url).toBe(`${BASE}/console-log/stream`);

    store.deactivate();
    TestBed.tick();
    expect(source.closed).toBe(true);
    expect(seqs()).toEqual([1]);
  });

  it('連線時補抓，並合併補抓期間暫存的 SSE 事件且去除重複', () => {
    store.activate();
    TestBed.tick();
    const source = sources[0];
    source.emitOpen();
    expect(store.syncing()).toBe(true);
    source.emitLogs(range(3, 5));
    flushRecent(range(1, 4));

    expect(seqs()).toEqual([1, 2, 3, 4, 5]);
    expect(store.lastSeq()).toBe(5);
    expect(store.syncing()).toBe(false);

    source.emitLogs([createLog(5), createLog(6)]);
    expect(seqs()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('重連時只附加 seq 大於 lastSeq 的行，缺漏時插入提示', () => {
    const source = open(range(1, 3));

    source.emitOpen();
    flushRecent(range(10, 12));

    expect(seqs()).toEqual([1, 2, 3, 'gap 4-9', 10, 11, 12]);
  });

  it('recent 最後一筆 seq 小於 lastSeq 或回傳空陣列時，視為後端重啟並整份取代', () => {
    const source = open(range(1, 5));

    source.emitOpen();
    flushRecent(range(1, 2));
    expect(seqs()).toEqual([1, 2]);
    expect(store.lastSeq()).toBe(2);

    source.emitOpen();
    flushRecent([]);
    expect(seqs()).toEqual([]);
    expect(store.lastSeq()).toBe(0);
  });

  it('清空只清畫面，保留 lastSeq，重連後不會載回舊內容', () => {
    const source = open(range(1, 3));
    store.clear();

    source.emitOpen();
    flushRecent(range(1, 4));
    expect(seqs()).toEqual([4]);
  });

  it('再次開啟頁面時重新連線並接續補抓', () => {
    open(range(1, 3));
    store.deactivate();
    TestBed.tick();

    open(range(1, 5));
    expect(sources.length).toBe(2);
    expect(seqs()).toEqual([1, 2, 3, 4, 5]);
  });

  it('超過行數上限時移除最舊的行', () => {
    const source = open();
    source.emitLogs(range(1, MAX_CONSOLE_LOG_LINES + 10));

    expect(store.lines().length).toBe(MAX_CONSOLE_LOG_LINES);
    expect(seqs()[0]).toBe(11);
  });

  it('補抓失敗時仍合併暫存的事件', () => {
    store.activate();
    TestBed.tick();
    const source = sources[0];
    source.emitOpen();
    source.emitLogs(range(1, 2));
    http
      .expectOne('/console-log/recent')
      .flush(null, { status: 500, statusText: 'Server Error' });

    expect(seqs()).toEqual([1, 2]);
    expect(store.syncing()).toBe(false);
  });
});
