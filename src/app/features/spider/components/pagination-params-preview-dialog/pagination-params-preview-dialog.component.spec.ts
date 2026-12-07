import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { SpiderPaginationParamPreview } from '../../model';
import { PaginationParamsPreviewDialogComponent } from './pagination-params-preview-dialog.component';

async function render(preview: SpiderPaginationParamPreview[]) {
  const close = vi.fn();
  await TestBed.configureTestingModule({
    imports: [PaginationParamsPreviewDialogComponent],
    providers: [
      provideTranslateService(),
      { provide: MAT_DIALOG_DATA, useValue: preview },
      { provide: MatDialogRef, useValue: { close } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(
    PaginationParamsPreviewDialogComponent
  );
  await fixture.whenStable();
  return { element: fixture.nativeElement as HTMLElement, close };
}

it('依序列出每組參數的分組、起始網址與參數值', async () => {
  const { element, close } = await render([
    {
      params: { year: '2025', page: '1' },
      groupId: 'anime-2025',
      startUrl: 'https://example.com/2025?p=1',
      willUpdate: false,
      lastSuccessTime: '2026-12-01T08:30:00' as unknown as Date,
      nextUpdateTime: '2026-12-08T08:30:00' as unknown as Date,
    },
    {
      params: { year: '2026', page: '1' },
      groupId: 'anime-2026',
      startUrl: 'https://example.com/2026?p=1',
      willUpdate: true,
      lastSuccessTime: null,
      nextUpdateTime: null,
    },
  ]);
  const rows = element.querySelectorAll('tbody tr');
  expect(rows.length).toBe(2);
  expect(rows[1].textContent).toContain('anime-2026');
  expect(rows[1].textContent).toContain('https://example.com/2026?p=1');
  expect(rows[1].textContent).toContain('year = 2026');
  // 後端回傳 ISO 字串，日期欄位以 DatePipe 格式化，空值顯示破折號
  expect(rows[0].textContent).toContain('2026-12-01 08:30:00');
  expect(rows[0].textContent).toContain('2026-12-08 08:30:00');
  expect(rows[0].textContent).toContain('spiderPagination.willUpdateNo');
  expect(rows[1].textContent).toContain('spiderPagination.willUpdateYes');
  expect(rows[1].textContent).toContain('—');
  element.querySelector('button')!.click();
  expect(close).toHaveBeenCalled();
});

it('沒有參數組合時不顯示表格', async () => {
  const { element } = await render([]);
  expect(element.querySelector('table')).toBeNull();
});
