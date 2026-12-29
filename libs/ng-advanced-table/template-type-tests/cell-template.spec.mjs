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

const expectedErrors = () =>
  readFileSync(fixture, 'utf8')
    .split('\n')
    .flatMap((text, index) => {
      const match = /expect-error (TS\d+)/.exec(text);

      return match ? [`cell-template.fixture.ts:${index + 2}:${match[1]}`] : [];
    });

const reportedErrors = (output) =>
  [...output.replace(/\x1b\[[0-9;]*m/g, '').matchAll(/^(.+?):(\d+):\d+ - error (\w+):/gm)].map(
    ([, file, line, code]) => `${file}:${line}:${code}`
  );

describe('FEATURE: public type contracts and natTableCell bindings', () => {
  describe('GIVEN: consumer fixtures with valid types and marked invalid bindings', () => {
    describe('WHEN: the Angular compiler type-checks them with strictTemplates', () => {
      it('THEN: it reports an error on every marked line and nowhere else', () => {
        const result = spawnSync(process.execPath, [ngc, '-p', project], { encoding: 'utf8' });
        const output = `${result.stdout}${result.stderr}`;
        const expected = expectedErrors();

        assert.ifError(result.error);
        assert.equal(result.status, 1, output);
        assert.ok(expected.length >= 4, 'the fixture marks its expected errors');
        assert.deepEqual(reportedErrors(output).sort(), expected.sort(), output);
      });
    });
  });
});
