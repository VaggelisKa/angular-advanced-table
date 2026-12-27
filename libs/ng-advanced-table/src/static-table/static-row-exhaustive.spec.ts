import { Component, effect, input, output, provideCheckNoChangesConfig, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import type { ColumnDef } from '../common/table-features.type';
import type { Task } from '../test-helpers/static-content-host.helper';
import { ContentHost, doneColumn, idColumn, ownerColumn } from '../test-helpers/static-content-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

@Component({
  selector: 'test-quantity',
  host: { 'data-testid': 'quantity' },
  template: '<button data-testid="choose" type="button" (click)="chosen.emit(value())">{{ value() }}</button>'
})
class Quantity {
  public readonly value = input.required<number>();
  public readonly chosen = output<number>();
  public readonly readings: number[] = [];

  public constructor() {
    effect(() => {
      this.readings.push(this.value());
    });
  }
}

const quantity = { ...doneColumn, meta: { staticValueComponent: Quantity } };
const missing: ColumnDef<Task> = { accessorKey: 'label', header: 'Label' };

describe('FEATURE: Checking a value component twice in development mode', () => {
  describe.each([true, false])('GIVEN: a table with immutable rows set to %s', (immutable) => {
    describe.each([idColumn, ownerColumn, missing])('WHEN: the neighboring field is $accessorKey', (column) => {
      it('THEN: a second check leaves each value stable and the same control emits the latest value', async () => {
        TestBed.configureTestingModule({
          providers: [provideZonelessChangeDetection(), provideCheckNoChangesConfig({ exhaustive: true })]
        });
        const fixture = TestBed.createComponent(ContentHost);
        const host = fixture.componentInstance;
        const buttons = (): HTMLElement[] => queryAll(fixture, '[data-testid="choose"]');

        host.immutable.set(immutable);
        host.columns.set([quantity, column]);
        await fixture.whenStable();
        fixture.checkNoChanges();

        const [button] = buttons();
        const mounted = fixture.debugElement.query(By.css('[data-testid="quantity"]')).componentInstance as Quantity;
        const choices: number[] = [];

        mounted.chosen.subscribe((value) => choices.push(value));
        button.click();
        await fixture.whenStable();
        expect(mounted.readings).toStrictEqual([1]);

        host.rows.update(([a, b]) => [b, { ...a, done: 9 }]);
        await fixture.whenStable();
        fixture.checkNoChanges();

        expect(buttons()[1]).toBe(button);
        expect(button.textContent).toBe('9');
        button.click();
        await fixture.whenStable();
        expect(choices).toStrictEqual([1, 9]);
        expect(mounted.readings).toStrictEqual([1, 9]);
      });
    });
  });
});
