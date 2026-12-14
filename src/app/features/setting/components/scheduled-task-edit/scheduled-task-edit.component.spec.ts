import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { Timezones } from '../../../../core/model/date.model';
import { EditMode } from '../../../../core/model/global.model';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { SystemTimeZoneService } from '../../../../core/services/system-time-zone.service';
import {
  DatabaseConfig,
  DatabaseType,
  LocalScheduledTask,
  LocalScheduledTaskType,
  LocalScheduleIntervalUnit,
  LocalScheduleType,
} from '../../model';
import { DatabaseConfigService } from '../../services/database-config.service';
import { LocalScheduledTaskService } from '../../services/local-scheduled-task.service';
import {
  ScheduledTaskEditComponent,
  ScheduledTaskEditData,
  buildBackupConfigOptions,
  toBackendDateTime,
  toDateTimeInput,
} from './scheduled-task-edit.component';

const databaseConfigs = [
  {
    configId: 'origin',
    configName: 'origin',
    databaseType: DatabaseType.SQLITE,
  },
  { configId: 'test', configName: 'test', databaseType: DatabaseType.SQLITE },
  { configId: 'pg', configName: 'pg', databaseType: DatabaseType.POSTGRESQL },
] as DatabaseConfig[];

async function setup(data: ScheduledTaskEditData) {
  const service = {
    update: vi.fn((_task: Partial<LocalScheduledTask>) =>
      of({} as LocalScheduledTask)
    ),
    previewSchedule: vi.fn(() =>
      of({ description: '', timeZone: 'GMT+08:00', nextRunTimes: [] })
    ),
  };
  const dialogRef = { close: vi.fn() };
  await TestBed.configureTestingModule({
    imports: [ScheduledTaskEditComponent],
    providers: [
      provideTranslateService(),
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: MatDialogRef, useValue: dialogRef },
      { provide: LocalScheduledTaskService, useValue: service },
      { provide: SnackbarService, useValue: { openI18N: vi.fn() } },
      {
        provide: SystemTimeZoneService,
        useValue: {
          timeZone: signal(Timezones.ASIA_TAIPEI),
          intlTimeZone: signal('Asia/Taipei'),
        },
      },
      {
        provide: DatabaseConfigService,
        useValue: { getAll: () => of(databaseConfigs) },
      },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(ScheduledTaskEditComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  return { component: fixture.componentInstance, service, dialogRef };
}

const existingTask = {
  taskId: 'task-1',
  taskType: LocalScheduledTaskType.SQLITE_BACKUP,
  targetId: 'main-db',
  scheduleType: LocalScheduleType.INTERVAL,
  intervalValue: 2,
  intervalUnit: LocalScheduleIntervalUnit.HOUR,
  startTime: '2026-12-02T10:00:00',
  forceRunOnStartup: true,
  timeZone: Timezones.GMT_P08,
  params: { keep: 3, configId: 'origin' },
  enabled: false,
  description: 'backup',
} as unknown as LocalScheduledTask;

describe('排程任務編輯', () => {
  it('日期時間在 datetime-local 與後端 LocalDateTime 格式間轉換', () => {
    expect(toDateTimeInput('2026-12-02T10:00:00')).toBe('2026-12-02T10:00');
    expect(toDateTimeInput(undefined)).toBe('');
    expect(toBackendDateTime('2026-12-02T10:00')).toBe('2026-12-02T10:00:00');
    expect(toBackendDateTime('')).toBeUndefined();
  });

  it('時區選項與送出值皆為 Timezones enum 名稱', async () => {
    const { component, service } = await setup({ mode: EditMode.CREATE });
    expect(component.timeZoneOptions).toHaveLength(
      Object.values(Timezones).length
    );
    expect(component.timeZoneOptions).toContainEqual({
      value: Timezones.GMT_P08,
      label: 'timezones.GMT_P08',
    });
    component.form.timeZone().value.set(Timezones.GMT_M05);
    component.onPreview();
    expect(service.previewSchedule).toHaveBeenCalledWith(
      expect.objectContaining({ timeZone: Timezones.GMT_M05 })
    );
  });

  it('未設定時區的任務以空值（系統時區）顯示，送出時不帶 timeZone', async () => {
    const { component, service } = await setup({
      mode: EditMode.EDIT,
      task: {
        ...existingTask,
        timeZone: null,
      } as unknown as LocalScheduledTask,
    });
    expect(component.form.timeZone().value()).toBe('');
    expect(component.form().valid()).toBe(true);
    component.onSubmit();
    expect(service.update.mock.calls[0][0].timeZone).toBeUndefined();
  });

  it('新增單次排程時不帶 taskId，送出延遲數值與單位但不送開始時間', async () => {
    const { component, service, dialogRef } = await setup({
      mode: EditMode.CREATE,
    });
    component.form().value.update(v => ({
      ...v,
      targetId: 'C',
      scheduleType: LocalScheduleType.ONCE,
      intervalValue: 0,
      intervalUnit: LocalScheduleIntervalUnit.HOUR,
      startTime: '2026-12-03T08:30',
    }));
    component.onSubmit();
    const payload = service.update.mock.calls[0][0];
    expect(payload.taskId).toBeUndefined();
    expect(payload.startTime).toBeUndefined();
    expect(payload).toMatchObject({
      taskType: LocalScheduledTaskType.DISK_REFRESH,
      targetId: 'C',
      scheduleType: LocalScheduleType.ONCE,
      intervalValue: 0,
      intervalUnit: LocalScheduleIntervalUnit.HOUR,
    });
    expect(dialogRef.close).toHaveBeenCalledWith(true);
  });

  it('預覽單次排程時帶上延遲數值與單位', async () => {
    const { component, service } = await setup({ mode: EditMode.CREATE });
    component.form.scheduleType().value.set(LocalScheduleType.ONCE);
    component.form.intervalValue().value.set(2);
    component.onPreview();
    expect(service.previewSchedule).toHaveBeenCalledWith(
      expect.objectContaining({
        scheduleType: LocalScheduleType.ONCE,
        intervalValue: 2,
        intervalUnit: LocalScheduleIntervalUnit.DAY,
        count: 5,
      })
    );
    expect(component.preview()).not.toBeNull();
  });

  it('間隔排程的間隔需至少 1，不排程時不送出間隔與開始時間', async () => {
    const { component, service } = await setup({ mode: EditMode.CREATE });
    component.form.intervalValue().value.set(0);
    component.onSubmit();
    expect(service.update).not.toHaveBeenCalled();

    component.form.scheduleType().value.set(LocalScheduleType.NONE);
    component.form.startTime().value.set('2026-12-03T08:30');
    component.onSubmit();
    const payload = service.update.mock.calls[0][0];
    expect(payload.intervalValue).toBeUndefined();
    expect(payload.intervalUnit).toBeUndefined();
    expect(payload.startTime).toBeUndefined();
  });

  it('編輯時保留 taskId、目標與 params，任務類型與目標不可修改', async () => {
    const { component, service } = await setup({
      mode: EditMode.EDIT,
      task: existingTask,
    });
    expect(component.form.startTime().value()).toBe('2026-12-02T10:00');
    expect(component.form.taskType().disabled()).toBe(true);
    expect(component.form.targetId().disabled()).toBe(true);
    expect(component.form.backupConfigId().value()).toBe('origin');
    component.form.intervalValue().value.set(6);
    component.form.backupConfigId().value.set('test');
    component.onSubmit();
    expect(service.update).toHaveBeenCalledWith(
      expect.objectContaining({
        taskId: 'task-1',
        taskType: LocalScheduledTaskType.SQLITE_BACKUP,
        targetId: 'main-db',
        intervalValue: 6,
        intervalUnit: LocalScheduleIntervalUnit.HOUR,
        params: { keep: 3, configId: 'test', isFixed: false },
        enabled: false,
      })
    );
  });

  it('備份來源選項為 LOCAL、CURRENT 與 SQLite 設定，已不存在的 configId 保留為額外選項', () => {
    expect(
      buildBackupConfigOptions(databaseConfigs).map(option => option.value)
    ).toEqual(['LOCAL', 'CURRENT', 'origin', 'test']);
    expect(buildBackupConfigOptions(databaseConfigs, 'removed').at(-1)).toEqual(
      { value: 'removed', label: 'removed' }
    );
    expect(buildBackupConfigOptions(databaseConfigs, 'CURRENT')).toHaveLength(
      4
    );
  });

  it('SQLite 備份需選擇備份資料庫，並寫入 params.configId', async () => {
    const { component, service } = await setup({ mode: EditMode.CREATE });
    component.form.taskType().value.set(LocalScheduledTaskType.SQLITE_BACKUP);
    expect(component.isSqliteBackup()).toBe(true);
    component.onSubmit();
    expect(service.update).not.toHaveBeenCalled();

    component.form.backupConfigId().value.set('CURRENT');
    component.onSubmit();
    expect(service.update.mock.calls[0][0].params).toEqual({
      configId: 'CURRENT',
      isFixed: true,
    });
  });

  it('LOCAL、CURRENT 不顯示 isFixed 並送出 true，資料庫設定才可選擇 isFixed', async () => {
    const { component, service } = await setup({ mode: EditMode.CREATE });
    component.form.taskType().value.set(LocalScheduledTaskType.SQLITE_BACKUP);
    component.form.backupConfigId().value.set('LOCAL');
    expect(component.showBackupIsFixed()).toBe(false);

    component.form.backupConfigId().value.set('origin');
    expect(component.showBackupIsFixed()).toBe(true);
    component.onSubmit();
    expect(service.update.mock.calls[0][0].params).toEqual({
      configId: 'origin',
      isFixed: false,
    });

    component.form.backupIsFixed().value.set(true);
    component.onSubmit();
    expect(service.update.mock.calls[1][0].params).toEqual({
      configId: 'origin',
      isFixed: true,
    });
  });

  it('硬碟刷新任務不需要備份資料庫，也不寫入 configId', async () => {
    const { component, service } = await setup({ mode: EditMode.CREATE });
    expect(component.isSqliteBackup()).toBe(false);
    component.onSubmit();
    expect(service.update.mock.calls[0][0].params).toBeUndefined();
  });
});
