import { inject, Service } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { filter, from, map, Observable, switchMap } from 'rxjs';
import { EditMode } from '../../../core/model/global.model';
import { NotificationStore } from '../../../core/stores/notification.store';
// 僅匯入型別；元件於開啟時動態載入，避免透過 header 的通知選單被打包進 initial bundle
import type { HostCredentialEditComponent } from '../components/host-credential-edit/host-credential-edit.component';
import {
  AppNotification,
  CF_CLEARANCE_COOKIE,
  CF_USER_AGENT_HEADER,
  HostCredential,
  HostCredentialEditData,
  NotificationType,
} from '../model';
import { HostCredentialService } from './host-credential.service';

@Service()
export class HostCredentialDialogService {
  private readonly matDialog = inject(MatDialog);
  private readonly hostCredentialService = inject(HostCredentialService);
  private readonly notificationStore = inject(NotificationStore);

  /** 開啟編輯對話框，保存成功時發出一次後完成 */
  open(data: HostCredentialEditData): Observable<true> {
    return from(
      import('../components/host-credential-edit/host-credential-edit.component')
    ).pipe(
      switchMap(({ HostCredentialEditComponent: component }) =>
        this.matDialog
          .open<HostCredentialEditComponent, HostCredentialEditData, boolean>(
            component,
            {
              width: '720px',
              maxWidth: 'calc(100vw - 32px)',
              maxHeight: 'calc(100dvh - 32px)',
              data,
            }
          )
          .afterClosed()
      ),
      filter(Boolean),
      map(() => true as const)
    );
  }

  /** 通知是否可由網頁憑證畫面處理 */
  canHandle(notification: AppNotification): boolean {
    return (
      notification.type === NotificationType.CHALLENGE_REQUIRED &&
      typeof notification.params?.['host'] === 'string'
    );
  }

  /**
   * 依 CHALLENGE_REQUIRED 通知開啟編輯畫面：
   * 載入該 host 既有的憑證並確保有 User-Agent 與 cf_clearance 欄位可填，
   * 以通知中的 url 作為測試網址；保存成功後將通知標成已讀。
   */
  openFromNotification(notification: AppNotification): Observable<true> {
    const host = notification.params?.['host'] as string;
    const url = notification.params?.['url'];
    return this.hostCredentialService.getByHost(host).pipe(
      switchMap(existing =>
        this.open({
          mode: existing ? EditMode.EDIT : EditMode.CREATE,
          credential: withCfFields(
            existing ?? { host, headers: [], cookies: [] }
          ),
          testUrl: typeof url === 'string' ? url : '',
          requireTest: true,
        })
      ),
      map(saved => {
        this.notificationStore.markRead(notification.notificationId);
        return saved;
      })
    );
  }
}

/**
 * 補上 CF 驗證需要的欄位，既有值保留。
 * cf_clearance 與取得時使用的 User-Agent 綁定，User-Agent 不存在時預填目前瀏覽器的值。
 */
function withCfFields(credential: HostCredential): HostCredential {
  const headers = [...(credential.headers ?? [])];
  const cookies = [...(credential.cookies ?? [])];
  // header 名稱不分大小寫，已有任一寫法即不重複補上
  const userAgent = CF_USER_AGENT_HEADER.toLowerCase();
  if (!headers.some(item => item.key.toLowerCase() === userAgent)) {
    headers.push({ key: CF_USER_AGENT_HEADER, value: navigator.userAgent });
  }
  if (!cookies.some(item => item.key === CF_CLEARANCE_COOKIE)) {
    cookies.push({ key: CF_CLEARANCE_COOKIE, value: '' });
  }
  return { ...credential, headers, cookies };
}
