/* Kori Labs header.
   1. Transparent while the page is at the top, solid once content scrolls under it.
   2. On phones and small tablets the nav collapses behind a hamburger button, like on the PINTO pages.
   Without JS the bar is always solid, the button stays hidden and the nav wraps, so every link still works. */
(function () {
  var bar = document.querySelector('.site-header');
  if (!bar) return;

  function update() { bar.classList.toggle('is-top', window.scrollY < 8); }
  window.addEventListener('scroll', update, { passive: true });
  update();

  var btn = bar.querySelector('.h-menu-btn');
  var nav = bar.querySelector('.site-nav');
  if (!btn || !nav) return;
  document.documentElement.classList.add('has-menu');
  btn.hidden = false;

  function setOpen(open) {
    bar.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.querySelector('.visually-hidden').textContent = open ? 'Cerrar menú' : 'Abrir menú';
  }

  btn.addEventListener('click', function () { setOpen(!bar.classList.contains('is-open')); });

  // Close after choosing a link (most are same-page anchors), on Esc and on outside taps
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && bar.classList.contains('is-open')) { setOpen(false); btn.focus(); }
  });
  document.addEventListener('click', function (e) {
    if (bar.classList.contains('is-open') && !bar.contains(e.target)) setOpen(false);
  });
})();
