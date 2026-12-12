#!/usr/bin/env node
// Prints the git commit a published `ng-advanced-table` version was built
// from, read from its npm provenance attestation.
//
// Why this exists: the release soak gate has to know whether `@next` is the
// nightly built from the exact commit it is about to release. The `-next.N`
// suffix cannot answer that on its own: tools/set-nightly-version.mjs restarts
// the counter whenever a landing plan raises the preview base and floors it
// above already-published counters, so mapping a suffix back to a commit means
// re-deriving that scheme in a second place and keeping the two in step.
// Provenance is independent of the version string: the nightly publishes with
// `--provenance`, and its SLSA statement names the source commit directly.
//
// Usage:
//   node tools/nightly-source-commit.mjs <version> [--repository <owner/name>]
//     [--package <name>] [--registry <url>]
//
// `--repository` defaults to $GITHUB_REPOSITORY and is required one way or the
// other: an attestation naming a different repository is rejected. Prints the
// 40-character sha on stdout and exits 0, or explains on stderr and exits 1.
// The caller decides what a failure means; the soak gate treats it as "not
// soaked", so a registry hiccup can delay a release but never force one out.

import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const SLSA_PROVENANCE_V1 = 'https://slsa.dev/provenance/v1';
const IN_TOTO_PAYLOAD = 'application/vnd.in-toto+json';
const GIT_SHA = /^[0-9a-f]{40}$/;

/** Package URL npm uses as the attestation subject. Scoped names encode `@`. */
function purl(packageName, version) {
  return `pkg:npm/${packageName.replace(/^@/, '%40')}@${version}`;
}

/**
 * The source commit recorded in the SLSA provenance among `attestations` (the
 * registry's `/-/npm/v1/attestations/<pkg>@<version>` response body).
 *
 * Throws with a readable reason when the provenance is missing, describes a
 * different package version, or was built from a repository other than
 * `repository` (`owner/name`, compared case-insensitively as GitHub does).
 */
export function sourceCommit(attestations, { packageName, version, repository }) {
  const provenance = (attestations?.attestations ?? []).find((entry) => entry?.predicateType === SLSA_PROVENANCE_V1);
  if (!provenance) {
    throw new Error(`${packageName}@${version} has no SLSA provenance attestation`);
  }

  const envelope = provenance.bundle?.dsseEnvelope;
  if (envelope?.payloadType !== IN_TOTO_PAYLOAD || typeof envelope.payload !== 'string') {
    throw new Error(`${packageName}@${version} provenance has no in-toto statement`);
  }

  let statement;
  try {
    statement = JSON.parse(Buffer.from(envelope.payload, 'base64').toString('utf8'));
  } catch {
    throw new Error(`${packageName}@${version} provenance statement is not valid JSON`);
  }

  const subject = purl(packageName, version);
  if (!(statement.subject ?? []).some((entry) => entry?.name === subject)) {
    throw new Error(`${packageName}@${version} provenance describes a different package (expected subject ${subject})`);
  }

  const source = `git+https://github.com/${repository}@`.toLowerCase();
  const dependency = (statement.predicate?.buildDefinition?.resolvedDependencies ?? []).find(
    (entry) => typeof entry?.uri === 'string' && entry.uri.toLowerCase().startsWith(source)
  );
  const commit = dependency?.digest?.gitCommit;
  if (typeof commit !== 'string' || !GIT_SHA.test(commit)) {
    throw new Error(`${packageName}@${version} provenance names no source commit from ${repository}`);
  }

  return commit;
}

function parseArguments(argv) {
  const options = { package: 'ng-advanced-table', registry: 'https://registry.npmjs.org', repository: process.env.GITHUB_REPOSITORY };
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
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }

  console.log(sourceCommit(await response.json(), { packageName, version, repository }));
}

const invokedDirectly = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));

if (invokedDirectly) {
  main().catch((error) => {
    console.error(`nightly-source-commit: ${error.message}`);
    process.exit(1);
  });
}
