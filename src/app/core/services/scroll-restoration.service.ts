import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  inject,
  Injectable,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
} from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';

/** 帶入 router navigate 的 state，表示返回時要還原目標頁先前的捲動位置 */
export const RESTORE_SCROLL_STATE = { restoreScroll: true } as const;

/** 清單資料多為非同步載入，最多等待這段時間讓頁面高度足夠再捲動 */
const RESTORE_TIMEOUT_MS = 3000;
const USER_SCROLL_EVENTS = ['wheel', 'touchmove', 'keydown', 'pointerdown'];

/**
 * 記錄各 URL 離開時的捲動位置，在返回（popstate 或帶 RESTORE_SCROLL_STATE 的導頁）時還原。
 * Router 內建的 scrollPositionRestoration 只在畫面首次 render 後捲動一次，
 * 資料尚未載入時頁面高度不足會停在頂端，因此這裡持續重試直到到達位置或逾時。
 */
@Injectable({ providedIn: 'root' })
export class ScrollRestorationService {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly positions = new Map<string, number>();
  private pendingRestore = false;
  private cancelRestore?: () => void;

  init() {
    const subscription = this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        this.cancelRestore?.();
        this.positions.set(this.router.url, this.window?.scrollY ?? 0);
        const navigation = this.router.currentNavigation();
        this.pendingRestore =
          event.navigationTrigger === 'popstate' ||
          navigation?.extras.state?.['restoreScroll'] === true;
      } else if (event instanceof NavigationEnd) {
        const top = this.positions.get(event.urlAfterRedirects);
        if (this.pendingRestore && top !== undefined && top > 0) {
          this.restore(top);
        }
        this.pendingRestore = false;
      }
    });
    this.destroyRef.onDestroy(() => {
      subscription.unsubscribe();
      this.cancelRestore?.();
    });
  }

  private get window() {
    return this.document.defaultView;
  }

  private restore(top: number) {
    const win = this.window;
    if (!win) return;
    const startedAt = Date.now();
    let frame = 0;

    const stop = () => {
      win.cancelAnimationFrame(frame);
      USER_SCROLL_EVENTS.forEach(type =>
        win.removeEventListener(type, stop, true)
      );
      this.cancelRestore = undefined;
    };
    // 使用者自行捲動時立即停止，避免搶奪操作
    USER_SCROLL_EVENTS.forEach(type =>
      win.addEventListener(type, stop, { capture: true, passive: true })
    );

    const tick = () => {
      // Bootstrap reboot 於 :root 設定 scroll-behavior: smooth，需明確指定 instant 直接跳到位置
      win.scrollTo({ top, behavior: 'instant' });
      const reached = Math.abs(win.scrollY - top) < 1;
      if (reached || Date.now() - startedAt > RESTORE_TIMEOUT_MS) {
        stop();
        return;
      }
      frame = win.requestAnimationFrame(tick);
    };
    this.cancelRestore = stop;
    frame = win.requestAnimationFrame(tick);
  }
}

export function provideScrollRestoration() {
  return makeEnvironmentProviders([
    provideEnvironmentInitializer(() =>
      inject(ScrollRestorationService).init()
    ),
  ]);
}
