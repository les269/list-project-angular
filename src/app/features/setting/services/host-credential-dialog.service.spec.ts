import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of, Subject } from 'rxjs';
import { EditMode } from '../../../core/model/global.model';
import { NotificationStore } from '../../../core/stores/notification.store';
import {
  AppNotification,
  HostCredential,
  NotificationSeverity,
  NotificationType,
} from '../model';
import { HostCredentialDialogService } from './host-credential-dialog.service';
import { HostCredentialService } from './host-credential.service';

function createNotification(
  overrides: Partial<AppNotification> = {}
): AppNotification {
  return {
    notificationId: 'n1',
    type: NotificationType.CHALLENGE_REQUIRED,
    severity: NotificationSeverity.WARN,
    message: 'anidb.net 需要 Cloudflare 驗證',
    params: { host: 'anidb.net', url: 'https://anidb.net/anime/1' },
    dedupKey: 'cf:anidb.net',
    occurrenceCount: 1,
    readTime: null,
    createdTime: '2026-12-05T10:00:00',
    updatedTime: '2026-12-05T10:00:00',
    ...overrides,
  };
}

describe('HostCredentialDialogService', () => {
  let service: HostCredentialDialogService;
  let existing: HostCredential | null;
  let afterClosed: Subject<boolean | undefined>;
  const dialogOpen = vi.fn();
  const markRead = vi.fn();

  beforeEach(() => {
    existing = null;
    afterClosed = new Subject();
    dialogOpen.mockReset();
    dialogOpen.mockReturnValue({ afterClosed: () => afterClosed });
    markRead.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: MatDialog, useValue: { open: dialogOpen } },
        {
          provide: HostCredentialService,
          useValue: { getByHost: () => of(existing) },
        },
        { provide: NotificationStore, useValue: { markRead } },
      ],
    });
    service = TestBed.inject(HostCredentialDialogService);
  });

  function openedData() {
    return dialogOpen.mock.calls[0][1].data;
  }

  /** 編輯元件為動態載入，需等待 dialog 實際開啟 */
  async function waitDialogOpened(times = 1) {
    await vi.waitFor(() => expect(dialogOpen).toHaveBeenCalledTimes(times));
  }

  it('只處理帶有 host 的 CHALLENGE_REQUIRED 通知', () => {
    expect(service.canHandle(createNotification())).toBe(true);
    expect(service.canHandle(createNotification({ params: {} }))).toBe(false);
  });

  it('host 尚無憑證時以新增模式開啟，預填 User-Agent、cf_clearance 與測試網址', async () => {
    service.openFromNotification(createNotification()).subscribe();
    await waitDialogOpened();

    const data = openedData();
    expect(data.mode).toBe(EditMode.CREATE);
    expect(data.testUrl).toBe('https://anidb.net/anime/1');
    expect(data.requireTest).toBe(true);
    expect(data.credential).toEqual({
      host: 'anidb.net',
      headers: [{ key: 'User-Agent', value: navigator.userAgent }],
      cookies: [{ key: 'cf_clearance', value: '' }],
    });
  });

  it('host 已有憑證時以編輯模式開啟並保留既有值，不重複補上不同大小寫的 header', async () => {
    existing = {
      host: 'anidb.net',
      headers: [
        { key: 'user-agent', value: 'UA' },
        { key: 'Referer', value: 'https://anidb.net' },
      ],
      cookies: [
        { key: 'cf_clearance', value: 'old' },
        { key: 'session', value: 's' },
      ],
    };
    service.openFromNotification(createNotification()).subscribe();
    await waitDialogOpened();

    const data = openedData();
    expect(data.mode).toBe(EditMode.EDIT);
    expect(data.credential.headers).toEqual(existing.headers);
    expect(data.credential.cookies).toEqual(existing.cookies);
  });

  it('保存成功後才將通知標成已讀，取消時不標記', async () => {
    service.openFromNotification(createNotification()).subscribe();
    await waitDialogOpened();
    afterClosed.next(undefined);
    afterClosed.complete();
    expect(markRead).not.toHaveBeenCalled();

    afterClosed = new Subject();
    dialogOpen.mockReturnValue({ afterClosed: () => afterClosed });
    service.openFromNotification(createNotification()).subscribe();
    await waitDialogOpened(2);
    afterClosed.next(true);
    expect(markRead).toHaveBeenCalledWith('n1');
  });
});
