import { DEFAULT_FLAGS } from '../common';
import { buildTemplateSource } from './table-builder-preview.util';
import { buildComponentSource } from './table-builder-source.util';
import { buildSeedState, pickQueryState, pickViewState } from './table-builder.util';

const QUERY_ONLY_FLAGS = {
  ...DEFAULT_FLAGS,
  showColumnVisibility: false,
  withColumnPinning: false,
  withColumnReorder: false,
  withColumnResizing: false,
  withRowSelection: false,
  withSorting: true
};

describe('FEATURE: table builder query and view state split', () => {
  describe('GIVEN: a combined seed state', () => {
    describe('WHEN: splitting it per surface binding', () => {
      it('THEN: query slices and view slices land in separate objects', () => {
        const seed = { sorting: [{ id: 'name', desc: false }], columnVisibility: { name: true } };

        expect(pickQueryState(seed)).toStrictEqual({ sorting: [{ id: 'name', desc: false }] });
        expect(pickViewState(seed)).toStrictEqual({ columnVisibility: { name: true } });
      });
    });
  });

  describe('GIVEN: only query features are enabled', () => {
    describe('WHEN: generating the template and component source', () => {
      it('THEN: only the query binding and query signal are emitted', () => {
        const template = buildTemplateSource(QUERY_ONLY_FLAGS);
        const source = buildComponentSource(QUERY_ONLY_FLAGS, buildSeedState(QUERY_ONLY_FLAGS));

        expect(template).toContain('[(query)]="tableQuery"');
        expect(template).not.toContain('[(state)]');
        expect(source).toContain('readonly tableQuery = signal<Partial<NatTableQueryState>>');
        expect(source).not.toContain('NatTableViewState');
      });
    });
  });
});
