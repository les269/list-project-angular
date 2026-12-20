import { CdkOverlayOrigin } from '@angular/cdk/overlay';
import {
  ThemeHeader,
  ThemeHeaderType,
  ThemeHiddenTO,
  ThemeItemMapWithItem,
  ThemeItemType,
} from '../../features/theme/models';

export interface LayoutState {
  openSidenav: boolean;
  title: string;
  list: Record<ThemeHeaderType, ThemeHeader[]>;
  themeHiddenList: ThemeHiddenTO[];
  themeLabelItemMapList: ThemeItemMapWithItem<ThemeItemType.LABEL>[];
  themeDatasetItemMapList: ThemeItemMapWithItem<ThemeItemType.DATASET>[];
}

/** 側邊欄目前開啟的資料集選單 */
export interface SidenavDatasetMenu {
  origin: CdkOverlayOrigin;
  /** 目前頁面使用的 dataset seq，不在該主題頁面時為 null */
  activeSeq: number | null;
  /** 由按鈕開啟時記錄按鈕，用於移動與還原焦點；hover 開啟時為 null */
  trigger: HTMLElement | null;
}
