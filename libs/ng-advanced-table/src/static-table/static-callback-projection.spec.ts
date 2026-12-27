import { provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { CellCallback } from '../test-helpers/static-content-host.helper';
import { ContentHost, Owner, custom, doneColumn, idColumn, ownerColumn } from '../test-helpers/static-content-host.helper';
import { Units } from '../test-helpers/static-value-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

describe.each(['at mount', 'after mount'])('FEATURE: Projecting over a component column added %s', (timing) => {
  let fixture: ComponentFixture<ContentHost>;
  let host: ContentHost;
  const factor = signal(1);
  const read = vi.fn<CellCallback>(({ getValue }) => flexRenderComponent(Units, { inputs: { value: getValue<number>() * factor() } }));
  const owner = vi.fn<CellCallback>(({ row }) =>
    flexRenderComponent(Owner, { inputs: { owner: { name: row.original.owner.name + factor() } } })
  );
  const cells = (): string[] => queryAll(fixture, '[data-testid="nat-table-cell-done"]').map((node) => node.textContent.trim());
  const owners = (): string[] => queryAll(fixture, '[data-testid="owner"]').map((node) => node.textContent);

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ContentHost);
    host = fixture.componentInstance;
    factor.set(1);

    if (timing === 'after mount') await fixture.whenStable();
  });

  describe.each([
    { arrangement: 'alone', siblings: 0 },
    { arrangement: 'beside a component reading the same signal', siblings: 2 }
  ])('GIVEN: a callback $arrangement', ({ siblings }) => {
    beforeEach(async () => {
      const columns = [idColumn, custom(doneColumn, read)];

      if (siblings) columns.push(custom(ownerColumn, owner));

      host.columns.set(columns);
      await fixture.whenStable();
      read.mockClear();
      owner.mockClear();
    });

    describe.each(['with', 'after'])('WHEN: the signal changes %s the projected template', (order) => {
      it('THEN: only callbacks still on screen run until the template leaves', async () => {
        expect(cells()).toStrictEqual(['1', '2']);
        host.templated.set(true);

        if (order === 'after') await fixture.whenStable();

        factor.set(2);
        await fixture.whenStable();
        expect(cells()).toStrictEqual(['template 1', 'template 2']);
        expect(read).not.toHaveBeenCalled();
        expect(owner).toHaveBeenCalledTimes(siblings);
        expect(owners()).toStrictEqual(siblings ? ['Ann2/0', 'Bob2/0'] : []);

        host.templated.set(false);
        await fixture.whenStable();
        expect(cells()).toStrictEqual(['2', '4']);
        expect(read).toHaveBeenCalledTimes(2);
        expect(owner).toHaveBeenCalledTimes(siblings);
      });
    });

    describe('WHEN: the template takes over while the callback is replaced under the same id', () => {
      it('THEN: only the replacement starts when the template leaves', async () => {
        expect(cells()).toStrictEqual(['1', '2']);
        host.templated.set(true);
        host.columns.set([idColumn, custom(doneColumn, owner)]);
        factor.set(2);
        await fixture.whenStable();
        expect(cells()).toStrictEqual(['template 1', 'template 2']);
        expect(read).not.toHaveBeenCalled();
        expect(owner).not.toHaveBeenCalled();

        host.templated.set(false);
        factor.set(3);
        await fixture.whenStable();
        expect(read).not.toHaveBeenCalled();
        expect(owner).toHaveBeenCalledTimes(2);
        expect(owners()).toStrictEqual(['Ann3/0', 'Bob3/0']);
      });
    });
  });

  describe('GIVEN: a single component column next to plain text', () => {
    describe('WHEN: the table hides it and later renders only plain fields and text callbacks', () => {
      it('THEN: a signal never calls a hidden or replaced component', async () => {
        const text = vi.fn<CellCallback>(({ getValue }) => String(getValue<number>() + factor()));

        host.columns.set([idColumn, custom(doneColumn, read)]);
        await fixture.whenStable();
        expect(cells()).toStrictEqual(['1', '2']);
        read.mockClear();

        host.state.set({ columnVisibility: { done: false } });
        factor.set(2);
        await fixture.whenStable();
        expect(cells()).toHaveLength(0);
        expect(read).not.toHaveBeenCalled();

        host.columns.set([idColumn, doneColumn]);
        host.state.set({ columnVisibility: {} });
        factor.set(3);
        await fixture.whenStable();
        expect(cells()).toStrictEqual(['1', '2']);
        expect(read).not.toHaveBeenCalled();

        host.columns.set([idColumn, custom(doneColumn, text)]);
        await fixture.whenStable();
        expect(cells()).toStrictEqual(['4', '5']);
        text.mockClear();

        host.templated.set(true);
        factor.set(4);
        await fixture.whenStable();
        expect(cells()).toStrictEqual(['template 1', 'template 2']);
        expect(text).not.toHaveBeenCalled();

        host.templated.set(false);
        await fixture.whenStable();
        expect(cells()).toStrictEqual(['5', '6']);
        expect(text).toHaveBeenCalledTimes(2);
        expect(read).not.toHaveBeenCalled();
      });
    });
  });
});
