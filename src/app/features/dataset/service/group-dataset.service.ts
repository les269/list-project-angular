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

  /** 背景刷新，立即回傳任務；資料於任務結束後另行查詢 */
  refreshGroupDataset(groupName: string): Observable<SpiderJob> {
    return this.http.get<SpiderJob>(
      `${this.prefix}/refresh?groupName=${groupName}`
    );
  }
}
