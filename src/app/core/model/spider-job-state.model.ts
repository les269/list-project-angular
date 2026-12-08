import { SpiderJob } from '../../features/spider/model/spider-job.model';

/** SpiderJobStore 的狀態 */
export interface SpiderJobState {
  /** 目前所有進行中（QUEUED、RUNNING）的任務，以後端推送的完整清單為準 */
  activeJobs: SpiderJob[];
}
