import {
  SpiderJob,
  SpiderJobProgress,
} from '../../features/spider/model/spider-job.model';

/** SpiderJobStore 的狀態 */
export interface SpiderJobState {
  /** 目前所有進行中（QUEUED、RUNNING）的任務，以後端推送的完整清單為準 */
  activeJobs: SpiderJob[];
  /**
   * 進行中任務的處理進度，以 jobId 為 key。
   * 與 activeJobs 分開存放：頁面以 activeJobs 為依據重新查詢，進度更新不應觸發查詢。
   */
  progressByJobId: Record<string, SpiderJobProgress>;
}
