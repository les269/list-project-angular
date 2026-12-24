import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { DatasetConfigType } from '../../model';
import { ForceRefreshDatasetDialogComponent } from './force-refresh-dataset-dialog.component';

async function setup(type: DatasetConfigType) {
  const close = vi.fn();
  await TestBed.configureTestingModule({
    imports: [ForceRefreshDatasetDialogComponent],
    providers: [
      provideTranslateService(),
      {
        provide: MAT_DIALOG_DATA,
        useValue: { dataset: { name: 'anime', config: { type } } },
      },
      { provide: MatDialogRef, useValue: { close } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(ForceRefreshDatasetDialogComponent);
  await fixture.whenStable();
  const page: HTMLElement = fixture.nativeElement;
  const checkboxes = () =>
    Array.from(page.querySelectorAll<HTMLInputElement>('input[type=checkbox]'));
  const okButton = () =>
    page.querySelector<HTMLButtonElement>('.dialog-button-primary')!;
  return { fixture, close, checkboxes, okButton };
}

it('分頁類型預設只重爬主鍵，可單獨勾選強制分頁爬蟲', async () => {
  const { fixture, close, checkboxes, okButton } = await setup(
    DatasetConfigType.pagination
  );
  const [force, forcePagination] = checkboxes();
  expect(force.checked).toBe(true);
  expect(forcePagination.checked).toBe(false);

  okButton().click();
  expect(close).toHaveBeenLastCalledWith({
    force: true,
    forcePagination: false,
  });

  force.click();
  forcePagination.click();
  await fixture.whenStable();
  okButton().click();
  expect(close).toHaveBeenLastCalledWith({
    force: false,
    forcePagination: true,
  });
});

it('分頁類型兩項皆未勾選時不可送出', async () => {
  const { fixture, close, checkboxes, okButton } = await setup(
    DatasetConfigType.pagination
  );
  checkboxes()[0].click();
  await fixture.whenStable();
  expect(okButton().disabled).toBe(true);
  fixture.componentInstance.ok();
  expect(close).not.toHaveBeenCalled();
});

it('取消時不帶任何結果關閉', async () => {
  const { fixture, close } = await setup(DatasetConfigType.pagination);
  fixture.nativeElement
    .querySelector('.dialog-button:not(.dialog-button-primary)')
    .click();
  expect(close).toHaveBeenCalledTimes(1);
  expect(close.mock.calls[0]).toHaveLength(0);
});

it('非分頁類型不顯示選項，確認後只強制重爬主鍵', async () => {
  const { close, checkboxes, okButton } = await setup(DatasetConfigType.file);
  expect(checkboxes()).toHaveLength(0);
  okButton().click();
  expect(close).toHaveBeenCalledWith({ force: true, forcePagination: false });
});
