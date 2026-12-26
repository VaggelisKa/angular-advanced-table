// Guards what an app downloads before it shows a table. The package check can't
// see this: only an app's own build decides which code is in the first scripts.
// Run after build:packages.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { gzipSync } from 'node:zlib';

import { createConsumerApp, runNg } from './consumer-app.mjs';

const { maxGzipBytes } = JSON.parse(readFileSync(new URL('./package-size-budget.json', import.meta.url), 'utf8')).sortableTableApp;

/** Code that only an open column menu needs. */
const MENU_CODE = {
  'column menu': /ng-advanced-table-components-table-header-menu-[^/]+\.mjs$/,
  'ARIA menu': /@angular\/aria\/fesm2022\/(?:_menu-chunk|menu)\.mjs$/,
  'CDK overlay': /@angular\/cdk\/fesm2022\/(?:_overlay-module-chunk|overlay)\.mjs$/
};

const EMPTY_APP = `
  import { Component } from '@angular/core';

  @Component({ selector: 'app-root', template: '' })
  export class App {}
`;

const SORTABLE_TABLE_APP = `
  import { Component } from '@angular/core';
  import type { ColumnDef } from 'ng-advanced-table';
  import { NatTable } from 'ng-advanced-table';
  import { NatTableSurface, withNatTableHeaderActions } from 'ng-advanced-table/components';

  type Row = { readonly name: string };

  @Component({
    selector: 'app-root',
    imports: [NatTable, NatTableSurface],
    template: \`
      <nat-table-surface enableSorting>
        <nat-table [columns]="columns" [data]="rows" accessibleName="Names" />
      </nat-table-surface>
    \`
  })
  export class App {
    protected readonly rows: readonly Row[] = [{ name: 'Ada' }];
    protected readonly columns = withNatTableHeaderActions<Row>([{ accessorKey: 'name', header: 'Name' } satisfies ColumnDef<Row>]);
  }
`;

/** Builds the app and returns which source files are in the first scripts, and which load later. */
function build(app, component) {
  writeFileSync(join(app, 'src/app/app.ts'), component);
  runNg(app, 'build', '--output-path=dist', '--output-hashing=none', '--no-progress', '--stats-json');

  const { outputs } = JSON.parse(readFileSync(join(app, 'dist/browser-stats.json'), 'utf8'));
  const initial = new Set();
  const visit = (file) => {
    if (initial.has(file)) return;

    initial.add(file);

    for (const { path, kind, external } of outputs[file].imports) {
      if (kind === 'import-statement' && !external) visit(path);
    }
  };

  visit('main.js');

  const scripts = Object.keys(outputs).filter((file) => file.endsWith('.js'));
  const inputsOf = (files) =>
    files.flatMap((file) =>
      Object.entries(outputs[file].inputs)
        .filter(([, { bytesInOutput }]) => bytesInOutput > 0)
        .map(([input]) => input)
    );

  return {
    gzipBytes: [...initial].reduce((sum, file) => sum + gzipSync(readFileSync(join(app, 'dist/browser', file))).byteLength, 0),
    initialInputs: inputsOf([...initial]),
    lazyInputs: inputsOf(scripts.filter((file) => !initial.has(file)))
  };
}

describe('FEATURE: What a table adds to the first download of an app', () => {
  describe('GIVEN: a new Angular CLI app that uses the packed library', () => {
    describe('WHEN: it shows a sortable table without a column menu', () => {
      it('THEN: the menu code loads on demand and the first scripts stay within budget', (t) => {
        const app = createConsumerApp(t, 'app-download');
        const empty = build(app, EMPTY_APP);
        const table = build(app, SORTABLE_TABLE_APP);

        for (const [name, pattern] of Object.entries(MENU_CODE)) {
          assert.ok(!table.initialInputs.some((input) => pattern.test(input)), `The ${name} code must not be in the first scripts`);
          // Fails when a file is renamed, so that the check above never passes by accident.
          assert.ok(
            table.lazyInputs.some((input) => pattern.test(input)),
            `Expected the ${name} code in a script that loads on demand`
          );
        }

        const tableBytes = table.gzipBytes - empty.gzipBytes;

        t.diagnostic(`A sortable table adds ${(tableBytes / 1024).toFixed(1)} kB (gzip) to an empty app.`);
        assert.ok(
          tableBytes <= maxGzipBytes,
          `A sortable table adds ${tableBytes} bytes (gzip), over the budget of ${maxGzipBytes} in tools/package-size-budget.json`
        );
      });
    });
  });
});
