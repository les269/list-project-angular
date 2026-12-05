import { signal } from '@angular/core';
import { of, Subject, throwError } from 'rxjs';
import { createOperationRunner } from './operation';

describe('createOperationRunner', () => {
  it('執行期間 isProcessing 為 true，取得第一個值後解除', () => {
    const isProcessing = signal(false);
    const run = createOperationRunner(isProcessing);
    const source = new Subject<number>();
    const onSuccess = vi.fn();

    run(() => source, onSuccess);
    expect(isProcessing()).toBe(true);

    source.next(1);
    source.next(2);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onSuccess).toHaveBeenCalledWith(1);
    expect(isProcessing()).toBe(false);
  });

  it('執行中再次呼叫會被忽略', () => {
    const isProcessing = signal(false);
    const run = createOperationRunner(isProcessing);
    const operation = vi.fn(() => new Subject<void>());

    run(operation);
    run(operation);
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('失敗時呼叫 onError 並解除 isProcessing，同步拋錯也一樣', () => {
    const isProcessing = signal(false);
    const run = createOperationRunner(isProcessing);
    const onError = vi.fn();

    run(() => throwError(() => 'e1'), undefined, onError);
    run(
      () => {
        throw 'e2';
      },
      undefined,
      onError
    );
    expect(onError.mock.calls).toEqual([['e1'], ['e2']]);
    expect(isProcessing()).toBe(false);
  });

  it('未提供 onError 時忽略錯誤', () => {
    const isProcessing = signal(false);
    const run = createOperationRunner(isProcessing);
    expect(() => run(() => throwError(() => 'e'))).not.toThrow();
    run(() => of(1));
    expect(isProcessing()).toBe(false);
  });
});
