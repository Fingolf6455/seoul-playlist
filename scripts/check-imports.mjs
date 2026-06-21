// Static import-graph checker. No deps. Verifies every import in src/ resolves and
// every NAMED import from our own modules is actually exported. Mirrors the
// index.html importmap for bare specifiers. Run: node scripts/check-imports.mjs
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bare = { 'three': 'vendor/three.module.js', 'three/addons/': 'vendor/addons/' };

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, out);
    else if (name.endsWith('.js')) out.push(p);
  }
  return out;
}

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

function parseImports(src) {
  const out = [];
  const re = /import\s+(?:([\w*\s{},$]+?)\s+from\s+)?["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(src))) out.push({ clause: (m[1] || '').trim(), spec: m[2] });
  return out;
}

function parseExports(src) {
  const names = new Set();
  let hasDefault = false;
  let m;
  const re1 = /export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z0-9_$]+)/g;
  while ((m = re1.exec(src))) names.add(m[1]);
  const re2 = /export\s*\{([^}]*)\}/g;
  while ((m = re2.exec(src))) {
    for (const part of m[1].split(',')) {
      const seg = part.trim(); if (!seg) continue;
      const as = seg.split(/\s+as\s+/);
      names.add((as[1] || as[0]).trim());
    }
  }
  if (/export\s+default/.test(src)) hasDefault = true;
  return { names, hasDefault };
}

function importedNames(clause) {
  const res = { named: [], hasDefault: false };
  if (!clause) return res;
  const brace = clause.match(/\{([^}]*)\}/);
  if (brace) {
    for (const part of brace[1].split(',')) {
      const seg = part.trim(); if (!seg) continue;
      res.named.push(seg.split(/\s+as\s+/)[0].trim());
    }
  }
  const head = clause.replace(/\{[^}]*\}/, '').replace(/\*\s+as\s+[A-Za-z0-9_$]+/, '').trim().replace(/^,|,$/g, '').trim();
  if (head && /^[A-Za-z0-9_$]+$/.test(head)) res.hasDefault = true;
  return res;
}

const rel = (p) => p.replace(root + '/', '');
const errors = [];
const cache = new Map();
const getExports = (f) => (cache.has(f) ? cache.get(f) : (cache.set(f, parseExports(stripComments(readFileSync(f, 'utf8')))), cache.get(f)));

const files = walk(join(root, 'src'));
for (const file of files) {
  const src = stripComments(readFileSync(file, 'utf8'));
  for (const { clause, spec } of parseImports(src)) {
    let target;
    if (spec.startsWith('.')) target = resolve(dirname(file), spec);
    else if (spec === 'three') target = join(root, bare.three);
    else if (spec.startsWith('three/addons/')) target = join(root, bare['three/addons/'], spec.slice('three/addons/'.length));
    else { errors.push(`${rel(file)}: unknown bare import '${spec}'`); continue; }

    if (!existsSync(target)) { errors.push(`${rel(file)}: cannot resolve '${spec}' -> ${rel(target)}`); continue; }

    if (spec.startsWith('.')) {
      const { named, hasDefault } = importedNames(clause);
      const ex = getExports(target);
      for (const n of named) if (!ex.names.has(n)) errors.push(`${rel(file)}: '${n}' not exported by ${rel(target)}`);
      if (hasDefault && !ex.hasDefault) errors.push(`${rel(file)}: default import but no default export in ${rel(target)}`);
    }
  }
}

if (errors.length) {
  console.error(`✗ import check: ${errors.length} problem(s)`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log(`✓ import check passed (${files.length} files)`);
