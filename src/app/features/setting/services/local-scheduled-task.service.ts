import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import {
  LocalSchedulePreview,
  LocalSchedulePreviewRequest,
  LocalScheduledTask,
  LocalScheduledTaskLog,
  LocalScheduledTaskType,
} from '../model';

@Service()
export class LocalScheduledTaskService {
  private readonly prefix = '/local-scheduled-task';
  private readonly http = inject(HttpClient);

  getAll(): Observable<LocalScheduledTask[]> {
    return this.http.get<LocalScheduledTask[]>(`${this.prefix}/all`);
  }

  getById(taskId: string): Observable<LocalScheduledTask> {
    return this.http.get<LocalScheduledTask>(this.prefix, {
      params: { taskId },
    });
  }

  getByTarget(
    taskType: LocalScheduledTaskType,
    targetId?: string
  ): Observable<LocalScheduledTask[]> {
    let params = new HttpParams().set('taskType', taskType);
    if (targetId) {
      params = params.set('targetId', targetId);
    }
    return this.http.get<LocalScheduledTask[]>(`${this.prefix}/by-target`, {
      params,
    });
  }

  getLogs(taskId: string, limit?: number): Observable<LocalScheduledTaskLog[]> {
    let params = new HttpParams().set('taskId', taskId);
    if (limit != null) {
      params = params.set('limit', limit);
    }
    return this.http.get<LocalScheduledTaskLog[]>(`${this.prefix}/logs`, {
      params,
    });
  }

  update(task: Partial<LocalScheduledTask>): Observable<LocalScheduledTask> {
    return this.http.post<LocalScheduledTask>(`${this.prefix}/update`, task);
  }

  previewSchedule(
    req: LocalSchedulePreviewRequest
  ): Observable<LocalSchedulePreview> {
    return this.http.post<LocalSchedulePreview>(
      `${this.prefix}/schedule/preview`,
      req
    );
  }

  run(taskId: string): Observable<void> {
    return this.http.post<void>(`${this.prefix}/run`, null, {
      params: { taskId },
    });
  }

  delete(taskId: string): Observable<void> {
    return this.http.delete<void>(`${this.prefix}/delete`, {
      params: { taskId },
    });
  }
}
