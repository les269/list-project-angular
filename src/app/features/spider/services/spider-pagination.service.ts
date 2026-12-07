import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map, Observable } from 'rxjs';
import { SpiderPagination, SpiderPaginationParamPreview } from '../model';
import { replaceDatesWithLocal } from '../../../shared/util/helper';

@Service()
export class SpiderPaginationService {
  readonly prefix = '/spider-pagination';
  readonly http = inject(HttpClient);

  getAll(): Observable<SpiderPagination[]> {
    return this.http.get<SpiderPagination[]>(`${this.prefix}/all`);
  }

  getById(spiderPaginationId: string): Observable<SpiderPagination> {
    return this.http
      .get<SpiderPagination>(
        `${this.prefix}?spiderPaginationId=${encodeURIComponent(spiderPaginationId)}`
      )
      .pipe(
        map(value => {
          value.paginationConfig.retainHistory ??= true;
          // 舊資料可能缺少項目設定，補空字串以免文字欄位以 null／數字解析
          value.paginationConfig.itemRuleKey ??= '';
          value.paginationConfig.itemIdPath ??= '';
          // JSON 回傳的日期字串須在進入 Date 表單前還原。
          value.paginationConfig.paramSettings.forEach(param => {
            param.startTime = new Date(param.startTime);
            param.endTimeConfig.endTime = new Date(param.endTimeConfig.endTime);
          });
          const control = value.paginationConfig.updateControl;
          // 舊資料沒有截止時間範本與格式，補空字串以免文字欄位顯示 null
          control.lastUpdateTemplate ??= '';
          control.lastUpdateFormat ??= '';
          value.paginationConfig.updateControl.lastUpdateDate = new Date(
            value.paginationConfig.updateControl.lastUpdateDate
          );
          return value;
        })
      );
  }

  update(req: SpiderPagination): Observable<void> {
    // 後端日期欄位為 LocalDateTime，需送本地時間字串
    return this.http.post<void>(
      `${this.prefix}/update`,
      replaceDatesWithLocal(req)
    );
  }

  previewParams(
    req: SpiderPagination
  ): Observable<SpiderPaginationParamPreview[]> {
    return this.http.post<SpiderPaginationParamPreview[]>(
      `${this.prefix}/preview-params`,
      replaceDatesWithLocal(req)
    );
  }

  delete(spiderPaginationId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.prefix}/delete?spiderPaginationId=${encodeURIComponent(spiderPaginationId)}`
    );
  }

  isInUse(spiderPaginationId: string): Observable<boolean> {
    return this.http.get<boolean>(
      `${this.prefix}/in-use?spiderPaginationId=${encodeURIComponent(spiderPaginationId)}`
    );
  }
}
