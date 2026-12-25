# CLAUDE.md: web-pindia

Guía de trabajo para Claude Code en este repositorio. Léelo antes de tocar HTML.

---

## Resumen del proyecto

Sitio web corporativo de **Pindia Software** (https://pindia.es).

- **Stack:** HTML5 + CSS3 + JavaScript vanilla. Sin framework, sin bundler frontend.
- **Build:** Node scripts (Markdown → HTML para el blog, partials → HTML para páginas, minificación CSS/JS).
- **Despliegue:** Cloudflare Workers (static assets), automático en push a `main` vía Workers Builds. Config en `wrangler.jsonc`. `_headers` y `_redirects` SÍ se aplican (Cloudflare los honra; GitHub Pages los ignoraba).
- **Idioma de la web y de los commits:** español.

---

## Comandos

```bash
# Desarrollo local (servidor estático en raíz)
python3 -m http.server 8080

# Builds
npm run build:pages   # src/**/*.html  → raíz (resuelve partials)
npm run build:blog    # blog/src/posts/*.md → blog/{posts,page,tag,index.html,rss.xml} + sitemap.xml
npm run minify        # css/{styles,home,internas}.css y js/{main,home,internas}.js → .min
npm run build         # los tres anteriores en orden

# Solo CSS o solo JS
npm run minify:css
npm run minify:js

# Versiones de 800 y 1200 px de una imagen grande (necesita cwebp)
npm run img -- assets/img/…/foto.webp

# Imagen para compartir de una página (sin ruta, todas). Necesita el servidor local
npm run og -- /blog/posts/mi-post/
```

No abrir las páginas con `file://`, porque algunos recursos relativos fallan; usar siempre `http://localhost:8080`.

---

## Estructura: qué editar y qué NO

```
web-pindia/
├── src/                          ← FUENTE de las páginas (editar aquí)
│   ├── index.html
│   ├── 404.html
│   ├── aviso-legal/index.html
│   ├── politica-cookies/index.html
│   ├── politica-privacidad/index.html
│   ├── contacto/index.html
│   ├── como-trabajamos/index.html  (fases, qué incluye y precios de partida)
│   ├── trowelapp/index.html      (landing del producto propio)
│   ├── proyectos/
│   │   ├── index.html            (portfolio)
│   │   └── {clinica-ofelia-casanueva,limon-hoteles,el-camino-de-gaudi,
│   │          trowelapp,web-trowelapp,web-pindia,diaryofatoken}.html
│   ├── servicios/
│   │   ├── index.html
│   │   ├── diseno-web.html       (página comercial principal)
│   │   ├── diseno-web-torrelavega.html   (variante local del Besaya)
│   │   ├── desarrollo-software.html
│   │   ├── apps-mobile-api.html
│   │   ├── tienda-online.html
│   │   ├── rediseno-web.html
│   │   ├── mantenimiento-web.html
│   │   └── posicionamiento-web.html
│   └── partials/                 ← componentes reutilizables
│       ├── head-base.html        (charset + viewport)
│       ├── head-assets.html      (favicons, fuentes, GA, CSS principal)
│       ├── navbar.html           (acepta {{active_*}})
│       ├── footer.html
│       ├── cookie-banner.html
│       ├── cookie-settings.html
│       ├── cta-blog.html
│       ├── head-internas.html / scripts-internas.html  (como head-assets y scripts, + home.css/js e internas.css/js)
│       ├── in-intro.html         (círculo coral con frase: cursiva, línea y palabra gigante)
│       ├── in-escena.html        (captura que crece a pantalla completa)
│       ├── whatsapp.html         (burbuja flotante + filtro de 2 pasos)
│       ├── home-blog-preview.html  ← GENERADO por build-blog.mjs, no editar
│       └── scripts.html
│
├── blog/
│   ├── src/
│   │   ├── posts/*.md            ← FUENTE de los posts (editar aquí)
│   │   └── assets/               (imágenes específicas del blog)
│   ├── index.html                ← GENERADO, no editar
│   ├── posts/<slug>/index.html   ← GENERADO, no editar
│   ├── page/<n>/index.html       ← GENERADO, no editar
│   ├── tag/<slug>/...            ← GENERADO, no editar
│   └── rss.xml                   ← GENERADO, no editar
│
├── index.html                    ← GENERADO desde src/index.html
├── {aviso-legal,politica-cookies,politica-privacidad}/  ← GENERADOS
├── {servicios,proyectos,contacto,trowelapp}/            ← GENERADOS
├── sitemap.xml                   ← GENERADO por build-blog.mjs
│
├── css/
│   ├── styles.css                ← FUENTE (editar aquí)
│   ├── scroll-video.css          ← FUENTE
│   └── *.min.css                 ← GENERADOS, gitignored
├── js/
│   ├── main.js                   ← FUENTE (editar aquí)
│   └── main.min.js               ← GENERADO, gitignored
├── assets/                       (imágenes, iconos, fuentes, vídeos: fuente directa)
├── scripts/
│   ├── build-pages.mjs
│   ├── build-blog.mjs
│   └── update-tags.mjs           (utilidad puntual: renombra tags en frontmatter)
├── _headers                      (cabeceras de seguridad + Link headers, Cloudflare)
├── _redirects                    (301s, Cloudflare)
├── .assetsignore                 (qué NO sube Cloudflare Workers)
├── wrangler.jsonc                (config deploy: Cloudflare Workers static assets)
├── llms.txt                      (mapa del sitio para agentes IA, servido en /llms.txt)
├── robots.txt
└── manifest.webmanifest
```

**Regla absoluta:** los HTML de la raíz, los de `/servicios|/productos|/proyectos|/contacto/` y todo lo que cuelga de `/blog/` (excepto `/blog/src/`) son **artefactos de build**. Si los editas a mano, el siguiente `npm run build:pages` o `build:blog` los pisa.

- ¿Cambio en una página? → edita `src/<ruta>.html` y corre `npm run build:pages`.
- ¿Cambio en navbar / footer / head / CTA / cookie banner? → edita `src/partials/<nombre>.html` y corre `npm run build:pages` **y** `npm run build:blog` (los partials también los consume el blog).
- ¿Post nuevo o editado? → edita `blog/src/posts/<slug>.md` y corre `npm run build:blog`.
- ¿CSS o JS? → edita `css/styles.css` o `js/main.js` y corre `npm run minify` (en CI ya se hace; en local solo si quieres validar el bundle minificado).

---

## Sistema de partials (build-pages.mjs)

Sintaxis dentro de cualquier `src/**/*.html` o de otro partial:

```html
<!-- @include nombre -->
<!-- @include nombre clave="valor" otra="x" -->
```

- Lee `src/partials/<nombre>.html`.
- Sustituye `{{clave}}` → valor; placeholders sin valor → `""`.
- La indentación del comentario `<!-- @include ... -->` se aplica a **todas** las líneas del partial expandido.
- Soporta anidación recursiva hasta profundidad 10.
- Si quedan `{{...}}` sin sustituir tras el build, el script avisa por consola; revisa el aviso, suele ser una clave mal escrita.

**Convención `active`:** cuando un include pasa `active="X"`, el builder expone automáticamente `{{active_X}}` con el valor `' aria-current="page"'`. Por eso `navbar.html` lleva placeholders como `{{active_servicios}}` y se invoca así desde una página:

```html
<!-- @include navbar active="servicios" -->
```

Valores usados hoy: `servicios`, `proyectos`, `blog`. Para una página fuera del menú principal, omite el atributo (`<!-- @include navbar -->`).

**Compartido con el blog:** `build-blog.mjs` reutiliza `navbar`, `footer`, `cookie-banner`, `head-base`, `head-assets` y `cta-blog` con la misma convención. Si tocas un partial, regenera **ambos** builds.

---

## Blog (build-blog.mjs)

Frontmatter YAML soportado en `blog/src/posts/<slug>.md`:

```yaml
---
title: 'Título del post'                  # requerido
description: 'Resumen para SEO/OG'         # recomendado
date: 2026-04-09                           # requerido (YYYY-MM-DD)
author: 'Nombre Apellido'                  # opcional, por defecto 'Pindia Software'
tags:                                      # opcional
  - Diseño & Desarrollo Web
  - SEO & Crecimiento
cover: /assets/img/blog/<slug>/cover.webp  # opcional pero usado para hero, listado y og:image
coverAlt: 'Texto alternativo del cover'    # opcional
images:                                    # opcional, galería al final del post
  - { src: /…/foto.webp, alt: '…', caption: '…' }
draft: false                               # true = no se publica
---
```

Lo que genera el script (todo bajo `/blog/`):
- `index.html` y `page/<n>/index.html` (paginación, 6 posts por página).
- `posts/<slug>/index.html` por post.
- `tag/<slug>/index.html` y subpaginación por etiqueta.
- `rss.xml`.
- Reescribe `sitemap.xml` en la raíz (incluye URLs estáticas + posts + páginas + tags).

Convenciones:
- Slug del archivo `.md` = slug de la URL.
- Tags actuales (5 categorías): **Diseño & Desarrollo Web · SEO & Crecimiento · Negocio & Estrategia Digital · Cumplimiento & Accesibilidad · General**. Mantén estas categorías; si añades una nueva, justifícalo y actualiza también `scripts/update-tags.mjs` si procede.
- Cada post toma 220 palabras/min para calcular tiempo de lectura.
- Markdown extendido: imágenes con `![alt](/ruta)` se renderizan como `<figure>` con lazy + decoding async; los headings reciben `id` automático con anchor.

---

## CSS y JS

- `css/styles.css` es **el** stylesheet (tokens + base + componentes + responsive). Sin `@import`.
- `css/scroll-video.css` es la animación scroll-driven de la home y se carga non-blocking.
- `js/main.js` controla cookie banner, drawer móvil, reveal animations, etc.
- Las versiones `.min.*` están en `.gitignore` y las regenera CI con `csso-cli` y `terser`.
- Cache-busting: las páginas referencian los assets con `?v=YYYYMMDDx`. `_headers` sirve el CSS y el JS con caché immutable, así que **cualquier cambio en `css/styles.css` o `js/main.js` obliga a subir la query**, o los navegadores con la web cacheada no verán el cambio.

  El valor vive en **tres** sitios y hay que tocarlos todos a la vez: `src/partials/head-assets.html`, `src/partials/scripts.html` y `scripts/build-blog.mjs` (constante `ASSET_VER`). No lo busques en este documento, que se queda viejo enseguida; léelo del repo:

  ```bash
  grep -rho 'v=2026[0-9]*[a-z]' src/partials/*.html scripts/build-blog.mjs | sort -u
  ```

  Si ese comando devuelve más de una línea, hay un sitio sin actualizar. Al 16-dic-2026 el valor era `v=20261216h` y vivía también en `src/index.html` (la etiqueta del script de la intro), así que hay que tocar **cuatro** sitios.

---

## Despliegue (Cloudflare Workers)

- El sitio se sirve como **Cloudflare Workers static assets** (config en `wrangler.jsonc`, `assets.directory = "."`, **sin script de Worker**). Dominios: `pindia.es` (apex, canónico) y `www.pindia.es`.
- **Auto-deploy:** Workers Builds conectado al repo dispara en `push` a `main`. Build command: `npm install && npm run build`; deploy: `npx wrangler deploy`. (Sin conexión Git, se despliega a mano con `wrangler deploy`.)
- **`_headers` y `_redirects` SÍ se aplican** aquí (Cloudflare los honra). En la antigua GitHub Pages eran no-ops: las cabeceras de seguridad solo existen gracias a este hosting.
- **`.assetsignore`** controla qué NO se sube/sirve (node_modules, fuentes de build, `MANUAL_pindia.pdf`, backups, etc.).
- `build:pages` se commitea (las páginas compiladas viven en el repo); el blog, `sitemap.xml` y los `.min.*` se regeneran en cada build. Si añades una página nueva en `src/`, ejecuta `npm run build:pages` localmente y commitea el resultado.
- **`www` → 301 al apex** vía **Redirect Rule** de Cloudflare (los canonicals apuntan a `pindia.es`; sin la regla habría contenido duplicado).

---

## Hero de la home (24-dic-2026)

Fondo crema, línea pequeña del titular en negro, el resto de la letra navy y el coral solo en dos sitios: el botón y la palabra gigante (`.ar-hero--home` en `css/home.css`). Es la regla del hero: dos colores tranquilos y el acento donde se quiere que se mire. Arriba, el comentario de cuñado en serif cursiva; «NOSOTROS DISEÑAMOS TU» en una línea pequeña y debajo, gigante, la palabra que rota (`js/home.js`), con la bola detrás (`.ar-hero__objeto`, `hero/home.webp` del revés: bola grande azul, porque la palabra coral se perdía sobre una coral, y una pequeña coral que ninguna palabra debe pisar). No volver a llenar los huecos. Los cuerpos salen de `--u`. La palabra más larga es «identidad»: si se añade otra más larga, comprobar que cabe.

La sección siguiente (`.ar-intro--lema`) dice «Amamos las marcas con CARÁCTER» sobre el círculo coral, que crece sobre negro (el crema es del hero), igual en las landings; CARÁCTER crece con el scroll al salir (`js/home.js`). Las landings de servicios usan lo mismo con `in-intro`: `a` cursiva, `b` línea, `c` palabra gigante y `f` su cuerpo (más grande cuanto más corta la palabra; una sola palabra, porque al crecer un espacio deja la pantalla vacía). Sin fotos.

**En móvil, las mismas animaciones que en escritorio** (24-dic-2026): el círculo coral se abre, los proyectos se apilan a pantalla completa (no volver al carrusel horizontal) y los carteles de `/servicios/` se quedan fijos con su pausa. Los vídeos de proyectos tienen versión vertical para móvil (`caso-*-movil.mp4`, 480x720, recorte del original); si se cambia un vídeo, regenerarla. `--x` encuadra el póster.

**Safari de iPhone** (24-dic-2026, probado en iOS 26.5): la zona de la barra de estado se tiñe con el elemento fijo que toca el borde superior, no con `theme-color`. `tenirSafari()` (`js/main.js`) crea en táctil la tira `.pn-tinte` (12px, no bajarla) con el color de la sección que hay arriba, y pone en el `<body>` el de la sección de abajo (tiñe la zona de los botones). No dejar otro elemento fijo por encima de ella en el borde superior. En táctil, sobre fondo claro, el logo va en negro y sin velo. Solo se ve por https y en Safari: ni en Chrome ni en su emulador.

**Cierre de los proyectos** (24-dic-2026): tras los tres destacados, un cuarto panel coral, «Y muchos más» (`.ar-proy__panel--mas`), con las capturas en una cinta curva que gira con el scroll (`.ar-proy__cinta`; cada `<img>` lleva su `--i`, con 0 en el centro), lleva a `/proyectos/`. El texto del cursor sale de `data-cursor` («Ver más»; por defecto, «Ver caso»); en táctil lo sustituye un botón.

**«qué hacemos»** (24-dic-2026): el círculo blanco que sube sobre las cifras es el borde curvo de la propia sección (`.ar-serv::before`, `--c` lo aplana desde `js/home.js`). No volver a hacerlo con una capa fija aparte: en iPhone se desincronizaba y el texto quedaba sobre el negro.

**Aviso de cookies** (24-dic-2026): panel negro con la voz de la home, sin mascota ni emoji. Rechazar y Aceptar pesan lo mismo; Configurar va como enlace. En los ajustes, las categorías son filas con línea.

## Encabezados y SEO (24-dic-2026)

- **El `<h1>` es la línea pequeña del hero**, no el titular gigante: describe la página con la búsqueda que se quiere ganar. El titular gigante es un `<p class="ar-hero__title">`. En las interiores, el H1 es `<h1 id="page-hero-title" class="ar-hero__kick">`. Excepciones: Torrelavega, contacto, las legales y las fichas de proyecto cuyo titular ya dice quién es el cliente.
- **Reparto de búsquedas**, para que las páginas no compitan entre sí: la home, «agencia» y marca; `/servicios/diseno-web`, «diseño web Santander» y «Cantabria»; el post `diseno-web-a-medida`, «diseño web a medida»; `/servicios/tienda-online`, «tiendas online Santander»; el post `tienda-online-a-medida`, «tienda online a medida».
- Los precios de las landings van en `in-precios` (tres `price-card`) y salen de la tabla de precios.

## Páginas interiores (24-dic-2026)

Todas menos la home llevan `<body class="in">` y siguen su lenguaje: `css/home.css` + `css/internas.css`, `js/home.js` + `js/internas.js` (se sirven minificados, como los demás).

- **Hero** (24-dic-2026, `in-hero--objeto`): el de la home llevado a cada página. Fondo crema (#EFEEEA), línea pequeña en negro, el resto de la letra navy, antetítulo en serif cursiva, una línea pequeña y **una sola palabra gigante** (`in-titular__linea` + `in-gigante`), y un objeto navy con un único elemento coral (`assets/img/hero/*.webp`, fondo igualado a #EFEEEA). Coral en la palabra gigante, el botón y el detalle del objeto; la palabra gigante no debe pisar la parte coral del objeto. En el `style` de la sección: `--alto` y `--hueco` son el alto y el ancho del objeto, y `--g` / `--gm` el cuerpo de la palabra gigante en escritorio y móvil (bajarlos si la palabra es larga). La palabra gigante se lee sola: que diga algo bueno («mantenimiento», no «tirado»). `data-nav="tinta"`. Las legales van en crema sin objeto.
- **Fichas de proyecto** (`in-hero--caso`): negro, tamaños `in-hero__title--xl|l|m|s`, y la captura de `in-escena` asoma debajo. Al bajar un 20 % de pantalla el hero y la sección siguiente pasan a blanco a la vez (`is-claro`); el blog hace lo mismo con su portada. Si se añade algo a ese hero, darle también su color en `.is-claro`. El contenido entra con `in-asoma`.
- **Carteles de servicios** (`in-panel`, 24-dic-2026): cada panel usa como fondo el color de su foto (`--fondo`) y una máscara borra el borde, así el objeto queda suelto. Las fotos son `cartel-*.webp`; si se cambia una, tomar el color de sus esquinas. `--t` es el cuerpo del titular en `vw`, para que llene el ancho.
- **Landings de servicio** (`<body class="in in--serv">`, 24-dic-2026): mismo lenguaje que el índice, sin tarjetas, iconos ni rayas entre secciones. Cada sección va a sangre con un color: `in-tinta tinta-{blanco|crema|turquesa|coral|negro}` y `--t` (cuerpo del titular en `vw`, menor cuanto más largo). Las `service-card` se ven como filas en serif. La sección con foto es `in-cartel`, con `--papel` tomado de las esquinas de la foto y `--letra`. El blog va con `in-lecturas`. No poner dos secciones seguidas del mismo color salvo blanco. La sección que sigue a `in-intro` necesita `min-height:100vh` o la palabra gigante asoma por debajo.
- **Galería de proyectos** (`in-galeria`, inspirada en blackmadre.com/projects): filas de la misma altura con capturas apaisadas (`--r:1.6`) y de móvil (`--r:.62`, clase `es-cartel`). Para añadir un proyecto basta un `<a>` con su `--r`; los carteles van de dos en dos para que en móvil hagan pareja.
- **Blog: revista a una tinta** (24-dic-2026). Titulares en `--serif` y cada artículo con su color (`tinta-coral|turquesa|navy|arena`, lo reparte `tinta()` en `build-blog.mjs` por antigüedad, así no cambia al publicar). Las fotos se imprimen en gris sobre ese papel (`--papel`, `--mezcla`) y recuperan el color al pasar el ratón: no hace falta tratar los originales. `bl-portada` es la portada con el último artículo y `bl-paginas` la maqueta de los otros cinco, por `:nth-child`. `data-nav="tinta"` pone logo y menú en negro (`logo-nav-tinta.svg`).
- **Fondo blanco:** los tokens `--text-*`, `--bg-*` y `--accent` se redefinen en claro para `.in main`.
- **Imágenes:** serie propia en `assets/img/servicios/`; capturas de webs en `assets/img/capturas/` y `assets/img/case-*/web-*.webp`. En las fichas, capturas de la web, no fotos sueltas.
- **Velocidad** (24-dic-2026). La única fuente que se precarga es Inter Display (`head-assets`): sin eso, el texto salta al llegar la letra y el CLS se dispara. La imagen del hero lleva `fetchpriority="high"`; los pósters de los vídeos van en `data-poster` y los pone `js/home.js` al acercarse. `scripts/imagenes.mjs` añade en el build `width`/`height` a los `<img>` que no lo tengan y el `srcset` si existen `foto-800.webp` y `foto-1200.webp`: toda imagen de más de 950 px y 40 KB debe tenerlas (`npm run img`).
- **Imagen al compartir enlaces** (24-dic-2026): cada página tiene la suya en `assets/img/og/<ruta-con-guiones>.jpg` (1200x630, JPG porque no todas las redes aceptan WebP). La hace `scripts/og.mjs` a partir del hero de la propia página. **Al crear una página o un post, o al cambiar su titular, foto o hero:** compilar, levantar el servidor local, `npm run og -- /ruta/` y volver a compilar. Los `og:image` y `twitter:image` los escribe el build (`scripts/imagenes.mjs`): no ponerlos a mano en `src/`. Un post sin imagen propia usa su portada.
- **`.in main` lleva fondo opaco a propósito:** `tenirSafari()` tiñe el `<body>` en táctil y, sin él, el texto de los artículos quedaba sobre navy o turquesa.
- **`?v=`** vive también en `head-internas.html`, `scripts-internas.html` y `src/index.html`.

---

## Reglas de oro al trabajar aquí

1. **Nunca edites a mano** los HTML compilados (raíz, `/servicios/...`, `/blog/...`). Edita la fuente y ejecuta el build correspondiente.
2. **Cualquier cambio en `src/partials/`** afecta a páginas estáticas y al blog: corre `build:pages` **y** `build:blog`.
3. **Conserva la indentación** del comentario `@include`: el builder la propaga al partial expandido.
4. **No mezcles** clases o convenciones nuevas sin antes mirar `styles.css`. La paleta y los tokens ya están definidos (variables CSS `--sp-*`, `--text-*`, `--w-*`, `--r-*`, `--bg-*`, etc.).
5. **Imágenes:** WebP siempre que se pueda, `loading="lazy"` salvo el cover above-the-fold (`fetchpriority="high"`).
6. **Accesibilidad:** mantén `skip-link`, `aria-current`, `aria-label`, jerarquía de headings y foco visible. La auditoría WCAG es parte del producto.
7. **SEO:** cada página de `src/` define su propio `<title>`, `<meta description>`, `canonical`, OG y Twitter Cards. Cuando crees una nueva, copia el patrón de `src/index.html` o de una página de servicios.
8. **Tipografía: nada de signos que delaten texto de IA.** Ver la sección siguiente. Es norma de marca, no una preferencia menor.
9. **Enlazado interno:** cada post enlaza al menos dos veces a su página de servicio con anchor de keyword ("diseño web a medida en Santander", nunca "aquí"), y una sola vez a `/contacto/`, al cierre. El objetivo es que la autoridad vaya a las páginas que tienen que rankear, no al formulario.
10. **Commits:** español, imperativo, conciso (mira `git log` reciente).
11. **Precios:** cualquier cifra de lo que cobra Pindia sale de la tabla de la sección siguiente. Antes de publicar un texto con precios, ejecuta `npm run check:precios`.

---

## Precios: fuente única

Fijada el 14-oct-2026 (Task 14138). En septiembre llegó a haber cinco escaleras de precio distintas publicadas a la vez para los mismos servicios, porque cada cifra se escribe a mano en cada post y en cada landing. **Esta tabla es la verdad.** Si un precio cambia, se cambia aquí primero y después en todos los sitios donde aparece.

El script `scripts/check-precios.mjs` lee las cifras de esta tabla (entre los dos comentarios), así que no hay que mantenerlas en otro sitio.

<!-- precios:inicio -->
| Servicio | Precio |
|---|---|
| Web corporativa a medida | desde 4.500 € |
| Web con SEO trabajado, blog e integraciones | de 7.000 a 12.000 € |
| Landing page | desde 1.800 € |
| Tienda sobre plataforma, con diseño propio (Shopify, WooCommerce, PrestaShop) | desde 5.000 € |
| Tienda online a medida | desde 9.000 € |
| Tienda con integración a ERP o almacén | de 12.000 a 20.000 € |
| Ecommerce complejo o B2B | desde 25.000 € |
| Mantenimiento web | 149 € al mes (Básico) · 349 € al mes (Estándar) |
| SEO continuo | desde 600 € al mes |
| Auditoría de rendimiento (Core Web Vitals) | desde 600 € |
| Auditoría de accesibilidad | de 600 a 1.500 € |
| Presupuesto a medida de software, ERP o app | 1.500 €, se descuentan si contratan |
| Software a medida | desde 15.000 €* |
| ERP a medida | de 20.000 a 35.000 €* · desde 40.000 €* |
| App móvil | desde 15.000 €* |
| Integración de la web con el ERP | catálogo en un sentido de 1.500 a 3.000 € · bidireccional con stock y pedidos de 3.500 a 8.000 € · área de cliente desde 5.000 € · configurador B2B de 6.000 a 15.000 € |
| TrowelApp (SaaS propio) | de 0 a 70 € por usuario al mes · mínimo 299 € al mes, IVA no incluido |
<!-- precios:fin -->


**Tarifa nueva (25-dic-2026), de agencia premium.** No vendemos plantillas: sus 600-1.500 € solo salen en el blog, como precio de mercado. El asterisco de software, ERP y apps acompaña siempre a la cifra y dice que depende del alcance y la funcionalidad, y que el presupuesto riguroso se cobra (1.500 €). Para esos servicios no se promete presupuesto gratis ni en 48 horas; para las webs, sí en 48 horas. La revisión inicial de una web se llama «primera revisión», no «auditoría gratuita». La home solo da el precio de la web; el resto, en cada landing.

**IVA:** todos estos precios van sin IVA, y se dice donde se publican: «+ IVA» en frases cortas y tarjetas, «IVA no incluido» en notas y preguntas frecuentes.

**Qué no es un precio de Pindia** y puede llevar otras cifras: rangos de mercado ("el mantenimiento en el mercado va de 40 a 200 € al mes"), ejemplos de presupuestos ajenos ("webs de 300 € y de 8.000 €"), multas de la AEPD, cuotas de plataformas, comisiones y costes de hora. Al escribirlos, que quede claro en la frase que no es lo que cobra Pindia.

**Comprobación:**

```bash
npm run check:precios
```

Lista, por fichero, las cifras en euros de `src/` y `blog/src/posts/` que **no** están en la tabla, con su contexto. No es un error de build: salen también las cifras de mercado y las multas, que son correctas. Lo que hay que mirar es si alguna de las que salen es un precio de Pindia escrito a mano.

---

## Estética: qué no hacemos

Dos normas de marca. Beatriz detecta a simple vista lo que parece salido de una IA o de una plantilla, y en una empresa que vende diseño web eso resta.

### Radios: esquina suave y contenida

Desde el 15-dic-2026 la web lleva **un radio ligero** en tarjetas e imágenes (antes era todo a esquina viva; Beatriz lo cambió porque los botones, etiquetas y avatares ya eran redondos y la mezcla chirriaba). Cuatro valores, siempre con su token:

| Token | Valor | Para qué |
|---|---|---|
| `--r-sm` | 6px | Iconos en caja, campos de formulario, etiquetas pequeñas, paginación |
| `--r-img` | 8px | Fotos y capturas sueltas (`.prose__img`, `.shot`, galerías) |
| `--r-md` | 12px | Tarjetas: servicio, proyecto, blog, precio, reseña, FAQ, cristal, casos |
| `--r-lg` | 16px | Paneles grandes: banner y ajustes de cookies, formulario de contacto, panel de WhatsApp, CTA de blog |

Reglas:

- **No inventar valores sueltos** (`border-radius: 10px`). Si algo no encaja, se habla antes.
- **Imagen dentro de tarjeta:** redondea la tarjeta y lleva `overflow: hidden`; la imagen no lleva radio propio.
- **Siguen rectos:** el hero, las secciones a sangre, las bandas de color, las tablas y las líneas de las cuadrículas.
- **Siguen redondos del todo:** avatares (`50%`) y píldoras de botones y etiquetas (`--r-full`).
- Muchos radios viven en los `<style>` de cada ficha de proyecto y en estilos en línea, no solo en `styles.css`. Al crear una página nueva, usar los tokens también ahí.

### Sin sombras ni degradados decorativos

Los tokens `--shadow-*` y `--glow-*` están en `none`. **No se reintroducen.** Tampoco degradados de relleno: los avatares y los fondos de miniatura van a color plano.

Excepciones. La primera es funcional; las demás las pidió Beatriz expresamente (15-dic-2026) y **no se copian a otras secciones**:

- **Scrims de legibilidad**: `.carousel .project-card__body` y `.vcard__label` usan `linear-gradient(to top, ...)` para sostener texto blanco sobre foto. Sin ellos el texto no se lee.
- **Fondo de "¿Qué necesitas?" en la home** (`.necesidades::after`): blanco roto (#F4F1EB) con grano suave y la cuadrícula del hero en navy muy tenue (`.necesidades::before`, patrón de líneas como `.hero__grid`). Las tarjetas encima son de cristal esmerilado (`.glass`: `backdrop-filter`, reflejo en diagonal, escarcha y halo de luz con `box-shadow`).
- **`.google-estrellas`**: las cinco estrellas de Google con un destello que las recorre (relleno en degradado bajo una máscara).
- **Menú a pantalla completa** (`.pn` y `.pn-menu`, 16-dic-2026, sustituye al menú de cristal): sin barra de fondo; el logo cambia entre su versión clara y oscura según el fondo (`js/main.js`, `initMenu`; una sección lo fuerza con `data-nav="claro"` u `"oscuro"`). La hamburguesa va en coral y abre un menú de fondo negro liso (24-dic-2026). La página activa se marca con `active="X"` en el include (`inicio`, `servicios`, `proyectos`, `trowelapp`, `blog`, `contacto`).
- **Cabecera con desenfoque progresivo** (`.pn-desenfoque`, 17-dic-2026, como arpeggio): sin barra ni borde; ocho capas de `backdrop-filter` enmascaradas que se funden hacia abajo y, sobre fondo claro, un velo oscuro en degradado (scrim) para que se lea el logo blanco. El logo de la cabecera va siempre en blanco.
- **Difuminado del vídeo del hero** (`filter: blur()` según el scroll): efecto pedido por Beatriz, no profundidad.
- **Humo de colores en «¿Qué necesitas?»** (`.necesidades__humo`, 16-dic-2026): canvas que pinta nubes coral y turquesa y motas de pigmento tras el ratón (`js/main.js`, `initHumoNecesidades`). Solo con ratón y sin movimiento reducido.

Comprobación:

```js
[...document.querySelectorAll('*')].filter(el => {
  const cs = getComputedStyle(el);
  return (cs.boxShadow !== 'none') || cs.backgroundImage.includes('gradient');
}).map(el => (el.className || el.tagName))
// solo deben salir los scrims, glass y google-estrellas
```

**Hero con vídeo (desde el 16-dic-2026).** El fondo del hero de la home es un vídeo de 5 s generado con IA (Veo): una esfera coral estalla en polvo coral y turquesa y se convierte en piezas de diseño que se ordenan a la derecha. En escritorio avanza con el scroll durante las dos primeras pantallas (`initHeroVideo`, `assets/videos/hero-pindia.mp4`, H.264 con un fotograma clave en cada fotograma para que el avance sea suave); con movimiento reducido se ve la imagen fija del último fotograma. En móvil (desde el 17-dic-2026) no hay vídeo ni imagen: fondo azul sólido, y el vídeo no se descarga. La izquierda del vídeo queda libre para el titular, que va en blanco: el navy sobre su azul se queda en 2,5:1. La palabra en coral sigue como bloque (`.hero__h1 em`). Pendiente: versión vertical 9:16 para móvil. Probadas y descartadas (16-dic): la foto de la peluca de colores sobre turquesa (Adobe Stock 192043497) y varias fotos de retratos con humo.

**Turquesa como acento secundario** (16-dic-2026), sacado de la foto: `--turquesa` (#36D4CD) sobre fondos oscuros y `--turquesa-d` (#0B7470) sobre claros. Va en antetítulos (`.section__label`), iconos de `.glass` y subrayado del menú. **Nunca en botones**: la acción sigue siendo coral.

**Los degradados de ambiente también se fueron** (25-sep-2026): el hero era navy plano (hasta que llegó la foto), sin los dos focos rojos ni la rampa navy-950 a navy-800, y sin el foco que seguía al scroll. Igual con los lavados de `.diseno-web`, `.trowelapp`, `.cta-final` y `.cookie-banner__card`.

Ojo al tocar `.hero__bg`: su `linear-gradient(160deg, ...)` **era el fondo del hero**, no un adorno. Si se borra sin sustituirlo por un color, el hero se queda sin fondo.

**Los hero van sin cuadrícula** (24-dic-2026): color plano, no se vuelve a poner. **El patrón de rejilla solo se queda en `.cta-final::before`.** Son líneas de 1px, un patrón, no un degradado.

## Tipografía: signos prohibidos

Norma para **todo el contenido publicado** (páginas, posts, `<title>`, meta, schema, `llms.txt`). Beatriz identifica estos signos como marca de texto generado por IA y no quiere ninguno en la web.

**Fuera, siempre:**

| Signo | Sustituir por |
|---|---|
| `—` em-dash | Inciso con comas dentro → paréntesis. Inciso simple → comas. Explicación que sigue → dos puntos. Separador de título → dos puntos (reescribe el título si ya llevaba uno). |
| `–` en-dash en rangos | "de X a Y". Si la preposición se repite ("frente a 600 a 1.500"), guion ASCII: `600-1.500 €`. |
| `→` al cierre de un CTA | Quitarla. Se queda solo cuando marca una ruta o un flujo real ("Menú → Configuración", "build → minify → deploy"). |
| `✓` como carácter en el texto | Marcador CSS con mask SVG. Patrón de referencia: `.price-card__features` en `css/styles.css`. |
| Emoji decorativos y bullets manuales (`🚀 💡 ✨ • ▪`) | Quitarlos. |

**Se quedan, son diseño de la casa:**

- `·` punto medio como separador de marca ("Caso de éxito · Web corporativa", "99 € al mes · web corporativa").
- `↗` en enlaces externos, que es convención de usabilidad.
- `«»` y `…` en prosa, que es tipografía española correcta.

**Comprobación antes de compilar** (tiene que salir vacío):

```bash
grep -rn '—\|–\|✓' src/ blog/src/posts/ scripts/build-blog.mjs | grep -v 'console\.log'
```

Incluye `scripts/build-blog.mjs`: sus plantillas de `<title>` y de `aria-label` generan texto que no aparece en ninguna fuente y se cuela en las páginas del índice y de las etiquetas.
