import { Observable } from 'rxjs';

export enum SignalFieldType {
  TEXT = 'text',
  NUMBER = 'number',
  SELECT = 'select',
  CHECKBOX = 'checkbox',
  CHIPS = 'chips',
  DATE = 'date',
  CHIP_SELECT = 'chipSelect',
  CHIP_SELECT_MULTIPLE = 'chipSelectMultiple',
}

/** CHIP_SELECT 的選取設定，對應 ChipSelectButtonComponent 的輸入；表單只儲存 valueKey 的值。 */
export interface SignalFieldChipSelect {
  /** 開啟單選對話框，回傳選中的完整物件；取消時不應發出值。 */
  selectTable: () => Observable<any>;
  /** 選項中用來識別資料的欄位。 */
  valueKey: PropertyKey;
  /** 顯示文字的欄位名稱，或接收完整物件並回傳文字的函式。 */
  labelKey: string | ((item: any) => string);
  /** 用於將已儲存的值查回顯示資料；省略時直接顯示儲存值。 */
  options?: any[] | (() => any[]);
}

/** CHIP_SELECT_MULTIPLE 的選取設定，對應 ChipSelectMultipleButtonComponent 的輸入；表單只儲存 valueKey 的值清單。 */
export interface SignalFieldChipSelectMultiple {
  /** 接收目前選中的物件清單，開啟多選對話框後回傳新的物件清單；取消時不應發出值。 */
  selectTable: (selected: any[]) => Observable<any[]>;
  /** 選項中用來識別資料的欄位。 */
  valueKey: PropertyKey;
  /** 顯示文字的欄位名稱，或接收完整物件並回傳文字的函式。 */
  labelKey: string | ((item: any) => string);
  /** 用於將已儲存的值查回顯示資料；省略時直接顯示儲存值。 */
  options?: any[] | (() => any[]);
}

export interface SignalFieldOption {
  value: string;
  label: string;
}
