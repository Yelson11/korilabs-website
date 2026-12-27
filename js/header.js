/* Kori Labs header: transparent while the page is at the top, solid once content scrolls under it.
   Without JS the bar is always solid (see .site-header in css/home.css). */
(function () {
  var bar = document.querySelector('.site-header');
  if (!bar) return;
  function update() { bar.classList.toggle('is-top', window.scrollY < 8); }
  window.addEventListener('scroll', update, { passive: true });
  update();
})();
