import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable, of, shareReplay } from 'rxjs';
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
  refreshData(name: string): Observable<void> {
    return this.http.get<void>(`/dataset/refresh?name=${name}`);
  }

  refreshDataByNameList(nameList: Partial<string[]>): Observable<void> {
    return this.http.post<void>(`/dataset/name-list/refresh`, nameList);
  }

  quickRefreshDataset(req: DatasetQuickRefreshTO): Observable<any> {
    return this.http.post<any>(`/dataset/quick-refresh`, req);
  }
}
