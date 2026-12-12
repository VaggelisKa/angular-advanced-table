#!/usr/bin/env node
// Usage: node tools/nightly-source-commit.mjs <version> [--repository <owner/name>]
//          [--package <name>] [--registry <url>]
// Prints the commit sha recorded in the version's npm provenance, or exits 1.

import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const SLSA_PROVENANCE_V1 = 'https://slsa.dev/provenance/v1';
const IN_TOTO_PAYLOAD = 'application/vnd.in-toto+json';
const GIT_SHA = /^[0-9a-f]{40}$/;

function npmPackageUrl(packageName, version) {
  return `pkg:npm/${packageName.replace(/^@/, '%40')}@${version}`;
}

export function sourceCommit(attestations, { packageName, version, repository }) {
  const label = `${packageName}@${version}`;

  const provenance = (attestations?.attestations ?? []).find((entry) => entry?.predicateType === SLSA_PROVENANCE_V1);
  if (!provenance) throw new Error(`${label} has no SLSA provenance attestation`);

  const envelope = provenance.bundle?.dsseEnvelope;
  if (envelope?.payloadType !== IN_TOTO_PAYLOAD || typeof envelope.payload !== 'string') {
    throw new Error(`${label} provenance has no in-toto statement`);
  }

  let statement;
  try {
    statement = JSON.parse(Buffer.from(envelope.payload, 'base64').toString('utf8'));
  } catch {
    throw new Error(`${label} provenance statement is not valid JSON`);
  }

  const expectedSubject = npmPackageUrl(packageName, version);
  if (!(statement.subject ?? []).some((entry) => entry?.name === expectedSubject)) {
    throw new Error(`${label} provenance describes a different package (expected subject ${expectedSubject})`);
  }

  const repositoryUriPrefix = `git+https://github.com/${repository}@`.toLowerCase();
  const source = (statement.predicate?.buildDefinition?.resolvedDependencies ?? []).find(
    (entry) => typeof entry?.uri === 'string' && entry.uri.toLowerCase().startsWith(repositoryUriPrefix)
  );
  const commit = source?.digest?.gitCommit;
  if (typeof commit !== 'string' || !GIT_SHA.test(commit)) {
    throw new Error(`${label} provenance names no source commit from ${repository}`);
  }

  return commit;
}

function parseArguments(argv) {
  const options = {
    package: 'ng-advanced-table',
    registry: 'https://registry.npmjs.org',
    repository: process.env.GITHUB_REPOSITORY
  };
  const positional = [];

  for (let index = 0; index < argv.length; index++) {
    const flag = /^--(package|registry|repository)$/.exec(argv[index]);
    if (flag) {
      options[flag[1]] = argv[++index];
    } else {
      positional.push(argv[index]);
    }
  }

  return { ...options, version: positional[0] };
}

async function main() {
  const { package: packageName, registry, repository, version } = parseArguments(process.argv.slice(2));
  if (!version || !repository) {
    throw new Error('usage: nightly-source-commit.mjs <version> --repository <owner/name> (or set GITHUB_REPOSITORY)');
  }

  const url = `${registry.replace(/\/+$/, '')}/-/npm/v1/attestations/${packageName.replace('/', '%2f')}@${version}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);

  console.log(sourceCommit(await response.json(), { packageName, version, repository }));
}

const invokedDirectly = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));

if (invokedDirectly) {
  main().catch((error) => {
    console.error(`nightly-source-commit: ${error.message}`);
    process.exit(1);
  });
}
