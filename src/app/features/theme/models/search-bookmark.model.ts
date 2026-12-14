import { EditMode } from '../../../core/model/global.model';

export interface SearchBookmark {
  id: string;
  name: string;
  createdTime?: string;
  updatedTime?: string;
}

export interface SearchBookmarkItem {
  id: string;
  value: string;
  seq: number;
  createdTime?: string;
  updatedTime?: string;
}

/** 修改搜尋資料的 value；後端以 id + oldValue 定位資料 */
export interface SearchBookmarkItemValue {
  id: string;
  oldValue: string;
  newValue: string;
}

/** 新增／編輯搜尋資料對話框的輸入；未指定 mode 時為新增 */
export interface SearchBookmarkItemDialogData {
  id: string;
  value: string;
  mode?: EditMode;
}

export interface SearchBookmarkOrder {
  id: string;
  values: string[];
}
