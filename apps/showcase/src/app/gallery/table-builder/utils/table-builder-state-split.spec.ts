import { DEFAULT_FLAGS, PRESETS } from '../common';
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

  describe('GIVEN: the Minimal preset', () => {
    describe('WHEN: generating the template and component source', () => {
      it('THEN: they contain a plain grid without controls, state or column options', () => {
        const seed = buildSeedState(PRESETS.minimal);
        const source = buildComponentSource(PRESETS.minimal, seed);

        expect(Object.keys(seed)).toStrictEqual(['columnVisibility']);
        expect(buildTemplateSource(PRESETS.minimal)).toBe(
          [
            '<nat-table-surface>',
            '  <nat-grid',
            '    [columns]="columns"',
            '    [data]="data"',
            '    accessibleName="Custom configured table preview"',
            '  />',
            '</nat-table-surface>'
          ].join('\n')
        );
        expect(source).toContain("import { Component } from '@angular/core';");
        expect(source).toContain("{ accessorKey: 'status', header: 'Status', meta: { label: 'Status' } }");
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
