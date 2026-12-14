import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { TranslatePipe } from '@ngx-translate/core';
import { LocalScheduledTask } from '../../model';
import { LocalScheduledTaskService } from '../../services/local-scheduled-task.service';
import { DateTimePipe } from '../../../../shared/util/util.pipe';

/** 執行紀錄一次載入的筆數上限 */
const LOG_LIMIT = 50;

@Component({
  selector: 'app-scheduled-task-log',
  imports: [DateTimePipe, MatDialogModule, MatTableModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './scheduled-task-log.component.html',
  styleUrl: './scheduled-task-log.component.scss',
})
export class ScheduledTaskLogComponent {
  private readonly taskService = inject(LocalScheduledTaskService);
  readonly task = inject<LocalScheduledTask>(MAT_DIALOG_DATA);

  readonly limit = LOG_LIMIT;
  readonly displayedColumns = [
    'startTime',
    'endTime',
    'triggerType',
    'status',
    'message',
  ];

  readonly logs = rxResource({
    params: () => this.task.taskId,
    stream: ({ params }) => this.taskService.getLogs(params, LOG_LIMIT),
    defaultValue: [],
  });
}
