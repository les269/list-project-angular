import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import zhTw from '../../../../../assets/i18n/zh-tw.json';
import { SelectTableService } from '../../../../core/services/select-table.service';
import { ReplaceValueMapService } from '../../../replace-value-map/service/replace-value-map.service';
import {
  ExtractionRuleMode,
  ValuePipeline,
  ValuePipelineType,
} from '../../model';
import { pipelineTypeGroups } from '../../model/pipeline-mode';
import { ValuePipelineFormService } from '../../services';
import { PipelineListComponent } from './pipeline-list.component';

const allTypes = Object.values(ValuePipelineType);

async function setup(type: ValuePipelineType, mode?: ExtractionRuleMode) {
  TestBed.configureTestingModule({
    imports: [PipelineListComponent],
    providers: [
      provideTranslateService(),
      { provide: SelectTableService, useValue: {} },
      { provide: ReplaceValueMapService, useValue: {} },
    ],
  });
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('zh-tw', zhTw);
  translate.use('zh-tw');
  const service = TestBed.inject(ValuePipelineFormService);
  const fields = TestBed.runInInjectionContext(() =>
    form(signal<ValuePipeline[]>([service.createValuePipeline({ type })]))
  );
  const fixture = TestBed.createComponent(PipelineListComponent);
  fixture.componentRef.setInput('fields', fields);
  fixture.componentRef.setInput('mode', mode);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  return {
    fixture,
    fields,
    select: root.querySelector<HTMLSelectElement>('select')!,
    description: () =>
      root.querySelector('.pipeline-desc')!.textContent!.trim(),
  };
}

it('選單分組包含每個步驟各一次', () => {
  const grouped = pipelineTypeGroups.flatMap(group => group.types);
  expect([...grouped].sort()).toEqual([...allTypes].sort());
});

it('每個步驟與分組都有文字', () => {
  const names: Record<string, unknown> = zhTw.pipeline;
  const descriptions: Record<string, string> = zhTw.pipeline.desc;
  for (const type of allTypes) {
    expect(names[type], type).toBeTruthy();
    expect(descriptions[type], type).toBeTruthy();
  }
  expect(Object.keys(descriptions).sort()).toEqual([...allTypes].sort());
  expect(Object.keys(zhTw.pipeline.group)).toEqual(
    pipelineTypeGroups.map(group => group.key)
  );
});

it('分組選單保留已選步驟，切換後說明跟著更新', async () => {
  const { fixture, fields, select, description } = await setup(
    ValuePipelineType.COMBINE_BY_KEY
  );
  expect(select.value).toBe(ValuePipelineType.COMBINE_BY_KEY);
  expect(select.querySelectorAll('optgroup')).toHaveLength(3);
  // 說明中的 {{…}} 不可被 ngx-translate 當成參數移除
  expect(description()).toBe('將結果資料填入範本；找不到時保留 {{…}}。');

  select.value = ValuePipelineType.SPLIT_TEXT;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await fixture.whenStable();
  expect(fields[0].type().value()).toBe(ValuePipelineType.SPLIT_TEXT);
  expect(description()).toContain('空白請填 \\s+，句點請填 \\.；');
});

it('JSONPath 模式的選單不提供 HTML 專用步驟', async () => {
  const { select } = await setup(
    ValuePipelineType.FIXED_VALUE,
    ExtractionRuleMode.JSON_PATH
  );
  const values = Array.from(select.options, option => option.value);
  expect(values).toHaveLength(allTypes.length - 2);
  expect(values).not.toContain(ValuePipelineType.EXTRACT_ATTR);
  expect(values).not.toContain(ValuePipelineType.EXTRACT_OWN_TEXT);
});
