#!/usr/bin/env node
// Guards the published package against three regressions that only show up in the built artifact:
//
//   1. Size. Each entry point's FESM bundle has a gzipped ceiling in
//      tools/package-size-budget.json.
//   2. Entry-point layering. A deep relative import across an entry-point
//      boundary silently inlines the code instead of keeping it tree-shakeable.
//   3. Leftover comments, which tools/strip-package-comments.mjs takes out after the build.
//
// Usage: node tools/check-package-size.mjs [distDir]

import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { basename, resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const toolsDir = dirname(fileURLToPath(import.meta.url));
const distDir = resolve(process.cwd(), process.argv[2] ?? 'dist/libs/ng-advanced-table');
const budget = JSON.parse(readFileSync(join(toolsDir, 'package-size-budget.json'), 'utf8'));

const STATIC_IMPORT = /(?:from|import)\s*['"]([^'"]+)['"]/g;
const DYNAMIC_IMPORT = /import\(\s*['"]([^'"]+)['"]/g;

const LEFTOVER_COMMENT = /<!--|istanbul ignore/;

const specifiersIn = (source, pattern) => Array.from(source.matchAll(pattern), (match) => match[1]);

/**
 * Includes the chunks that a dynamic `import()` splits off. `initialSpecifiers` leaves out what
 * only loads on demand.
 */
function readEntryPoint(bundlePath) {
  const sources = new Map();
  const specifiers = new Set();
  const initialSpecifiers = new Set();

  const visit = (path, isOnDemand) => {
    const seen = sources.get(path);

    // A chunk can be reached both ways; the static way counts.
    if (seen && (isOnDemand || !seen.isOnDemand)) return;

    const source = readFileSync(path);
    const text = source.toString('utf8');

    sources.set(path, { source, isOnDemand });

    for (const specifier of specifiersIn(text, STATIC_IMPORT)) {
      if (specifier.startsWith('.')) {
        visit(join(dirname(path), specifier), isOnDemand);
        continue;
      }

      specifiers.add(specifier);
      if (!isOnDemand) initialSpecifiers.add(specifier);
    }

    for (const specifier of specifiersIn(text, DYNAMIC_IMPORT)) {
      if (specifier.startsWith('.')) visit(join(dirname(path), specifier), true);
      else specifiers.add(specifier);
    }
  };

  visit(bundlePath, false);

  const files = [...sources.values()].map(({ source }) => source);

  return {
    rawBytes: files.reduce((sum, source) => sum + source.byteLength, 0),
    gzipBytes: files.reduce((sum, source) => sum + gzipSync(source).byteLength, 0),
    specifiers,
    initialSpecifiers,
    commentedFiles: [...sources].filter(([, { source }]) => LEFTOVER_COMMENT.test(source)).map(([path]) => basename(path))
  };
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} kB`;
const failures = [];
const rows = [];

for (const entry of budget.entryPoints) {
  const bundlePath = join(distDir, entry.fesm);
  let bundle;

  try {
    bundle = readEntryPoint(bundlePath);
  } catch {
    failures.push(`${entry.name}: missing bundle or chunk at ${entry.fesm} — was the package built?`);
    continue;
  }

  const { rawBytes, gzipBytes, specifiers, initialSpecifiers, commentedFiles } = bundle;
  const headroom = entry.maxGzipBytes - gzipBytes;
  const overBudget = gzipBytes > entry.maxGzipBytes;

  rows.push({
    name: entry.name,
    raw: kb(rawBytes),
    gzip: kb(gzipBytes),
    budget: kb(entry.maxGzipBytes),
    headroom: `${headroom < 0 ? '' : '+'}${kb(headroom)}`,
    status: overBudget ? 'OVER' : 'ok'
  });

  if (overBudget) {
    failures.push(`${entry.name}: gzipped ${kb(gzipBytes)} exceeds budget ${kb(entry.maxGzipBytes)} by ${kb(-headroom)}.`);
  }

  for (const file of commentedFiles) {
    failures.push(`${entry.name}: ${file} still has code comments — was it built with build:packages?`);
  }

  for (const forbidden of entry.forbiddenImports) {
    if (specifiers.has(forbidden)) {
      failures.push(`${entry.name}: imports '${forbidden}', which must stay out of this bundle.`);
    }
  }

  for (const forbidden of entry.forbiddenInitialImports ?? []) {
    if (initialSpecifiers.has(forbidden)) {
      failures.push(`${entry.name}: imports '${forbidden}' up front, which must only load on demand.`);
    }
  }
}

console.table(rows);

if (failures.length > 0) {
  console.error('\nPackage size / layering check failed:\n');

  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }

  console.error(
    '\nA large jump in a companion bundle usually means a deep relative import across an\n' +
      'entry-point boundary inlined code that should have stayed a package import.\n' +
      'If the growth is legitimate, raise the ceiling in tools/package-size-budget.json\n' +
      'and say why in the PR body.\n'
  );
  process.exit(1);
}

console.log('\nAll entry points within size budget, and entry-point layering holds.\n');
