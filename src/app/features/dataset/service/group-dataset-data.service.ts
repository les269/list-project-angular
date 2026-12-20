import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { GroupDatasetData } from '../model';

@Service()
export class GroupDatasetDataService {
  prefix = '/group-dataset-data';
  readonly http = inject(HttpClient);

  getGroupDatasetData(
    groupName: string,
    primeValue: string
  ): Observable<GroupDatasetData> {
    return this.http.get<GroupDatasetData>(
      `${this.prefix}/get?groupName=${groupName}&primeValue=${encodeURIComponent(primeValue)}`
    );
  }

  existGroupDatasetData(
    groupName: string,
    primeValue: string
  ): Observable<boolean> {
    return this.http.get<boolean>(
      `${this.prefix}/exist?groupName=${groupName}&primeValue=${encodeURIComponent(primeValue)}`
    );
  }

  getAllGroupDatasetData(groupName: string): Observable<GroupDatasetData[]> {
    return this.http.get<GroupDatasetData[]>(
      `${this.prefix}/all?groupName=${groupName}`
    );
  }
  getAllGroupDatasetDataOnlyPrimeValue(
    groupName: string
  ): Observable<GroupDatasetData[]> {
    return this.http.get<GroupDatasetData[]>(
      `${this.prefix}/all-only-prime-value?groupName=${encodeURIComponent(groupName)}`
    );
  }

  updateGroupDatasetData(req: Partial<GroupDatasetData>): Observable<void> {
    return this.http.post<void>(`${this.prefix}/update`, req);
  }

  updateGroupDatasetDataList(
    req: Partial<GroupDatasetData[]>
  ): Observable<void> {
    return this.http.post<void>(`${this.prefix}/update-list`, req);
  }

  deleteGroupDatasetData(
    groupName: string,
    primeValue: string
  ): Observable<void> {
    return this.http.delete<void>(
      `${this.prefix}/delete?groupName=${encodeURIComponent(groupName)}&primeValue=${encodeURIComponent(primeValue)}`
    );
  }

  /** 批次刪除群組資料，回傳實際刪除筆數；後端會去除重複主鍵，空陣列回傳 0 */
  deleteGroupDatasetDataList(
    groupName: string,
    primeValueList: string[]
  ): Observable<number> {
    return this.http.post<number>(
      `${this.prefix}/delete-list?groupName=${encodeURIComponent(groupName)}`,
      primeValueList
    );
  }

  deleteGroupDatasetDataForImage(
    groupName: string,
    primeValue: string
  ): Observable<string> {
    return this.http.delete(
      `${this.prefix}/delete-image?groupName=${groupName}&primeValue=${encodeURIComponent(primeValue)}`,
      { responseType: 'text' }
    );
  }
}
