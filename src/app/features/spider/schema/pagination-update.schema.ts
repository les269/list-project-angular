import {
  applyWhen,
  min,
  required,
  schema,
  validate,
} from '@angular/forms/signals';
import {
  LastUpdateMode,
  SpiderPaginationConfig,
  UpdateIntervalMode,
} from '../model';

// 更新控制會引用起始參數，因此 schema 同時接收這兩個區塊。
export const paginationUpdateSchema = schema<
  Pick<SpiderPaginationConfig, 'paramSettings' | 'updateControl'>
>(config => {
  const control = config.updateControl;
  // USE_PARAM 以範本組出截止時間字串後依格式解析，兩者缺一不可
  required(control.lastUpdateTemplate, {
    when: ({ valueOf }) =>
      valueOf(control.lastUpdateMode) === LastUpdateMode.USE_PARAM,
  });
  required(control.lastUpdateFormat, {
    when: ({ valueOf }) =>
      valueOf(control.lastUpdateMode) === LastUpdateMode.USE_PARAM,
  });
  required(control.updateIntervalParamKey, {
    when: ({ valueOf }) =>
      valueOf(control.updateIntervalMode) === UpdateIntervalMode.USE_PARAM,
  });
  applyWhen(
    control,
    ({ value }) => value().updateIntervalMode === UpdateIntervalMode.FIXED,
    p => min(p.updateInterval, 1)
  );
  validate(control.updateIntervalParamKey, ({ value, valueOf }) => {
    if (valueOf(control.updateIntervalMode) !== UpdateIntervalMode.USE_PARAM)
      return undefined;
    return valueOf(config.paramSettings).some(p => p.paramKey === value())
      ? undefined
      : {
          kind: 'param',
          message: 'spiderPagination.validation.missingParam',
        };
  });
  validate(control.lastUpdateDate, ({ value, valueOf }) => {
    if (valueOf(control.lastUpdateMode) !== LastUpdateMode.FIXED)
      return undefined;
    return Number.isFinite(new Date(value()).getTime())
      ? undefined
      : { kind: 'date', message: 'spiderPagination.validation.invalidDate' };
  });
});
