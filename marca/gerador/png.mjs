// Exporta os PNGs da marca a partir dos SVGs. Uso: node png.mjs <pasta marca/>
import { chromium } from "playwright"; // npm i playwright
import fs from 'fs';
const M = process.argv[2];
const jobs = [];
const svgDir = `${M}/logo/svg`, pngDir = `${M}/logo/png`; fs.mkdirSync(pngDir, { recursive: true });
for (const f of fs.readdirSync(svgDir)) {
  const base = f.replace('.svg', '');
  if (f.startsWith('mecano-horizontal')) jobs.push([`${svgDir}/${f}`, `${pngDir}/${base}.png`, { w: 1600 }]);
  else if (f.startsWith('mecano-vertical')) jobs.push([`${svgDir}/${f}`, `${pngDir}/${base}.png`, { w: 1000 }]);
  else if (f.startsWith('mecano-simbolo')) { for (const s of [128, 512, 1024]) jobs.push([`${svgDir}/${f}`, `${pngDir}/${base}-${s}.png`, { w: s }]); }
  else if (f === 'mecano-favicon.svg') { for (const s of [16, 32, 48]) jobs.push([`${svgDir}/${f}`, `${pngDir}/${base}-${s}.png`, { w: s }]); }
  else if (f === 'mecano-icone-app.svg') { for (const s of [180, 192, 512]) jobs.push([`${svgDir}/${f}`, `${pngDir}/${base}-${s}.png`, { w: s }]); }
}
const appDir = `${M}/aplicacoes`, appPng = `${M}/aplicacoes/png`; fs.mkdirSync(appPng, { recursive: true });
for (const f of fs.readdirSync(appDir).filter(f => f.endsWith('.svg'))) {
  jobs.push([`${appDir}/${f}`, `${appPng}/${f.replace('.svg', '.png')}`, { w: f.startsWith('cartao') ? 1880 : 1080, fonts: f.includes('verso') }]);
}
const browser = await chromium.launch();
const ctx = await browser.newContext();
const cache = new Map();
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, async route => {
  const u = route.request().url();
  if (!cache.has(u)) { const r = await fetch(u, { headers: { 'user-agent': route.request().headers()['user-agent'] } }); cache.set(u, { status: r.status, headers: { 'content-type': r.headers.get('content-type') || '', 'access-control-allow-origin': '*' }, body: Buffer.from(await r.arrayBuffer()) }); }
  await route.fulfill(cache.get(u));
});
const page = await ctx.newPage();
for (const [src, out, { w, fonts }] of jobs) {
  const svg = fs.readFileSync(src, 'utf8');
  const vb = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  const h = Math.round(w * vb[3] / vb[2]);
  await page.setViewportSize({ width: w, height: h });
  const sized = svg.replace(/<svg([^>]*?)\swidth="[^"]*"\s+height="[^"]*"/, `<svg$1 width="${w}" height="${h}"`);
  await page.setContent(`<html><body style="margin:0;background:transparent">${sized}</body></html>`, { waitUntil: 'networkidle' });
  if (fonts) { await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300); }
  await page.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
}
console.log('png', jobs.length);
await browser.close();
