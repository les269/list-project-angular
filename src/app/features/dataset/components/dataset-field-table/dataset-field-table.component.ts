import { createDatasetField } from '../../util/dataset-field';
import { Component, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { SignalFieldComponent } from '../../../../core/components/signal-field/signal-field.component';
import { GenericTableComponent } from '../../../../core/components/generic-table/generic-table.component';
import {
  GenericColumnType,
  GenericTableColumn,
  SelectColumn,
} from '../../../../core/model/generic-table';
import { toKeyValueArray } from '../../../../shared/util/helper';
import { DatasetField, DatasetFieldType } from '../../model';

@Component({
  selector: 'app-dataset-field-table',

  imports: [
    SignalFieldComponent,
    GenericTableComponent,
    FormField,
    MatCheckboxModule,
    MatTooltipModule,
    TranslatePipe,
  ],
  templateUrl: './dataset-field-table.component.html',
  styleUrl: './dataset-field-table.component.scss',
})
export class DatasetFieldTableComponent {
  // inject
  // input
  readonly fields = input.required<FieldTree<DatasetField[]>>();
  readonly eDatasetFieldType = DatasetFieldType;
  readonly displayedColumns = ['key', 'label', 'type', 'controls'];
  readonly typeColumn = {
    key: 'type',
    label: 'dataset.type',
    columnType: GenericColumnType.select,
    data: toKeyValueArray(this.eDatasetFieldType),
    dataValue: 'key',
    dataLabel: item => `dataset.${item.key}`,
  } satisfies SelectColumn<{ key: string; value: string }>;
  readonly cols: GenericTableColumn[] = [
    {
      key: 'key',
      label: 'dataset.fieldKey',
      columnType: GenericColumnType.input,
    },
    {
      key: 'label',
      label: 'dataset.fieldLabel',
      columnType: GenericColumnType.input,
    },
    this.typeColumn,
    // controls 不是 DatasetField 的欄位，以 custom 模板渲染，避免 generic-table 取用不存在的 field
    {
      key: 'controls',
      label: '',
      columnType: GenericColumnType.custom,
    },
  ];

  readonly createRow = createDatasetField;
}
