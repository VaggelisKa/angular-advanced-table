// Compiles `cell-template.fixture.ts` with the Angular compiler and checks that
// `natTableCell` templates reject exactly the bindings marked by `expect-error`:
// a wrong cell component, a mismatched value, an unknown column id, and an
// annotated column array whose value stays `unknown`. A regression to `any`
// would drop those errors and fail this test.
//
// Run with `pnpm run test:template-types`.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const compilerCliManifest = createRequire(import.meta.url).resolve('@angular/compiler-cli/package.json');
const ngc = join(dirname(compilerCliManifest), JSON.parse(readFileSync(compilerCliManifest, 'utf8')).bin.ngc);
const project = fileURLToPath(new URL('./tsconfig.json', import.meta.url));
const fixture = fileURLToPath(new URL('./cell-template.fixture.ts', import.meta.url));

/** `line:TScode` for the line after every `expect-error` marker in the fixture. */
const expectedErrors = () =>
  readFileSync(fixture, 'utf8')
    .split('\n')
    .flatMap((text, index) => {
      const match = /expect-error (TS\d+)/.exec(text);

      return match ? [`${index + 2}:${match[1]}`] : [];
    });

/** `line:TScode` for every error the compiler reports in the fixture (ANSI colors stripped). */
const reportedErrors = (output) =>
  [...output.replace(/\x1b\[[0-9;]*m/g, '').matchAll(/cell-template\.fixture\.ts:(\d+):\d+ - error (TS\d+)/g)].map(
    ([, line, code]) => `${line}:${code}`
  );

describe('FEATURE: natTableCell template type-checking', () => {
  describe('GIVEN: a fixture with valid and marked invalid cell template bindings', () => {
    describe('WHEN: the Angular compiler type-checks it with strictTemplates', () => {
      it('THEN: it reports an error on every marked line and nowhere else', () => {
        const result = spawnSync(process.execPath, [ngc, '-p', project], { encoding: 'utf8' });
        const output = `${result.stdout}${result.stderr}`;
        const expected = expectedErrors();

        assert.ok(expected.length >= 4, 'the fixture marks its expected errors');
        assert.deepEqual(reportedErrors(output).sort(), expected.sort(), output);
      });
    });
  });
});
