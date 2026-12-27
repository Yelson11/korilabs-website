/* PINTO purchase page (juegos/pinto/comprar/).
   Builds the order from the form and opens WhatsApp with it; nothing is sent to a server.
   Prices and delivery methods live in PRICE / SHIPPING below. */
(function () {
  'use strict';

  var PRICE = 6000;               // per unit, CRC
  var MAX_QTY = 20;
  var WHATSAPP = '50670206822';   // +506 7020 6822

  // cost: number (CRC) or null = no fixed cost, quoted by WhatsApp (Uber Flash)
  var SHIPPING = {
    correos: { name: 'Correos de Costa Rica', cost: 2000 },
    uber: { name: 'Uber Flash', cost: null }
  };

  var GEO = window.CR_UBICACIONES || [];
  var form = document.getElementById('pc-form');
  if (!form) return;

  var $ = function (id) { return document.getElementById(id); };
  var qtyInput = $('pc-qty');
  var nameInput = $('pc-name');
  var done = $('pc-done');
  var product = $('pc-product');
  var checkout = $('pc-checkout');

  function money(n) {
    return '₡' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function qty() {
    var n = parseInt(qtyInput.value, 10);
    if (isNaN(n) || n < 1) n = 1;
    return Math.min(n, MAX_QTY);
  }

  function method() {
    var r = form.querySelector('input[name="entrega"]:checked');
    return r ? r.value : '';
  }

  function radio(name) {
    var r = form.querySelector('input[name="' + name + '"]:checked');
    return r ? r.value : '';
  }

  /* ---- Province > canton > district selects ---- */
  function fill(select, items, placeholder) {
    select.innerHTML = '';
    var o = document.createElement('option');
    o.value = '';
    o.textContent = placeholder;
    select.appendChild(o);
    items.forEach(function (name, i) {
      var opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = name;
      select.appendChild(opt);
    });
    select.disabled = !items.length;
  }

  function geoSelect(group, level) {
    return form.querySelector('select[data-group="' + group + '"][data-geo="' + level + '"]');
  }

  function geoValue(group) {
    var p = geoSelect(group, 'prov'), c = geoSelect(group, 'cant'), d = geoSelect(group, 'dist');
    var out = {};
    if (p && p.value !== '') { out.pi = +p.value; out.prov = GEO[out.pi][0]; }
    if (c && c.value !== '' && out.prov) { out.ci = +c.value; out.cant = GEO[out.pi][1][out.ci][0]; }
    if (d && d.value !== '' && out.cant) { out.di = +d.value; out.dist = GEO[out.pi][1][out.ci][1][out.di]; }
    return out;
  }

  function pad2(n) { return (n < 9 ? '0' : '') + (n + 1); }

  ['correos', 'uber'].forEach(function (group) {
    var p = geoSelect(group, 'prov'), c = geoSelect(group, 'cant'), d = geoSelect(group, 'dist');
    fill(p, GEO.map(function (x) { return x[0]; }), 'Elige la provincia');
    fill(c, [], 'Elige el cantón');
    if (d) fill(d, [], 'Elige el distrito');

    p.addEventListener('change', function () {
      var g = geoValue(group);
      fill(c, g.prov ? GEO[g.pi][1].map(function (x) { return x[0]; }) : [], 'Elige el cantón');
      if (d) fill(d, [], 'Elige el distrito');
      zip(group);
      update();
    });
    c.addEventListener('change', function () {
      var g = geoValue(group);
      if (d) fill(d, g.cant ? GEO[g.pi][1][g.ci][1] : [], 'Elige el distrito');
      zip(group);
      update();
    });
    if (d) d.addEventListener('change', function () { zip(group); update(); });
  });

  // Costa Rican postal code = province (1) + canton (2) + district (2)
  var zipInput = $('pc-c-zip');
  var zipTouched = false;
  zipInput.addEventListener('input', function () { zipTouched = zipInput.value !== ''; });
  function zip(group) {
    if (group !== 'correos' || zipTouched) return;
    var g = geoValue('correos');
    zipInput.value = g.dist ? String(g.pi + 1) + pad2(g.ci) + pad2(g.di) : '';
  }

  /* ---- Quantity stepper ---- */
  document.querySelectorAll('[data-step]').forEach(function (b) {
    b.addEventListener('click', function () {
      qtyInput.value = Math.max(1, Math.min(MAX_QTY, qty() + Number(b.getAttribute('data-step'))));
      update();
    });
  });
  qtyInput.addEventListener('input', update);
  qtyInput.addEventListener('blur', function () { qtyInput.value = qty(); update(); });

  /* ---- Delivery method ---- */
  form.addEventListener('change', function (e) {
    if (e.target.name === 'entrega') {
      form.querySelectorAll('.pc-detail').forEach(function (el) {
        el.hidden = el.getAttribute('data-for') !== e.target.value;
      });
      $('pc-ship-err').hidden = true;
      update();
    }
    if (e.target.type === 'radio' && e.target.name !== 'entrega') {
      var err = form.querySelector('[data-err="' + e.target.name + '"]');
      if (err) err.hidden = true;
    }
  });

  /* ---- Views: product → checkout (#pedido). Uses the hash so the browser's back button works ---- */
  function showView() {
    var on = location.hash === '#pedido';
    done.hidden = true;
    product.hidden = on;
    checkout.hidden = !on;
    if (!on) fit();        // a hidden scroller loses its position
  }
  function go(hash) {
    history.pushState(null, '', hash || location.pathname + location.search);
    showView();
    window.scrollTo(0, 0);
    if (hash) $('pc-checkout-title').focus({ preventScroll: true });
    else $('pc-buy').focus({ preventScroll: true });
  }
  $('pc-buy').addEventListener('click', function (e) { e.preventDefault(); stopVideo(); qtyInput.value = qty(); update(); go('#pedido'); });
  ['pc-back', 'pc-edit-qty'].forEach(function (id) {
    $(id).addEventListener('click', function (e) { e.preventDefault(); go(''); });
  });
  window.addEventListener('popstate', showView);

  /* ---- Product gallery: a native scroller (swipe on touch screens) kept in sync with arrows, dots and thumbnails ---- */
  var track = $('pc-track');
  var thumbs = [].slice.call(document.querySelectorAll('[data-slide]'));
  var dots = [].slice.call(document.querySelectorAll('.pc-dots i'));
  var arrows = [].slice.call(document.querySelectorAll('[data-go]'));
  var slide = 0;

  function step() { return track.children[1].offsetLeft - track.children[0].offsetLeft; }
  function toSlide(i, instant) {
    i = Math.max(0, Math.min(thumbs.length - 1, i));
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({ left: i * step(), behavior: instant || calm ? 'instant' : 'smooth' });
  }
  function mark(i) {
    slide = i;
    if (video.currentTime && thumbs[i].getAttribute('data-slide') !== 'pc-slide-video') stopVideo();
    thumbs.forEach(function (x, n) { x.setAttribute('aria-pressed', n === i ? 'true' : 'false'); });
    dots.forEach(function (x, n) { x.classList.toggle('is-on', n === i); });
    arrows[0].disabled = i === 0;
    arrows[1].disabled = i === thumbs.length - 1;
  }
  var width = track.clientWidth;
  track.addEventListener('scroll', function () {
    if (!track.clientWidth || track.clientWidth !== width) return;   // hidden or being resized
    var i = Math.round(track.scrollLeft / step());
    if (i !== slide) mark(i);
  }, { passive: true });
  thumbs.forEach(function (b, i) { b.addEventListener('click', function () { toSlide(i); }); });
  dots.forEach(function (d, i) { d.addEventListener('click', function () { toSlide(i); }); });
  arrows.forEach(function (a) { a.addEventListener('click', function () { toSlide(slide + Number(a.getAttribute('data-go'))); }); });
  function fit() { if (track.clientWidth) { width = track.clientWidth; toSlide(slide, true); } }
  window.addEventListener('resize', fit);

  /* ---- Last slide: a play button instead of the browser's controls; goes back to the poster when it ends ---- */
  var video = $('pc-video');
  var play = $('pc-video-play');
  video.controls = false;
  play.hidden = false;
  function stopVideo() {
    video.pause();
    video.load();                          // shows the poster again
    play.hidden = false;
  }
  play.addEventListener('click', function () {
    play.hidden = true;
    var p = video.play();
    if (p) p.catch(function () { play.hidden = false; });
  });
  video.addEventListener('ended', stopVideo);
  showView();

  /* ---- Summary ---- */
  function update() {
    var n = qty(), sub = n * PRICE, m = method(), ship = m ? SHIPPING[m] : null;
    $('pc-price').textContent = money(sub);
    $('pc-sum-qty').textContent = 'Cantidad: ' + n;
    $('pc-sum-sub').textContent = money(sub);
    $('pc-sum-how').textContent = ship ? '· ' + ship.name : '';
    $('pc-sum-ship').textContent = !ship ? 'Elige la entrega' : ship.cost === null ? 'Según tarifa' : ship.cost === 0 ? 'Gratis' : money(ship.cost);
    $('pc-sum-total').textContent = money(sub + (ship && ship.cost ? ship.cost : 0)) + (ship && ship.cost === null ? ' + envío' : '');
    $('pc-sum-note').hidden = !(ship && ship.cost === null);
  }

  /* ---- Contact fields: accept any spacing/dashes, send them in one format ---- */
  var phoneInput = $('pc-phone');
  var idInput = $('pc-c-id');
  var mailInput = $('pc-c-mail');

  function phone() {                        // 8 digits, with or without +506
    var d = phoneInput.value.replace(/\D/g, '').replace(/^(00)?506(?=\d{8}$)/, '');
    return /^[2-9]\d{7}$/.test(d) ? d.slice(0, 4) + '-' + d.slice(4) : '';
  }
  function idNumber() {                     // cédula 9 digits (company 10), DIMEX 11–12
    var d = idInput.value.replace(/[\s-]/g, '');
    if (/^[1-9]\d{8}$/.test(d)) return d[0] + '-' + d.slice(1, 5) + '-' + d.slice(5);
    return /^\d{10,12}$/.test(d) ? d : '';
  }
  function mail() {
    var v = mailInput.value.trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? v : '';
  }

  /* ---- Validation ---- */
  function showErr(key, show) {
    var el = form.querySelector('[data-err="' + key + '"]');
    if (el) el.hidden = !show;
    return !show;
  }

  function validate() {
    var ok = true, first = null;
    function check(cond, errEl, focusEl) {
      if (errEl) errEl.hidden = cond;
      if (!cond) { ok = false; if (!first) first = focusEl; }
    }
    var name = nameInput.value.trim();
    check(name.length > 1, $('pc-name-err'), nameInput);
    nameInput.setAttribute('aria-invalid', name.length > 1 ? 'false' : 'true');

    function field(input, ok) { check(ok, $(input.id + '-err'), input); input.setAttribute('aria-invalid', ok ? 'false' : 'true'); }
    field(phoneInput, !!phone());

    var m = method();
    check(!!m, $('pc-ship-err'), form.querySelector('input[name="entrega"]'));

    if (m === 'correos') {
      field(idInput, !!idNumber());
      field(mailInput, !!mail());
      var g = geoValue('correos');
      var missing = !g.prov ? geoSelect('correos', 'prov') : !g.cant ? geoSelect('correos', 'cant') : !g.dist ? geoSelect('correos', 'dist') : null;
      check(!missing, form.querySelector('[data-err="correos-geo"]'), missing);
      var addr = $('pc-c-addr');
      check(addr.value.trim().length > 4, form.querySelector('[data-err="correos-addr"]'), addr);
    } else if (m === 'uber') {
      var u = geoValue('uber');
      var miss = !u.prov ? geoSelect('uber', 'prov') : !u.cant ? geoSelect('uber', 'cant') : null;
      check(!miss, form.querySelector('[data-err="uber-geo"]'), miss);
    }
    if (first) first.focus();
    return ok;
  }

  /* ---- WhatsApp message ---- */
  function message() {
    var n = qty(), sub = n * PRICE, m = method(), ship = SHIPPING[m];
    var lines = [
      '¡Hola, Kori Labs! Quiero hacer un pedido de PINTO.',
      '',
      '*Nombre:* ' + nameInput.value.trim(),
      '*Teléfono:* ' + phone(),
      '*Cantidad:* ' + n + ' × ' + money(PRICE) + ' = ' + money(sub),
      '*Entrega:* ' + ship.name + (ship.cost === null ? ' (sin costo fijo)' : ship.cost === 0 ? ' (sin costo)' : ' (' + money(ship.cost) + ')')
    ];
    if (m === 'correos') {
      var g = geoValue('correos');
      lines.push('');
      lines.push('*DATOS PARA CORREOS*');
      lines.push('*Cédula:* ' + idNumber());
      lines.push('*Correo:* ' + mail());
      lines.push('*Provincia:* ' + g.prov);
      lines.push('*Cantón:* ' + g.cant);
      lines.push('*Distrito:* ' + g.dist);
      lines.push('*Código postal:* ' + (zipInput.value.trim() || '—'));
      lines.push('*Dirección exacta:* ' + $('pc-c-addr').value.trim().replace(/\s+/g, ' '));
    } else if (m === 'uber') {
      var u = geoValue('uber');
      lines.push('*Ubicación:* ' + u.cant + ', ' + u.prov);
    }
    lines.push('');
    lines.push('*Total:* ' + money(sub + (ship.cost || 0)) + (ship.cost === null ? ' + tarifa de Uber Flash' : ''));
    lines.push('');
    lines.push('Quedo atento(a) a los datos para el pago.');
    return lines.join('\n');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate()) return;
    var url = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(message());
    $('pc-done-wa').href = url;
    window.open(url, '_blank', 'noopener');
    checkout.hidden = true;
    done.hidden = false;
    done.focus();
    done.scrollIntoView({ block: 'start' });
  });

  $('pc-done-edit').addEventListener('click', function () {
    showView();
    nameInput.focus();
  });

  nameInput.addEventListener('input', function () {
    if (nameInput.value.trim().length > 1) { $('pc-name-err').hidden = true; nameInput.removeAttribute('aria-invalid'); }
  });
  [[phoneInput, phone], [idInput, idNumber], [mailInput, mail]].forEach(function (f) {
    f[0].addEventListener('input', function () {
      if (f[1]()) { $(f[0].id + '-err').hidden = true; f[0].removeAttribute('aria-invalid'); }
    });
  });
  $('pc-c-addr').addEventListener('input', function () { showErr('correos-addr', false); });
  form.querySelectorAll('select').forEach(function (s) {
    s.addEventListener('change', function () { showErr(s.getAttribute('data-group') + '-geo', false); });
  });

  update();
})();
