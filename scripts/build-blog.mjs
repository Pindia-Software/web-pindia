#!/usr/bin/env node
/**
 * build-blog.mjs: compilador de posts Markdown del blog de Pindia Software
 *
 * Lee:   /blog/src/posts/*.md
 * Genera:
 *   /blog/index.html                       (listado, página 1)
 *   /blog/page/<n>/index.html              (páginas siguientes)
 *   /blog/posts/<slug>/index.html          (post individual)
 *   /blog/rss.xml
 *   /sitemap.xml                           (regenerado con posts añadidos)
 *
 * Frontmatter soportado (YAML):
 *   title       (string, requerido)
 *   description (string)
 *   date        (YYYY-MM-DD, requerido)
 *   author      (string)
 *   tags        (lista)
 *   cover       (path absoluto a la imagen principal: hero + listado + og:image)
 *   coverAlt    (alt text del cover)
 *   images      (lista de { src, alt, caption }: galería al final del post)
 *   draft       (true/false, por defecto false)
 *
 * Markdown: sintaxis estándar + imágenes ![alt](/ruta) inline.
 */

import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync } from 'fs';
import { imagenes } from './imagenes.mjs';
import { execFileSync } from 'child_process';
import { join, basename, dirname } from 'path';
import { fileURLToPath } from 'url';

import matter from 'gray-matter';
import { marked } from 'marked';

// ── Config ───────────────────────────────────────────────────────────────────

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT      = join(__dirname, '..');
const POSTS_SRC = join(ROOT, 'blog', 'src', 'posts');
const POSTS_OUT = join(ROOT, 'blog', 'posts');
const PAGE_OUT  = join(ROOT, 'blog', 'page');
const TAG_OUT   = join(ROOT, 'blog', 'tag');
const BLOG_OUT  = join(ROOT, 'blog');
const PARTIALS  = join(ROOT, 'src', 'partials');
const SITE_URL  = 'https://pindia.es';
const PER_PAGE  = 6;
const ASSET_VER = 'v=20261225r';

// Autora de referencia del blog. Su perfil se enlaza desde el schema (Person.sameAs)
// y desde la caja de autor al final de cada post: es señal de E-E-A-T, que Google
// pondera especialmente en contenido de precios y asesoramiento.
// Si un post lo firma otra persona, se muestra su nombre sin enlazar este perfil.
const AUTHOR_PROFILE = {
  name: 'Beatriz Santa Cruz Llanillo',
  sameAs: 'https://www.linkedin.com/in/beatriz-santa-cruz-llanillo-1766b5170/',
  role: 'Responsable de proyectos en Pindia Software',
  image: '/assets/img/autora-beatriz-navy.webp',
};

// ── Partials (fuente única compartida con build-pages.mjs) ───────────────────

const _partialCache = new Map();
function loadPartial(name) {
  if (_partialCache.has(name)) return _partialCache.get(name);
  const html = readFileSync(join(PARTIALS, `${name}.html`), 'utf8').replace(/\n+$/, '');
  _partialCache.set(name, html);
  return html;
}

function applyPartialVars(html, vars = {}) {
  // Convención coherente con build-pages.mjs: active="X" → active_X = ' aria-current="page"'
  if (vars.active) vars[`active_${vars.active}`] = ' aria-current="page"';
  return html.replace(/\{\{\s*([\w-]+)\s*\}\}/g, (_, k) => vars[k] ?? '');
}

function indentPartial(block, indent) {
  if (!indent) return block;
  return block.split('\n').map((line, i) => (i === 0 || line.length === 0) ? line : indent + line).join('\n');
}

function expandIncludes(html, depth = 0) {
  if (depth > 10) return html;
  const re = /([ \t]*)<!--\s*@include\s+([\w-]+)\s*-->/g;
  return html.replace(re, (_, indent, name) => {
    const partial = loadPartial(name);
    const indented = indentPartial(partial, indent);
    return expandIncludes(indented, depth + 1);
  });
}

// ── Utilidades ───────────────────────────────────────────────────────────────

function formatDateES(d) {
  const date = new Date(d);
  const utc  = new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return utc.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
}

function formatDateISO(d) {
  const date = new Date(d);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateRFC822(d) { return new Date(d).toUTCString(); }

function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function readingTime(text) {
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 220));
}

// ── Marked: renderer custom ──────────────────────────────────────────────────
//
// - Imágenes: lazy + decoding async + clase prose__img
// - Enlaces externos: rel noopener
// - Encabezados: id automático (slug del texto) para anchors

function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

const renderer = new marked.Renderer();

renderer.image = ({ href, title, text }) => {
  const alt = escapeHTML(text || '');
  const ttl = title ? ` title="${escapeHTML(title)}"` : '';
  return `<figure class="prose__figure"><img src="${escapeHTML(href)}" alt="${alt}"${ttl} loading="lazy" decoding="async" class="prose__img">${title ? `<figcaption class="prose__caption">${escapeHTML(title)}</figcaption>` : ''}</figure>`;
};

renderer.link = function({ href, title, tokens }) {
  const text = this.parser.parseInline(tokens);
  const isExternal = /^https?:\/\//i.test(href) && !href.startsWith(SITE_URL);
  const rel = isExternal ? ' rel="noopener noreferrer" target="_blank"' : '';
  const ttl = title ? ` title="${escapeHTML(title)}"` : '';
  return `<a href="${escapeHTML(href)}"${ttl}${rel}>${text}</a>`;
};

renderer.heading = function({ text, depth, tokens }) {
  const inline = this.parser.parseInline(tokens);
  const plain = tokens.map(t => t.text || t.raw || '').join('');
  const id = slugify(plain);
  return `<h${depth} id="${id}"><a href="#${id}" class="prose__anchor" aria-label="Enlace a esta sección"></a>${inline}</h${depth}>`;
};

renderer.strong = function({ tokens }) {
  return `<strong>${this.parser.parseInline(tokens)}</strong>`;
};

renderer.em = function({ tokens }) {
  return `<em>${this.parser.parseInline(tokens)}</em>`;
};

renderer.codespan = ({ text }) => {
  return `<code>${escapeHTML(text)}</code>`;
};

renderer.table = function({ header, rows }) {
  const headHTML = header.map(cell => this.tablecell(cell)).join('');
  const bodyHTML = rows.map(row => `<tr>${row.map(cell => this.tablecell(cell)).join('')}</tr>`).join('');
  return `<div class="prose__table-wrapper"><table class="prose__table"><thead><tr>${headHTML}</tr></thead><tbody>${bodyHTML}</tbody></table></div>`;
};

renderer.tablecell = function({ tokens, header, align }) {
  const text = this.parser.parseInline(tokens);
  const alignAttr = align ? ` style="text-align:${align}"` : '';
  const tag = header ? 'th' : 'td';
  return `<${tag}${alignAttr}>${text}</${tag}>`;
};

marked.use({ renderer, gfm: true, breaks: false });

// ── Índice de contenidos (TOC) desde los H2 del post ─────────────────────────
// Se genera a partir del HTML ya renderizado. Solo si hay 3+ secciones.
function buildTOC(html) {
  const items = [];
  const re = /<h2 id="([^"]+)">(?:<a[^>]*>#<\/a>)?([\s\S]*?)<\/h2>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const id = m[1];
    const text = m[2].replace(/<[^>]+>/g, '').trim();
    if (!text || id === 'gallery-title') continue;
    items.push({ id, text });
  }
  if (items.length < 3) return '';
  return `<nav class="post-toc" aria-label="Índice de contenidos">
            <p class="post-toc__title">En este artículo</p>
            <ol class="post-toc__list">
              ${items.map(it => `<li><a href="#${it.id}">${escapeHTML(it.text)}</a></li>`).join('\n              ')}
            </ol>
          </nav>
          `;
}

// ── FAQ como acordeón (<details>/<summary>, sin JS) ──────────────────────────
// Detecta la sección "Preguntas frecuentes" (h2) y convierte cada h3 + respuesta
// en un <details>. Se corta en el siguiente h2. No-op si el post no tiene FAQ.
function accordionizeFAQ(html) {
  const h2Re = /<h2 id="preguntas-frecuentes">[\s\S]*?<\/h2>/;
  const m = h2Re.exec(html);
  if (!m) return html;

  const afterIdx = m.index + m[0].length;
  const rest = html.slice(afterIdx);
  const nextH2 = rest.search(/<h2[\s>]/);
  const faqInner = nextH2 === -1 ? rest : rest.slice(0, nextH2);
  const tail = nextH2 === -1 ? '' : rest.slice(nextH2);

  const items = [];
  const qRe = /<h3 id="[^"]*">(?:<a[^>]*>#<\/a>)?([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3[\s>]|$)/g;
  let q;
  while ((q = qRe.exec(faqInner)) !== null) {
    const question = q[1].trim();
    const answer = q[2].trim();
    if (question) items.push({ question, answer });
  }
  if (!items.length) return html;

  const accordion = `<div class="faq-accordion">
            ${items.map(it => `<details class="faq-item" name="faq">
              <summary class="faq-item__q">${it.question}<span class="faq-item__icon" aria-hidden="true"></span></summary>
              <div class="faq-item__a">${it.answer}</div>
            </details>`).join('\n            ')}
          </div>`;

  return html.slice(0, m.index) + m[0] + '\n          ' + accordion + tail;
}

// ── Partials (nav, footer, cookie banner) ────────────────────────────────────
// Idénticos a /blog/index.html para mantener coherencia visual + a11y.

function navHTML(currentPage) {
  return indentPartial(applyPartialVars(loadPartial('navbar'), { active: currentPage }), '  ');
}

function footerHTML() {
  return indentPartial(expandIncludes(loadPartial('footer')), '  ');
}

function cookieBannerHTML() {
  return indentPartial(expandIncludes(loadPartial('cookie-banner')), '  ');
}

function commonHead({ title, description, canonical, ogImage, extraSchema = [], prev = '', next = '' }) {
  const headBase   = indentPartial(loadPartial('head-base'),   '  ');
  const headAssets = indentPartial(expandIncludes(loadPartial('head-internas')), '  ');
  return `
  ${headBase}
  <title>${escapeHTML(title)}</title>
  <meta name="description" content="${escapeHTML(description)}">
  <link rel="canonical" href="${canonical}">
  ${prev ? `<link rel="prev" href="${prev}">` : ''}
  ${next ? `<link rel="next" href="${next}">` : ''}

  <!-- Open Graph -->
  <meta property="og:type"        content="article">
  <meta property="og:title"       content="${escapeHTML(title)}">
  <meta property="og:description" content="${escapeHTML(description)}">
  <meta property="og:image"       content="${ogImage}">
  <meta property="og:url"         content="${canonical}">
  <meta property="og:locale"      content="es_ES">
  <meta property="og:site_name"   content="Pindia Software">

  <!-- Twitter Card -->
  <meta name="twitter:card"        content="summary_large_image">
  <meta name="twitter:title"       content="${escapeHTML(title)}">
  <meta name="twitter:description" content="${escapeHTML(description)}">
  <meta name="twitter:image"       content="${ogImage}">

  ${headAssets}

  <!-- RSS -->
  <link rel="alternate" type="application/rss+xml" title="Blog Pindia Software" href="/blog/rss.xml">
${extraSchema.map(s => `  <script type="application/ld+json">${s}</script>`).join('\n')}`;
}

// ── CTA Template ────────────────────────────────────────────────────────────

function authorBoxHTML(author) {
  const esPerfil = author === AUTHOR_PROFILE.name;
  const role = esPerfil && AUTHOR_PROFILE.role
    ? `\n          <p class="post-author__role">${escapeHTML(AUTHOR_PROFILE.role)}</p>`
    : '';
  const link = esPerfil
    ? `\n          <a class="post-author__link" href="${AUTHOR_PROFILE.sameAs}" rel="me noopener" target="_blank">Ver perfil en LinkedIn</a>`
    : '';
  const photo = esPerfil && AUTHOR_PROFILE.image
    ? `\n          <img class="post-author__photo" src="${AUTHOR_PROFILE.image}" width="96" height="96" alt="${escapeHTML(author)}" loading="lazy" decoding="async">`
    : '';
  return `<aside class="post-author${photo ? ' post-author--photo' : ''}" aria-label="Sobre la autora">${photo}
          <div class="post-author__body">
          <p class="post-author__eyebrow">Escrito por</p>
          <p class="post-author__name">${escapeHTML(author)}</p>${role}${link}
          </div>
        </aside>`;
}

function postCTAHTML() {
  return '\n        ' + indentPartial(loadPartial('cta-blog'), '        ');
}

// ── Plantilla post individual ────────────────────────────────────────────────

function renderPost(post, allPosts) {
  const { slug, data, content } = post;
  const title       = data.title;
  const description = data.description || '';
  const date        = data.date;
  const author      = data.author || 'Pindia Software';
  const tags        = Array.isArray(data.tags) ? data.tags : [];
  const cover       = data.cover || '';
  const coverAlt    = data.coverAlt || title;
  const gallery     = Array.isArray(data.images) ? data.images : [];

  const dateISO     = formatDateISO(date);
  const dateDisplay = formatDateES(date);
  const url         = `${SITE_URL}/blog/posts/${slug}/`;
  const ogImage     = cover ? `${SITE_URL}${cover}` : `${SITE_URL}/assets/img/og-home.webp`;
  const minutes     = readingTime(content);
  const rawBody     = marked.parse(content);
  const tocHTML     = buildTOC(rawBody);
  const htmlBody    = accordionizeFAQ(rawBody);

  const breadcrumb = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Blog',   item: `${SITE_URL}/blog/` },
      { '@type': 'ListItem', position: 3, name: title,    item: url },
    ],
  });

  const article = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: title,
    description,
    datePublished: dateISO,
    author: author === AUTHOR_PROFILE.name
      ? { '@type': 'Person', name: author, sameAs: [AUTHOR_PROFILE.sameAs], image: `${SITE_URL}${AUTHOR_PROFILE.image}` }
      : { '@type': 'Person', name: author },
    // La entidad de empresa se define una sola vez en la home. Aquí solo se
    // referencia por @id para no crear una entidad nueva en cada post.
    publisher: { '@id': `${SITE_URL}/#organization` },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    ...(cover ? { image: ogImage } : {}),
    ...(tags.length ? { keywords: tags.join(', ') } : {}),
  });

  const galleryHTML = gallery.length ? `
        <section class="post-gallery" aria-labelledby="gallery-title">
          <h2 id="gallery-title" class="post-gallery__title">Galería</h2>
          <div class="post-gallery__grid">
            ${gallery.map(img => `
            <figure class="post-gallery__item">
              <img src="${escapeHTML(img.src)}" alt="${escapeHTML(img.alt || '')}" loading="lazy" decoding="async">
              ${img.caption ? `<figcaption>${escapeHTML(img.caption)}</figcaption>` : ''}
            </figure>`).join('')}
          </div>
        </section>` : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
${commonHead({
    title: `${data.metaTitle || title} · Pindia`,
    description: description || `Artículo de Pindia Software: ${title}`,
    canonical: url,
    ogImage,
    extraSchema: [breadcrumb, article],
  })}
</head>

<body class="in">

  <a href="#main" class="skip-link">Saltar al contenido principal</a>

  ${navHTML('blog')}

  <main id="main">

    <article class="post ${tinta(slug)}" itemscope itemtype="https://schema.org/BlogPosting">

      <header class="post__header" id="hero" data-nav="${tinta(slug) === 'tinta-navy' ? 'oscuro' : 'tinta'}">
        <div class="container">
          <div class="post__header-inner">
            <nav class="in-migas" aria-label="Ruta de navegación">
      
        <ol>
          <li><a href="/">Inicio</a></li>
          <li aria-hidden="true">/</li>
          <li><a href="/blog/">Blog</a></li>
          <li aria-hidden="true">/</li>
          <li><span aria-current="page">${escapeHTML(title)}</span></li>
        </ol>
    </nav>


            <div class="post__meta">
              ${tags.map(t => `<span class="post__tag">${escapeHTML(t)}</span>`).join('')}
            </div>
            <h1 class="post__title" itemprop="headline">${escapeHTML(title)}</h1>
            ${description ? `<p class="post__lead">${escapeHTML(description)}</p>` : ''}
            <div class="post__byline">
              <time datetime="${dateISO}" itemprop="datePublished">${dateDisplay}</time>
              <span aria-hidden="true">·</span>
              <span class="post__author" itemprop="author">${escapeHTML(author)}</span>
              <span aria-hidden="true">·</span>
              <span class="post__reading-time">${minutes} min de lectura</span>
            </div>
          </div>
        </div>
      </header>

      ${cover ? `
      <figure class="post__cover-wrap">
        <div class="container">
          <img class="post__cover" src="${escapeHTML(cover)}" alt="${escapeHTML(coverAlt)}" itemprop="image" loading="eager" fetchpriority="high" sizes="100vw">
        </div>
      </figure>` : ''}

      <div class="post__layout">
        ${tocHTML ? `<aside class="post-toc-wrap">\n          ${tocHTML}\n        </aside>` : ''}
        <div class="post__body prose" itemprop="articleBody">
          ${htmlBody}
        </div>
      </div>

      <div class="container">
        ${galleryHTML}

        ${authorBoxHTML(author)}

        ${renderRelated(post, allPosts)}

        ${postCTAHTML()}

        <footer class="post__footer">
          <a href="/blog/" id="post-back-link" class="btn btn--ghost">Volver al blog</a>
        </footer>
      </div>

    </article>

  </main>

  ${footerHTML()}

  ${cookieBannerHTML()}

  ${indentPartial(expandIncludes(loadPartial('scripts-internas')), '  ')}

</body>
</html>`;
}

// ── Plantilla listado / paginación ───────────────────────────────────────────

// Tinta de cada artículo: las fotos se imprimen a un color (css/internas.css).
// Va por antigüedad, así no cambia al publicar otro post y dos seguidos nunca
// llevan la misma.
const TINTAS = ['tinta-coral', 'tinta-turquesa', 'tinta-navy', 'tinta-arena'];
function tinta(slug) {
  return TINTAS[ordenTinta.indexOf(slug) % TINTAS.length] || TINTAS[0];
}

function renderBlogCard({ slug, data, content = '', hrefSuffix = '', headingLevel = 2 }) {
  const t        = data.title;
  const d        = data.description || '';
  const dt       = data.date;
  const cover    = data.cover || '';
  const coverAlt = data.coverAlt || t;
  const tags     = Array.isArray(data.tags) ? data.tags.slice(0, 2) : [];
  const purl     = `/blog/posts/${slug}/${hrefSuffix}`;
  const H        = `h${headingLevel}`;
  const minutes  = content ? readingTime(content) : 0;

  return `<article class="blog-card ${tinta(slug)}">
            ${cover ? `
            <a href="${purl}" class="blog-card__cover-link" tabindex="-1" aria-hidden="true">
              <img src="${escapeHTML(cover)}" alt="${escapeHTML(coverAlt)}" class="blog-card__cover" loading="lazy" decoding="async" width="800" height="450">
            </a>` : ''}
            <div class="blog-card__body">
              <div class="blog-card__date">
                <time datetime="${formatDateISO(dt)}">${formatDateES(dt)}</time>
                ${minutes ? `<span aria-hidden="true">·</span><span class="blog-card__reading-time">${minutes} min</span>` : ''}
              </div>
              <${H} class="blog-card__title">
                <a href="${purl}">${escapeHTML(t)}</a>
              </${H}>
              <p class="blog-card__excerpt">${escapeHTML(d)}</p>
              ${tags.length ? `<div class="blog-card__tags">${tags.map(x => `<span class="post__tag">${escapeHTML(x)}</span>`).join('')}</div>` : ''}
              <a href="${purl}" class="blog-card__more" aria-label="Leer artículo: ${escapeHTML(t)}">
                Leer artículo
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
              </a>
            </div>
          </article>`;
}

// Artículos relacionados: enlazado interno entre posts (crea rutas de rastreo
// hacia los posts que solo viven en el sitemap). Prioriza etiquetas compartidas,
// desempata por fecha y completa con los más recientes hasta 3 tarjetas.
function renderRelated(current, allPosts) {
  const curTags = new Set(Array.isArray(current.data.tags) ? current.data.tags : []);
  const others  = allPosts.filter(p => p.slug !== current.slug);
  if (!others.length) return '';

  const related = others
    .map(p => {
      const pTags  = Array.isArray(p.data.tags) ? p.data.tags : [];
      const shared = pTags.filter(t => curTags.has(t)).length;
      return { post: p, shared, time: new Date(p.data.date).getTime() };
    })
    .sort((a, b) => b.shared - a.shared || b.time - a.time)
    .slice(0, 3)
    .map(s => s.post);

  const cards = related
    .map(({ slug, data, content }) => renderBlogCard({ slug, data, content, headingLevel: 3 }))
    .join('\n\n            ');

  return `
        <section class="post-related" aria-labelledby="post-related-title">
          <h2 id="post-related-title" class="post-related__title">Sigue leyendo</h2>
          <div class="blog-grid" data-reveal-group>
            ${cards}
          </div>
        </section>`;
}

function renderTagBar(tagList, activeTag) {
  if (!tagList.length) return '';
  const items = [
    `<a class="blog-filter${!activeTag ? ' is-active' : ''}" href="/blog/"${!activeTag ? ' aria-current="page"' : ''}>Todos</a>`,
    ...tagList.map(t => {
      const isActive = activeTag && activeTag.slug === t.slug;
      return `<a class="blog-filter${isActive ? ' is-active' : ''}" href="/blog/tag/${t.slug}/"${isActive ? ' aria-current="page"' : ''}>${escapeHTML(t.name)} <span class="blog-filter__count" aria-label="(${t.count} artículos)">${t.count}</span></a>`;
    }),
  ];
  return `
    <nav class="blog-filters" aria-label="Filtrar por etiqueta">
      <div class="container">
        <div class="blog-filters__list" role="list">
          ${items.map(x => `<span role="listitem">${x}</span>`).join('\n          ')}
        </div>
      </div>
    </nav>`;
}

function renderBlogList(posts, pageNum, totalPages, tagList = [], activeTag = null) {
  const isFirst = pageNum === 1;
  const basePath = activeTag ? `/blog/tag/${activeTag.slug}/` : '/blog/';
  const pageHref = (n) => n === 1 ? basePath : `${basePath}page/${n}/`;
  const path = pageHref(pageNum);
  const url = `${SITE_URL}${path}`;
  const prevURL = pageNum > 1 ? `${SITE_URL}${pageHref(pageNum - 1)}` : '';
  const nextURL = pageNum < totalPages ? `${SITE_URL}${pageHref(pageNum + 1)}` : '';

  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITE_URL}/` },
    { '@type': 'ListItem', position: 2, name: 'Blog',   item: `${SITE_URL}/blog/` },
  ];
  if (activeTag) {
    breadcrumbItems.push({ '@type': 'ListItem', position: 3, name: activeTag.name, item: `${SITE_URL}/blog/tag/${activeTag.slug}/` });
  }
  const breadcrumb = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems,
  });

  const blogSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Blog de Pindia Software',
    url: `${SITE_URL}/blog/`,
    description: 'Ideas, novedades y reflexiones sobre software, diseño web y digitalización',
    publisher: { '@id': `${SITE_URL}/#organization` },
  });

  const [portada, ...resto] = posts.map(({ slug, data, content }) =>
    renderBlogCard({ slug, data, content, headingLevel: 2 })
  );

  const paginationHTML = totalPages > 1 ? `
        <nav class="pagination" aria-label="Paginación del blog">
          ${pageNum > 1
            ? `<a class="pagination__item pagination__item--prev" href="${pageHref(pageNum - 1)}" rel="prev">Anterior</a>`
            : `<span class="pagination__item pagination__item--disabled" aria-hidden="true">Anterior</span>`}
          <ol class="pagination__pages" role="list">
            ${Array.from({ length: totalPages }, (_, i) => i + 1).map(n => {
              return n === pageNum
                ? `<li><span class="pagination__page pagination__page--current" aria-current="page">${n}</span></li>`
                : `<li><a class="pagination__page" href="${pageHref(n)}">${n}</a></li>`;
            }).join('')}
          </ol>
          ${pageNum < totalPages
            ? `<a class="pagination__item pagination__item--next" href="${pageHref(pageNum + 1)}" rel="next">Siguiente</a>`
            : `<span class="pagination__item pagination__item--disabled" aria-hidden="true">Siguiente</span>`}
        </nav>` : '';

  const tintaPortada = activeTag ? TINTAS[(tagList.findIndex(t => t.slug === activeTag.slug) + 1) % TINTAS.length] : TINTAS[0];
  const heroLabel    = activeTag ? 'Etiqueta del blog' : 'Nuestro blog';
  const heroTitle    = activeTag ? activeTag.name : 'Lo que vamos aprendiendo';
  const heroSubtitle = activeTag
    ? `Artículos sobre <strong>${escapeHTML(activeTag.name)}</strong>${posts.length ? ` (${activeTag.count} ${activeTag.count === 1 ? 'artículo' : 'artículos'})` : ''}.`
    : 'Ideas, novedades y reflexiones sobre software, diseño web y digitalización.';
  const pageTitle = activeTag
    ? `${activeTag.name}${isFirst ? '' : ` (página ${pageNum})`} | Blog Pindia Software`
    : (isFirst
      ? 'Blog de diseño web, SEO y software | Pindia Software'
      : `Blog (página ${pageNum}) | Pindia Software`);
  const pageDesc = activeTag
    ? `Artículos del blog de Pindia Software etiquetados con "${activeTag.name}". Contenido sobre software, diseño web y digitalización.${isFirst ? '' : ` Página ${pageNum}.`}`
    : `Ideas y novedades sobre software, diseño web y digitalización desde Pindia Software en Santander. Tecnología, construcción y empresa.${isFirst ? '' : ` Página ${pageNum}.`}`;

  const breadcrumbHTML = `
    <nav class="in-migas" aria-label="Ruta de navegación">
        <ol>
          <li><a href="/">Inicio</a></li>
          <li aria-hidden="true">/</li>
          ${activeTag
            ? `<li><a href="/blog/">Blog</a></li>
          <li aria-hidden="true">/</li>
          <li><span aria-current="page">${escapeHTML(activeTag.name)}${isFirst ? '' : ` · página ${pageNum}`}</span></li>`
            : `<li><span aria-current="page">Blog${isFirst ? '' : ` · página ${pageNum}`}</span></li>`}
        </ol>
    </nav>`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
${commonHead({
    title: pageTitle,
    description: pageDesc,
    canonical: url,
    ogImage: `${SITE_URL}/assets/img/og-home.webp`,
    extraSchema: [breadcrumb, blogSchema],
    prev: prevURL,
    next: nextURL,
  })}
</head>

<body class="in">

  <a href="#main" class="skip-link">Saltar al contenido principal</a>

  ${navHTML('blog')}

  <main id="main">

    <!-- PORTADA: a una tinta, con el artículo más reciente impreso en ella -->
    <section class="bl-portada ${tintaPortada}" id="hero" data-nav="${tintaPortada === 'tinta-navy' ? 'oscuro' : 'tinta'}" aria-labelledby="blog-hero-title">
      <div class="ar-wrap">
        ${breadcrumbHTML}
        ${activeTag ? '' : `<h1 id="blog-hero-title" class="bl-portada__kick">Blog de diseño web, SEO y software para empresas${isFirst ? '' : `, página ${pageNum}`}</h1>`}
        <${activeTag ? 'h1 id="blog-hero-title"' : 'p'} class="bl-portada__titulo${heroTitle.length > 26 ? ' bl-portada__titulo--largo' : ''}">${escapeHTML(heroTitle)}</${activeTag ? 'h1' : 'p'}>
        <p class="bl-portada__sub">${heroSubtitle}</p>
        ${portada.replace('loading="lazy"', 'loading="eager" fetchpriority="high"').replace(/tinta-\w+/, tintaPortada)}
      </div>
    </section>

    <div class="bl-numero">
      <div class="ar-wrap">
        ${renderTagBar(tagList, activeTag)}
        ${resto.length ? `<div class="bl-paginas">
          ${resto.join('\n\n          ')}
        </div>` : ''}

        ${paginationHTML}

        ${postCTAHTML()}

      </div>
    </div>

  </main>

  ${footerHTML()}

  ${cookieBannerHTML()}

  ${indentPartial(expandIncludes(loadPartial('scripts-internas')), '  ')}

</body>
</html>`;
}

// ── RSS ──────────────────────────────────────────────────────────────────────

function renderRSS(posts) {
  const items = posts.map(({ slug, data }) => `
    <item>
      <title>${escapeXML(data.title)}</title>
      <link>${SITE_URL}/blog/posts/${slug}/</link>
      <description>${escapeXML(data.description || '')}</description>
      <pubDate>${formatDateRFC822(data.date)}</pubDate>
      <guid isPermaLink="true">${SITE_URL}/blog/posts/${slug}/</guid>
      <author>info@pindia.es (${escapeXML(data.author || 'Pindia Software')})</author>
      ${(Array.isArray(data.tags) ? data.tags : []).map(t => `<category>${escapeXML(t)}</category>`).join('')}
    </item>`.trim()).join('\n\n    ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Blog Pindia Software</title>
    <link>${SITE_URL}/blog/</link>
    <description>Noticias y artículos sobre software, diseño web y tecnología para empresas en Santander.</description>
    <language>es-es</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${SITE_URL}/blog/rss.xml" rel="self" type="application/rss+xml"/>

    ${items}
  </channel>
</rss>`;
}

// ── Fechas de última modificación (lastmod) ──────────────────────────────────
// La fecha sale de git, que es cuando el fichero cambió de verdad. Si git no
// puede responder (clon superficial en CI, repo sin historial) se devuelve null
// y la etiqueta <lastmod> se omite: el estándar la marca como opcional, y es
// preferible callar a mentir. Ponerle la fecha de hoy a todas las URLs en cada
// build es lo que enseña a Google a ignorar el campo.

const GIT_FULL_HISTORY = (() => {
  try {
    const shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], {
      cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return shallow === 'false';
  } catch {
    return false;
  }
})();

const gitDateCache = new Map();

function gitLastModified(relPath) {
  if (!GIT_FULL_HISTORY) return null;
  if (gitDateCache.has(relPath)) return gitDateCache.get(relPath);
  let date = null;
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', relPath], {
      cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(out)) date = out;
  } catch {
    date = null;
  }
  gitDateCache.set(relPath, date);
  return date;
}

function maxDate(dates) {
  const valid = dates.filter(Boolean);
  return valid.length ? valid.reduce((a, b) => (a > b ? a : b)) : null;
}

// Tocar un partial (navbar, footer, head) cambia todas las páginas, así que la
// fecha de una página es la más reciente entre su fuente y la de los partials.
const PARTIALS_DATE = gitLastModified('src/partials');

function pageLastModified(relPath) {
  return maxDate([gitLastModified(relPath), PARTIALS_DATE]);
}

// ── Sitemap ──────────────────────────────────────────────────────────────────

function renderSitemap(posts, totalPages, tagPlan = []) {
  // Los listados cambian cuando se publica un post, no cuando se compila.
  const newestPost = maxDate(posts.map(({ data }) => formatDateISO(data.date)));
  const staticUrls = [
    { loc: `${SITE_URL}/`,                                   lastmod: pageLastModified('src/index.html'), changefreq: 'weekly',  priority: '1.0' },
    { loc: `${SITE_URL}/servicios/`,                         lastmod: pageLastModified('src/servicios/index.html'), changefreq: 'monthly', priority: '0.9' },
    { loc: `${SITE_URL}/servicios/diseno-web`,               lastmod: pageLastModified('src/servicios/diseno-web.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/servicios/diseno-web-torrelavega`,   lastmod: pageLastModified('src/servicios/diseno-web-torrelavega.html'), changefreq: 'monthly', priority: '0.7' },
    { loc: `${SITE_URL}/servicios/rediseno-web`,             lastmod: pageLastModified('src/servicios/rediseno-web.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/servicios/tienda-online`,            lastmod: pageLastModified('src/servicios/tienda-online.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/servicios/desarrollo-software`,      lastmod: pageLastModified('src/servicios/desarrollo-software.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/servicios/apps-mobile-api`,          lastmod: pageLastModified('src/servicios/apps-mobile-api.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/servicios/mantenimiento-web`,        lastmod: pageLastModified('src/servicios/mantenimiento-web.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/servicios/posicionamiento-web`,      lastmod: pageLastModified('src/servicios/posicionamiento-web.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/como-trabajamos/`,                   lastmod: pageLastModified('src/como-trabajamos/index.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/trowelapp/`,                         lastmod: pageLastModified('src/trowelapp/index.html'), changefreq: 'monthly', priority: '0.9' },
    { loc: `${SITE_URL}/proyectos/`,                         lastmod: pageLastModified('src/proyectos/index.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/proyectos/trowelapp`,                lastmod: pageLastModified('src/proyectos/trowelapp.html'), changefreq: 'monthly', priority: '0.9' },
    { loc: `${SITE_URL}/proyectos/web-trowelapp`,            lastmod: pageLastModified('src/proyectos/web-trowelapp.html'), changefreq: 'monthly', priority: '0.7' },
    { loc: `${SITE_URL}/proyectos/web-pindia`,               lastmod: pageLastModified('src/proyectos/web-pindia.html'), changefreq: 'monthly', priority: '0.7' },
    { loc: `${SITE_URL}/proyectos/diaryofatoken`,            lastmod: pageLastModified('src/proyectos/diaryofatoken.html'), changefreq: 'monthly', priority: '0.7' },
    { loc: `${SITE_URL}/proyectos/el-camino-de-gaudi`,       lastmod: pageLastModified('src/proyectos/el-camino-de-gaudi.html'), changefreq: 'monthly', priority: '0.7' },
    { loc: `${SITE_URL}/proyectos/clinica-ofelia-casanueva`, lastmod: pageLastModified('src/proyectos/clinica-ofelia-casanueva.html'), changefreq: 'monthly', priority: '0.7' },
    { loc: `${SITE_URL}/proyectos/uro-capital`,              lastmod: pageLastModified('src/proyectos/uro-capital.html'), changefreq: 'monthly', priority: '0.7' },
    { loc: `${SITE_URL}/proyectos/planfutbol`,               lastmod: pageLastModified('src/proyectos/planfutbol.html'), changefreq: 'monthly', priority: '0.7' },
    { loc: `${SITE_URL}/proyectos/fundanet`,                lastmod: pageLastModified('src/proyectos/fundanet.html'), changefreq: 'monthly', priority: '0.7' },
    { loc: `${SITE_URL}/proyectos/limon-hoteles`,            lastmod: pageLastModified('src/proyectos/limon-hoteles.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/proyectos/clinica-giraldo`,          lastmod: pageLastModified('src/proyectos/clinica-giraldo.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/proyectos/clinica-alvarez-novoa`,    lastmod: pageLastModified('src/proyectos/clinica-alvarez-novoa.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/proyectos/romero-ski`,               lastmod: pageLastModified('src/proyectos/romero-ski.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/blog/`,                              lastmod: newestPost, changefreq: 'weekly',  priority: '0.7' },
    { loc: `${SITE_URL}/contacto/`,                          lastmod: pageLastModified('src/contacto/index.html'), changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/aviso-legal/`,                       lastmod: pageLastModified('src/aviso-legal/index.html'), changefreq: 'yearly',  priority: '0.2' },
    { loc: `${SITE_URL}/politica-privacidad/`,               lastmod: pageLastModified('src/politica-privacidad/index.html'), changefreq: 'yearly',  priority: '0.2' },
    { loc: `${SITE_URL}/politica-cookies/`,                  lastmod: pageLastModified('src/politica-cookies/index.html'), changefreq: 'yearly',  priority: '0.2' },
  ];

  const pageUrls = Array.from({ length: totalPages - 1 }, (_, i) => ({
    loc: `${SITE_URL}/blog/page/${i + 2}/`, lastmod: newestPost, changefreq: 'weekly', priority: '0.5',
  }));

  const postUrls = posts.map(({ slug, data }) => ({
    loc: `${SITE_URL}/blog/posts/${slug}/`,
    lastmod: formatDateISO(data.date),
    changefreq: 'yearly',
    priority: '0.6',
  }));

  const tagUrls = tagPlan.flatMap(({ tag, totalPages: tp, lastmod }) =>
    Array.from({ length: tp }, (_, i) => i + 1).map(n => ({
      loc: `${SITE_URL}/blog/tag/${tag.slug}/${n === 1 ? '' : `page/${n}/`}`,
      lastmod,
      changefreq: 'weekly',
      priority: '0.5',
    }))
  );

  const all = [...staticUrls, ...pageUrls, ...postUrls, ...tagUrls];
  const entries = all.map(({ loc, lastmod, changefreq, priority }) => [
    '  <url>',
    `    <loc>${loc}</loc>`,
    ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    '  </url>',
  ].join('\n').trim()).join('\n\n  ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">

  ${entries}

</urlset>`;
}

// ── Main ─────────────────────────────────────────────────────────────────────

if (!existsSync(POSTS_SRC)) {
  console.log('No existe /blog/src/posts/. Crea archivos .md y vuelve a ejecutar.');
  process.exit(0);
}

const mdFiles = readdirSync(POSTS_SRC).filter(f => f.endsWith('.md'));

if (mdFiles.length === 0) {
  console.log('No se encontraron .md en /blog/src/posts/.');
  process.exit(0);
}

const all = mdFiles.map(file => {
  const slug = basename(file, '.md');
  const raw  = readFileSync(join(POSTS_SRC, file), 'utf8');
  const { data, content } = matter(raw);
  return { slug, data, content };
});

const posts = all
  .filter(p => !p.data.draft)
  .sort((a, b) => new Date(b.data.date) - new Date(a.data.date));

if (posts.length === 0) {
  console.log('Todos los posts marcados draft. No se generó nada.');
  process.exit(0);
}

const ordenTinta = posts.map(p => p.slug).reverse();

// Limpiar listados anteriores (page/, tag/) para no dejar huérfanos
if (existsSync(PAGE_OUT)) rmSync(PAGE_OUT, { recursive: true, force: true });
if (existsSync(TAG_OUT))  rmSync(TAG_OUT,  { recursive: true, force: true });

// Recolectar etiquetas únicas (orden: frecuencia desc, alfabético)
const tagCounts = new Map();
posts.forEach(p => (Array.isArray(p.data.tags) ? p.data.tags : []).forEach(t => {
  tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
}));
const tagList = [...tagCounts.entries()]
  .map(([name, count]) => ({ name, slug: slugify(name), count }))
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'));

// Posts individuales
for (const post of posts) {
  const outDir  = join(POSTS_OUT, post.slug);
  const outFile = join(outDir, 'index.html');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outFile, imagenes(renderPost(post, posts)), 'utf8');
  console.log(`✓ post: ${post.slug}`);
}

// Listados paginados (todos los posts)
const totalPages = Math.max(1, Math.ceil(posts.length / PER_PAGE));
for (let n = 1; n <= totalPages; n++) {
  const slice = posts.slice((n - 1) * PER_PAGE, n * PER_PAGE);
  const outDir = n === 1 ? BLOG_OUT : join(PAGE_OUT, String(n));
  const outFile = join(outDir, 'index.html');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outFile, imagenes(renderBlogList(slice, n, totalPages, tagList, null)), 'utf8');
  console.log(`✓ index página ${n}/${totalPages}`);
}

// Páginas filtradas por etiqueta
const tagPlan = [];
for (const tag of tagList) {
  const tagPosts = posts.filter(p =>
    (Array.isArray(p.data.tags) ? p.data.tags : []).some(t => slugify(t) === tag.slug)
  );
  const tp = Math.max(1, Math.ceil(tagPosts.length / PER_PAGE));
  tagPlan.push({ tag, totalPages: tp, lastmod: maxDate(tagPosts.map(p => formatDateISO(p.data.date))) });

  for (let n = 1; n <= tp; n++) {
    const slice = tagPosts.slice((n - 1) * PER_PAGE, n * PER_PAGE);
    const outDir = n === 1
      ? join(TAG_OUT, tag.slug)
      : join(TAG_OUT, tag.slug, 'page', String(n));
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'index.html'), imagenes(renderBlogList(slice, n, tp, tagList, tag)), 'utf8');
  }
  console.log(`✓ tag: ${tag.slug} (${tagPosts.length} post${tagPosts.length === 1 ? '' : 's'}, ${tp} pág.)`);
}

// RSS
writeFileSync(join(BLOG_OUT, 'rss.xml'), renderRSS(posts), 'utf8');
console.log('✓ rss.xml');

// Sitemap
writeFileSync(join(ROOT, 'sitemap.xml'), renderSitemap(posts, totalPages, tagPlan), 'utf8');
console.log('✓ sitemap.xml');

// Partial: últimas 3 entradas para la home (consumido por build-pages.mjs)
const homePreview = posts.slice(0, 3)
  .map(({ slug, data, content }) => renderBlogCard({ slug, data, content, headingLevel: 3 }))
  .join('\n');
writeFileSync(join(PARTIALS, 'home-blog-preview.html'), homePreview + '\n', 'utf8');
console.log('✓ partial: home-blog-preview.html');

console.log(`\nBlog OK · ${posts.length} post(s) · ${totalPages} página(s) · ${tagList.length} etiqueta(s) · ${PER_PAGE}/página`);
