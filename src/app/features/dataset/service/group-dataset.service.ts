import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { SpiderJob } from '../../spider/model/spider-job.model';
import { GroupDataset, GroupDatasetData } from '../model';

@Service()
export class GroupDatasetService {
  prefix = '/group-dataset';
  readonly http = inject(HttpClient);

  getGroupDataset(groupName: string): Observable<GroupDataset> {
    return this.http.get<GroupDataset>(
      `${this.prefix}/get?groupName=${groupName}`
    );
  }

  existGroupDataset(groupName: string): Observable<boolean> {
    return this.http.get<boolean>(
      `${this.prefix}/exist?groupName=${groupName}`
    );
  }

  getAllGroupDataset(): Observable<GroupDataset[]> {
    return this.http.get<GroupDataset[]>(`${this.prefix}/all`);
  }

  updateGroupDataset(req: Partial<GroupDataset>): Observable<void> {
    return this.http.post<void>(`${this.prefix}/update`, req);
  }

  deleteGroupDataset(groupName: string): Observable<void> {
    return this.http.delete<void>(
      `${this.prefix}/delete?groupName=${groupName}`
    );
  }

  /**
   * 背景刷新，立即回傳任務；資料於任務結束後另行查詢。只對 API 群組有作用。
   * force=true 時 API 必須全部成功，並刪除 API 已不回傳的資料；任一失敗則群組資料不變更。
   */
  refreshGroupDataset(groupName: string, force = false): Observable<SpiderJob> {
    return this.http.get<SpiderJob>(
      `${this.prefix}/refresh?groupName=${encodeURIComponent(groupName)}&force=${force}`
    );
  }
}
