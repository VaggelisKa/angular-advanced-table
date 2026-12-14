#!/usr/bin/env node
// Cleans built library manifests before they are packed/published.
//
// 1. Removes the `nx` key. The 4 libs carry their Nx project config in `package.json`
//    under an `nx` key (Nx idiom). ng-packagr copies unknown top-level keys verbatim into
//    the dist manifest (its strip-list does NOT include `nx` — see ng-packagr
//    write-package.transform.js), so without this step the `nx` build config would ship
//    inside the published npm tarball.
// 2. Removes the `tslib` dependency that ng-packagr injects. ng-packagr adds `tslib` to
//    `dependencies` whenever the source manifest does not declare it, whether or not the
//    emitted code imports it. The library builds with `importHelpers` off at ES2022, so
//    no emitted file imports `tslib`. The dependency is only dropped after scanning the
//    built JavaScript: if any file ever imports `tslib` again, it stays declared.
//
// Usage: node tools/strip-nx-manifest.mjs <distPackageRoot> [<distPackageRoot> ...]
//   e.g. node tools/strip-nx-manifest.mjs dist/libs/ng-advanced-table

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const TSLIB_REFERENCE = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)['"]tslib(?:\/[^'"]*)?['"]/;

function findTslibImport(root) {
  for (const entry of readdirSync(root, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !/\.(?:mjs|cjs|js)$/.test(entry.name)) continue;
    const file = join(entry.parentPath, entry.name);
    if (TSLIB_REFERENCE.test(readFileSync(file, 'utf8'))) return file;
  }
  return null;
}

const roots = process.argv.slice(2);
if (roots.length === 0) {
  console.error('usage: strip-nx-manifest.mjs <distPackageRoot> [<distPackageRoot> ...]');
  process.exit(1);
}

for (const root of roots) {
  const manifest = join(root, 'package.json');
  if (!existsSync(manifest)) {
    console.error(`strip-nx: ${manifest} not found — run the build first`);
    process.exit(1);
  }
  const pkg = JSON.parse(readFileSync(manifest, 'utf8'));
  let changed = false;

  if ('nx' in pkg) {
    delete pkg.nx;
    changed = true;
    console.log(`strip-nx: removed nx key from ${manifest}`);
  }

  if (pkg.dependencies && 'tslib' in pkg.dependencies) {
    const importer = findTslibImport(root);
    if (importer) {
      console.log(`strip-nx: kept tslib in ${manifest}; ${importer} imports it`);
    } else {
      delete pkg.dependencies.tslib;
      if (Object.keys(pkg.dependencies).length === 0) delete pkg.dependencies;
      changed = true;
      console.log(`strip-nx: removed unused tslib dependency from ${manifest}`);
    }
  }

  if (changed) {
    writeFileSync(manifest, JSON.stringify(pkg, null, 2) + '\n');
  } else {
    console.log(`strip-nx: ${manifest} already clean`);
  }
}
