// Regenerates the typed contracts from the JSON Schemas in ./schemas.
//
//   node packages/contracts/generate.mjs           rewrite the generated files
//   node packages/contracts/generate.mjs --check   fail if they are stale
//
// The schemas are the only source of truth (ARCHITECTURE.md section 8A.1,
// F-PY-1). zod/TS goes to src/generated/ for the harness; Pydantic v2 goes to
// python/harness_py/src/harness_py/contracts/ for the sidecars and Cressida.
// Never edit either output by hand.
//
// --check regenerates into a scratch directory and compares bytes, so it is
// honest on a dirty tree and needs no git. Both generators are pinned and run
// with timestamps disabled, so equal inputs must give equal bytes; a diff means
// someone edited a generated file or forgot to regenerate.

import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import {
  mkdtempSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..', '..');

const SCHEMA_DIR = join(here, 'schemas');
const TS_OUT = join(here, 'src', 'generated');
const PY_OUT = join(repoRoot, 'python', 'harness_py', 'src', 'harness_py', 'contracts');

const BANNER = 'Generated from packages/contracts/schemas. Do not edit by hand.';
// datamodel-codegen inserts the header verbatim, so it has to be valid Python.
const PY_BANNER = `# ${BANNER}`;

/**
 * Absolute path to a dependency's CLI entry point, so no shell is involved and
 * the .cmd shims in node_modules/.bin are never touched.
 *
 * The manifest is found by walking up from the resolved entry point rather than
 * by resolving `<pkg>/package.json`, because a package with an `exports` map
 * need not expose its own manifest -- json-schema-to-zod does not.
 */
function binOf(pkg, binName) {
  let dir = dirname(require.resolve(pkg));
  for (;;) {
    const manifestPath = join(dir, 'package.json');
    if (safeStat(manifestPath)) {
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      if (manifest.name === pkg) {
        const bin = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin?.[binName];
        if (!bin) throw new Error(`${pkg} declares no bin ${binName}`);
        return join(dir, bin);
      }
    }
    const up = dirname(dir);
    if (up === dir) throw new Error(`could not find the package manifest for ${pkg}`);
    dir = up;
  }
}

function run(label, exe, args) {
  const r = spawnSync(exe, args, { stdio: 'inherit', cwd: repoRoot });
  if (r.error) throw new Error(`${label} failed to start: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${label} exited ${r.status}`);
}

/** PascalCase export name and snake_case module name, taken from the schema. */
function namesFor(schemaFile) {
  const schema = JSON.parse(readFileSync(join(SCHEMA_DIR, schemaFile), 'utf8'));
  if (!schema.title) throw new Error(`${schemaFile} has no title to name the type after`);
  const stem = schemaFile.replace(/\.schema\.json$/, '');
  return { title: schema.title, tsFile: `${stem}.ts` };
}

function generateTs(outDir) {
  mkdirSync(outDir, { recursive: true });
  const cli = binOf('json-schema-to-zod', 'json-schema-to-zod');
  for (const schemaFile of schemaFiles()) {
    const { title, tsFile } = namesFor(schemaFile);
    const out = join(outDir, tsFile);
    run(`json-schema-to-zod ${schemaFile}`, process.execPath, [
      cli,
      '--input', join(SCHEMA_DIR, schemaFile),
      '--output', out,
      '--name', title,
      '--type', title, // export `type X` beside `const X`; --type takes the name
      '--module', 'esm',
      '--zodVersion', '4',
    ]);
    writeFileSync(out, `// ${BANNER}\n${unknownNotAny(readFileSync(out, 'utf8'), tsFile)}`);
  }
}

/**
 * json-schema-to-zod renders an object with unconstrained values as
 * `z.record(z.string(), z.any())`, and no spelling of the schema changes that
 * (true, {} and {"not": false} were all tried). `any` is banned in this
 * codebase and ARCHITECTURE.md section 6 specifies `z.unknown()` for the
 * HarnessEvent payload, so the generator substitutes it here. Deterministic and
 * reapplied on every run, so the --check comparison still holds. zod's
 * `unknown` accepts exactly what `any` accepts; only the inferred type differs,
 * which is the whole point.
 */
function unknownNotAny(code, label) {
  const out = code.replaceAll('z.any()', 'z.unknown()');
  if (out.includes('z.any()')) throw new Error(`${label} still contains z.any()`);
  return out;
}

function generatePy(outDir) {
  mkdirSync(outDir, { recursive: true });
  // Whole-directory input, which datamodel-codegen requires to be matched by a
  // directory output: it refuses to merge several schemas into one module.
  run('datamodel-codegen', 'uv', [
    'run',
    '--project', join(repoRoot, 'python'),
    'datamodel-codegen',
    '--input', SCHEMA_DIR,
    '--input-file-type', 'jsonschema',
    '--output', outDir,
    '--output-model-type', 'pydantic_v2.BaseModel',
    '--target-python-version', '3.11',
    '--disable-timestamp', // determinism: the check compares bytes
    '--custom-file-header', PY_BANNER,
    '--use-annotated',
    '--use-standard-collections',
    '--use-union-operator',
    '--use-subclass-enum',
    '--strict-nullable',
    '--use-schema-description',
    '--use-field-description',
    '--formatters', 'ruff-format',
  ]);

  for (const pyFile of readdirSync(outDir).filter((f) => f.endsWith('.py')).sort()) {
    const full = join(outDir, pyFile);
    writeFileSync(full, objectNotAny(readFileSync(full, 'utf8'), pyFile));
  }
  writeFileSync(join(outDir, '__init__.py'), reexports(outDir));
  // Re-format: the substitutions above shorten lines that ruff had already laid
  // out, and `ruff check` runs over this directory like any other Python.
  run('ruff format', 'uv', [
    'run',
    '--project', join(repoRoot, 'python'),
    'ruff', 'format',
    '--no-cache', // a .ruff_cache beside the output would look like generated code
    outDir,
  ]);

  // Last, after every tool has had its turn: datamodel-codegen and ruff write
  // CRLF on Windows, but .gitattributes stores these files as LF. Left alone,
  // the Windows CI runner would regenerate CRLF, compare it against an LF
  // checkout and report every contract stale. The TS side needs no such step
  // because writeFileSync does not translate newlines.
  for (const pyFile of readdirSync(outDir).filter((f) => f.endsWith('.py')).sort()) {
    const full = join(outDir, pyFile);
    writeFileSync(full, readFileSync(full, 'utf8').replaceAll('\r\n', '\n'));
  }
}

/**
 * The Python counterpart of unknownNotAny. datamodel-codegen renders an
 * unconstrained object as `dict[str, Any]`, but mypy here runs with
 * `disallow_any_explicit`, so an explicit `Any` would fail this project's own
 * gate. `object` is Python's `unknown`: it accepts every value and forces a
 * narrowing check before use, which is what ARCHITECTURE.md section 6 asks for.
 */
function objectNotAny(code, label) {
  let out = code.replaceAll('dict[str, Any]', 'dict[str, object]');
  // Drop the now-unused import rather than leave ruff's F401 to trip over it.
  if (!/\bAny\b/.test(out.replace(/^from typing import .*$/gm, ''))) {
    out = out.replace(/^(from typing import .*)$/gm, (line) =>
      line.replace(/\bAny, /, '').replace(/, Any\b/, ''),
    );
  }
  if (/\bAny\b/.test(out)) throw new Error(`${label} still refers to Any`);
  return out;
}

/**
 * datamodel-codegen writes an `__init__.py` holding nothing but the header, so
 * `from harness_py.contracts import HarnessEvent` would fail. ARCHITECTURE.md
 * section 8A.1 says Python imports the models from `harness_py.contracts`, so
 * the generator fills it in. Each schema's title is its model class, and the
 * module that defines it is found by looking rather than by guessing at
 * datamodel-codegen's file naming.
 */
function reexports(outDir) {
  const lines = [];
  const names = [];
  for (const schemaFile of schemaFiles()) {
    const { title } = namesFor(schemaFile);
    const needle = new RegExp(`^class ${title}\\(BaseModel\\):`, 'm');
    const module = readdirSync(outDir)
      .filter((f) => f.endsWith('.py') && f !== '__init__.py')
      .sort()
      .find((f) => needle.test(readFileSync(join(outDir, f), 'utf8')));
    if (!module) throw new Error(`no generated module defines class ${title}`);
    lines.push(`from ${'.' + module.replace(/\.py$/, '')} import ${title}`);
    names.push(title);
  }
  const all = names.sort().map((n) => `    "${n}",`).join('\n');
  return `${PY_BANNER}\n\n${lines.sort().join('\n')}\n\n__all__ = [\n${all}\n]\n`;
}

function schemaFiles() {
  const files = readdirSync(SCHEMA_DIR).filter((f) => f.endsWith('.schema.json')).sort();
  if (files.length === 0) throw new Error(`no schemas in ${SCHEMA_DIR}`);
  return files;
}

function filesUnder(dir) {
  const out = new Map();
  const walk = (d) => {
    if (!safeStat(d)) return;
    for (const entry of readdirSync(d).sort()) {
      // Tool caches are not generated code; nothing generated starts with a dot.
      if (entry.startsWith('.')) continue;
      const full = join(d, entry);
      if (statSync(full).isDirectory()) walk(full);
      else out.set(relative(dir, full).split('\\').join('/'), readFileSync(full));
    }
  };
  walk(dir);
  return out;
}

function safeStat(p) {
  try {
    return statSync(p);
  } catch {
    return null;
  }
}

function compareDir(label, committedDir, freshDir) {
  const committed = filesUnder(committedDir);
  const fresh = filesUnder(freshDir);
  const problems = [];
  for (const [name, bytes] of fresh) {
    if (!committed.has(name)) problems.push(`${label}/${name} is missing`);
    else if (!committed.get(name).equals(bytes)) problems.push(`${label}/${name} is stale`);
  }
  for (const name of committed.keys()) {
    if (!fresh.has(name)) problems.push(`${label}/${name} is not generated by any schema`);
  }
  return problems;
}

function main() {
  const check = process.argv.includes('--check');
  if (!check) {
    // Remove first: a schema that is deleted must take its output with it.
    rmSync(TS_OUT, { recursive: true, force: true });
    rmSync(PY_OUT, { recursive: true, force: true });
    generateTs(TS_OUT);
    generatePy(PY_OUT);
    console.log(`contracts: generated ${schemaFiles().length} schemas into TS and Python`);
    return;
  }

  const scratch = mkdtempSync(join(tmpdir(), 'harness-contracts-'));
  try {
    generateTs(join(scratch, 'ts'));
    generatePy(join(scratch, 'py'));
    const problems = [
      ...compareDir(relative(repoRoot, TS_OUT), TS_OUT, join(scratch, 'ts')),
      ...compareDir(relative(repoRoot, PY_OUT), PY_OUT, join(scratch, 'py')),
    ];
    if (problems.length > 0) {
      console.error('contracts are out of date with packages/contracts/schemas:');
      for (const p of problems) console.error(`  ${p}`);
      console.error('run `pnpm contracts:gen` and commit the result.');
      process.exitCode = 1;
      return;
    }
    console.log('contracts: generated code matches the schemas');
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

main();
