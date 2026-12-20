import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ThemeItemType, ThemeItemMap, ThemeItemMapWithItem } from '../models';

@Service()
export class ThemeItemMapService {
  private readonly http = inject(HttpClient);
  private readonly prefix = '/theme/item/map';

  updateItemMap(req: ThemeItemMap): Observable<void> {
    return this.http.post<void>(`${this.prefix}/update`, req);
  }

  deleteItemMap(
    type: ThemeItemType,
    itemId: string,
    headerId: string
  ): Observable<void> {
    return this.http.delete<void>(`${this.prefix}/delete`, {
      params: { type, itemId, headerId },
    });
  }

  itemMapInUse(type: ThemeItemType, itemId: string): Observable<boolean> {
    return this.http.get<boolean>(`${this.prefix}/in-use`, {
      params: { type, itemId },
    });
  }

  /** 取得指定類型的所有綁定，並帶出項目的 json 內容 */
  getThemeItemMapWithItem<K extends ThemeItemType>(
    type: K
  ): Observable<ThemeItemMapWithItem<K>[]> {
    return this.http.get<ThemeItemMapWithItem<K>[]>(
      `${this.prefix}/with-item`,
      { params: { type } }
    );
  }
}
