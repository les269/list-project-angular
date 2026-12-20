import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { SpiderJobStore } from '../../../../core/stores/spider-job.store';
import {
  SpiderJob,
  SpiderJobStatus,
  SpiderJobType,
} from '../../../spider/model/spider-job.model';
import { SpiderJobService } from '../../../spider/services/spider-job.service';
import { DateTimePipe } from '../../../../shared/util/util.pipe';

/** 一次查詢的筆數上限，後端最多 200 筆 */
const LATEST_LIMIT = 200;
/** 中途失敗時已爬取的部分仍會保存的任務類型；GROUP_DATASET 強制刷新失敗時資料不變更，不在此列 */
const PARTIAL_SAVED_JOB_TYPES: ReadonlySet<SpiderJobType> = new Set([
  SpiderJobType.DATASET,
  SpiderJobType.DATASET_GROUP,
]);

@Component({
  selector: 'app-spider-job',
  imports: [DateTimePipe, MatTableModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './spider-job.component.html',
  styleUrl: './spider-job.component.scss',
})
export class SpiderJobComponent {
  readonly route = inject(ActivatedRoute);
  readonly spiderJobStore = inject(SpiderJobStore);
  readonly spiderJobService = inject(SpiderJobService);

  readonly limit = LATEST_LIMIT;
  readonly dataSource = new MatTableDataSource<SpiderJob>([]);
  readonly displayedColumns = [
    'status',
    'jobType',
    'description',
    'message',
    'createTime',
    'startTime',
    'endTime',
  ];

  // 進行中清單由 SSE 在任務送出、開始、結束時推送；以其為 params，變動時重新查詢最近任務
  readonly jobs = rxResource({
    params: () => this.spiderJobStore.activeJobs(),
    stream: () => this.spiderJobService.getLatest(LATEST_LIMIT),
  });
  // 重新查詢期間保留上一次的結果，避免表格閃爍
  readonly rows = linkedSignal<SpiderJob[] | undefined, SpiderJob[]>({
    source: () => (this.jobs.hasValue() ? this.jobs.value() : undefined),
    computation: (value, previous) => value ?? previous?.value ?? [],
  });
  readonly activeCount = computed(
    () => this.spiderJobStore.activeJobs().length
  );

  constructor() {
    effect(() => {
      this.dataSource.data = this.rows();
    });
  }

  isPartialSavedFailure(job: SpiderJob): boolean {
    return (
      job.status === SpiderJobStatus.FAILED &&
      PARTIAL_SAVED_JOB_TYPES.has(job.jobType)
    );
  }
}
