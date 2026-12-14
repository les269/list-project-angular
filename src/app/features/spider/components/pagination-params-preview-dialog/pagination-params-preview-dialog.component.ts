import { KeyValuePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogTitle,
} from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { SpiderPaginationParamPreview } from '../../model';
import { DateTimePipe } from '../../../../shared/util/util.pipe';

@Component({
  imports: [
    DateTimePipe,
    KeyValuePipe,
    MatButtonModule,
    MatDialogActions,
    MatDialogClose,
    MatDialogContent,
    MatDialogTitle,
    TranslatePipe,
  ],
  selector: 'app-pagination-params-preview-dialog',
  templateUrl: './pagination-params-preview-dialog.component.html',
})
export class PaginationParamsPreviewDialogComponent {
  readonly preview = inject<SpiderPaginationParamPreview[]>(MAT_DIALOG_DATA);
}
