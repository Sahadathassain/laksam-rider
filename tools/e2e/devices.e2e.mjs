import fs from 'node:fs';
import { check, done, open } from './lib.mjs';
const out = process.env.SHOTS;
if (out) fs.mkdirSync(out, { recursive: true });
let page;
const small = `(() => { const W = innerWidth, H = innerHeight; const bad = [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && !b.closest('ul.overflow-x-auto') && (r.left < -1 || r.right > W + 1) || r.width < 43 || r.height < 43; }).map(b => (b.ariaLabel || b.innerText).slice(0, 20) + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)); return JSON.stringify({ bad, over: document.documentElement.scrollWidth > W + 1, canvas: Math.abs(document.querySelector('canvas').clientWidth - W) < 2 }); })()`;
for (const [name, dev, landscape] of [['phone-landscape', 'iphone', true], ['phone-portrait', 'iphone', false], ['tablet', 'ipad', true]]) {
  if (!page) page = await open({}, (p) => p.device(dev, { landscape }));
  else {
    await page.device(dev, { landscape });
    await page.goto(`${process.env.URL}?debug`, { ready: '!!window.__game' });
    await page.until(`__store.get().screen === 'menu'`, 60000);
  }
  for (const s of ['menu', 'modes', 'garage', 'settings', 'map', 'help']) {
    await page.ev(`__game.go('menu'); __game.go('${s}'); 0`);
    await new Promise((r) => setTimeout(r, 420));
    const r = JSON.parse(await page.ev(small));
    check(`${name}: ${s} fits`, !r.bad.length && !r.over && r.canvas, r.bad.join('; '));
    if (out) await page.shot(`${out}/${name}-${s}.png`);
  }
  await page.ev(`__game.go('menu'); __game.play('traffic'); 0`);
  await page.until('__game.settled()', 30000);
  await page.until(`__game.missions.state === 'run' && document.querySelectorAll('[data-touch]').length === 6`, 15000);
  const r = JSON.parse(await page.ev(small));
  check(`${name}: riding controls fit`, !r.bad.length, r.bad.join('; '));
  // Controls, map and dial must not sit on top of each other.
  const lap = await page.ev(`(() => { const q = [...document.querySelectorAll('[data-touch], svg[role=img], [data-h=guide], canvas[aria-hidden], button[aria-label=Pause]')].map(e => [e.dataset.touch || e.dataset.h || e.getAttribute('aria-label') || 'map', e.getBoundingClientRect()]); const o = []; q.forEach(([a, r], i) => q.slice(i + 1).forEach(([b, s]) => { if (Math.min(r.right, s.right) - Math.max(r.left, s.left) > 2 && Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 2) o.push(a + '/' + b); })); return o.join(', '); })()`);
  check(`${name}: controls do not overlap`, lap === '', lap);
  const held = await page.ev(`(() => { const b = document.querySelector('[data-touch=up]'), r = b.getBoundingClientRect(); const e = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 1, pointerType: 'touch', clientX: r.x + 9, clientY: r.y + 9 })); const cap = b.setPointerCapture; b.setPointerCapture = () => {}; e('pointerdown'); const on = __game.input.touch.up; b.setPointerCapture = cap; return on; })()`);
  await new Promise((r) => setTimeout(r, 1500));
  check(`${name}: holding the throttle button rides`, held && (await page.ev('__game.bike.kmh > 4')), await page.ev('__game.bike.kmh.toFixed(0) + " km/h"'));
  if (out) await page.shot(`${out}/${name}-play.png`);
  await page.ev(`window.dispatchEvent(new Event('blur')); 0`);
  check(`${name}: losing focus releases the throttle`, !(await page.ev('__game.input.touch.up')));
}
await done(page);
