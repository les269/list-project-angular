import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { Subject, throwError } from 'rxjs';
import { EditMode } from '../../../../core/model/global.model';
import { MessageBoxService } from '../../../../core/services/message-box.service';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { HostCredentialTestResult } from '../../model';
import { HostCredentialService } from '../../services/host-credential.service';
import { HostCredentialEditComponent } from './host-credential-edit.component';

async function setup(test: HostCredentialService['test']) {
  const snackbar = { openI18N: vi.fn(), isBlankMessage: vi.fn() };
  const scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView;
  await TestBed.configureTestingModule({
    imports: [HostCredentialEditComponent],
    providers: [
      provideTranslateService(),
      {
        provide: MAT_DIALOG_DATA,
        useValue: {
          mode: EditMode.EDIT,
          credential: { host: 'anidb.net', headers: [], cookies: [] },
          testUrl: 'https://anidb.net/anime/1',
        },
      },
      { provide: MatDialogRef, useValue: { close: vi.fn() } },
      { provide: HostCredentialService, useValue: { test } },
      { provide: MessageBoxService, useValue: {} },
      { provide: SnackbarService, useValue: snackbar },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(HostCredentialEditComponent);
  await fixture.whenStable();
  const page: HTMLElement = fixture.nativeElement;
  const testButton = () =>
    Array.from(page.querySelectorAll<HTMLButtonElement>('.dialog-button'))[1];
  return { fixture, page, snackbar, scrollIntoView, testButton };
}

it('測試期間顯示進行中，成功後以 snackbar 提示並捲動至結果', async () => {
  const response = new Subject<HostCredentialTestResult>();
  const { fixture, page, snackbar, scrollIntoView, testButton } = await setup(
    vi.fn(() => response)
  );

  testButton().click();
  await fixture.whenStable();
  expect(testButton().textContent).toContain('hostCredential.testing');
  expect(testButton().disabled).toBe(true);

  response.next({
    success: true,
    challenged: false,
    httpStatus: 200,
    title: 'AniDB',
    message: null,
  });
  await fixture.whenStable();

  expect(snackbar.openI18N).toHaveBeenCalledWith('hostCredential.testSuccess');
  expect(page.querySelector('.test-result')?.textContent).toContain(
    'hostCredential.testSuccess'
  );
  expect(scrollIntoView).toHaveBeenCalled();
  expect(testButton().textContent).toContain('hostCredential.test');
  expect(testButton().disabled).toBe(false);
});

it('仍被驗證擋下時提示 challenged 結果', async () => {
  const response = new Subject<HostCredentialTestResult>();
  const { fixture, snackbar, testButton } = await setup(vi.fn(() => response));
  testButton().click();
  response.next({
    success: false,
    challenged: true,
    httpStatus: 403,
    title: null,
    message: null,
  });
  await fixture.whenStable();
  expect(snackbar.openI18N).toHaveBeenCalledWith(
    'hostCredential.testChallenged'
  );
});

it('請求失敗時解除進行中狀態，錯誤訊息交由 errorInterceptor', async () => {
  const { fixture, snackbar, testButton } = await setup(
    vi.fn(() => throwError(() => new Error('network')))
  );
  testButton().click();
  await fixture.whenStable();
  expect(fixture.componentInstance.isTesting()).toBe(false);
  expect(testButton().textContent).toContain('hostCredential.test');
  expect(snackbar.openI18N).not.toHaveBeenCalled();
});
