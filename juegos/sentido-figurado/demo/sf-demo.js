/* Sentido Figurado · web demo: you vs 1–5 bots (uses window.SFEngine).
   Flow per game: welcome → 3 rounds (deal, memorize, one question per player, reveal) → result
   (sudden-death tiebreak if needed). Turns go to the right: me → right → tr → top → tl → left. */
(function () {
  'use strict';
  var E = window.SFEngine;
  var board = document.getElementById('board');
  if (!E || !board) return;
  var IMG = board.dataset.img;
  var VER = '?v=1';
  var logEl = document.getElementById('log');
  var center = board.querySelector('.sf-center');
  var meEl = board.querySelector('.sf-me');
  var overlay = board.querySelector('.sf-overlay');
  var seatEls = Array.prototype.slice.call(board.querySelectorAll('.sf-seat'));
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var BOT_NAMES = ['Valeria', 'Andrés', 'Sofía', 'Esteban', 'Mariela'];
  var SIDES = { 1: ['top'], 2: ['right', 'left'], 3: ['right', 'top', 'left'], 4: ['right', 'tr', 'tl', 'left'], 5: ['right', 'tr', 'top', 'tl', 'left'] };
  var LEVEL_COLOR = { facil: '#10b9a0', media: '#f08c00', dificil: '#f43f5e' };
  var KNOW = { facil: 1, media: 0.82, dificil: 0.66 };
  var ANSWER_SECONDS = 30, STEAL_SECONDS = 4.5, MEMO_PER_CARD = 10, ROUNDS = 3;

  var G = null;          // current game
  var token = 0;         // bumps on restart so old async flows stop
  var players = 4;
  try { players = +localStorage.getItem('sf-players') || 4; } catch (e) { /* storage blocked */ }

  // ---------- small utilities ----------
  function el(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function Stop() {}
  function alive(t) { if (t !== token) throw new Stop(); }
  function sleep(ms, t) { return new Promise(function (res) { setTimeout(res, reduced ? Math.min(ms, 400) : ms); }).then(function () { alive(t); }); }
  function log(text, cls) { var li = el('li', cls || '', text); logEl.insertBefore(li, logEl.firstChild); }
  function name(p) { return p.bot ? p.name : 'Tú'; }
  function byId(id) { return G.players.find(function (p) { return p.id === id; }); }
  function figSrc(c) { return IMG + 'cartas/figura-' + String(c.id).padStart(2, '0') + '.webp' + VER; }
  function backSrc(kind) { return IMG + 'cartas/reverso-' + kind + '.webp' + VER; }
  function pts(n) { return n + ' punto' + (Math.abs(n) === 1 ? '' : 's'); }

  function fmt(q, r) {
    if (r == null) return 'No respondió';
    if (q.type === 'number') return String(r);
    if (q.type === 'compare') return r === 'Empate' ? 'Hay empate' : 'Más ' + r.toLowerCase();
    if (!r.length) return 'Nadie';
    var names = (q.type === 'who' || q.type === 'whoAny') ? r.map(function (id) { return name(byId(id)); }) : r;
    return names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1];
  }

  // ---------- rendering ----------
  function table() { return { players: G.active.map(function (p) { return { id: p.id, cards: p.cards }; }) }; }
  function cardsOnTable() { return G.active.reduce(function (s, p) { return s + p.cards.length; }, 0); }

  function renderSeats() {
    board.classList.toggle('sf-board--duo', G.players.length === 2);
    var sides = SIDES[G.players.length - 1];
    seatEls.forEach(function (s, i) {
      var p = G.players[i + 1];
      s.hidden = !p;
      s.className = 'sf-seat' + (p ? ' sf-seat--' + sides[i] : '');
      if (p) { s.dataset.pid = p.id; drawPlayer(p, s); }
    });
    meEl.dataset.pid = G.players[0].id;
    drawMe();
  }
  function cardImgs(p, faceUp, isMe) {
    var wrap = el('div', 'sf-cards');
    p.cards.forEach(function (c) {
      var w = el('div', 'sf-cardwrap');
      var img = el('img', 'sf-card');
      img.alt = faceUp ? c.big + ' ' + c.color.toLowerCase() + ' con ' + c.n + ' ' + c.kind.toLowerCase() + (c.n > 1 ? 's' : '') + ' blancos' : 'Carta boca abajo';
      img.src = faceUp ? figSrc(c) : backSrc('figuras');
      img.width = 240; img.height = 336;
      w.appendChild(img);
      if (isMe && G.view === 'hidden') w.appendChild(el('span', 'sf-private', 'Solo tú la ves'));
      wrap.appendChild(w);
    });
    return wrap;
  }
  function drawPlayer(p, s) {
    var bubble = s.querySelector('.sf-bubble');
    s.innerHTML = '';
    s.appendChild(el('p', 'sf-label', '<strong>' + esc(p.name) + '</strong><span>' + pts(p.score) + '</span>'));
    s.appendChild(cardImgs(p, G.view !== 'hidden', false));
    s.classList.toggle('is-out', G.active.indexOf(p) < 0);
    if (bubble) s.appendChild(bubble);
  }
  function drawMe() {
    var me = G.players[0];
    var left = meEl.querySelector('.sf-me__left') || el('div', 'sf-me__left');
    left.innerHTML = '';
    left.appendChild(el('p', 'sf-label', '<strong>Tú</strong><span>' + pts(me.score) + '</span>'));
    left.appendChild(cardImgs(me, true, true));
    if (!left.parentNode) { meEl.innerHTML = ''; meEl.appendChild(left); }
  }
  function redraw() {
    G.players.forEach(function (p, i) { if (i === 0) drawMe(); else drawPlayer(p, seatEls[i - 1]); });
  }
  // Answer buttons live in the middle of the table, under the question card
  function controls() { return center.querySelector('.sf-controls') || center.appendChild(el('div', 'sf-controls')); }
  function seatOf(p) { return p.bot ? seatEls[G.players.indexOf(p) - 1] : meEl; }
  function setTurn(p) {
    seatEls.concat([meEl]).forEach(function (s) { s.classList.remove('is-turn'); });
    if (p) seatOf(p).classList.add('is-turn');
  }
  function bubble(p, text, cls) {
    var s = seatOf(p); var old = s.querySelector('.sf-bubble'); if (old) old.remove();
    if (!text) return;
    var b = el('div', 'sf-bubble' + (cls ? ' ' + cls : ''), esc(text));
    s.appendChild(b);
  }
  function clearBubbles() { G.players.forEach(function (p) { bubble(p, ''); }); }

  function renderCenter(opts) {
    opts = opts || {};
    center.innerHTML = '';
    var piles = el('div', 'sf-piles');
    ['facil', 'media', 'dificil'].forEach(function (lvl) {
      var b = el('button', 'sf-pile');
      b.type = 'button'; b.dataset.level = lvl;
      b.innerHTML = '<img class="sf-card" src="' + backSrc(lvl) + '" width="240" height="336" alt=""><span>' + E.LEVEL_NAME[lvl] + ' · ' + E.POINTS[lvl] + '</span><small>' + G.piles[lvl].length + ' cartas</small>';
      b.setAttribute('aria-label', 'Pila ' + E.LEVEL_NAME[lvl] + ', ' + pts(E.POINTS[lvl]) + ', quedan ' + G.piles[lvl].length);
      if (opts.pick) { b.classList.add('is-pickable'); b.disabled = !G.piles[lvl].length; } else b.tabIndex = -1;
      if (opts.picked === lvl) b.classList.add('is-picked');
      piles.appendChild(b);
    });
    if (!opts.question) center.appendChild(piles);
    if (opts.question) center.appendChild(questionCard(opts.question));
    var st = el('p', 'sf-status', esc(opts.status || '')); st.setAttribute('aria-live', 'polite');
    center.appendChild(st);
    if (opts.timer) { var t = el('div', 'sf-timer', '<i></i>'); center.appendChild(t); }
    center.appendChild(el('div', 'sf-controls'));
    return piles;
  }
  function status(text) { var s = center.querySelector('.sf-status'); if (s) s.textContent = text; }
  function questionCard(q) {
    var c = LEVEL_COLOR[q.level], n = E.POINTS[q.level];
    var marks = ''; for (var i = 0; i < n; i++) marks += '<i></i>';
    var d = el('div', 'sf-q');
    d.style.setProperty('--c', c);
    d.innerHTML = '<div class="sf-q__head" style="background-image:url(' + IMG + 'cabecera-' + q.level + '.webp' + VER + ')"><span class="sf-q__level">' + E.LEVEL_NAME[q.level].toUpperCase() + '</span><span class="sf-q__marks">' + marks + '</span></div>' +
      '<p class="sf-q__text">' + esc(q.text) + '</p><p class="sf-q__pts">' + pts(n) + '</p>';
    return d;
  }
  function runTimer(seconds) {
    var bar = center.querySelector('.sf-timer i'); if (!bar) return;
    bar.style.transition = 'none'; bar.style.transform = 'scaleX(1)';
    void bar.offsetWidth;
    bar.style.transition = 'transform ' + seconds + 's linear'; bar.style.transform = 'scaleX(0)';
  }

  function showOverlay(html, buttons) {
    overlay.innerHTML = '';
    var panel = el('div', 'sf-panel', html);
    overlay.appendChild(panel);
    overlay.hidden = false;
    return new Promise(function (res) {
      (buttons || []).forEach(function (b) {
        var btn = el('button', 'sf-btn' + (b.cls ? ' ' + b.cls : ''), esc(b.label));
        btn.type = 'button';
        btn.addEventListener('click', function () { overlay.hidden = true; res(b.value); });
        panel.appendChild(btn);
      });
      var first = panel.querySelector('button'); if (first) first.focus({ preventScroll: true });
    });
  }

  // ---------- human input ----------
  function choosePile(t) {
    return new Promise(function (res, rej) {
      var piles = renderCenter({ pick: true, status: 'Tu turno: elige una pila de preguntas.' });
      piles.addEventListener('click', function (e) {
        var b = e.target.closest('.sf-pile'); if (!b || b.disabled) return;
        if (t !== token) return rej(new Stop());
        res(b.dataset.level);
      });
    });
  }
  // Returns the response, or null when time runs out
  function askHuman(q, asker, seconds, t) {
    var box = controls(); box.innerHTML = '';
    var opts = E.options(q, table());
    var value = q.type === 'number' ? 0 : [];
    var done;
    var p = new Promise(function (res) { done = res; });
    var submit = el('button', 'sf-btn sf-btn--small', 'Responder'); submit.type = 'button';
    function refresh() { submit.disabled = q.type !== 'number' && !value.length && !box.querySelector('[data-none][aria-pressed="true"]'); }
    if (q.type === 'number') {
      var num = el('div', 'sf-num');
      var minus = el('button', '', '−'), plus = el('button', '', '+'), out = el('output', '', '0');
      minus.type = plus.type = 'button'; minus.setAttribute('aria-label', 'Menos'); plus.setAttribute('aria-label', 'Más');
      minus.addEventListener('click', function () { value = Math.max(0, value - 1); out.textContent = value; });
      plus.addEventListener('click', function () { value = Math.min(opts.max, value + 1); out.textContent = value; });
      num.appendChild(minus); num.appendChild(out); num.appendChild(plus);
      box.appendChild(num);
    } else if (q.type === 'compare') {
      var row = el('div', 'sf-chips');
      opts.forEach(function (o) {
        var b = el('button', 'sf-chip', o === 'Empate' ? 'Hay empate' : 'Más ' + o.toLowerCase()); b.type = 'button';
        b.addEventListener('click', function () { done(o); });
        row.appendChild(b);
      });
      box.appendChild(row);
    } else {
      var chips = el('div', 'sf-chips');
      var isWho = q.type === 'who' || q.type === 'whoAny';
      opts.forEach(function (o) {
        var label = isWho ? name(byId(o)) : o;
        var b = el('button', 'sf-chip' + (isWho ? '' : ' sf-chip--' + o.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()), esc(label));
        b.type = 'button'; b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', function () {
          var on = b.getAttribute('aria-pressed') !== 'true';
          b.setAttribute('aria-pressed', String(on));
          value = on ? value.concat([o]) : value.filter(function (v) { return v !== o; });
          var none = box.querySelector('[data-none]'); if (none && on) none.setAttribute('aria-pressed', 'false');
          refresh();
        });
        chips.appendChild(b);
      });
      if (q.type === 'who') {
        var nb = el('button', 'sf-chip', 'Nadie'); nb.type = 'button'; nb.dataset.none = '1'; nb.setAttribute('aria-pressed', 'false');
        nb.addEventListener('click', function () {
          var on = nb.getAttribute('aria-pressed') !== 'true';
          nb.setAttribute('aria-pressed', String(on));
          if (on) { value = []; chips.querySelectorAll('.sf-chip').forEach(function (c) { if (c !== nb) c.setAttribute('aria-pressed', 'false'); }); }
          refresh();
        });
        chips.appendChild(nb);
      }
      box.appendChild(chips);
      var hint = { who: 'Marca a todos los que la tengan (o "Nadie").', whoAny: 'Si hay empate, basta con nombrar a uno.', colors: 'Si tiene varias cartas, marca todos sus colores.', shapes: 'Si tiene varias cartas, marca todas sus formas.', colorAny: 'Si hay empate, basta con uno.' }[q.type];
      if (hint) box.appendChild(el('p', 'sf-hint', hint));
    }
    if (q.type !== 'compare') {
      submit.addEventListener('click', function () { done(value); });
      box.appendChild(submit); refresh();
    }
    runTimer(seconds);
    var timer = setTimeout(function () { done(null); }, seconds * 1000);
    return p.then(function (r) { clearTimeout(timer); box.innerHTML = ''; alive(t); return r; });
  }

  // ---------- bots ----------
  function knows(b, q) {
    var load = 1 - 0.035 * Math.max(0, cardsOnTable() - 2);
    return Math.random() < Math.max(0.1, Math.min(0.95, b.skill * KNOW[q.level] * load));
  }
  function botAnswer(b, q, asker) {
    return knows(b, q) ? E.rightAnswer(q, table(), asker) : E.wrongAnswer(q, table(), asker);
  }
  function botPile(b) {
    var lead = Math.max.apply(null, G.players.map(function (p) { return p.score; })) - b.score;
    var w = lead >= 3 ? [0.15, 0.3, 0.55] : b.skill > 0.8 ? [0.2, 0.4, 0.4] : [0.35, 0.45, 0.2];
    var levels = ['facil', 'media', 'dificil'].filter(function (l) { return G.piles[l].length; });
    var r = Math.random(), acc = 0, all = ['facil', 'media', 'dificil'];
    for (var i = 0; i < 3; i++) { acc += w[i]; if (r < acc && levels.indexOf(all[i]) >= 0) return all[i]; }
    return levels[levels.length - 1];
  }

  // ---------- one turn ----------
  async function turn(p, t, opts) {
    opts = opts || {};
    setTurn(p); clearBubbles();
    var level;
    if (opts.level) level = opts.level;
    else if (p.bot) {
      renderCenter({ status: p.name + ' está eligiendo una pila…' });
      await sleep(rnd(900, 1600), t);
      level = botPile(p);
    } else level = await choosePile(t);
    var q = E.draw(G.piles, level);
    if (!q) return;
    renderCenter({ question: q, timer: !p.bot, status: p.bot ? p.name + ' sacó una pregunta ' + E.LEVEL_NAME[q.level].toLowerCase() + '.' : 'Tienes ' + ANSWER_SECONDS + ' segundos.' });
    var resp;
    if (p.bot) { await sleep(rnd(2200, 4200), t); resp = botAnswer(p, q, p.id); }
    else resp = await askHuman(q, p.id, ANSWER_SECONDS, t);
    var ok = resp != null && E.check(q, table(), p.id, resp);
    bubble(p, fmt(q, resp), ok ? 'is-ok' : 'is-bad');
    var gain = E.POINTS[q.level];
    if (ok) {
      p.score += gain; redraw();
      status('¡Correcto! ' + name(p) + ' gana ' + pts(gain) + '.');
      log('<strong>' + esc(name(p)) + '</strong> acertó una ' + E.LEVEL_NAME[q.level].toLowerCase() + ' (+' + gain + ').', 'is-ok');
      await sleep(1800, t);
      return { ok: true };
    }
    status(resp == null ? 'Se acabó el tiempo.' : 'Incorrecto.');
    log('<strong>' + esc(name(p)) + '</strong> falló: «' + esc(q.text) + '».', 'is-bad');
    if (opts.noSteal) { await sleep(1500, t); return { ok: false }; }
    await sleep(1200, t);
    await steal(q, p, t);
    return { ok: false };
  }

  // After a wrong answer, the first one to raise a hand may answer
  async function steal(q, asker, t) {
    var gain = E.POINTS[q.level];
    var others = G.active.filter(function (p) { return p !== asker; });
    var me = G.players[0];
    var plans = others.filter(function (p) { return p.bot; }).map(function (b) {
      var k = knows(b, q);
      var wants = k ? Math.random() < 0.8 : Math.random() < 0.12;
      return wants ? { bot: b, knows: k, at: rnd(1100, 3600) } : null;
    }).filter(Boolean).sort(function (a, b) { return a.at - b.at; });
    status('¿Alguien quiere robar? (' + STEAL_SECONDS + ' s)');
    var box = controls(); box.innerHTML = '';
    var winner = await new Promise(function (res) {
      var timers = [];
      function finish(v) { timers.forEach(clearTimeout); box.innerHTML = ''; res(v); }
      if (others.indexOf(me) >= 0) {
        var b = el('button', 'sf-btn sf-btn--steal', '✋ ¡Robar!'); b.type = 'button';
        b.addEventListener('click', function () { finish({ human: true }); });
        box.appendChild(b); b.focus({ preventScroll: true });
      }
      plans.forEach(function (pl) { if (pl.at < STEAL_SECONDS * 1000) timers.push(setTimeout(function () { finish(pl); }, pl.at)); });
      timers.push(setTimeout(function () { finish(null); }, STEAL_SECONDS * 1000));
    });
    alive(t);
    if (!winner) {
      status('Nadie robó. La carta se descarta.');
      log('Nadie robó la pregunta.');
      await sleep(1500, t); return;
    }
    var thief = winner.human ? me : winner.bot;
    setTurn(thief);
    bubble(thief, '✋ ¡Robo!');
    var resp;
    if (winner.human) { renderCenter({ question: q, timer: true, status: 'Robaste: tienes 20 segundos.' }); resp = await askHuman(q, asker.id, 20, t); }
    else { status(thief.name + ' levantó la mano.'); await sleep(rnd(1500, 2600), t); resp = winner.knows ? E.rightAnswer(q, table(), asker.id) : E.wrongAnswer(q, table(), asker.id); }
    var ok = resp != null && E.check(q, table(), asker.id, resp);
    bubble(thief, fmt(q, resp), ok ? 'is-ok' : 'is-bad');
    thief.score += ok ? gain : -gain; redraw();
    status(ok ? '¡Robo exitoso! ' + name(thief) + ' gana ' + pts(gain) + '.' : 'Robo fallido: ' + name(thief) + ' pierde ' + pts(gain) + '.');
    log('<strong>' + esc(name(thief)) + '</strong> robó y ' + (ok ? 'acertó (+' + gain + ')' : 'falló (−' + gain + ')') + '.', ok ? 'is-ok' : 'is-bad');
    await sleep(2000, t);
  }

  // ---------- rounds ----------
  async function memorize(t, label) {
    G.view = 'up'; redraw();
    var secs = MEMO_PER_CARD * cardsOnTable();
    renderCenter({ timer: true, status: label + ': memoriza las cartas. ' + secs + ' segundos.' });
    setTurn(null);
    var box = controls(); box.innerHTML = '';
    var skip = el('button', 'sf-btn sf-btn--small sf-btn--white', 'Ya memoricé'); skip.type = 'button';
    box.appendChild(skip);
    runTimer(secs);
    await new Promise(function (res) {
      var tm = setTimeout(res, secs * 1000);
      skip.addEventListener('click', function () { clearTimeout(tm); res(); });
    });
    alive(t);
    box.innerHTML = '';
    G.view = 'hidden'; redraw();
    board.querySelectorAll('.sf-seat .sf-card').forEach(function (c) { c.classList.add('is-flip'); });
    log('Se voltearon las cartas.');
  }

  function dealTo(list) {
    var dealt = E.deal(list.map(function (p) { return { id: p.id }; }));
    G.players.forEach(function (p) { p.cards = []; });
    dealt.forEach(function (d) { byId(d.id).cards = d.cards; });
  }

  async function play(t) {
    var n = G.players.length;
    var ptr = Math.floor(Math.random() * n);
    log('Se sorteó quién empieza: <strong>' + esc(name(G.players[ptr])) + '</strong>.');
    for (var r = 1; r <= ROUNDS; r++) {
      G.round = r;
      dealTo(G.players);
      log('Ronda ' + r + ': se repartieron ' + E.cardsPerPlayer(n) + (E.cardsPerPlayer(n) > 1 ? ' cartas' : ' carta') + ' por jugador.');
      await memorize(t, 'Ronda ' + r + ' de ' + ROUNDS);
      for (var k = 0; k < n; k++) { await turn(G.players[ptr], t); ptr = (ptr + 1) % n; }
      setTurn(null); clearBubbles();
      G.view = 'up'; redraw();
      renderCenter({ status: 'Fin de la ronda ' + r + '. Se revelan las cartas.' });
      await showOverlay('<h2>Fin de la ronda ' + r + '</h2><p>Las cartas quedan boca arriba por si quieres verificar.</p>', [{ label: r < ROUNDS ? 'Siguiente ronda' : 'Ver resultado', value: 1, cls: 'sf-btn--white' }]);
      alive(t);
    }
    await finish(t);
  }

  async function finish(t) {
    var best = Math.max.apply(null, G.players.map(function (p) { return p.score; }));
    var tied = G.players.filter(function (p) { return p.score === best; });
    var winner = tied.length === 1 ? tied[0] : await tiebreak(tied, t);
    var rank = G.players.slice().sort(function (a, b) { return b.score - a.score; });
    var list = '<ol class="sf-rank">' + rank.map(function (p) { return '<li><span>' + esc(name(p)) + '</span><span>' + pts(p.score) + '</span></li>'; }).join('') + '</ol>';
    var title = !winner ? 'Empate' : winner.bot ? 'Ganó ' + esc(winner.name) : '¡Ganaste!';
    log('<strong>' + title + '</strong>');
    setTurn(null);
    var again = await showOverlay('<h2>' + title + '</h2>' + list, [{ label: 'Jugar otra vez', value: 1 }]);
    if (again) newGame();
  }

  // Sudden death between the tied players: new cards, a hard question each, no steals
  async function tiebreak(tied, t) {
    await showOverlay('<h2>¡Empate!</h2><p>Desempate a muerte súbita entre ' + esc(tied.map(name).join(', ')) + ': cada uno responde una pregunta difícil, sin robo. Si solo uno acierta, gana.</p>', [{ label: 'Empezar desempate', value: 1 }]);
    alive(t);
    G.active = tied.slice();
    dealTo(tied); redraw();
    await memorize(t, 'Desempate');
    for (var v = 1; v <= 6; v++) {
      var right = [];
      for (var i = 0; i < tied.length; i++) {
        var res = await turn(tied[i], t, { level: G.piles.dificil.length ? 'dificil' : 'media', noSteal: true });
        if (res && res.ok) right.push(tied[i]);
      }
      if (right.length === 1) { G.active = G.players.slice(); return right[0]; }
      log('El desempate sigue: vuelta ' + (v + 1) + '.');
    }
    G.active = G.players.slice();
    return null;
  }

  // ---------- game setup ----------
  function newGame() {
    token++;
    var t = token;
    var n = players;
    var skills = E.shuffle([0.62, 0.7, 0.76, 0.82, 0.88]);
    G = {
      players: [{ id: 'p0', bot: false, name: 'Tú', score: 0, cards: [] }].concat(BOT_NAMES.slice(0, n - 1).map(function (nm, i) {
        return { id: 'p' + (i + 1), bot: true, name: nm, score: 0, cards: [], skill: skills[i] };
      })),
      piles: E.newPiles(), view: 'hidden', round: 0
    };
    G.active = G.players.slice();
    logEl.innerHTML = '';
    overlay.hidden = true;
    renderSeats(); renderCenter({ status: '' });
    showOverlay('<h2>¡Bienvenido a la mesa!</h2><p>Las reglas del juego son sencillas: <strong>memoriza las cartas que hay en la mesa y trata de responder bien las preguntas.</strong></p>', [{ label: '¡A jugar!', value: 1 }])
      .then(function () { alive(t); return play(t); })
      .catch(function (e) { if (!(e instanceof Stop)) throw e; });
  }

  // ---------- controls ----------
  var opts = Array.prototype.slice.call(document.querySelectorAll('.sf-players__opt'));
  function markPlayers() { opts.forEach(function (o) { o.setAttribute('aria-checked', String(+o.dataset.players === players)); }); }
  opts.forEach(function (o) {
    o.addEventListener('click', function () {
      players = +o.dataset.players; markPlayers();
      try { localStorage.setItem('sf-players', players); } catch (e) { /* storage blocked */ }
      newGame();
    });
  });
  document.querySelector('[data-act="restart"]').addEventListener('click', newGame);
  markPlayers();
  newGame();
})();
