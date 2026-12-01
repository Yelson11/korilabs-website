/* Sentido Figurado · score counter (renders into #sfc-app, no dependencies).
   Rules (Nov 2026 leaflet): each player owns 3 turns (one easy, one medium, one hard, any order,
   no repeats); the others vote Correcto / Incorrecto. Owner right = +1/+2/+3; vote Correcto +1 if
   right, 0 if wrong; vote Incorrecto -1 if right, +1 if wrong. Scores never go below 0.
   Tie for first: a round between the tied players with hard questions only (they vote among
   themselves), repeated until there is a single leader. Saved in localStorage. */
(function () {
  'use strict';

  var KEY = 'sf-contador';
  var MIN = 2, MAX = 6;
  var LEVELS = [
    { id: 'facil', name: 'Fácil', pts: 1 },
    { id: 'media', name: 'Media', pts: 2 },
    { id: 'dificil', name: 'Difícil', pts: 3 }
  ];
  var COLORS = ['#0e67af', '#f03e3e', '#e0a400', '#10b9a0', '#7b4fd6', '#f2762e'];
  var app = document.getElementById('sfc-app');

  // ---------- state ----------
  var S = load() || fresh();
  var draft = { level: null, votes: {} };   // the turn being filled in (not saved)
  var setupNames = null;                     // names typed on the setup screen

  function fresh() { return { phase: 'setup', players: [], scores: [], used: [], turns: [], tie: null }; }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.players) && Array.isArray(s.turns)) return s;
    } catch (e) {}
    return null;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  // ---------- helpers ----------
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(t) { return t.trim().replace(/\s+/g, ' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function pts(n) { return n + (n === 1 ? ' punto' : ' puntos'); }
  function sign(n) { return n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0'; }
  function levelOf(id) { for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i]; return null; }
  function n() { return S.players.length; }
  function normalTurns() { return S.turns.filter(function (t) { return !t.tie; }).length; }
  function dot(i) { return '<span class="sfc-dot" style="--c:' + COLORS[i % COLORS.length] + '" aria-hidden="true"></span>'; }

  // Who owns the next turn (null when the game is over)
  function currentOwner() {
    if (S.phase === 'play') return normalTurns() % n();
    if (S.phase === 'tie') return S.tie.players[S.tie.next];
    return null;
  }
  // Who votes this turn
  function voters(owner) {
    var pool = S.phase === 'tie' ? S.tie.players : S.players.map(function (_, i) { return i; });
    return pool.filter(function (i) { return i !== owner; });
  }
  function leaders(pool) {
    var best = Math.max.apply(null, pool.map(function (i) { return S.scores[i]; }));
    return pool.filter(function (i) { return S.scores[i] === best; });
  }

  // ---------- actions ----------
  function start(names) {
    S = fresh();
    S.players = names;
    S.scores = names.map(function () { return 0; });
    S.used = names.map(function () { return []; });
    S.phase = 'play';
    draft = { level: null, votes: {} };
    save(); render(true);
  }

  function commitTurn(ok) {
    var owner = currentOwner(), lv = levelOf(draft.level);
    var deltas = S.players.map(function () { return 0; });
    if (ok) deltas[owner] = lv.pts;
    voters(owner).forEach(function (i) {
      var v = draft.votes[i];
      deltas[i] = v === 'ok' ? (ok ? 1 : 0) : (ok ? -1 : 1);
    });
    // apply, never going below 0; keep the real change for the history and for undo
    var applied = deltas.map(function (d, i) {
      var before = S.scores[i], after = Math.max(0, before + d);
      S.scores[i] = after;
      return after - before;
    });
    S.turns.push({ owner: owner, level: lv.id, ok: ok, votes: draft.votes, d: applied, tie: S.phase === 'tie' });
    if (S.phase === 'play') S.used[owner].push(lv.id);
    draft = { level: null, votes: {} };
    advance();
    save(); render(true, S.turns[S.turns.length - 1]);
  }

  function advance() {
    if (S.phase === 'play' && normalTurns() >= 3 * n()) {
      endOrTie(S.players.map(function (_, i) { return i; }));
    } else if (S.phase === 'tie') {
      S.tie.next++;
      if (S.tie.next >= S.tie.players.length) endOrTie(S.tie.players);
    }
  }

  function endOrTie(pool) {
    var top = leaders(pool);
    if (top.length > 1) {
      var round = S.tie ? S.tie.round + 1 : 1;
      S.phase = 'tiewait'; S.tie = { players: top, next: 0, round: round };
    } else {
      S.phase = 'end'; S.winner = top[0];
    }
  }

  // Undo the last turn by replaying everything else from scratch (simple and exact)
  function undo() {
    if (!S.turns.length) return;
    var turns = S.turns.slice(0, -1);
    var keep = { players: S.players };
    S = fresh(); S.players = keep.players;
    S.scores = S.players.map(function () { return 0; });
    S.used = S.players.map(function () { return []; });
    S.phase = 'play';
    turns.forEach(function (t) {
      if (S.phase === 'tiewait') S.phase = 'tie';
      t.d.forEach(function (d, i) { S.scores[i] += d; });
      S.turns.push(t);
      if (!t.tie) S.used[t.owner].push(t.level);
      advance();
    });
    // a pending tie-break with no turns played yet goes back to "waiting to start"
    draft = { level: null, votes: {} };
    save(); render(true);
  }

  // ---------- rendering ----------
  function render(focus, last) {
    var html = '';
    if (S.phase === 'setup') html = viewSetup();
    else if (S.phase === 'play' || S.phase === 'tie') html = viewTurn(last);
    else if (S.phase === 'tiewait') html = viewTieWait(last);
    else html = viewEnd(last);
    app.innerHTML = html;
    bind();
    if (focus) {
      var h = app.querySelector('h1, h2');
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  function header(sub) {
    return '<section class="sfc-top"><h1 class="sfp-h1">Contador de puntos</h1>' + (sub ? '<p class="sfp-lead">' + sub + '</p>' : '') + '</section>';
  }

  function viewSetup() {
    var names = setupNames || (S.players.length ? S.players.slice() : ['', '', '']);
    var rows = names.map(function (v, i) {
      return '<li class="sfc-name">' + dot(i) +
        '<label class="visually-hidden" for="sfc-n' + i + '">Jugador ' + (i + 1) + '</label>' +
        '<input id="sfc-n' + i + '" type="text" maxlength="16" autocomplete="off" placeholder="Jugador ' + (i + 1) + '" value="' + esc(v) + '">' +
        (names.length > MIN ? '<button type="button" class="sfc-x" data-del="' + i + '" aria-label="Quitar jugador ' + (i + 1) + '">×</button>' : '') + '</li>';
    }).join('');
    return header('Escriban los nombres en el orden de la mesa: primero quien comienza y luego hacia la derecha.') +
      '<form class="sfc-card" id="sfc-setup" novalidate>' +
      '<h2 class="sfc-h2">Jugadores <span class="sfc-count">' + names.length + ' de ' + MAX + '</span></h2>' +
      '<ol class="sfc-names">' + rows + '</ol>' +
      (names.length < MAX ? '<button type="button" class="sfc-add" id="sfc-add">+ Agregar jugador</button>' : '') +
      '<p class="sfc-error" id="sfc-err" role="alert"></p>' +
      '<p class="sfc-hint">Cada jugador será dueño del turno 3 veces: una pregunta fácil, una media y una difícil.</p>' +
      '<button type="submit" class="sfp-button sfp-button--blue sfc-go">Comenzar partida <span aria-hidden="true">→</span></button>' +
      '</form>';
  }

  function board(owner) {
    var order = S.players.map(function (_, i) { return i; });
    var rows = order.map(function (i) {
      var used = LEVELS.map(function (l) {
        var on = S.used[i].indexOf(l.id) >= 0;
        return '<span class="sfc-lv sfc-lv--' + l.id + (on ? ' is-on' : '') + '" title="' + l.name + (on ? ' (jugada)' : '') + '">' + l.name.charAt(0) + '</span>';
      }).join('');
      return '<li class="' + (i === owner ? 'is-owner' : '') + '">' + dot(i) + '<span class="sfc-b__name">' + esc(S.players[i]) + (i === owner ? ' <em>en turno</em>' : '') + '</span>' +
        '<span class="sfc-lvs" aria-label="Preguntas jugadas">' + used + '</span><strong class="sfc-b__pts">' + S.scores[i] + '</strong></li>';
    }).join('');
    return '<section class="sfc-card sfc-board" aria-labelledby="sfc-bt"><h2 class="sfc-h2" id="sfc-bt">Puntos</h2><ol>' + rows + '</ol></section>';
  }

  function lastSummary(t) {
    if (!t) return '';
    var lv = levelOf(t.level);
    var parts = t.d.map(function (d, i) { return d ? esc(S.players[i]) + ' ' + sign(d) : ''; }).filter(Boolean);
    return '<p class="sfc-last"><strong>' + esc(S.players[t.owner]) + (t.ok ? ' acertó' : ' falló') + '</strong> la pregunta ' + lv.name.toLowerCase() + '. ' +
      (parts.length ? parts.join(' · ') : 'Nadie sumó puntos.') + '</p>';
  }

  function viewTurn(last) {
    var o = currentOwner(), isTie = S.phase === 'tie';
    if (isTie) draft.level = 'dificil';
    var vs = voters(o);
    var total = 3 * n(), k = normalTurns() + 1;
    var progress = isTie ? 'Desempate · ronda ' + S.tie.round + ' · turno ' + (S.tie.next + 1) + ' de ' + S.tie.players.length
                         : 'Turno ' + k + ' de ' + total + ' · vuelta ' + Math.ceil(k / n()) + ' de 3';
    var lvBtns = LEVELS.map(function (l) {
      var used = !isTie && S.used[o].indexOf(l.id) >= 0;
      var dis = used || (isTie && l.id !== 'dificil');
      return '<button type="button" class="sfc-pick sfc-pick--' + l.id + (draft.level === l.id ? ' is-on' : '') + '" data-level="' + l.id + '"' + (dis ? ' disabled' : '') +
        ' aria-pressed="' + (draft.level === l.id) + '"><strong>' + l.name + '</strong><span>' + (used ? 'ya la jugó' : pts(l.pts)) + '</span></button>';
    }).join('');
    var voteRows = vs.map(function (i) {
      var v = draft.votes[i];
      return '<li>' + dot(i) + '<span class="sfc-v__name">' + esc(S.players[i]) + '</span><span class="sfc-v__btns" role="group" aria-label="Voto de ' + esc(S.players[i]) + '">' +
        '<button type="button" class="sfc-vote sfc-vote--ok' + (v === 'ok' ? ' is-on' : '') + '" data-voter="' + i + '" data-vote="ok" aria-pressed="' + (v === 'ok') + '">✓ Correcto</button>' +
        '<button type="button" class="sfc-vote sfc-vote--no' + (v === 'no' ? ' is-on' : '') + '" data-voter="' + i + '" data-vote="no" aria-pressed="' + (v === 'no') + '">✗ Incorrecto</button></span></li>';
    }).join('');
    var ready = draft.level && vs.every(function (i) { return draft.votes[i]; });
    var missing = !draft.level ? 'Elijan la dificultad de la pregunta.' : (ready ? '' : 'Faltan votos: ' + vs.filter(function (i) { return !draft.votes[i]; }).map(function (i) { return esc(S.players[i]); }).join(', ') + '.');
    return header(null) +
      lastSummary(last) +
      '<section class="sfc-card sfc-turn" aria-labelledby="sfc-owner">' +
      '<p class="sfc-progress">' + progress + '</p>' +
      '<h2 class="sfc-owner" id="sfc-owner"><span class="sfc-owner__label">Dueño del turno</span>' + dot(o) + esc(S.players[o]) + '</h2>' +
      (isTie ? '<p class="sfc-hint">En el desempate solo se juegan preguntas difíciles y votan los otros empatados.</p>' : '') +
      '<h3 class="sfc-step"><b>1</b> Dificultad de la pregunta</h3><div class="sfc-picks">' + lvBtns + '</div>' +
      '<h3 class="sfc-step"><b>2</b> Veredicto de cada jugador</h3><ul class="sfc-votes">' + voteRows + '</ul>' +
      '<h3 class="sfc-step"><b>3</b> Con las figuras a la vista: ¿acertó ' + esc(S.players[o]) + '?</h3>' +
      '<div class="sfc-result"><button type="button" class="sfc-res sfc-res--ok" data-ok="1"' + (ready ? '' : ' disabled') + '>Acertó</button>' +
      '<button type="button" class="sfc-res sfc-res--no" data-ok="0"' + (ready ? '' : ' disabled') + '>Falló</button></div>' +
      '<p class="sfc-hint" id="sfc-missing">' + missing + '</p>' +
      '</section>' + board(o) + tools();
  }

  function tools() {
    return '<div class="sfc-tools">' +
      (S.turns.length ? '<button type="button" class="sfc-link" id="sfc-undo">↶ Deshacer el último turno</button>' : '') +
      '<button type="button" class="sfc-link" id="sfc-new">Nueva partida</button></div>' +
      '<div class="sfc-confirm" id="sfc-confirm" hidden><p>¿Borrar esta partida y empezar otra?</p>' +
      '<button type="button" class="sfp-button" id="sfc-yes">Sí, empezar otra</button> <button type="button" class="sfc-link" id="sfc-no">Cancelar</button></div>';
  }

  function ranking() {
    var order = S.players.map(function (_, i) { return i; }).sort(function (a, b) { return S.scores[b] - S.scores[a]; });
    var place = 0, prev = null;
    return '<ol class="sfc-rank">' + order.map(function (i, k) {
      if (S.scores[i] !== prev) { place = k + 1; prev = S.scores[i]; }
      return '<li class="' + (place === 1 ? 'is-first' : '') + '"><span class="sfc-rank__pos">' + place + '</span>' + dot(i) + '<span class="sfc-rank__name">' + esc(S.players[i]) + '</span><strong>' + pts(S.scores[i]) + '</strong></li>';
    }).join('') + '</ol>';
  }

  function viewTieWait(last) {
    var names = S.tie.players.map(function (i) { return esc(S.players[i]); });
    return header(null) + lastSummary(last) +
      '<section class="sfc-card sfc-end"><h2 class="sfc-h2">¡Empate!</h2>' +
      '<p class="sfp-lead">' + names.join(' y ') + (S.tie.round > 1 ? ' siguen empatados.' : ' empatan en el primer lugar.') + '</p>' +
      '<p class="sfc-hint">Jueguen una ronda entre los empatados con las mismas reglas, pero solo con preguntas difíciles. Cada empatado es dueño del turno una vez.</p>' +
      '<button type="button" class="sfp-button sfp-button--blue" id="sfc-tie">Jugar el desempate <span aria-hidden="true">→</span></button>' +
      ranking() + '</section>' + tools();
  }

  function viewEnd(last) {
    return header(null) + lastSummary(last) +
      '<section class="sfc-card sfc-end"><p class="sfc-crown" aria-hidden="true">★</p><h2 class="sfc-h2">¡Gana ' + esc(S.players[S.winner]) + '!</h2>' +
      '<p class="sfp-lead">Con ' + pts(S.scores[S.winner]) + '.</p>' + ranking() +
      '<div class="sfc-again"><button type="button" class="sfp-button sfp-button--blue" id="sfc-again">Jugar otra vez</button>' +
      '<button type="button" class="sfc-link" id="sfc-change">Cambiar jugadores</button></div></section>' +
      '<div class="sfc-tools">' + (S.turns.length ? '<button type="button" class="sfc-link" id="sfc-undo">↶ Deshacer el último turno</button>' : '') + '</div>';
  }

  // ---------- events ----------
  function on(id, fn) { var el = document.getElementById(id); if (el) el.addEventListener('click', fn); }
  function readNames() { return Array.prototype.map.call(app.querySelectorAll('.sfc-names input'), function (i) { return i.value; }); }

  function bind() {
    var form = document.getElementById('sfc-setup');
    if (form) {
      on('sfc-add', function () { setupNames = readNames().concat(''); render(); var ins = app.querySelectorAll('.sfc-names input'); ins[ins.length - 1].focus(); });
      app.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () { var v = readNames(); v.splice(+b.dataset.del, 1); setupNames = v; render(); });
      });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var inputs = app.querySelectorAll('.sfc-names input'), names = [], seen = {}, err = '';
        inputs.forEach(function (inp) { inp.removeAttribute('aria-invalid'); });
        inputs.forEach(function (inp, i) {
          var v = inp.value.trim().replace(/\s+/g, ' ');
          if (!v && !err) { err = 'Escriban el nombre del jugador ' + (i + 1) + '.'; inp.setAttribute('aria-invalid', 'true'); }
          else if (v && seen[norm(v)] && !err) { err = 'Hay dos jugadores llamados «' + v + '». Usen nombres distintos.'; inp.setAttribute('aria-invalid', 'true'); }
          seen[norm(v)] = 1; names.push(v);
        });
        if (err) { document.getElementById('sfc-err').textContent = err; var bad = app.querySelector('[aria-invalid]'); if (bad) bad.focus(); return; }
        setupNames = null; start(names);
      });
    }
    app.querySelectorAll('[data-level]').forEach(function (b) {
      b.addEventListener('click', function () { draft.level = b.dataset.level; render(); focusSame('[data-level="' + b.dataset.level + '"]'); });
    });
    app.querySelectorAll('[data-vote]').forEach(function (b) {
      b.addEventListener('click', function () { draft.votes[b.dataset.voter] = b.dataset.vote; render(); focusSame('[data-voter="' + b.dataset.voter + '"][data-vote="' + b.dataset.vote + '"]'); });
    });
    app.querySelectorAll('[data-ok]').forEach(function (b) {
      b.addEventListener('click', function () { commitTurn(b.dataset.ok === '1'); });
    });
    on('sfc-undo', undo);
    on('sfc-new', function () { document.getElementById('sfc-confirm').hidden = false; document.getElementById('sfc-yes').focus(); });
    on('sfc-no', function () { document.getElementById('sfc-confirm').hidden = true; });
    on('sfc-yes', function () { setupNames = S.players.slice(); S = fresh(); save(); render(true); });
    on('sfc-tie', function () { S.phase = 'tie'; draft = { level: 'dificil', votes: {} }; save(); render(true); });
    on('sfc-again', function () { start(S.players.slice()); });
    on('sfc-change', function () { setupNames = S.players.slice(); S = fresh(); save(); render(true); });
  }

  // keep keyboard focus on the button that was just pressed after a re-render
  function focusSame(sel) { var el = app.querySelector(sel); if (el) el.focus({ preventScroll: true }); }

  render(false);
})();
