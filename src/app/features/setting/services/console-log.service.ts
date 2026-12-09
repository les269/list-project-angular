import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/tokens/api-base-url.token';
import { EVENT_SOURCE_FACTORY } from '../../../core/tokens/event-source-factory.token';
import { ConsoleLogStreamEvent, ConsoleLogTO } from '../model';

/** 後端推送主控台 log 時使用的 SSE 事件名稱 */
const CONSOLE_LOG_EVENT = 'console-log';

@Service()
export class ConsoleLogService {
  private readonly prefix = '/console-log';
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly eventSourceFactory = inject(EVENT_SOURCE_FACTORY);

  /**
   * 取得後端記憶體緩衝中的 log（最多 2000 行），依 seq 由小到大。
   * 帶 afterSeq 時只回傳 seq 大於它的行。
   */
  getRecent(afterSeq?: number): Observable<ConsoleLogTO[]> {
    return this.http.get<ConsoleLogTO[]>(`${this.prefix}/recent`, {
      params: afterSeq === undefined ? {} : { afterSeq },
    });
  }

  /**
   * 訂閱主控台專用的 SSE 串流，取消訂閱時關閉連線。
   * EventSource 不經過 HttpClient interceptors，需自行加上 API_BASE_URL；
   * 斷線時 EventSource 會自動重連，只有連線被關閉（CLOSED）才以 error 結束。
   */
  stream(): Observable<ConsoleLogStreamEvent> {
    return new Observable<ConsoleLogStreamEvent>(subscriber => {
      const source = this.eventSourceFactory(
        `${this.baseUrl}${this.prefix}/stream`
      );
      const onConsoleLog = (event: Event) => {
        const data = (event as MessageEvent<string>).data;
        try {
          subscriber.next({
            kind: 'console-log',
            list: JSON.parse(data) as ConsoleLogTO[],
          });
        } catch (error) {
          console.error('Failed to parse console-log event', error);
        }
      };
      source.onopen = () => subscriber.next({ kind: 'open' });
      source.onerror = () => {
        if (source.readyState === source.CLOSED) {
          subscriber.error(new Error('Console log stream closed'));
        }
      };
      source.addEventListener(CONSOLE_LOG_EVENT, onConsoleLog);

      return () => {
        source.removeEventListener(CONSOLE_LOG_EVENT, onConsoleLog);
        source.close();
      };
    });
  }
}
