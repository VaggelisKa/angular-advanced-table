import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { ListHost } from '../test-helpers/list-hosts.helper';
import { PlainTableHost } from '../test-helpers/plain-table-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

const textsOf = (fixture: ComponentFixture<unknown>, testId: string): string[] =>
  queryAll(fixture, `[data-testid="${testId}"]`).map((element) => element.textContent.trim());

describe('FEATURE: data changes in the list and the plain table', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }).compileComponents();
  });

  describe('GIVEN: a list that has rendered once', () => {
    describe('WHEN: a record is replaced, another is changed in place, and the order changes', () => {
      it('THEN: it renders the current records', async () => {
        const fixture = TestBed.createComponent(ListHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();

        const [alpha, beta, gamma] = host.rows();

        Object.assign(alpha, { name: 'Omega' });
        host.rows.set([gamma, { ...beta, throughput: 5 }, alpha]);
        await fixture.whenStable();

        const values = textsOf(fixture, 'nat-list-field-value');

        expect(values.filter((_, index) => index % 4 === 0)).toStrictEqual(['Gamma', 'Beta', 'Omega']);
        expect(values.filter((_, index) => index % 4 === 3)).toStrictEqual(['3000', '5', '1000']);
      });
    });
  });

  describe('GIVEN: a plain table that is sorted by amount', () => {
    describe('WHEN: a record is replaced, another is changed in place, and one is added', () => {
      it('THEN: it renders and sorts the current records', async () => {
        const fixture = TestBed.createComponent(PlainTableHost);
        const host = fixture.componentInstance;
        const [one, two, three] = ['one', 'two', 'three'].map((id, index) => ({ id, amount: index, category: 'A' }));
        const rendered = (): string[][] => [textsOf(fixture, 'nat-table-cell-id'), textsOf(fixture, 'nat-table-cell-amount')];

        host.state.set({ sorting: [{ id: 'amount', desc: false }] });
        host.items.set([one, two, three]);
        await fixture.whenStable();

        expect(rendered()).toStrictEqual([
          ['one', 'two', 'three'],
          ['0', '1', '2']
        ]);

        Object.assign(one, { amount: 9 });
        host.items.set([one, { ...two, amount: 8 }, three, { id: 'four', amount: 5, category: 'B' }]);
        await fixture.whenStable();

        expect(rendered()).toStrictEqual([
          ['three', 'four', 'two', 'one'],
          ['2', '5', '8', '9']
        ]);
      });
    });
  });
});
