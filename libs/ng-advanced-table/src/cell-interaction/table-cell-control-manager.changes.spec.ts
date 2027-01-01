import { Component, inject, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, vi } from 'vitest';

import { queryRequired } from '../test-helpers/table-dom.helper';
import { NAT_TABLE_CELL_SELECTOR, NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE } from './cell-interaction.const';
import { NatTableCellControlManager } from './table-cell-control-manager.service';
import { natTableCellControlPreparation } from './utils/cell-control-preparation.util';

@Component({ selector: 'nat-grid', template: '', providers: [NatTableCellControlManager] })
class BareGrid {
  public constructor() {
    inject(NatTableCellControlManager).startCellControlPreparation();
  }
}

@Component({
  selector: 'test-bare-grid-host',
  imports: [BareGrid],
  template: '<nat-grid data-testid="grid" />'
})
class BareGridHost {}

const element = (name: string, ...children: readonly Node[]): HTMLElement => {
  const created = document.createElement(name);

  created.append(...children);

  return created;
};

const button = (): HTMLElement => element('button');

const row = (...cells: readonly Node[]): HTMLElement => element('div', ...cells);

const cell = (...children: readonly Node[]): HTMLElement => {
  const created = element('div', ...children);

  created.setAttribute('natTableCellInteraction', '');

  return created;
};

const isPrepared = (control: HTMLElement): boolean =>
  control.hasAttribute(NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE) && control.tabIndex === -1;

/** The same numbers in every run. */
const createRandom = (): ((limit: number) => number) => {
  let seed = 7;

  return (limit) => {
    seed = (seed * 48_271) % 2_147_483_647;

    return seed % limit;
  };
};

describe('FEATURE: Controls stay prepared while the rows and cells of a grid change', () => {
  const setup = async (...content: readonly Node[]): Promise<HTMLElement> => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

    const fixture = TestBed.createComponent(BareGridHost);
    const grid = queryRequired<HTMLElement>(fixture, '[data-testid="grid"]');

    grid.append(...content);
    await fixture.whenStable();

    return grid;
  };

  /** Mutation observers run as a microtask, and so does the grid's answer to its own changes. */
  const settle = async (): Promise<void> =>
    new Promise((resolve) => {
      setTimeout(resolve);
    });

  const countCellSearches = (): (() => number) => {
    const search = vi.spyOn(Element.prototype, 'querySelectorAll');

    return () => search.mock.calls.filter(([selector]) => selector === NAT_TABLE_CELL_SELECTOR).length;
  };

  afterEach(() => vi.restoreAllMocks());

  it('WHEN: a cell arrives before its control does, THEN: the control is looked up once', async () => {
    const first = row();
    const grid = await setup(first);
    const prepare = vi.spyOn(natTableCellControlPreparation, 'prepare');
    const control = button();
    const added = cell();

    first.append(added);
    added.append(control);
    grid.append(first);
    await settle();

    expect(isPrepared(control)).toBe(true);
    // The second call answers to the `tabindex` that the first one set.
    expect(prepare.mock.calls).toStrictEqual([[control], [control]]);
  });

  it('WHEN: the cells of a row change places, THEN: none of them is searched again', async () => {
    const cells = [cell(button()), cell(button()), cell(button())];
    const only = row(...cells);

    await setup(only);

    const searches = countCellSearches();

    only.append(...cells.toReversed());
    await settle();

    expect(searches()).toBe(0);
  });

  it('WHEN: nested content is built from the outside in, THEN: only its root is searched', async () => {
    const target = cell();
    const controls = [button(), button(), button()];

    await setup(row(target));

    const prepare = vi.spyOn(natTableCellControlPreparation, 'prepare');
    let parent = target;

    for (const control of controls) {
      const level = element('span');

      parent.append(level);
      level.append(control);
      parent = level;
    }

    await settle();

    expect(controls.filter((control) => !isPrepared(control))).toStrictEqual([]);
    // Each control once, and once more for the `tabindex` that this set.
    expect(prepare).toHaveBeenCalledTimes(6);
  });

  it('WHEN: a control arrives in a cell that leaves the grid, THEN: the control stays as it is', async () => {
    const leaving = cell();
    const control = button();

    await setup(row(leaving));
    leaving.append(control);
    leaving.remove();
    await settle();

    expect(isPrepared(control)).toBe(false);
    expect(control.tabIndex).toBe(0);
  });

  it('WHEN: a row moves and gets a new cell, THEN: the control of that cell is prepared', async () => {
    const moved = row(cell(button()));
    const grid = await setup(moved, row(cell(button())));
    const control = button();

    grid.append(moved);
    moved.append(cell(control));
    await settle();

    expect(isPrepared(control)).toBe(true);
  });

  it('WHEN: a cell moves and gets another control, THEN: that control is prepared', async () => {
    const moved = cell(button());
    const grid = await setup(row(moved), row());
    const control = button();

    grid.lastElementChild?.append(moved);
    moved.append(control);
    await settle();

    expect(isPrepared(control)).toBe(true);
  });

  it('WHEN: a table inside a cell gets a cell, THEN: the outer grid leaves its control alone', async () => {
    const inner = element('nat-grid');
    const outerControl = button();
    const innerControl = button();

    await setup(row(cell(inner)));
    inner.append(row(cell(innerControl)));
    inner.before(outerControl);
    await settle();

    expect(isPrepared(outerControl)).toBe(true);
    expect(isPrepared(innerControl)).toBe(false);
  });

  it('WHEN: rows, cells and controls come, go and move at random, THEN: each control in the grid is prepared', async () => {
    const random = createRandom();
    const rows = [row(), row(), row()];
    const cells: HTMLElement[] = [];
    const controls: HTMLElement[] = [];
    const grid = await setup(...rows);
    const pick = (from: readonly HTMLElement[]): HTMLElement => from[random(from.length)];

    // Unlike a browser, jsdom does not report changes inside an element that was just removed.
    const pickShown = (from: readonly HTMLElement[]): HTMLElement => {
      const shown = from.filter((candidate) => grid.contains(candidate));

      return shown.length ? pick(shown) : element('div');
    };

    let checked = 0;

    const actions: readonly (() => void)[] = [
      (): void => {
        controls.push(button());
        cells.push(cell(controls[controls.length - 1]));
        pickShown(rows).append(cells[cells.length - 1]);
      },
      (): void => {
        controls.push(button());
        pickShown(cells).append(element('span', controls[controls.length - 1]));
      },
      (): void => pickShown(rows).prepend(pick(cells)),
      (): void => pickShown(cells).append(pick(controls)),
      (): void => grid.prepend(pick(rows)),
      (): void => pick(rows).remove(),
      (): void => pick(cells).remove(),
      (): void => grid.append(...rows)
    ];

    actions[0]();

    for (let step = 0; step < 300; step++) {
      for (let count = random(4); count >= 0; count--) actions[random(actions.length)]();

      await settle();

      const shown = controls.filter((control) => grid.contains(control));

      checked += shown.length;
      expect(shown.filter((control) => !isPrepared(control))).toStrictEqual([]);
    }

    expect(checked).toBeGreaterThan(1000);
  });
});
