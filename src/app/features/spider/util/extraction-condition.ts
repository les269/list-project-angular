import { ExtractionCondition, ExtractionStepCondition } from '../model';

/** 需要輸入比較值的條件 */
const VALUE_CONDITIONS: readonly ExtractionStepCondition[] = [
  ExtractionStepCondition.CONTAINS,
  ExtractionStepCondition.NOT_CONTAINS,
  ExtractionStepCondition.EQUALS,
  ExtractionStepCondition.NOT_EQUALS,
  ExtractionStepCondition.MATCHES,
  ExtractionStepCondition.NOT_MATCHES,
  ExtractionStepCondition.GREATER_THAN_OR_EQUAL,
  ExtractionStepCondition.LESS_THAN_OR_EQUAL,
];

/** 可設定忽略大小寫的條件 */
const IGNORE_CASE_CONDITIONS: readonly ExtractionStepCondition[] = [
  ExtractionStepCondition.CONTAINS,
  ExtractionStepCondition.NOT_CONTAINS,
  ExtractionStepCondition.EQUALS,
  ExtractionStepCondition.NOT_EQUALS,
];

export const conditionNeedsKey = (condition: ExtractionStepCondition) =>
  condition !== ExtractionStepCondition.ALWAYS;

export const conditionNeedsValue = (condition: ExtractionStepCondition) =>
  VALUE_CONDITIONS.includes(condition);

export const conditionSupportsIgnoreCase = (
  condition: ExtractionStepCondition
) => IGNORE_CASE_CONDITIONS.includes(condition);

export const createExtractionCondition = (
  data?: Partial<ExtractionCondition>
): ExtractionCondition => ({
  conditionType: data?.conditionType ?? ExtractionStepCondition.ALWAYS,
  key: data?.key ?? '',
  value: data?.value ?? '',
  ignoreCase: data?.ignoreCase ?? false,
});
