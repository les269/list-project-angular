import {
  createGroupDatasetField,
  createGroupDatasetApi,
  createGroupDatasetSpider,
} from '../../util/group-dataset-rows';
import { createDatasetField } from '../../util/dataset-field';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { applyEach, disabled, form, required } from '@angular/forms/signals';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { EMPTY, filter, finalize, map, switchMap } from 'rxjs';
import { SignalFieldComponent } from '../../../../core/components/signal-field/signal-field.component';
import { RESTORE_SCROLL_STATE } from '../../../../core/services/scroll-restoration.service';
import { EditMode } from '../../../../core/model/global.model';
import { SignalFieldType } from '../../../../core/model/signal-field.model';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { SpiderJobStore } from '../../../../core/stores/spider-job.store';
import { SPIDER_JOB_LOCK } from '../../../spider/model/spider-job.model';
import { MessageBoxService } from '../../../../core/services/message-box.service';
import { DatasetService } from '../../service/dataset.service';
import {
  Dataset,
  DatasetRefreshOption,
  ForceRefreshDatasetDialogData,
} from '../../model';
import { ForceRefreshDatasetDialogComponent } from '../../components/force-refresh-dataset-dialog/force-refresh-dataset-dialog.component';
import { isNotBlank } from '../../../../shared/util/helper';
import { GroupDatasetApiTableComponent } from '../../components/group-dataset-api-table/group-dataset-api-table.component';
import { GroupDatasetFieldTableComponent } from '../../components/group-dataset-field-table/group-dataset-field-table.component';
import { GroupDatasetSpiderTableComponent } from '../../components/group-dataset-spider-table/group-dataset-spider-table.component';
import { DatasetFieldTableComponent } from '../../components/dataset-field-table/dataset-field-table.component';
import { CopyDatasetComponent } from '../../components/copy-dataset/copy-dataset.component';
import {
  DatasetEditDialogComponent,
  DatasetEditDialogData,
  DatasetEditDialogResult,
} from '../../components/dataset-edit-dialog/dataset-edit-dialog.component';
import { DatasetListTableComponent } from '../../components/dataset-list-table/dataset-list-table.component';
import {
  GroupDataset,
  GroupDatasetConfigType,
  GroupDatasetFieldType,
} from '../../model';
import { GroupDatasetService } from '../../service/group-dataset.service';

@Component({
  selector: 'app-group-dataset-edit',

  imports: [
    TranslatePipe,
    SignalFieldComponent,
    GroupDatasetFieldTableComponent,
    GroupDatasetSpiderTableComponent,
    GroupDatasetApiTableComponent,
    DatasetFieldTableComponent,
    DatasetListTableComponent,
  ],
  templateUrl: './group-dataset-edit.component.html',
  styleUrl: './group-dataset-edit.component.scss',
})
export class GroupDatasetEditComponent {
  // inject
  readonly router = inject(Router);
  readonly route = inject(ActivatedRoute);
  readonly groupDatasetService = inject(GroupDatasetService);
  readonly snackbarService = inject(SnackbarService);
  readonly datasetService = inject(DatasetService);
  readonly messageBoxService = inject(MessageBoxService);
  readonly matDialog = inject(MatDialog);
  readonly spiderJobStore = inject(SpiderJobStore);
  // enum
  readonly eGroupDatasetFieldType = GroupDatasetFieldType;
  readonly eGroupDatasetConfigType = GroupDatasetConfigType;
  readonly fieldType = SignalFieldType;
  readonly configTypeOptions = Object.values(GroupDatasetConfigType)
    .sort()
    .map(value => ({ value, label: `dataset.${value}` }));
  // signals
  readonly status = signal<EditMode>(EditMode.CREATE);
  readonly isRefreshing = signal(false);

  readonly groupDatasetName = toSignal<string | null>(
    this.route.paramMap.pipe(
      map(params => params.get('name')),
      filter(name => isNotBlank(name))
    ),
    { initialValue: undefined }
  );
  readonly groupDataset = rxResource({
    params: () => this.groupDatasetName(),
    stream: ({ params }) => {
      if (params === null) return EMPTY;
      return this.groupDatasetService.getGroupDataset(params);
    },
    defaultValue: undefined,
  });
  // 群組所屬的 dataset，新增／編輯／刪除皆各自呼叫 dataset API
  readonly datasetsResource = rxResource({
    params: () => {
      const name = this.groupDatasetName();
      return name && isNotBlank(name) ? name : undefined;
    },
    stream: ({ params }) => this.datasetService.getDatasetListByGroup(params),
    defaultValue: [],
  });
  readonly datasets = computed<Dataset[]>(() =>
    this.datasetsResource.hasValue() ? this.datasetsResource.value() : []
  );
  // 群組刷新的任務也會佔用底下各 Dataset 的鎖
  readonly lockedDatasetNames = computed<ReadonlySet<string>>(
    () =>
      new Set(
        this.datasets()
          .map(dataset => dataset.name)
          .filter(name =>
            this.spiderJobStore.isLocked([SPIDER_JOB_LOCK.dataset(name)])
          )
      )
  );
  // 群組刷新會佔用群組鎖與底下所有 Dataset 的鎖，任一被佔用即停用
  readonly groupRefreshLocked = computed(
    () =>
      this.isRefreshing() ||
      this.lockedDatasetNames().size > 0 ||
      this.spiderJobStore.isLocked([
        SPIDER_JOB_LOCK.group(this.groupDatasetName() ?? ''),
      ])
  );

  // form
  readonly formModel = signal({
    groupName: '',
    config: {
      byKey: '',
      imageSaveFolder: '',
      autoImageDownload: false,
      imageByKey: '',
      type: GroupDatasetConfigType.spider,
      groupDatasetFieldList: [],
      groupDatasetSpiderList: [],
      groupDatasetApiList: [],
      commonFieldList: [],
    },
  } as GroupDataset);
  readonly form = form(this.formModel, p => {
    disabled(p.groupName, { when: () => this.isEditMode });
    applyEach(p.config.groupDatasetFieldList, row => {
      required(row.key);
      required(row.label);
    });
    applyEach(p.config.groupDatasetSpiderList, row => {
      required(row.spiderId);
      required(row.label);
    });
    applyEach(p.config.groupDatasetApiList, row => {
      required(row.apiId);
      required(row.label);
    });
    applyEach(p.config.commonFieldList, row => {
      required(row.key);
      required(row.label);
    });
    required(p.groupName, { message: 'msg.required' });
    required(p.config.byKey, { message: 'msg.required' });
    required(p.config.imageByKey, {
      message: 'msg.required',
      when: ({ valueOf }) => valueOf(p.config.autoImageDownload),
    });
  });

  get isCreateMode() {
    return this.status() === EditMode.CREATE;
  }

  get isEditMode() {
    return this.status() === EditMode.EDIT;
  }

  get groupNameControl() {
    return this.form.groupName;
  }

  get configForm() {
    return this.form.config;
  }

  get byKeyControl() {
    return this.configForm.byKey;
  }

  get fieldListControl() {
    return this.configForm.groupDatasetFieldList;
  }

  get spiderListControl() {
    return this.configForm.groupDatasetSpiderList;
  }

  get apiListControl() {
    return this.configForm.groupDatasetApiList;
  }

  get commonFieldListControl() {
    return this.configForm.commonFieldList;
  }

  constructor() {
    effect(() => {
      const name = this.groupDatasetName();
      const groupDataset = this.groupDataset.value();
      if (name === undefined || groupDataset === undefined) return;

      if (groupDataset === null) {
        this.router.navigate(['group-dataset-list']);
        return;
      }

      untracked(() => {
        this.patchForm(groupDataset);
        this.status.set(EditMode.EDIT);
      });
    });
  }

  private patchForm(groupDataset: GroupDataset) {
    const config = groupDataset.config;
    this.form().reset({
      groupName: groupDataset.groupName,
      config: {
        byKey: config.byKey ?? '',
        imageSaveFolder: config.imageSaveFolder ?? '',
        autoImageDownload: config.autoImageDownload ?? false,
        imageByKey: config.imageByKey ?? '',
        type: config.type ?? GroupDatasetConfigType.spider,
        groupDatasetFieldList: (config.groupDatasetFieldList ?? []).map(
          createGroupDatasetField
        ),
        groupDatasetSpiderList: (config.groupDatasetSpiderList ?? []).map(
          createGroupDatasetSpider
        ),
        groupDatasetApiList: (config.groupDatasetApiList ?? []).map(
          createGroupDatasetApi
        ),
        commonFieldList: (config.commonFieldList ?? []).map(createDatasetField),
      },
    });
  }

  onBack() {
    this.router.navigate(['group-dataset-list'], {
      state: RESTORE_SCROLL_STATE,
    });
  }

  onAddDataset() {
    this.router.navigate(['dataset-edit'], {
      queryParams: { fromGroup: this.groupNameControl().value() },
    });
  }

  /** 以 dialog 編輯；儲存後重新載入清單，選擇完整編輯時導向 dataset 編輯頁 */
  onEditDataset(dataset: Dataset) {
    this.matDialog
      .open<
        DatasetEditDialogComponent,
        DatasetEditDialogData,
        DatasetEditDialogResult
      >(DatasetEditDialogComponent, {
        width: '1100px',
        maxWidth: 'calc(100vw - 32px)',
        maxHeight: 'calc(100vh - 32px)',
        autoFocus: false,
        data: { dataset },
      })
      .afterClosed()
      .subscribe(result => {
        if (result === 'saved') {
          this.datasetsResource.reload();
        } else if (result === 'openFull') {
          this.openFullDatasetEdit(dataset);
        }
      });
  }

  openFullDatasetEdit(dataset: Dataset) {
    this.router.navigate(['dataset-edit', dataset.name], {
      queryParams: { fromGroup: this.groupNameControl().value() },
    });
  }

  onCopyDataset(dataset: Dataset) {
    this.matDialog
      .open(CopyDatasetComponent, {
        width: '560px',
        maxWidth: 'calc(100vw - 32px)',
        autoFocus: 'input:not([readonly])',
        data: { source: dataset },
      })
      .afterClosed()
      .pipe(filter(result => isNotBlank(result)))
      .subscribe(() => {
        this.snackbarService.openI18N('msg.copySuccess');
        this.datasetsResource.reload();
      });
  }

  onRefreshDataset(dataset: Dataset) {
    if (this.isRefreshing() || this.lockedDatasetNames().has(dataset.name))
      return;
    this.isRefreshing.set(true);
    this.datasetService
      .refreshData(dataset.name)
      .pipe(finalize(() => this.isRefreshing.set(false)))
      // 背景執行，結束後由通知告知結果
      .subscribe(() => this.snackbarService.openI18N('msg.jobSubmitted'));
  }

  /** 強制刷新可能耗時較久，送出前先確認；分頁類型可另選是否強制分頁爬蟲 */
  onForceRefreshDataset(dataset: Dataset) {
    this.matDialog
      .open<
        ForceRefreshDatasetDialogComponent,
        ForceRefreshDatasetDialogData,
        DatasetRefreshOption
      >(ForceRefreshDatasetDialogComponent, {
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
        data: { dataset },
      })
      .afterClosed()
      .pipe(
        filter(option => option !== undefined),
        switchMap(option =>
          this.datasetService.refreshData(
            dataset.name,
            option.force,
            option.forcePagination
          )
        )
      )
      .subscribe(() => this.snackbarService.openI18N('msg.jobSubmitted'));
  }

  /** 群組內所有類型的 Dataset 都重爬並重建清單；不會先更新分頁清單 */
  onForceRefreshGroupDatasets() {
    const groupName = this.groupDatasetName();
    if (!groupName) return;
    this.messageBoxService
      .openI18N('msg.sureForceRefreshGroupDatasets', {
        params: { name: groupName },
      })
      .pipe(
        filter(result => isNotBlank(result)),
        switchMap(() => this.datasetService.refreshDataByGroup(groupName, true))
      )
      .subscribe(() => this.snackbarService.openI18N('msg.jobSubmitted'));
  }

  onDeleteDataset(dataset: Dataset) {
    this.messageBoxService
      .openI18N('msg.sureDeleteDataset')
      .pipe(
        filter(result => isNotBlank(result)),
        switchMap(() => this.datasetService.deleteDataset(dataset.name))
      )
      .subscribe(() => {
        this.snackbarService.openI18N('msg.deleteSuccess');
        this.datasetsResource.reload();
      });
  }

  update(back: boolean, type: 'save' | 'commit') {
    if (this.form().invalid()) {
      this.form().markAsTouched();
      return;
    }
    const data = this.form().value() as GroupDataset;

    this.groupDatasetService
      .existGroupDataset(data.groupName)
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
          return this.groupDatasetService.updateGroupDataset(data);
        })
      )
      .subscribe(() => {
        if (back) {
          this.router.navigate(['group-dataset-list'], {
            state: RESTORE_SCROLL_STATE,
          });
        }
        this.snackbarService.openI18N(
          type === 'commit' ? 'msg.commitSuccess' : 'msg.saveSuccess'
        );
      });
  }
}
