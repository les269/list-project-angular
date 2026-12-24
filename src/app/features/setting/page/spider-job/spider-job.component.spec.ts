import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import zhTw from '../../../../../assets/i18n/zh-tw.json';
import { of, Subject } from 'rxjs';
import { SpiderJobStore } from '../../../../core/stores/spider-job.store';
import {
  SpiderJob,
  SpiderJobStatus,
  SpiderJobType,
} from '../../../spider/model/spider-job.model';
import { SpiderJobService } from '../../../spider/services/spider-job.service';
import { SpiderJobComponent } from './spider-job.component';

function createJob(
  jobId: string,
  status: SpiderJobStatus,
  message: string | null = null
): SpiderJob {
  return {
    jobId,
    jobType: SpiderJobType.PAGINATION,
    description: `分頁爬蟲 ${jobId}`,
    lockKeys: [`PAGINATION:${jobId}`],
    databaseKey: 'main',
    params: {},
    status,
    message,
    createTime: '2026-12-08T10:00:00',
    startTime: null,
    endTime: null,
    progress: null,
  };
}

async function setup() {
  const latest = new Subject<SpiderJob[]>();
  const service = {
    getLatest: vi.fn(() => latest),
    getActive: vi.fn(() => of([])),
  };
  await TestBed.configureTestingModule({
    imports: [SpiderJobComponent],
    providers: [
      provideTranslateService(),
      { provide: SpiderJobService, useValue: service },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { data: { subtitle: 'title.spiderJob' } } },
      },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(SpiderJobComponent);
  // 最近任務查詢尚未回應時 whenStable 會等待，先以 tick 完成初次渲染
  TestBed.tick();
  return {
    fixture,
    component: fixture.componentInstance,
    service,
    latest,
    jobStore: TestBed.inject(SpiderJobStore),
    rows: () =>
      [...fixture.nativeElement.querySelectorAll('tbody tr[mat-row]')].map(
        (row: HTMLElement) => row.textContent ?? ''
      ),
  };
}

it('載入最近任務，顯示狀態、類型與結果', async () => {
  const { fixture, service, latest, rows } = await setup();
  expect(service.getLatest).toHaveBeenCalledExactlyOnceWith(200);
  latest.next([
    createJob('anime', SpiderJobStatus.RUNNING),
    createJob('book', SpiderJobStatus.FAILED, '驗證失敗'),
  ]);
  await fixture.whenStable();
  expect(rows()).toHaveLength(2);
  expect(rows()[0]).toContain('spiderJob.statuses.RUNNING');
  expect(rows()[0]).toContain('spiderJob.jobTypes.PAGINATION');
  expect(rows()[0]).toContain('分頁爬蟲 anime');
  expect(rows()[1]).toContain('驗證失敗');
  const failed = fixture.nativeElement.querySelector(
    '.status-label[data-status="FAILED"]'
  );
  expect(failed).toBeTruthy();
});

it('進行中清單變動時重新查詢，查詢期間保留原本的列', async () => {
  const { fixture, component, service, latest, jobStore, rows } = await setup();
  latest.next([createJob('anime', SpiderJobStatus.QUEUED)]);
  await fixture.whenStable();
  jobStore.setActiveJobs([createJob('anime', SpiderJobStatus.RUNNING)]);
  TestBed.tick();
  expect(service.getLatest).toHaveBeenCalledTimes(2);
  expect(component.activeCount()).toBe(1);
  expect(rows()).toHaveLength(1);
  latest.next([createJob('anime', SpiderJobStatus.SUCCESS, '共 12 筆資料')]);
  await fixture.whenStable();
  expect(rows()[0]).toContain('spiderJob.statuses.SUCCESS');
  expect(rows()[0]).toContain('共 12 筆資料');
});

it('執行中任務顯示即時進度，進度更新不重新查詢', async () => {
  const { fixture, service, latest, jobStore, rows } = await setup();
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('zh-tw', zhTw);
  translate.use('zh-tw');
  const running = createJob('anime', SpiderJobStatus.RUNNING);
  // 查詢當下的進度快照，尚未收到 SSE 時使用
  latest.next([
    {
      ...running,
      progress: { jobId: 'anime', current: 32, total: 168, primeKey: 'a-32' },
    },
  ]);
  await fixture.whenStable();
  expect(rows()[0]).toContain('第 32 / 168 筆：a-32');

  jobStore.setActiveJobs([running]);
  TestBed.tick();
  expect(service.getLatest).toHaveBeenCalledTimes(2);
  latest.next([running]);
  await fixture.whenStable();
  // 重新查詢的結果與 store 都沒有進度時，顯示原本的結果欄
  expect(rows()[0]).not.toContain('筆：');

  jobStore.setProgress({
    jobId: 'anime',
    current: 33,
    total: 168,
    primeKey: 'a-33',
  });
  jobStore.setProgress({
    jobId: 'anime',
    current: 34,
    total: 168,
    primeKey: 'a-34',
  });
  await fixture.whenStable();
  expect(service.getLatest).toHaveBeenCalledTimes(2);
  expect(
    fixture.nativeElement.querySelector('.progress-text').textContent
  ).toContain('第 34 / 168 筆：a-34');
});

it('已結束的任務顯示結果，不顯示進度', async () => {
  const { fixture, latest, rows } = await setup();
  latest.next([
    {
      ...createJob('anime', SpiderJobStatus.SUCCESS, '共 168 筆資料'),
      progress: { jobId: 'anime', current: 168, total: 168, primeKey: 'last' },
    },
  ]);
  await fixture.whenStable();
  expect(rows()[0]).toContain('共 168 筆資料');
  expect(rows()[0]).not.toContain('spiderJob.progress');
  expect(fixture.nativeElement.querySelector('.progress-text')).toBeNull();
});

it('沒有任務時顯示空狀態', async () => {
  const { fixture, latest } = await setup();
  latest.next([]);
  await fixture.whenStable();
  expect(
    fixture.nativeElement.querySelector('.empty-cell').textContent
  ).toContain('spiderJob.empty');
});
