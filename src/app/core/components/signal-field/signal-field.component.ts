import { Component, computed, input, output } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { ChipInputComponent } from '../chip-input/chip-input.component';
import { ChipSelectButtonComponent } from '../chip-select-button/chip-select-button.component';
import { ChipSelectMultipleButtonComponent } from '../chip-select-multiple-button/chip-select-multiple-button.component';
import { SignalDateInputComponent } from '../signal-date-input/signal-date-input.component';

import {
  SignalFieldChipSelect,
  SignalFieldChipSelectMultiple,
  SignalFieldOption,
  SignalFieldType,
} from '../../model/signal-field.model';
import { FormInvalidsComponent } from '../form-invalids/form-invalids.component';

let nextControlId = 0;

@Component({
  selector: 'app-signal-field',
  imports: [
    MatTooltipModule,
    FormField,
    FormInvalidsComponent,
    TranslatePipe,
    ChipInputComponent,
    SignalDateInputComponent,
    ChipSelectButtonComponent,
    ChipSelectMultipleButtonComponent,
  ],
  templateUrl: './signal-field.component.html',
  styleUrl: './signal-field.component.scss',
})
export class SignalFieldComponent<T> {
  // 不同欄位型別的共用顯示邊界，資料與驗證仍由呼叫端的 FieldTree 管理。
  readonly field = input.required<FieldTree<T>>();
  // 依 type 將同一個 FieldTree 交給對應控制項，不複製欄位值。
  readonly textField = computed(
    () => this.field() as unknown as FieldTree<string>
  );
  readonly numberField = computed(
    () => this.field() as unknown as FieldTree<number>
  );
  readonly checkboxField = computed(
    () => this.field() as unknown as FieldTree<boolean>
  );
  readonly chipsField = computed(
    () => this.field() as unknown as FieldTree<string[]>
  );
  readonly listField = computed(
    () => this.field() as unknown as FieldTree<any[]>
  );
  readonly dateField = computed(
    () => this.field() as unknown as FieldTree<Date>
  );
  readonly label = input('');
  /** 僅顯示標記，不建立必填驗證規則。 */
  readonly requiredIndicator = input(false);
  readonly hint = input('');
  readonly describedBy = input('');
  /** 無可見 label 時提供輔助技術使用的名稱（i18n key）；目前用於 CHIP_SELECT。 */
  readonly ariaLabel = input('');
  readonly inputEvent = output<Event>();
  readonly changeEvent = output<Event>();
  /** CHIP_SELECT 由使用者選取或清除時發出新值；表單 reset 等程式設值不會發出。 */
  readonly chipSelectChange = output<string>();
  readonly trim = input(false);
  readonly type = input<SignalFieldType>(SignalFieldType.TEXT);
  readonly fieldType = SignalFieldType;
  readonly inline = input(false);
  readonly pickerOnly = input(true);
  readonly step = input<number | 'any'>(1);
  readonly options = input<readonly SignalFieldOption[]>([]);
  readonly emptyOption = input('');
  /** type 為 CHIP_SELECT 時必填。 */
  readonly chipSelect = input<SignalFieldChipSelect>();
  /** type 為 CHIP_SELECT_MULTIPLE 時必填。 */
  readonly chipSelectMultiple = input<SignalFieldChipSelectMultiple>();
  readonly controlId = `signal-field-${++nextControlId}`;
  // CHIP_SELECT／CHIP_SELECT_MULTIPLE 沒有可供 label[for] 指向的原生控制項，改以 aria-labelledby 關聯。
  readonly labelId = `${this.controlId}-label`;
  readonly usesGroupLabel = computed(
    () =>
      this.type() === SignalFieldType.CHIP_SELECT ||
      this.type() === SignalFieldType.CHIP_SELECT_MULTIPLE
  );
  readonly invalid = computed(
    () => this.field()().invalid() && this.field()().touched()
  );
  trimText() {
    if (!this.trim() || this.textField()().disabled()) return;
    this.textField()().value.update(value => value.trim());
  }
}
