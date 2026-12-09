import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import { ErrorResponse } from '../model/error-response.model';

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isErrorResponse(payload: unknown): payload is ErrorResponse {
  if (!payload || typeof payload !== 'object') {
    return false;
  }
  const record = payload as Record<string, unknown>;
  return typeof record['code'] === 'string' && record['code'] !== '';
}

/** 將 args 轉為可代入翻譯的參數：陣列依語系分隔符串接，null/undefined 轉為空字串 */
function toTranslateParams(
  args: Record<string, unknown> | null | undefined,
  separator: string
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(args ?? {}).map(([key, value]) => [
      key,
      Array.isArray(value)
        ? value.map(item => String(item ?? '')).join(separator)
        : String(value ?? ''),
    ])
  );
}

/** 依錯誤代碼查翻譯；查不到翻譯時退回後端的 detail */
function buildCodeMessage(
  payload: ErrorResponse,
  translate: TranslateService
): string {
  const separatorKey = 'error.listSeparator';
  const translatedSeparator = translate.instant(separatorKey);
  const separator =
    typeof translatedSeparator === 'string' &&
    translatedSeparator !== separatorKey
      ? translatedSeparator
      : '、';

  const key = `error.${payload.code}`;
  const translated = translate.instant(
    key,
    toTranslateParams(payload.args, separator)
  );
  if (typeof translated === 'string' && translated && translated !== key) {
    return translated;
  }
  return normalizeText(payload.detail) || payload.code;
}

/** 非 ErrorResponse 格式的錯誤（網路中斷、未處理的 500 等） */
function buildFallbackMessage(error: HttpErrorResponse): string {
  const payload = error.error;
  const record =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : {};
  const payloadMessage =
    normalizeText(record['detail']) ||
    normalizeText(record['message']) ||
    normalizeText(record['error']);
  const payloadPath =
    normalizeText(record['instance']) || normalizeText(record['path']);

  const statusCode = error.status || 'unknown';
  const topLevelMessage = normalizeText(error.message);
  const reason = payloadMessage || topLevelMessage || 'Request failed';
  const pathText = payloadPath ? ` [${payloadPath}]` : '';

  return `Error found (${statusCode}): ${reason}${pathText}`;
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const snackbar: MatSnackBar = inject(MatSnackBar);
  const translate = inject(TranslateService);
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const payload: unknown = error.error;
      const userMessage = isErrorResponse(payload)
        ? buildCodeMessage(payload, translate)
        : buildFallbackMessage(error);

      console.error('[HTTP ERROR]', {
        request: {
          method: req.method,
          url: req.urlWithParams,
        },
        response: {
          status: error.status,
          statusText: error.statusText,
          message: error.message,
        },
        payload: error.error,
      });

      snackbar.open(userMessage, '', {
        duration: 10000,
      });

      return throwError(() => error);
    })
  );
};
