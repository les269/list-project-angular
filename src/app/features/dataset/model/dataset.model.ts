import { ExtractionCondition } from '../../spider/model';

export interface Dataset {
  name: string;
  config: DatasetConfig;
  createdTime?: Date;
  updatedTime?: Date;
}

export interface DatasetConfig {
  type: DatasetConfigType;
  groupName: string;
  filePath: string;
  fileExtension: string;
  folderPath: string;
  filing: boolean;
  filingRegular: string;
  // 歸檔後是否把來源目錄第一層的空資料夾移到垃圾桶；只在 filing 為 true 時有效
  filingTrashEmptyFolder: boolean;
  fieldList: DatasetField[];
  spiderText: string;
  spiderPaginationId: string;
  // 指定分頁資料的 groupId 清單；空陣列表示使用該分頁設定的全部分組
  spiderPaginationGroupIds: string[];
  urlKey: string;
  extractionConditions: ExtractionCondition[];
}

export interface DatasetField {
  seq: number;
  type: DatasetFieldType;
  key: string;
  label: string;
  fixedString: string;
  replaceRegular: string;
  replaceRegularTo: string;
  useRegular: boolean;
}

export enum DatasetFieldType {
  fixedString = 'fixedString',
  path = 'path',
  fileName = 'fileName',
  fileSize = 'fileSize',
}

export interface DatasetData {
  datasetName: string;
  data: any[];
  createdTime?: Date;
  updatedTime?: Date;
}

export enum DatasetConfigType {
  file = 'file',
  folder = 'folder',
  all = 'all',
  text = 'text',
  pagination = 'pagination',
}
export enum QuickRefreshType {
  params = 'params',
  url = 'url',
}
/**
 * 資料集刷新選項。
 * force：重爬此 Dataset 的所有主鍵；forcePagination：強制執行分頁爬蟲，略過更新期限與間隔限制。
 */
export interface DatasetRefreshOption {
  force: boolean;
  forcePagination: boolean;
}
export interface ForceRefreshDatasetDialogData {
  dataset: Dataset;
}
export interface DatasetQuickRefreshTO {
  byKey: string;
  primeKey: string;
  spiderId: string;
  datasetName: string;
  url: string;
  params: string[];
  quickRefreshType: QuickRefreshType;
}
