import { Routes } from '@angular/router';
import { ThemeHeaderType } from './features/theme/models';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/theme/pages/theme-list/theme-list.component').then(
        mod => mod.ThemeListComponent
      ),
    data: { title: 'title.home', sidenav: true },
  },
  {
    path: 'theme-edit',
    loadComponent: () =>
      import('./features/theme/pages/theme-edit/theme-edit.component').then(
        mod => mod.ThemeEditComponent
      ),
    data: { title: 'title.editTheme' },
  },
  {
    path: 'api-request-config-list',
    loadComponent: () =>
      import('./features/api-request-config/page/api-request-config-list/api-request-config-list.component').then(
        mod => mod.ApiRequestConfigListComponent
      ),
    data: { title: 'title.apiRequestConfigList', sidenav: true },
  },
  {
    path: 'spider-list',
    loadComponent: () =>
      import('./features/spider/page/spider-list/spider-list.component').then(
        mod => mod.SpiderListComponent
      ),
    data: { title: 'title.spiderList', sidenav: true },
  },
  {
    path: 'spider-edit',
    loadComponent: () =>
      import('./features/spider/page/spider-edit/spider-edit.component').then(
        mod => mod.SpiderEditComponent
      ),
    data: { title: 'title.spiderEdit' },
  },
  {
    path: 'spider-edit/:spiderId',
    loadComponent: () =>
      import('./features/spider/page/spider-edit/spider-edit.component').then(
        mod => mod.SpiderEditComponent
      ),
    data: { title: 'title.spiderEdit' },
  },
  {
    path: 'spider-pagination-list',
    loadComponent: () =>
      import('./features/spider/page/spider-pagination-list/spider-pagination-list.component').then(
        mod => mod.SpiderPaginationListComponent
      ),
    data: { title: 'title.spiderPaginationList', sidenav: true },
  },
  {
    path: 'spider-pagination-edit',
    loadComponent: () =>
      import('./features/spider/page/spider-pagination-edit/spider-pagination-edit.component').then(
        mod => mod.SpiderPaginationEditComponent
      ),
    data: { title: 'title.spiderPaginationEdit' },
  },
  {
    path: 'spider-pagination-edit/:spiderPaginationId',
    loadComponent: () =>
      import('./features/spider/page/spider-pagination-edit/spider-pagination-edit.component').then(
        mod => mod.SpiderPaginationEditComponent
      ),
    data: { title: 'title.spiderPaginationEdit' },
  },
  {
    path: 'dataset-list',
    loadComponent: () =>
      import('./features/dataset/page/dataset-list/dataset-list.component').then(
        mod => mod.DatasetListComponent
      ),
    data: { title: 'title.datasetList', sidenav: true },
  },
  {
    path: 'dataset-edit',
    loadComponent: () =>
      import('./features/dataset/page/dataset-edit/dataset-edit.component').then(
        mod => mod.DatasetEditComponent
      ),
    data: { title: 'title.datasetEdit' },
  },
  {
    path: 'dataset-edit/:name',
    loadComponent: () =>
      import('./features/dataset/page/dataset-edit/dataset-edit.component').then(
        mod => mod.DatasetEditComponent
      ),
    data: { title: 'title.datasetEdit' },
  },
  {
    path: 'group-dataset-list',
    loadComponent: () =>
      import('./features/dataset/page/group-dataset-list/group-dataset-list.component').then(
        mod => mod.GroupDatasetListComponent
      ),
    data: { title: 'title.groupDataset', sidenav: true },
  },
  {
    path: 'group-dataset-edit',
    loadComponent: () =>
      import('./features/dataset/page/group-dataset-edit/group-dataset-edit.component').then(
        mod => mod.GroupDatasetEditComponent
      ),
    data: { title: 'title.groupDatasetEdit' },
  },
  {
    path: 'group-dataset-edit/:name',
    loadComponent: () =>
      import('./features/dataset/page/group-dataset-edit/group-dataset-edit.component').then(
        mod => mod.GroupDatasetEditComponent
      ),
    data: { title: 'title.groupDatasetEdit' },
  },
  {
    path: 'imageList/:name/:version',
    loadComponent: () =>
      import('./features/data-view/page/image-list-view/image-list-view.component').then(
        mod => mod.ImageListViewComponent
      ),
    data: { type: ThemeHeaderType.imageList },
  },
  {
    path: 'table/:name/:version',
    loadComponent: () =>
      import('./features/data-view/page/table-view/table-view.component').then(
        mod => mod.TableViewComponent
      ),
    data: { type: ThemeHeaderType.table },
  },
  {
    path: 'replace-value-map',
    loadComponent: () =>
      import('./features/replace-value-map/page/replace-value-map/replace-value-map.component').then(
        mod => mod.ReplaceValueMapComponent
      ),
    data: { title: 'title.replaceValueMap', sidenav: true },
  },
  {
    path: 'setting',
    loadComponent: () =>
      import('./features/setting/page/setting/setting.component').then(
        mod => mod.SettingComponent
      ),
    data: { title: 'title.setting', sidenav: true },
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/setting/page/setting-general/setting-general.component').then(
            mod => mod.SettingGeneralComponent
          ),
        data: { title: 'title.setting', subtitle: 'title.generalSetting' },
      },
      {
        path: 'database',
        loadComponent: () =>
          import('./features/setting/page/setting-database/setting-database.component').then(
            mod => mod.SettingDatabaseComponent
          ),
        data: { title: 'title.setting', subtitle: 'title.database' },
      },
      {
        path: 'disk',
        loadComponent: () =>
          import('./features/setting/page/disk-management/disk-management.component').then(
            mod => mod.DiskManagementComponent
          ),
        data: { title: 'title.setting', subtitle: 'title.disk' },
      },
      {
        path: 'scheduled-task',
        loadComponent: () =>
          import('./features/setting/page/scheduled-task/scheduled-task.component').then(
            mod => mod.ScheduledTaskComponent
          ),
        data: { title: 'title.setting', subtitle: 'title.scheduledTask' },
      },
      {
        path: 'notification',
        loadComponent: () =>
          import('./features/setting/page/notification/notification.component').then(
            mod => mod.NotificationComponent
          ),
        data: { title: 'title.setting', subtitle: 'title.notification' },
      },
      {
        path: 'spider-job',
        loadComponent: () =>
          import('./features/setting/page/spider-job/spider-job.component').then(
            mod => mod.SpiderJobComponent
          ),
        data: { title: 'title.setting', subtitle: 'title.spiderJob' },
      },
      {
        path: 'host-credential',
        loadComponent: () =>
          import('./features/setting/page/host-credential/host-credential.component').then(
            mod => mod.HostCredentialComponent
          ),
        data: { title: 'title.setting', subtitle: 'title.hostCredential' },
      },
      {
        path: 'console-log',
        loadComponent: () =>
          import('./features/setting/page/console-log/console-log.component').then(
            mod => mod.ConsoleLogComponent
          ),
        data: { title: 'title.setting', subtitle: 'title.consoleLog' },
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
