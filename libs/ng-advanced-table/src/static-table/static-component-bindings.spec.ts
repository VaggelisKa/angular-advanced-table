import type { DoCheck } from '@angular/core';
import {
  Component,
  Directive,
  InjectionToken,
  Injector,
  inject,
  input,
  inputBinding,
  provideZonelessChangeDetection,
  signal
} from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent, injectFlexRenderContext, injectTableCellContext, injectTableContext } from '@tanstack/angular-table';

import type { CellContext } from '../common/table-features.type';
import type { Task } from '../test-helpers/static-content-host.helper';
import { ContentHost, custom, doneColumn } from '../test-helpers/static-content-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

const units = new InjectionToken<{ label: string }>('units');

@Component({
  selector: 'test-quantity',
  host: { 'data-testid': 'quantity', '[attr.data-unit]': 'unit' },
  template: '{{ value() }} {{ unit }}{{ suffix() }}'
})
class Quantity implements DoCheck {
  public readonly value = input.required<number>();
  public readonly suffix = input<string | undefined>('!');

  private readonly units = inject(units);
  protected unit = '';

  public ngDoCheck(): void {
    this.unit = this.units.label;
  }
}

@Directive({
  selector: '[testRecord]',
  host: {
    '[attr.data-index]': 'context.row.index',
    '[attr.data-id]': 'cell().row.id',
    '[attr.data-row-count]': 'table().getRowModel().rows.length'
  }
})
class RecordDirective {
  protected readonly context = injectFlexRenderContext<CellContext<Task>>();
  protected readonly cell = injectTableCellContext();
  protected readonly table = injectTableContext();
}

describe('FEATURE: Static component input bindings', () => {
  let fixture: ComponentFixture<ContentHost>;
  let host: ContentHost;
  let unit: { label: string };

  const cells = (): HTMLElement[] => queryAll(fixture, '[data-testid="quantity"]');

  beforeEach(() => {
    unit = { label: 'hours' };
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), { provide: units, useValue: unit }] });
    fixture = TestBed.createComponent(ContentHost);
    host = fixture.componentInstance;
  });

  describe('GIVEN: a component that shows mutable state from an injected service', () => {
    describe('WHEN: the table receives new rows with the same primitive inputs', () => {
      it('THEN: the check hook, host and template all show the changed state', async () => {
        host.columns.set([custom(doneColumn, ({ row }) => flexRenderComponent(Quantity, { inputs: { value: row.original.done } }))]);
        await fixture.whenStable();
        const [cell] = cells();

        expect(cell.textContent).toBe('1 hours!');
        unit.label = 'days';
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();

        expect(cells()[0]).toBe(cell);
        expect(cell.dataset['unit']).toBe('days');
        expect(cell.textContent).toBe('1 days!');
      });
    });
  });

  describe('GIVEN: a component with multiple inputs', () => {
    describe('WHEN: an optional input is omitted and then explicitly cleared', () => {
      it('THEN: it retains the last assigned value until the explicit write', async () => {
        const extra = signal<{ suffix?: string }>({ suffix: '?' });

        host.columns.set([
          custom(doneColumn, ({ row }) => flexRenderComponent(Quantity, { inputs: { value: row.original.done, ...extra() } }))
        ]);
        await fixture.whenStable();
        const [cell] = cells();

        expect(cell.textContent).toBe('1 hours?');
        extra.set({});
        host.rows.update((rows) => rows.with(0, { ...rows[0], done: 4 }));
        await fixture.whenStable();
        expect(cell.textContent).toBe('4 hours?');
        extra.set({ suffix: undefined });
        await fixture.whenStable();
        expect(cell.textContent).toBe('4 hours');
        extra.set({ suffix: '?' });
        await fixture.whenStable();
        expect(cell.textContent).toBe('4 hours?');
      });
    });
  });

  describe('GIVEN: an Angular binding, a custom parent injector and a directive reading the cell context', () => {
    describe('WHEN: rows move and one leaves while the binding changes', () => {
      it('THEN: the surviving component and its directive see the current values', async () => {
        const value = signal(3);
        const injector = Injector.create({
          providers: [{ provide: units, useValue: { label: 'days' } }],
          parent: TestBed.inject(Injector)
        });

        host.columns.set([
          custom(doneColumn, () =>
            flexRenderComponent(Quantity, { injector, directives: [RecordDirective], bindings: [inputBinding('value', value)] })
          )
        ]);
        await fixture.whenStable();
        const [, cell] = cells();

        expect(cell.textContent).toBe('3 days!');
        expect(cell.dataset['index']).toBe('1');
        expect(cell.dataset['id']).toBe('b');
        expect(cell.dataset['rowCount']).toBe('2');
        host.rows.update((rows) => rows.slice(1));
        value.set(5);
        await fixture.whenStable();

        expect(cells()[0]).toBe(cell);
        expect(cell.textContent).toBe('5 days!');
        expect(cell.dataset['index']).toBe('0');
        expect(cell.dataset['id']).toBe('b');
        expect(cell.dataset['rowCount']).toBe('1');
        fixture.destroy();
        injector.destroy();
      });
    });
  });
});
