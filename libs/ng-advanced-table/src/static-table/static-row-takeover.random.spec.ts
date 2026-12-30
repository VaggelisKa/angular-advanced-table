import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { Order } from '../test-helpers/orders-host.helper';
import { Orders, order, orders } from '../test-helpers/orders-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

/** The same numbers in every run. */
const createRandom = (seed: number): ((limit: number) => number) => {
  let last = seed;

  return (limit) => {
    last = (last * 48_271) % 2_147_483_647;

    return last % limit;
  };
};

const rows = (fixture: ComponentFixture<Orders>): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');

const describeBody = (fixture: ComponentFixture<Orders>): string => {
  const body = queryRequired(fixture, '[data-testid="nat-table-static-body"], [data-testid="nat-table-body"]').cloneNode(
    true
  ) as HTMLElement;

  // Angular adds the classes of a new row in alphabetical order.
  for (const element of body.querySelectorAll('[class]')) element.className = [...element.classList].toSorted().join(' ');

  return body.innerHTML.replaceAll(/<!--.*?-->/gu, '');
};

describe.each([
  { table: 'NatTable', isGrid: false, isImmutable: false },
  { table: 'NatTable with immutable rows', isGrid: false, isImmutable: true },
  { table: 'NatGrid', isGrid: true, isImmutable: false }
])('FEATURE: The records of $table change at random', ({ isGrid, isImmutable }) => {
  const create = async (setUp: (host: Orders) => void): Promise<ComponentFixture<Orders>> => {
    const fixture = TestBed.createComponent(Orders);

    fixture.componentInstance.isGrid.set(isGrid);
    fixture.componentInstance.isImmutable.set(isImmutable);
    setUp(fixture.componentInstance);
    await fixture.whenStable();

    return fixture;
  };

  it.each([7, 8])('WHEN: they come, go, change and move (seed %i), THEN: the table always looks like a new one', async (seed) => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

    const random = createRandom(seed);
    const fixture = await create(() => undefined);
    let shown: readonly Order[] = orders(0, 6);
    let next = 6;
    let reused = 0;

    for (let step = 0; step < 20; step++) {
      const count = 3 + random(5);
      const staying = random(3) ? shown.filter(() => random(3) === 0) : [];

      const coming = Array.from({ length: count - Math.min(count, staying.length) }, () => order(random(4) ? next++ : random(next)));
      const mixed = [...coming, ...staying].sort(() => random(3) - 1);

      shown = [...new Map(mixed.map((record) => [record.id, random(4) ? record : { ...record, total: random(99) }])).values()];

      const rowSelection: Record<string, true> = random(3) ? {} : { [shown[0].id]: true };
      const group = random(3) ? undefined : 'team';

      const change = (host: Orders): void => {
        host.rows.set([...shown]);
        host.state.set({ rowSelection });
        host.group.set(group);
      };

      const before = new Map(rows(fixture).map((row) => [row, row.dataset['rowId']]));
      const ids = new Set(shown.map(({ id }) => id));
      const stayed = [...before].filter(([, id]) => ids.has(id as string));

      change(fixture.componentInstance);
      await fixture.whenStable();

      const after = rows(fixture);

      expect(stayed.every(([row, id]) => after.includes(row) && row.dataset['rowId'] === id)).toBe(true);
      // The app hears about the right record, however often the element passed on.
      fixture.componentInstance.activated.length = 0;

      for (const row of after) row.click();

      expect(fixture.componentInstance.activated.map((record) => shown.indexOf(record as Order))).toStrictEqual(
        after.map((row) => shown.findIndex(({ id }) => id === row.dataset['rowId']))
      );

      reused += after.filter((row) => before.has(row) && before.get(row) !== row.dataset['rowId']).length;

      const fresh = await create(change);

      expect(describeBody(fixture)).toBe(describeBody(fresh));
      fresh.destroy();
    }

    expect(reused).toBeGreaterThan(10);
  });
});
