// node tools/asset_gallery.mjs [outDir=/tmp]  -- renders every entry of ASSETS (src/assets/index.js) into one labeled contact sheet: <outDir>/asset-gallery.png
// Bundles tools/asset_gallery_page.js with esbuild into a temp page (not part of index.html) and screenshots it with software GL.
// Props are shown at one seed (variant 0). Characters with no scene object (the Keeper's baked parts) get a label-only cell.
import {createRequire} from 'node:module';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {resolve, dirname} from 'node:path';
import {mkdirSync, writeFileSync} from 'node:fs';
import {build} from 'esbuild';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] || '/tmp'); mkdirSync(out, {recursive: true});
const r = await build({entryPoints: [root + '/tools/asset_gallery_page.js'], bundle: true, format: 'iife', write: false, target: 'es2020', define: {__KIT_HASH__: JSON.stringify('gallery')}});
const page = resolve(out, 'asset-gallery.html');
writeFileSync(page, '<!doctype html><meta charset="utf-8"><title>assets</title><body style="margin:0"><script>' + r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') + '</script>');
const b = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const pg = await b.newPage({viewport: {width: 1800, height: 1000}}), errs = [];
pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await pg.goto(pathToFileURL(page).href);
await pg.waitForFunction(() => window.__assets && window.__assets.ready, null, {timeout: 180000});
const {status, H} = await pg.evaluate(() => window.__assets);
await pg.setViewportSize({width: 1800, height: H});
const png = resolve(out, 'asset-gallery.png');
await pg.screenshot({path: png, fullPage: true});
await b.close();
const bad = Object.entries(status).filter(([, v]) => v.startsWith('ERR'));
console.log(png, Object.keys(status).length + ' assets', bad.length ? bad : 'all ok', errs.length ? errs : 'no console errors');
process.exit(bad.length || errs.length ? 1 : 0);
