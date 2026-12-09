import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import {
  IsActiveMatchOptions,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';

@Component({
  selector: 'app-setting-sidebar',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './setting-sidebar.component.html',
  styleUrls: ['./setting-sidebar.component.scss'],
})
export class SettingSidebarComponent {
  readonly routes = [
    {
      link: '/setting',
      text: 'title.generalSetting',
    },
    {
      link: '/setting/database',
      text: 'title.database',
    },
    {
      link: '/setting/disk',
      text: 'title.disk',
    },
    {
      link: '/setting/scheduled-task',
      text: 'title.scheduledTask',
    },
    {
      link: '/setting/notification',
      text: 'title.notification',
    },
    {
      link: '/setting/spider-job',
      text: 'title.spiderJob',
    },
    {
      link: '/setting/host-credential',
      text: 'title.hostCredential',
    },
    {
      link: '/setting/console-log',
      text: 'title.consoleLog',
    },
  ];
  readonly matchOptions: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };
}
