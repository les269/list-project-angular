import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import {
  AppNotification,
  NOTIFICATION_SEVERITY_ICON,
} from '../../../features/setting/model';
import { HostCredentialDialogService } from '../../../features/setting/services/host-credential-dialog.service';
import { NotificationStore } from '../../stores/notification.store';
import { DateTimePipe } from '../../../shared/util/util.pipe';

@Component({
  selector: 'app-notification-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notification-menu.component.html',
  styleUrl: './notification-menu.component.scss',
  imports: [
    DateTimePipe,
    MatBadgeModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    RouterLink,
    TranslatePipe,
  ],
})
export class NotificationMenuComponent {
  private readonly PANEL_LIMIT = 10;
  readonly store = inject(NotificationStore);
  private readonly hostCredentialDialogService = inject(
    HostCredentialDialogService
  );

  readonly severityIcon = NOTIFICATION_SEVERITY_ICON;

  readonly recentList = computed(() =>
    this.store.list().slice(0, this.PANEL_LIMIT)
  );

  onItemClick(notification: AppNotification) {
    // CF 通知開啟網頁憑證編輯畫面，保存成功後才標成已讀
    if (this.hostCredentialDialogService.canHandle(notification)) {
      this.hostCredentialDialogService
        .openFromNotification(notification)
        .subscribe();
      return;
    }
    if (!notification.readTime) {
      this.store.markRead(notification.notificationId);
    }
  }
}
