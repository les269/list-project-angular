import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  MatButtonToggleChange,
  MatButtonToggleModule,
} from '@angular/material/button-toggle';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import {
  ConsoleLogStore,
  MAX_CONSOLE_LOG_LINES,
} from '../../../../core/stores/console-log.store';
import { ConsoleLogLevel } from '../../model';
import { DateTimePipe } from '../../../../shared/util/util.pipe';

/** 距離底部在此範圍內視為已捲到底 */
const BOTTOM_THRESHOLD_PX = 24;

@Component({
  selector: 'app-console-log',
  imports: [MatButtonToggleModule, DateTimePipe, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './console-log.component.html',
  styleUrl: './console-log.component.scss',
})
export class ConsoleLogComponent {
  readonly route = inject(ActivatedRoute);
  readonly store = inject(ConsoleLogStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly levelOptions = Object.values(ConsoleLogLevel);
  readonly maxLines = MAX_CONSOLE_LOG_LINES;

  private readonly viewport =
    viewChild.required<ElementRef<HTMLElement>>('viewport');

  // Hibernate SQL 皆為 DEBUG，預設隱藏 TRACE 與 DEBUG
  readonly levels = signal<ConsoleLogLevel[]>([
    ConsoleLogLevel.INFO,
    ConsoleLogLevel.WARN,
    ConsoleLogLevel.ERROR,
  ]);
  readonly keyword = signal('');
  readonly loggerPrefix = signal('');
  /** 是否自動捲到底部：使用者往上捲時暫停，捲回底部時恢復 */
  readonly follow = signal(true);

  readonly logCount = computed(
    () => this.store.lines().filter(line => line.kind === 'log').length
  );
  readonly visibleLines = computed(() => {
    const levels = new Set(this.levels());
    const keyword = this.keyword().trim().toLowerCase();
    const prefix = this.loggerPrefix().trim();
    return this.store.lines().filter(line => {
      if (line.kind === 'gap') {
        return true;
      }
      const { level, logger, message } = line.log;
      return (
        levels.has(level) &&
        (!prefix || logger.startsWith(prefix)) &&
        (!keyword ||
          message.toLowerCase().includes(keyword) ||
          logger.toLowerCase().includes(keyword))
      );
    });
  });
  readonly visibleLogCount = computed(
    () => this.visibleLines().filter(line => line.kind === 'log').length
  );

  private lastScrollTop = 0;

  constructor() {
    this.store.activate();
    this.destroyRef.onDestroy(() => this.store.deactivate());

    // 畫面內容更新後，若為跟隨模式則捲到最底
    afterRenderEffect({
      write: () => {
        this.visibleLines();
        if (!this.follow()) {
          return;
        }
        const element = this.viewport().nativeElement;
        element.scrollTop = element.scrollHeight;
        this.lastScrollTop = element.scrollTop;
      },
    });
  }

  onLevelsChange(event: MatButtonToggleChange): void {
    this.levels.set(event.value as ConsoleLogLevel[]);
  }

  /**
   * 以捲動方向判斷使用者是否往上捲，避免內容高度變化（例如換行、展開 stack trace）
   * 造成的位置變動誤判為使用者操作。
   */
  onScroll(): void {
    const element = this.viewport().nativeElement;
    const top = element.scrollTop;
    const atBottom =
      element.scrollHeight - top - element.clientHeight <= BOTTOM_THRESHOLD_PX;
    if (atBottom) {
      this.follow.set(true);
    } else if (top < this.lastScrollTop) {
      this.follow.set(false);
    }
    this.lastScrollTop = top;
  }

  toggleFollow(): void {
    this.follow.update(follow => !follow);
  }
}
