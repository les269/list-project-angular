import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
} from '../model/language.model';

@Injectable({
  providedIn: 'root',
})
export class TranslationService {
  private readonly translateService = inject(TranslateService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);

  readonly languages = SUPPORTED_LANGUAGES;
  private readonly lang = signal(DEFAULT_LANGUAGE);
  readonly currentLang = this.lang.asReadonly();

  constructor() {
    // 啟動時套用已保存的語系；不在支援清單內（如語系檔已移除）則退回預設語系
    const savedLang = isPlatformBrowser(this.platformId)
      ? localStorage.getItem(LANGUAGE_STORAGE_KEY)
      : null;
    this.applyLang(
      savedLang && this.isSupported(savedLang) ? savedLang : DEFAULT_LANGUAGE
    );
  }

  changeLang(lang: string) {
    if (!this.isSupported(lang) || lang === this.lang()) {
      return;
    }
    this.applyLang(lang);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    }
  }

  private isSupported(lang: string) {
    return this.languages.some(option => option.value === lang);
  }

  private applyLang(lang: string) {
    this.translateService.use(lang);
    this.lang.set(lang);
    this.document.documentElement.lang = lang;
  }
}
