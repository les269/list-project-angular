import { createDatasetField } from './dataset-field';

it('useRegular 未設定時預設為 false，已設定則沿用', () => {
  expect(createDatasetField().useRegular).toBe(false);
  expect(createDatasetField({ replaceRegular: '\\d+' }).useRegular).toBe(false);
  expect(createDatasetField({ useRegular: true }).useRegular).toBe(true);
});
