import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import {
  HostCredential,
  HostCredentialTestRequest,
  HostCredentialTestResult,
} from '../model';

@Service()
export class HostCredentialService {
  private readonly prefix = '/host-credential';
  private readonly http = inject(HttpClient);

  getAll(): Observable<HostCredential[]> {
    return this.http.get<HostCredential[]>(`${this.prefix}/all`);
  }

  /** 查無資料時後端回傳空 body，HttpClient 解析為 null */
  getByHost(host: string): Observable<HostCredential | null> {
    return this.http.get<HostCredential | null>(this.prefix, {
      params: { host },
    });
  }

  /** 以指定的 headers 與 cookies 實際請求 url，檢查能否正常存取 */
  test(req: HostCredentialTestRequest): Observable<HostCredentialTestResult> {
    return this.http.post<HostCredentialTestResult>(`${this.prefix}/test`, req);
  }

  update(credential: HostCredential): Observable<void> {
    return this.http.post<void>(`${this.prefix}/update`, credential);
  }

  delete(host: string): Observable<void> {
    return this.http.delete<void>(`${this.prefix}/delete`, {
      params: { host },
    });
  }
}
