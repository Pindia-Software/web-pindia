/* Prototipo home Pindia (estructura Arpeggio). Vanilla, sin dependencias. */
(() => {
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Selector de precios (pestañas accesibles) */
  const tabs = [...document.querySelectorAll('.ar-toggle [role="tab"]')];
  const activar = (tab) => {
    tabs.forEach(t => {
      const sel = t === tab;
      t.setAttribute('aria-selected', String(sel));
      t.tabIndex = sel ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !sel;
    });
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => activar(t));
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const sig = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      activar(sig); sig.focus();
    });
  });

  /* Animaciones ligadas al scroll */
  const crece = document.querySelector('[data-crece]');
  const intro = document.querySelector('.ar-intro');
  const flotantes = [...document.querySelectorAll('.ar-flota img')];
  const clamp = (v) => Math.min(1, Math.max(0, v));

  let pendiente = false;
  const pintar = () => {
    pendiente = false;
    if (reducido || !intro) return;
    const vh = innerHeight;
    const r = intro.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh) return;
    /* El bloque de color crece en el primer quinto del recorrido */
    const recorrido = -r.top;
    intro.style.setProperty('--p', clamp(recorrido / (r.height * 0.2)).toFixed(3));
    /* Movimiento del ejemplo: cada pareja entra por abajo (la derecha un
       poco después), sube a la misma velocidad que el scroll y, en sus
       primeros 0,63 vh de subida, se abre desde el centro hasta el borde. */
    const vw = document.documentElement.clientWidth;
    /* Móvil: las fotos van en una fila que entra por la derecha y cruza
       la pantalla de lado mientras se baja, debajo de la frase. */
    if (vw <= 720) {
      const gap = 12, w = flotantes[0] ? flotantes[0].offsetWidth : 0;
      const p = clamp(recorrido / (r.height - 2 * vh));
      const desde = vw * 0.6, hasta = (vw - w) / 2 - (flotantes.length - 1) * (w + gap);
      const x0 = desde + (hasta - desde) * p;
      const y = vh * 0.38;
      flotantes.forEach((img, i) => {
        img.style.transform = `translate3d(${(x0 + i * (w + gap)).toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      });
      return;
    }
    flotantes.forEach((img, i) => {
      const der = img.dataset.lado === 'der';
      const inicio = vh * (0.35 + Math.floor(i / 2) * 0.5 + (der ? 0.16 : 0));
      const subido = recorrido - inicio;
      const w = img.offsetWidth;
      const k = clamp(subido / (vh * 0.63));
      const x0 = (der ? vw * 0.65 : vw * 0.43) - w / 2;
      const x1 = der ? vw * 0.97 - w : vw * 0.03;
      const x = x0 + (x1 - x0) * k;
      const y = vh - subido;
      img.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    });
  };
  const pedir = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(pintar); } };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);
  pintar();

  /* Vídeos de los proyectos: se cargan al acercarse y solo corren en
     pantalla. En móvil y con movimiento reducido se queda el fotograma. */
  const videosProy = [...document.querySelectorAll('.ar-proy__video')];
  const movil = matchMedia('(max-width: 767px)').matches;
  if (videosProy.length && !reducido && !movil && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entradas) => {
      entradas.forEach(({ target: v, isIntersecting }) => {
        if (isIntersecting) {
          if (!v.src) v.src = v.dataset.src;
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      });
    }, { rootMargin: '50% 0px' });
    videosProy.forEach(v => io.observe(v));
  }

  /* Cursor «Ver caso» sobre los proyectos: sigue al ratón con algo de inercia */
  const cursor = document.querySelector('.ar-cursor');
  const conRaton = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (cursor && conRaton && !reducido) {
    let x = -200, y = -200, cx = x, cy = y, activo = false;
    const mover = () => {
      cx += (x - cx) * 0.18; cy += (y - cy) * 0.18;
      cursor.style.setProperty('--cx', `${cx}px`);
      cursor.style.setProperty('--cy', `${cy}px`);
      if (activo || Math.abs(x - cx) > 0.5 || Math.abs(y - cy) > 0.5) requestAnimationFrame(mover);
    };
    document.querySelectorAll('.ar-proy__panel, .in-galeria__fila a').forEach(panel => {
      panel.addEventListener('pointerenter', (e) => {
        x = cx = e.clientX; y = cy = e.clientY;
        activo = true; cursor.classList.add('is-on'); requestAnimationFrame(mover);
      });
      panel.addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; });
      panel.addEventListener('pointerleave', () => { activo = false; cursor.classList.remove('is-on'); });
    });
  }

  /* Cifras: cada dígito es una rueda que gira hasta su número al entrar
     en pantalla, como el contador del ejemplo. El texto real queda en un
     span solo para lectores de pantalla; las ruedas son decorativas. */
  const cifras = [...document.querySelectorAll('.ar-cifras dd, .ar-google__nota')];
  if (cifras.length && !reducido && 'IntersectionObserver' in window) {
    cifras.forEach(dd => {
      const texto = dd.textContent.replace(/\s+/g, ' ').trim();
      let n = 0;
      const nodos = [];
      const w = document.createTreeWalker(dd, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) nodos.push(w.currentNode);
      nodos.forEach(t => {
        if (!/\d/.test(t.data)) return;
        const frag = document.createDocumentFragment();
        [...t.data].forEach(ch => {
          if (!/\d/.test(ch)) { frag.append(ch); return; }
          const rueda = document.createElement('span');
          rueda.className = 'ar-rueda';
          rueda.setAttribute('aria-hidden', 'true');
          const tira = document.createElement('span');
          tira.className = 'ar-rueda__tira';
          /* Dos vueltas de 0 a 9 para que gire con ganas antes de parar */
          tira.textContent = '01234567890123456789';
          tira.style.setProperty('--d', 10 + Number(ch));
          tira.style.setProperty('--i', n++);
          rueda.append(tira);
          frag.append(rueda);
        });
        t.replaceWith(frag);
      });
      const visual = document.createElement('span');
      visual.setAttribute('aria-hidden', 'true');
      visual.append(...dd.childNodes);
      const leido = document.createElement('span');
      leido.className = 'sr-only';
      leido.textContent = texto;
      dd.append(visual, leido);
      dd.classList.add('ar-contador');
    });
    const ioCifras = new IntersectionObserver((entradas) => {
      entradas.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        target.classList.add('is-visto');
        ioCifras.unobserve(target);
      });
    }, { threshold: 0.6 });
    cifras.forEach(dd => ioCifras.observe(dd));
  }

  /* «lo que hacemos»: el titular crece desde pequeño hasta ocupar todo
     el ancho según entra en pantalla, con algo de inercia (efecto de
     «what we do» en el ejemplo). */
  const gigante = document.querySelector('.ar-serv .ar-gigante');
  if (gigante && !reducido) {
    let actual = 0.25, objetivo = 0.25, girando = false;
    const calcular = () => {
      const r = gigante.getBoundingClientRect();
      const vh = innerHeight;
      /* Pequeño al asomar por abajo; tamaño completo al llegar al 35 % superior */
      objetivo = 0.25 + 0.75 * clamp((vh - r.top) / (vh * 0.65));
      if (!girando) { girando = true; requestAnimationFrame(animar); }
    };
    const animar = () => {
      actual += (objetivo - actual) * 0.12;
      gigante.style.transform = `scale(${actual.toFixed(4)})`;
      if (Math.abs(objetivo - actual) > 0.001) requestAnimationFrame(animar);
      else girando = false;
    };
    gigante.classList.add('ar-gigante--crece');
    addEventListener('scroll', calcular, { passive: true });
    addEventListener('resize', calcular);
    calcular();
  }

  /* Círculo blanco del ejemplo: crece desde abajo en el centro mientras
     la capa está fija, hasta cubrir toda la pantalla. */
  const revela = document.querySelector('.ar-revela');
  const circulo = revela && revela.querySelector('.ar-revela__circulo');
  if (revela && circulo && !reducido) {
    let pend = false;
    const crecer = () => {
      pend = false;
      const r = revela.getBoundingClientRect();
      const vh = innerHeight, vw = document.documentElement.clientWidth;
      if (r.bottom < 0 || r.top > vh) return;
      const p = clamp(-r.top / (r.height - vh));
      const facil = 1 - Math.pow(1 - p, 2);
      const radio = facil * Math.hypot(vw / 2, vh) * 1.02;
      circulo.style.setProperty('--r', `${radio.toFixed(1)}px`);
      /* El logo pasa a su versión oscura cuando el círculo ya lo cubre */
      const logo = document.querySelector('.pn__logo');
      const lr = logo ? logo.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
      const cubierto = Math.hypot(lr.left + lr.width / 2 - vw / 2, lr.top + lr.height / 2 - vh) < radio;
      const nav = cubierto ? 'claro' : 'oscuro';
      if (revela.dataset.nav !== nav) {
        revela.dataset.nav = nav;
        dispatchEvent(new Event('scroll'));
      }
    };
    addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(crecer); } }, { passive: true });
    addEventListener('resize', crecer);
    crecer();
  }
})();

/* Cabecera en móvil: con fondo pasado el hero; se esconde al bajar y
   aparece al subir. Con el menú abierto no se toca. */
(() => {
  const pn = document.querySelector('.pn');
  const wa = document.querySelector('.wa');
  const mq = matchMedia('(max-width: 720px)');
  if (!pn) return;
  let ultimo = scrollY, pendiente = false;
  const actualizar = () => {
    pendiente = false;
    const y = scrollY;
    if (!mq.matches || pn.classList.contains('is-abierto')) {
      pn.classList.remove('is-oculta', 'is-fondo'); if (wa) wa.classList.remove('is-oculta'); ultimo = y; return;
    }
    const hero = document.getElementById('hero');
    const finHero = hero ? hero.offsetHeight - 80 : 400;
    pn.classList.toggle('is-fondo', y > finHero);
    if (Math.abs(y - ultimo) > 6) {
      const bajando = y > ultimo && y > finHero;
      pn.classList.toggle('is-oculta', bajando);
      /* La burbuja de WhatsApp tapa texto al leer: se aparta al bajar
         y vuelve al subir, salvo que su panel esté abierto. */
      if (wa && !wa.classList.contains('is-open')) wa.classList.toggle('is-oculta', bajando);
      ultimo = y;
    }
  };
  addEventListener('scroll', () => { if (!pendiente) { pendiente = true; requestAnimationFrame(actualizar); } }, { passive: true });
  mq.addEventListener('change', actualizar);
  actualizar();
})();

/* La palabra Pindia del pie entra de izquierda a derecha con el scroll:
   empieza fuera de la pantalla y llega a su sitio cuando está a media altura. */
(() => {
  const marca = document.querySelector('.ar-pie__marca');
  if (!marca || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let pend = false;
  const pintar = () => {
    pend = false;
    const vh = innerHeight, r = marca.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.6)));
    const facil = 1 - Math.pow(1 - p, 3);
    marca.style.setProperty('--m', facil.toFixed(4));
  };
  addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(pintar); } }, { passive: true });
  addEventListener('resize', pintar);
  pintar();
})();

/* Salida del hero como en la referencia: durante la última pantalla del
   hero el vídeo se encoge hacia el centro y el texto se desvanece. */
(() => {
  const hero = document.getElementById('hero');
  const fijo = hero && hero.querySelector('.hero__sticky');
  const texto = hero && hero.querySelector('.hero__content');
  if (!fijo || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const mq = matchMedia('(min-width: 721px)');
  let pend = false;
  const pintar = () => {
    pend = false;
    if (!mq.matches) { fijo.style.transform = ''; if (texto) texto.style.opacity = ''; return; }
    const vh = innerHeight, r = hero.getBoundingClientRect();
    const fin = r.height - vh;
    const q = Math.min(1, Math.max(0, (-r.top - (fin - vh)) / vh));
    const facil = q * q * (3 - 2 * q);
    fijo.style.transform = q > 0 ? `scale(${(1 - 0.42 * facil).toFixed(4)})` : '';
    if (texto) texto.style.opacity = q > 0 ? Math.max(0, 1 - 1.8 * facil).toFixed(3) : '';
  };
  addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(pintar); } }, { passive: true });
  addEventListener('resize', pintar);
  pintar();
})();

/* Logo de El Camino de Gaudí: se dibuja al entrar en pantalla */
(() => {
  const logo = document.querySelector('[data-dibuja]');
  if (!logo || !('IntersectionObserver' in window)) { logo && logo.classList.add('is-dibujando'); return; }
  /* Se repite cada vez que la tarjeta vuelve a entrar en pantalla */
  const io = new IntersectionObserver((es) => {
    if (es[0].intersectionRatio >= 0.5 && !logo.classList.contains('is-dibujando')) {
      logo.classList.add('is-dibujando');
    } else if (es[0].intersectionRatio === 0) {
      logo.classList.remove('is-dibujando');
    }
  }, { threshold: [0, 0.5] });
  io.observe(logo);
})();

/* Hero: la palabra del titular gira sola (historia, marca, negocio, futuro,
   identidad). Decorativo: se para con movimiento reducido. */
(() => {
  const kw = document.getElementById('hero-kw');
  if (!kw || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const palabras = ['historia', 'marca', 'negocio', 'futuro', 'identidad'];
  let i = 0;
  setInterval(() => {
    i = (i + 1) % palabras.length;
    kw.classList.remove('go');
    void kw.offsetWidth;        // reinicia la animación
    kw.textContent = palabras[i];
    kw.classList.add('go');
  }, 2000);
})();

/* Hero: la banda coral construye el isotipo. Los corchetes { } caen por la
   columna central, rebotan, suben y se abren a su sitio; aparece el fondo
   navy (los corchetes se funden en el squircle), mira, guiña, gira y escribe
   «pindia» = logo completo. Una vez al entrar en pantalla; se repite al volver
   a verla. Con movimiento reducido queda el logo fijo. Solo escritorio (el
   slab se oculta en móvil). */
(() => {
  const hb = document.getElementById('hb');
  if (!hb) return;
  const MOB = matchMedia('(max-width: 820px)').matches;   // móvil: monta solo el isotipo, sin girar ni escribir
  const $ = (id) => document.getElementById(id);
  const iso = $('hb-iso'), word = $('hb-word'), fondoG = $('hb-fondo-g');
  const eyeLook = $('hb-eyeLook'), eyep = $('hb-eyep');
  const braceL = $('hb-braceL'), braceR = $('hb-braceR');
  const mouth = $('hb-mouth'), smile = $('hb-smile');
  // sonrisa ∪ única: gira junto con la cara, igual que HOLA, lockup coherente
  smile.setAttribute('d', 'M 170,276 Q 215,320 260,276');
  const P = [
    { el: braceL,       t0: 0.0,  xFall:  122, tilt: -6, m: [-70, -120, -35] },
    { el: braceR,       t0: 0.45, xFall: -137, tilt:  6, m: [ 90,   70,  42] },
    { el: $('hb-mouth'), t0: 0.9,  xFall:  -15, tilt: -8, m: [-40,  150, -58] },
    { el: $('hb-eye'),   t0: 1.35, xFall:    2, tilt:  8, m: [ 60,  -80,  66] },
  ];
  // arranque proporcional a la altura del slab: así las piezas quedan SIEMPRE por encima
  // del borde (ocultas) al inicio, en cualquier alto de pantalla, y caen sin verse.
  const START_Y = (-Math.round(hb.getBoundingClientRect().height * 0.82)) || -900, FLOOR_Y = 285, FALL = 0.9;
  const COMPOSE = [2.9, 3.8], PAINT = [3.8, 4.35],
        LOOK_L = [4.55, 4.95], LOOK_R = [4.95, 5.4], LOOK_C = [5.4, 5.7],
        WINK = [5.9, 6.2], ROT = [6.5, 7.4], WRITE = [7.6, 9.1], SMILE = [6.3, 6.8], LOOP = MOB ? 8 : 9.6;
  const clamp = (k) => k < 0 ? 0 : k > 1 ? 1 : k;
  const lerp = (a, b, k) => a + (b - a) * k;
  const eInOut = (k) => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const eOut = (k) => 1 - Math.pow(1 - k, 3);
  const bounceY = (tl) => {
    if (tl <= FALL) { const k = tl / FALL; return lerp(START_Y, FLOOR_Y, k * k); }
    let t = tl - FALL; const hops = [[150, .42], [60, .30], [22, .20], [8, .13]];
    for (const [h, d] of hops) { if (t <= d) { const k = t / d; return FLOOR_Y - h * 4 * k * (1 - k); } t -= d; }
    return FLOOR_Y;
  };
  const pose = (p, t) => {
    const tl = t - p.t0;
    if (tl < 0) return [p.xFall, START_Y, 0];
    if (t < COMPOSE[0]) return [p.xFall, bounceY(tl), p.tilt * clamp(tl / FALL)];
    if (t < COMPOSE[1]) {
      const k = eInOut(clamp((t - COMPOSE[0]) / (COMPOSE[1] - COMPOSE[0])));
      return [lerp(p.xFall, 0, k), lerp(FLOOR_Y, 0, k), lerp(p.tilt, 0, k)];
    }
    return [0, 0, 0];
  };
  const poseM = (p, t) => {                       // móvil: entran desordenadas por la derecha y se ordenan
    const tl = t - p.t0, sx = p.m[0], sy = p.m[1], sr = p.m[2];
    if (tl < 0) return [sx + 920, sy, sr];        // fuera por la derecha (oculta)
    if (t < COMPOSE[0]) { const k = eOut(clamp(tl / (COMPOSE[0] - p.t0))); return [lerp(sx + 920, sx, k), sy, sr]; }
    if (t < COMPOSE[1]) { const k = eInOut(clamp((t - COMPOSE[0]) / (COMPOSE[1] - COMPOSE[0]))); return [lerp(sx, 0, k), lerp(sy, 0, k), lerp(sr, 0, k)]; }
    return [0, 0, 0];
  };
  const frame = (t) => {
    for (const p of P) { const [x, y, r] = MOB ? poseM(p, t) : pose(p, t); p.el.style.transform = `translate(${x}px,${y}px) rotate(${r}deg)`; }
    const pk = eOut(t < PAINT[0] ? 0 : clamp((t - PAINT[0]) / (PAINT[1] - PAINT[0])));
    fondoG.style.opacity = pk;
    fondoG.style.transform = `scale(${0.94 + 0.06 * pk})`;
    if (t >= PAINT[0]) { const bIn = pk * 34; braceL.style.transform = `translateX(${bIn}px)`; braceR.style.transform = `translateX(${-bIn}px)`; }
    braceL.style.opacity = braceR.style.opacity = 1 - pk;
    let ex = 0;
    if (t >= LOOK_L[0] && t < LOOK_L[1]) ex = lerp(0, -26, eInOut(clamp((t - LOOK_L[0]) / (LOOK_L[1] - LOOK_L[0]))));
    else if (t >= LOOK_L[1] && t < LOOK_R[1]) ex = lerp(-26, 26, eInOut(clamp((t - LOOK_L[1]) / (LOOK_R[1] - LOOK_L[1]))));
    else if (t >= LOOK_R[1] && t < LOOK_C[1]) ex = lerp(26, 0, eInOut(clamp((t - LOOK_R[1]) / (LOOK_C[1] - LOOK_R[1]))));
    eyeLook.style.transform = `translateX(${ex}px)`;
    let sy = 1; const wm = (WINK[0] + WINK[1]) / 2;
    if (t >= WINK[0] && t < wm) sy = lerp(1, .08, clamp((t - WINK[0]) / (wm - WINK[0])));
    else if (t >= wm && t < WINK[1]) sy = lerp(.08, 1, clamp((t - wm) / (WINK[1] - wm)));
    eyep.style.transform = `scaleY(${sy})`;
    const sm = clamp((t - SMILE[0]) / (SMILE[1] - SMILE[0]));   // la boca se curva en sonrisa
    mouth.style.opacity = 1 - sm; smile.style.opacity = sm;
    if (!MOB) {                       // escritorio: gira a badge «01», escribe HOLA
      const rk = eInOut(clamp((t - ROT[0]) / (ROT[1] - ROT[0])));
      iso.style.top = lerp(58, 80, rk) + '%';
      iso.style.height = lerp(44, 28, rk) + '%';
      iso.style.transform = `translate(-50%,-50%) rotate(${lerp(0, -90, rk)}deg)`;
      const wk = eOut(clamp((t - WRITE[0]) / (WRITE[1] - WRITE[0])));
      word.style.clipPath = `inset(0 ${(1 - wk) * 100}% 0 0)`;
    }
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { frame(LOOP); return; }
  const DELAY = 0.8;   // deja que el slab coral termine de entrar antes de construir
  let t0 = null, raf = 0, playing = false;
  const step = (ts) => {
    if (t0 == null) t0 = ts;
    const t = (ts - t0) / 1000 - DELAY;
    frame(t < 0 ? 0 : Math.min(t, LOOP));
    if (t < LOOP) raf = requestAnimationFrame(step); else playing = false;
  };
  const play = () => { if (playing) return; playing = true; t0 = null; cancelAnimationFrame(raf); raf = requestAnimationFrame(step); };
  frame(0);
  if (!('IntersectionObserver' in window)) { play(); return; }
  const io = new IntersectionObserver((es) => {
    if (es[0].isIntersecting) { io.disconnect(); play(); }   // una sola vez; no se repite al volver a subir
  }, { threshold: .3 });
  io.observe(hb);
})();
