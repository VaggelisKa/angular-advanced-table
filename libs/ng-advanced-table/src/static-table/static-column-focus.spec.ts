import { Component, input, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { FlexRenderComponent } from '@tanstack/angular-table';
import { flexRenderComponent } from '@tanstack/angular-table';

import type { NatTableUserState } from '../common/table-state.type';
import { MoveHost } from '../test-helpers/static-moves-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

@Component({ selector: 'test-id-value', template: '{{ value() }}' })
class IdValue {
  public readonly value = input.required<string>();
}

@Component({ selector: 'test-pin-button', template: '<button data-testid="pin" type="button">Pin</button>' })
class PinButton {}

/** Where the `rank` column lands after each change. */
const moves: { state: Partial<NatTableUserState>; position: number }[] = [
  { state: { columnOrder: ['rank', 'id'] }, position: 0 },
  { state: { columnOrder: ['id', 'rank'] }, position: 1 },
  { state: { columnPinning: { start: ['rank'], end: [] } }, position: 0 },
  { state: { columnPinning: { start: [], end: ['rank'] } }, position: 1 }
];

describe('FEATURE: Focus in a moved static table column', () => {
  let fixture: ComponentFixture<MoveHost>;
  let host: MoveHost;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(MoveHost);
    host = fixture.componentInstance;
  });

  describe('GIVEN: a focused editor in a cell', () => {
    describe.each([
      { rows: 'template', component: false },
      { rows: 'component', component: true }
    ])('WHEN: its column is reordered and pinned in $rows rows', ({ component }) => {
      it('THEN: the editor keeps focus, selection and draft', async () => {
        host.edit.set(true);

        if (component) host.fields.update(([id, rank]) => [{ ...id, meta: { ...id.meta, staticValueComponent: IdValue } }, rank]);

        await fixture.whenStable();

        const editor = queryAll<HTMLInputElement>(fixture, '[data-testid="rank-editor"]')[1];

        editor.focus();
        editor.value = 'draft';
        editor.setSelectionRange(1, 4);

        for (const { state, position } of moves) {
          host.state.set(state);
          await fixture.whenStable();

          expect(queryAll(fixture, '[data-testid^="nat-table-cell-"]')[2 + position].contains(editor)).toBe(true);
          expect(document.activeElement === editor).toBe(true);
          expect(editor.value).toBe('draft');
          expect([editor.selectionStart, editor.selectionEnd]).toStrictEqual([1, 4]);
        }
      });
    });
  });

  describe('GIVEN: a focused button in a header', () => {
    describe('WHEN: its column is reordered and pinned', () => {
      it('THEN: the button keeps focus', async () => {
        const header = (): FlexRenderComponent<PinButton> => flexRenderComponent(PinButton);

        host.fields.update(([id]) => [id, { accessorKey: 'rank', header }]);
        await fixture.whenStable();

        const button = queryRequired(fixture, '[data-testid="pin"]');

        button.focus();

        for (const { state, position } of moves) {
          host.state.set(state);
          await fixture.whenStable();

          expect(queryAll(fixture, '[data-testid^="nat-table-header-"]')[position].contains(button)).toBe(true);
          expect(document.activeElement === button).toBe(true);
        }
      });
    });
  });
});
