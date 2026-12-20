import { KeyValuePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  linkedSignal,
} from '@angular/core';
import {
  CdkConnectedOverlay,
  CdkOverlayOrigin,
  ConnectedPosition,
} from '@angular/cdk/overlay';
import { MatIconModule } from '@angular/material/icon';
import {
  isActive,
  IsActiveMatchOptions,
  Router,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ThemeHeader, ThemeHeaderType } from '../../../features/theme/models';
import { routes } from '../../../app.routes';
import { SidenavDatasetMenu } from '../../model/layout.model';
import { LayoutStore } from '../../stores/layout.store';

/** 滑鼠經過時延遲開啟，避免只是路過就彈出選單 */
const MENU_OPEN_DELAY_MS = 120;
/** 保留滑鼠由主題移動到選單的時間 */
const MENU_CLOSE_DELAY_MS = 200;

@Component({
  imports: [
    CdkConnectedOverlay,
    CdkOverlayOrigin,
    KeyValuePipe,
    MatIconModule,
    RouterLink,
    RouterLinkActive,
    TranslatePipe,
  ],
  selector: 'app-sidenav',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: 'sidenav.component.html',
  styleUrls: ['sidenav.component.scss'],
})
export class SidenavComponent {
  readonly router = inject(Router);
  readonly layoutStore = inject(LayoutStore);
  private readonly destroyRef = inject(DestroyRef);

  private menuTimer?: ReturnType<typeof setTimeout>;
  readonly eThemeHeaderType = ThemeHeaderType;
  readonly pageMatchOptions: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };
  readonly sectionMatchOptions: IsActiveMatchOptions = {
    ...this.pageMatchOptions,
    paths: 'subset',
  };
  /** 優先顯示在主題右側，寬度不足（例如手機）時改顯示在下方或上方 */
  readonly datasetMenuPositions: ConnectedPosition[] = [
    { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top' },
    {
      originX: 'end',
      originY: 'bottom',
      overlayX: 'start',
      overlayY: 'bottom',
    },
    // 主題列貼齊視窗底部時，以列的中線對齊仍可保持在右側
    {
      originX: 'end',
      originY: 'center',
      overlayX: 'start',
      overlayY: 'bottom',
    },
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top' },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom' },
  ];

  readonly openSidenav = computed(() => this.layoutStore.openSidenav());
  readonly list = computed(() => this.layoutStore.visibleList());
  readonly routes = routes
    .filter(x => x.data && x.data['sidenav'])
    .map(x => ({ path: x.path, title: x.data!['title'] }));
  // 側邊欄開關時一併清除選單，重新開啟後不會殘留上次的選單
  readonly datasetMenu = linkedSignal<boolean, SidenavDatasetMenu | null>({
    source: this.openSidenav,
    computation: () => null,
  });

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.menuTimer));
  }

  close() {
    if (this.openSidenav()) {
      this.layoutStore.toggleSidenav();
    }
  }

  navigateList(item: ThemeHeader) {
    return this.router
      .createUrlTree([item.type, item.name, item.version])
      .toString();
  }

  /** 觸控沒有 hover，僅處理滑鼠；只有一個資料集時不需要選單 */
  onThemeEnter(
    event: PointerEvent,
    header: ThemeHeader,
    origin: CdkOverlayOrigin
  ) {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(this.menuTimer);
    if (this.datasetMenu()?.origin === origin) return;
    this.menuTimer = setTimeout(
      () => this.openDatasetMenu(header, origin, null),
      MENU_OPEN_DELAY_MS
    );
  }

  onMenuEnter() {
    clearTimeout(this.menuTimer);
  }

  onHoverLeave(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(this.menuTimer);
    this.menuTimer = setTimeout(
      () => this.closeDatasetMenu(),
      MENU_CLOSE_DELAY_MS
    );
  }

  toggleDatasetMenu(
    event: Event,
    header: ThemeHeader,
    origin: CdkOverlayOrigin
  ) {
    if (this.datasetMenu()?.origin === origin) {
      this.closeDatasetMenu();
      return;
    }
    this.openDatasetMenu(header, origin, event.currentTarget as HTMLElement);
  }

  closeDatasetMenu() {
    clearTimeout(this.menuTimer);
    this.datasetMenu.set(null);
  }

  /** 由按鈕開啟時將焦點移入選單，優先停在目前使用的資料集 */
  onMenuAttach(overlay: CdkConnectedOverlay) {
    if (!this.datasetMenu()?.trigger) return;
    const panel = overlay.overlayRef.overlayElement;
    const link =
      panel.querySelector<HTMLElement>('a[aria-current]') ??
      panel.querySelector<HTMLElement>('a');
    link?.focus();
  }

  /** Escape 先關閉選單並還原焦點，沒有選單時才關閉側邊欄 */
  onEscape() {
    const menu = this.datasetMenu();
    if (!menu) {
      this.close();
      return;
    }
    this.closeDatasetMenu();
    menu.trigger?.focus();
  }

  onMenuKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') this.onEscape();
  }

  private openDatasetMenu(
    header: ThemeHeader,
    origin: CdkOverlayOrigin,
    trigger: HTMLElement | null
  ) {
    clearTimeout(this.menuTimer);
    const hasChoice = this.layoutStore.getDatasetsByHeader(header).length > 1;
    if (!this.openSidenav() || !hasChoice) {
      this.datasetMenu.set(null);
      return;
    }
    this.datasetMenu.set({
      origin,
      trigger,
      activeSeq: this.getActiveDatasetSeq(header),
    });
  }

  private getActiveDatasetSeq(header: ThemeHeader): number | null {
    if (
      !isActive(this.navigateList(header), this.router, this.pageMatchOptions)()
    )
      return null;
    const dataset = this.router.parseUrl(this.router.url).queryParams[
      'dataset'
    ];
    return dataset === undefined ? null : Number(dataset);
  }
}
