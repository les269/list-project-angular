import { HttpClient } from '@angular/common/http';
import { inject, InjectionToken, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/tokens/api-base-url.token';
import { SpiderJob } from '../../spider/model/spider-job.model';
import { AppNotification, NotificationStreamEvent } from '../model';

/** 建立 EventSource 的 factory，測試環境（jsdom 無 EventSource）可替換 */
export const EVENT_SOURCE_FACTORY = new InjectionToken<
  (url: string) => EventSource
>('EVENT_SOURCE_FACTORY', {
  providedIn: 'root',
  factory: () => (url: string) => new EventSource(url),
});

/** 後端推送通知時使用的 SSE 事件名稱 */
const NOTIFICATION_EVENT = 'notification';
/** 後端推送進行中爬蟲任務清單時使用的 SSE 事件名稱 */
const SPIDER_JOB_EVENT = 'spider-job';

@Service()
export class NotificationService {
  private readonly prefix = '/notification';
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly eventSourceFactory = inject(EVENT_SOURCE_FACTORY);

  /** 依 updatedTime 由新到舊，最多 200 筆 */
  getAll(): Observable<AppNotification[]> {
    return this.http.get<AppNotification[]>(`${this.prefix}/all`);
  }

  getUnreadCount(): Observable<number> {
    return this.http.get<number>(`${this.prefix}/unread-count`);
  }

  read(notificationIds: string[]): Observable<void> {
    return this.http.post<void>(`${this.prefix}/read`, notificationIds);
  }

  /** before 需為後端回傳的原始時間字串 */
  readAll(before?: string): Observable<void> {
    return this.http.post<void>(`${this.prefix}/read-all`, null, {
      params: before ? { before } : {},
    });
  }

  /**
   * 訂閱通知 SSE 串流。
   * EventSource 不經過 HttpClient interceptors，需自行加上 API_BASE_URL；
   * 斷線時 EventSource 會自動重連，只有連線被關閉（CLOSED）才以 error 結束。
   */
  stream(): Observable<NotificationStreamEvent> {
    return new Observable<NotificationStreamEvent>(subscriber => {
      const source = this.eventSourceFactory(
        `${this.baseUrl}${this.prefix}/stream`
      );
      const onNotification = (event: Event) => {
        const data = (event as MessageEvent<string>).data;
        try {
          subscriber.next({
            kind: 'notification',
            list: JSON.parse(data) as AppNotification[],
          });
        } catch (error) {
          console.error('Failed to parse notification event', error);
        }
      };
      const onSpiderJob = (event: Event) => {
        const data = (event as MessageEvent<string>).data;
        try {
          subscriber.next({
            kind: 'spider-job',
            list: JSON.parse(data) as SpiderJob[],
          });
        } catch (error) {
          console.error('Failed to parse spider-job event', error);
        }
      };
      source.onopen = () => subscriber.next({ kind: 'open' });
      source.onerror = () => {
        if (source.readyState === source.CLOSED) {
          subscriber.error(new Error('Notification stream closed'));
        }
      };
      source.addEventListener(NOTIFICATION_EVENT, onNotification);
      source.addEventListener(SPIDER_JOB_EVENT, onSpiderJob);

      return () => {
        source.removeEventListener(NOTIFICATION_EVENT, onNotification);
        source.removeEventListener(SPIDER_JOB_EVENT, onSpiderJob);
        source.close();
      };
    });
  }
}
