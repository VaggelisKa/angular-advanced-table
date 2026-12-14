import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { NatTable } from 'ng-advanced-table';

import { TableBuilderPage } from './table-builder';

const toggleFeature = (fixture: { nativeElement: HTMLElement }, key: string): void => {
  const checkbox = fixture.nativeElement.querySelector<HTMLInputElement>(`[data-testid="table-builder-feature-${key}"] input`);

  if (!checkbox) {
    throw new Error(`Expected the ${key} feature toggle to exist.`);
  }

  checkbox.click();
};

describe('FEATURE: table builder feature toggles reset the preview', () => {
  beforeEach(async () => {
    (globalThis as { Prism?: unknown }).Prism = { highlightElement: (): void => undefined };

    await TestBed.configureTestingModule({
      imports: [TableBuilderPage],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
  });

  afterEach(() => {
    delete (globalThis as { Prism?: unknown }).Prism;
  });

  describe('GIVEN: the preview is sorted descending by the user', () => {
    describe('WHEN: sorting is switched off', () => {
      it('THEN: it clears the preview sort', async () => {
        const fixture = TestBed.createComponent(TableBuilderPage);

        await fixture.whenStable();

        const grid = fixture.debugElement.query(By.directive(NatTable)).componentInstance as NatTable;

        grid.patchState({ sorting: [{ id: 'name', desc: true }] });
        await fixture.whenStable();
        toggleFeature(fixture, 'withSorting');
        await fixture.whenStable();

        expect(grid.table.atoms.sorting.get()).toStrictEqual([]);
      });
    });
  });
});
