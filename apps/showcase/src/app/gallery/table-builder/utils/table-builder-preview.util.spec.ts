import { DEFAULT_FLAGS } from '../common';
import { buildBuilderColumns, toBuilderColumnFlags } from './table-builder-preview.util';
import { buildColumns } from './table-builder-source-columns.util';

describe('FEATURE: table builder localization codegen', () => {
  describe('GIVEN: the live-preview column builder', () => {
    describe('WHEN: the Danish preview locale is active', () => {
      it('THEN: column headers use the Danish copy via meta.label', () => {
        const columns = buildBuilderColumns(toBuilderColumnFlags(DEFAULT_FLAGS), 'da');
        const nameColumn = columns.find((column) => (column as { accessorKey?: string }).accessorKey === 'name');

        // The meta survives the header-actions wrapper, the header does not.
        expect(nameColumn?.meta?.label).toBe('Navn');
      });

      it('THEN: Owner uses the Danish copy in fourth visible-column position', () => {
        const columns = buildBuilderColumns(toBuilderColumnFlags(DEFAULT_FLAGS), 'da');

        expect(columns.at(3)?.meta?.label).toBe('Ejer');
      });
    });

    describe('WHEN: the English preview locale is active', () => {
      it('THEN: column headers use the English copy', () => {
        const columns = buildBuilderColumns(toBuilderColumnFlags(DEFAULT_FLAGS), 'en');
        const nameColumn = columns.find((column) => (column as { accessorKey?: string }).accessorKey === 'name');

        expect(nameColumn?.meta?.label).toBe('Name');
      });
    });
  });

  describe('GIVEN: the generated TypeScript column snippet', () => {
    describe('WHEN: localization is enabled with row selection', () => {
      it('THEN: headers ship in Danish and the selection label is omitted so it inherits the provider', () => {
        const snippet = buildColumns({ ...DEFAULT_FLAGS, withLocalization: true, withRowSelection: true }, '');

        expect(snippet).toContain("header: 'Navn'");
        expect(snippet).toContain("accessorKey: 'owner'");
        expect(snippet).toContain("header: 'Ejer'");
        expect(snippet).not.toContain("label: 'Selection'");
      });
    });

    describe('WHEN: localization is disabled', () => {
      it('THEN: headers ship in English', () => {
        const snippet = buildColumns({ ...DEFAULT_FLAGS, withLocalization: false }, '');

        expect(snippet).toContain("header: 'Name'");
      });
    });
  });

  describe('GIVEN: column reordering is enabled', () => {
    describe('WHEN: building the preview columns', () => {
      it('THEN: no column carries meta.reorderable (reordering is a surface-level opt-out default)', () => {
        const columns = buildBuilderColumns(toBuilderColumnFlags({ ...DEFAULT_FLAGS, withColumnReorder: true }), 'en');

        expect(columns.length).toBeGreaterThan(0);

        for (const column of columns) {
          expect(column.meta?.reorderable).toBeUndefined();
        }
      });
    });

    describe('WHEN: generating the snippet with reordering', () => {
      it('THEN: no meta literal mentions reorderable', () => {
        const snippet = buildColumns({ ...DEFAULT_FLAGS, withColumnReorder: true }, '');

        expect(snippet).not.toContain('reorderable');
      });
    });
  });

  describe('GIVEN: column reordering is disabled', () => {
    describe('WHEN: building the preview columns', () => {
      it('THEN: no column carries meta.reorderable', () => {
        const columns = buildBuilderColumns(toBuilderColumnFlags({ ...DEFAULT_FLAGS, withColumnReorder: false }), 'en');

        for (const column of columns) {
          expect(column.meta?.reorderable).toBeUndefined();
        }
      });
    });

    describe('WHEN: generating the snippet without reordering', () => {
      it('THEN: no meta literal mentions reorderable', () => {
        const snippet = buildColumns({ ...DEFAULT_FLAGS, withColumnReorder: false }, '');

        expect(snippet).not.toContain('reorderable');
      });
    });
  });

  describe('GIVEN: column resizing is enabled', () => {
    describe('WHEN: building the preview columns', () => {
      it('THEN: name, category and status inherit resizing from the surface but the last column (value) opts out', () => {
        const columns = buildBuilderColumns(toBuilderColumnFlags({ ...DEFAULT_FLAGS, withColumnResizing: true }), 'en');
        const resizingByKey = (key: string): boolean | undefined =>
          columns.find((column) => (column as { accessorKey?: string }).accessorKey === key)?.enableResizing;

        // The value column opts out explicitly, so that it stays the fill sink that absorbs surplus
        // width.
        expect(resizingByKey('name')).toBeUndefined();
        expect(resizingByKey('category')).toBeUndefined();
        expect(resizingByKey('status')).toBeUndefined();
        expect(resizingByKey('value')).toBe(false);
      });
    });

    describe('WHEN: generating the snippet with resizing', () => {
      it('THEN: the last column opts out of resizing explicitly with enableResizing: false', () => {
        const snippet = buildColumns({ ...DEFAULT_FLAGS, withColumnResizing: true, withColumnPinning: false }, '');
        const valueBlock = snippet.slice(snippet.indexOf("accessorKey: 'value'"));
        const leadingBlock = snippet.slice(0, snippet.indexOf("accessorKey: 'value'"));

        expect(leadingBlock).not.toContain('enableResizing');
        expect(valueBlock).toContain('enableResizing: false');
      });
    });
  });
});
