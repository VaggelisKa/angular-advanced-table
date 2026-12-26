// A new Angular CLI app that uses the packed library, for the specs that check
// what a consumer gets. Run after build:packages.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function runNg(cwd, ...args) {
  const ng = fileURLToPath(import.meta.resolve('@angular/cli/bin/ng.js'));
  execFileSync(process.execPath, [ng, ...args], {
    cwd,
    env: { ...process.env, NG_CLI_ANALYTICS: 'false' },
    stdio: 'inherit'
  });
}

/** Creates the app in `tmp/` and removes it when the test ends. Returns its folder. */
export function createConsumerApp(t, name) {
  mkdirSync('tmp', { recursive: true });
  const dir = mkdtempSync(resolve(`tmp/${name}-`));

  t.after(() => rmSync(dir, { recursive: true, force: true }));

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

  // Found before the workspace link in the root node_modules.
  mkdirSync(target, { recursive: true });
  execFileSync('pnpm', ['pack', '--dir', 'dist/libs/ng-advanced-table', '--out', archive]);
  execFileSync('tar', ['-xzf', archive, '--strip-components=1', '-C', target]);

  return app;
}
