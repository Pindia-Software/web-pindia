/* Páginas interiores: efectos de scroll propios. El resto (círculo coral,
   palabra gigante, cursor, cabecera móvil, marca del pie) sale de home.js. */
(() => {
  /* Tras un hero crema la captura va sobre crema: logo en negro */
  const clara = document.querySelector('.in-hero--objeto + .in-escena');
  if (clara) clara.dataset.nav = 'tinta';

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  /* Paso del hero al contenido (fichas de proyecto y blog): al bajar un 20 %
     de pantalla cambia todo el fondo de golpe (css/internas.css). */
  const hero = document.querySelector('.in-hero--caso, .bl-portada');
  const tras = hero && hero.nextElementSibling;
  if (tras) {
    hero.classList.add('is-paso');
    const navHero = hero.dataset.nav;
    const paso = () => {
      const si = scrollY > innerHeight * 0.2;
      hero.classList.toggle('is-claro', si);
      hero.dataset.nav = si ? 'claro' : navHero;
      if (tras.matches('.in-escena')) tras.dataset.nav = si ? 'claro' : 'oscuro';
    };
    addEventListener('scroll', paso, { passive: true });
    paso();
  }
  /* El primer bloque de contenido entra subiendo con un fundido */
  const primero = document.querySelector('.in-hero:not(.in-hero--legal) + .section, .bl-portada + .section');
  if (primero && primero.firstElementChild) {
    const cont = primero.firstElementChild;
    cont.classList.add('in-asoma');
    new IntersectionObserver((es, io) => {
      if (es.some(e => e.isIntersecting)) { cont.classList.add('is-visto'); io.disconnect(); }
    }, { rootMargin: '0px 0px -25% 0px' }).observe(primero);
  }

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const escenas = [...document.querySelectorAll('.in-escena')];
  const titulares = [...document.querySelectorAll('.section .section__headline, .cta-final__title')];
  const paneles = [...document.querySelectorAll('.in-panel')];
  if (!escenas.length && !titulares.length) return;
  let pend = false;
  const pintar = () => {
    pend = false;
    const vh = innerHeight;
    /* La captura pasa de recuadro a pantalla completa mientras está fija */
    escenas.forEach(e => {
      const r = e.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      e.style.setProperty('--p', clamp(r.height > vh ? (vh * 0.35 - r.top) / (r.height - vh * 0.9) : (vh - r.top) / (vh * 0.7) - 0.3).toFixed(3));
    });
    /* Carteles de servicios: el objeto sube a su sitio mientras entra */
    paneles.forEach(e => e.style.setProperty('--p', clamp(1 - e.getBoundingClientRect().top / vh).toFixed(3)));
    /* Titulares gigantes: crecen al entrar, como «qué hacemos» en la home */
    titulares.forEach(t => {
      const r = t.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh * 1.2) return;
      t.style.transform = `scale(${(0.5 + 0.5 * clamp((vh - r.top) / (vh * 0.65))).toFixed(4)})`;
    });
  };
  const pedir = () => { if (!pend) { pend = true; requestAnimationFrame(pintar); } };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);
  pintar();
})();
