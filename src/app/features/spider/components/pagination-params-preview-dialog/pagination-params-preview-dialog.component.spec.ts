import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { SpiderPaginationParamPreview } from '../../model';
import { PaginationParamsPreviewDialogComponent } from './pagination-params-preview-dialog.component';

async function render(preview: SpiderPaginationParamPreview) {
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
  const { element, close } = await render({
    total: 5,
    truncated: true,
    items: [
      {
        params: { year: '2025', page: '1' },
        groupId: 'anime-2025',
        startUrl: 'https://example.com/2025?p=1',
      },
      {
        params: { year: '2026', page: '1' },
        groupId: 'anime-2026',
        startUrl: 'https://example.com/2026?p=1',
      },
    ],
  });
  const rows = element.querySelectorAll('tbody tr');
  expect(rows.length).toBe(2);
  expect(rows[1].textContent).toContain('anime-2026');
  expect(rows[1].textContent).toContain('https://example.com/2026?p=1');
  expect(rows[1].textContent).toContain('year = 2026');
  element.querySelector('button')!.click();
  expect(close).toHaveBeenCalled();
});

it('沒有參數組合時不顯示表格', async () => {
  const { element } = await render({ total: 0, truncated: false, items: [] });
  expect(element.querySelector('table')).toBeNull();
});
