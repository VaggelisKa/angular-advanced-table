import { ErrorHandler, provideZonelessChangeDetection } from '@angular/core';
import type { Type } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import {
  getByTestId,
  getHeaderActionsMenuButton,
  getOpenMenuItem,
  getOpenPinMenu,
  queryByTestId
} from '../../test-helpers/table-dom.helper';
import { SortOnlyHeaderActionsHost } from '../../test-helpers/table-header-hosts-sort-actions.helper';
import { TableHost } from '../../test-helpers/table-hosts.helper';
import { NatTableHeaderMenu } from './table-header-menu';
import { NatTableHeaderMenuLoader } from './table-header-menu-loader.service';

/** A download that ends when the test says so. */
class ControlledLoader implements Pick<NatTableHeaderMenuLoader, 'load' | 'loaded' | 'prefetch'> {
  public loaded: Type<NatTableHeaderMenu> | null = null;
  public prefetches = 0;
  public readonly downloads: PromiseWithResolvers<Type<NatTableHeaderMenu>>[] = [];

  public async load(): Promise<Type<NatTableHeaderMenu>> {
    const download = Promise.withResolvers<Type<NatTableHeaderMenu>>();

    this.downloads.push(download);

    return download.promise;
  }

  public prefetch(): void {
    this.prefetches++;
  }

  public finish(): void {
    this.loaded = NatTableHeaderMenu;
    this.downloads.at(-1)?.resolve(NatTableHeaderMenu);
  }

  public fail(error: Error): void {
    this.downloads.at(-1)?.reject(error);
  }
}

describe('FEATURE: Downloading the column menu on demand', () => {
  let loader: ControlledLoader;
  let errors: unknown[];

  const setUp = async <THost>(host: Type<THost>): Promise<ComponentFixture<THost>> => {
    const fixture = TestBed.createComponent(host);

    await fixture.whenStable();

    return fixture;
  };

  const press = (button: HTMLElement): void => {
    button.focus();
    button.click();
  };

  beforeEach(() => {
    loader = new ControlledLoader();
    errors = [];
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: NatTableHeaderMenuLoader, useValue: loader },
        { provide: ErrorHandler, useValue: { handleError: (error: unknown): number => errors.push(error) } }
      ],
      rethrowApplicationErrors: false
    });
  });

  describe('GIVEN: a table without a column menu', () => {
    describe('WHEN: it renders', () => {
      it('THEN: it never asks for the menu', async () => {
        await setUp(SortOnlyHeaderActionsHost);

        expect(getByTestId('nat-table-header-sort-name')).toBeTruthy();
        expect(queryByTestId('nat-table-header-actions-menu-name')).toBeNull();
        expect(loader.prefetches).toBe(0);
        expect(loader.downloads).toHaveLength(0);
      });
    });
  });

  describe('GIVEN: a table with a column menu that is not downloaded yet', () => {
    describe('WHEN: it renders', () => {
      it('THEN: it asks for the menu ahead of time', async () => {
        await setUp(TableHost);

        expect(loader.prefetches).toBeGreaterThan(0);
        expect(loader.downloads).toHaveLength(0);
      });
    });

    describe('WHEN: the menu button is pressed', () => {
      it('THEN: the menu opens after the download, and the app is stable only then', async () => {
        const fixture = await setUp(TableHost);
        const button = getHeaderActionsMenuButton(fixture, 'name');

        press(button);

        expect(loader.downloads).toHaveLength(1);
        expect(fixture.isStable()).toBe(false);
        expect(getOpenPinMenu()).toBeNull();
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(button.hasAttribute('aria-controls')).toBe(false);

        loader.finish();
        await fixture.whenStable();

        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement).toBe(getOpenMenuItem('left'));
      });
    });

    describe('WHEN: focus moves on during the download', () => {
      it('THEN: the menu stays closed and does not take the focus', async () => {
        const fixture = await setUp(TableHost);

        press(getHeaderActionsMenuButton(fixture, 'name'));

        const next = getHeaderActionsMenuButton(fixture, 'region');

        next.focus();
        loader.finish();
        await fixture.whenStable();

        expect(getOpenPinMenu()).toBeNull();
        expect(document.activeElement).toBe(next);
      });
    });

    describe('WHEN: Escape is pressed during the download', () => {
      it('THEN: it cancels the opening first, and the next Escape returns focus to the header cell', async () => {
        const fixture = await setUp(TableHost);
        const button = getHeaderActionsMenuButton(fixture, 'name');
        const pressEscape = (): boolean =>
          button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

        press(button);
        pressEscape();

        expect(document.activeElement).toBe(button);

        pressEscape();

        expect(document.activeElement).toBe(getByTestId('nat-table-header-name'));

        loader.finish();
        await fixture.whenStable();

        expect(getOpenPinMenu()).toBeNull();
      });
    });

    describe('WHEN: the button is pressed twice during the download', () => {
      it('THEN: one menu opens', async () => {
        const fixture = await setUp(TableHost);
        const button = getHeaderActionsMenuButton(fixture, 'name');

        press(button);
        press(button);
        loader.downloads.forEach(({ resolve }) => resolve(NatTableHeaderMenu));
        loader.finish();
        await fixture.whenStable();

        expect(document.querySelectorAll('[data-testid="nat-table-header-menu-name"]')).toHaveLength(1);
        expect(button.getAttribute('aria-expanded')).toBe('true');
      });
    });

    describe('WHEN: the table goes away during the download', () => {
      it('THEN: nothing opens and nothing fails', async () => {
        const fixture = await setUp(TableHost);

        // Without focus on the button, removing it does not count as moving on.
        getHeaderActionsMenuButton(fixture, 'name').click();
        fixture.destroy();
        loader.finish();
        await new Promise((resolve) => {
          setTimeout(resolve);
        });

        expect(getOpenPinMenu()).toBeNull();
        expect(errors).toStrictEqual([]);
      });
    });

    describe('WHEN: the download fails', () => {
      it('THEN: it reports the error, and the next press tries again', async () => {
        const fixture = await setUp(TableHost);
        const button = getHeaderActionsMenuButton(fixture, 'name');
        const error = new Error('Offline');

        press(button);
        loader.fail(error);
        await fixture.whenStable();

        expect(errors).toStrictEqual([error]);
        expect(getOpenPinMenu()).toBeNull();
        expect(button.getAttribute('aria-expanded')).toBe('false');

        press(button);
        loader.finish();
        await fixture.whenStable();

        expect(loader.downloads).toHaveLength(2);
        expect(document.activeElement).toBe(getOpenMenuItem('left'));
      });
    });
  });
});

describe('FEATURE: The column menu loader', () => {
  let loader: NatTableHeaderMenuLoader;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    loader = TestBed.inject(NatTableHeaderMenuLoader);
  });

  describe('GIVEN: nothing is downloaded yet', () => {
    describe('WHEN: the menu is prefetched', () => {
      it('THEN: it is ready once the browser had idle time', async () => {
        loader.prefetch();
        loader.prefetch();

        expect(loader.loaded).toBeNull();
        await vi.waitFor(() => expect(loader.loaded).toBe(NatTableHeaderMenu));
      });
    });

    describe('WHEN: prefetching fails', () => {
      it('THEN: it stays quiet, and an opening can still load the menu', async () => {
        const load = vi.spyOn(loader, 'load').mockRejectedValueOnce(new Error('Offline'));

        loader.prefetch();
        await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1));

        expect(loader.loaded).toBeNull();
        await expect(loader.load()).resolves.toBe(NatTableHeaderMenu);
      });
    });
  });
});
