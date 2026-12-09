import { getLanguageNativeName } from '../../shared/util/helper';
import { I18N_LANGUAGES } from './i18n-languages.generated';

/** 語系選項；label 以該語言的原生名稱顯示，不經翻譯 */
export interface LanguageOption {
  value: string;
  label: string;
}

export const DEFAULT_LANGUAGE = 'zh-tw';

/** localStorage 中保存使用者語系的 key */
export const LANGUAGE_STORAGE_KEY = 'lng';

/** 可選語系清單，依 src/assets/i18n/ 中的 json 檔名產生 */
export const SUPPORTED_LANGUAGES: readonly LanguageOption[] =
  I18N_LANGUAGES.map(lang => ({
    value: lang,
    label: getLanguageNativeName(lang),
  }));
