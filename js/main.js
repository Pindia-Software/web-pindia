/* ============================================
   PINDIA SOFTWARE — main.js
   ============================================ */

'use strict';

/* ── Blog: anclas en encabezados (.prose__anchor) — copian URL al clic ── */
(function initProseAnchors() {
  const anchors = document.querySelectorAll('.prose__anchor');
  if (!anchors.length) return;

  function fallbackCopy(text, cb) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); cb && cb(); } catch {}
    document.body.removeChild(ta);
  }

  function showFeedback(el) {
    const prev = el.dataset.original || el.textContent;
    el.dataset.original = prev;
    el.classList.add('prose__anchor--copied');
    el.setAttribute('aria-label', 'Enlace copiado al portapapeles');
    el.textContent = '✓';
    clearTimeout(el._t);
    el._t = setTimeout(() => {
      el.textContent = prev;
      el.classList.remove('prose__anchor--copied');
      el.setAttribute('aria-label', 'Enlace a esta sección');
    }, 1400);
  }

  anchors.forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      const id = a.getAttribute('href');
      if (!id) return;
      const url = window.location.origin + window.location.pathname + id;
      history.replaceState(null, '', id);
      const target = document.querySelector(id);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });

      const done = () => showFeedback(a);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
      } else {
        fallbackCopy(url, done);
      }
    });
  });
})();

/* ── Reset scroll to top on homepage reload ──
   load event fires after all 112 hero frames preload, which can take
   seconds. If the user already started scrolling, do NOT yank back. */
(function resetHomepageScroll() {
  const path = window.location.pathname;
  const isHome = path === '/' || path.endsWith('/index.html');
  if (!isHome) return;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  let userScrolled = false;
  const onFirstScroll = () => { if (window.scrollY > 0) userScrolled = true; };
  window.addEventListener('scroll', onFirstScroll, { passive: true });
  window.addEventListener('load', () => {
    window.removeEventListener('scroll', onFirstScroll);
    if (!userScrolled) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  });
})();

/* ── Menú (16-dic-2026): logo que cambia según el fondo + menú a pantalla completa ──
   El logo muestra su versión clara u oscura según el fondo que pasa por debajo
   (una sección puede forzarlo con data-nav="claro" u "oscuro"). La hamburguesa
   abre un menú navy: foco atrapado dentro, Esc cierra, la página no se mueve. */
(function initMenu() {
  const barra  = document.querySelector('[data-pn]');
  const toggle = document.querySelector('.pn__toggle');
  const menu   = document.getElementById('pn-menu');
  const hora   = document.querySelector('[data-pn-hora]');
  if (!barra || !toggle || !menu) return;

  const fmt = new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  });
  let reloj = null;
  const tic = () => { if (hora) hora.textContent = fmt.format(new Date()); };

  menu.inert = true;

  /* ¿El fondo que hay debajo del logo es claro? Busca el primer fondo
     opaco bajo el centro del logo, sin contar la propia barra. Una
     sección puede forzarlo con data-nav="claro" u "oscuro". */
  const logo = barra.querySelector('.pn__logo');
  function luz(c) {
    const m = c && c.match(/[\d.]+/g);
    if (!m || (m[3] !== undefined && +m[3] < 0.5)) return null;
    return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255;
  }
  function fondoClaro() {
    /* La altura sale del diseño y no de la posición en pantalla: en móvil
       la barra se esconde hacia arriba al bajar y entonces el logo queda
       fuera de la pantalla, pero hay que saber qué fondo tendrá al volver. */
    const r = logo.getBoundingClientRect();
    const y = logo.offsetTop + logo.offsetHeight / 2;
    const capas = document.elementsFromPoint(r.left + r.width / 2, y);
    for (const capa of capas) {
      if (barra.contains(capa) || menu.contains(capa) || capa === toggle) continue;
      const forzado = capa.closest('[data-nav]');
      if (forzado) return forzado.dataset.nav === 'claro';
      let el = capa;
      while (el && el !== document.documentElement) {
        if (el.dataset && el.dataset.nav) return el.dataset.nav === 'claro';
        if (el.tagName === 'IMG' || el.tagName === 'VIDEO') return false;
        const l = luz(getComputedStyle(el).backgroundColor) ??
                  luz(getComputedStyle(el, '::after').backgroundColor) ??
                  luz(getComputedStyle(el, '::before').backgroundColor);
        if (l !== null) return l > 0.6;
        el = el.parentElement;
      }
      return true;
    }
    return true;
  }
  let pendiente = false;
  const tactil = matchMedia('(hover: none)').matches;
  /* El toggle es naranja: sobre fondos corales no se ve y pasa a blanco. */
  function sobreBandaCoral() {
    /* En las páginas interiores hay más fondos corales: paneles e intro */
    const t = toggle.getBoundingClientRect();
    const debajo = document.elementsFromPoint(t.left + t.width / 2, t.top + t.height / 2)
      .find(e => !barra.contains(e) && !menu.contains(e) && !toggle.contains(e));
    if (debajo && debajo.closest('.in-panel')) return true;
    return false;
  }
  function revisar() {
    pendiente = false;
    /* En táctil no hay velo sobre fondo claro (haría un corte con la barra de
       Safari): el logo va en negro. */
    const claro = fondoClaro();
    barra.classList.toggle('es-claro', claro && !tactil);
    /* Portadas del blog: logo y botón en negro, como impresos a una tinta */
    const capa = document.elementsFromPoint(innerWidth / 2, logo.offsetTop + logo.offsetHeight / 2)
      .find(e => !barra.contains(e) && !menu.contains(e) && e !== toggle);
    const tinta = !!(capa && capa.closest('[data-nav="tinta"]')) || (claro && tactil);
    barra.classList.toggle('es-tinta', tinta);
    toggle.classList.toggle('pn__toggle--tinta', tinta);
    toggle.classList.toggle('pn__toggle--blanco', sobreBandaCoral());
    tenirSafari();
  }
  /* Safari de iPhone (iOS 26) rellena la zona de la barra de estado con el
     color del elemento fijo que toca el borde superior y, si no hay, con el
     fondo del <body>; no mira theme-color. La tira .pn-tinte lleva
     el color de la sección que hay arriba y el <body> el de la de abajo. Va por
     encima de la cabecera: debajo, Safari leería la cabecera, transparente. */
  const tema = document.querySelector('meta[name="theme-color"]');
  const tira = document.createElement('div');
  tira.className = 'pn-tinte';
  tira.setAttribute('aria-hidden', 'true');
  let repaso = 0;
  function tenirSafari(esRepaso) {
    if (!tactil) return;
    /* Otra lectura al parar: algunos fondos cambian con una transición */
    clearTimeout(repaso);
    if (!esRepaso) repaso = setTimeout(tenirSafari, 700, true);
    const arriba = colorEn(1), abajo = colorEn(innerHeight - 2);
    if (!tira.isConnected) barra.before(tira);
    if (arriba) {
      tira.style.backgroundColor = arriba;
      if (tema) tema.content = arriba;
    }
    /* La zona de los botones de abajo se tiñe con el fondo del <body> */
    if (abajo) document.body.style.backgroundColor = abajo;
  }
  /* Color de lo que se ve a esa altura. Negro: menú abierto y vídeos */
  function colorEn(y) {
    if (menu.classList.contains('is-abierto')) return 'rgb(0, 0, 0)';
    for (const capa of document.elementsFromPoint(innerWidth / 2, y)) {
      if (barra.contains(capa) || menu.contains(capa) || capa === toggle || capa === tira) continue;
      if (capa.tagName === 'VIDEO') return 'rgb(0, 0, 0)';
      if (capa === document.body || capa === document.documentElement) return null;
      for (const parte of [null, '::before']) {
        const c = getComputedStyle(capa, parte).backgroundColor;
        if (luz(c) !== null) return c;
      }
    }
    return null;
  }
  const alScroll = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(revisar); } };
  window.addEventListener('scroll', alScroll, { passive: true });
  window.addEventListener('resize', alScroll);
  revisar();

  /* Cabecera de cristal al bajar. En la home espera a que el vídeo del
     hero termine de encogerse; en el resto, en cuanto se baja un poco. */
  const heroHome = document.getElementById('hero');
  /* Se mide con la sección siguiente: en móvil el hero es sticky y su
     offsetTop cambia al bajar. */
  const trasHero = heroHome && heroHome.nextElementSibling;
  const umbral = () => trasHero && !tactil
    ? Math.max(40, trasHero.offsetTop - window.innerHeight)
    : 40;
  const cristal = () => barra.classList.toggle('is-cristal', window.scrollY > umbral());
  window.addEventListener('scroll', cristal, { passive: true });
  cristal();

  function abrir(conTeclado) {
    barra.classList.add('is-abierto');
    menu.classList.add('is-abierto');
    menu.inert = false;
    document.documentElement.classList.add('pn-bloqueado');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Cerrar menú');
    tic();
    reloj = setInterval(tic, 1000);
    tenirSafari();
    const primero = menu.querySelector('.pn-menu__principal a');
    /* Con teclado el foco entra en el menú; con ratón se queda en el botón
       (si no, el primer enlace sale con el recuadro de foco). */
    if (primero && conTeclado) setTimeout(() => primero.focus({ preventScroll: true }), 50);
  }

  function cerrar(devolverFoco) {
    barra.classList.remove('is-abierto');
    menu.classList.remove('is-abierto');
    menu.inert = true;
    document.documentElement.classList.remove('pn-bloqueado');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Abrir menú');
    clearInterval(reloj);
    tenirSafari();
    if (devolverFoco) toggle.focus();
  }

  const abierto = () => menu.classList.contains('is-abierto');

  toggle.addEventListener('click', (e) => (abierto() ? cerrar(true) : abrir(e.detail === 0)));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) cerrar(false); });

  document.addEventListener('keydown', (e) => {
    if (!abierto()) return;
    if (e.key === 'Escape') { cerrar(true); return; }
    if (e.key !== 'Tab') return;
    // El foco no sale del menú mientras está abierto
    const enfocables = [toggle, ...menu.querySelectorAll('a')];
    const i = enfocables.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); enfocables[enfocables.length - 1].focus(); }
    else if (!e.shiftKey && i === enfocables.length - 1) { e.preventDefault(); enfocables[0].focus(); }
  });
})();

/* ── Hero con vídeo: avanza con el scroll ──
   Solo en escritorio y sin movimiento reducido (si no, se ve la imagen fija
   del último fotograma y el vídeo ni se descarga). Recorre las dos primeras
   pantallas de scroll, las de las tres frases del titular. */
(function initHeroVideo() {
  const video = document.querySelector('.hero__video');
  if (!video) return;
  const mq = window.matchMedia('(min-width: 768px) and (prefers-reduced-motion: no-preference)');
  let objetivo = 0, pedido = false, activo = false;

  function pintar() {
    pedido = false;
    if (!mq.matches || !video.duration) return;
    /* El vídeo termina a 1,6 pantallas de scroll; hasta las 2 pantallas, donde
       empieza a encogerse el hero (js/home.js), se queda quieto en el último
       fotograma para que el movimiento se vea completo. */
    const p = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 1.6)));
    objetivo = p * (video.duration - 0.05);
    if (!video.seeking && Math.abs(video.currentTime - objetivo) > 0.02) video.currentTime = objetivo;
  }
  function pedir() { if (!pedido) { pedido = true; requestAnimationFrame(pintar); } }

  function activar() {
    if (activo || !mq.matches) return;
    activo = true;
    /* Se descarga entero a memoria antes de enlazarlo: el servidor no atiende
       peticiones por rangos, y sin ellas el navegador solo puede saltar a la
       parte ya descargada, así que al hacer scroll se quedaba en el fondo
       azul. Desde un blob local cada salto de fotograma es inmediato. */
    const enlazar = (url) => { video.src = url; video.preload = 'auto'; };
    if (window.fetch && window.URL && URL.createObjectURL) {
      fetch(video.dataset.src, { priority: 'high' })
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
        .then((b) => enlazar(URL.createObjectURL(b)))
        .catch(() => enlazar(video.dataset.src));
    } else {
      enlazar(video.dataset.src);
    }
    video.addEventListener('loadedmetadata', pintar);
    // Si llega un scroll mientras busca un fotograma, al acabar va al último pedido
    video.addEventListener('seeked', () => { if (Math.abs(video.currentTime - objetivo) > 0.02) pedir(); });
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', pedir);
  }
  activar();
  mq.addEventListener('change', activar);
})();

/* ── Parallax: CSS variable scroll ── */
(function initParallax() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let ticking = false;

  function updateParallax() {
    document.documentElement.style.setProperty('--scroll-y', window.scrollY);
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(updateParallax);
      ticking = true;
    }
  }, { passive: true });
})();

/* ── Hero con foto: se fija, se difumina y el bloque siguiente lo tapa ── */
(function initHeroCortina() {
  const hero = document.querySelector('.hero--foto');
  if (!hero) return;
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ticking = false;

  function update() {
    ticking = false;
    const vh = window.innerHeight;
    if (window.innerWidth < 768) {
      hero.style.setProperty('--hero-top', -Math.max(0, hero.offsetHeight - vh) + 'px');
    }
    // offsetTop no sirve en un elemento sticky: se mide por el bloque que sube encima
    const siguiente = hero.nextElementSibling;
    const p = siguiente ? Math.min(1, Math.max(0, 1 - siguiente.getBoundingClientRect().top / vh)) : 0;
    if (!quieto) hero.style.setProperty('--hero-p', p.toFixed(3));
    hero.classList.toggle('is-tapado', p >= 1);
  }
  function pedir() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }
  window.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', pedir);
  update();
})();

/* ── Scroll reveal: IntersectionObserver ── */
(function initReveal() {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (prefersReduced) {
    // Make everything visible immediately
    document.querySelectorAll('[data-reveal], [data-reveal-group]').forEach(el => {
      el.classList.add('is-visible');
    });
    return;
  }

  const options = {
    threshold: 0,
    rootMargin: '0px 0px -48px 0px'
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, options);

  const reveals = document.querySelectorAll('[data-reveal], [data-reveal-group]');

  const revealIfInViewport = () => {
    const vh = window.innerHeight;
    const rects = Array.from(reveals).map(el => ({ el, r: el.getBoundingClientRect() }));
    rects.forEach(({ el, r }) => {
      if (el.classList.contains('is-visible')) return;
      if (r.top < vh && r.bottom > 0) {
        el.classList.add('is-visible');
        observer.unobserve(el);
      }
    });
  };

  reveals.forEach(el => observer.observe(el));
  revealIfInViewport();
  window.addEventListener('load', revealIfInViewport, { once: true });
})();

/* ── Cookie banner + settings modal (RGPD/AEPD) ── */
(function initCookies() {
  const KEY_V2 = 'pindia_cookies_v2';
  const KEY_V1 = 'pindia_cookies_v1';

  const banner   = document.getElementById('cookie-banner');
  const settings = document.getElementById('cookie-settings');
  if (!banner) return;

  const btnAccept   = document.getElementById('cookie-accept');
  const btnReject   = document.getElementById('cookie-reject');
  const btnOpen     = document.getElementById('cookie-settings-open');
  const btnSAccept  = document.getElementById('cookie-settings-accept');
  const btnSReject  = document.getElementById('cookie-settings-reject');
  const btnSSave    = document.getElementById('cookie-settings-save');
  const toggleA     = document.getElementById('cookie-toggle-analytics');

  function readConsent() {
    const v2 = localStorage.getItem(KEY_V2);
    if (v2) {
      try { return JSON.parse(v2); } catch (e) { /* fallthrough */ }
    }
    const v1 = localStorage.getItem(KEY_V1);
    if (v1) {
      const migrated = {
        v: 2,
        ts: new Date().toISOString(),
        necessary: true,
        analytics: v1 === 'accepted'
      };
      localStorage.setItem(KEY_V2, JSON.stringify(migrated));
      localStorage.removeItem(KEY_V1);
      return migrated;
    }
    return null;
  }

  function writeConsent(analytics) {
    const data = {
      v: 2,
      ts: new Date().toISOString(),
      necessary: true,
      analytics: !!analytics
    };
    localStorage.setItem(KEY_V2, JSON.stringify(data));
    return data;
  }

  function applyConsent(data) {
    if (data && data.analytics) {
      loadAnalytics();
    }
  }

  function hideBanner() {
    banner.classList.remove('is-visible');
  }

  /* ── Modal ── */
  let lastFocus = null;

  function getFocusables() {
    if (!settings) return [];
    return Array.from(settings.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => !el.hasAttribute('hidden'));
  }

  function openSettings() {
    if (!settings) return;
    lastFocus = document.activeElement;
    const current = readConsent();
    if (toggleA) toggleA.checked = current ? !!current.analytics : false;
    settings.hidden = false;
    requestAnimationFrame(() => settings.classList.add('is-open'));
    dispatchEvent(new Event('scroll')); /* color de la barra de Safari */
    document.body.style.overflow = 'hidden';
    const focusables = getFocusables();
    if (focusables.length) focusables[0].focus();
    document.addEventListener('keydown', onKeydown);
  }

  function closeSettings() {
    if (!settings) return;
    settings.classList.remove('is-open');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKeydown);
    setTimeout(() => { settings.hidden = true; dispatchEvent(new Event('scroll')); }, 250);
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  function onKeydown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSettings();
      return;
    }
    if (e.key === 'Tab') {
      const f = getFocusables();
      if (!f.length) return;
      const first = f[0];
      const last  = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }
  }

  /* ── Bindings ── */
  if (btnAccept) btnAccept.addEventListener('click', () => {
    applyConsent(writeConsent(true));
    hideBanner();
  });
  if (btnReject) btnReject.addEventListener('click', () => {
    writeConsent(false);
    hideBanner();
  });
  if (btnOpen) btnOpen.addEventListener('click', openSettings);

  if (btnSAccept) btnSAccept.addEventListener('click', () => {
    if (toggleA) toggleA.checked = true;
    applyConsent(writeConsent(true));
    hideBanner();
    closeSettings();
  });
  if (btnSReject) btnSReject.addEventListener('click', () => {
    if (toggleA) toggleA.checked = false;
    writeConsent(false);
    hideBanner();
    closeSettings();
  });
  if (btnSSave) btnSSave.addEventListener('click', () => {
    const a = !!(toggleA && toggleA.checked);
    applyConsent(writeConsent(a));
    hideBanner();
    closeSettings();
  });

  if (settings) {
    settings.querySelectorAll('[data-cookie-close]').forEach(el => {
      el.addEventListener('click', closeSettings);
    });
  }

  /* External triggers (footer link, política page button, etc.) */
  document.querySelectorAll('[data-cookie-settings]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      openSettings();
    });
  });
  window.openCookieSettings = openSettings;

  /* ── Init state ── */
  const consent = readConsent();
  if (!consent) {
    setTimeout(() => banner.classList.add('is-visible'), 800);
  } else {
    applyConsent(consent);
  }
})();

/* ── Analytics loader (GA4, after consent) ── */
function loadAnalytics() {
  const GA_ID = 'G-KSW7VRFCV6'; // Inline en el head no vale: la CSP bloquea scripts inline
  if (!GA_ID || document.getElementById('gtag-script')) return;

  const script = document.createElement('script');
  script.id  = 'gtag-script';
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  script.async = true;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', GA_ID, { anonymize_ip: true });
}

/* ── Eventos de conversión ──
   Solo se envían si GA ya está cargado, es decir, con consentimiento de
   analítica. Nunca se mandan datos personales (nombre, email, teléfono
   escrito en el formulario): solo el tipo de consulta y la página. */
function trackEvent(name, params) {
  if (typeof window.gtag === 'function' && document.getElementById('gtag-script')) {
    window.gtag('event', name, params);
  }
}

/* Clic en cualquier enlace tel: (navbar, footer, contacto, servicios…).
   Delegado en document para cubrir también enlaces que se pinten después. */
document.addEventListener('click', (e) => {
  const link = e.target.closest?.('a[href^="tel:"]');
  if (!link) return;
  trackEvent('phone_click', {
    page_path: location.pathname,
    link_location: link.closest('.wa') ? 'whatsapp'
      : link.closest('footer') ? 'footer'
      : link.closest('nav, header') ? 'navbar'
      : 'contenido'
  });
});

/* ── Contact form: honeypot + time-gate + validation ── */
(function initForms() {
  const forms = document.querySelectorAll('.contact-form');

  forms.forEach(form => {
    const startTime = Date.now();
    const honeypot  = form.querySelector('[name="website"]'); // honeypot field

    // Limpia error cuando usuario corrige campo
    form.querySelectorAll('[required]').forEach(field => {
      field.addEventListener('input', () => {
        if (field.value.trim()) {
          field.removeAttribute('aria-invalid');
          const wrapper = field.closest('.field');
          const err = wrapper?.querySelector('.field__error');
          if (err) err.hidden = true;
        }
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Honeypot check
      if (honeypot && honeypot.value) return;

      // Time-gate: < 3 seconds = bot
      if ((Date.now() - startTime) < 3000) return;

      // Basic validation
      let valid = true;
      form.querySelectorAll('[required]').forEach(field => {
        const wrapper = field.closest('.field');
        const err     = wrapper?.querySelector('.field__error');
        if (!field.value.trim()) {
          valid = false;
          field.setAttribute('aria-invalid', 'true');
          if (err) { err.textContent = 'Este campo es obligatorio.'; err.hidden = false; }
        } else {
          field.removeAttribute('aria-invalid');
          if (err) err.hidden = true;
        }
      });

      if (!valid) {
        const firstInvalid = form.querySelector('[aria-invalid="true"]');
        firstInvalid?.focus();
        return;
      }

      // Submit
      const btn = form.querySelector('[type="submit"]');
      const originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Enviando…';

      try {
        const data = new FormData(form);
        const body = Object.fromEntries(data.entries());
        delete body.website; // Remove honeypot

        const endpoint = form.dataset.endpoint || '/api/contact';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });

        if (res.ok) {
          // El asunto se lee antes de sustituir el formulario por el mensaje de éxito
          trackEvent('generate_lead', {
            form_topic: body.asunto || 'sin-asunto',
            page_path: location.pathname
          });
          form.innerHTML = `
            <div class="form-success" role="status">
              <div class="form-success__image">
                <img src="/assets/img/servicios/redis-3.webp" alt="" width="280" height="280" loading="eager">
              </div>
              <div class="form-success__content">
                <h3>¡Mensaje recibido!</h3>
                <p>Te contestaremos enseguida.</p>
              </div>
            </div>`;
        } else {
          throw new Error('Server error');
        }
      } catch {
        btn.disabled = false;
        btn.textContent = originalText;
        const errMsg = form.querySelector('.form-error-global');
        if (errMsg) { errMsg.hidden = false; }
      }
    });
  });
})();

/* ── Smooth anchor scroll ──
   nav-h cacheado para evitar getComputedStyle (forced reflow) en cada click.
   Se invalida en resize por si cambia breakpoint (96px desktop / 88px mobile). */
let _navHCache = null;
function getNavH() {
  if (_navHCache !== null) return _navHCache;
  const v = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-h'));
  _navHCache = isNaN(v) ? 72 : v;
  return _navHCache;
}
window.addEventListener('resize', () => { _navHCache = null; }, { passive: true });

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', function(e) {
    const target = document.querySelector(this.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    const navH = getNavH();
    const top  = target.getBoundingClientRect().top + window.scrollY - navH - 16;
    window.scrollTo({ top, behavior: 'smooth' });
  });
});

/* ── YouTube facade: click to load ── */
document.querySelectorAll('.yt-facade').forEach(wrapper => {
  wrapper.addEventListener('click', function() {
    const id = this.dataset.id;
    if (!id) return;
    const iframe = document.createElement('iframe');
    iframe.src    = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`;
    iframe.allow  = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.loading = 'lazy';
    this.replaceWith(iframe);
  });
});

/* ============================================
   HERO: titular que rota con efecto de máquina de escribir
   Cada pocos segundos cambia la línea del H1 y su subtítulo.
   Con movimiento reducido se queda fija la primera línea.
   ============================================ */
(function initHeroRotator() {
  const hero = document.getElementById('hero');
  const heroH1 = hero && hero.querySelector('.hero__h1');
  if (!heroH1) return;
  const lines = heroH1.querySelectorAll('.hero__h1-line');
  const subs  = hero.querySelectorAll('.hero__sub-line');
  if (lines.length < 2) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  heroH1.classList.add('hero__h1--animated');

  /* Guarda el texto de las líneas 2 y 3 y las vacía; se reescriben al activarse. */
  lines.forEach((line, i) => {
    if (i === 0) { line._typed = true; return; }
    const nodes = [];
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) { nodes.push({ node: n, full: n.nodeValue }); }
    line._typeNodes = nodes;
  });

  function escribir(line) {
    if (!line._typeNodes) return;
    line._typeNodes.forEach(t => { t.node.nodeValue = ''; });
    line.classList.remove('is-typed');
    line.classList.add('is-typing');
    const nodes = line._typeNodes;
    let ni = 0, ci = 0;
    (function paso() {
      while (ni < nodes.length && ci >= nodes[ni].full.length) { ni++; ci = 0; }
      if (ni >= nodes.length) {
        line.classList.remove('is-typing');
        line.classList.add('is-typed');
        return;
      }
      nodes[ni].node.nodeValue = nodes[ni].full.slice(0, ++ci);
      setTimeout(paso, 70);
    })();
  }

  /* La primera línea también se reescribe a partir de la segunda vuelta. */
  if (!lines[0]._typeNodes) {
    const nodes = [];
    const walker = document.createTreeWalker(lines[0], NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) { nodes.push({ node: n, full: n.nodeValue }); }
    lines[0]._typeNodes = nodes;
  }

  let actual = 0;
  function mostrar(i) {
    if (i === actual) return;
    actual = i;
    lines.forEach((el, k) => el.classList.toggle('is-active', k === i));
    subs.forEach((el, k) => el.classList.toggle('is-active', k === i));
    escribir(lines[i]);
  }

  /* Escritorio: cada frase ocupa unos 2/3 de pantalla de scroll; hay que bajar
     varias veces para verlas todas antes de salir del hero (ver .hero--foto en
     styles.css). Móvil: cambian solas cada 5 s. */
  if (window.matchMedia('(min-width: 768px)').matches) {
    let ticking = false;
    function porScroll() {
      ticking = false;
      const s = -hero.getBoundingClientRect().top / window.innerHeight;
      mostrar(s < 0.6 ? 0 : s < 1.3 ? 1 : 2);
    }
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(porScroll); }
    }, { passive: true });
    porScroll();
  } else {
    setInterval(() => {
      if (document.hidden) return;
      mostrar((actual + 1) % lines.length);
    }, 5000);
  }
})();

/* ============================================
   Carrusel de proyectos (scroll-snap + flechas)
   ============================================ */
(function () {
  document.querySelectorAll('.carousel').forEach(function (car) {
    var track = car.querySelector('.carousel__track');
    if (!track) return;
    var prev = car.querySelector('[data-dir="prev"]');
    var next = car.querySelector('[data-dir="next"]');

    var raf = null;
    function stepSize() {
      var item = track.querySelector('.carousel__item');
      var gap = parseFloat(getComputedStyle(track).columnGap) || 24;
      return item ? item.getBoundingClientRect().width + gap : track.clientWidth * 0.8;
    }
    function maxScroll() { return track.scrollWidth - track.clientWidth; }
    function update() {
      if (prev) prev.disabled = track.scrollLeft <= 4;
      if (next) next.disabled = track.scrollLeft >= maxScroll() - 4;
    }
    function ease(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
    function animateTo(target) {
      target = Math.max(0, Math.min(target, maxScroll()));
      var start = track.scrollLeft;
      var dist = target - start;
      if (Math.abs(dist) < 1) return;
      if (raf) cancelAnimationFrame(raf);
      var dur = 420, t0 = null;
      function frame(now) {
        if (t0 === null) t0 = now;
        var p = Math.min(1, (now - t0) / dur);
        track.scrollLeft = start + dist * ease(p);
        if (p < 1) raf = requestAnimationFrame(frame); else update();
      }
      raf = requestAnimationFrame(frame);
    }
    if (prev) prev.addEventListener('click', function () { animateTo(track.scrollLeft - stepSize()); });
    if (next) next.addEventListener('click', function () { animateTo(track.scrollLeft + stepSize()); });

    // Arrastre con ratón (las pantallas táctiles usan el scroll nativo con inercia)
    var down = false, startX = 0, startScroll = 0, moved = false;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (raf) cancelAnimationFrame(raf);
      down = true; moved = false; startX = e.clientX; startScroll = track.scrollLeft;
    });
    track.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      // La captura de puntero se activa solo cuando hay arrastre real: si se
      // capturase ya en pointerdown, el click posterior se redirigiria al track
      // y los enlaces de las tarjetas nunca se abririan.
      if (!moved) {
        if (Math.abs(dx) <= 4) return;
        moved = true;
        try { track.setPointerCapture(e.pointerId); } catch (_) {}
        track.classList.add('is-dragging');
      }
      track.scrollLeft = startScroll - dx;
    });
    function release() {
      if (!down) return;
      down = false;
      track.classList.remove('is-dragging');
      update();
    }
    track.addEventListener('pointerup', release);
    track.addEventListener('pointercancel', release);
    // Un arrastre no debe activar el enlace de la tarjeta
    track.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  });
})();

/* ── WhatsApp: burbuja + filtro (qué necesita → dónde está) ──
   Sin JS la burbuja es un enlace directo a wa.me. Con JS abre el panel
   y el último paso enlaza a wa.me con el mensaje ya redactado. */
(function initWhatsApp() {
  const root = document.querySelector('[data-wa]');
  if (!root) return;

  const phone  = root.dataset.waPhone;
  const toggle = root.querySelector('[data-wa-toggle]');
  const panel  = root.querySelector('.wa__panel');
  const step1  = root.querySelector('[data-wa-step="1"]');
  const step2  = root.querySelector('[data-wa-step="2"]');
  const places = root.querySelectorAll('[data-wa-place]');
  let topic = '';

  // La burbuja deja de ser enlace y pasa a controlar el panel
  toggle.setAttribute('role', 'button');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', panel.id);
  toggle.removeAttribute('target');

  function showStep(n) {
    step1.hidden = n !== 1;
    step2.hidden = n !== 2;
  }

  function open() {
    showStep(1);
    panel.hidden = false;
    root.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Cerrar WhatsApp');
    const first = step1.querySelector('button');
    if (first) first.focus();
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('click', onOutside);
  }

  function close(returnFocus) {
    panel.hidden = true;
    root.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Escríbenos por WhatsApp');
    document.removeEventListener('keydown', onKeydown);
    document.removeEventListener('click', onOutside);
    if (returnFocus) toggle.focus();
  }

  function onKeydown(e) {
    if (e.key === 'Escape') close(true);
  }

  function onOutside(e) {
    if (!root.contains(e.target)) close(false);
  }

  toggle.addEventListener('click', (e) => {
    e.preventDefault();
    panel.hidden ? open() : close(true);
  });
  root.querySelector('[data-wa-close]').addEventListener('click', () => close(true));
  root.querySelector('[data-wa-back]').addEventListener('click', () => {
    showStep(1);
    const prev = step1.querySelector(`[data-wa-topic="${topic}"]`);
    if (prev) prev.focus();
  });

  step1.querySelectorAll('[data-wa-topic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      topic = btn.dataset.waTopic;
      places.forEach((a) => {
        const text = `Hola, Pindia. Vengo de vuestra web y me gustaría ${topic}. ${a.dataset.waPlace}`;
        a.href = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
      });
      showStep(2);
      step2.querySelector('.wa__question').focus();
    });
  });

  places.forEach((a) => {
    a.addEventListener('click', () => {
      // Solo mide si GA ya está cargado (consentimiento de analítica dado)
      if (typeof window.gtag === 'function' && document.getElementById('gtag-script')) {
        window.gtag('event', 'whatsapp_click', { topic, place: a.dataset.waPlace });
      }
      close(false);
    });
  });
})();

/* ---------------------------------------------------------------
   Contacto: preselecciona el asunto desde ?asunto=<valor>
   Lo usan los CTA de las páginas de servicio, p. ej.
   /contacto/?asunto=mantenimiento
--------------------------------------------------------------- */
(function () {
  var select = document.getElementById('asunto');
  if (!select) return;

  /* El texto de ayuda del mensaje cambia con el asunto, para que la
     reunión llegue con días y horas y la auditoría con lo que preocupa. */
  var mensaje = document.getElementById('mensaje');
  if (mensaje) {
    var porDefecto = mensaje.getAttribute('placeholder');
    var ayudas = {
      reunion: 'Cuéntanos en dos líneas tu caso y qué días y horas te vienen bien. Dinos también si prefieres vernos en Bezana o por videollamada.',
      auditoria: 'Dinos qué te preocupa de tu web: si va lenta, si no aparece en Google, si no llegan contactos… Pon la dirección en el campo Web actual.',
      'desarrollo-software': 'Cuéntanos qué proceso quieres resolver y con qué trabajáis hoy. En software y ERP a medida el presupuesto sale de una reunión y un análisis previo de pago (1.500 € + IVA).',
      'app-movil': 'Cuéntanos qué tiene que hacer la app y quién la va a usar. En apps a medida el presupuesto sale de una reunión y un análisis previo de pago (1.500 € + IVA).',
      rediseno: 'Cuéntanos qué no te convence de tu web actual y qué te gustaría que hiciera. Pon la dirección en el campo Web actual.'
    };
    select.addEventListener('change', function () {
      mensaje.setAttribute('placeholder', ayudas[select.value] || porDefecto);
    });
  }

  var valor;
  try { valor = new URLSearchParams(window.location.search).get('asunto'); }
  catch (e) { return; }
  if (!valor) return;
  var opcion = select.querySelector('option[value="' + CSS.escape(valor) + '"]');
  if (!opcion) return;
  select.value = valor;
  select.dispatchEvent(new Event('change', { bubbles: true }));
})();

/* ---------------------------------------------------------------
   Reseñas en abanico (.spread): en móvil y tableta son una fila con
   scroll horizontal. Marca si se está al principio o al final para
   quitar el difuminado de ese borde (ver .spread en styles.css).
--------------------------------------------------------------- */
(function () {
  document.querySelectorAll('.spread').forEach(function (fila) {
    function actualizar() {
      fila.classList.toggle('is-start', fila.scrollLeft <= 4);
      fila.classList.toggle('is-end', fila.scrollLeft + fila.clientWidth >= fila.scrollWidth - 4);
    }
    fila.addEventListener('scroll', actualizar, { passive: true });
    window.addEventListener('resize', actualizar);
    actualizar();
  });
})();

/* ---------------------------------------------------------------
   Cómo trabajamos (.flow): los pasos se iluminan al llegar a ellos y
   la línea se rellena en coral según el scroll. Sin JS, o con
   movimiento reducido (lo resuelve el CSS), todo se ve encendido.
--------------------------------------------------------------- */
(function () {
  var flow = document.querySelector('.flow');
  if (!flow) return;
  var lista = flow.querySelector('.flow__pasos');
  var pasos = Array.prototype.slice.call(flow.querySelectorAll('.flow__paso'));
  if (!lista || !pasos.length) return;
  flow.classList.add('flow--js');
  var pendiente = false;
  function actualizar() {
    pendiente = false;
    var linea = window.innerHeight * 0.6;
    pasos.forEach(function (p) {
      p.classList.toggle('is-on', p.getBoundingClientRect().top < linea);
    });
    var r = lista.getBoundingClientRect();
    var progreso = Math.min(1, Math.max(0, (linea - r.top) / r.height));
    lista.style.setProperty('--progress', progreso.toFixed(3));
  }
  function pedir() {
    if (pendiente) return;
    pendiente = true;
    window.requestAnimationFrame(actualizar);
  }
  window.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', pedir);
  actualizar();
})();

/* ---------------------------------------------------------------
   Casos de éxito (.casos): en escritorio, la captura siguiente sube
   como una cortina según el scroll y cambian los textos de los lados.
   Por debajo de 1024px el CSS deja los casos apilados.
--------------------------------------------------------------- */
(function () {
  var sec = document.querySelector('.casos');
  if (!sec) return;
  var escena = sec.querySelector('.casos__escena');
  var casos = Array.prototype.slice.call(sec.querySelectorAll('.caso'));
  var barras = Array.prototype.slice.call(sec.querySelectorAll('.casos__progreso span'));
  if (!escena || casos.length < 2) return;
  sec.classList.add('casos--js');
  var mq = window.matchMedia('(min-width: 1024px)');
  var pendiente = false;
  function actualizar() {
    pendiente = false;
    if (!mq.matches) return;
    var r = escena.getBoundingClientRect();
    var recorrido = r.height - window.innerHeight;
    var t = recorrido > 0 ? Math.min(1, Math.max(0, -r.top / recorrido)) : 0;
    var p = t * (casos.length - 1);
    var activo = Math.round(p);
    casos.forEach(function (c, i) {
      if (i > 0) {
        var visible = Math.min(1, Math.max(0, p - (i - 1)));
        c.style.setProperty('--c', (1 - visible).toFixed(4));
      }
      c.classList.toggle('is-on', i === activo);
      if (barras[i]) barras[i].classList.toggle('is-on', i === activo);
    });
  }
  function pedir() {
    if (pendiente) return;
    pendiente = true;
    window.requestAnimationFrame(actualizar);
  }
  window.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', pedir);
  actualizar();
})();

/* ---------------------------------------------------------------
   Intro de la home (.intro): "nidpia" se ordena hasta "pindia" entre
   dos cursores, "Tú" y "Pindia", mientras el coral sube por las letras.
   Solo corre si js/intro-gate.js puso html.intro-on. Dura unos 3,5 s y
   se salta con clic, tecla, rueda o toque.
--------------------------------------------------------------- */
(function () {
  var html = document.documentElement;
  var intro = document.getElementById('intro');
  if (!intro || !html.classList.contains('intro-on')) return;
  try { sessionStorage.setItem('pindia-intro', '1'); } catch (e) {}

  var palabra = intro.querySelector('.intro__palabra');
  var cur = {
    tu: intro.querySelector('[data-cursor="tu"]'),
    pindia: intro.querySelector('[data-cursor="pindia"]')
  };
  var letra = function (k) { return palabra.querySelector('[data-l="' + k + '"]'); };
  var terminado = false;
  var espera = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* Orden inicial desordenado: n i d p i a */
  ['n', 'i1', 'd', 'p', 'i2', 'a'].forEach(function (k) { palabra.appendChild(letra(k)); });

  /* Relleno coral de 0 a 100 % en 3 s */
  var t0 = performance.now();
  (function subir(t) {
    if (terminado) return;
    var p = Math.min(1, (t - t0) / 3000);
    palabra.style.setProperty('--lvl', (p * 100).toFixed(1) + '%');
    if (p < 1) requestAnimationFrame(subir);
  })(t0);

  function apuntar(quien, k) {
    var c = cur[quien], l = letra(k);
    var r = l.getBoundingClientRect(), base = intro.getBoundingClientRect();
    var x = r.left - base.left + r.width * 0.55;
    var y = r.top - base.top + r.height * 0.12;
    var pos = 'translate(' + x + 'px,' + y + 'px)';
    if (!c.classList.contains('is-on')) {
      /* La primera vez aparece ya en su sitio, sin cruzar la pantalla */
      c.style.transition = 'none';
      c.style.transform = pos;
      void c.offsetWidth;
      c.style.transition = '';
    } else {
      c.style.transform = pos;
    }
    c.classList.add('is-on');
    palabra.querySelectorAll('[data-quien="' + quien + '"]').forEach(function (e) {
      e.classList.remove('is-elegida'); e.removeAttribute('data-quien');
    });
    l.classList.add('is-elegida'); l.setAttribute('data-quien', quien);
  }
  function decir(quien, texto) {
    var b = cur[quien].querySelector('.intro__bocadillo');
    b.textContent = texto;
    b.classList.add('is-on');
    setTimeout(function () { b.classList.remove('is-on'); }, 1100);
  }
  /* Intercambia dos letras con un FLIP: se mueven desde donde estaban */
  function cambiar(a, b) {
    var la = letra(a), lb = letra(b);
    var letras = Array.prototype.slice.call(palabra.children);
    var antes = letras.map(function (e) { return e.getBoundingClientRect().left; });
    var marca = document.createElement('span');
    palabra.insertBefore(marca, la);
    palabra.insertBefore(la, lb);
    palabra.insertBefore(lb, marca);
    marca.remove();
    letras.forEach(function (e, i) {
      var dx = antes[i] - e.getBoundingClientRect().left;
      if (!dx) return;
      e.animate([{ transform: 'translate(' + dx + 'px,-0.12em)' }, { transform: 'translate(0,0)' }],
        { duration: 520, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)' });
    });
  }
  function soltar() {
    palabra.querySelectorAll('.is-elegida').forEach(function (e) {
      e.classList.remove('is-elegida'); e.removeAttribute('data-quien');
    });
  }
  function acabar() {
    if (terminado) return;
    terminado = true;
    ['click', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) { window.removeEventListener(ev, acabar); });
    palabra.style.setProperty('--lvl', '100%');
    intro.classList.add('is-fuera');
    setTimeout(function () { html.classList.remove('intro-on'); intro.remove(); dispatchEvent(new Event('scroll')); }, 750);
  }
  ['click', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, acabar, { passive: true });
  });

  (async function () {
    await espera(350); if (terminado) return;
    apuntar('tu', 'n'); apuntar('pindia', 'p');
    await espera(350); if (terminado) return;
    decir('tu', 'mmm, así no…');
    await espera(500); if (terminado) return;
    cambiar('n', 'p'); soltar();
    await espera(650); if (terminado) return;
    apuntar('pindia', 'd'); apuntar('tu', 'n');
    await espera(300); if (terminado) return;
    decir('pindia', '¿y si probamos esto?');
    await espera(550); if (terminado) return;
    cambiar('d', 'n'); soltar();
    await espera(500); if (terminado) return;
    intro.classList.add('is-lista');
    apuntar('tu', 'a'); soltar();
    decir('tu', '¡esa es!');
    await espera(1000);
    acabar();
  })();
})();

/* ── «¿Qué necesitas?»: humo de colores que sigue al ratón ──
   Mismo coral y turquesa que la explosión del vídeo del hero, dibujado en un
   canvas detrás de las tarjetas (el grano de papel de .necesidades::after
   queda encima y le da textura de pigmento). Dos capas: nubes difusas que se
   abren y suben, y motas de polvo que salen disparadas. Solo con ratón y sin
   movimiento reducido; el bucle se para cuando no queda nada que pintar. */
(function initHumoNecesidades() {
  const sec = document.querySelector('.necesidades');
  if (!sec) return;
  if (!window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'necesidades__humo';
  canvas.setAttribute('aria-hidden', 'true');
  sec.prepend(canvas);
  const ctx = canvas.getContext('2d');

  const COLORES = ['#E5563F', '#FC6F57', '#36D4CD', '#6EE4D4', '#E5563F', '#36D4CD', '#F2A65A'];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  // Nube muy difusa por color (caída casi gaussiana), pintada una vez
  const nubes = COLORES.map(c => {
    const [r, g, b] = rgb(c);
    const s = document.createElement('canvas');
    s.width = s.height = 128;
    const x = s.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 0.85], [0.25, 0.6], [0.5, 0.28], [0.75, 0.08], [1, 0]].forEach(([o, a]) =>
      gr.addColorStop(o, `rgba(${r},${g},${b},${a})`));
    x.fillStyle = gr;
    x.fillRect(0, 0, 128, 128);
    return s;
  });

  const MAX_NUBES = 360, MAX_MOTAS = 500;
  const humo = [], motas = [];
  let ancho = 0, alto = 0, dpr = 1, corriendo = false, ultimo = 0, reloj = 0;
  let px = null, py = null;

  function medir() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    ancho = sec.clientWidth;
    alto = sec.clientHeight;
    canvas.width = Math.round(ancho * dpr);
    canvas.height = Math.round(alto * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  new ResizeObserver(medir).observe(sec);
  medir();

  const azar = (a, b) => a + Math.random() * (b - a);

  function soltar(x, y, vx, vy) {
    const ang = Math.random() * Math.PI * 2, fuerza = azar(30, 110);
    if (humo.length >= MAX_NUBES) humo.shift();
    humo.push({
      x: x + azar(-14, 14), y: y + azar(-14, 14),
      vx: vx * 0.1 + Math.cos(ang) * fuerza,
      vy: vy * 0.1 + Math.sin(ang) * fuerza - 20,
      r0: azar(8, 18), r1: azar(55, 150),
      vida: azar(1.8, 3.4), edad: 0,
      alfa: azar(0.35, 0.65),
      img: nubes[(Math.random() * nubes.length) | 0],
      fase: Math.random() * 100,
    });
    for (let i = 0; i < 3; i++) {
      if (motas.length >= MAX_MOTAS) motas.shift();
      const a2 = Math.random() * Math.PI * 2, f2 = azar(80, 260);
      motas.push({
        x, y,
        vx: vx * 0.15 + Math.cos(a2) * f2,
        vy: vy * 0.15 + Math.sin(a2) * f2,
        r: azar(0.6, 2.2),
        vida: azar(0.7, 1.6), edad: 0,
        color: COLORES[(Math.random() * COLORES.length) | 0],
      });
    }
  }

  function cuadro(t) {
    const dt = Math.min(0.05, (t - ultimo) / 1000 || 0.016);
    ultimo = t;
    reloj += dt;
    ctx.clearRect(0, 0, ancho, alto);

    for (let i = humo.length - 1; i >= 0; i--) {
      const p = humo[i];
      p.edad += dt;
      if (p.edad >= p.vida) { humo.splice(i, 1); continue; }
      const k = p.edad / p.vida;
      // Remolino suave: el humo se curva en lugar de ir en línea recta
      p.vx += Math.sin(p.y * 0.012 + reloj * 1.3 + p.fase) * 38 * dt;
      p.vy += Math.cos(p.x * 0.012 + reloj * 1.1 + p.fase) * 30 * dt - 14 * dt;
      p.vx *= 0.955; p.vy *= 0.955;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const r = p.r0 + (p.r1 - p.r0) * (1 - Math.pow(1 - k, 2.4));
      ctx.globalAlpha = p.alfa * Math.min(1, k * 8) * Math.pow(1 - k, 1.4);
      ctx.drawImage(p.img, p.x - r, p.y - r * 0.9, r * 2, r * 1.8);
    }

    for (let i = motas.length - 1; i >= 0; i--) {
      const m = motas[i];
      m.edad += dt;
      if (m.edad >= m.vida) { motas.splice(i, 1); continue; }
      m.vx *= 0.93; m.vy = m.vy * 0.93 + 22 * dt;
      m.x += m.vx * dt; m.y += m.vy * dt;
      ctx.globalAlpha = 0.85 * (1 - m.edad / m.vida);
      ctx.fillStyle = m.color;
      ctx.fillRect(m.x, m.y, m.r, m.r);
    }

    ctx.globalAlpha = 1;
    if (humo.length || motas.length) requestAnimationFrame(cuadro);
    else corriendo = false;
  }

  sec.addEventListener('pointermove', (e) => {
    const rect = sec.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    if (px === null) { px = x; py = y; }
    const dx = x - px, dy = y - py;
    // Una bocanada cada ~7 px recorridos, repartidas por el trazo
    const n = Math.min(8, Math.floor(Math.hypot(dx, dy) / 7));
    for (let i = 1; i <= n; i++) soltar(px + dx * i / n, py + dy * i / n, dx * 50, dy * 50);
    if (n) { px = x; py = y; }
    if (!corriendo && humo.length) {
      corriendo = true;
      ultimo = performance.now();
      requestAnimationFrame(cuadro);
    }
  }, { passive: true });
  sec.addEventListener('pointerleave', () => { px = py = null; });
})();

/* Posts: «Volver al blog» vuelve a la página del listado de la que se vino
   (?page=N). Antes era un script en línea que la CSP bloqueaba. */
(() => {
  const back = document.getElementById('post-back-link');
  const n = parseInt(new URLSearchParams(location.search).get('page'), 10);
  if (back && n > 1) back.href = '/blog/page/' + n + '/';
})();
