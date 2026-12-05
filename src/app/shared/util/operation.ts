import { WritableSignal } from '@angular/core';
import { defer, finalize, Observable, take } from 'rxjs';

/**
 * 建立以 isProcessing 控制的非同步操作執行器：
 * - 執行中再次呼叫直接忽略，避免重複送出
 * - 只取第一個值，完成或失敗後解除 isProcessing
 * - operation 以 defer 延遲建立，同步拋出的錯誤也會走 onError
 * - 未提供 onError 時忽略錯誤，錯誤訊息由 errorInterceptor 統一顯示
 */
export function createOperationRunner(isProcessing: WritableSignal<boolean>) {
  return <T>(
    operation: () => Observable<T>,
    onSuccess?: (value: T) => void,
    onError?: (error: unknown) => void
  ): void => {
    if (isProcessing()) return;
    isProcessing.set(true);
    defer(operation)
      .pipe(
        take(1),
        finalize(() => isProcessing.set(false))
      )
      .subscribe({ next: onSuccess, error: error => onError?.(error) });
  };
}
