import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ThemeHeader, ThemeHeaderType } from '../../features/theme/models';
import { LayoutStore } from './layout.store';

const header: ThemeHeader = {
  name: 'av-list',
  version: '1',
  title: 'list',
  type: ThemeHeaderType.imageList,
  seq: 1,
};
const headerId = 'ThemeHeader:av-list,1,imageList';

function setup() {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  const store = TestBed.inject(LayoutStore);
  const http = TestBed.inject(HttpTestingController);
  const flushItems = (type: string, json: unknown[]) =>
    http
      .expectOne(`/theme/item/map/with-item?type=${type}`)
      .flush([{ itemId: 'item', headerId, type, json }]);
  return { store, flushItems };
}

describe('LayoutStore 主題查詢參數', () => {
  it('由 with-item 取得預設排序與資料集，並可指定資料集', () => {
    const { store, flushItems } = setup();
    flushItems('LABEL', [
      { byKey: 'name', isSort: false },
      { byKey: 'date', isSort: true },
    ]);
    flushItems('DATASET', [
      { seq: 2, label: 'B', datasetList: ['b'], isDefault: true },
      { seq: 1, label: 'A', datasetList: ['a'], isDefault: false },
    ]);

    expect(store.getDatasetsByHeader(header).map(x => x.label)).toEqual([
      'A',
      'B',
    ]);
    expect(store.getQueryParamsByHeader(header)).toMatchObject({
      sort: 'date',
      dataset: 2,
    });
    expect(store.getQueryParamsByHeader(header, 1)['dataset']).toBe(1);
  });

  it('沒有綁定資料集的主題回傳空清單', () => {
    const { store } = setup();
    expect(store.getDatasetsByHeader(header)).toEqual([]);
  });

  it('重新載入主題清單時一併更新綁定的標籤與資料集', () => {
    const { store, flushItems } = setup();
    flushItems('LABEL', []);
    flushItems('DATASET', []);
    store.loadThemeList();
    flushItems('LABEL', []);
    flushItems('DATASET', [
      { seq: 1, label: 'A', datasetList: ['a'], isDefault: true },
    ]);
    expect(store.getDatasetsByHeader(header)).toHaveLength(1);
  });
});
