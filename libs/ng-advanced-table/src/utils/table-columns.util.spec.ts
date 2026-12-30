import { natTableColumns } from './table-columns.util';

describe('FEATURE: natTableColumns', () => {
  describe('GIVEN: a readonly array of column definitions', () => {
    describe('WHEN: the columns are declared through the helper', () => {
      it('THEN: it preserves the array identity', () => {
        const definitions = [{ accessorKey: 'symbol', header: 'Symbol' }] as const;

        expect(natTableColumns<{ symbol: string }>()(definitions)).toBe(definitions);
      });
    });
  });
});
