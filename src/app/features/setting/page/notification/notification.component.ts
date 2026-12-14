import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { NotificationStore } from '../../../../core/stores/notification.store';
import { AppNotification, NOTIFICATION_SEVERITY_ICON } from '../../model';
import { HostCredentialDialogService } from '../../services/host-credential-dialog.service';
import { DateTimePipe } from '../../../../shared/util/util.pipe';

@Component({
  selector: 'app-notification',
  imports: [
    DateTimePipe,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatTooltipModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notification.component.html',
  styleUrl: './notification.component.scss',
})
export class NotificationComponent {
  readonly store = inject(NotificationStore);
  readonly route = inject(ActivatedRoute);
  readonly hostCredentialDialogService = inject(HostCredentialDialogService);

  readonly severityIcon = NOTIFICATION_SEVERITY_ICON;
  readonly dataSource = new MatTableDataSource<AppNotification>([]);
  readonly displayedColumns = [
    'severity',
    'message',
    'occurrenceCount',
    'updatedTime',
    'createdTime',
    'readTime',
    'actions',
  ];

  constructor() {
    // 清單由 root NotificationStore 管理（含 SSE 即時更新），這裡只同步到 table
    effect(() => {
      this.dataSource.data = this.store.list();
    });
  }

  /** 開啟對應的處理畫面（目前為 CF 通知的網頁憑證編輯），保存後由 service 標成已讀 */
  onHandle(notification: AppNotification): void {
    this.hostCredentialDialogService
      .openFromNotification(notification)
      .subscribe();
  }
}
