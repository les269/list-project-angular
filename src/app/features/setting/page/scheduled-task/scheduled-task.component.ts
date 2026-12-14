import { DatePipe } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { filter, finalize, switchMap } from 'rxjs';
import { EditMode } from '../../../../core/model/global.model';
import { MessageBoxService } from '../../../../core/services/message-box.service';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import {
  ScheduledTaskEditComponent,
  ScheduledTaskEditData,
} from '../../components/scheduled-task-edit/scheduled-task-edit.component';
import { ScheduledTaskLogComponent } from '../../components/scheduled-task-log/scheduled-task-log.component';
import { LocalScheduledTask, LocalScheduleType } from '../../model';
import { LocalScheduledTaskService } from '../../services/local-scheduled-task.service';
import { DateTimePipe } from '../../../../shared/util/util.pipe';

@Component({
  selector: 'app-scheduled-task',
  imports: [
    DateTimePipe,
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatSortModule,
    MatTableModule,
    MatTooltipModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './scheduled-task.component.html',
  styleUrl: './scheduled-task.component.scss',
})
export class ScheduledTaskComponent implements OnInit, AfterViewInit {
  private readonly taskService = inject(LocalScheduledTaskService);
  private readonly matDialog = inject(MatDialog);
  private readonly messageBoxService = inject(MessageBoxService);
  private readonly snackbarService = inject(SnackbarService);
  private readonly translateService = inject(TranslateService);
  readonly route = inject(ActivatedRoute);

  readonly scheduleType = LocalScheduleType;
  readonly dataSource = new MatTableDataSource<LocalScheduledTask>([]);
  readonly displayedColumns = [
    'enabled',
    'taskType',
    'targetId',
    'schedule',
    'nextRunTime',
    'lastRunTime',
    'lastStatus',
    'description',
    'actions',
  ];

  readonly isLoading = signal(false);
  /** 目前正在手動執行的任務，避免重複送出 */
  readonly runningTaskId = signal<string | null>(null);
  readonly sort = viewChild(MatSort);

  ngOnInit(): void {
    this.loadTasks();
  }

  ngAfterViewInit(): void {
    const sort = this.sort();
    if (sort) {
      this.dataSource.sort = sort;
    }
  }

  loadTasks(): void {
    this.isLoading.set(true);
    this.taskService
      .getAll()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe(tasks => (this.dataSource.data = tasks));
  }

  onAdd(): void {
    this.openEditDialog({ mode: EditMode.CREATE });
  }

  onEdit(task: LocalScheduledTask): void {
    this.openEditDialog({ mode: EditMode.EDIT, task });
  }

  onRun(task: LocalScheduledTask): void {
    this.messageBoxService
      .openI18N('msg.sureRunScheduledTask', {
        params: { name: this.taskLabel(task) },
      })
      .pipe(
        filter(result => result === 'ok'),
        switchMap(() => {
          this.runningTaskId.set(task.taskId);
          return this.taskService
            .run(task.taskId)
            .pipe(finalize(() => this.runningTaskId.set(null)));
        })
      )
      .subscribe(() => {
        this.snackbarService.openI18N('msg.runScheduledTaskSuccess');
        this.loadTasks();
      });
  }

  onShowLogs(task: LocalScheduledTask): void {
    this.matDialog.open(ScheduledTaskLogComponent, {
      width: '900px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: 'calc(100dvh - 32px)',
      data: task,
    });
  }

  onDelete(task: LocalScheduledTask): void {
    this.messageBoxService
      .openI18N('msg.sureDeleteScheduledTask', {
        params: { name: this.taskLabel(task) },
      })
      .pipe(
        filter(result => result === 'ok'),
        switchMap(() => this.taskService.delete(task.taskId))
      )
      .subscribe(() => {
        this.snackbarService.openI18N('msg.deleteSuccess');
        this.loadTasks();
      });
  }

  private openEditDialog(data: ScheduledTaskEditData): void {
    this.matDialog
      .open(ScheduledTaskEditComponent, {
        width: '600px',
        maxWidth: 'calc(100vw - 32px)',
        maxHeight: 'calc(100dvh - 32px)',
        data,
      })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.loadTasks());
  }

  private taskLabel(task: LocalScheduledTask): string {
    const type = this.translateService.instant(
      `scheduledTask.taskTypes.${task.taskType}`
    );
    return task.targetId ? `${type}（${task.targetId}）` : type;
  }
}
