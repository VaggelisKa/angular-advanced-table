import type { InputSignal, OutputEmitterRef } from '@angular/core';
import { Component, Directive, Injector, input, inputBinding, output, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { FlexRenderComponent } from '@tanstack/angular-table';
import { flexRenderComponent } from '@tanstack/angular-table';

import type { ColumnDef } from '../common/table-features.type';
import { NatList } from '../list/list';
import { NatTable } from '../static-table/static-table';
import { NatGrid } from '../table/table';
import { queryRequired } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';

type Item = { id: string; rank: number };

@Component({
  selector: 'test-control',
  template: `<input [attr.aria-label]="label()" [readOnly]="locked()" data-testid="control" (change)="changed.emit(label())" />`
})
class Control {
  public readonly label: InputSignal<string> = input('');
  public readonly locked: InputSignal<boolean> = input(false);
  public readonly changed: OutputEmitterRef<string> = output<string>();
}

@Directive()
class Marked {}

@Component({
  selector: 'test-replaced-columns',
  imports: [NatGrid, NatList, NatTable, TestTableSurface],
  template: `
    <nat-table-surface>
      @switch (renderer()) {
        @case ('NatTable') {
          <nat-table [columns]="columns()" [data]="items()" accessibleName="Items" />
        }
        @case ('NatGrid') {
          <nat-grid [columns]="columns()" [data]="items()" accessibleName="Items" />
        }
        @case ('NatList') {
          <nat-list [columns]="columns()" [data]="items()" accessibleName="Items" enableItemNavigation />
        }
      }
    </nat-table-surface>
  `
})
class ReplacedColumnsHost {
  public readonly renderer = signal('NatTable');
  public readonly items = signal<Item[]>([{ id: 'a', rank: 1 }]);
  public readonly columns = signal<ColumnDef<Item>[]>([]);
}

type Options = NonNullable<Parameters<typeof flexRenderComponent<Control>>[1]>;

describe('FEATURE: Components in cells and headers of replaced columns', () => {
  let fixture: ComponentFixture<ReplacedColumnsHost>;
  let host: ReplacedColumnsHost;

  const control = (): HTMLInputElement => queryRequired<HTMLInputElement>(fixture, '[data-testid="control"]');

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ReplacedColumnsHost);
    host = fixture.componentInstance;
  });

  describe.each(
    ['NatTable', 'NatGrid', 'NatList'].flatMap((renderer) => [
      { renderer, place: 'cell' },
      { renderer, place: 'header' }
    ])
  )('GIVEN: a focused input with a draft in a $place of $renderer', ({ renderer, place }) => {
    /** Every call passes a new callback, as an app does that builds its columns in a `computed`. */
    const show = async (options: () => Options): Promise<void> => {
      host.columns.set([
        { accessorKey: 'id', header: 'Id' },
        { accessorKey: 'rank', header: 'Rank', [place]: (): FlexRenderComponent<Control> => flexRenderComponent(Control, options()) }
      ]);
      await fixture.whenStable();
    };

    const showDraft = async (options: Options): Promise<HTMLInputElement> => {
      host.renderer.set(renderer);
      await show(() => options);

      const element = control();

      element.focus();
      element.value = 'draft';

      return element;
    };

    describe('WHEN: the new columns render the same component', () => {
      it('THEN: it keeps focus and draft, and takes the new inputs and outputs', async () => {
        const [before, after] = [vi.fn(), vi.fn()];
        const element = await showDraft({ inputs: { label: 'Old' }, outputs: { changed: before } });

        await show(() => ({ inputs: { label: 'New', locked: true }, outputs: { changed: after } }));
        element.dispatchEvent(new Event('change'));

        expect(control()).toBe(element);
        expect(document.activeElement).toBe(element);
        expect([element.value, element.ariaLabel, element.readOnly]).toStrictEqual(['draft', 'New', true]);
        expect(before).not.toHaveBeenCalled();
        expect(after).toHaveBeenCalledExactlyOnceWith('New');
      });
    });

    describe.each<{ change: string; before: Options; after: Options; label: string }>([
      {
        change: 'leave out an input',
        before: { inputs: { label: 'Old', locked: true } },
        after: { inputs: { label: 'New' } },
        label: 'New'
      },
      {
        change: 'bring other bindings',
        before: { bindings: [inputBinding('label', () => 'Old')] },
        after: { bindings: [inputBinding('label', () => 'New')] },
        label: 'New'
      },
      { change: 'add a directive', before: {}, after: { directives: [Marked] }, label: '' },
      { change: 'bring another injector', before: {}, after: { injector: Injector.create({ providers: [] }) }, label: '' },
      { change: 'change the key', before: { key: 1 }, after: { key: 2 }, label: '' }
    ])('WHEN: the new columns $change', ({ before, after, label }) => {
      it('THEN: a new component shows them, and stays while its own callback updates it', async () => {
        const element = await showDraft(before);
        const options = signal(after);

        await show(options);
        const next = control();

        expect(next).not.toBe(element);
        expect([next.value, next.ariaLabel, next.readOnly]).toStrictEqual(['', label, false]);

        options.set({ ...after });
        await fixture.whenStable();
        expect(control()).toBe(next);

        await show(options);
        expect(control()).toBe(next);

        options.set({ ...after, key: 3 });
        await fixture.whenStable();
        expect(control()).not.toBe(next);
      });
    });
  });
});
