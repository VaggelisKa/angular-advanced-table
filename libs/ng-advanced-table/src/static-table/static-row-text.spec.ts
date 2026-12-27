import { Component, DestroyRef, ViewEncapsulation, inject, provideZonelessChangeDetection, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { ContentHost, custom, doneColumn, idColumn, owner, ownerColumn } from '../test-helpers/static-content-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

@Component({
  selector: 'test-shadow-owner',
  encapsulation: ViewEncapsulation.ShadowDom,
  template: '<button data-testid="edit" type="button">Edit</button>',
  host: { 'data-testid': 'editor' }
})
class ShadowOwner {}

@Component({
  selector: 'test-shadow-host',
  imports: [ContentHost],
  encapsulation: ViewEncapsulation.ShadowDom,
  template: '<test-content-host />'
})
class ShadowHost {
  public readonly host = viewChild.required(ContentHost);
}

@Component({ selector: 'test-faulty-owner', template: '' })
class FaultyOwner {
  public constructor() {
    inject(DestroyRef).onDestroy(() => {
      throw new Error('removing editor');
    });
  }
}

const person = custom(ownerColumn, owner);

describe('FEATURE: Plain cell contents next to components', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  describe('GIVEN: a table and an editor with nested shadow roots', () => {
    describe('WHEN: the surrounding plain cells change places', () => {
      it('THEN: the same editor retains focus and the row header keeps its semantics', async () => {
        const fixture = TestBed.createComponent(ShadowHost);
        const host = fixture.componentInstance.host();
        const outer = (fixture.nativeElement as HTMLElement).shadowRoot as ShadowRoot;
        const editor = custom(ownerColumn, () => ShadowOwner);
        const heading = { ...idColumn, meta: { rowHeader: true } };

        host.columns.set([heading, editor, doneColumn]);
        await fixture.whenStable();
        const inner = outer.querySelector('[data-testid="editor"]')?.shadowRoot as ShadowRoot;
        const button = inner.querySelector('[data-testid="edit"]') as HTMLButtonElement;
        const cell = outer.querySelector('[data-testid="nat-table-cell-id"]') as HTMLElement;

        button.focus();
        host.state.set({ columnOrder: ['done', 'owner', 'id'] });
        await fixture.whenStable();
        expect(cell.getAttribute('scope')).toBe('row');
        expect(outer.querySelector('[data-testid="nat-table-row"]')?.lastElementChild).toBe(cell);
        expect(outer.activeElement).toBe(inner.host);
        expect(inner.activeElement).toBe(button);
      });
    });
  });

  describe('GIVEN: a real component between empty and non-empty fields', () => {
    describe('WHEN: empty text nodes disappear before the next value arrives', () => {
      it('THEN: plain content stays literal and can be found with Angular and DOM queries', async () => {
        const fixture = TestBed.createComponent(ContentHost);
        const host = fixture.componentInstance;
        const heading = '[data-testid="nat-table-cell-label"]';
        const initial = { ...host.rows()[0], label: '' };
        const replacement = { ...initial, label: '<img src=x>' };

        host.columns.set([{ accessorKey: 'label', header: 'Label' }, person, doneColumn]);
        host.rows.set([initial]);
        await fixture.whenStable();
        const cell = queryRequired(fixture, heading);

        cell.normalize();
        host.rows.set([replacement]);
        await fixture.whenStable();
        expect(queryRequired(fixture, heading)).toBe(cell);
        expect(cell.textContent).toBe('<img src=x>');
        expect(cell.firstElementChild?.childElementCount).toBe(0);
        expect(fixture.debugElement.query(By.css(heading)).nativeElement).toBe(cell);
        const row = fixture.debugElement.query(By.css('[data-testid="nat-table-row"]'));

        expect(row.query(By.css(heading)).nativeElement).toBe(cell);
      });
    });
  });

  describe('GIVEN: a table moved to a second document', () => {
    describe('WHEN: a new mixed row appears and the same column updates', () => {
      it('THEN: both generations of cells belong to the document of their row', async () => {
        const fixture = TestBed.createComponent(ContentHost);
        const host = fixture.componentInstance;
        const other = document.implementation.createHTMLDocument();
        const cells = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-cell-done"]');

        host.columns.set([idColumn, person, doneColumn]);
        await fixture.whenStable();
        const original = cells()[0];

        other.body.appendChild(fixture.nativeElement as HTMLElement);
        host.rows.update(([first]) => [
          { ...first, done: 3 },
          { ...first, id: 'later', done: 4 }
        ]);
        await fixture.whenStable();
        expect(cells()[0]).toBe(original);
        expect(cells().map((cell) => cell.textContent)).toStrictEqual(['3', '4']);
        expect(cells().every((cell) => cell.ownerDocument === other)).toBe(true);
      });
    });
  });

  describe('GIVEN: columns removed before a component fails during teardown', () => {
    describe('WHEN: the table receives a replacement column and a new order', () => {
      it('THEN: restores every missing plain cell and places it around the replacement', async () => {
        const fixture = TestBed.createComponent(ContentHost);
        const host = fixture.componentInstance;
        const values = (): string[] => queryAll(fixture, '[data-testid^="nat-table-cell-"]').map((node) => node.textContent.trim());

        host.columns.set([idColumn, custom(ownerColumn, () => FaultyOwner), doneColumn]);
        host.rows.update(([first]) => [first]);
        await fixture.whenStable();

        const retained = queryRequired(fixture, '[data-testid="nat-table-cell-done"]');

        host.columns.set([doneColumn]);
        await expect(fixture.whenStable()).rejects.toThrow('removing editor');
        host.columns.set([doneColumn, person, idColumn]);
        await fixture.whenStable();
        expect(values()).toStrictEqual(['1', 'Ann/0', 'a']);
        expect(queryRequired(fixture, '[data-testid="nat-table-cell-done"]')).toBe(retained);
      });
    });
  });
});
