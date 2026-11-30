import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import {
  provideScrollRestoration,
  RESTORE_SCROLL_STATE,
} from './scroll-restoration.service';

@Component({ template: '' })
class EmptyComponent {}

async function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'list', component: EmptyComponent },
        { path: 'edit', component: EmptyComponent },
      ]),
      provideScrollRestoration(),
    ],
  });
  const router = TestBed.inject(Router);
  // jsdom 不會實際捲動，以 scrollY 變數模擬
  let scrollY = 0;
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scrollY);
  const scrollTo = vi
    .spyOn(window, 'scrollTo')
    .mockImplementation((options?: ScrollToOptions | number) => {
      if (typeof options === 'object') scrollY = options.top ?? 0;
    });
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => {
    cb(0);
    return 0;
  });
  await router.navigateByUrl('/list');
  return {
    router,
    scrollTo,
    setScroll: (value: number) => (scrollY = value),
  };
}

afterEach(() => vi.restoreAllMocks());

it('帶 RESTORE_SCROLL_STATE 返回時還原離開前的捲動位置', async () => {
  const { router, scrollTo, setScroll } = await setup();
  setScroll(500);
  await router.navigateByUrl('/edit');
  setScroll(0);
  scrollTo.mockClear();

  await router.navigate(['list'], { state: RESTORE_SCROLL_STATE });

  expect(scrollTo).toHaveBeenCalledWith({ top: 500, behavior: 'instant' });
  expect(window.scrollY).toBe(500);
});

it('一般導頁不還原捲動位置', async () => {
  const { router, scrollTo, setScroll } = await setup();
  setScroll(500);
  await router.navigateByUrl('/edit');
  scrollTo.mockClear();

  await router.navigate(['list']);

  expect(scrollTo).not.toHaveBeenCalledWith({ top: 500, behavior: 'instant' });
});
