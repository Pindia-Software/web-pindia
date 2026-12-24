/**
 * imagenes.mjs: último retoque de los <img> del HTML compilado (páginas y blog).
 *
 * - Sin width/height: los lee del fichero, para que el navegador reserve el hueco (CLS).
 * - Si junto a foto.webp existen foto-800.webp o foto-1200.webp, añade el srcset.
 *   El `sizes` se puede fijar en la propia etiqueta; si no, vale el de por defecto.
 *
 * - Imagen para compartir: si existe assets/img/og/<ruta>.jpg (npm run og), escribe
 *   og:image y twitter:image. La paginación del blog usa la de su listado.
 *
 * Crear las variantes: npm run img -- assets/img/…/foto.webp
 */
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT   = join(dirname(fileURLToPath(import.meta.url)), '..');
const ANCHOS = [800, 1200];
const SIZES  = '(max-width: 768px) 100vw, 60vw';
const cache  = new Map();

function medidas(ruta) {
  if (cache.has(ruta)) return cache.get(ruta);
  const b = readFileSync(ruta);
  const tipo = b.toString('latin1', 12, 16);
  let m = null;
  if (tipo === 'VP8X') m = [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (tipo === 'VP8 ') m = [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (tipo === 'VP8L') { const n = b.readUInt32LE(21); m = [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  cache.set(ruta, m);
  return m;
}

/* '/' → inicio.jpg · '/blog/posts/x/' → blog-posts-x.jpg */
export const nombreOG = ruta =>
  `${ruta.replace(/\/page\/\d+\/?$/, '').split('/').filter(Boolean).join('-') || 'inicio'}.jpg`;

function compartir(html) {
  const ruta = html.match(/rel="canonical"\s+href="https:\/\/pindia\.es([^"]*)"/)?.[1];
  if (ruta === undefined) return html;
  const f = `assets/img/og/${nombreOG(ruta)}`;
  if (!existsSync(join(ROOT, f))) {
    if (!/og:image"/.test(html)) console.warn(`  ⚠️  ${ruta}: sin imagen para compartir (npm run og -- ${ruta})`);
    return html;
  }
  const alt = html.match(/og:title"\s+content="([^"]*)"/)?.[1] ?? '';
  const url = `https://pindia.es/${f}`;
  const og = `
  <meta property="og:image"        content="${url}">
  <meta property="og:image:type"   content="image/jpeg">
  <meta property="og:image:width"  content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt"    content="${alt}">`;
  html = html.replace(/\n[ \t]*<meta (?:property="og:image|name="twitter:(?:image|card))[^>]*>/g, '');
  return html.replace(/(<meta property="og:title"[^>]*>)/, () => `${html.match(/<meta property="og:title"[^>]*>/)[0]}${og}
  <meta name="twitter:card"  content="summary_large_image">
  <meta name="twitter:image" content="${url}">`);
}

export function imagenes(html) {
  return compartir(html).replace(/<img\b[^>]*?\ssrc="\/(assets\/[^"?]+\.webp)"[^>]*>/g, (tag, src) => {
    const ruta = join(ROOT, src);
    if (!existsSync(ruta)) return tag;
    const m = medidas(ruta);
    if (!m) return tag;
    let extra = '';
    if (!/\swidth=/.test(tag) && !/\sheight=/.test(tag)) extra += ` width="${m[0]}" height="${m[1]}"`;
    if (!/\ssrcset=/.test(tag)) {
      const v = ANCHOS.map(a => [src.replace(/\.webp$/, `-${a}.webp`), a]).filter(([f]) => existsSync(join(ROOT, f)));
      if (v.length) {
        extra += ` srcset="${[...v, [src, m[0]]].map(([f, a]) => `/${f} ${a}w`).join(', ')}"`;
        if (!/\ssizes=/.test(tag)) extra += ` sizes="${SIZES}"`;
      }
    }
    if (!/\ssrcset=/.test(tag + extra)) tag = tag.replace(/\ssizes="[^"]*"/, '');
    return extra ? tag.replace(/\s*\/?>$/, `${extra}>`) : tag;
  });
}
