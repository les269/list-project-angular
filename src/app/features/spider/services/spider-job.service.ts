import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { SpiderJob } from '../model';

@Service()
export class SpiderJobService {
  private readonly prefix = '/spider-job';
  private readonly http = inject(HttpClient);

  /** 進行中（QUEUED、RUNNING）的任務 */
  getActive(): Observable<SpiderJob[]> {
    return this.http.get<SpiderJob[]>(`${this.prefix}/active`);
  }

  /** 最近的任務（含已結束），新到舊；後端預設 50 筆、最多 200 筆 */
  getLatest(limit = 50): Observable<SpiderJob[]> {
    return this.http.get<SpiderJob[]>(`${this.prefix}/latest`, {
      params: { limit },
    });
  }
}
