import { Timezones } from '../../../core/model/date.model';

/** 本機排程任務類型 */
export enum LocalScheduledTaskType {
  DISK_REFRESH = 'DISK_REFRESH',
  SQLITE_BACKUP = 'SQLITE_BACKUP',
}

/** 排程方式 */
export enum LocalScheduleType {
  NONE = 'NONE',
  ONCE = 'ONCE',
  INTERVAL = 'INTERVAL',
}

/** 間隔單位 */
export enum LocalScheduleIntervalUnit {
  YEAR = 'YEAR',
  MONTH = 'MONTH',
  WEEK = 'WEEK',
  DAY = 'DAY',
  HOUR = 'HOUR',
  MINUTE = 'MINUTE',
  SECOND = 'SECOND',
  MILLI_SECOND = 'MILLI_SECOND',
}

/** 任務執行狀態 */
export enum LocalScheduledTaskStatus {
  RUNNING = 'RUNNING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  SKIPPED = 'SKIPPED',
}

/** 任務觸發來源 */
export enum LocalScheduledTaskTriggerType {
  SCHEDULE = 'SCHEDULE',
  STARTUP = 'STARTUP',
  MANUAL = 'MANUAL',
}

/** 對應後端 LocalScheduledTaskTO；OpenAPI 未標示必填，故欄位皆為選填 */
export interface LocalScheduledTask {
  taskId: string;
  taskType: LocalScheduledTaskType;
  targetId: string;
  scheduleType: LocalScheduleType;
  intervalValue: number;
  intervalUnit: LocalScheduleIntervalUnit;
  startTime: string;
  forceRunOnStartup: boolean;
  timeZone: Timezones;
  params?: Record<string, unknown>;
  enabled?: boolean;
  description: string;
  lastRunTime: string;
  lastStatus: LocalScheduledTaskStatus;
  lastMessage: string;
  nextRunTime: string;
  createdTime: string;
  updatedTime: string;
}

/** 對應後端 LocalScheduledTaskLogTO */
export interface LocalScheduledTaskLog {
  logId: number;
  taskId: string;
  triggerType: LocalScheduledTaskTriggerType;
  startTime: string;
  endTime: string;
  status: LocalScheduledTaskStatus;
  message: string;
}

/** 對應後端 LocalSchedulePreviewReqTO */
export interface LocalSchedulePreviewRequest {
  scheduleType: LocalScheduleType;
  intervalValue: number;
  intervalUnit: LocalScheduleIntervalUnit;
  startTime: string;
  forceRunOnStartup: boolean;
  timeZone: Timezones;
  count: number;
}

/** 對應後端 LocalSchedulePreviewTO；timeZone 為後端換算後的 ZoneId 字串（如 GMT+08:00），非 Timezones enum */
export interface LocalSchedulePreview {
  description: string;
  timeZone: string;
  nextRunTimes: string[];
}

/**
 * SQLITE_BACKUP 任務 params.configId 的特殊值；
 * 其餘值為 database_config 的 configId。
 */
export const SqliteBackupConfigId = {
  LOCAL: 'LOCAL',
  CURRENT: 'CURRENT',
} as const;
