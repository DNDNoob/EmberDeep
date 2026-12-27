// node tools/dup_check.mjs  -- fails if a file in src/ defines its own copy of a helper that already lives in a shared module.
// Scans src/*.js only. Skips src/lib/ (the shared home), src/classic.js (frozen legacy renderer) and src/art/.
// Also: no file in src/ may import a model listed in the asset catalog (src/assets/) from anywhere but src/assets/ or the shared modules it wraps.
// To forbid a new duplicate: add a row to RULES. For an intentional exception: add a row to ALLOW with a reason.
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const SKIP_FILES = new Set(['classic.js']);

// ---- the table: one row per shared helper --------------------------------------------------------------------------------
// id:   short name shown in the failure message and used by ALLOW
// re:   what a local definition looks like (matched per file; JS rules are matched against the source with strings left in)
// only: if set, files other than these are not scanned for the rule (sculpt.js is the home of the SDF helpers, so it is skipped via skip)
// skip: files that legitimately define it (the shared home)
// use:  where to import it from instead
const def = name => new RegExp(String.raw`(?:^|[\s,;(])(?:function\s+${name}\s*\(|(?:const|let|var)\s+${name}\s*=\s*(?:\([^)]*\)|[\w$]+)\s*=>|${name}\s*=\s*(?:\([^)]*\)|[\w$]+)\s*=>)`, 'm');
const RULES = [
  {id: 'mulberry32',   re: /0x6D2B79F5/i,        use: "mulberry32 from './lib/rng.js' (alias it if you need another name)"},
  {id: 'hashStr',      re: /2166136261/,         use: "hashStr from './lib/rng.js'"},
  {id: 'lcg',          re: /1664525/,            use: "lcg from './lib/rng.js'"},
  {id: 'clamp',        re: def('clamp'),         use: "clamp (or clampMM for THREE.MathUtils semantics) from './lib/math.js'"},
  {id: 'lerp',         re: def('lerp'),          use: "lerp from './lib/math.js'"},
  {id: 'rankXp',       re: def('rankXp'),        use: "rankXp from './lib/math.js'"},
  {id: 'angD',         re: def('angD'),       use: "angDiff from './lib/anim.js' (import {angDiff as angD} if you want the short name)"},
  {id: 'turnTo',       re: def('turnTo'),     use: "turnToward from './lib/anim.js'"},
  {id: 'TAU',          re: /(?:const|let|var)\s+TAU\s*=|[,;]\s*TAU\s*=\s*(?:2\s*\*\s*)?Math\.PI/, use: "TAU from './lib/math.js'"},
  {id: 'smin',         re: def('smin'),          skip: ['sculpt.js'], use: "smin from './sculpt.js'"},
  {id: 'smax',         re: def('smax'),          skip: ['sculpt.js'], use: "smax from './sculpt.js'"},
  {id: 'sdSphere',     re: def('sdSphere'),      skip: ['sculpt.js'], use: "sdSphere from './sculpt.js'"},
  {id: 'sdBox',        re: def('sdBox'),         skip: ['sculpt.js'], use: "sdBox from './sculpt.js'"},
  {id: 'sdCapsule',    re: def('sdCapsule'),     skip: ['sculpt.js'], use: "sdCapsule from './sculpt.js'"},
  // melee math (src/lib/melee.js): arcs, the swing clock and the host's check on a guest's swing
  {id: 'inArc',               re: def('inArc'),               use: "inArc from './lib/melee.js'"},
  {id: 'arcTargets',          re: def('arcTargets'),          use: "arcTargets from './lib/melee.js'"},
  {id: 'createSwing',         re: def('createSwing'),         use: "createSwing from './lib/melee.js'"},
  {id: 'validateRemoteSwing', re: def('validateRemoteSwing'), use: "validateRemoteSwing from './lib/melee.js'"},
  // the sound synth lives in src/sfx.js (named sounds in src/sfx/, see docs/sound.md)
  {id: 'tone synth',   re: /function\s+tone\s*\(\s*freq\b/,   skip: ['sfx.js'], use: "tone from './sfx.js' (or play a named sound with sfx('name'))"},
  {id: 'noise synth',  re: /function\s+noise\s*\(\s*dur\b/,   skip: ['sfx.js'], use: "noise from './sfx.js' (or play a named sound with sfx('name'))"},
  // material factories that live in src/lib/materials.js (stone, wood, metal, cloth, painted, lamp, glow and glass are common local
  // variable names, so only the glass factory is matched by name; its shader is matched by body so a renamed copy is caught too)
  {id: 'glassMaterial', re: /(?:function\s+glassMaterial\s*\(|(?:const|let|var)\s+glassMaterial\s*=)/, use: "glass from './lib/materials.js' (glass({basic:true,...}) for the flat pane)"},
  {id: 'ribbed glass shader', re: /varying vec2 vGl;/, use: "glass from './lib/materials.js'"},
  // GLSL chunks that live in src/lib/glsl.js: matched by their body, so a renamed copy is still caught
  {id: 'GLSL HASH21',   re: /fract\(sin\(dot\(\w+,\s*vec2\(127\.1,\s*311\.7\)\)\)\s*\*\s*43758\.5453\)/,            use: "HASH21 from './lib/glsl.js'"},
  {id: 'GLSL HASH31',   re: /fract\(sin\(dot\(\w+,\s*vec3\(127\.1,\s*311\.7,\s*74\.7\)\)\)\s*\*\s*43758\.5453\)/,   use: "HASH31 from './lib/glsl.js'"},
  {id: 'GLSL HASH31C',  re: /fract\(sin\(dot\(\w+,\s*vec3\(12\.9898,\s*78\.233,\s*37\.719\)\)\)\s*\*\s*43758\.5453\)/, use: "HASH31C from './lib/glsl.js'"},
];

// ---- intentional exceptions: 'file:rule' -> reason ---------------------------------------------------------------------------
const ALLOW = {
  'kepler-system.js:lcg': 'different output: keeps the low digits and scales by 10000, not a plain 0..1 float',
  'npc_kit.js:lcg': 'double-precision multiply with modulo and a -0.5 offset (a centered jitter), not the shared generator',
  'ranger-overlook.js:clamp': 'clamp(x,a=0,b=1) with default bounds and min/max order; a different signature from the shared clamp',
  'forest.js:GLSL HASH31C': 'inline per-pixel grain one-liner in the hedge patch, not a function chunk',
};

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const files = readdirSync(root).filter(f => f.endsWith('.js') && !SKIP_FILES.has(f)).sort();
const used = new Set(), fails = [];
for (const f of files) {
  const src = readFileSync(resolve(root, f), 'utf8');
  for (const r of RULES) {
    if (r.skip && r.skip.includes(f)) continue;
    const hit = src.match(r.re);
    if (!hit) continue;
    const key = f + ':' + r.id;
    if (ALLOW[key]) { used.add(key); continue; }
    const line = src.slice(0, hit.index).split('\n').length;
    fails.push(`${f}:${line}  defines its own ${r.id}: import ${r.use}`);
  }
}

// ---- asset catalog rule: names exported by src/assets/{creatures,props,characters}.js may only be imported from src/assets/ ----------
const CATALOG_FILES = ['creatures.js', 'props.js', 'characters.js', 'orrery.js', 'market.js', 'siege.js'];
const KIT_HELPERS = new Set(['material', 'group', 'mesh', 'batch']);   // generic names creatures.js shares with stillwood-detail.js; not models
const WRAPPED = new Set(['nature.js', 'npc_kit.js', 'npc_recipes.js', 'ranger-model.js']);   // shared modules the catalog re-exports from
const catalogNames = new Set();
for (const cf of CATALOG_FILES) {
  const s = readFileSync(resolve(root, 'assets', cf), 'utf8');
  for (const m of s.matchAll(/^export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([\w$]+)/gm)) catalogNames.add(m[1]);
  for (const m of s.matchAll(/^export\s*\{([^}]*)\}/gm)) for (const n of m[1].split(',')) { const nm = n.trim().split(/\s+as\s+/).pop(); if (nm) catalogNames.add(nm); }
}
for (const n of KIT_HELPERS) catalogNames.delete(n);
for (const f of files) {
  const src = readFileSync(resolve(root, f), 'utf8');
  for (const m of src.matchAll(/import\s*(?:[\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*'([^']+)'/g)) {
    const from = m[2];
    if (/(^|\/)assets\//.test(from) || WRAPPED.has(from.split('/').pop())) continue;
    for (const n of m[1].split(',')) {
      const name = n.trim().split(/\s+as\s+/)[0];
      if (catalogNames.has(name)) fails.push(`${f}:${src.slice(0, m.index).split('\n').length}  imports catalog asset ${name} from ${from}: import it from './assets/...' (see src/assets/index.js)`);
    }
  }
}
// ---- catalog-first rule: a model with its own pose(t,{...}) belongs in src/assets/ -----------------------------------------------------
// Any file under src/ (outside src/assets/, src/lib/ and classic.js) that assigns userData.pose is building a model of its own. Files listed
// here already did before the rule and are tolerated (migrate them when touched); a new file fails. Models without a pose are not detected.
const LEGACY_POSE = new Set(['ranger-model.js', 'game.js', 'room-mob-exhibits.js', 'avatars/rigs.js']);
const walk = (d, rel = '') => readdirSync(d, {withFileTypes: true}).flatMap(e => e.isDirectory() ? (['assets', 'lib'].includes(e.name) && !rel ? [] : walk(resolve(d, e.name), rel + e.name + '/')) : (e.name.endsWith('.js') && e.name !== 'classic.js' ? [rel + e.name] : []));
const poseSeen = new Set();
for (const f of walk(root)) {
  const src = readFileSync(resolve(root, f), 'utf8'), hit = src.match(/userData\.pose\s*=[^=]/);
  if (!hit) continue;
  if (LEGACY_POSE.has(f)) { poseSeen.add(f); continue; }
  fails.push(`${f}:${src.slice(0, hit.index).split('\n').length}  builds a model with its own userData.pose outside src/assets/: put the model in src/assets/ with an ASSETS entry and keep only placement and behavior here`);
}
for (const f of LEGACY_POSE) if (!poseSeen.has(f)) fails.push(`LEGACY_POSE entry '${f}' no longer assigns userData.pose: remove it from tools/dup_check.mjs`);
const stale = Object.keys(ALLOW).filter(k => !used.has(k));
for (const k of stale) fails.push(`ALLOW entry '${k}' no longer matches anything: remove it from tools/dup_check.mjs`);
if (fails.length) {
  console.log('dup_check FAILED\n  ' + fails.join('\n  ') + '\nShared helpers live in src/lib/ (math, rng, glsl, materials) and src/sculpt.js; see "Reuse, don\'t copy" in AGENTS.md. For a true exception, add it to ALLOW with a reason.');
  process.exit(1);
}
console.log(`dup_check ok: ${files.length} files, ${RULES.length} rules, ${catalogNames.size} catalog names, ${used.size} allowed exceptions`);
