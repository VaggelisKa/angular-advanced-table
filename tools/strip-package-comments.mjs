#!/usr/bin/env node
// Takes out the comments that ng-packagr leaves in the bundles: HTML comments in the templates,
// which Angular's partial output ships as written, and the coverage hint that Angular adds to every
// signal's debug name. An app's own build drops both.
//
// Usage: node tools/strip-package-comments.mjs <distPackageRoot>
//   e.g. node tools/strip-package-comments.mjs dist/libs/ng-advanced-table

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import remapping from '@jridgewell/remapping';
import MagicString from 'magic-string';

const COMMENTS = /<!--[\s\S]*?-->|\/\* istanbul ignore next \*\/ /g;

const [root] = process.argv.slice(2);
if (!root) {
  console.error('usage: strip-package-comments.mjs <distPackageRoot>');
  process.exit(1);
}

const bundles = join(root, 'fesm2022');
if (!existsSync(bundles)) {
  console.error(`strip-comments: ${bundles} not found — run the build first`);
  process.exit(1);
}

let removed = 0;

for (const file of readdirSync(bundles).filter((name) => name.endsWith('.mjs'))) {
  const path = join(bundles, file);
  const code = new MagicString(readFileSync(path, 'utf8'));
  const comments = [...code.original.matchAll(COMMENTS)];
  if (comments.length === 0) continue;

  for (const { 0: comment, index } of comments) code.remove(index, index + comment.length);

  const map = JSON.parse(readFileSync(`${path}.map`, 'utf8'));
  const strippedMap = remapping([{ ...code.generateMap({ hires: true }), file }, map], () => null);

  writeFileSync(path, code.toString());
  writeFileSync(`${path}.map`, strippedMap.toString());
  removed += comments.length;
}

console.log(`strip-comments: removed ${removed} comments from ${bundles}`);
