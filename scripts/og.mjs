#!/usr/bin/env node
/**
 * og.mjs: hace la imagen que se ve al compartir cada enlace (1200×630, JPG).
 *
 *   npm run og                              todas las páginas
 *   npm run og -- /blog/posts/mi-post/      solo esas rutas
 *
 * Necesita el servidor local (python3 -m http.server 8080, u otro con OG_BASE)
 * y Google Chrome. Escribe assets/img/og/<ruta-con-guiones>.jpg; después,
 * npm run build pone la imagen en los metadatos (scripts/imagenes.mjs).
 */
import { spawn } from 'child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { tmpdir } from 'os';
import { fileURLToPath } from 'url';
import { nombreOG } from './imagenes.mjs';

const ROOT   = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE   = process.env.OG_BASE || 'http://localhost:8080';
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PUERTO = 9333;

const todas = [...readFileSync(join(ROOT, 'sitemap.xml'), 'utf8').matchAll(/<loc>https:\/\/pindia\.es([^<]*)<\/loc>/g)]
  .map(m => m[1] || '/').filter(r => !/\/page\/\d/.test(r));
const rutas = process.argv.slice(2).length ? process.argv.slice(2) : todas;

/* Se ejecuta dentro de la página: monta la tarjeta con lo que ya hay en ella */
async function tarjeta() {
  const $ = s => document.querySelector(s);
  const css = document.createElement('style');
  css.textContent = `
    .cookie-banner, .wa, .ar-cursor, .pn__toggle, .pn-tinte, .skip-link, .intro { display: none !important; }
    *, *::before, *::after { animation-duration: .001s !important; animation-delay: 0s !important; transition: none !important; }
    .og { position: fixed; inset: 0; z-index: 99999; overflow: hidden; background: var(--papel); color: var(--letra); }
    .og__logo { position: absolute; left: 56px; top: 44px; width: 190px; height: auto; }
    .og__txt { position: absolute; left: 60px; margin: 0; }
    .og--papel .og__txt { top: 150px; bottom: 52px; width: 590px; display: flex; align-items: flex-end; font: 400 100px/.96 var(--serif); letter-spacing: -.04em; text-wrap: balance; }
    .og--papel.og--sola .og__txt { width: 1080px; font: 800 150px/.9 var(--sans); letter-spacing: -.055em; text-transform: uppercase; }
    .og--papel .og__foto { position: absolute; inset: 0 0 0 auto; width: 500px; height: 630px; max-height: none; aspect-ratio: auto; object-fit: cover; }
    .og--caso .og__logo { width: 160px; left: 60px; top: 36px; }
    .og--caso .og__txt { top: 116px; white-space: nowrap; font: 800 170px/.95 var(--sans); letter-spacing: -.055em; text-transform: uppercase; color: var(--coral); }
    .og--caso .og__foto { position: absolute; left: 60px; top: 300px; width: 1080px; max-width: none; height: auto; }
    .og--objeto .og__titulo { position: absolute; left: 60px; top: 132px; margin: 0; display: grid; justify-items: start; row-gap: 10px; color: #000; font: 800 62px/1 var(--sans); letter-spacing: -.05em; text-transform: uppercase; white-space: nowrap; }
    .og--objeto .og__titulo b { font-weight: 800; font-size: 228px; line-height: .8; letter-spacing: -.06em; margin-left: -.03em; color: var(--coral); }
    .og--objeto .og__kick { position: absolute; left: 60px; bottom: 52px; margin: 0; width: 600px; color: var(--navy); font: italic 400 42px/1.1 var(--serif); letter-spacing: -.02em; text-wrap: balance; }
    .og--objeto .og__objeto { position: absolute; right: 0; bottom: 0; max-width: 440px; max-height: 236px; width: auto; height: auto; }`;
  document.head.append(css);

  const caso = $('.in-hero--caso'), post = $('.post'), portada = $('.bl-portada');
  const objeto = $('.ar-hero__objeto, .in-objeto'), legal = !caso && !post && !portada && !objeto;
  if (objeto) {
    /* Como el hero: línea pequeña, palabra gigante y objeto */
    const og = document.createElement('div'), logo = new Image(), tit = document.createElement('p'), kick = document.createElement('p');
    og.className = 'og og--objeto';
    og.style.cssText = '--papel:#EFEEEA;--letra:#000';
    logo.className = 'og__logo'; logo.src = '/assets/icons/logo-nav-tinta.svg';
    tit.className = 'og__titulo';
    for (const parte of $('.ar-hero__title').children) {
      const el = document.createElement(parte.matches('.in-gigante, .ar-hero__rot') ? 'b' : 'span');
      el.textContent = parte.textContent.trim();
      tit.append(el);
    }
    kick.className = 'og__kick'; kick.textContent = $('.ar-hero__kick').textContent.trim();
    const cosa = objeto.cloneNode();
    ['srcset', 'sizes', 'style'].forEach(a => cosa.removeAttribute(a));
    cosa.style.transform = getComputedStyle(objeto).transform; /* el de la home va del revés */
    cosa.className = 'og__objeto';
    og.append(logo, cosa, tit, kick);
    document.body.append(og);
    await Promise.all([logo.decode(), cosa.decode()]);
    await document.fonts.ready;
    for (const el of tit.children) {
      let c = parseFloat(getComputedStyle(el).fontSize);
      while (el.offsetWidth > 1080 && c > 30) el.style.fontSize = `${--c}px`;
    }
  }
  if (caso || post || portada || legal) {
    const og = document.createElement('div'), logo = new Image(), txt = document.createElement('p');
    og.className = `og ${caso ? 'og--caso' : 'og--papel'}`;
    txt.className = 'og__txt';
    const t = document.createElement('span');
    t.textContent = (caso ? [...document.querySelectorAll('.in-migas li')].pop() : post ? $('.post__title') : portada ? $('.bl-portada__titulo') : $('h1')).textContent.trim();
    txt.append(t);
    if (caso) og.style.cssText = '--papel:#000;--letra:#fff';
    if (legal) { og.style.cssText = '--papel:#EFEEEA;--letra:#000'; og.classList.add('og--sola'); }
    og.append(logo, txt);
    const foto = (caso ? $('.in-escena__img') : post ? $('.post__cover') : portada ? $('.blog-card__cover') : null)?.cloneNode();
    /* La captura de esta ficha tiene la mitad de arriba vacía */
    if (location.pathname.includes('clinica-alvarez-novoa')) foto.src = '/assets/img/case-alvarez-novoa/web-historia.webp';
    if (foto) { foto.removeAttribute('srcset'); foto.loading = 'eager'; foto.classList.add('og__foto'); og.append(foto); }
    (caso ? document.body : post || portada || document.body).append(og);
    const oscuro = caso || getComputedStyle(og).color === 'rgb(255, 255, 255)';
    logo.className = 'og__logo';
    logo.src = `/assets/icons/logo-nav${oscuro ? '' : '-tinta'}.svg`;
    await Promise.all([...og.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
    await document.fonts.ready;
    /* El texto, tan grande como quepa */
    let c = parseFloat(getComputedStyle(txt).fontSize);
    const cabe = () => caso ? t.offsetWidth <= 1080 : t.offsetHeight <= txt.clientHeight && t.scrollWidth <= txt.clientWidth && t.offsetWidth <= txt.clientWidth;
    while (!cabe() && c > 30) txt.style.fontSize = `${--c}px`;
    if (caso) txt.style.top = `${200 - txt.offsetHeight / 2}px`;
  }
  await document.fonts.ready;
  await new Promise(r => setTimeout(r, 500));
  return true;
}

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PUERTO}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'og-'))}`, 'about:blank'], { stdio: 'ignore' });
const espera = ms => new Promise(r => setTimeout(r, ms));
let fallos = 0;
try {
  let pagina;
  for (let i = 0; i < 40 && !pagina; i++) {
    await espera(250);
    pagina = await fetch(`http://127.0.0.1:${PUERTO}/json/new?about:blank`, { method: 'PUT' }).then(r => r.json()).catch(() => null);
  }
  if (!pagina) throw new Error('Chrome no arranca');
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = mal; });
  let id = 0, alCargar = () => {};
  const pendientes = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { pendientes.get(m.id)(m); pendientes.delete(m.id); }
    if (m.method === 'Page.loadEventFired') alCargar();
  };
  const cdp = (method, params = {}) => new Promise((ok, mal) => {
    pendientes.set(++id, m => m.error ? mal(new Error(m.error.message)) : ok(m.result));
    ws.send(JSON.stringify({ id, method, params }));
  });
  await cdp('Page.enable');
  await cdp('Emulation.setScrollbarsHidden', { hidden: true });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  mkdirSync(join(ROOT, 'assets/img/og'), { recursive: true });
  for (const ruta of rutas) {
    const estado = await fetch(BASE + ruta).then(r => r.status).catch(() => 0);
    const url = estado === 200 ? ruta : `${ruta}.html`; /* http.server no quita el .html */
    if (estado !== 200 && !(await fetch(BASE + url).then(r => r.ok).catch(() => false))) { console.error(`  ✗ ${ruta}: no responde`); fallos++; continue; }
    const cargada = new Promise(r => { alCargar = r; });
    await cdp('Page.navigate', { url: BASE + url });
    await cargada;
    const { exceptionDetails: e } = await cdp('Runtime.evaluate', { expression: `(${tarjeta})()`, awaitPromise: true });
    if (e) { console.error(`  ✗ ${ruta}: ${e.exception?.description}`); fallos++; continue; }
    const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 86 });
    writeFileSync(join(ROOT, 'assets/img/og', nombreOG(ruta)), Buffer.from(data, 'base64'));
    console.log(`  ${ruta}`);
  }
  ws.close();
} finally { chrome.kill(); }
process.exit(fallos ? 1 : 0);
