import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  disabled,
  form,
  FormField,
  readonly,
  required,
  validate,
} from '@angular/forms/signals';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { SignalFieldComponent } from '../../../../core/components/signal-field/signal-field.component';
import { currentTimezone, Timezones } from '../../../../core/model/date.model';
import { EditMode } from '../../../../core/model/global.model';
import {
  SignalFieldOption,
  SignalFieldType,
} from '../../../../core/model/signal-field.model';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { SystemTimeZoneService } from '../../../../core/services/system-time-zone.service';
import { patchField } from '../../../../shared/util/signal-form';
import {
  DatabaseConfig,
  DatabaseType,
  LocalSchedulePreview,
  LocalSchedulePreviewRequest,
  LocalScheduledTask,
  LocalScheduledTaskType,
  LocalScheduleIntervalUnit,
  LocalScheduleType,
  SqliteBackupConfigId,
} from '../../model';
import { DatabaseConfigService } from '../../services/database-config.service';
import { LocalScheduledTaskService } from '../../services/local-scheduled-task.service';
import { createOperationRunner } from '../../../../shared/util/operation';
import { DateTimePipe } from '../../../../shared/util/util.pipe';

export interface ScheduledTaskEditData {
  mode: EditMode;
  task?: LocalScheduledTask;
}

/** 預覽時取得的下次執行時間筆數 */
const PREVIEW_COUNT = 5;

/** 後端使用不含時區的 LocalDateTime（yyyy-MM-ddTHH:mm:ss），時區另由 timeZone 欄位指定 */
export function toDateTimeInput(value: string | undefined | null): string {
  return value ? value.slice(0, 16) : '';
}

export function toBackendDateTime(value: string): string | undefined {
  if (!value) return undefined;
  return value.length === 16 ? `${value}:00` : value;
}

/** 取得 SQLITE_BACKUP 任務 params 中的 configId */
export function backupConfigIdOf(task?: LocalScheduledTask): string {
  const configId = task?.params?.['configId'];
  return typeof configId === 'string' ? configId : '';
}

/** LOCAL、CURRENT 為固定的備份來源，isFixed 一律為 true */
export function isFixedBackupConfigId(configId: string): boolean {
  return (
    configId === SqliteBackupConfigId.LOCAL ||
    configId === SqliteBackupConfigId.CURRENT
  );
}

/**
 * SQLite 備份來源選項：LOCAL、CURRENT 與 SQLite 類型的資料庫設定。
 * 既有任務的 configId 若已不在清單中（例如設定已刪除），保留為額外選項以免儲存時被改掉。
 */
export function buildBackupConfigOptions(
  configs: readonly DatabaseConfig[],
  existing?: string
): SignalFieldOption[] {
  const options: SignalFieldOption[] = [
    {
      value: SqliteBackupConfigId.LOCAL,
      label: 'scheduledTask.backupConfigLocal',
    },
    {
      value: SqliteBackupConfigId.CURRENT,
      label: 'scheduledTask.backupConfigCurrent',
    },
    ...configs
      .filter(config => config.databaseType === DatabaseType.SQLITE)
      .map(config => ({
        value: config.configId,
        label: `${config.configName}（${config.configId}）`,
      })),
  ];
  if (existing && !options.some(option => option.value === existing)) {
    options.push({ value: existing, label: existing });
  }
  return options;
}

@Component({
  selector: 'app-scheduled-task-edit',
  imports: [
    DateTimePipe,
    FormField,
    SignalFieldComponent,
    TranslatePipe,
    MatDialogModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './scheduled-task-edit.component.html',
  styleUrl: './scheduled-task-edit.component.scss',
})
export class ScheduledTaskEditComponent implements OnInit {
  private readonly taskService = inject(LocalScheduledTaskService);
  private readonly snackbarService = inject(SnackbarService);
  private readonly databaseConfigService = inject(DatabaseConfigService);
  readonly systemTimeZone = inject(SystemTimeZoneService);
  readonly dialogRef = inject(MatDialogRef<ScheduledTaskEditComponent>);
  readonly data = inject<ScheduledTaskEditData>(MAT_DIALOG_DATA);

  readonly fieldType = SignalFieldType;
  readonly scheduleType = LocalScheduleType;
  readonly isEdit = this.data.mode === EditMode.EDIT;
  readonly taskTypeOptions = Object.values(LocalScheduledTaskType).map(
    value => ({ value, label: `scheduledTask.taskTypes.${value}` })
  );
  readonly scheduleTypeOptions = Object.values(LocalScheduleType).map(
    value => ({ value, label: `scheduledTask.scheduleTypes.${value}` })
  );
  readonly intervalUnitOptions = Object.values(LocalScheduleIntervalUnit).map(
    value => ({ value, label: `scheduledTask.intervalUnits.${value}` })
  );
  /** 後端 timeZone 為 Timezones enum，直接送出 enum 名稱，標籤沿用 timezones 的 i18n；留空時後端使用系統時區 */
  readonly timeZoneOptions = Object.values(Timezones).map(value => ({
    value,
    label: `timezones.${value}`,
  }));

  readonly isProcessing = signal(false);
  private readonly runOperation = createOperationRunner(this.isProcessing);
  readonly preview = signal<LocalSchedulePreview | null>(null);
  readonly previewSection =
    viewChild<ElementRef<HTMLElement>>('previewSection');
  readonly formModel = signal({
    taskType: LocalScheduledTaskType.DISK_REFRESH as string,
    targetId: '',
    scheduleType: LocalScheduleType.INTERVAL as string,
    intervalValue: 1,
    intervalUnit: LocalScheduleIntervalUnit.DAY as string,
    startTime: '',
    forceRunOnStartup: false,
    timeZone: currentTimezone() as string,
    enabled: true,
    description: '',
    // SQLITE_BACKUP 的 params.configId
    backupConfigId: '',
    // SQLITE_BACKUP 的 params.isFixed，選擇 LOCAL、CURRENT 時固定為 true
    backupIsFixed: false,
  });
  readonly isSqliteBackup = computed(
    () => this.form.taskType().value() === LocalScheduledTaskType.SQLITE_BACKUP
  );
  /** 選擇資料庫設定（非 LOCAL、CURRENT）時才顯示 isFixed 讓使用者選擇 */
  readonly showBackupIsFixed = computed(() => {
    const configId = this.form.backupConfigId().value();
    return (
      this.isSqliteBackup() && !!configId && !isFixedBackupConfigId(configId)
    );
  });
  private readonly databaseConfigs = rxResource({
    stream: () => this.databaseConfigService.getAll(),
    defaultValue: [],
  });
  readonly backupConfigOptions = computed(() =>
    buildBackupConfigOptions(
      this.databaseConfigs.value(),
      backupConfigIdOf(this.data.task)
    )
  );
  readonly form = form(this.formModel, p => {
    readonly(p, { when: () => this.isProcessing() });
    // 任務類型與目標建立後不可修改，只在新增時輸入
    disabled(p.taskType, { when: () => this.isEdit });
    disabled(p.targetId, { when: () => this.isEdit });
    required(p.taskType, { message: 'scheduledTask.taskTypeRequired' });
    required(p.scheduleType, { message: 'scheduledTask.scheduleTypeRequired' });
    required(p.backupConfigId, {
      message: 'scheduledTask.backupConfigIdRequired',
      when: ({ valueOf }) =>
        valueOf(p.taskType) === LocalScheduledTaskType.SQLITE_BACKUP,
    });
    // ONCE 為「延遲 N 單位後執行一次」，與 INTERVAL 都需要間隔數值與單位
    required(p.intervalUnit, {
      message: 'scheduledTask.intervalUnitRequired',
      when: ({ valueOf }) => valueOf(p.scheduleType) !== LocalScheduleType.NONE,
    });
    validate(p.intervalValue, ({ value, valueOf }) => {
      const type = valueOf(p.scheduleType);
      if (type === LocalScheduleType.NONE) return undefined;
      // 下限依後端驗證：ONCE 至少 0、INTERVAL 至少 1
      const isOnce = type === LocalScheduleType.ONCE;
      return !Number.isInteger(value()) || value() < (isOnce ? 0 : 1)
        ? {
            kind: 'intervalValueMin',
            message: isOnce
              ? 'scheduledTask.delayValueMin'
              : 'scheduledTask.intervalValueMin',
          }
        : undefined;
    });
  });

  constructor() {
    // 預覽區位於對話框內容底部，出現時捲動到可見範圍
    effect(() => {
      this.previewSection()?.nativeElement.scrollIntoView({
        block: 'nearest',
      });
    });
  }

  ngOnInit(): void {
    const task = this.data.task;
    if (task) {
      patchField(this.form, {
        ...task,
        startTime: toDateTimeInput(task.startTime),
        // 未設定時區的任務以空值顯示「系統時區」，patchField 會略過 null，需明確轉成空字串
        timeZone: task.timeZone ?? '',
        backupConfigId: backupConfigIdOf(task),
        backupIsFixed: task.params?.['isFixed'] === true,
      });
    }
  }

  isScheduleType(type: LocalScheduleType): boolean {
    return this.form.scheduleType().value() === type;
  }

  onPreview(): void {
    if (!this.validateForm()) return;
    this.preview.set(null);
    const req: LocalSchedulePreviewRequest = {
      ...this.buildSchedule(),
      count: PREVIEW_COUNT,
    } as LocalSchedulePreviewRequest;
    this.runOperation(
      () => this.taskService.previewSchedule(req),
      result => this.preview.set(result)
    );
  }

  onSubmit(): void {
    if (!this.validateForm()) return;
    const value = this.form().value();
    const original = this.data.task;
    const taskType = (original?.taskType ??
      value.taskType) as LocalScheduledTaskType;
    const task: Partial<LocalScheduledTask> = {
      // 保留畫面未編輯的欄位
      ...original,
      ...this.buildSchedule(),
      taskType,
      targetId: original ? original.targetId : value.targetId || undefined,
      // params 其他鍵保留，只覆寫畫面編輯的 configId 與 isFixed
      params:
        taskType === LocalScheduledTaskType.SQLITE_BACKUP
          ? {
              ...original?.params,
              configId: value.backupConfigId,
              isFixed:
                isFixedBackupConfigId(value.backupConfigId) ||
                value.backupIsFixed,
            }
          : original?.params,
      enabled: value.enabled,
      description: value.description,
    };
    this.runOperation(
      () => this.taskService.update(task),
      () => {
        this.snackbarService.openI18N('msg.saveSuccess');
        this.dialogRef.close(true);
      }
    );
  }

  /** 依排程方式整理排程欄位，未使用的欄位不送出 */
  private buildSchedule(): Partial<LocalScheduledTask> {
    const value = this.form().value();
    const hasInterval = value.scheduleType !== LocalScheduleType.NONE;
    return {
      scheduleType: value.scheduleType as LocalScheduleType,
      intervalValue: hasInterval ? value.intervalValue : undefined,
      intervalUnit: hasInterval
        ? (value.intervalUnit as LocalScheduleIntervalUnit)
        : undefined,
      // 只有 INTERVAL 使用開始時間；ONCE 由後端以目前時間加上延遲計算
      startTime:
        value.scheduleType === LocalScheduleType.INTERVAL
          ? toBackendDateTime(value.startTime)
          : undefined,
      forceRunOnStartup: value.forceRunOnStartup,
      // 空值代表使用系統時區，不送出 timeZone
      timeZone: (value.timeZone || undefined) as Timezones | undefined,
    };
  }

  private validateForm(): boolean {
    if (this.isProcessing()) return false;
    if (this.form().invalid()) {
      this.form().markAsTouched();
      this.form().errorSummary()[0]?.fieldTree().focusBoundControl();
      return false;
    }
    return true;
  }
}
