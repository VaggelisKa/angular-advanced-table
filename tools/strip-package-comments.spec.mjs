import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { SourceMap } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import MagicString from 'magic-string';

const tool = fileURLToPath(new URL('./strip-package-comments.mjs', import.meta.url));

const SOURCE = [
  'const view = declare({ template: "<!-- One reason. -->\\n<b>{{ a }}</b><!-- Another. -->", styles: ["b{top:0}"] });',
  'const a = signal(1, ...ngDevMode ? [{ debugName: "a" }] : /* istanbul ignore next */ []), b = 2;',
  'const c = /* @__PURE__ */ create(a, b);',
  ''
].join('\n');

const STRIPPED = [
  'const view = declare({ template: "\\n<b>{{ a }}</b>", styles: ["b{top:0}"] });',
  'const a = signal(1, ...ngDevMode ? [{ debugName: "a" }] : []), b = 2;',
  'const c = /* @__PURE__ */ create(a, b);',
  ''
].join('\n');

/** The first position of `text`, zero-based. */
function positionOf(code, text) {
  const before = code.slice(0, code.indexOf(text)).split('\n');

  return [before.length - 1, before.at(-1).length];
}

function createPackage(t) {
  const root = mkdtempSync(join(tmpdir(), 'strip-package-comments-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const bundle = join(root, 'fesm2022/library.mjs');
  const map = new MagicString(SOURCE).generateMap({ source: 'library.ts', includeContent: true, hires: true });
  mkdirSync(join(root, 'fesm2022'));
  writeFileSync(bundle, SOURCE);
  writeFileSync(`${bundle}.map`, JSON.stringify({ ...map, file: 'library.mjs' }));

  return {
    strip: () => spawnSync(process.execPath, [tool, root], { encoding: 'utf8' }),
    read: () => ({ code: readFileSync(bundle, 'utf8'), map: readFileSync(`${bundle}.map`, 'utf8') })
  };
}

describe('FEATURE: Published bundles without comments', () => {
  describe('GIVEN: a bundle with template comments, a coverage hint and a pure annotation', () => {
    describe('WHEN: its comments are stripped', () => {
      it('THEN: only the pure annotation stays', (t) => {
        const library = createPackage(t);

        assert.equal(library.strip().status, 0);
        assert.equal(library.read().code, STRIPPED);
      });

      it('THEN: the source map still points at the original code', (t) => {
        const library = createPackage(t);
        library.strip();

        const { code, map } = library.read();
        const sourceMap = new SourceMap(JSON.parse(map));

        assert.deepEqual(sourceMap.payload.sourcesContent, [SOURCE]);

        for (const text of ['view', 'styles', 'signal', 'b = 2', 'create']) {
          const { originalSource, originalLine, originalColumn } = sourceMap.findEntry(...positionOf(code, text));

          assert.equal(originalSource, 'library.ts');
          assert.deepEqual([originalLine, originalColumn], positionOf(SOURCE, text), text);
        }
      });
    });

    describe('WHEN: they are stripped twice', () => {
      it('THEN: the second run changes nothing', (t) => {
        const library = createPackage(t);
        library.strip();
        const first = library.read();

        assert.equal(library.strip().status, 0);
        assert.deepEqual(library.read(), first);
      });
    });
  });

  describe('GIVEN: a folder without a built package', () => {
    describe('WHEN: its comments are stripped', () => {
      it('THEN: it fails and says to build first', () => {
        const { status, stderr } = spawnSync(process.execPath, [tool, join(tmpdir(), 'no-such-package')], { encoding: 'utf8' });

        assert.equal(status, 1);
        assert.match(stderr, /run the build first/);
      });
    });
  });
});
