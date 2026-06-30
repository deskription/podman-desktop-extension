// Bundles the Deskription default definitions into a single JSON file the
// backend imports at build time. Reads every YAML document under the sibling
// `deskription` repository's `definitions/` folder.
//
// Source can be overridden with DESKRIPTION_DEFINITIONS_DIR; by default it
// resolves the sibling checkout at ../deskription/definitions.

import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

const definitionsDir =
  process.env.DESKRIPTION_DEFINITIONS_DIR ?? resolve(repoRoot, '..', 'deskription', 'definitions');

const outFile = resolve(repoRoot, 'packages', 'backend', 'src', 'generated', 'bundled-definitions.json');

const DESKRIPTION_API_VERSION = 'deskription.io/v1alpha1';
const KNOWN_KINDS = new Set(['Resource', 'ResourceTable', 'ResourceDetails']);

function walkYaml(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkYaml(full));
    } else if (entry.isFile() && /\.ya?ml$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

function isDeskriptionDoc(doc) {
  return (
    !!doc &&
    typeof doc === 'object' &&
    doc.apiVersion === DESKRIPTION_API_VERSION &&
    KNOWN_KINDS.has(doc.kind)
  );
}

function main() {
  mkdirSync(dirname(outFile), { recursive: true });

  if (!existsSync(definitionsDir)) {
    console.warn(
      `[build-definitions] definitions dir not found at ${definitionsDir}; writing empty bundle. ` +
        `Set DESKRIPTION_DEFINITIONS_DIR to point at the deskription repo's definitions/ folder.`,
    );
    writeFileSync(outFile, JSON.stringify([], null, 2) + '\n');
    return;
  }

  const definitions = [];
  let fileCount = 0;
  for (const file of walkYaml(definitionsDir)) {
    fileCount++;
    const docs = yaml.loadAll(readFileSync(file, 'utf8'));
    for (const doc of docs) {
      if (isDeskriptionDoc(doc)) {
        definitions.push(doc);
      } else if (doc) {
        console.warn(`[build-definitions] skipping non-Deskription document in ${file}`);
      }
    }
  }

  writeFileSync(outFile, JSON.stringify(definitions, null, 2) + '\n');
  console.log(
    `[build-definitions] bundled ${definitions.length} definitions from ${fileCount} files -> ${outFile}`,
  );
}

main();
