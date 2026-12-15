/* Decide, antes de pintar, si se muestra la intro de la home (las letras de
   "pindia" que se ordenan). Va en <head> sin defer para que no haya parpadeo.
   No se muestra: si ya se vio en esta sesión, con movimiento reducido o a
   robots. Por seguridad, la clase se quita sola a los 6 s aunque main.js
   no llegue a cargar. */
(function () {
  try {
    var d = document.documentElement;
    if (sessionStorage.getItem('pindia-intro')) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (/bot|crawl|spider|lighthouse|headless|pagespeed/i.test(navigator.userAgent)) return;
    d.classList.add('intro-on');
    setTimeout(function () { d.classList.remove('intro-on'); }, 6000);
  } catch (e) {}
})();
