import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ContentHost, custom, doneColumn, idColumn, owner, ownerColumn } from '../test-helpers/static-content-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

describe('FEATURE: Work per static row with component cells', () => {
  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: a component between two plain fields', () => {
    describe('WHEN: the table opens and its records are replaced in reverse order', () => {
      it('THEN: each row styles only cells that need it and reads each plain value once per replacement', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(ContentHost);
        const host = fixture.componentInstance;
        const rows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
        const buttons = (): HTMLElement[] => queryAll(fixture, '[data-testid="owner"]');

        const remove = vi.spyOn(Element.prototype, 'removeAttribute');

        host.sizing.set('fixed');
        host.columns.set([idColumn, custom(ownerColumn, owner), doneColumn]);
        host.rows.set(Array.from({ length: 80 }, (_, done) => ({ id: String(done), done, owner: { name: `user${done}` } })));
        await fixture.whenStable();

        const mounted = rows();
        const controls = buttons();
        const sample = host.table().table.getRowModel().rows[0];
        const read = vi.spyOn(Object.getPrototypeOf(sample) as typeof sample, 'getValue');

        expect(controls).toHaveLength(80);
        expect.soft(remove).not.toHaveBeenCalledWith('data-nat-row-activation');
        host.rows.update((records) => records.toReversed().map((record) => ({ ...record, done: record.done + 1 })));
        await fixture.whenStable();

        expect(read).toHaveBeenCalledTimes(mounted.length * 2);
        expect(rows().every((row, i) => row === mounted.at(-1 - i))).toBe(true);
        expect(buttons().every((button, i) => button === controls.at(-1 - i))).toBe(true);
        expect(queryAll(fixture, '[data-testid="nat-table-cell-done"]').map((node) => node.textContent)).toStrictEqual(
          host.rows().map(({ done }) => String(done))
        );
      });
    });
  });
});

describe('FEATURE: Plain cells beside mounted components', () => {
  describe('GIVEN: a row header, plain fields and a component', () => {
    describe('WHEN: the table changes columns, order, pinning and the kinds of neighboring cells', () => {
      it('THEN: keeps the component, header and current values in column order', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(ContentHost);
        const host = fixture.componentInstance;
        const id = { ...idColumn, size: 100, meta: { rowHeader: true } };
        const person = custom(ownerColumn, owner);
        const extra = { ...doneColumn, id: 'later' };
        const nodes = (name: string): HTMLElement[] => queryAll(fixture, `[data-testid="${name}"]`);
        const fields = (): string[] => Array.from(nodes('nat-table-row')[0].children, (cell) => cell.textContent.trim());

        host.columns.set([id, person, doneColumn]);
        host.sizing.set('fixed');
        await fixture.whenStable();

        const [control] = nodes('owner');
        const [header] = nodes('nat-table-cell-id');

        control.click();
        control.focus();
        await fixture.whenStable();
        expect(fields()).toStrictEqual(['a', 'Ann/1', '1']);

        host.columns.set([extra, person, doneColumn, id]);
        host.state.set({ columnPinning: { start: ['done'], end: [] } });
        await fixture.whenStable();
        expect(fields()).toStrictEqual(['1', '1', 'Ann/1', 'a']);
        expect(nodes('nat-table-cell-done')[0].style.insetInlineStart).toBe('0px');

        host.templated.set(true);
        host.state.set({ columnVisibility: { later: false }, columnPinning: { start: [], end: [] } });
        await fixture.whenStable();
        expect(fields()).toStrictEqual(['Ann/1', 'template 1', 'a']);
        expect(nodes('nat-table-cell-done')[0].style.insetInlineStart).toBe('');

        host.state.set({ columnOrder: ['id', 'later', 'done', 'owner'], columnVisibility: {} });
        host.templated.set(false);
        host.rows.update(([first, second]) => [{ ...first, done: 12 }, second]);
        await fixture.whenStable();
        expect(fields()).toStrictEqual(['a', '12', '12', 'Ann/1']);
        expect(nodes('nat-table-cell-id')[0]).toBe(header);
        expect(header.tagName).toBe('TH');
        expect(header.getAttribute('scope')).toBe('row');
        expect(nodes('owner')[0]).toBe(control);
        expect(document.activeElement).toBe(control);
      });
    });
  });
});
