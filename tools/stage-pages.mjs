/**
 * Static Pages release: npm run build && node tools/stage-pages.mjs /absolute/NEW/output
 * The parent must exist outside the checkout. Output must not exist; nothing is overwritten.
 * Upload the CONTENTS to the existing ashen-oath Pages project (main). The build/ directory
 * alone is not a release: Vite serves canonical /assets/ through dev/preview middleware only.
 */
import { createHash } from 'node:crypto';
import { constants, copyFileSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = realpathSync(fileURLToPath(new URL('..', import.meta.url)));
const arg = process.argv[2];
if (process.argv.length !== 3 || !isAbsolute(arg)) throw Error('Usage: node tools/stage-pages.mjs /absolute/NEW/output');
const requested = resolve(arg);
const out = join(realpathSync(dirname(requested)), basename(requested));
const outside = (parent, child) => { const r = relative(parent, child); return r === '..' || r.startsWith('..' + sep) || isAbsolute(r); };
if (!outside(root, out)) throw Error('Output must be outside this checkout');
const b = join(root, 'build');
const names = new Map();
const sane = p => typeof p === 'string' && /^[A-Za-z0-9_./-]+$/.test(p) && !p.split('/').some(s => !s || s.startsWith('.'));
function add(base, p, expectedHash) {
  if (!sane(p)) throw Error('Invalid release path: ' + p);
  const src = join(base, p);
  if (realpathSync(src) !== src || !lstatSync(src).isFile()) throw Error('Non-regular source: ' + p);
  const old = names.get(p);
  if (old && (old.src !== src || old.sha && expectedHash && old.sha !== expectedHash)) throw Error('Conflicting release entry: ' + p);
  if (expectedHash && !/^[a-f0-9]{64}$/.test(expectedHash)) throw Error('Invalid expected checksum: ' + p);
  names.set(p, { src, sha: expectedHash ?? old?.sha });
}
const json = p => JSON.parse(readFileSync(p, 'utf8'));
const vite = json(join(b, '.vite/manifest.json'));
const seen = new Set();
function graph(k) {
  if (seen.has(k)) return;
  seen.add(k);
  const e = vite[k];
  if (!e) throw Error('Missing Vite chunk: ' + k);
  for (const p of [e.file, ...e.css ?? [], ...e.assets ?? []]) {
    if (!p.startsWith('app/')) throw Error('Unexpected build path: ' + p);
    add(b, p);
  }
  for (const dep of [...e.imports ?? [], ...e.dynamicImports ?? []]) graph(dep);
}
add(b, 'index.html');
graph('index.html');
// scenePacks.ts emits content-addressed binary packs outside Vite's import graph.
for (const p of readdirSync(join(b, 'app'))) {
  if (extname(p) === '.bin') {
    const bytes = readFileSync(join(b, 'app', p));
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
    if (!p.endsWith('-' + hash + '.bin')) throw Error('Pack name does not match content: ' + p);
    add(b, 'app/' + p);
  }
}
const manifest = 'assets/manifest-v2.json';
add(root, manifest);
const catalog = json(join(root, manifest));
function asset(p, sha) {
  if (!p?.startsWith('assets/')) throw Error('Unexpected canonical asset path: ' + p);
  add(root, p, sha);
}
for (const f of catalog.files) {
  if (!f.sha256) throw Error('Missing asset checksum: ' + f.path);
  asset(f.path, f.sha256);
  if (f.delivery) asset(f.delivery);
}
for (const f of catalog.animationSources) if (f.path.startsWith('assets/')) asset(f.path, f.sha256);
for (const n of ['NotoSerifCJK-OFL-1.1','Noto-CJK-system-copyright','Phaser-MIT','React-MIT','ReactDOM-MIT','Kenney-Impact-Sounds-CC0','Kenney-RPG-Audio-CC0'])
  add(root, 'LICENSES/' + n + '.txt');
for (const [p, f] of names) if (f.sha && createHash('sha256').update(readFileSync(f.src)).digest('hex') !== f.sha) throw Error('Asset checksum mismatch: ' + p);

// Exclusive directory creation: a partial or previous release is never silently replaced.
mkdirSync(out);
let bytes = 0;
for (const p of [...names.keys()].sort()) {
  const target = join(out, p);
  mkdirSync(dirname(target), { recursive:true });
  copyFileSync(names.get(p).src, target, constants.COPYFILE_EXCL);
  bytes += lstatSync(target).size;
}
console.log(JSON.stringify({ output:out, files:names.size, canonicalEntries:catalog.files.length, bytes, entry:vite['index.html'].file }));
