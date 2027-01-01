import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import type { NatTableUserState } from '../common/table-state.type';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import type { Order } from '../test-helpers/text-rows-host.helper';
import { GridInCell, TextRows, columns, grids, notes, orders } from '../test-helpers/text-rows-host.helper';

describe.each([
  { table: 'NatTable', isGrid: false },
  { table: 'NatGrid', isGrid: true }
])('FEATURE: Text cells of $table that are copied from another row', ({ isGrid }) => {
  let fixture: ComponentFixture<TextRows>;
  let host: TextRows;

  const CELLS = '[data-row-id] > [data-testid^="nat-table-cell-"]';

  const cells = (): HTMLElement[] => queryAll(fixture, CELLS);
  const cell = (id: string, column: string): HTMLElement =>
    queryRequired(fixture, `[data-row-id="${id}"] [data-testid="nat-table-cell-${column}"]`);
  const text = (element: Element): string => element.textContent.trim();
  const textsOf = (shown: readonly Order[]): string[] => shown.flatMap(({ id, team, total }) => [id, team, `${total} EUR`]);

  const describeCells = (table: ComponentFixture<TextRows>): object[] =>
    queryAll(table, CELLS).map(({ attributes, innerHTML, style, tagName }) => ({
      ...Object.fromEntries(Array.from(attributes, ({ name, value }) => [name, value])),
      innerHTML,
      style: style.cssText,
      tagName
    }));

  const update = async (change: () => void): Promise<void> => {
    change();
    await fixture.whenStable();
  };
  const setTeam = async (team: unknown): Promise<void> =>
    update(() => host.rows.update(([first, ...others]) => [{ ...first, team: team as string }, ...others]));

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(TextRows);
    host = fixture.componentInstance;
    host.isGrid.set(isGrid);
    await fixture.whenStable();
  });

  describe('GIVEN: a page of text', () => {
    describe('WHEN: a test of the app looks for cells through Angular', () => {
      it('THEN: it finds each of them once', () => {
        const found = fixture.debugElement.queryAll(By.css(CELLS));

        expect(found.map(({ nativeElement }) => nativeElement as HTMLElement)).toStrictEqual(cells());
      });
    });

    describe('WHEN: another table shows the same rows next to a component, so that Angular draws all of their cells', () => {
      it('THEN: both show the same text cells, and Angular has nothing in them that a copy would miss', async () => {
        const drawn = TestBed.createComponent(TextRows);

        drawn.componentInstance.isGrid.set(isGrid);
        drawn.componentInstance.columns.set([...columns, { ...notes, id: 'last' }]);
        await drawn.whenStable();

        expect(queryAll(drawn, '[data-testid="note"]')).toHaveLength(6);

        // Not the text of a callback, which has the classes of a component next to one. The comments differ.
        const describeTexts = (table: ComponentFixture<TextRows>): string[] =>
          queryAll(table, ':is([data-testid="nat-table-cell-id"], [data-testid="nat-table-cell-team"])').map(({ outerHTML }) =>
            outerHTML.replaceAll(/<!--.*?-->/g, '')
          );

        expect(describeTexts(fixture)).toStrictEqual(describeTexts(drawn));

        const nodes = drawn.debugElement.queryAll(
          By.css(':is([data-testid="nat-table-cell-id"], [data-testid="nat-table-cell-team"]):is(*, * > *)')
        );

        expect(nodes).toHaveLength(12);
        expect(nodes.every(({ listeners, providerTokens }) => !listeners.length && !providerTokens.length)).toBe(true);
      });
    });

    describe('WHEN: a column moves in front of the row header', () => {
      it('THEN: each row moves only one cell, so text that someone selected in the others stays selected', async () => {
        const row = queryRequired(fixture, '[data-row-id="order-0"][data-testid="nat-table-row"]');
        const placed: Node[] = [];
        const observer = new MutationObserver((records) => {
          placed.push(...records.flatMap(({ addedNodes }) => Array.from(addedNodes)));
        });

        observer.observe(row, { childList: true });
        await update(() => host.state.set({ columnOrder: ['team', 'id', 'total'] }));
        observer.disconnect();

        expect(cells().slice(0, 3).map(text)).toStrictEqual(['A', 'order-0', '0 EUR']);
        expect(placed).toHaveLength(1);
      });
    });

    describe('WHEN: the columns are moved, hidden and shown again', () => {
      it('THEN: the cells that stay keep their elements', async () => {
        const [id, , total] = cells();

        await update(() => host.state.set({ columnOrder: ['total', 'team', 'id'], columnVisibility: { team: false } }));
        expect(cells()[0]).toBe(total);
        expect(cells()[1]).toBe(id);

        await update(() => host.state.set({ columnOrder: ['total', 'team', 'id'], columnVisibility: {} }));
        expect(cells().slice(0, 3).map(text)).toStrictEqual(['0 EUR', 'A', 'order-0']);
        expect(cells()[0]).toBe(total);
        expect(cells()[2]).toBe(id);
        expect(
          cells()
            .slice(0, 3)
            .map((element) => element.getAttribute('aria-colindex'))
        ).toStrictEqual(isGrid ? ['1', '2', '3'] : [null, null, null]);
      });
    });

    describe('WHEN: the app marks a cell and its text changes', () => {
      it('THEN: the mark stays', async () => {
        const team = cell('order-0', 'team');

        team.classList.add('marked');
        await setTeam('C');

        expect(cell('order-0', 'team')).toBe(team);
        expect(text(team)).toBe('C');
        expect(team.classList).toContain('marked');
      });
    });

    describe('WHEN: one of its columns gets components and goes back to text', () => {
      it('THEN: they only replace its texts, and a grid keeps the focused cell', async () => {
        const [id, team] = cells();

        team.focus();
        await update(() => host.columns.set(columns.with(1, notes)));

        expect(queryAll(fixture, '[data-testid="nat-table-cell-team"] [data-testid="note"]')).toHaveLength(6);
        expect(text(cell('order-0', 'team'))).toBe('');
        expect(cell('order-0', 'team').contains(document.activeElement)).toBe(isGrid);
        expect(cell('order-0', 'team') === team).toBe(isGrid);

        await update(() => host.columns.set(columns));

        expect(queryAll(fixture, '[data-testid="note"]')).toHaveLength(0);
        expect(cells().map(text)).toStrictEqual(textsOf(host.rows()));
        expect(cells()[0]).toBe(id);
      });

      it('THEN: a grid leaves a cell alone that a script filled, and a table draws it again', async () => {
        cell('order-0', 'team').textContent = 'From a script';
        queryRequired(fixture, '[data-row-id="order-1"] [data-testid="nat-table-cell-team"] > *').textContent = 'From a script';
        await update(() => host.columns.set(columns.with(1, notes)));

        expect(['order-0', 'order-1', 'order-2'].map((id) => text(cell(id, 'team')))).toStrictEqual(
          isGrid ? ['From a script', 'From a script', ''] : ['', '', '']
        );
        expect(queryAll(fixture, '[data-testid="note"]')).toHaveLength(isGrid ? 4 : 6);
      });
    });

    describe('WHEN: its rows show components, and one more column of them comes first', () => {
      it('THEN: Angular knows the components in the order of the columns', async () => {
        await update(() => host.columns.set(columns.with(1, notes)));
        // Angular draws these rows, because nothing can be copied now.
        await update(() => host.rows.set(orders(6, 9)));
        await update(() => host.columns.set([{ ...notes, id: 'first' }, ...columns.with(1, notes)]));

        const known = fixture.debugElement.queryAll(By.css('[data-testid="note"]'));
        const shown = queryAll(fixture, '[data-testid="note"]');

        expect(known).toHaveLength(6);
        expect(known.every(({ nativeElement }, index) => nativeElement === shown[index])).toBe(true);
      });
    });

    describe('WHEN: one of its columns gets a tone and loses it again', () => {
      it('THEN: the cells show it, then only their text', async () => {
        await update(() =>
          host.columns.set(
            columns.with(1, { ...columns[1], meta: { cellTone: ({ row }) => (row.original.team === 'A' ? 'positive' : 'negative') } })
          )
        );
        expect(cell('order-0', 'team').dataset['tone']).toBe('positive');
        expect(cell('order-0', 'id').dataset['tone']).toBeUndefined();
        expect(cells().map(text)).toStrictEqual(textsOf(host.rows()));

        await setTeam('B');
        expect(cell('order-0', 'team').dataset['tone']).toBe('negative');

        await update(() => host.columns.set(columns));
        expect(cell('order-0', 'team').dataset['tone']).toBeUndefined();
        expect(cells().map(text)).toStrictEqual(textsOf(host.rows()));
      });
    });

    describe('WHEN: its columns are pinned, resized and turned around', () => {
      it('THEN: its cells are the same as those of a table that opens that way', async () => {
        const plain = { columnOrder: [], columnPinning: { start: [], end: [] }, columnSizing: {} };
        const steps: Partial<NatTableUserState>[] = [
          { ...plain, columnPinning: { start: ['total'], end: [] } },
          { ...plain, columnPinning: { start: ['total'], end: ['id'] }, columnSizing: { total: 222 } },
          { ...plain, columnOrder: ['total', 'team', 'id'], columnSizing: { team: 111 } },
          plain
        ];

        for (const state of steps) {
          await update(() => host.state.set(state));

          const opened = TestBed.createComponent(TextRows);

          opened.componentInstance.isGrid.set(isGrid);
          opened.componentInstance.state.set(state);
          await opened.whenStable();

          expect(describeCells(fixture)).toStrictEqual(describeCells(opened));
          opened.destroy();
        }
      });
    });

    describe('WHEN: a column changes its element', () => {
      it('THEN: only its cells are new', async () => {
        const [id, team] = cells();

        await update(() => host.columns.set(columns.with(0, { accessorKey: 'id', header: 'Order' })));

        expect(id.isConnected).toBe(false);
        expect(cells()[0].tagName).toBe('TD');
        expect(text(cells()[0])).toBe('order-0');
        expect(cells()[1]).toBe(team);
      });
    });
  });

  describe('GIVEN: a value that no longer fits in a text cell', () => {
    describe('WHEN: it comes and goes', () => {
      it('THEN: the cell shows each value, and its neighbor keeps its element', async () => {
        const [id, team] = cells();

        await setTeam({ toString: () => 'object' });
        expect(text(cell('order-0', 'team'))).toBe('object');
        expect(cell('order-0', 'team') === team).toBe(isGrid);
        expect(cell('order-0', 'team').classList).not.toContain('is-plain');

        await setTeam(null);
        expect(text(cell('order-0', 'team'))).toBe('');

        await setTeam('B');
        expect(text(cell('order-0', 'team'))).toBe('B');
        expect(cell('order-0', 'team').classList).toContain('is-plain');
        expect(cell('order-0', 'id')).toBe(id);
        expect(cells().map(text)).toStrictEqual(textsOf(host.rows()));
      });

      it('THEN: an empty text leaves nothing in front of a component, and comes back', async () => {
        await setTeam('');

        const { textContent } = cell('order-0', 'team');

        await update(() => host.columns.set(columns.with(1, notes)));
        expect(cell('order-0', 'team').textContent).toBe('');

        await update(() => host.columns.set(columns));
        expect(cell('order-0', 'team').textContent).toBe(textContent);
        expect(textContent).toBe(isGrid ? '  ' : '');
      });

      // A browser does this when it translates a page.
      it('THEN: the cell also shows it after its text was replaced', async () => {
        const translated = document.createElement('font');

        translated.textContent = 'Translated';
        queryRequired(fixture, '[data-row-id="order-0"] [data-testid="nat-table-cell-team"] > *').firstChild?.replaceWith(translated);
        await setTeam({ toString: () => 'object' });

        expect(text(cell('order-0', 'team'))).toContain('object');
      });
    });
  });

  describe('GIVEN: a grid of text inside a cell', () => {
    it('THEN: its cells have the spaces and the column indexes of a grid', async () => {
      await update(() => host.columns.set(columns.with(1, grids)));

      const inner = (): (string | null)[][] =>
        queryAll(
          fixture,
          '[data-row-id="order-0"] [data-testid="nat-table-cell-team"] [data-row-id="order-1"] > [data-testid^="nat-table-cell-"]'
        ).map((element) => [element.textContent, element.getAttribute('aria-colindex')]);
      const grid = fixture.debugElement.query(By.directive(GridInCell)).componentInstance as GridInCell;

      expect(inner()).toStrictEqual([
        [' order-1 ', '1'],
        [' A ', '2'],
        [' 10 EUR ', '3']
      ]);

      await update(() => grid.state.set({ columnOrder: ['total', 'team', 'id'] }));
      expect(inner()).toStrictEqual([
        [' 10 EUR ', '1'],
        [' A ', '2'],
        [' order-1 ', '3']
      ]);
    });
  });
});
