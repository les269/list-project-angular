/** 背景任務類型 */
export enum SpiderJobType {
  PAGINATION = 'PAGINATION',
  DATASET = 'DATASET',
  DATASET_GROUP = 'DATASET_GROUP',
  GROUP_DATASET = 'GROUP_DATASET',
}

/** 任務狀態：QUEUED、RUNNING 為進行中，兩者皆佔鎖 */
export enum SpiderJobStatus {
  QUEUED = 'QUEUED',
  RUNNING = 'RUNNING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
}

/**
 * 後端 SpiderJobTO。
 * 時間欄位為後端 LocalDateTime 回傳的不帶時區字串。
 */
export interface SpiderJob {
  jobId: string;
  jobType: SpiderJobType;
  /** 顯示用說明，例如「刷新資料集 xxx」 */
  description: string;
  /** 任務佔用的鎖，用來判斷按鈕是否可執行 */
  lockKeys: string[];
  databaseKey: string;
  /** 任務參數，例如 spiderPaginationId、force、groupId、datasetName、groupName */
  params: Record<string, unknown>;
  status: SpiderJobStatus;
  /** 成功時為結果摘要，失敗時為錯誤訊息；進行中為 null */
  message: string | null;
  createTime: string;
  startTime: string | null;
  endTime: string | null;
}

/** 按鈕要檢查的鎖，格式需與後端 lockKeys 一致 */
export const SPIDER_JOB_LOCK = {
  pagination: (spiderPaginationId: string) =>
    `PAGINATION:${spiderPaginationId}`,
  dataset: (name: string) => `DATASET:${name}`,
  group: (groupName: string) => `GROUP:${groupName}`,
} as const;
