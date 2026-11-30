import { ExtractionStepCondition } from '../model';
import {
  conditionNeedsKey,
  conditionNeedsValue,
  conditionSupportsIgnoreCase,
  createExtractionCondition,
} from './extraction-condition';

it('依條件類型判斷需要的欄位', () => {
  expect(conditionNeedsKey(ExtractionStepCondition.ALWAYS)).toBe(false);
  expect(conditionNeedsKey(ExtractionStepCondition.IF_KEY_EMPTY)).toBe(true);
  expect(conditionNeedsValue(ExtractionStepCondition.IF_KEY_EMPTY)).toBe(false);
  expect(
    conditionNeedsValue(ExtractionStepCondition.GREATER_THAN_OR_EQUAL)
  ).toBe(true);
  expect(conditionNeedsValue(ExtractionStepCondition.LESS_THAN_OR_EQUAL)).toBe(
    true
  );
  expect(conditionSupportsIgnoreCase(ExtractionStepCondition.EQUALS)).toBe(
    true
  );
  expect(conditionSupportsIgnoreCase(ExtractionStepCondition.MATCHES)).toBe(
    false
  );
});

it('建立條件時補齊預設值', () => {
  expect(createExtractionCondition()).toEqual({
    conditionType: ExtractionStepCondition.ALWAYS,
    key: '',
    value: '',
    ignoreCase: false,
  });
  expect(createExtractionCondition({ key: 'a' }).key).toBe('a');
});
