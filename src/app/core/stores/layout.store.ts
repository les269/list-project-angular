import {
  signalStore,
  withState,
  withMethods,
  patchState,
  withComputed,
  withHooks,
  withProps,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import {
  ThemeDataset,
  ThemeHeader,
  ThemeHeaderType,
  ThemeItemType,
} from '../../features/theme/models';
import { LayoutState } from '../model';
import { computed, inject } from '@angular/core';
import { getHeaderIdByHeader, sortSeq } from '../../shared/util/helper';
import {
  ThemeHiddenService,
  ThemeItemMapService,
  ThemeService,
} from '../../features/theme/services';
import { pipe, switchMap, tap } from 'rxjs';
import { Params } from '@angular/router';

const initialState: Readonly<LayoutState> = {
  openSidenav: false,
  title: '',
  list: {
    [ThemeHeaderType.imageList]: [],
    [ThemeHeaderType.table]: [],
  },
  themeHiddenList: [],
  themeLabelItemMapList: [],
  themeDatasetItemMapList: [],
};

export const LayoutStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withProps(() => ({
    themeHiddenService: inject(ThemeHiddenService),
    themeService: inject(ThemeService),
    themeItemMapService: inject(ThemeItemMapService),
  })),
  withComputed(
    ({
      list,
      themeHiddenList,
      themeLabelItemMapList,
      themeDatasetItemMapList,
    }) => ({
      visibleList: computed(() => {
        const rawList = list();
        const hiddenSet = new Set(themeHiddenList().map(h => h.headerId));
        const isVisible = (item: Parameters<typeof getHeaderIdByHeader>[0]) =>
          !hiddenSet.has(getHeaderIdByHeader(item));
        return {
          [ThemeHeaderType.imageList]:
            rawList[ThemeHeaderType.imageList].filter(isVisible),
          [ThemeHeaderType.table]:
            rawList[ThemeHeaderType.table].filter(isVisible),
        } as LayoutState['list'];
      }),
      sortQueryParams: computed(() => {
        const result: Record<string, string> = {};
        for (const map of themeLabelItemMapList()) {
          result[map.headerId] = map.json.find(x => x.isSort)?.byKey ?? '';
        }
        return result;
      }),
      datasetQueryParams: computed(() => {
        const result: Record<string, number> = {};
        for (const map of themeDatasetItemMapList()) {
          result[map.headerId] = map.json.find(x => x.isDefault)?.seq ?? 1;
        }
        return result;
      }),
      /** 各主題可選擇的資料集，以 headerId 為 key */
      datasetsByHeaderId: computed(() => {
        const result: Record<string, ThemeDataset[]> = {};
        for (const map of themeDatasetItemMapList()) {
          result[map.headerId] = [...map.json].sort(sortSeq);
        }
        return result;
      }),
    })
  ),
  withMethods(
    ({ themeHiddenService, themeService, themeItemMapService, ...store }) => {
      const loadHiddenList = rxMethod<void>(
        pipe(
          switchMap(() => themeHiddenService.getAll()),
          tap(themeHiddenList => patchState(store, { themeHiddenList }))
        )
      );
      const loadThemes = rxMethod<void>(
        pipe(
          switchMap(() => themeService.getAllThemeMapType()),
          tap(list => patchState(store, { list }))
        )
      );
      const loadThemeLabelItemMapList = rxMethod<void>(
        pipe(
          switchMap(() =>
            themeItemMapService.getThemeItemMapWithItem(ThemeItemType.LABEL)
          ),
          tap(list => patchState(store, { themeLabelItemMapList: list }))
        )
      );
      const loadThemeDatasetItemMapList = rxMethod<void>(
        pipe(
          switchMap(() =>
            themeItemMapService.getThemeItemMapWithItem(ThemeItemType.DATASET)
          ),
          tap(list => patchState(store, { themeDatasetItemMapList: list }))
        )
      );
      return {
        loadHiddenList: loadHiddenList,
        loadThemeLabelItemMapList,
        loadThemeDatasetItemMapList,
        /** 主題清單變動（複製、刪除、切換資料庫）時，綁定的標籤與資料集一併更新 */
        loadThemeList: () => {
          loadThemes();
          loadThemeLabelItemMapList();
          loadThemeDatasetItemMapList();
        },
        toggleSidenav() {
          patchState(store, state => ({ openSidenav: !state.openSidenav }));
        },
        updateTitle(title: string) {
          patchState(store, { title });
        },
        hasHidden(headerId: string): boolean {
          const themeHiddenList = store.themeHiddenList();
          return themeHiddenList.some(item => item.headerId === headerId);
        },
        changeHidden: rxMethod<string>(
          pipe(
            switchMap(headerId => {
              const exists = store
                .themeHiddenList()
                .some(i => i.headerId === headerId);
              return exists
                ? themeHiddenService.delete(headerId)
                : themeHiddenService.save({ headerId });
            }),
            tap(() => loadHiddenList())
          )
        ),
        getDatasetsByHeader: (header: ThemeHeader): ThemeDataset[] =>
          store.datasetsByHeaderId()[getHeaderIdByHeader(header)] ?? [],
        /** 未指定 datasetSeq 時使用主題預設的資料集 */
        getQueryParamsByHeader: (
          header: ThemeHeader,
          datasetSeq?: number
        ): Params => {
          const headerId = getHeaderIdByHeader(header);
          const sort = store.sortQueryParams()[headerId];
          const dataset = datasetSeq ?? store.datasetQueryParams()[headerId];
          return {
            searchValue: '',
            sort: sort,
            asc: true,
            page: 1,
            dataset: dataset,
            tag: -1,
          };
        },
      };
    }
  ),
  withHooks({
    onInit(store) {
      // Store 初始化時自動執行
      store.loadThemeList();
      store.loadHiddenList();
    },
  })
);
