import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable, of, shareReplay } from 'rxjs';
import { SpiderJob } from '../../spider/model/spider-job.model';
import {
  Dataset,
  DatasetData,
  DatasetQuickRefreshTO,
} from '../model/dataset.model';

@Service()
export class DatasetService {
  readonly http = inject(HttpClient);

  findDataset(name: string): Observable<Dataset> {
    return this.http.get<Dataset>(`/dataset/get?name=${name}`);
  }

  findDatasetData(name: string): Observable<DatasetData> {
    return this.http.get<DatasetData>(`/dataset/get-data?name=${name}`);
  }

  findDatasetDataByNameList(nameList: string[]): Observable<DatasetData[]> {
    if (nameList.length === 0) {
      return of([]); // return empty array if nameList is empty to avoid unnecessary HTTP request
    }
    return this.http.post<DatasetData[]>(
      `/dataset/name-list/get-data`,
      nameList
    );
  }

  existDataset(name: string): Observable<boolean> {
    return this.http.get<boolean>(`/dataset/exist?name=${name}`);
  }

  getDatasetListByGroup(groupName: string): Observable<Dataset[]> {
    return this.http.get<Dataset[]>(
      `/dataset/group?groupName=${encodeURIComponent(groupName)}`
    );
  }

  getAllDataset(): Observable<Dataset[]> {
    return this.http.get<Dataset[]>('/dataset/all');
  }

  updateDataset(req: Partial<Dataset>): Observable<void> {
    return this.http.post<void>('/dataset/update', req);
  }

  deleteDataset(name: string): Observable<void> {
    return this.http.delete<void>(`/dataset/delete?name=${name}`);
  }
  /**
   * 背景刷新，立即回傳任務；資料於任務結束後另行查詢。
   * force=false 只爬群組資料中尚未存在的主鍵；force=true 重爬此 Dataset 的所有主鍵。
   * forcePagination=true 時分頁爬蟲略過更新期限與間隔限制；與 force 互相獨立，force 不再連帶強制分頁爬蟲。
   */
  refreshData(
    name: string,
    force = false,
    forcePagination = false
  ): Observable<SpiderJob> {
    return this.http.get<SpiderJob>(
      `/dataset/refresh?name=${encodeURIComponent(name)}&force=${force}&forcePagination=${forcePagination}`
    );
  }

  /** 每個 Dataset 各建立一個背景任務；force、forcePagination 規則同 refreshData */
  refreshDataByNameList(
    nameList: Partial<string[]>,
    force = false,
    forcePagination = false
  ): Observable<SpiderJob[]> {
    return this.http.post<SpiderJob[]>(
      `/dataset/name-list/refresh?force=${force}&forcePagination=${forcePagination}`,
      nameList
    );
  }

  /**
   * 刷新群組內的 Dataset，單一背景任務。
   * force=false 只重組 all 類型且不爬取；force=true 群組內所有類型都重爬並重建清單，但不會先更新分頁清單。
   */
  refreshDataByGroup(groupName: string, force = false): Observable<SpiderJob> {
    return this.http.get<SpiderJob>(
      `/dataset/group/refresh?groupName=${encodeURIComponent(groupName)}&force=${force}`
    );
  }

  quickRefreshDataset(req: DatasetQuickRefreshTO): Observable<any> {
    return this.http.post<any>(`/dataset/quick-refresh`, req);
  }
}
