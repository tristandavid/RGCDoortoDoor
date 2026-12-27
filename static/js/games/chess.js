/* Chess: full legal moves (castling, en passant, promotion to queen),
   check / checkmate / stalemate, play the computer or a friend. */
(function () {
  var G = GameUI, ctx = G.ctx;
  var SQ = 70, BAR = 50;
  var START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
  var VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  var GLYPH = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
  var KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  var KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  var ROOK_D = [[-1, 0], [1, 0], [0, -1], [0, 1]], BISHOP_D = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

  var state, history, selected, targets, lastMove, vsComputer = true, thinking = false, result = null;

  function colorOf(p) { return p ? (p === p.toUpperCase() ? 'w' : 'b') : null; }
  function other(c) { return c === 'w' ? 'b' : 'w'; }
  function fresh() {
    var b = [];
    START.split('/').forEach(function (row) {
      row.split('').forEach(function (ch) {
        if (/\d/.test(ch)) for (var i = 0; i < +ch; i++) b.push(null); else b.push(ch);
      });
    });
    return { b: b, turn: 'w', castle: { K: true, Q: true, k: true, q: true }, ep: -1 };
  }

  function attacked(s, sq, by) {
    var r = sq >> 3, c = sq & 7, b = s.b, i, rr, cc, p;
    var pr = by === 'w' ? r + 1 : r - 1;
    for (i = -1; i <= 1; i += 2) {
      cc = c + i;
      if (pr >= 0 && pr < 8 && cc >= 0 && cc < 8) { p = b[pr * 8 + cc]; if (p === (by === 'w' ? 'P' : 'p')) return true; }
    }
    for (i = 0; i < 8; i++) {
      rr = r + KNIGHT[i][0]; cc = c + KNIGHT[i][1];
      if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { p = b[rr * 8 + cc]; if (p === (by === 'w' ? 'N' : 'n')) return true; }
      rr = r + KING[i][0]; cc = c + KING[i][1];
      if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { p = b[rr * 8 + cc]; if (p === (by === 'w' ? 'K' : 'k')) return true; }
    }
    function ray(dirs, kinds) {
      for (var d = 0; d < dirs.length; d++) {
        var y = r + dirs[d][0], x = c + dirs[d][1];
        while (y >= 0 && y < 8 && x >= 0 && x < 8) {
          var q = b[y * 8 + x];
          if (q) { if (colorOf(q) === by && kinds.indexOf(q.toLowerCase()) !== -1) return true; break; }
          y += dirs[d][0]; x += dirs[d][1];
        }
      }
      return false;
    }
    return ray(ROOK_D, 'rq') || ray(BISHOP_D, 'bq');
  }

  function pseudo(s) {
    var moves = [], b = s.b, me = s.turn;
    function add(f, t, extra) { var m = { from: f, to: t }; if (extra) for (var k in extra) m[k] = extra[k]; moves.push(m); }
    for (var sq = 0; sq < 64; sq++) {
      var p = b[sq];
      if (!p || colorOf(p) !== me) continue;
      var r = sq >> 3, c = sq & 7, t = p.toLowerCase(), i, y, x, q;
      if (t === 'p') {
        var dir = me === 'w' ? -1 : 1, startRow = me === 'w' ? 6 : 1, promoRow = me === 'w' ? 0 : 7, r1 = r + dir;
        if (r1 >= 0 && r1 < 8) {
          if (!b[r1 * 8 + c]) {
            add(sq, r1 * 8 + c, r1 === promoRow ? { promo: true } : null);
            if (r === startRow && !b[(r + 2 * dir) * 8 + c]) add(sq, (r + 2 * dir) * 8 + c, { dbl: true });
          }
          for (i = -1; i <= 1; i += 2) {
            x = c + i; if (x < 0 || x > 7) continue;
            var to = r1 * 8 + x;
            if (b[to] && colorOf(b[to]) !== me) add(sq, to, r1 === promoRow ? { promo: true } : null);
            else if (to === s.ep) add(sq, to, { ep: true });
          }
        }
      } else if (t === 'n' || t === 'k') {
        var steps = t === 'n' ? KNIGHT : KING;
        for (i = 0; i < 8; i++) {
          y = r + steps[i][0]; x = c + steps[i][1];
          if (y < 0 || y > 7 || x < 0 || x > 7) continue;
          q = b[y * 8 + x];
          if (!q || colorOf(q) !== me) add(sq, y * 8 + x);
        }
        if (t === 'k') {
          var home = me === 'w' ? 60 : 4, opp = other(me), K = me === 'w' ? 'K' : 'k', Q = me === 'w' ? 'Q' : 'q', R = me === 'w' ? 'R' : 'r';
          if (sq === home && !attacked(s, home, opp)) {
            if (s.castle[K] && !b[home + 1] && !b[home + 2] && b[home + 3] === R &&
                !attacked(s, home + 1, opp) && !attacked(s, home + 2, opp)) add(sq, home + 2, { castle: 'K' });
            if (s.castle[Q] && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === R &&
                !attacked(s, home - 1, opp) && !attacked(s, home - 2, opp)) add(sq, home - 2, { castle: 'Q' });
          }
        }
      } else {
        var dirs = t === 'r' ? ROOK_D : t === 'b' ? BISHOP_D : ROOK_D.concat(BISHOP_D);
        for (i = 0; i < dirs.length; i++) {
          y = r + dirs[i][0]; x = c + dirs[i][1];
          while (y >= 0 && y < 8 && x >= 0 && x < 8) {
            q = b[y * 8 + x];
            if (!q) add(sq, y * 8 + x);
            else { if (colorOf(q) !== me) add(sq, y * 8 + x); break; }
            y += dirs[i][0]; x += dirs[i][1];
          }
        }
      }
    }
    return moves;
  }

  function make(s, m) {
    var b = s.b.slice(), p = b[m.from], me = s.turn;
    var castle = { K: s.castle.K, Q: s.castle.Q, k: s.castle.k, q: s.castle.q };
    m.captured = b[m.to];
    b[m.to] = p; b[m.from] = null;
    if (m.ep) { var capSq = (m.from & ~7) + (m.to & 7); m.captured = b[capSq]; b[capSq] = null; }
    if (m.promo) b[m.to] = me === 'w' ? 'Q' : 'q';
    if (m.castle) {
      if (m.castle === 'K') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = null; }
      else { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = null; }
    }
    if (p === 'K') { castle.K = castle.Q = false; }
    if (p === 'k') { castle.k = castle.q = false; }
    [m.from, m.to].forEach(function (sq) {
      if (sq === 63) castle.K = false; if (sq === 56) castle.Q = false;
      if (sq === 7) castle.k = false; if (sq === 0) castle.q = false;
    });
    return { b: b, turn: other(me), castle: castle, ep: m.dbl ? (m.from + m.to) / 2 : -1 };
  }

  function kingSq(s, color) { return s.b.indexOf(color === 'w' ? 'K' : 'k'); }
  function inCheck(s, color) { return attacked(s, kingSq(s, color), other(color)); }
  function legal(s) {
    return pseudo(s).filter(function (m) { var n = make(s, m); return !inCheck(n, s.turn); });
  }

  // --- computer player: alpha-beta search on material + position ----------
  function evaluate(s) {        // from White's point of view
    var score = 0;
    for (var sq = 0; sq < 64; sq++) {
      var p = s.b[sq]; if (!p) continue;
      var t = p.toLowerCase(), w = colorOf(p) === 'w' ? 1 : -1, r = sq >> 3, c = sq & 7;
      var centre = 3.5 - Math.abs(c - 3.5) + 3.5 - Math.abs(r - 3.5);
      var v = VALUE[t];
      if (t === 'n' || t === 'b') v += centre * 6;
      else if (t === 'p') v += (w === 1 ? 6 - r : r - 1) * 8 + (c > 1 && c < 6 ? centre * 2 : 0);
      else if (t === 'q') v += centre * 2;
      else if (t === 'k') v += (r === 0 || r === 7) && (c <= 2 || c >= 6) ? 20 : 0;
      score += w * v;
    }
    return score;
  }
  function order(moves) {
    return moves.sort(function (a, b) {
      return (b.capVal || 0) - (a.capVal || 0);
    });
  }
  function search(s, depth, alpha, beta, ply) {
    var moves = legal(s);
    if (!moves.length) return inCheck(s, s.turn) ? -100000 + ply : 0;
    if (depth === 0) return (s.turn === 'w' ? 1 : -1) * evaluate(s);
    moves.forEach(function (m) { m.capVal = s.b[m.to] ? VALUE[s.b[m.to].toLowerCase()] * 10 - VALUE[s.b[m.from].toLowerCase()] : (m.promo ? 800 : 0); });
    order(moves);
    for (var i = 0; i < moves.length; i++) {
      var v = -search(make(s, moves[i]), depth - 1, -beta, -alpha, ply + 1);
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return alpha;
  }
  function bestMove(s) {
    var moves = legal(s), best = null, bestV = -Infinity;
    moves.forEach(function (m) { m.capVal = s.b[m.to] ? VALUE[s.b[m.to].toLowerCase()] * 10 : 0; m.rnd = Math.random(); });
    moves.sort(function (a, b) { return (b.capVal - a.capVal) || (a.rnd - b.rnd); });
    var depth = countPieces(s) <= 10 ? 4 : 3;
    for (var i = 0; i < moves.length; i++) {
      var v = -search(make(s, moves[i]), depth, -Infinity, -bestV, 1);
      if (v > bestV) { bestV = v; best = moves[i]; }
    }
    return best;
  }
  function countPieces(s) { return s.b.filter(function (p) { return p; }).length; }

  // --- game flow -----------------------------------------------------------
  function newGame() { state = fresh(); history = []; selected = -1; targets = []; lastMove = null; result = null; thinking = false; }
  function checkEnd() {
    var moves = legal(state);
    var pieces = state.b.filter(function (p) { return p; });
    if (!moves.length) {
      if (inCheck(state, state.turn)) {
        var winner = other(state.turn);
        result = vsComputer ? (winner === 'w' ? 'Checkmate — you win!' : 'Checkmate — the computer wins') :
          'Checkmate — ' + (winner === 'w' ? 'White' : 'Black') + ' wins';
      } else result = 'Stalemate — it\u2019s a draw';
    } else if (pieces.length === 2) result = 'Only kings left — it\u2019s a draw';
  }
  function play(m) {
    history.push({ state: state, lastMove: lastMove });
    state = make(state, m); lastMove = m; selected = -1; targets = [];
    checkEnd();
    if (!result && vsComputer && state.turn === 'b') {
      thinking = true;
      setTimeout(function () {
        var reply = bestMove(state);
        thinking = false;
        if (reply) { history.push({ state: state, lastMove: lastMove }); state = make(state, reply); lastMove = reply; checkEnd(); }
      }, 60);
    }
  }
  function undo() {
    if (thinking || !history.length) return;
    var steps = vsComputer ? (state.turn === 'w' ? 2 : 1) : 1;
    while (steps-- > 0 && history.length) { var h = history.pop(); state = h.state; lastMove = h.lastMove; }
    selected = -1; targets = []; result = null;
  }

  G.canvas.addEventListener('click', function (e) {
    if (result || thinking) return;
    if (vsComputer && state.turn !== 'w') return;
    var p = G.pos(e);
    if (p.y >= 8 * SQ) return;
    var sq = Math.floor(p.y / SQ) * 8 + Math.floor(p.x / SQ);
    var move = targets.filter(function (m) { return m.to === sq; })[0];
    if (move) { play(move); return; }
    if (state.b[sq] && colorOf(state.b[sq]) === state.turn) {
      selected = sq;
      targets = legal(state).filter(function (m) { return m.from === sq; });
    } else { selected = -1; targets = []; }
  });

  G.onKey(function (k) {
    if (k === 'u') undo();
    else if (k === 'n') newGame();
    else if (k === 'm') { vsComputer = !vsComputer; newGame(); }
  });
  G.buttons([
    { label: '↶ Undo', key: 'u', secondary: true },
    { label: 'Computer / 2 Players', key: 'm', secondary: true },
    { label: 'New Game', key: 'n' }
  ]);

  function draw() {
    var r, c, sq;
    for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) {
      sq = r * 8 + c;
      ctx.fillStyle = (r + c) % 2 ? '#7b93d6' : '#eef2ff';
      ctx.fillRect(c * SQ, r * SQ, SQ, SQ);
      if (lastMove && (sq === lastMove.from || sq === lastMove.to)) { ctx.fillStyle = 'rgba(250, 204, 21, 0.45)'; ctx.fillRect(c * SQ, r * SQ, SQ, SQ); }
      if (sq === selected) { ctx.fillStyle = 'rgba(34, 197, 94, 0.5)'; ctx.fillRect(c * SQ, r * SQ, SQ, SQ); }
    }
    // coordinates
    ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif'; ctx.textBaseline = 'alphabetic';
    for (c = 0; c < 8; c++) { ctx.fillStyle = c % 2 ? '#eef2ff' : '#7b93d6'; ctx.textAlign = 'right'; ctx.fillText('abcdefgh'[c], c * SQ + SQ - 4, 8 * SQ - 4); }
    for (r = 0; r < 8; r++) { ctx.fillStyle = r % 2 ? '#eef2ff' : '#7b93d6'; ctx.textAlign = 'left'; ctx.fillText(String(8 - r), 4, r * SQ + 13); }
    // king in check
    if (inCheck(state, state.turn)) {
      var k = kingSq(state, state.turn), g = ctx.createRadialGradient((k & 7) * SQ + SQ / 2, (k >> 3) * SQ + SQ / 2, 5, (k & 7) * SQ + SQ / 2, (k >> 3) * SQ + SQ / 2, SQ / 1.4);
      g.addColorStop(0, 'rgba(239,68,68,0.9)'); g.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = g; ctx.fillRect((k & 7) * SQ, (k >> 3) * SQ, SQ, SQ);
    }
    // pieces
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '54px "Segoe UI Symbol", "DejaVu Sans", "Noto Sans Symbols2", serif';
    for (sq = 0; sq < 64; sq++) {
      var p = state.b[sq]; if (!p) continue;
      var x = (sq & 7) * SQ + SQ / 2, y = (sq >> 3) * SQ + SQ / 2 + 3, glyph = GLYPH[p.toLowerCase()] + '\uFE0E';
      var white = colorOf(p) === 'w';
      ctx.lineWidth = white ? 2.5 : 1.5; ctx.lineJoin = 'round';
      ctx.strokeStyle = white ? '#1f2430' : '#eef2ff';
      ctx.strokeText(glyph, x, y);
      ctx.fillStyle = white ? '#ffffff' : '#1f2430';
      ctx.fillText(glyph, x, y);
    }
    // move dots
    targets.forEach(function (m) {
      var x = (m.to & 7) * SQ + SQ / 2, y = (m.to >> 3) * SQ + SQ / 2;
      ctx.fillStyle = 'rgba(21, 128, 61, 0.6)';
      ctx.beginPath();
      if (state.b[m.to] || m.ep) { ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(21,128,61,0.7)'; ctx.arc(x, y, SQ / 2 - 5, 0, Math.PI * 2); ctx.stroke(); }
      else { ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill(); }
    });
    // status bar
    ctx.fillStyle = '#1f2430'; ctx.fillRect(0, 8 * SQ, G.W, BAR);
    var msg;
    if (result) msg = result;
    else if (thinking) msg = 'Computer is thinking\u2026';
    else {
      var who = vsComputer ? (state.turn === 'w' ? 'Your move (White)' : 'Computer\u2019s move') : (state.turn === 'w' ? 'White to move' : 'Black to move');
      msg = who + (inCheck(state, state.turn) ? ' — check!' : '');
    }
    G.text(msg, 16, 8 * SQ + BAR / 2, 17, result ? '#facc15' : '#fff');
    G.text(vsComputer ? 'vs Computer' : '2 Players', G.W - 16, 8 * SQ + BAR / 2, 14, '#8ea2e8', 'right', 'normal');
  }

  function loop() { draw(); requestAnimationFrame(loop); }
  newGame();
  requestAnimationFrame(loop);
})();
