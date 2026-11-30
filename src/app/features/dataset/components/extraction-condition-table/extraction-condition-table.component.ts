import { Component, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { TranslatePipe } from '@ngx-translate/core';
import { GenericTableComponent } from '../../../../core/components/generic-table/generic-table.component';
import {
  GenericColumnType,
  GenericTableColumn,
  SelectColumn,
} from '../../../../core/model/generic-table';
import { SignalFieldOption } from '../../../../core/model/signal-field.model';
import { toSignalFieldOptions } from '../../../../shared/util/signal-field';
import { TrimOnBlurDirective } from '../../../../shared/util/util.directive';
import {
  ExtractionCondition,
  ExtractionStepCondition,
} from '../../../spider/model';
import {
  conditionNeedsKey,
  conditionNeedsValue,
  conditionSupportsIgnoreCase,
  createExtractionCondition,
} from '../../../spider/util/extraction-condition';
import { MatTooltipModule } from '@angular/material/tooltip';

/** dataset 的 extractionConditions 編輯表格；依條件類型顯示 key／值／忽略大小寫 */
@Component({
  selector: 'app-extraction-condition-table',
  imports: [
    GenericTableComponent,
    FormField,
    MatCheckboxModule,
    TranslatePipe,
    TrimOnBlurDirective,
    MatTooltipModule,
  ],
  templateUrl: './extraction-condition-table.component.html',
  styleUrl: './extraction-condition-table.component.scss',
})
export class ExtractionConditionTableComponent {
  // obj
  readonly displayedColumns = ['conditionType', 'key', 'value', 'ignoreCase'];
  readonly cols: GenericTableColumn[] = [
    {
      key: 'conditionType',
      label: 'spider.conditionType',
      columnType: GenericColumnType.select,
      data: toSignalFieldOptions(ExtractionStepCondition, 'spider.condition'),
      dataValue: 'value',
      dataLabel: item => item.label,
      minWidth: '180px',
    } satisfies SelectColumn<SignalFieldOption>,
    {
      key: 'key',
      label: 'dataset.conditionKey',
      columnType: GenericColumnType.custom,
    },
    {
      key: 'value',
      label: 'dataset.conditionValue',
      columnType: GenericColumnType.custom,
    },
    {
      key: 'ignoreCase',
      label: '',
      columnType: GenericColumnType.custom,
    },
  ];
  readonly needsKey = conditionNeedsKey;
  readonly needsValue = conditionNeedsValue;
  readonly supportsIgnoreCase = conditionSupportsIgnoreCase;
  readonly createRow = createExtractionCondition;
  // input
  readonly fields = input.required<FieldTree<ExtractionCondition[]>>();
}
