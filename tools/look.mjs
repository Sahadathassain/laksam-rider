// Quick look: builds nothing, drives the served build and saves a few views.
// Usage: with-preview.sh -- node tools/look.mjs <outDir> [views.json]
import fs from 'node:fs';
const { launch } = await import(process.env.WEB_GAME_CAPTURE);
const [out, file] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const views = JSON.parse(fs.readFileSync(file, 'utf8'));
const page = await launch({ width: 1280, height: 720, gpu: true });
const t0 = Date.now();
await page.goto(`${process.env.URL}?debug`, { ready: '!!window.__game' });
try {
  await page.until(`__store.get().screen === 'menu' || __store.get().error`, 90000);
} catch (e) {
  console.log('not ready', await page.ev('JSON.stringify([__store.get().loading, __store.get().error])'));
}
console.log('ready ms', Date.now() - t0, await page.ev('__store.get().error'), JSON.stringify(page.errors.slice(0, 3)).slice(0, 1500));
for (const v of views) {
  if (v.size) await page.viewport(...v.size);
  const r = v.js ? await page.ev(`(() => { ${v.js} })()`) : 0;
  await new Promise((k) => setTimeout(k, v.wait ?? 700));
  await page.shot(`${out}/${v.name}.png`);
  console.log(v.name, r ?? '', JSON.stringify(await page.ev('__game.diagnostics()')));
}
console.log('errors', JSON.stringify([...new Set(page.errors)].slice(0, 6)).slice(0, 3000));
await page.close();
