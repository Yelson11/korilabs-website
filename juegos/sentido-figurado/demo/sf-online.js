/* Sentido Figurado online (2 to 6 people, no bots). One person creates a room and shares the
   link (?sala=CODE); the others join with their name. The creator's browser is the referee: it
   runs the game with sf-engine.js and sends each player only what they may see (their own cards
   while the others' are face down). Connection: PeerJS (WebRTC, public broker, no backend).
   Add ?transporte=local to test with several tabs of the same browser (BroadcastChannel). */
(function () {
  'use strict';
  var E = window.SFEngine;
  var board = document.getElementById('board');
  if (!E || !board) return;

  var IMG = board.dataset.img, VER = '?v=2';
  var ID_PREFIX = 'korilabs-sf-';
  var CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var MAX_PLAYERS = 6, TURNS_EACH = 3, MEMO_PER_CARD = 5, ANSWER_S = 10, VOTE_S = 20, PICK_S = 30;
  var SIDES = { 1: ['top'], 2: ['right', 'left'], 3: ['right', 'top', 'left'], 4: ['right', 'tr', 'tl', 'left'], 5: ['right', 'tr', 'top', 'tl', 'left'] };
  var LEVEL_COLOR = { facil: '#10b9a0', media: '#f08c00', dificil: '#f43f5e' };
  var params = new URLSearchParams(location.search);
  var LOCAL = params.get('transporte') === 'local';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var $ = function (id) { return document.getElementById(id); };
  var lobby = $('sf-lobby'), gameEl = $('sf-game'), nameInput = $('sf-name'), codeInput = $('sf-code'), statusEl = $('sf-status');
  var roomBox = $('sf-room'), rosterEl = $('sf-roster'), startBtn = $('sf-start'), hintEl = $('sf-hint');
  var center = board.querySelector('.sf-center'), meEl = board.querySelector('.sf-me'), overlay = board.querySelector('.sf-overlay');
  var seatEls = Array.prototype.slice.call(board.querySelectorAll('.sf-seat'));
  var logEl = $('log');

  try { nameInput.value = localStorage.getItem('sf-name') || ''; } catch (e) { /* storage blocked */ }
  if (params.get('sala')) codeInput.value = params.get('sala').toUpperCase();

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function el(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function pts(n) { return n + ' punto' + (Math.abs(n) === 1 ? '' : 's'); }
  function setStatus(t, err) { statusEl.textContent = t; statusEl.classList.toggle('is-error', !!err); }

  /* ================= transport (same pattern as the PINTO multiplayer demo) ================= */
  function connectionError(type) {
    if (type === 'peer-unavailable') return 'No encontramos esa sala. Revisa el código o pídele a quien la creó que la abra de nuevo.';
    if (type === 'unavailable-id') return 'Ese código ya está en uso. Crea otra sala.';
    if (type === 'library-missing') return 'No se pudo cargar el sistema de salas. Revisa tu conexión y recarga la página.';
    if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') return 'No pudimos conectar con el servidor de salas. Revisa tu conexión a internet e intenta de nuevo.';
    return 'Algo falló con la conexión (' + type + '). Intenta de nuevo.';
  }
  function localHost(code, h) {
    var ch = new BroadcastChannel('sf-' + code);
    ch.onmessage = function (e) {
      var m = e.data; if (!m || m.to !== 'host') return;
      if (m.sys === 'knock') { ch.postMessage({ to: m.from, sys: 'welcome' }); h.join(m.from, function (d) { ch.postMessage({ to: m.from, data: d }); }); return; }
      if (m.sys === 'bye') { h.leave(m.from); return; }
      if (m.data) h.data(m.from, m.data);
    };
    window.addEventListener('pagehide', function () { ch.postMessage({ to: 'all', sys: 'bye' }); });
    h.ready();
  }
  function localGuest(code, h) {
    var ch = new BroadcastChannel('sf-' + code), me = 'g' + Math.random().toString(36).slice(2, 8);
    ch.onmessage = function (e) {
      var m = e.data; if (!m || (m.to !== me && m.to !== 'all')) return;
      if (m.sys === 'welcome') { h.open(); return; }
      if (m.sys === 'bye') { h.close(); return; }
      if (m.data) h.data(m.data);
    };
    ch.postMessage({ to: 'host', from: me, sys: 'knock' });
    window.addEventListener('pagehide', function () { ch.postMessage({ to: 'host', from: me, sys: 'bye' }); });
    return { send: function (d) { ch.postMessage({ to: 'host', from: me, data: d }); } };
  }
  function peerHost(code, h) {
    if (!window.Peer) { h.error('library-missing'); return; }
    var peer = new window.Peer(ID_PREFIX + code.toLowerCase()), n = 0;
    peer.on('error', function (err) { var t = err && err.type; if (t === 'peer-unavailable' || t === 'webrtc') return; h.error(t || 'unknown'); });
    peer.on('open', h.ready);
    peer.on('connection', function (c) {
      var key = 'c' + (++n);
      c.on('open', function () { h.join(key, function (d) { if (c.open) c.send(d); }); });
      c.on('data', function (d) { h.data(key, d); });
      c.on('close', function () { h.leave(key); });
      c.on('error', function () { h.leave(key); });
    });
  }
  function peerGuest(code, h) {
    if (!window.Peer) { h.error('library-missing'); return null; }
    var t = { conn: null, send: function (d) { if (t.conn && t.conn.open) t.conn.send(d); } };
    var peer = new window.Peer();
    peer.on('error', function (err) { h.error(err && err.type ? err.type : 'unknown'); });
    peer.on('open', function () {
      var c = peer.connect(ID_PREFIX + code.toLowerCase(), { reliable: true });
      t.conn = c;
      c.on('open', h.open); c.on('data', h.data); c.on('close', h.close); c.on('error', h.close);
    });
    return t;
  }

  /* ================= lobby ================= */
  var role = null, myName = '', link = null, me = 0, view = null;
  function needName() {
    myName = nameInput.value.trim().replace(/\s+/g, ' ').slice(0, 16);
    if (!myName) { setStatus('Escribe tu nombre para entrar.', true); nameInput.focus(); return false; }
    try { localStorage.setItem('sf-name', myName); } catch (e) { /* storage blocked */ }
    return true;
  }
  function lockLobby(on) {
    if (!on) { joinCard.hidden = false; roomBox.hidden = true; }
    lobby.querySelectorAll('#sf-create, #sf-join, #sf-name, #sf-code').forEach(function (b) { b.disabled = on; }); }

  $('sf-create').addEventListener('click', function () {
    if (!needName()) return;
    role = 'host'; lockLobby(true);
    var code = ''; for (var i = 0; i < 5; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    setStatus('Creando la sala…');
    roster = [{ name: myName, key: null, send: null, connected: true }];
    (LOCAL ? localHost : peerHost)(code, {
      ready: function () { roomReady(code); },
      join: function (key, send) { pending[key] = send; },
      data: function (key, m) { guestData(key, m); },
      leave: function (key) { guestLeft(key); },
      error: function (type) { setStatus(connectionError(type), true); lockLobby(false); role = null; }
    });
  });
  $('sf-join').addEventListener('click', function () {
    if (!needName()) return;
    var code = codeInput.value.trim().toUpperCase();
    if (code.length < 4) { setStatus('Escribe el código de la sala (o abre el enlace que te pasaron).', true); return; }
    role = 'guest'; lockLobby(true);
    setStatus('Conectando con la sala ' + code + '…');
    link = (LOCAL ? localGuest : peerGuest)(code, {
      open: function () { link.send({ t: 'hello', name: myName }); },
      data: function (m) { hostData(m); },
      close: function () { if (role === 'guest') lost(); },
      error: function (type) { setStatus(connectionError(type), true); lockLobby(false); role = null; }
    });
  });
  startBtn.addEventListener('click', function () { if (role === 'host') startGame(); });
  $('sf-copy').addEventListener('click', function () {
    var url = $('sf-link').textContent, b = $('sf-copy');
    var done = function () { b.textContent = 'Enlace copiado'; };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () {}); else done();
  });

  function roomReady(code) {
    setStatus('');
    var url = location.origin + location.pathname + '?sala=' + code + (LOCAL ? '&transporte=local' : '');
    $('sf-link').textContent = url; $('sf-share').hidden = false;
    roomBox.hidden = false;
    renderRoster(roster.map(function (r) { return r.name; }));
  }
  var joinCard = lobby.querySelector('.sf-lobby__card');
  function renderRoster(names) {
    roomBox.hidden = false; joinCard.hidden = true;
    rosterEl.innerHTML = names.map(function (n, i) { return '<li>' + esc(n) + (i === 0 ? ' <span>crea la sala</span>' : '') + '</li>'; }).join('');
    if (role === 'host') {
      startBtn.hidden = false;
      var ok = names.length >= 2;
      startBtn.disabled = !ok;
      hintEl.textContent = ok ? 'Cuando estén todos, toca «Empezar partida».' : 'Esperando a que se una al menos otra persona…';
    } else {
      startBtn.hidden = true;
      hintEl.textContent = 'Esperando a que ' + (names[0] || 'quien creó la sala') + ' empiece la partida…';
    }
  }
  function lost() {
    role = null;
    gameEl.hidden = true; lobby.hidden = false; roomBox.hidden = true; lockLobby(false);
    setStatus('Se perdió la conexión con quien creó la sala.', true);
  }

  /* ================= host: room + referee ================= */
  var roster = [];            // { name, key, send, connected } — index = seat / turn order
  var pending = {};           // guests connected but not introduced yet
  var G = null;               // game state (host only)
  var waiters = [];
  var token = 0;
  function Stop() {}

  function connected() { return roster.filter(function (r) { return r.connected; }); }
  function guestData(key, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') {
      var send = pending[key]; if (!send) return;
      delete pending[key];
      var name = String(m.name || 'Jugador').trim().slice(0, 16) || 'Jugador';
      if (G) {
        // a game is running: only someone who dropped out can come back to their seat
        var idx = roster.findIndex(function (r) { return !r.connected && r.name.toLowerCase() === name.toLowerCase(); });
        if (idx < 0) { send({ t: 'deny', msg: 'La partida ya empezó. Espera a que termine para entrar.' }); return; }
        roster[idx].key = key; roster[idx].send = send; roster[idx].connected = true;
        log(esc(roster[idx].name) + ' volvió a la mesa.');
        push(); return;
      }
      if (roster.length >= MAX_PLAYERS) { send({ t: 'deny', msg: 'La sala está llena (máximo ' + MAX_PLAYERS + ' jugadores).' }); return; }
      var base = name, k = 2;
      while (roster.some(function (r) { return r.name.toLowerCase() === name.toLowerCase(); })) name = base + ' ' + (k++);
      roster.push({ name: name, key: key, send: send, connected: true });
      lobbyBroadcast();
      return;
    }
    var i = roster.findIndex(function (r) { return r.key === key; });
    if (i >= 0) action(i, m);
  }
  function guestLeft(key) {
    delete pending[key];
    var i = roster.findIndex(function (r) { return r.key === key; });
    if (i < 0) return;
    if (!G) { roster.splice(i, 1); lobbyBroadcast(); return; }
    roster[i].connected = false; roster[i].send = null;
    log(esc(roster[i].name) + ' se desconectó.');
    action(i, { t: '_left' });
    push();
  }
  function lobbyBroadcast() {
    var names = roster.map(function (r) { return r.name; });
    renderRoster(names);
    roster.forEach(function (r) { if (r.send) r.send({ t: 'lobby', names: names }); });
  }

  // Waiting for players' actions
  function waitFor(match, ms, t) {
    return new Promise(function (res, rej) {
      var w = { match: match, res: res, timer: null };
      if (ms) w.timer = setTimeout(function () { finish(null); }, reduced ? ms : ms);
      function finish(v) { clearTimeout(w.timer); waiters = waiters.filter(function (x) { return x !== w; }); if (t !== token) rej(new Stop()); else res(v); }
      w.done = finish;
      waiters.push(w);
    });
  }
  function action(i, m) {
    waiters.slice().forEach(function (w) { var v = w.match(i, m); if (v !== undefined) w.done(v); });
  }
  function sleep(ms, t) { return new Promise(function (r) { setTimeout(r, ms); }).then(function () { if (t !== token) throw new Stop(); }); }

  function log(text, cls) { if (!G) return; G.log.unshift({ text: text, cls: cls || '' }); G.log = G.log.slice(0, 60); }
  function nameOf(i) { return roster[i].name; }
  function table() { return { players: G.active.map(function (i) { return { id: 'p' + i, cards: G.cards[i] }; }) }; }
  function cardsOnTable() { return G.active.reduce(function (s, i) { return s + G.cards[i].length; }, 0); }
  function fmt(q, r) {
    if (r == null) return 'No respondió';
    if (q.type === 'number') return String(r);
    if (q.type === 'compare') return r === 'Empate' ? 'Hay empate' : 'Más ' + r.toLowerCase();
    if (!r.length) return 'Nadie';
    var names = (q.type === 'who' || q.type === 'whoAny') ? r.map(function (id) { return nameOf(+id.slice(1)); }) : r;
    return names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1];
  }
  function setUI(patch) {
    Object.keys(patch).forEach(function (k) { G.ui[k] = patch[k]; });
    if (patch.timer) G.ui.timerEnd = Date.now() + patch.timer * 1000;
    if (patch.timer === 0) G.ui.timerEnd = 0;
    push();
  }
  function bubble(i, text, cls, short) { if (text) G.ui.bubbles[i] = { text: text, cls: cls || '', short: short || '' }; else delete G.ui.bubbles[i]; }

  // What player i is allowed to see
  function viewFor(i) {
    var ui = G.ui, now = Date.now();
    var q = ui.question;
    var v = {
      t: 'state', me: i, host: roster[0].name,
      players: roster.map(function (r, j) {
        var show = G.face === 'up' || j === i;
        return { name: r.name, score: G.score[j], connected: r.connected, out: G.active.indexOf(j) < 0, cards: G.cards[j].map(function (c) { return show ? c.id : 0; }) };
      }),
      face: G.face, piles: { facil: G.piles.facil.length, media: G.piles.media.length, dificil: G.piles.dificil.length },
      ui: {
        mode: ui.mode, actor: ui.actor, asker: ui.asker, status: ui.status, bubbles: ui.bubbles, ready: ui.ready,
        question: q ? { id: q.id, level: q.level, text: q.text, type: q.type } : null,
        timerLeft: ui.timerEnd ? Math.max(0, ui.timerEnd - now) : 0, timerTotal: ui.timerTotal || 0,
        voter: ui.mode === 'vote' && i !== ui.actor && G.active.indexOf(i) >= 0 && roster[i].connected,
        myVote: ui.votes && ui.votes[i] !== undefined ? ui.votes[i] : null,
        voted: ui.votes ? Object.keys(ui.votes).map(Number) : [],
        votes: ui.mode === 'reveal' || ui.mode === 'end' ? ui.votes : null,
        answer: ui.answerText || null,
        allowed: ui.mode === 'pick' && ui.actor === i ? ui.allowed : null,
        options: q && ui.mode === 'answer' && ui.actor === i ? E.options(q, table()) : null,
        overlay: ui.overlay
      },
      log: G.log
    };
    return v;
  }
  function push() {
    if (!G) return;
    roster.forEach(function (r, i) { if (i > 0 && r.connected && r.send) r.send(viewFor(i)); });
    render(viewFor(0));
  }

  function startGame() {
    var n = connected().length;
    if (n < 2) return;
    roster = roster.filter(function (r) { return r.connected; });
    token++;
    var t = token;
    G = { cards: roster.map(function () { return []; }), score: roster.map(function () { return 0; }), active: roster.map(function (r, i) { return i; }),
          piles: E.newPiles(), used: roster.map(function () { return []; }), face: 'down', log: [], ui: { mode: 'idle', bubbles: {}, ready: [] } };
    roster.forEach(function (r, i) { if (i > 0 && r.send) r.send({ t: 'start' }); });
    showGame();
    play(t).catch(function (e) { if (!(e instanceof Stop)) throw e; });
  }

  function dealTo(list) {
    var dealt = E.deal(list.map(function (i) { return { id: i }; }));
    G.cards = roster.map(function () { return []; });
    dealt.forEach(function (d) { G.cards[d.id] = d.cards; });
  }

  async function memorize(t, label) {
    G.face = 'up';
    var secs = MEMO_PER_CARD * cardsOnTable();
    G.ui.ready = []; G.ui.votes = null; G.ui.answerText = null;
    setUI({ mode: 'memorize', actor: -1, question: null, bubbles: {}, status: label + ': memoricen las cartas.', timer: secs, timerTotal: secs });
    await waitFor(function (i, m) {
      if (m.t === 'ready' && G.ui.ready.indexOf(i) < 0) { G.ui.ready.push(i); push(); }
      var everyone = G.active.filter(function (j) { return roster[j].connected; }).every(function (j) { return G.ui.ready.indexOf(j) >= 0; });
      return everyone ? true : undefined;
    }, secs * 1000, t);
    G.face = 'down';
    setUI({ mode: 'idle', status: '', timer: 0 });
  }

  // Piles this player may still choose (one question of each difficulty per player)
  function allowedPiles(p, forced) {
    if (forced) return [forced];
    var left = ['facil', 'media', 'dificil'].filter(function (l) { return G.used[p].indexOf(l) < 0 && G.piles[l].length; });
    return left.length ? left : ['facil', 'media', 'dificil'].filter(function (l) { return G.piles[l].length; });
  }

  // One turn: deal, memorize, the owner picks and answers aloud, the others vote in secret, everything is revealed
  async function turn(p, t, opts) {
    opts = opts || {};
    dealTo(G.active);
    await memorize(t, 'Turno de ' + nameOf(p));
    G.ui.bubbles = {};
    var allowed = allowedPiles(p, opts.level);
    var level = allowed.length === 1 ? allowed[0] : null;
    if (!level) {
      G.ui.allowed = allowed;
      setUI({ mode: 'pick', actor: p, question: null, status: nameOf(p) + ' está eligiendo una pila…', timer: PICK_S, timerTotal: PICK_S });
      level = await waitFor(function (i, m) {
        if (i === p && m.t === 'pile' && allowed.indexOf(m.level) >= 0) return m.level;
        if (i === p && m.t === '_left') return null;
      }, PICK_S * 1000, t);
      if (!level) level = allowed[0];
    }
    if (!opts.level) G.used[p].push(level);
    var q = E.draw(G.piles, level);
    if (!q) return { ok: false };
    G.ui.question = q;
    var resp = null;
    if (roster[p].connected) {
      setUI({ mode: 'answer', actor: p, status: nameOf(p) + ' responde una pregunta ' + E.LEVEL_NAME[q.level].toLowerCase() + '.', timer: ANSWER_S, timerTotal: ANSWER_S });
      resp = await waitFor(function (i, m) {
        if (i === p && m.t === 'answer') return m.resp === undefined ? null : m.resp;
        if (i === p && m.t === '_left') return null;
      }, ANSWER_S * 1000, t);
    }
    G.ui.answerText = fmt(q, resp);
    bubble(p, 'Respondió: ' + G.ui.answerText, '', G.ui.answerText);
    var ok = resp != null && safeCheck(q, 'p' + p, resp);
    var gain = E.POINTS[q.level];

    // Secret vote (everyone but the owner must vote)
    var voters = opts.noVote ? [] : G.active.filter(function (i) { return i !== p && roster[i].connected; });
    G.ui.votes = {};
    if (voters.length) {
      setUI({ mode: 'vote', actor: p, status: nameOf(p) + ' respondió «' + G.ui.answerText + '». ¿Es correcto?', timer: VOTE_S, timerTotal: VOTE_S });
      await waitFor(function (i, m) {
        if (m.t === 'vote' && voters.indexOf(i) >= 0 && G.ui.votes[i] === undefined && (m.v === 'ok' || m.v === 'no')) { G.ui.votes[i] = m.v; push(); }
        if (m.t === '_left') voters = voters.filter(function (j) { return roster[j].connected; });
        return voters.every(function (j) { return G.ui.votes[j] !== undefined; }) ? true : undefined;
      }, VOTE_S * 1000, t);
    }

    // Reveal votes and figures at the same time, then score
    G.face = 'up';
    if (ok) G.score[p] += gain;
    var lines = [];
    voters.forEach(function (i) {
      var v = G.ui.votes[i];
      var d = v === 'ok' ? (ok ? 1 : 0) : v === 'no' ? (ok ? -1 : 1) : 0;
      d = Math.max(0, G.score[i] + d) - G.score[i];   // scores never go below 0
      G.score[i] += d;
      var sd = d ? ' ' + (d > 0 ? '+' : '−') + Math.abs(d) : '';
      bubble(i, (v === 'ok' ? '✓ Correcto' : v === 'no' ? '✗ Incorrecto' : 'Sin voto') + (d ? ' (' + (d > 0 ? '+' : '−') + Math.abs(d) + ')' : ''), d > 0 ? 'is-ok' : d < 0 ? 'is-bad' : '',
        (v === 'ok' ? '✓' : v === 'no' ? '✗' : '–') + sd);
      lines.push(esc(nameOf(i)) + ' ' + (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d));
    });
    bubble(p, 'Respondió: ' + G.ui.answerText + (ok ? ' (+' + gain + ')' : ''), ok ? 'is-ok' : 'is-bad', G.ui.answerText + (ok ? ' +' + gain : ''));
    log('<strong>' + esc(nameOf(p)) + '</strong> ' + (ok ? 'acertó' : 'falló') + ' una ' + E.LEVEL_NAME[q.level].toLowerCase() + (ok ? ' (+' + gain + ')' : '') + ': «' + esc(q.text) + '»' + (lines.length ? ' · Votos: ' + lines.join(', ') : ''), ok ? 'is-ok' : 'is-bad');
    setUI({ mode: 'reveal', status: ok ? '¡Correcto! ' + nameOf(p) + ' gana ' + pts(gain) + '.' : 'Incorrecto. ' + nameOf(p) + ' no suma.', timer: 0 });
    await sleep(5000, t);
    G.face = 'down'; G.ui.votes = null; G.ui.answerText = null;
    return { ok: ok };
  }
  function safeCheck(q, asker, resp) { try { return E.check(q, table(), asker, resp); } catch (e) { return false; } }

  async function hostChoice(t, ui) {
    setUI({ mode: 'overlay', overlay: ui, timer: 0, question: null });
    var v = await waitFor(function (i, m) { if (i === 0 && m.t === 'next') return typeof m.pick === 'number' ? m.pick : -1; }, 0, t);
    setUI({ overlay: null, mode: 'idle' });
    return v;
  }

  async function hostButton(t, ui) {
    setUI({ mode: 'overlay', overlay: ui, timer: 0, question: null });
    await waitFor(function (i, m) { if (i === 0 && m.t === 'next') return true; }, 0, t);
    setUI({ overlay: null, mode: 'idle' });
  }

  async function play(t) {
    var n = roster.length;
    var pick = await hostChoice(t, { title: '¿Quién comienza?', text: 'Comienza el jugador de mayor edad o el que el grupo considere que tiene la peor memoria. Después el turno sigue hacia la derecha.',
      choices: roster.map(function (r) { return r.name; }), random: 'Sortear' });
    var ptr = pick == null || pick < 0 || pick >= n ? Math.floor(Math.random() * n) : pick;
    log((pick == null || pick < 0 ? 'Se sorteó quién comienza: ' : 'Comienza ') + '<strong>' + esc(nameOf(ptr)) + '</strong>.');
    for (var k = 0; k < n * TURNS_EACH; k++) {
      if (roster[ptr].connected) await turn(ptr, t);
      else log(esc(nameOf(ptr)) + ' está desconectado: pierde su turno.');
      ptr = (ptr + 1) % n;
    }
    var best = Math.max.apply(null, G.score);
    var tied = G.active.filter(function (i) { return G.score[i] === best; });
    var winner = tied.length === 1 ? tied[0] : await tiebreak(tied, t);
    var rank = roster.map(function (r, i) { return { name: r.name, score: G.score[i] }; }).sort(function (a, b) { return b.score - a.score; });
    var title = winner == null ? 'Empate: comparten el primer lugar' : 'Ganó ' + nameOf(winner);
    log('<strong>' + esc(title) + '</strong>');
    G.active = roster.map(function (r, i) { return i; });
    G.face = 'up';
    setUI({ mode: 'end', overlay: { title: title, rank: rank, button: 'Jugar otra vez' }, timer: 0, question: null });
    await waitFor(function (i, m) { if (i === 0 && m.t === 'next') return true; }, 0, t);
    startGame();
  }

  async function tiebreak(tied, t) {
    var all = G.active.slice();
    for (var round = 1; round <= 5; round++) {
      await hostButton(t, { title: round === 1 ? '¡Empate!' : 'Siguen empatados', text: tied.map(nameOf).join(' y ') + (round === 1 ? ' empatan en el primer lugar.' : ' siguen empatados.') +
        ' Juegan una ronda entre ellos con las mismas reglas, pero solo con preguntas difíciles. Cada uno es dueño del turno una vez y votan los otros empatados.', button: 'Jugar el desempate' });
      G.active = tied.slice();
      log('<strong>Desempate' + (round > 1 ? ' (ronda ' + round + ')' : '') + '</strong> entre ' + tied.map(function (i) { return esc(nameOf(i)); }).join(' y ') + '.');
      for (var k = 0; k < tied.length; k++) {
        if (!roster[tied[k]].connected) continue;
        var lvl = G.piles.dificil.length ? 'dificil' : G.piles.media.length ? 'media' : 'facil';
        await turn(tied[k], t, { level: lvl });
      }
      var best = Math.max.apply(null, tied.map(function (i) { return G.score[i]; }));
      var still = tied.filter(function (i) { return G.score[i] === best; });
      G.active = all;
      if (still.length === 1) return still[0];
      tied = still;
    }
    return null;
  }

  /* ================= guest side ================= */
  function hostData(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'lobby') { setStatus(''); renderRoster(m.names || []); return; }
    if (m.t === 'deny') { setStatus(m.msg || 'No se pudo entrar.', true); lockLobby(false); role = null; return; }
    if (m.t === 'start') { showGame(); return; }
    if (m.t === 'state') { showGame(); render(m); }
  }
  function send(m) { if (role === 'host') action(0, m); else if (link) link.send(m); }
  function showGame() { lobby.hidden = true; gameEl.hidden = false; }

  /* ================= rendering (host and guests) ================= */
  var sel = { key: '', value: null };
  function figSrc(id) { return IMG + 'cartas/' + (id ? 'figura-' + String(id).padStart(2, '0') : 'reverso-figuras') + '.webp' + VER; }

  function render(v) {
    view = v; me = v.me;
    var n = v.players.length;
    board.classList.toggle('sf-board--duo', n === 2);
    var sides = SIDES[n - 1];
    seatEls.forEach(function (s, k) {
      var j = (me + k + 1) % n;
      if (k >= n - 1) { s.hidden = true; return; }
      s.hidden = false;
      s.className = 'sf-seat sf-seat--' + sides[k];
      drawSeat(s, v, j, false);
    });
    drawSeat(meEl, v, me, true);
    drawCenter(v);
    drawOverlay(v);
    logEl.innerHTML = v.log.map(function (l) { return '<li class="' + l.cls + '">' + l.text + '</li>'; }).join('');
  }
  function drawSeat(s, v, j, isMe) {
    var p = v.players[j];
    var turnOn = v.ui.actor === j && (v.ui.mode === 'pick' || v.ui.mode === 'answer' || v.ui.mode === 'vote' || v.ui.mode === 'reveal');
    s.classList.toggle('is-turn', turnOn);
    s.classList.toggle('is-out', p.out);
    var html = '<p class="sf-label"><strong>' + esc(isMe ? p.name + ' (tú)' : p.name) + '</strong><span>' + pts(p.score) + (p.connected ? '' : ' · desconectado') + '</span></p><div class="sf-cards">';
    p.cards.forEach(function (id) {
      html += '<div class="sf-cardwrap"><img class="sf-card" src="' + figSrc(id) + '" width="240" height="336" alt="' + (id ? 'Carta de figuras' : 'Carta boca abajo') + '"></div>';
    });
    html += '</div>';
    if (isMe && v.face === 'down' && p.cards.length) html += '<p class="sf-private">Solo tú ves tus cartas</p>';
    var b = v.ui.bubbles && v.ui.bubbles[j];
    if (!b && v.ui.mode === 'vote' && v.ui.voted && v.ui.voted.indexOf(j) >= 0) b = { text: 'Ya votó', cls: '', short: 'Votó' };
    // the bubble always keeps its slot (hidden when empty) so the table never jumps
    html += b ? '<div class="sf-bubble ' + b.cls + '">' + (b.short ? '<span class="sf-bubble__long">' + esc(b.text) + '</span><span class="sf-bubble__short" aria-hidden="true">' + esc(b.short) + '</span>' : esc(b.text)) + '</div>' : '<div class="sf-bubble is-empty" aria-hidden="true">·</div>';
    s.innerHTML = html;
  }
  function questionCard(q) {
    var c = LEVEL_COLOR[q.level], n = E.POINTS[q.level], marks = '';
    for (var i = 0; i < n; i++) marks += '<i></i>';
    return '<div class="sf-q" style="--c:' + c + '"><div class="sf-q__head" style="background-image:url(' + IMG + 'cabecera-' + q.level + '.webp' + VER + ')"><span class="sf-q__level">' + E.LEVEL_NAME[q.level].toUpperCase() + '</span><span class="sf-q__marks">' + marks + '</span></div>' +
      '<p class="sf-q__text">' + esc(q.text) + '</p><p class="sf-q__pts">' + pts(n) + '</p></div>';
  }
  function drawCenter(v) {
    var ui = v.ui;
    center.innerHTML = '';
    if (ui.question) center.insertAdjacentHTML('beforeend', questionCard(ui.question));
    else {
      var piles = el('div', 'sf-piles');
      ['facil', 'media', 'dificil'].forEach(function (lvl) {
        var mine = ui.mode === 'pick' && ui.actor === me && (!ui.allowed || ui.allowed.indexOf(lvl) >= 0);
        var b = el('button', 'sf-pile' + (mine ? ' is-pickable' : ''));
        b.type = 'button';
        b.innerHTML = '<img class="sf-card" src="' + IMG + 'cartas/reverso-' + lvl + '.webp' + VER + '" width="240" height="336" alt=""><span>' + E.LEVEL_NAME[lvl] + ' · ' + E.POINTS[lvl] + '</span><small>' + v.piles[lvl] + ' cartas</small>';
        b.setAttribute('aria-label', 'Pila ' + E.LEVEL_NAME[lvl] + ', ' + pts(E.POINTS[lvl]) + ', quedan ' + v.piles[lvl]);
        if (mine) { b.disabled = !v.piles[lvl]; b.addEventListener('click', function () { send({ t: 'pile', level: lvl }); }); } else b.tabIndex = -1;
        piles.appendChild(b);
      });
      center.appendChild(piles);
    }
    var status = ui.status || '';
    if (ui.mode === 'pick' && ui.actor === me) status = 'Tu turno: elige una pila (te falta: ' + ui.allowed.map(function (l) { return E.LEVEL_NAME[l].toLowerCase(); }).join(', ') + ').';
    if (ui.mode === 'answer' && ui.actor === me) status = 'Responde: tienes ' + Math.ceil(ui.timerLeft / 1000) + ' segundos.';
    var st = el('p', 'sf-status', esc(status)); st.setAttribute('aria-live', 'polite');
    center.appendChild(st);
    if (ui.timerLeft > 0 && ui.timerTotal) {
      var t = el('div', 'sf-timer', '<i></i>'); center.appendChild(t);
      var bar = t.firstChild, frac = ui.timerLeft / (ui.timerTotal * 1000);
      bar.style.transform = 'scaleX(' + frac + ')';
      requestAnimationFrame(function () { bar.style.transition = 'transform ' + (ui.timerLeft / 1000) + 's linear'; bar.style.transform = 'scaleX(0)'; });
    }
    var box = el('div', 'sf-controls');
    center.appendChild(box);
    if (ui.mode === 'memorize') {
      var done = ui.ready && ui.ready.indexOf(me) >= 0;
      var b = el('button', 'sf-btn sf-btn--small sf-btn--white', done ? 'Esperando a los demás…' : 'Ya memoricé');
      b.type = 'button'; b.disabled = done;
      b.addEventListener('click', function () { send({ t: 'ready' }); });
      box.appendChild(b);
    }
    if (ui.mode === 'vote' && ui.voter) {
      if (ui.myVote) box.appendChild(el('p', 'sf-hint', 'Votaste «' + (ui.myVote === 'ok' ? 'Correcto' : 'Incorrecto') + '». Esperando a los demás…'));
      else {
        var row = el('div', 'sf-votes');
        [['ok', '✓ Correcto'], ['no', '✗ Incorrecto']].forEach(function (o) {
          var vb = el('button', 'sf-vote sf-vote--' + o[0], o[1]); vb.type = 'button';
          vb.addEventListener('click', function () { send({ t: 'vote', v: o[0] }); });
          row.appendChild(vb);
        });
        box.appendChild(row);
        box.appendChild(el('p', 'sf-hint', 'Tu voto es secreto hasta que todos voten.'));
      }
    }
    if (ui.mode === 'vote' && ui.actor === me) box.appendChild(el('p', 'sf-hint', 'Los demás están votando (' + ui.voted.length + ' listos)…'));
    if (ui.mode === 'answer' && ui.actor === me && ui.question) answerControls(box, ui.question, ui.options, v);
  }

  function answerControls(box, q, opts, v) {
    var key = q.id + ':' + v.ui.mode + ':' + v.ui.actor;
    if (sel.key !== key) sel = { key: key, value: q.type === 'number' ? 0 : [], none: false };
    var submit = el('button', 'sf-btn sf-btn--small', 'Responder'); submit.type = 'button';
    function refresh() { submit.disabled = q.type !== 'number' && !sel.value.length && !sel.none; }
    if (q.type === 'number') {
      var pad = el('div', 'sf-numpad');
      var nCards = v.players.reduce(function (s, p) { return s + (p.out ? 0 : p.cards.length); }, 0);
      var max = Math.min(opts.max, /^¿Cuántas cartas/.test(q.text) ? nCards : nCards * 4);
      for (var k = 0; k <= max; k++) (function (k) {
        var b = el('button', 'sf-chip sf-chip--num', String(k)); b.type = 'button';
        b.addEventListener('click', function () { pad.querySelectorAll('button').forEach(function (x) { x.disabled = true; }); send({ t: 'answer', resp: k }); });
        pad.appendChild(b);
      })(k);
      box.appendChild(pad);
      box.appendChild(el('p', 'sf-hint', 'Toca tu respuesta.'));
      return;
    } else if (q.type === 'compare') {
      var row = el('div', 'sf-chips');
      opts.forEach(function (o) {
        var b = el('button', 'sf-chip', o === 'Empate' ? 'Hay empate' : 'Más ' + o.toLowerCase()); b.type = 'button';
        b.addEventListener('click', function () { send({ t: 'answer', resp: o }); });
        row.appendChild(b);
      });
      box.appendChild(row); return;
    } else {
      var chips = el('div', 'sf-chips'), isWho = q.type === 'who' || q.type === 'whoAny';
      opts.forEach(function (o) {
        var label = isWho ? v.players[+o.slice(1)].name + (+o.slice(1) === me ? ' (tú)' : '') : o;
        var cls = isWho ? '' : ' sf-chip--' + o.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        var b = el('button', 'sf-chip' + cls, esc(label)); b.type = 'button';
        b.setAttribute('aria-pressed', String(sel.value.indexOf(o) >= 0));
        b.addEventListener('click', function () {
          var on = sel.value.indexOf(o) < 0;
          sel.value = on ? sel.value.concat([o]) : sel.value.filter(function (x) { return x !== o; });
          if (on) sel.none = false;
          b.setAttribute('aria-pressed', String(on));
          var nb = chips.querySelector('[data-none]'); if (nb) nb.setAttribute('aria-pressed', String(sel.none));
          refresh();
        });
        chips.appendChild(b);
      });
      if (q.type === 'who') {
        var nb = el('button', 'sf-chip', 'Nadie'); nb.type = 'button'; nb.dataset.none = '1';
        nb.setAttribute('aria-pressed', String(sel.none));
        nb.addEventListener('click', function () {
          sel.none = !sel.none; if (sel.none) sel.value = [];
          chips.querySelectorAll('.sf-chip').forEach(function (c) { c.setAttribute('aria-pressed', c === nb ? String(sel.none) : 'false'); });
          refresh();
        });
        chips.appendChild(nb);
      }
      box.appendChild(chips);
      var hint = { who: 'Marca a todos los que la tengan (o «Nadie»).', whoAny: 'Si hay empate, basta con nombrar a uno.', colors: 'Si tiene varias cartas, marca todos sus colores.', shapes: 'Si tiene varias cartas, marca todas sus formas.', colorAny: 'Si hay empate, basta con uno.' }[q.type];
      if (hint) box.appendChild(el('p', 'sf-hint', hint));
    }
    submit.addEventListener('click', function () { submit.disabled = true; send({ t: 'answer', resp: sel.value }); });
    box.appendChild(submit); refresh();
  }

  function drawOverlay(v) {
    var o = v.ui.overlay;
    if (!o) { overlay.hidden = true; overlay.innerHTML = ''; return; }
    var html = '<div class="sf-panel"><h2>' + esc(o.title) + '</h2>';
    if (o.text) html += '<p>' + esc(o.text) + '</p>';
    if (o.rank) html += '<ol class="sf-rank">' + o.rank.map(function (r) { return '<li' + (r.score === o.rank[0].score ? ' class="is-top"' : '') + '><span>' + esc(r.name) + '</span><span>' + pts(r.score) + '</span></li>'; }).join('') + '</ol>';
    if (o.choices) {
      html += me === 0 ? '<div class="sf-choices">' + o.choices.map(function (c, k) { return '<button type="button" class="sf-btn sf-btn--small sf-btn--white" data-pick="' + k + '">' + esc(c) + '</button>'; }).join('') + '</div>' +
        '<button type="button" class="sf-btn sf-btn--small" data-pick="-1">' + esc(o.random) + '</button>' : '<p class="sf-hint sf-hint--dark">' + esc(v.host) + ' está eligiendo quién comienza…</p>';
    } else html += me === 0 ? '<button type="button" class="sf-btn" data-next>' + esc(o.button) + '</button>' : '<p class="sf-hint sf-hint--dark">Esperando a que ' + esc(v.host) + ' continúe…</p>';
    html += '</div>';
    overlay.innerHTML = html; overlay.hidden = false;
    overlay.querySelectorAll('[data-pick]').forEach(function (b) {
      b.addEventListener('click', function () { overlay.querySelectorAll('[data-pick]').forEach(function (x) { x.disabled = true; }); send({ t: 'next', pick: +b.dataset.pick }); });
    });
    var btn = overlay.querySelector('[data-next]');
    if (btn) btn.addEventListener('click', function () { btn.disabled = true; send({ t: 'next' }); });
  }

  window.addEventListener('beforeunload', function (e) { if (role === 'host' && G) { e.preventDefault(); e.returnValue = ''; } });
})();
