import { ExtractionRuleMode } from './extraction.model';
import { ValuePipeline, ValuePipelineType } from './value-pipeline.model';

const pipelineModes: Partial<
  Record<ValuePipelineType, readonly ExtractionRuleMode[]>
> = {
  [ValuePipelineType.EXTRACT_ATTR]: [ExtractionRuleMode.SELECT],
  [ValuePipelineType.EXTRACT_OWN_TEXT]: [ExtractionRuleMode.SELECT],
};

export interface PipelineTypeGroup {
  key: 'SOURCE' | 'TRANSFORM' | 'RESULT';
  types: readonly ValuePipelineType[];
}

/** 步驟選單的分組；新增 ValuePipelineType 時需一併加入，否則選單不會顯示。 */
export const pipelineTypeGroups: readonly PipelineTypeGroup[] = [
  {
    key: 'SOURCE',
    types: [
      ValuePipelineType.FIXED_VALUE,
      ValuePipelineType.FIXED_JSON_VALUE,
      ValuePipelineType.CURRENT_DATA_KEY,
      ValuePipelineType.EXTRACT_ATTR,
      ValuePipelineType.EXTRACT_OWN_TEXT,
      ValuePipelineType.EXTRACT_OBJECTS,
      ValuePipelineType.COMBINE_BY_KEY,
      ValuePipelineType.MERGE_MULTI_OBJ_TO_ARRAY,
      ValuePipelineType.MERGE_MULTI_ARRAY_TO_ARRAY,
      ValuePipelineType.CALCULATE,
      ValuePipelineType.CURRENT_TIME,
      ValuePipelineType.FETCH_COOKIE,
      ValuePipelineType.FETCH_HEADER,
      ValuePipelineType.FETCH_CURRENT_DATA,
      ValuePipelineType.INITIAL_KEYS,
    ],
  },
  {
    key: 'TRANSFORM',
    types: [
      ValuePipelineType.FIRST_VALUE,
      ValuePipelineType.LAST_VALUE,
      ValuePipelineType.CONVERT_TO_ARRAY,
      ValuePipelineType.SPLIT_TEXT,
      ValuePipelineType.JOIN_ARRAY_TO_STRING,
      ValuePipelineType.COMBINE_TO_STRING,
      ValuePipelineType.REPLACE_REGULAR,
      ValuePipelineType.REPLACE_VALUE_MAP,
      ValuePipelineType.CONVERT_TO_CASE,
      ValuePipelineType.CHINESE_CONVERT,
      ValuePipelineType.INSERT,
      ValuePipelineType.DELETE,
      ValuePipelineType.MOVE_CHAR,
      ValuePipelineType.TIME_FORMAT,
    ],
  },
  {
    key: 'RESULT',
    types: [ValuePipelineType.DELETE_PATHS],
  },
];

/** 未限制來源的操作可用於所有提取模式。 */
export function isPipelineCompatible(
  type: ValuePipelineType,
  mode: ExtractionRuleMode | undefined
): boolean {
  return (
    mode === undefined ||
    !pipelineModes[type] ||
    pipelineModes[type].includes(mode)
  );
}

/** 逐層檢查物件欄位內的 pipeline，使用各層自己的提取模式。 */
export function areNestedPipelinesCompatible(pipeline: ValuePipeline): boolean {
  if (pipeline.type !== ValuePipelineType.EXTRACT_OBJECTS) return true;
  const config = pipeline.extractObjectsConfig;
  return config.fields.every(field =>
    field.pipelines.every(
      child =>
        isPipelineCompatible(child.type, config.mode) &&
        areNestedPipelinesCompatible(child)
    )
  );
}
