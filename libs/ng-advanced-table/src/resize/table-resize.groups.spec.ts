import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import type { Row } from '../test-helpers/table-data.helper';
import { queryRequired } from '../test-helpers/table-dom.helper';
import { createTableHostFixture, getInternalStore } from '../test-helpers/table-hosts.helper';
import type { RecreateHostOptions, TableHost } from '../test-helpers/table-hosts.helper';

type Limits = { readonly size?: number; readonly minSize?: number; readonly maxSize?: number };

const column = (id: string, limits: Limits = {}): ColumnDef<Row, unknown> => ({ id, header: id, accessorFn: () => id, ...limits });

const group = (id: string, columns: ColumnDef<Row, unknown>[]): ColumnDef<Row, unknown> => ({ id, header: id, columns });

class GroupResizePage {
  private constructor(
    private readonly fixture: ComponentFixture<TableHost>,
    private readonly host: TableHost
  ) {}

  public static async open(options: RecreateHostOptions, viewportWidth = 0): Promise<GroupResizePage> {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

    const { fixture, host } = await createTableHostFixture({ enableColumnResizing: true, initialState: {}, ...options });
    const page = new GroupResizePage(fixture, host);

    getInternalStore(fixture).regionViewportWidth.set(viewportWidth);
    await fixture.whenStable();

    return page;
  }

  private readonly find = (testId: string): HTMLElement => queryRequired(this.fixture, `[data-testid="${testId}"]`);

  public readonly announcement = (): string => this.find('nat-table-live-region').textContent.trim();

  public readonly widths = (): Record<string, number> => getInternalStore(this.fixture).resolvedColumnWidths();

  public readonly sizing = (): unknown => this.host.columnSizingEvents.at(-1);

  public readonly guide = (): string => this.find('nat-table-resize-guide').style.transform;

  /** Leaves the pointer down until `drop`. */
  public readonly drag = async (id: string, distance: number): Promise<void> => {
    this.find(`nat-table-resize-handle-${id}`).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 500 }));
    await this.fixture.whenStable();
    await this.move(distance);
  };

  /** Waits for a frame, because TanStack applies at most one move per frame. */
  public readonly move = async (distance: number): Promise<void> => {
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 500 + distance }));
    await new Promise(requestAnimationFrame);
    await this.fixture.whenStable();
  };

  public readonly drop = async (distance: number): Promise<void> => {
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 500 + distance }));
    await this.fixture.whenStable();
  };

  public readonly press = async (id: string, key: string): Promise<void> => {
    this.find(`nat-table-header-${id}`).dispatchEvent(new KeyboardEvent('keydown', { key, altKey: true, bubbles: true }));
    await this.fixture.whenStable();
  };
}

describe('FEATURE: Resizing a column group', () => {
  describe('GIVEN: a grid that fills 556 pixels, with a group of two columns without a size', () => {
    const columns = [group('both', [column('a'), column('b')]), column('c'), column('d')];

    describe('WHEN: the handle of the group is dragged 60 pixels', () => {
      it('THEN: the group ends where the pointer stopped, and that width is announced', async () => {
        const page = await GroupResizePage.open({ columns }, 556);

        expect(page.widths()).toStrictEqual({ a: 139, b: 139, c: 139, d: 139 });

        await page.drag('both', 60);

        expect(page.guide()).toBe('translateX(60px)');

        await page.drop(60);

        expect(page.widths()).toStrictEqual({ a: 169, b: 169, c: 109, d: 109 });
        expect(page.announcement()).toBe('both column width 338 pixels.');
      });

      it('THEN: the reported state has widths for the columns only', async () => {
        const page = await GroupResizePage.open({ columns }, 556);

        await page.drag('both', 60);
        await page.drop(60);

        expect(page.sizing()).toStrictEqual({ a: 169, b: 169 });
      });
    });

    describe('WHEN: the handle is dragged to the left in a right-to-left grid', () => {
      it('THEN: the group gets wider', async () => {
        const page = await GroupResizePage.open({ columns, direction: 'rtl' }, 556);

        await page.drag('both', -60);

        expect(page.guide()).toBe('translateX(-60px)');

        await page.drop(-60);

        expect(page.widths()).toStrictEqual({ a: 169, b: 169, c: 109, d: 109 });
      });
    });

    describe('WHEN: a column of the group is hidden', () => {
      it('THEN: only the visible column changes', async () => {
        const page = await GroupResizePage.open({ columns, initialState: { columnVisibility: { b: false } } }, 600);

        await page.drag('both', 60);
        await page.drop(60);

        expect(page.widths()).toStrictEqual({ a: 260, c: 170, d: 170 });
        expect(page.sizing()).toStrictEqual({ a: 260 });
      });
    });

    describe('WHEN: the handle is dragged further than the other columns can shrink', () => {
      it('THEN: the group stops there, and the maximum is announced', async () => {
        const page = await GroupResizePage.open({ columns }, 556);

        await page.drag('both', 1000);

        expect(page.guide()).toBe('translateX(182px)');

        await page.drop(1000);

        expect(page.widths()).toStrictEqual({ a: 230, b: 230, c: 48, d: 48 });
        expect(page.announcement()).toBe('both column width 460 pixels (maximum).');
      });
    });

    describe('WHEN: the columns resize during the drag, which goes too far and comes back', () => {
      it('THEN: the group follows the pointer, stops at the maximum, and only the final width is announced', async () => {
        const page = await GroupResizePage.open({ columns, columnResizeMode: 'onChange' }, 556);

        await page.drag('both', 60);

        expect(page.widths()).toStrictEqual({ a: 169, b: 169, c: 109, d: 109 });

        await page.move(1000);

        expect(page.widths()).toStrictEqual({ a: 230, b: 230, c: 48, d: 48 });

        await page.move(1200);

        expect(page.widths()).toStrictEqual({ a: 230, b: 230, c: 48, d: 48 });

        await page.move(100);

        expect(page.widths()).toStrictEqual({ a: 189, b: 189, c: 89, d: 89 });
        expect(page.announcement()).toBe('');

        await page.move(1000);
        await page.drop(1000);

        expect(page.widths()).toStrictEqual({ a: 230, b: 230, c: 48, d: 48 });
        expect(page.sizing()).toStrictEqual({ a: 230, b: 230 });
        expect(page.announcement()).toBe('both column width 460 pixels (maximum).');
      });
    });

    describe('WHEN: Alt and an arrow key are pressed on the header of the group', () => {
      it('THEN: its columns share the step, and the width of the group is announced', async () => {
        const page = await GroupResizePage.open({ columns }, 556);

        await page.press('both', 'ArrowRight');

        expect(page.sizing()).toStrictEqual({ a: 143, b: 143 });
        expect(page.announcement()).toBe('both column width 286 pixels.');

        await page.press('both', 'Home');

        expect(page.sizing()).toStrictEqual({ a: 48, b: 48 });
        expect(page.announcement()).toBe('both column width 96 pixels (minimum).');
      });
    });
  });

  describe('GIVEN: a grid that fills 556 pixels, where only the group can be resized', () => {
    describe('WHEN: the handle of the group is dragged', () => {
      it('THEN: the group ends where the pointer stopped, and the other columns make room', async () => {
        const columns = [{ ...group('both', [column('a'), column('b')]), enableResizing: true }, column('c'), column('d')];
        const page = await GroupResizePage.open({ columns, enableColumnResizing: false }, 556);

        await page.drag('both', 60);
        await page.drop(60);

        expect(page.widths()).toStrictEqual({ a: 169, b: 169, c: 109, d: 109 });
      });
    });
  });

  describe('GIVEN: a fixed grid with a group of columns of 100, 200 and 100 pixels', () => {
    const open = async (...limits: Limits[]): Promise<GroupResizePage> =>
      GroupResizePage.open({
        columnSizingMode: 'fixed',
        columns: [
          group('all', [
            column('a', { size: 100, ...limits.at(0) }),
            group('inner', [column('b', { size: 200, ...limits.at(1) }), column('c', { size: 100, ...limits.at(2) })])
          ]),
          column('d', { size: 100 })
        ]
      });

    describe('WHEN: the handle of the group is dragged', () => {
      it('THEN: its columns keep their proportions', async () => {
        const page = await open();

        await page.drag('all', 100);
        await page.drop(100);

        expect(page.widths()).toStrictEqual({ a: 125, b: 250, c: 125, d: 100 });
        expect(page.sizing()).toStrictEqual({ a: 125, b: 250, c: 125 });
        expect(page.announcement()).toBe('all column width 500 pixels.');
      });
    });

    describe('WHEN: a column reaches its maximum', () => {
      it('THEN: the others take the rest', async () => {
        const page = await open({}, { maxSize: 220 });

        await page.drag('all', 100);
        await page.drop(100);

        expect(page.widths()).toStrictEqual({ a: 140, b: 220, c: 140, d: 100 });
        expect(page.announcement()).toBe('all column width 500 pixels.');
      });
    });

    describe('WHEN: a column reaches its minimum', () => {
      it('THEN: the others give the rest', async () => {
        const page = await open({}, {}, { minSize: 90 });

        await page.drag('all', -100);
        await page.drop(-100);

        expect(page.widths()).toStrictEqual({ a: 70, b: 140, c: 90, d: 100 });
        expect(page.announcement()).toBe('all column width 300 pixels.');
      });
    });
  });

  describe('GIVEN: a group with one of its columns pinned to the start', () => {
    const options: RecreateHostOptions = {
      columnSizingMode: 'fixed',
      columns: [column('a', { size: 100 }), group('both', [column('b', { size: 100 }), column('c', { size: 100 })])],
      initialState: { columnPinning: { start: ['b'], end: [] } }
    };

    describe('WHEN: the handle above the pinned column is dragged', () => {
      it('THEN: only that part of the group changes', async () => {
        const page = await GroupResizePage.open(options);

        await page.drag('both', 40);
        await page.drop(40);

        expect(page.widths()).toStrictEqual({ a: 100, b: 140, c: 100 });
        expect(page.announcement()).toBe('both column width 140 pixels.');
      });
    });

    describe('WHEN: Alt and an arrow key are pressed on the header above the pinned column', () => {
      it('THEN: only that part of the group changes', async () => {
        const page = await GroupResizePage.open(options);

        await page.press('both', 'ArrowRight');

        expect(page.widths()).toStrictEqual({ a: 100, b: 108, c: 100 });
        expect(page.announcement()).toBe('both column width 108 pixels.');
      });
    });
  });
});
