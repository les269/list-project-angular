import { computed, Injectable } from '@angular/core';
import dayjs from 'dayjs';
import { ChipsMapValue, Timezones } from '../../../core/model';
import {
  CalculateConfig,
  ChineseConvert,
  ChineseConvertType,
  ConvertToCaseType,
  DeleteConfig,
  ExtractObjectField,
  ExtractObjectsConfig,
  ExtractionRuleMode,
  InsertConfig,
  MoveCharConfig,
  PositionType,
  TimeFormatOption,
  ValuePipeline,
  ValuePipelineType,
  ZhConverterUtilType,
} from '../model';

@Injectable({ providedIn: 'root' })
export class ValuePipelineFormService {
  readonly eValuePipelineType = ValuePipelineType;
  readonly eConvertToCaseType = ConvertToCaseType;
  readonly eChineseConvertType = ChineseConvertType;
  readonly ePositionType = PositionType;

  readonly currentTimezones = computed(() => {
    // 取得偏移分鐘數，例如台北是 480
    const offsetMinutes = dayjs().utcOffset();
    const hours = offsetMinutes / 60;

    const prefix = hours >= 0 ? 'P' : 'M';
    // 格式化數字，確保是兩位數 (如 08, 05)
    const absHours = Math.abs(hours).toString().padStart(2, '0');

    const key = `GMT_${prefix}${absHours}` as keyof typeof Timezones;

    // 回傳對應的 Enum 值，如果找不到則預設 GMT_P00
    return Timezones[key] ?? Timezones.GMT_P00;
  });

  createValuePipeline(data?: Partial<ValuePipeline>): ValuePipeline {
    return {
      seq: data?.seq ?? 0,
      type: data?.type ?? ValuePipelineType.FIXED_VALUE,
      enabled: data?.enabled ?? true,
      fixedValue: data?.fixedValue ?? '',
      fixedJsonValue: data?.fixedJsonValue ?? '',
      currentDataKey: data?.currentDataKey ?? '',
      attributeName: data?.attributeName ?? '',
      extractObjectsConfig: this.createExtractObjectsConfig(
        data?.extractObjectsConfig
      ),
      pattern: data?.pattern ?? '',
      replacement: data?.replacement ?? '',
      useReplaceValueMap: data?.useReplaceValueMap ?? '',
      separator: data?.separator ?? '',
      joinSeparator: data?.joinSeparator ?? ',',
      combineToString: data?.combineToString ?? '',
      combineByKey: data?.combineByKey ?? '',
      mergeMultiObjKeys: data?.mergeMultiObjKeys ?? [],
      mergeMultiArrayKeys: data?.mergeMultiArrayKeys ?? [],
      convertToCaseType: data?.convertToCaseType ?? ConvertToCaseType.UPPER,
      currentTimeFormatOption: this.createTimeFormatOption(
        data?.currentTimeFormatOption
      ),
      timeFormat: this.createTimeFormatOption(data?.timeFormat),
      chineseConvert: this.createChineseConvert(data?.chineseConvert),
      insertConfig: this.createInsertConfig(data?.insertConfig),
      deleteConfig: this.createDeleteConfig(data?.deleteConfig),
      deletePaths: data?.deletePaths ?? [],
      moveCharConfig: this.createMoveCharConfig(data?.moveCharConfig),
      calculateConfig: this.createCalculateConfig(data?.calculateConfig),
      fetchCookieName: data?.fetchCookieName ?? '',
      fetchHeaderName: data?.fetchHeaderName ?? '',
      fetchCurrentDataKey: data?.fetchCurrentDataKey ?? '',
    };
  }

  createExtractObjectsConfig(data?: Partial<ExtractObjectsConfig>) {
    return {
      mode: data?.mode ?? ExtractionRuleMode.SELECT,
      fields: (data?.fields ?? []).map(field =>
        this.createExtractObjectField(field)
      ),
    };
  }

  createExtractObjectField(
    data?: Partial<ExtractObjectField>
  ): ExtractObjectField {
    return {
      seq: data?.seq ?? 0,
      key: data?.key ?? '',
      selector: data?.selector ?? '',
      jsonPath: data?.jsonPath ?? '',
      pipelines: (data?.pipelines ?? []).map(p => this.createValuePipeline(p)),
    };
  }

  createInsertConfig(data?: Partial<InsertConfig>) {
    return {
      position: data?.position ?? PositionType.START,
      text: data?.text ?? '',
      index: data?.index ?? 1,
    };
  }

  createDeleteConfig(data?: Partial<DeleteConfig>) {
    return {
      position: data?.position ?? PositionType.START,
      length: data?.length ?? 1,
      index: data?.index ?? 1,
    };
  }

  createMoveCharConfig(data?: Partial<MoveCharConfig>) {
    return {
      fromIndex: data?.fromIndex ?? 1,
      toIndex: data?.toIndex ?? 1,
    };
  }

  createTimeFormatOption(data?: Partial<TimeFormatOption>) {
    return {
      format: data?.format ?? 'YYYY-MM-dd HH:mm:ss',
      timezones: data?.timezones ?? this.currentTimezones(),
      // 後端為空時視為 UTC，前端明確帶 UTC，避免送出空字串 enum
      sourceTimezones: data?.sourceTimezones ?? Timezones.UTC,
      skipTimezoneConversion: data?.skipTimezoneConversion ?? false,
      formatParsed: data?.formatParsed ?? 'YYYY-MM-dd HH:mm:ss',
    };
  }

  createChineseConvert(data?: Partial<ChineseConvert>) {
    return {
      chineseConvertType:
        data?.chineseConvertType ??
        ChineseConvertType.SIMPLIFIED_TO_TRADITIONAL,
      zhConverterUtilType:
        data?.zhConverterUtilType ?? ZhConverterUtilType.ZH_CONVERTER_UTIL,
    };
  }
  createCalculateConfig(data?: Partial<CalculateConfig>) {
    return {
      variablePaths: data?.variablePaths ?? ([] as ChipsMapValue[]),
      expression: data?.expression ?? '',
      defaultValue: data?.defaultValue ?? '',
    };
  }
}
