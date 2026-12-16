// Run after build:packages. Use the same Markdown as the docs generator and
// resolve the packed library before the workspace link in the root node_modules.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { marked } from 'marked';

function runNg(cwd, ...args) {
  const ng = fileURLToPath(import.meta.resolve('@angular/cli/bin/ng.js'));
  execFileSync(process.execPath, [ng, ...args], {
    cwd,
    env: { ...process.env, NG_CLI_ANALYTICS: 'false' },
    stdio: 'inherit'
  });
}

function examples(guide, heading) {
  const tokens = marked.lexer(readFileSync(`apps/showcase/public/docs/${guide}.md`, 'utf8'));
  const start = tokens.findIndex((token) => token.type === 'heading' && token.depth === 2 && token.text === heading);

  assert.notEqual(start, -1, `Missing ${heading} in ${guide}`);
  const section = tokens.slice(start + 1);
  const end = section.findIndex((token) => token.type === 'heading' && token.depth <= 2);

  return section.slice(0, end === -1 ? section.length : end).filter((token) => token.type === 'code');
}

function createConsumer(dir) {
  // Angular and its peers come from the locked, hoisted dependencies. No registry install.
  runNg(
    dir,
    'new',
    'consumer',
    '--defaults',
    '--skip-install',
    '--skip-git',
    '--skip-tests',
    '--style=css',
    '--ssr=false',
    '--routing=false'
  );
  const app = join(dir, 'consumer');
  const archive = join(dir, 'library.tgz');
  const target = join(app, 'node_modules/ng-advanced-table');

  mkdirSync(target, { recursive: true });
  execFileSync('pnpm', ['pack', '--dir', 'dist/libs/ng-advanced-table', '--out', archive]);
  execFileSync('tar', ['-xzf', archive, '--strip-components=1', '-C', target]);

  return app;
}

describe('FEATURE: Quick start in a consumer app', () => {
  describe('GIVEN: the first table and stock theme copied from the guides', () => {
    describe('WHEN: the Angular CLI builds against the packed library', () => {
      it('THEN: it compiles the table and bundles the stock theme in the global styles', (t) => {
        const [component, theme] = examples('quick-start', 'First table');
        const [stockTheme] = examples('theming', 'Opt-in stock theme');

        assert.equal(component?.lang, 'ts');
        assert.equal(theme?.lang, 'css');
        assert.equal(stockTheme?.lang, 'css');
        assert.equal(theme.text, stockTheme.text, 'Both guides must use the same stylesheet import');

        mkdirSync('tmp', { recursive: true });
        const dir = mkdtempSync(resolve('tmp/quick-start-'));
        t.after(() => rmSync(dir, { recursive: true, force: true }));
        const app = createConsumer(dir);

        writeFileSync(join(app, 'src/app/positions-table.ts'), component.text);
        writeFileSync(join(app, 'src/styles.css'), theme.text);
        writeFileSync(
          join(app, 'src/app/app.ts'),
          `
          import { Component } from '@angular/core';
          import { PositionsTable } from './positions-table';

          @Component({ selector: 'app-root', imports: [PositionsTable], template: '<app-positions-table />' })
          export class App {}
        `
        );

        runNg(app, 'build', '--output-path=dist', '--output-hashing=none', '--no-progress');
        const css = readFileSync(join(app, 'dist/browser/styles.css'), 'utf8');
        assert.match(css, /--nat-table-color-accent\s*:/, 'The built CSS must include the stock palette');
      });
    });
  });
});
