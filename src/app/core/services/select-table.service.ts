import { inject, Service } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ApiRequestConfig } from '../../features/api-request-config/model';
import { SelectTableDialog } from '../components/select-table/select-table.dialog';
import {
  CookieListTO,
  HeadersTO,
  SpiderConfig,
  SpiderItem,
  SpiderPagination,
} from '../../features/spider/model';
import {
  Dataset,
  GroupDataset,
  GroupDatasetData,
} from '../../features/dataset/model';
import {
  SearchBookmark,
  ShareTag,
  ThemeItemSummary,
} from '../../features/theme/models';
import { ReplaceValueMap } from '../../features/replace-value-map/model';
import { TranslateService } from '@ngx-translate/core';
import { isNotBlank } from '../../shared/util/helper';
import { formatDateTime } from '../../shared/util/date-time';
import { SystemTimeZoneService } from './system-time-zone.service';
import { filter } from 'rxjs';
import { BaseSelectTableData } from '../model';

@Service()
export class SelectTableService {
  matDialog = inject(MatDialog);
  translateService = inject(TranslateService);
  private readonly systemTimeZone = inject(SystemTimeZoneService);

  selectSingleSearchBookmark(dataSource: SearchBookmark[]) {
    const data: BaseSelectTableData<SearchBookmark> = {
      displayedColumns: ['id', 'name'],
      labels: ['searchBookmark.id', 'searchBookmark.name'],
      dataSource,
      selectType: 'single',
      enableFilter: true,
      columnSorts: { id: true, name: true },
      title: this.translateService.instant('otherSetting.searchBookmark'),
    };
    return this.openSelectDialog(data);
  }

  selectSingleApi(dataSource: ApiRequestConfig[]) {
    const data: BaseSelectTableData<ApiRequestConfig> = {
      displayedColumns: ['apiId', 'description', 'date'],
      labels: [
        'apiRequestConfig.apiId',
        'g.description',
        'apiRequestConfig.date',
      ],
      dataSource,
      selectType: 'single',
      enableFilter: true,
      columnFormats: {
        date: value => (value == null ? '' : this.dateTransform(value)),
      },
    };
    return this.openSelectDialog(data);
  }

  selectSingleSpider(dataSource: SpiderConfig[]) {
    const data: BaseSelectTableData<SpiderConfig> = {
      displayedColumns: ['spiderId', 'description', 'updatedTime'],
      labels: ['spider.spiderId', 'g.description', 'g.updatedTime'],
      dataSource,
      selectType: 'single',
      enableFilter: true,
      columnFormats: {
        updatedTime: value => (value == null ? '' : this.dateTransform(value)),
      },
    };
    return this.openSelectDialog(data);
  }

  selectSingleDataset(dataSource: Dataset[]) {
    const data: BaseSelectTableData<Dataset> = {
      displayedColumns: ['name', 'createdTime', 'updatedTime'],
      labels: ['g.name', 'g.createdTime', 'g.updatedTime'],
      dataSource,
      selectType: 'single',
      columnFormats: {
        createdTime: this.dateTransform,
        updatedTime: this.dateTransform,
      },
    };
    return this.openSelectDialog(data);
  }

  selectMultipleDataset(dataSource: Dataset[], selected: Dataset[]) {
    const data: BaseSelectTableData<Dataset> = {
      displayedColumns: ['name', 'createdTime', 'updatedTime'],
      labels: ['g.name', 'g.createdTime', 'g.updatedTime'],
      columnSorts: { name: true, createdTime: true, updatedTime: true },
      dataSource,
      selectType: 'multiple',
      columnFormats: {
        createdTime: this.dateTransform,
        updatedTime: this.dateTransform,
      },
      selected,
    };
    return this.openMultipleSelectDialog(data);
  }

  selectSingleGroupDataset(dataSource: GroupDataset[]) {
    const data: BaseSelectTableData<GroupDataset> = {
      displayedColumns: ['groupName', 'createdTime', 'updatedTime'],
      labels: ['dataset.groupName', 'g.createdTime', 'g.updatedTime'],
      dataSource,
      selectType: 'single',
      columnFormats: {
        createdTime: this.dateTransform,
        updatedTime: this.dateTransform,
      },
    };
    return this.openSelectDialog(data);
  }

  selectSingleGroupDatasetData(dataSource: GroupDatasetData[]) {
    const data: BaseSelectTableData<GroupDatasetData> = {
      displayedColumns: ['primeValue', 'createdTime', 'updatedTime'],
      labels: ['dataset.primeValue', 'g.createdTime', 'g.updatedTime'],
      dataSource,
      selectType: 'single',
      columnFormats: {
        createdTime: this.dateTransform,
        updatedTime: this.dateTransform,
      },
      columnSorts: {
        primeValue: true,
        createdTime: true,
        updatedTime: true,
      },
      enableFilter: true,
    };
    return this.openSelectDialog(data);
  }

  selectMutipleTag(dataSource: ShareTag[], selected: ShareTag[]) {
    const data: BaseSelectTableData<ShareTag> = {
      displayedColumns: ['shareTagId', 'shareTagName'],
      labels: ['themeTag.tag'],
      dataSource,
      selectType: 'multiple',
      selected,
      showTitle: false,
    };
    return this.openMultipleSelectDialog(data);
  }

  selectSingleShareTag(dataSource: ShareTag[]) {
    const data: BaseSelectTableData<ShareTag> = {
      displayedColumns: ['shareTagId', 'shareTagName', 'updatedTime'],
      labels: ['shareTag.tagId', 'shareTag.tagName', 'g.updatedTime'],
      dataSource,
      selectType: 'single',
      columnFormats: {
        updatedTime: this.dateTransform,
      },
      showTitle: false,
    };
    return this.openSelectDialog(data);
  }

  selectSingleThemeItemSummary(
    dataSource: ThemeItemSummary[],
    idLabelKey: string
  ) {
    const data: BaseSelectTableData<ThemeItemSummary> = {
      displayedColumns: ['itemId', 'description', 'updatedTime'],
      labels: [idLabelKey, 'g.description', 'g.updatedTime'],
      dataSource,
      selectType: 'single',
      columnFormats: {
        updatedTime: this.dateTransform,
      },
      enableFilter: true,
      title: this.translateService.instant('title.select', {
        text: this.translateService.instant(idLabelKey),
      }),
    };
    return this.openSelectDialog(data);
  }

  selectSingleReplaceValueMap(dataSource: ReplaceValueMap[]) {
    const data: BaseSelectTableData<ReplaceValueMap> = {
      displayedColumns: ['name', 'createdTime', 'updatedTime'],
      labels: ['g.name', 'g.createdTime', 'g.updatedTime'],
      dataSource,
      selectType: 'single',
      columnFormats: {
        createdTime: this.dateTransform,
        updatedTime: this.dateTransform,
      },
      columnSorts: {
        primeValue: true,
        createdTime: true,
        updatedTime: true,
      },
      enableFilter: true,
      title: this.translateService.instant('title.selectReplaceValueMap'),
    };
    return this.openSelectDialog(data);
  }

  selectMultipleValue(valueList: string[], selectedValue: string[] | string) {
    const dataSource = valueList.map(x => ({ value: x }));
    let selected: { value: string }[] = [];
    if (Array.isArray(selectedValue)) {
      selected = selectedValue
        .map(x => dataSource.find(y => y.value === x))
        .filter(x => x !== undefined);
    } else if (typeof selectedValue === 'string') {
      selected = selectedValue
        .split(',')
        .filter(x => isNotBlank(x))
        .map(x => dataSource.find(y => y.value === x))
        .filter(x => x !== undefined);
    }
    const data: BaseSelectTableData<{ value: string }> = {
      displayedColumns: ['value'],
      labels: ['g.value'],
      dataSource,
      selectType: 'multiple',
      selected,
      showTitle: false,
      enableFilter: true,
    };
    return this.openMultipleSelectDialog(data);
  }

  selectSingleSpiderPagination(dataSource: SpiderPagination[]) {
    const data: BaseSelectTableData<SpiderPagination> = {
      displayedColumns: ['spiderPaginationId', 'createdTime', 'updatedTime'],
      labels: [
        'spiderPagination.spiderPaginationId',
        'g.createdTime',
        'g.updatedTime',
      ],
      dataSource,
      selectType: 'single',
      columnFormats: {
        createdTime: this.dateTransform,
        updatedTime: this.dateTransform,
      },
      enableFilter: true,
    };
    return this.openSelectDialog(data);
  }

  /** 多選分頁分組；已選但不在 groupIds 中的值仍列入選項，避免確認後被移除 */
  selectMultiplePaginationGroup(groupIds: string[], selectedIds: string[]) {
    const dataSource = [...new Set([...groupIds, ...selectedIds])].map(
      groupId => ({ groupId })
    );
    const data: BaseSelectTableData<{ groupId: string }> = {
      displayedColumns: ['groupId'],
      labels: ['spiderPagination.groupId'],
      dataSource,
      selectType: 'multiple',
      selected: dataSource.filter(x => selectedIds.includes(x.groupId)),
      columnSorts: { groupId: true },
      enableFilter: true,
    };
    return this.openMultipleSelectDialog(data);
  }

  selectSingleCookieList(dataSource: CookieListTO[]) {
    const data: BaseSelectTableData<CookieListTO> = {
      displayedColumns: ['cookieId', 'description', 'updatedTime'],
      labels: ['spider.cookieListId', 'g.description', 'g.updatedTime'],
      dataSource,
      selectType: 'single',
      columnFormats: {
        updatedTime: this.dateTransform,
      },
      enableFilter: true,
      title: this.translateService.instant('title.selectCookieList'),
    };
    return this.openSelectDialog(data);
  }

  selectSingleHeadersList(dataSource: HeadersTO[]) {
    const data: BaseSelectTableData<HeadersTO> = {
      displayedColumns: ['headersId', 'description', 'updatedTime'],
      labels: ['spider.headersId', 'g.description', 'g.updatedTime'],
      dataSource,
      selectType: 'single',
      columnFormats: {
        updatedTime: this.dateTransform,
      },
      enableFilter: true,
      title: this.translateService.instant('title.selectHeadersList'),
    };
    return this.openSelectDialog(data);
  }

  selectSingleSpiderItem(dataSource: SpiderItem[]) {
    const data: BaseSelectTableData<SpiderItem> = {
      displayedColumns: ['spiderItemId', 'description', 'updatedTime'],
      labels: ['spider.spiderItemId', 'g.description', 'g.updatedTime'],
      dataSource,
      selectType: 'single',
      columnFormats: {
        updatedTime: this.dateTransform,
      },
      enableFilter: true,
      title: this.translateService.instant('title.selectSpiderItem'),
    };
    return this.openSelectDialog(data);
  }

  /** 以系統時區顯示後端時間點；作為 columnFormats 回呼傳出，需用箭頭函式保留 this */
  private readonly dateTransform = (value: any): string =>
    formatDateTime(value, this.systemTimeZone.intlTimeZone()) ?? '';

  private openSelectDialog<T>(config: BaseSelectTableData<T>) {
    return this.matDialog
      .open<
        SelectTableDialog<T, BaseSelectTableData<T>>,
        BaseSelectTableData<T>,
        T
      >(SelectTableDialog, { data: config })
      .afterClosed()
      .pipe(filter(x => x !== undefined));
  }
  private openMultipleSelectDialog<T>(config: BaseSelectTableData<T>) {
    return this.matDialog
      .open<
        SelectTableDialog<T, BaseSelectTableData<T>>,
        BaseSelectTableData<T>,
        T[]
      >(SelectTableDialog, { data: config })
      .afterClosed()
      .pipe(filter(res => res !== undefined));
  }
}
