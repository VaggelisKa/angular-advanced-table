import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { SLSA_PROVENANCE_V1, sourceCommit } from './nightly-source-commit.mjs';

const script = fileURLToPath(new URL('./nightly-source-commit.mjs', import.meta.url));
const PACKAGE_NAME = 'ng-advanced-table';
const REPOSITORY = 'VaggelisKa/angular-advanced-table';
const SHA = '26a10b2cf670ff2a765e41db8afd5b3b0055f1c0';
const UNATTESTED_VERSION = '9.9.9-next.1';
const OTHER_SHA = '6c94f2a0000000000000000000000000000000ff';

function registryAttestationsResponse({
  version = '2.19.0-next.1',
  subject = `pkg:npm/${PACKAGE_NAME}@${version}`,
  uri = `git+https://github.com/${REPOSITORY}@refs/heads/main`,
  gitCommit = SHA,
  predicateType = SLSA_PROVENANCE_V1
} = {}) {
  const envelope = (statement) => ({
    mediaType: 'application/vnd.dev.sigstore.bundle.v0.3+json',
    dsseEnvelope: {
      payloadType: 'application/vnd.in-toto+json',
      payload: Buffer.from(JSON.stringify(statement)).toString('base64'),
      signatures: []
    }
  });

  return {
    attestations: [
      {
        predicateType: 'https://github.com/npm/attestation/tree/main/specs/publish/v0.1',
        bundle: envelope({ subject: [{ name: subject }], predicate: { name: PACKAGE_NAME, version } })
      },
      {
        predicateType,
        bundle: envelope({
          subject: [{ name: subject }],
          predicate: { buildDefinition: { resolvedDependencies: [{ uri, digest: { gitCommit } }] } }
        })
      }
    ]
  };
}

const readSourceCommit = (body, version = '2.19.0-next.1', repository = REPOSITORY) =>
  sourceCommit(body, { packageName: PACKAGE_NAME, version, repository });

function runCli(args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, ...args], {
      env: { ...process.env, GITHUB_REPOSITORY: '', ...env },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('close', (status) => resolve({ status, stdout: stdout.trim(), stderr: stderr.trim() }));
  });
}

describe('FEATURE: Nightly source commit lookup', () => {
  let server;
  let registry;
  const requested = [];

  before(async () => {
    server = createServer((request, response) => {
      requested.push(request.url);
      const match = /^\/-\/npm\/v1\/attestations\/ng-advanced-table@(.+)$/.exec(request.url);
      if (!match || match[1] === UNATTESTED_VERSION) {
        response.writeHead(404).end('{}');
        return;
      }
      response
        .writeHead(200, { 'content-type': 'application/json' })
        .end(JSON.stringify(registryAttestationsResponse({ version: match[1] })));
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    registry = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => new Promise((resolve) => server.close(resolve)));

  describe('GIVEN: a nightly published with provenance from this repository', () => {
    describe('WHEN: reading its attestations', () => {
      it('THEN: it returns the source commit, matching the repository case-insensitively', () => {
        assert.equal(readSourceCommit(registryAttestationsResponse()), SHA);
        assert.equal(readSourceCommit(registryAttestationsResponse(), '2.19.0-next.1', REPOSITORY.toLowerCase()), SHA);
      });
    });

    describe('WHEN: running the CLI against the registry', () => {
      it('THEN: it prints the sha, taking the repository from GITHUB_REPOSITORY', async () => {
        const result = await runCli(['2.19.0-next.1', '--registry', `${registry}/`], { GITHUB_REPOSITORY: REPOSITORY });

        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stdout, SHA);
        assert.equal(requested.at(-1), '/-/npm/v1/attestations/ng-advanced-table@2.19.0-next.1');
      });
    });
  });

  describe('GIVEN: provenance that does not identify a commit of this repository', () => {
    describe('WHEN: reading its attestations', () => {
      it('THEN: it refuses rather than guessing', () => {
        assert.throws(() => readSourceCommit({ attestations: [] }), /no SLSA provenance/);
        assert.throws(
          () => readSourceCommit(registryAttestationsResponse({ predicateType: 'https://slsa.dev/provenance/v0.2' })),
          /no SLSA provenance/
        );
        assert.throws(
          () => readSourceCommit(registryAttestationsResponse({ subject: `pkg:npm/${PACKAGE_NAME}@2.18.0` })),
          /different package/
        );
        assert.throws(
          () => readSourceCommit(registryAttestationsResponse({ uri: 'git+https://github.com/someone/fork@refs/heads/main' })),
          /no source commit/
        );
        assert.throws(() => readSourceCommit(registryAttestationsResponse({ gitCommit: 'not-a-sha' })), /no source commit/);
        assert.notEqual(readSourceCommit(registryAttestationsResponse({ gitCommit: OTHER_SHA })), SHA);
      });
    });

    describe('WHEN: the registry has no attestations or the repository is unknown', () => {
      it('THEN: the CLI exits 1 with the reason on stderr and nothing on stdout', async () => {
        const missing = await runCli([UNATTESTED_VERSION, '--registry', registry, '--repository', REPOSITORY]);
        assert.equal(missing.status, 1);
        assert.equal(missing.stdout, '');
        assert.match(missing.stderr, /answered 404/);

        const unconfigured = await runCli(['2.19.0-next.1', '--registry', registry]);
        assert.equal(unconfigured.status, 1);
        assert.equal(unconfigured.stdout, '');
        assert.match(unconfigured.stderr, /usage:/);
      });
    });
  });
});
