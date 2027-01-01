#!/usr/bin/env node
// Compares the public API of the built package with tools/public-api.txt, so that a change to it
// shows in the pull request. Apps can extend our classes, so protected members count too, and so do
// the types that the package uses but doesn't export.
//
// Usage: node tools/check-public-api.mjs [distDir] [--update]

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import ts from 'typescript';

const recordPath = join(dirname(fileURLToPath(import.meta.url)), 'public-api.txt');
const { values, positionals } = parseArgs({ allowPositionals: true, options: { update: { type: 'boolean' } } });
const typesDir = resolve(process.cwd(), positionals[0] ?? 'dist/libs/ng-advanced-table', 'types');
const printer = ts.createPrinter({ removeComments: true, omitTrailingSemicolon: true });

const isPrivate = (member) =>
  (member.name && ts.isPrivateIdentifier(member.name)) || (ts.getCombinedModifierFlags(member) & ts.ModifierFlags.Private) !== 0;

const isExported = (statement) =>
  ts.canHaveModifiers(statement) && (ts.getModifiers(statement) ?? []).some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword);

/** The compiler writes `Signal`, `i0.Signal` or `import('@angular/core').Signal` as it sees fit. */
function withoutImportQualifiers(source) {
  const namespaces = new Set(
    source.statements
      .filter(ts.isImportDeclaration)
      .map(({ importClause }) => importClause?.namedBindings)
      .filter((bindings) => bindings && ts.isNamespaceImport(bindings))
      .map(({ name }) => name.text)
  );
  const isNamespace = (node) => ts.isIdentifier(node) && namespaces.has(node.text);

  const transform = (context) => {
    const visit = (node) => {
      if (ts.isQualifiedName(node) && isNamespace(node.left)) return node.right;
      if (ts.isPropertyAccessExpression(node) && isNamespace(node.expression)) return node.name;

      const visited = ts.visitEachChild(node, visit, context);

      return ts.isImportTypeNode(visited) && visited.qualifier && !visited.isTypeOf
        ? context.factory.createTypeReferenceNode(visited.qualifier, visited.typeArguments)
        : visited;
    };

    return (file) => ts.visitEachChild(file, visit, context);
  };

  return ts.transform(source, [transform]).transformed[0];
}

function describeEntryPoint(fileName) {
  const original = ts.createSourceFile(fileName, readFileSync(join(typesDir, fileName), 'utf8'), ts.ScriptTarget.Latest, true);
  const source = withoutImportQualifiers(original);
  const entryPoint = fileName.replace(/\.d\.ts$/, '').replace('ng-advanced-table-', 'ng-advanced-table/');
  const print = (node) => printer.printNode(ts.EmitHint.Unspecified, node, original).replace(/\s+/g, ' ');
  const lines = [];
  const add = (line) => lines.push(`${entryPoint}: ${line}`);

  const exportedNames = new Set(
    source.statements
      .filter((statement) => ts.isExportDeclaration(statement) && !statement.moduleSpecifier && statement.exportClause)
      .flatMap(({ exportClause }) => exportClause.elements ?? [])
      .map(({ name, propertyName }) => (propertyName ?? name).text)
  );

  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement)) continue;

    if (ts.isExportDeclaration(statement)) {
      const elements = statement.exportClause?.elements;

      if (!elements) add(print(statement));
      for (const element of elements ?? []) {
        if (element.propertyName || statement.moduleSpecifier) {
          add(`export { ${print(element).replace(/^type /, '')} }`);
        }
      }
      continue;
    }

    const name = statement.name?.text ?? statement.declarationList?.declarations[0].name.text;
    const visibility = isExported(statement) || exportedNames.has(name) ? '' : '(not exported) ';
    const describe = (text) => visibility + text.replace(/^(export )?(declare )?/, '');

    if (!ts.isClassDeclaration(statement) && !ts.isInterfaceDeclaration(statement)) {
      add(describe(print(statement)));
      continue;
    }

    const update = ts.isClassDeclaration(statement) ? ts.factory.updateClassDeclaration : ts.factory.updateInterfaceDeclaration;
    const { modifiers, typeParameters, heritageClauses } = statement;

    add(describe(print(update(statement, modifiers, statement.name, typeParameters, heritageClauses, []))).replace(/ ?\{ ?\}$/, ''));

    for (const member of statement.members) {
      if (!isPrivate(member)) add(`${name} > ${print(member)}`);
    }
  }

  return lines;
}

const api = readdirSync(typesDir)
  .filter((fileName) => fileName.endsWith('.d.ts'))
  .flatMap(describeEntryPoint)
  .sort();

if (values.update) {
  writeFileSync(recordPath, `${api.join('\n')}\n`);
  console.log(`Recorded ${api.length} lines of public API.`);
  process.exit(0);
}

const recorded = readFileSync(recordPath, 'utf8').trimEnd().split('\n');
const missingFrom = (lines, others) => {
  const known = new Set(others);

  return lines.filter((line) => !known.has(line));
};
const removed = missingFrom(recorded, api);
const added = missingFrom(api, recorded);

if (removed.length === 0 && added.length === 0) {
  console.log(`The public API is as recorded (${api.length} lines).`);
  process.exit(0);
}

console.error('The public API differs from tools/public-api.txt:\n');
for (const line of removed) console.error(`- ${line}`);
for (const line of added) console.error(`+ ${line}`);
console.error(
  `${
    removed.length > 0
      ? '\nA removed or changed line breaks apps, unless the new one still takes and gives all that the old one did.\n' +
        'Keep the old one, or ship a breaking change: a version plan that starts with `**Breaking:**`.\n'
      : ''
  }\nIf the change is meant, run \`pnpm run api:update\` and commit the record.\n`
);
process.exit(1);
