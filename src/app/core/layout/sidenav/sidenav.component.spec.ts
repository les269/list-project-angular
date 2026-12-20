import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterOutlet } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService } from '@ngx-translate/core';
import {
  ThemeDataset,
  ThemeHeader,
  ThemeHeaderType,
} from '../../../features/theme/models';
import { LayoutStore } from '../../stores/layout.store';
import { SidenavComponent } from './sidenav.component';

@Component({ template: '' })
class TestPage {}

@Component({
  imports: [SidenavComponent, RouterOutlet],
  template: '<app-sidenav /><router-outlet />',
})
class TestLayout {}

async function setup(url: string, datasets: ThemeDataset[] = []) {
  const theme: ThemeHeader = {
    name: 'samples',
    version: '1',
    title: '表格主題',
    type: ThemeHeaderType.table,
    seq: 1,
  };
  const other: ThemeHeader = { ...theme, name: 'others', title: '其他主題' };
  const openSidenav = signal(true);
  await TestBed.configureTestingModule({
    providers: [
      provideTranslateService(),
      provideRouter([
        {
          path: '',
          component: TestLayout,
          children: [
            { path: '', component: TestPage },
            { path: 'setting/disk', component: TestPage },
            { path: 'table/:name/:version', component: TestPage },
          ],
        },
      ]),
      {
        provide: LayoutStore,
        useValue: {
          openSidenav,
          visibleList: signal({ imageList: [], table: [theme, other] }),
          getDatasetsByHeader: () => datasets,
          getQueryParamsByHeader: (_: ThemeHeader, dataset = 1) => ({
            page: 1,
            searchValue: '',
            dataset,
          }),
          toggleSidenav: () => openSidenav.update(open => !open),
        },
      },
    ],
  }).compileComponents();
  const harness = await RouterTestingHarness.create(url);
  await harness.fixture.whenStable();
  const element = harness.routeNativeElement!;
  return { harness, element, openSidenav };
}

const datasets: ThemeDataset[] = [
  { seq: 1, label: 'ALL', datasetList: ['a', 'b'], isDefault: true },
  { seq: 2, label: 'A', datasetList: ['a'], isDefault: false },
];
const getMenu = () => document.querySelector<HTMLElement>('.dataset-menu');

describe('Sidenav 導覽選取狀態', () => {
  it('進入設定子頁時標示設定，回首頁後只標示首頁', async () => {
    const { harness, element } = await setup('/setting/disk');
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/');
    expect(element.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    expect(
      element.querySelector('[aria-current="page"]')?.textContent
    ).toContain('title.setting');

    await harness.navigateByUrl('/');
    await harness.fixture.whenStable();
    expect(element.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    expect(
      element.querySelector('[aria-current="page"]')?.textContent
    ).toContain('title.home');
  });

  it('變更篩選與頁碼時仍標示目前主題，切換版本後不誤標示', async () => {
    const { harness, element } = await setup(
      '/table/samples/1?page=3&searchValue=filtered#results'
    );
    expect(element.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    expect(
      element.querySelector('[aria-current="page"]')?.textContent
    ).toContain('表格主題');

    await harness.navigateByUrl('/table/samples/2?page=3');
    await harness.fixture.whenStable();
    expect(element.querySelector('[aria-current="page"]')).toBeNull();
  });
});

describe('Sidenav 資料集選單', () => {
  afterEach(() => vi.useRealTimers());

  it('點擊按鈕開啟選單，項目為帶有 dataset 參數的連結並標示目前資料集', async () => {
    const { harness, element } = await setup(
      '/table/samples/1?dataset=2',
      datasets
    );
    const toggle = element.querySelector<HTMLElement>('.dataset-toggle')!;
    toggle.click();
    await harness.fixture.whenStable();

    const links = [...getMenu()!.querySelectorAll('a')];
    expect(links.map(x => x.textContent?.trim())).toEqual(['ALL', 'A']);
    expect(links.map(x => x.getAttribute('href'))).toEqual([
      '/table/samples/1?page=1&searchValue=&dataset=1',
      '/table/samples/1?page=1&searchValue=&dataset=2',
    ]);
    expect(links[0].getAttribute('aria-current')).toBeNull();
    expect(links[1].getAttribute('aria-current')).toBe('true');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    toggle.click();
    await harness.fixture.whenStable();
    expect(getMenu()).toBeNull();
  });

  it('選擇資料集後關閉選單與側邊欄', async () => {
    const { harness, element, openSidenav } = await setup('/', datasets);
    element.querySelector<HTMLElement>('.dataset-toggle')!.click();
    await harness.fixture.whenStable();
    getMenu()!.querySelectorAll('a')[1].click();
    await harness.fixture.whenStable();

    expect(openSidenav()).toBe(false);
    expect(getMenu()).toBeNull();
  });

  it('Escape 先關閉選單並還原焦點，再次按下才關閉側邊欄', async () => {
    const { harness, element, openSidenav } = await setup('/', datasets);
    const toggle = element.querySelector<HTMLElement>('.dataset-toggle')!;
    toggle.click();
    await harness.fixture.whenStable();
    const escape = () =>
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
    expect(getMenu()!.contains(document.activeElement)).toBe(true);
    escape();
    await harness.fixture.whenStable();
    expect(getMenu()).toBeNull();
    expect(openSidenav()).toBe(true);
    expect(document.activeElement).toBe(toggle);

    escape();
    expect(openSidenav()).toBe(false);
  });

  it('滑鼠 hover 開啟選單，移入選單時保留，離開後關閉', async () => {
    const { harness, element } = await setup('/', datasets);
    vi.useFakeTimers();
    const fire = (target: Element, type: string, pointerType = 'mouse') => {
      const event = new Event(type);
      Object.defineProperty(event, 'pointerType', { value: pointerType });
      target.dispatchEvent(event);
    };
    const wait = (ms: number) => {
      vi.advanceTimersByTime(ms);
      harness.fixture.detectChanges();
    };
    const row = element.querySelector('.theme-row')!;

    fire(row, 'pointerenter', 'touch');
    wait(1000);
    expect(getMenu()).toBeNull();

    fire(row, 'pointerenter');
    wait(1000);
    expect(getMenu()).not.toBeNull();

    fire(row, 'pointerleave');
    fire(getMenu()!, 'pointerenter');
    wait(1000);
    expect(getMenu()).not.toBeNull();

    fire(getMenu()!, 'pointerleave');
    wait(1000);
    expect(getMenu()).toBeNull();
  });

  it('由一個主題直接切換到另一個主題時，只顯示後者的選單並移動焦點', async () => {
    const { harness, element } = await setup('/', datasets);
    const toggles = element.querySelectorAll<HTMLElement>('.dataset-toggle');
    toggles[0].click();
    await harness.fixture.whenStable();
    toggles[1].click();
    await harness.fixture.whenStable();

    expect(document.querySelectorAll('.dataset-menu')).toHaveLength(1);
    expect(getMenu()!.querySelector('a')?.getAttribute('href')).toContain(
      '/table/others/1'
    );
    expect(getMenu()!.contains(document.activeElement)).toBe(true);
  });

  it('只有一個資料集時不顯示選單按鈕', async () => {
    const { element } = await setup('/', datasets.slice(0, 1));
    expect(element.querySelector('.dataset-toggle')).toBeNull();
  });
});
