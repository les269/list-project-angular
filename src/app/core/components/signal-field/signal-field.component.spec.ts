import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { disabled, form, required } from '@angular/forms/signals';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { SignalFieldType } from '../../model/signal-field.model';
import { SignalFieldComponent } from './signal-field.component';

@Component({
  imports: [SignalFieldComponent],
  template: `
    <app-signal-field [field]="fields.name" label="name" />
    <app-signal-field [field]="fields.optional" label="optional" />
    <app-signal-field
      [field]="fields.conditional"
      label="conditional"
      [inline]="true" />
  `,
})
class FieldHost {
  readonly model = signal({
    name: 'filled',
    optional: '',
    conditional: 'filled',
  });
  readonly condition = signal(false);
  readonly locked = signal(false);
  readonly fields = form(this.model, p => {
    required(p.name);
    disabled(p.name, { when: () => this.locked() });
    required(p.conditional, { when: () => this.condition() });
  });
}

it('必填標示依欄位規則切換，填入值或停用後仍保留標示', async () => {
  await TestBed.configureTestingModule({
    imports: [FieldHost],
    providers: [provideTranslateService()],
  }).compileComponents();
  const fixture = TestBed.createComponent(FieldHost);
  await fixture.whenStable();
  const host = fixture.componentInstance;
  const page: HTMLElement = fixture.nativeElement;
  const label = (name: string) =>
    page.querySelector<HTMLLabelElement>(
      `app-signal-field[label="${name}"] label`
    )!;

  expect(host.fields().valid()).toBe(true);
  expect(label('name').classList.contains('require')).toBe(true);
  expect(label('optional').classList.contains('require')).toBe(false);
  expect(label('conditional').classList.contains('require')).toBe(false);

  host.condition.set(true);
  host.locked.set(true);
  await fixture.whenStable();
  expect(host.fields().valid()).toBe(true);
  expect(
    page.querySelector<HTMLInputElement>(
      'app-signal-field[label="name"] input'
    )!.disabled
  ).toBe(true);
  expect(label('name').classList.contains('require')).toBe(true);
  expect(label('conditional').classList.contains('require')).toBe(true);

  host.condition.set(false);
  await fixture.whenStable();
  expect(label('conditional').classList.contains('require')).toBe(false);
});

@Component({
  imports: [SignalFieldComponent],
  template: `
    <app-signal-field
      [field]="fields.id"
      label="target"
      [type]="fieldType.CHIP_SELECT"
      [chipSelect]="{ selectTable, valueKey: 'id', labelKey: 'name' }" />
  `,
})
class ChipSelectHost {
  readonly fieldType = SignalFieldType;
  readonly model = signal({ id: '' });
  readonly fields = form(this.model, p => required(p.id));
  readonly selectTable = vi.fn(() => of({ id: 'a1', name: 'Alpha' }));
}

it('CHIP_SELECT 以 label 關聯群組，選取後只儲存 valueKey 並顯示 labelKey', async () => {
  await TestBed.configureTestingModule({
    imports: [ChipSelectHost],
    providers: [provideTranslateService()],
  }).compileComponents();
  const fixture = TestBed.createComponent(ChipSelectHost);
  await fixture.whenStable();
  const host = fixture.componentInstance;
  const page: HTMLElement = fixture.nativeElement;
  const label = page.querySelector<HTMLLabelElement>('label')!;
  const group = page.querySelector<HTMLElement>('[role="group"]')!;
  expect(label.classList.contains('require')).toBe(true);
  expect(label.hasAttribute('for')).toBe(false);
  expect(group.getAttribute('aria-labelledby')).toBe(label.id);

  group.querySelector<HTMLButtonElement>('.selection-button')!.click();
  await fixture.whenStable();
  expect(host.selectTable).toHaveBeenCalledTimes(1);
  expect(host.model().id).toBe('a1');
  expect(group.querySelector('mat-chip-row')!.textContent).toContain('Alpha');

  group.querySelector<HTMLButtonElement>('mat-chip-row button')!.click();
  await fixture.whenStable();
  expect(host.model().id).toBe('');
  expect(group.classList.contains('border-danger')).toBe(true);
  expect(page.querySelector('app-form-invalids')!.textContent).not.toBe('');
});

@Component({
  imports: [SignalFieldComponent],
  template: `
    <app-signal-field
      [field]="fields.ids"
      label="targets"
      [type]="fieldType.CHIP_SELECT_MULTIPLE"
      [chipSelectMultiple]="{
        selectTable,
        valueKey: 'id',
        labelKey: 'name',
      }" />
  `,
})
class ChipSelectMultipleHost {
  readonly fieldType = SignalFieldType;
  readonly model = signal({ ids: ['a1'] as string[] });
  readonly fields = form(this.model);
  readonly selectTable = vi.fn((_selected: { id: string }[]) =>
    of([
      { id: 'a1', name: 'Alpha' },
      { id: 'b2', name: 'Beta' },
    ])
  );
}

it('CHIP_SELECT_MULTIPLE 傳入目前選取並只儲存 valueKey 清單', async () => {
  await TestBed.configureTestingModule({
    imports: [ChipSelectMultipleHost],
    providers: [provideTranslateService()],
  }).compileComponents();
  const fixture = TestBed.createComponent(ChipSelectMultipleHost);
  await fixture.whenStable();
  const host = fixture.componentInstance;
  const page: HTMLElement = fixture.nativeElement;
  const label = page.querySelector<HTMLLabelElement>('label')!;
  const group = page.querySelector<HTMLElement>('[role="group"]')!;
  expect(label.hasAttribute('for')).toBe(false);
  expect(group.getAttribute('aria-labelledby')).toBe(label.id);

  group.querySelector<HTMLButtonElement>('.selection-button')!.click();
  await fixture.whenStable();
  expect(host.selectTable).toHaveBeenCalledWith([{ id: 'a1' }]);
  expect(host.model().ids).toEqual(['a1', 'b2']);
  expect(group.textContent).toContain('Beta');

  group.querySelector<HTMLButtonElement>('mat-chip button')!.click();
  await fixture.whenStable();
  expect(host.model().ids).toEqual(['b2']);
});
