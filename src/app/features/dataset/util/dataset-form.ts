import {
  applyEach,
  PathKind,
  required,
  SchemaPathTree,
} from '@angular/forms/signals';
import {
  conditionNeedsKey,
  conditionNeedsValue,
  createExtractionCondition,
} from '../../spider/util/extraction-condition';
import { Dataset, DatasetConfig, DatasetConfigType } from '../model';
import { createDatasetField } from './dataset-field';

/** dataset 編輯表單的資料模型 */
export const createDatasetFormModel = (): Dataset => ({
  name: '',
  config: {
    type: DatasetConfigType.all,
    groupName: '',
    filePath: '',
    fileExtension: '',
    folderPath: '',
    filing: false,
    filingRegular: '',
    filingTrashEmptyFolder: false,
    fieldList: [],
    spiderText: '',
    spiderPaginationId: '',
    spiderPaginationGroupIds: [],
    urlKey: '',
    extractionConditions: [],
  },
});

/** 將後端 dataset 轉為表單模型，未提供的欄位以預設值補齊 */
export const toDatasetFormModel = (dataset: Dataset): Dataset => {
  const config = structuredClone(dataset.config);
  // 舊資料殘留的群組層級設定，不屬於 dataset config
  Reflect.deleteProperty(config, 'autoImageDownload');
  Reflect.deleteProperty(config, 'imageByKey');
  const initial = createDatasetFormModel();
  return {
    name: dataset.name,
    config: {
      ...initial.config,
      ...config,
      // 後端可能回傳 null，補空陣列以對應「全部分組」
      spiderPaginationGroupIds: [...(config.spiderPaginationGroupIds ?? [])],
      // 舊資料可能沒有 urlKey 或為 null，補空字串供文字欄位綁定
      urlKey: config.urlKey ?? '',
      fieldList: (dataset.config.fieldList ?? []).map(createDatasetField),
      extractionConditions: (dataset.config.extractionConditions ?? []).map(
        createExtractionCondition
      ),
    },
  };
};

/** 切換來源類型時，非 file / folder 類型不支援歸檔，清除歸檔設定 */
export const isFilingSupported = (type: DatasetConfigType) =>
  type === DatasetConfigType.file || type === DatasetConfigType.folder;

/** dataset config 的驗證規則，供完整編輯頁與編輯 dialog 共用 */
export function applyDatasetConfigSchema(
  config: SchemaPathTree<DatasetConfig, PathKind.Child>
) {
  applyEach(config.fieldList, row => {
    required(row.key);
    required(row.label);
  });
  // 只有目前條件類型會顯示的欄位才必填
  applyEach(config.extractionConditions, row => {
    required(row.key, {
      message: 'msg.required',
      when: ({ valueOf }) => conditionNeedsKey(valueOf(row.conditionType)),
    });
    required(row.value, {
      message: 'msg.required',
      when: ({ valueOf }) => conditionNeedsValue(valueOf(row.conditionType)),
    });
  });
  required(config.filePath, {
    message: 'msg.required',
    when: ({ valueOf }) => valueOf(config.type) === DatasetConfigType.file,
  });
  required(config.folderPath, {
    message: 'msg.required',
    when: ({ valueOf }) => valueOf(config.type) === DatasetConfigType.folder,
  });
  required(config.spiderPaginationId, {
    message: 'msg.required',
    when: ({ valueOf }) =>
      valueOf(config.type) === DatasetConfigType.pagination,
  });
  required(config.filingRegular, {
    message: 'msg.required',
    when: ({ valueOf }) =>
      valueOf(config.filing) && isFilingSupported(valueOf(config.type)),
  });
  required(config.groupName, { message: 'msg.required' });
}
