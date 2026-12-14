// Drives tools/strip-nx-manifest.mjs against throwaway dist folders, so the manifest that
// gets published is checked without building the library.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const stripper = fileURLToPath(new URL('./strip-nx-manifest.mjs', import.meta.url));

const created = [];

afterEach(() => {
  while (created.length) rmSync(created.pop(), { recursive: true, force: true });
});

function createDist(manifest, files = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'strip-nx-manifest-'));
  created.push(dir);
  writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  return dir;
}

function strip(dir) {
  const result = spawnSync(process.execPath, [stripper, dir], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
}

describe('FEATURE: Published manifest cleanup', () => {
  let injected;

  beforeEach(() => {
    injected = {
      name: 'ng-advanced-table',
      nx: { name: 'ng-advanced-table' },
      dependencies: { '@tanstack/angular-table': '^9.3.2', tslib: '^2.3.0' }
    };
  });

  describe('GIVEN: a build whose code never imports tslib', () => {
    describe('WHEN: the manifest is stripped', () => {
      it('THEN: it removes the nx key and the injected tslib dependency', () => {
        const dir = createDist(injected, {
          'fesm2022/ng-advanced-table.mjs': "import { inject } from '@angular/core';\n",
          'fesm2022/ng-advanced-table.mjs.map': '{"sourcesContent":["import { x } from \'tslib\';"]}'
        });

        const pkg = strip(dir);

        assert.equal('nx' in pkg, false);
        assert.deepEqual(pkg.dependencies, { '@tanstack/angular-table': '^9.3.2' });
      });
    });
  });

  describe('GIVEN: a build whose code imports tslib', () => {
    describe('WHEN: the manifest is stripped', () => {
      it('THEN: it keeps the tslib dependency', () => {
        const dir = createDist(injected, {
          'fesm2022/ng-advanced-table.mjs': "import { __decorate } from 'tslib';\n"
        });

        const pkg = strip(dir);

        assert.equal('nx' in pkg, false);
        assert.equal(pkg.dependencies.tslib, '^2.3.0');
      });
    });
  });

  describe('GIVEN: tslib is the only dependency and is unused', () => {
    describe('WHEN: the manifest is stripped', () => {
      it('THEN: it drops the empty dependencies map', () => {
        const dir = createDist({ name: 'ng-advanced-table', dependencies: { tslib: '^2.3.0' } });

        const pkg = strip(dir);

        assert.equal('dependencies' in pkg, false);
      });
    });
  });

  describe('GIVEN: an already clean manifest', () => {
    describe('WHEN: the manifest is stripped', () => {
      it('THEN: it leaves the file unchanged', () => {
        const clean = { name: 'ng-advanced-table', dependencies: { '@tanstack/angular-table': '^9.3.2' } };
        const dir = createDist(clean);
        const before = readFileSync(join(dir, 'package.json'), 'utf8');

        strip(dir);

        assert.equal(readFileSync(join(dir, 'package.json'), 'utf8'), before);
      });
    });
  });
});
