import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { form, readonly, required, validate } from '@angular/forms/signals';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { finalize, Observable } from 'rxjs';
import { EditMode } from '../../../../core/model/global.model';
import { SignalFieldComponent } from '../../../../core/components/signal-field/signal-field.component';
import { SearchBookmarkItem, SearchBookmarkItemDialogData } from '../../models';
import { SearchBookmarkService } from '../../services/search-bookmark.service';

@Component({
  imports: [MatDialogModule, TranslatePipe, SignalFieldComponent],
  selector: 'app-search-bookmark-item-create',
  styleUrl: './search-bookmark-item-create.component.scss',
  templateUrl: './search-bookmark-item-create.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchBookmarkItemCreateComponent {
  private readonly data = inject<SearchBookmarkItemDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(
    MatDialogRef<SearchBookmarkItemCreateComponent, SearchBookmarkItem>
  );
  private readonly service = inject(SearchBookmarkService);

  readonly mode = this.data.mode ?? EditMode.CREATE;
  readonly title =
    this.mode === EditMode.EDIT
      ? 'searchBookmark.editItem'
      : 'searchBookmark.createItem';

  readonly isSaving = signal(false);
  readonly model = signal({ value: this.data.value });
  readonly itemForm = form(this.model, p => {
    required(p.value);
    validate(p.value, ({ value }) =>
      value().trim() ? null : { kind: 'required', message: 'msg.required' }
    );
    readonly(p, { when: () => this.isSaving() });
  });

  save() {
    if (this.isSaving()) return;
    this.itemForm().markAsTouched();
    if (this.itemForm().invalid()) return;
    const { value } = this.model();
    // 編輯時值未變更不需送出請求
    if (this.mode === EditMode.EDIT && value === this.data.value) {
      this.dialogRef.close();
      return;
    }
    this.isSaving.set(true);
    this.dialogRef.disableClose = true;
    this.request(value)
      .pipe(
        finalize(() => {
          this.isSaving.set(false);
          this.dialogRef.disableClose = false;
        })
      )
      .subscribe({
        next: item => this.dialogRef.close(item),
        error: () => {},
      });
  }

  private request(value: string): Observable<SearchBookmarkItem> {
    return this.mode === EditMode.EDIT
      ? this.service.updateItemValue({
          id: this.data.id,
          oldValue: this.data.value,
          newValue: value,
        })
      : this.service.updateItem({ id: this.data.id, value });
  }

  close() {
    if (!this.isSaving()) this.dialogRef.close();
  }
}
