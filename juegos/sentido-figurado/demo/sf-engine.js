/* Sentido Figurado · pure rules engine (no DOM; also runs in Node).
   Base game: 18 figure cards, 30 questions (10 / 10 / 10) and 6 Veredicto cards.
   Every turn the figure cards are dealt (2–3 players: 2 each, 4–6 players: 1), memorized and
   turned face down; the owner of the turn picks a question (one of each difficulty per player
   over the game) and answers aloud; the others vote Correcto / Incorrecto in secret; votes and
   figures are revealed together. Scoring lives in sf-online.js. */
(function (root) {
  'use strict';

  var COLORS = ['Rojo', 'Azul', 'Amarillo'];
  var SHAPES = ['Círculo', 'Cuadrado', 'Triángulo'];
  var POINTS = { facil: 1, media: 2, dificil: 3 };
  var LEVEL_NAME = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };

  // The 18 figure cards: [big shape, color, white shapes inside, how many]
  var FIGURES = [
    ['Círculo', 'Rojo', 'Cuadrado', 1], ['Círculo', 'Rojo', 'Triángulo', 2], ['Círculo', 'Azul', 'Cuadrado', 2],
    ['Círculo', 'Azul', 'Triángulo', 3], ['Círculo', 'Amarillo', 'Cuadrado', 3], ['Círculo', 'Amarillo', 'Triángulo', 1],
    ['Cuadrado', 'Rojo', 'Triángulo', 2], ['Cuadrado', 'Rojo', 'Círculo', 3], ['Cuadrado', 'Azul', 'Triángulo', 3],
    ['Cuadrado', 'Azul', 'Círculo', 1], ['Cuadrado', 'Amarillo', 'Triángulo', 1], ['Cuadrado', 'Amarillo', 'Círculo', 2],
    ['Triángulo', 'Rojo', 'Círculo', 3], ['Triángulo', 'Rojo', 'Cuadrado', 1], ['Triángulo', 'Azul', 'Círculo', 1],
    ['Triángulo', 'Azul', 'Cuadrado', 2], ['Triángulo', 'Amarillo', 'Círculo', 2], ['Triángulo', 'Amarillo', 'Cuadrado', 3]
  ].map(function (f, i) { return { id: i + 1, big: f[0], color: f[1], kind: f[2], n: f[3] }; });

  // ---------- helpers over a table: players = [{ id, cards: [figure] }] in turn order (to the right) ----------
  function all(t) { return t.players.reduce(function (a, p) { return a.concat(p.cards); }, []); }
  function count(t, fn) { return all(t).filter(fn).length; }
  function sum(t, fn) { return all(t).reduce(function (s, c) { return s + fn(c); }, 0); }
  function who(t, fn) { return t.players.filter(function (p) { return p.cards.some(fn); }).map(function (p) { return p.id; }); }
  function whoBest(t, score, dir) {
    var vals = t.players.map(function (p) { return p.cards.reduce(function (s, c) { return s + score(c); }, 0); });
    var best = dir > 0 ? Math.max.apply(null, vals) : Math.min.apply(null, vals);
    return t.players.filter(function (p, i) { return vals[i] === best; }).map(function (p) { return p.id; });
  }
  function shapeTotal(shape) { return function (c) { return (c.big === shape ? 1 : 0) + (c.kind === shape ? c.n : 0); }; }
  function neighbour(t, asker, step) {
    var i = t.players.findIndex(function (p) { return p.id === asker; });
    return t.players[(i + step + t.players.length) % t.players.length];
  }
  function setOf(arr) { return arr.filter(function (v, i) { return arr.indexOf(v) === i; }).sort(); }

  // type: number | who (exact set, [] = nadie) | whoAny (any of the tied) | colors | shapes | colorAny | compare
  var Q = {
    facil: [
      ['¿Cuántas cartas rojas hay?', 'number', function (t) { return count(t, function (c) { return c.color === 'Rojo'; }); }],
      ['¿Cuántas cartas azules hay?', 'number', function (t) { return count(t, function (c) { return c.color === 'Azul'; }); }],
      ['¿Cuántas cartas amarillas hay?', 'number', function (t) { return count(t, function (c) { return c.color === 'Amarillo'; }); }],
      ['¿Quién tiene una carta roja?', 'who', function (t) { return who(t, function (c) { return c.color === 'Rojo'; }); }],
      ['¿Quién tiene una carta azul?', 'who', function (t) { return who(t, function (c) { return c.color === 'Azul'; }); }],
      ['¿Quién tiene una carta amarilla?', 'who', function (t) { return who(t, function (c) { return c.color === 'Amarillo'; }); }],
      ['¿Cuántas cartas tienen un círculo grande?', 'number', function (t) { return count(t, function (c) { return c.big === 'Círculo'; }); }],
      ['¿Cuántas cartas tienen un cuadrado grande?', 'number', function (t) { return count(t, function (c) { return c.big === 'Cuadrado'; }); }],
      ['¿Cuántas cartas tienen un triángulo grande?', 'number', function (t) { return count(t, function (c) { return c.big === 'Triángulo'; }); }],
      ['¿Quién tiene un triángulo grande?', 'who', function (t) { return who(t, function (c) { return c.big === 'Triángulo'; }); }],
      ['¿Qué colores tiene el jugador a su izquierda?', 'colors', function (t, a) { return setOf(neighbour(t, a, -1).cards.map(function (c) { return c.color; })); }],
      ['¿Qué formas grandes tiene el jugador a su derecha?', 'shapes', function (t, a) { return setOf(neighbour(t, a, 1).cards.map(function (c) { return c.big; })); }],
      ['¿Qué colores tiene el jugador a su derecha?', 'colors', function (t, a) { return setOf(neighbour(t, a, 1).cards.map(function (c) { return c.color; })); }],
      ['¿Qué formas grandes tiene el jugador a su izquierda?', 'shapes', function (t, a) { return setOf(neighbour(t, a, -1).cards.map(function (c) { return c.big; })); }]
    ],
    media: [
      ['¿Quién tiene más figuras blancas?', 'whoAny', function (t) { return whoBest(t, function (c) { return c.n; }, 1); }],
      ['¿Quién tiene menos figuras blancas?', 'whoAny', function (t) { return whoBest(t, function (c) { return c.n; }, -1); }],
      ['¿Cuántas figuras blancas hay dentro de las cartas rojas?', 'number', function (t) { return sum(t, function (c) { return c.color === 'Rojo' ? c.n : 0; }); }],
      ['¿Cuántas figuras blancas hay dentro de las cartas azules?', 'number', function (t) { return sum(t, function (c) { return c.color === 'Azul' ? c.n : 0; }); }],
      ['¿Cuántas figuras blancas hay dentro de las cartas amarillas?', 'number', function (t) { return sum(t, function (c) { return c.color === 'Amarillo' ? c.n : 0; }); }],
      ['¿Quién tiene una carta con exactamente 3 figuras blancas?', 'who', function (t) { return who(t, function (c) { return c.n === 3; }); }],
      ['¿Quién tiene una carta con una sola figura blanca?', 'who', function (t) { return who(t, function (c) { return c.n === 1; }); }],
      ['¿Qué color se repite más en la mesa?', 'colorAny', function (t) {
        var n = COLORS.map(function (col) { return count(t, function (c) { return c.color === col; }); });
        var m = Math.max.apply(null, n); return COLORS.filter(function (col, i) { return n[i] === m; });
      }],
      ['¿Hay más cartas rojas o amarillas?', 'compare', function (t) {
        var r = count(t, function (c) { return c.color === 'Rojo'; }), y = count(t, function (c) { return c.color === 'Amarillo'; });
        return r > y ? 'Rojas' : y > r ? 'Amarillas' : 'Empate';
      }],
      ['¿Quién tiene un círculo grande rojo?', 'who', function (t) { return who(t, function (c) { return c.big === 'Círculo' && c.color === 'Rojo'; }); }],
      ['¿Quién tiene una carta azul con triángulos adentro?', 'who', function (t) { return who(t, function (c) { return c.color === 'Azul' && c.kind === 'Triángulo'; }); }],
      ['¿Cuántas cartas tienen cuadrados blancos adentro?', 'number', function (t) { return count(t, function (c) { return c.kind === 'Cuadrado'; }); }]
    ],
    dificil: [
      ['¿Cuántas figuras hay en total en la mesa?', 'number', function (t) { return sum(t, function (c) { return 1 + c.n; }); }],
      ['¿Cuántos círculos hay en total?', 'number', function (t) { return sum(t, shapeTotal('Círculo')); }],
      ['¿Cuántos cuadrados hay en total?', 'number', function (t) { return sum(t, shapeTotal('Cuadrado')); }],
      ['¿Cuántos triángulos hay en total?', 'number', function (t) { return sum(t, shapeTotal('Triángulo')); }],
      ['¿Cuántos círculos blancos hay en total?', 'number', function (t) { return sum(t, function (c) { return c.kind === 'Círculo' ? c.n : 0; }); }],
      ['¿Cuántos cuadrados blancos hay en total?', 'number', function (t) { return sum(t, function (c) { return c.kind === 'Cuadrado' ? c.n : 0; }); }],
      ['¿Cuántos triángulos blancos hay en total?', 'number', function (t) { return sum(t, function (c) { return c.kind === 'Triángulo' ? c.n : 0; }); }],
      ['¿Cuántas figuras blancas hay dentro de los círculos grandes?', 'number', function (t) { return sum(t, function (c) { return c.big === 'Círculo' ? c.n : 0; }); }],
      ['¿Cuántas figuras blancas hay dentro de los cuadrados grandes?', 'number', function (t) { return sum(t, function (c) { return c.big === 'Cuadrado' ? c.n : 0; }); }],
      ['¿Cuántas figuras blancas hay dentro de los triángulos grandes?', 'number', function (t) { return sum(t, function (c) { return c.big === 'Triángulo' ? c.n : 0; }); }]
    ]
  };
  // Official list: 30 questions (10 per pile). These original numbers were dropped (repeats / left-right mirrors).
  var DROPPED = { facil: [5, 8, 13, 14], media: [7, 12], dificil: [] };
  var QUESTIONS = {};
  Object.keys(Q).forEach(function (lvl) {
    QUESTIONS[lvl] = Q[lvl].map(function (q, i) { return { id: lvl + '-' + (i + 1), level: lvl, text: q[0], type: q[1], solve: q[2] }; })
      .filter(function (q, i) { return DROPPED[lvl].indexOf(i + 1) < 0; });
  });

  function shuffle(a, rnd) {
    rnd = rnd || Math.random; a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  function cardsPerPlayer(n) { return n <= 3 ? 2 : 1; }
  function deal(players, rnd) {
    var deck = shuffle(FIGURES, rnd), k = cardsPerPlayer(players.length);
    return players.map(function (p, i) { return { id: p.id, cards: deck.slice(i * k, i * k + k) }; });
  }
  function newPiles(rnd) {
    return { facil: shuffle(QUESTIONS.facil, rnd), media: shuffle(QUESTIONS.media, rnd), dificil: shuffle(QUESTIONS.dificil, rnd) };
  }
  // If the chosen pile is empty, draw from another one
  function draw(piles, level) {
    var order = [level, 'media', 'facil', 'dificil'];
    for (var i = 0; i < order.length; i++) if (piles[order[i]].length) return piles[order[i]].shift();
    return null;
  }

  function sameSet(a, b) { a = setOf(a); b = setOf(b); return a.length === b.length && a.every(function (v, i) { return v === b[i]; }); }
  function isSubset(a, b) { return a.length > 0 && a.every(function (v) { return b.indexOf(v) >= 0; }); }
  function check(q, table, asker, resp) {
    var ans = q.solve(table, asker);
    switch (q.type) {
      case 'number': case 'compare': return resp === ans;
      case 'whoAny': case 'colorAny': return isSubset(setOf(resp), ans);
      default: return sameSet(resp, ans);
    }
  }
  // All the answer options a player can give, for the UI and for bots
  function options(q, table) {
    switch (q.type) {
      case 'number': return { min: 0, max: 24 };
      case 'who': case 'whoAny': return table.players.map(function (p) { return p.id; });
      case 'colors': case 'colorAny': return COLORS.slice();
      case 'shapes': return SHAPES.slice();
      case 'compare': return ['Rojas', 'Amarillas', 'Empate'];
    }
  }
  // A plausible wrong answer (used by bots when they "forget")
  function wrongAnswer(q, table, asker, rnd) {
    rnd = rnd || Math.random;
    var ans = q.solve(table, asker), tries = 0, r;
    do {
      tries++;
      if (q.type === 'number') r = Math.max(0, ans + [-2, -1, 1, 2][Math.floor(rnd() * 4)]);
      else if (q.type === 'compare') r = ['Rojas', 'Amarillas', 'Empate'][Math.floor(rnd() * 3)];
      else {
        var opts = options(q, table);
        r = opts.filter(function () { return rnd() < 0.45; });
        if (!r.length && (q.type === 'whoAny' || q.type === 'colorAny' || q.type === 'colors' || q.type === 'shapes')) r = [opts[Math.floor(rnd() * opts.length)]];
      }
    } while (check(q, table, asker, r) && tries < 20);
    return r;
  }
  function rightAnswer(q, table, asker, rnd) {
    var ans = q.solve(table, asker);
    if (q.type === 'whoAny' || q.type === 'colorAny') return [ans[Math.floor((rnd || Math.random)() * ans.length)]];
    return ans;
  }

  var api = {
    COLORS: COLORS, SHAPES: SHAPES, POINTS: POINTS, LEVEL_NAME: LEVEL_NAME, FIGURES: FIGURES, QUESTIONS: QUESTIONS,
    shuffle: shuffle, cardsPerPlayer: cardsPerPlayer, deal: deal, newPiles: newPiles, draw: draw,
    check: check, options: options, wrongAnswer: wrongAnswer, rightAnswer: rightAnswer
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SFEngine = api;
})(this);
