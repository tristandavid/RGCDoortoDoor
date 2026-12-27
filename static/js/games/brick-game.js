/* Brick Game: falling-brick line clearer. Board 10 x 20, side panel on the right. */
(function () {
  var G = GameUI, ctx = G.ctx;
  var COLS = 10, ROWS = 20, S = 30, BX = 0, BY = 0, PX = 310;
  var SHAPES = {
    I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    O: [[1, 1], [1, 1]],
    T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
    S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
    Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
    J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
    L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]]
  };
  var COLORS = { I: '#38bdf8', O: '#facc15', T: '#a78bfa', S: '#4ade80', Z: '#f87171', J: '#507de5', L: '#fb923c' };

  var board, cur, next, bag, score, lines, level, state, acc, last, best;

  function emptyBoard() {
    var b = [];
    for (var r = 0; r < ROWS; r++) { b.push(new Array(COLS).fill(null)); }
    return b;
  }
  function fromBag() {
    if (!bag || !bag.length) {
      bag = Object.keys(SHAPES);
      for (var i = bag.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1)), t = bag[i]; bag[i] = bag[j]; bag[j] = t;
      }
    }
    return bag.pop();
  }
  function piece(type) {
    var m = SHAPES[type].map(function (r) { return r.slice(); });
    return { t: type, m: m, x: Math.floor((COLS - m[0].length) / 2), y: type === 'I' ? -1 : 0 };
  }
  function rotate(m) {
    return m[0].map(function (_, i) { return m.map(function (row) { return row[i]; }).reverse(); });
  }
  function collide(m, x, y) {
    for (var r = 0; r < m.length; r++) {
      for (var c = 0; c < m[r].length; c++) {
        if (!m[r][c]) continue;
        var nx = x + c, ny = y + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }

  function reset() {
    board = emptyBoard(); bag = []; score = 0; lines = 0; level = 1; acc = 0;
    next = piece(fromBag()); spawn();
    state = 'playing';
  }
  function spawn() {
    cur = next; next = piece(fromBag());
    if (collide(cur.m, cur.x, cur.y)) gameOver();
  }
  function gameOver() { state = 'over'; best = G.best('brick-game', score); }

  function lockPiece() {
    for (var r = 0; r < cur.m.length; r++) {
      for (var c = 0; c < cur.m[r].length; c++) {
        if (!cur.m[r][c]) continue;
        if (cur.y + r < 0) { gameOver(); return; }
        board[cur.y + r][cur.x + c] = cur.t;
      }
    }
    var cleared = 0;
    for (var row = ROWS - 1; row >= 0; row--) {
      if (board[row].every(function (v) { return v; })) {
        board.splice(row, 1);
        board.unshift(new Array(COLS).fill(null));
        cleared++; row++;
      }
    }
    if (cleared) {
      score += [0, 100, 300, 500, 800][cleared] * level;
      lines += cleared;
      level = 1 + Math.floor(lines / 10);
    }
    spawn();
  }
  function move(dx) { if (!collide(cur.m, cur.x + dx, cur.y)) cur.x += dx; }
  function turn() {
    var m = rotate(cur.m), kicks = [0, -1, 1, -2, 2];
    for (var i = 0; i < kicks.length; i++) {
      if (!collide(m, cur.x + kicks[i], cur.y)) { cur.m = m; cur.x += kicks[i]; return; }
    }
  }
  function stepDown() {
    if (!collide(cur.m, cur.x, cur.y + 1)) { cur.y++; return true; }
    lockPiece(); return false;
  }
  function hardDrop() {
    var d = 0;
    while (!collide(cur.m, cur.x, cur.y + 1)) { cur.y++; d++; }
    score += d * 2; lockPiece(); acc = 0;
  }
  function interval() { return Math.max(90, 800 - (level - 1) * 70); }

  G.onKey(function (k) {
    if (k === 'Enter') { if (state !== 'playing' && state !== 'paused') reset(); else if (state === 'paused') state = 'playing'; return; }
    if (k === 'p') { if (state === 'playing') state = 'paused'; else if (state === 'paused') state = 'playing'; return; }
    if (state !== 'playing') {
      if (state === 'ready' && (k === ' ' || k === 'ArrowUp')) reset();
      return;
    }
    if (k === 'ArrowLeft') move(-1);
    else if (k === 'ArrowRight') move(1);
    else if (k === 'ArrowUp') turn();
    else if (k === 'ArrowDown') { if (stepDown()) score += 1; acc = 0; }
    else if (k === ' ') hardDrop();
  });

  G.buttons([
    { label: '◀', key: 'ArrowLeft', repeat: true },
    { label: '⟳', key: 'ArrowUp' },
    { label: '▶', key: 'ArrowRight', repeat: true },
    { label: '▼', key: 'ArrowDown', repeat: true },
    { label: 'Drop', key: ' ' },
    { label: 'Start', key: 'Enter', secondary: true },
    { label: 'Pause', key: 'p', secondary: true }
  ]);

  function cell(x, y, color, size, ghost) {
    size = size || S;
    if (ghost) {
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.globalAlpha = 0.45;
      ctx.strokeRect(x + 2, y + 2, size - 4, size - 4); ctx.globalAlpha = 1;
      return;
    }
    ctx.fillStyle = color; ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 1, y + 1, size - 2, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + 1, y + size - 5, size - 2, 4);
  }

  function draw() {
    ctx.fillStyle = '#0f1630'; ctx.fillRect(0, 0, G.W, G.H);
    // board
    ctx.fillStyle = '#141d3d'; ctx.fillRect(BX, BY, COLS * S, ROWS * S);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
    for (var c = 1; c < COLS; c++) { ctx.beginPath(); ctx.moveTo(BX + c * S + 0.5, BY); ctx.lineTo(BX + c * S + 0.5, BY + ROWS * S); ctx.stroke(); }
    for (var r = 1; r < ROWS; r++) { ctx.beginPath(); ctx.moveTo(BX, BY + r * S + 0.5); ctx.lineTo(BX + COLS * S, BY + r * S + 0.5); ctx.stroke(); }
    for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) if (board && board[r][c]) cell(BX + c * S, BY + r * S, COLORS[board[r][c]]);

    if (cur && (state === 'playing' || state === 'paused')) {
      var gy = cur.y;
      while (!collide(cur.m, cur.x, gy + 1)) gy++;
      for (r = 0; r < cur.m.length; r++) for (c = 0; c < cur.m[r].length; c++) {
        if (!cur.m[r][c]) continue;
        if (gy + r >= 0) cell(BX + (cur.x + c) * S, BY + (gy + r) * S, COLORS[cur.t], S, true);
        if (cur.y + r >= 0) cell(BX + (cur.x + c) * S, BY + (cur.y + r) * S, COLORS[cur.t]);
      }
    }

    // side panel
    G.text('NEXT', PX + 20, 30, 16, '#8ea2e8');
    G.roundRect(PX + 15, 48, 140, 100, 10); ctx.fillStyle = '#141d3d'; ctx.fill();
    if (next) {
      var m = next.m, ns = 22, w = m[0].length * ns, h = m.length * ns;
      for (r = 0; r < m.length; r++) for (c = 0; c < m[r].length; c++)
        if (m[r][c]) cell(PX + 85 - w / 2 + c * ns, 98 - h / 2 + r * ns, COLORS[next.t], ns);
    }
    var info = [['SCORE', score], ['LINES', lines], ['LEVEL', level], ['BEST', Math.max(best, score)]];
    info.forEach(function (it, i) {
      G.text(it[0], PX + 20, 190 + i * 80, 16, '#8ea2e8');
      G.text(String(it[1] || 0), PX + 20, 220 + i * 80, 28, '#fff');
    });

    var bw = COLS * S;
    if (state === 'ready') G.overlay('Brick Game', 'Press Enter or tap Start', BX, BY, bw, ROWS * S);
    else if (state === 'paused') G.overlay('Paused', 'Press P to continue', BX, BY, bw, ROWS * S);
    else if (state === 'over') G.overlay('Game Over', 'Score ' + score + ' · Enter to play again', BX, BY, bw, ROWS * S);
  }

  function loop(ts) {
    if (last === undefined) last = ts;
    var dt = Math.min(100, ts - last); last = ts;
    if (state === 'playing') {
      acc += dt;
      if (acc >= interval()) { acc = 0; stepDown(); }
    }
    draw();
    requestAnimationFrame(loop);
  }

  board = emptyBoard(); score = 0; lines = 0; level = 1; state = 'ready';
  best = G.best('brick-game'); next = piece(fromBag());
  requestAnimationFrame(loop);
})();
