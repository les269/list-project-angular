import { InjectionToken } from '@angular/core';

/**
 * 建立 EventSource 的 factory，供各 SSE 串流（通知、主控台等）共用；
 * 測試環境（jsdom 無 EventSource）可替換成假的實作。
 */
export const EVENT_SOURCE_FACTORY = new InjectionToken<
  (url: string) => EventSource
>('EVENT_SOURCE_FACTORY', {
  providedIn: 'root',
  factory: () => (url: string) => new EventSource(url),
});
