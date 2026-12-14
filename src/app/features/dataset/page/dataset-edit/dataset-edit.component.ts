import { SignalCodeEditorComponent } from '../../../../core/components/signal-code-editor/signal-code-editor.component';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { disabled, form, FormField, required } from '@angular/forms/signals';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { EMPTY, filter, map, switchMap } from 'rxjs';
import { SignalFieldComponent } from '../../../../core/components/signal-field/signal-field.component';
import { RESTORE_SCROLL_STATE } from '../../../../core/services/scroll-restoration.service';
import { EditMode } from '../../../../core/model/global.model';
import { SignalFieldType } from '../../../../core/model/signal-field.model';
import { SelectTableService } from '../../../../core/services/select-table.service';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { isNotBlank } from '../../../../shared/util/helper';
import { SpiderPaginationDataService } from '../../../spider/services/spider-pagination-data.service';
import { SpiderPaginationService } from '../../../spider/services/spider-pagination.service';
import { DatasetFieldTableComponent } from '../../components/dataset-field-table/dataset-field-table.component';
import { ExtractionConditionTableComponent } from '../../components/extraction-condition-table/extraction-condition-table.component';
import {
  applyDatasetConfigSchema,
  createDatasetFormModel,
  isFilingSupported,
  toDatasetFormModel,
} from '../../util/dataset-form';
import { Dataset, DatasetConfigType } from '../../model';
import { DatasetService } from '../../service/dataset.service';
import { GroupDatasetService } from '../../service/group-dataset.service';

@Component({
  selector: 'app-dataset-edit',

  imports: [
    FormField,
    TranslatePipe,
    MatCheckboxModule,
    SignalCodeEditorComponent,
    DatasetFieldTableComponent,
    ExtractionConditionTableComponent,
    SignalFieldComponent,
  ],
  templateUrl: './dataset-edit.component.html',
  styleUrl: './dataset-edit.component.scss',
})
export class DatasetEditComponent {
  // inject
  readonly router = inject(Router);
  readonly route = inject(ActivatedRoute);
  readonly datasetService = inject(DatasetService);
  readonly snackbarService = inject(SnackbarService);
  readonly selectTableService = inject(SelectTableService);
  readonly groupDatasetService = inject(GroupDatasetService);
  readonly spiderPaginationService = inject(SpiderPaginationService);
  readonly spiderPaginationDataService = inject(SpiderPaginationDataService);
  // enum and constant
  readonly eDatasetConfigType = DatasetConfigType;
  readonly fieldType = SignalFieldType;
  readonly configTypeOptions = Object.values(DatasetConfigType)
    .sort()
    .map(value => ({ value, label: `dataset.${value}` }));
  // signal
  readonly status = signal<EditMode>(EditMode.CREATE);
  // 從群組編輯頁進入時的群組名稱：新增時預先帶入，返回與提交後回到該群組頁
  readonly fromGroup = this.route.snapshot.queryParamMap.get('fromGroup');
  readonly datasetName = toSignal<string | null>(
    this.route.paramMap.pipe(
      map(params => params.get('name')),
      filter(name => isNotBlank(name))
    ),
    { initialValue: undefined }
  );
  readonly dataset = rxResource({
    params: () => this.datasetName(),
    stream: ({ params }) => {
      if (params === null) {
        return EMPTY;
      }
      return this.datasetService.findDataset(params);
    },
    defaultValue: undefined,
  });

  // form
  readonly formModel = signal(createDatasetFormModel());
  // 所屬群組的共用欄位，僅供唯讀顯示；dataset 自身的 fieldList 為額外欄位
  readonly groupCommonFieldsResource = rxResource({
    params: () => {
      const groupName = this.formModel().config.groupName;
      return isNotBlank(groupName) ? groupName : undefined;
    },
    stream: ({ params }) =>
      this.groupDatasetService
        .getGroupDataset(params)
        .pipe(map(res => res?.config?.commonFieldList ?? [])),
    defaultValue: [],
  });
  readonly groupCommonFields = computed(() =>
    this.groupCommonFieldsResource.hasValue()
      ? this.groupCommonFieldsResource.value()
      : []
  );
  readonly form = form(this.formModel, p => {
    disabled(p.name, { when: () => this.isEditMode });
    // 從群組頁進入時，群組固定為來源群組，不允許修改
    disabled(p.config.groupName, { when: () => isNotBlank(this.fromGroup) });
    applyDatasetConfigSchema(p.config);
    required(p.name, { message: 'msg.required' });
  });

  get isCreateMode() {
    return this.status() === EditMode.CREATE;
  }

  get isEditMode() {
    return this.status() === EditMode.EDIT;
  }

  get configForm() {
    return this.form.config;
  }

  get nameControl() {
    return this.form.name;
  }

  get fieldListControl() {
    return this.configForm.fieldList;
  }

  get configType(): DatasetConfigType {
    return this.configForm.type().value();
  }

  get groupNameControl() {
    return this.configForm.groupName;
  }

  get filePathControl() {
    return this.configForm.filePath;
  }

  get folderPathControl() {
    return this.configForm.folderPath;
  }

  get filingRegularControl() {
    return this.configForm.filingRegular;
  }

  get spiderPaginationControl() {
    return this.configForm.spiderPaginationId;
  }

  get filingControl() {
    return this.configForm.filing;
  }

  constructor() {
    if (isNotBlank(this.fromGroup)) {
      this.formModel.update(model => ({
        ...model,
        config: { ...model.config, groupName: this.fromGroup! },
      }));
    }
    effect(() => {
      const name = this.datasetName();
      const dataset = this.dataset.value();
      if (name === undefined || dataset === undefined) {
        return;
      }

      if (dataset === null) {
        this.router.navigate(['dataset-list']);
        return;
      }

      untracked(() => {
        this.patchForm(dataset);
        this.status.set(EditMode.EDIT);
      });
    });
  }

  private patchForm(dataset: Dataset) {
    this.form().reset(toDatasetFormModel(dataset));
  }

  onBack() {
    if (isNotBlank(this.fromGroup)) {
      this.navigateToGroup();
      return;
    }
    this.router.navigate(['dataset-list'], {
      queryParams: this.route.snapshot.queryParams,
      state: RESTORE_SCROLL_STATE,
    });
  }

  // 群組頁的 dataset 編輯已改用 dialog，只有「開啟完整編輯」會進入此頁，返回時不需還原捲動位置
  private navigateToGroup() {
    this.router.navigate(['group-dataset-edit', this.fromGroup]);
  }

  update(back: boolean, type: 'save' | 'commit') {
    if (this.form().invalid()) {
      this.form().markAsTouched();
      return;
    }
    const data = this.form().value();

    this.datasetService
      .existDataset(data.name)
      .pipe(
        switchMap(exist => {
          if (this.isCreateMode && exist) {
            this.snackbarService.openI18N('msg.datasetExist');
            return EMPTY;
          }
          if (this.isEditMode && !exist) {
            this.snackbarService.openI18N('msg.datasetNotExist');
            return EMPTY;
          }
          return this.datasetService.updateDataset(data);
        })
      )
      .subscribe(() => {
        if (back) {
          if (isNotBlank(this.fromGroup)) {
            this.navigateToGroup();
          } else {
            this.router.navigate(['dataset-list'], {
              queryParams: this.route.snapshot.queryParams,
              state: RESTORE_SCROLL_STATE,
            });
          }
        }
        this.snackbarService.openI18N(
          type === 'commit' ? 'msg.commitSuccess' : 'msg.saveSuccess'
        );
      });
  }

  readonly selectGroupDataset = () =>
    this.groupDatasetService.getAllGroupDataset().pipe(
      switchMap(res => this.selectTableService.selectSingleGroupDataset(res)),
      filter(res => !!res)
    );

  readonly selectSpiderPagination = () =>
    this.spiderPaginationService.getAll().pipe(
      switchMap(res =>
        this.selectTableService.selectSingleSpiderPagination(res)
      ),
      filter(res => !!res)
    );

  readonly selectPaginationGroups = (selected: { groupId: string }[]) =>
    this.spiderPaginationDataService
      .getGroupIds(this.spiderPaginationControl().value())
      .pipe(
        switchMap(res =>
          this.selectTableService.selectMultiplePaginationGroup(
            res,
            selected.map(x => x.groupId)
          )
        )
      );

  /** 分頁設定由使用者更換或清除時，原 groupId 清單不再適用 */
  onSpiderPaginationChange() {
    this.configForm.spiderPaginationGroupIds().value.set([]);
  }

  importCsvTxt(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      this.readJsonFile(file);
      input.value = '';
    }
  }

  readJsonFile(file: File): void {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        this.configForm.spiderText().value.set(reader.result as string);
      } catch (error) {
        console.error('Invalid JSON file', error);
      }
    };
    reader.onerror = () => {
      console.error('Error reading file');
    };
    reader.readAsText(file);
  }

  changeType() {
    if (!isFilingSupported(this.configType)) {
      this.filingControl().value.set(false);
      this.configForm.filingRegular().value.set('');
      this.configForm.filingTrashEmptyFolder().value.set(false);
    }
  }
}
