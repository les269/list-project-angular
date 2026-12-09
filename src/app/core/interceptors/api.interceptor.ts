import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { TranslateService } from '@ngx-translate/core';
import { API_BASE_URL } from '../tokens/api-base-url.token';

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  if (
    req.url.startsWith('./assets/') ||
    req.url.startsWith('http://') ||
    req.url.startsWith('https://')
  ) {
    return next(req);
  }

  const baseUrl = inject(API_BASE_URL);
  // 以畫面目前套用的語系告知後端；不注入 TranslationService，
  // 避免其建立時載入語系檔的請求經過此 interceptor 造成循環依賴
  const lang = inject(TranslateService).getCurrentLang();

  const apiReq = req.clone({
    url: `${baseUrl}${req.url}`,
    setHeaders: lang ? { 'Accept-Language': lang } : {},
  });
  return next(apiReq);
};
