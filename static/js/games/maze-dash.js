/* Maze Dash: collect the dots, avoid the beetles, grab gems to turn the tables. */
(function () {
  var G = GameUI, ctx = G.ctx;
  var MAP = [
    '###################',
    '#o.......#.......o#',
    '#.##.###.#.###.##.#',
    '#.................#',
    '#.##.#.#####.#.##.#',
    '#....#...#...#....#',
    '####.###.#.###.####',
    '   #.#.......#.#   ',
    '####.#.##_##.#.####',
    '    ...#EEE#...    ',
    '####.#.#####.#.####',
    '   #.#.......#.#   ',
    '####.#.#####.#.####',
    '#........#........#',
    '#.##.###.#.###.##.#',
    '#o.#.....P.....#.o#',
    '##.#.#.#####.#.#.##',
    '#....#...#...#....#',
    '#.######.#.######.#',
    '#.................#',
    '###################'
  ];
  var COLS = 19, ROWS = 21, T = 26, TOP = 40;
  var DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  var BEETLE_COLORS = ['#ef4444', '#f97316', '#14b8a6', '#eab308'];
  var EXIT = { x: 9, y: 7 };

  var grid, dotsLeft, player, beetles, score, lives, level, state, last, scaredT, chain, pauseT, best, startPos, beetleStarts;

  function parse() {
    grid = []; dotsLeft = 0; beetleStarts = [];
    for (var y = 0; y < ROWS; y++) {
      grid.push([]);
      for (var x = 0; x < COLS; x++) {
        var ch = MAP[y][x];
        if (ch === 'P') { startPos = { x: x, y: y }; ch = ' '; }
        if (ch === 'E') { beetleStarts.push({ x: x, y: y }); ch = ' '; }
        if (ch === '.' || ch === 'o') dotsLeft++;
        grid[y].push(ch);
      }
    }
  }
  function wall(x, y) {
    if (y < 0 || y >= ROWS) return true;
    x = (x + COLS) % COLS;
    var ch = grid[y][x];
    return ch === '#' || ch === '_';
  }
  function canGo(e, d) { return !wall(e.tx + d[0], e.ty + d[1]); }

  function placeActors() {
    player = { tx: startPos.x, ty: startPos.y, dir: [0, 0], next: [0, 0], prog: 0, speed: 6.5 + level * 0.2, mouth: 0 };
    beetles = beetleStarts.concat([{ x: 9, y: 9 }]).slice(0, 4).map(function (p, i) {
      return { tx: p.x, ty: p.y, dir: [0, 0], prog: 0, speed: 5.2 + level * 0.35, color: BEETLE_COLORS[i],
               mode: 'home', wait: i * 3 + 1, id: i };
    });
    scaredT = 0; chain = 0;
  }
  function reset() {
    level = 1; score = 0; lives = 3; parse(); placeActors(); state = 'playing'; pauseT = 1.2;
  }
  function nextLevel() { level++; parse(); placeActors(); pauseT = 1.5; }

  G.onKey(function (k) {
    if (k === 'Enter') { if (state === 'paused') state = 'playing'; else if (state !== 'playing') reset(); return; }
    if (k === 'p') { if (state === 'playing') state = 'paused'; else if (state === 'paused') state = 'playing'; return; }
    var d = DIRS[k];
    if (!d) return;
    if (state === 'ready') reset();
    if (state === 'playing') player.next = d;
  });

  G.buttons([
    { label: '◀', key: 'ArrowLeft' },
    { label: '▲', key: 'ArrowUp' },
    { label: '▼', key: 'ArrowDown' },
    { label: '▶', key: 'ArrowRight' },
    { label: 'Start', key: 'Enter', secondary: true },
    { label: 'Pause', key: 'p', secondary: true }
  ]);

  // Moves an entity along the grid; chooseDir(e) is called at each tile centre.
  function advance(e, dist, chooseDir) {
    var guard = 0;
    while (dist > 0 && guard++ < 6) {
      if (e.prog === 0) {
        chooseDir(e);
        if ((e.dir[0] === 0 && e.dir[1] === 0) || !canGo(e, e.dir)) { e.dir = [0, 0]; return; }
      }
      var room = 1 - e.prog;
      if (dist < room) { e.prog += dist; return; }
      dist -= room; e.prog = 0;
      e.tx = (e.tx + e.dir[0] + COLS) % COLS; e.ty += e.dir[1];
      if (e === player) eat();
    }
  }
  function eat() {
    var ch = grid[player.ty][player.tx];
    if (ch === '.') { grid[player.ty][player.tx] = ' '; score += 10; dotsLeft--; }
    else if (ch === 'o') {
      grid[player.ty][player.tx] = ' '; score += 50; dotsLeft--;
      scaredT = Math.max(3, 7 - level * 0.6); chain = 0;
      beetles.forEach(function (b) {
        if (b.mode === 'chase') { b.mode = 'scared'; if (b.prog > 0) reverse(b); }
      });
    }
    if (dotsLeft === 0) nextLevel();
  }
  function reverse(e) {
    e.tx = (e.tx + e.dir[0] + COLS) % COLS; e.ty += e.dir[1];
    e.dir = [-e.dir[0], -e.dir[1]]; e.prog = 1 - e.prog;
  }
  function choosePlayer(e) {
    if ((e.next[0] || e.next[1]) && canGo(e, e.next)) e.dir = e.next;
  }
  function beetleTarget(b) {
    var p = player;
    if (b.id === 1) return { x: p.tx + p.dir[0] * 4, y: p.ty + p.dir[1] * 4 };
    if (b.id === 2) return Math.abs(b.tx - p.tx) + Math.abs(b.ty - p.ty) < 7 ? { x: 1, y: 19 } : { x: p.tx, y: p.ty };
    if (b.id === 3) return { x: p.tx - p.dir[0] * 3, y: p.ty - p.dir[1] * 3 };
    return { x: p.tx, y: p.ty };
  }
  function chooseBeetle(b) {
    var opts = [[0, -1], [-1, 0], [0, 1], [1, 0]].filter(function (d) {
      return canGo(b, d) && !(d[0] === -b.dir[0] && d[1] === -b.dir[1] && (b.dir[0] || b.dir[1]));
    });
    if (!opts.length) { b.dir = [-b.dir[0], -b.dir[1]]; return; }
    if (b.mode === 'scared') { b.dir = opts[Math.floor(Math.random() * opts.length)]; return; }
    var t = beetleTarget(b), bestD = null, bestDist = Infinity;
    opts.forEach(function (d) {
      var nx = b.tx + d[0], ny = b.ty + d[1], dist = (nx - t.x) * (nx - t.x) + (ny - t.y) * (ny - t.y);
      if (Math.random() < 0.08) dist *= 0.5;   // a little unpredictability
      if (dist < bestDist) { bestDist = dist; bestD = d; }
    });
    b.dir = bestD;
  }

  function loseLife() {
    lives--;
    if (lives <= 0) { state = 'over'; best = G.best('maze-dash', score); return; }
    placeActors(); pauseT = 1.5;
  }

  function update(dt) {
    if (state !== 'playing') return;
    if (pauseT > 0) { pauseT -= dt; return; }
    player.mouth += dt * 10;
    // instant turn-around for the player
    if ((player.next[0] || player.next[1]) && player.prog > 0 &&
        player.next[0] === -player.dir[0] && player.next[1] === -player.dir[1]) reverse(player);
    advance(player, player.speed * dt, choosePlayer);
    if (state !== 'playing' || pauseT > 0) return;

    if (scaredT > 0) {
      scaredT -= dt;
      if (scaredT <= 0) beetles.forEach(function (b) { if (b.mode === 'scared') b.mode = 'chase'; });
    }
    beetles.forEach(function (b) {
      if (b.mode === 'home') {
        b.wait -= dt;
        if (b.wait <= 0) { b.tx = EXIT.x; b.ty = EXIT.y; b.prog = 0; b.dir = [Math.random() < 0.5 ? -1 : 1, 0]; b.mode = scaredT > 0 ? 'scared' : 'chase'; }
        return;
      }
      var sp = b.mode === 'scared' ? b.speed * 0.55 : b.speed;
      if (grid[b.ty][b.tx] === ' ' && (b.ty === 9 && (b.tx < 4 || b.tx > 14))) sp *= 0.6;   // slower in the tunnel
      advance(b, sp * dt, chooseBeetle);
    });

    var px = player.tx + player.dir[0] * player.prog, py = player.ty + player.dir[1] * player.prog;
    for (var i = 0; i < beetles.length; i++) {
      var b = beetles[i];
      if (b.mode === 'home') continue;
      var bx = b.tx + b.dir[0] * b.prog, by = b.ty + b.dir[1] * b.prog;
      var dx = Math.abs(px - bx); dx = Math.min(dx, COLS - dx);
      if (dx < 0.6 && Math.abs(py - by) < 0.6) {
        if (b.mode === 'scared') {
          chain++; score += 100 * Math.pow(2, chain);
          b.mode = 'home'; b.wait = 3; b.tx = 9; b.ty = 9; b.prog = 0; b.dir = [0, 0];
        } else { loseLife(); return; }
      }
    }
  }

  function drawMaze() {
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      var ch = grid[y][x], cx = x * T + T / 2, cy = TOP + y * T + T / 2;
      if (ch === '#') {
        ctx.fillStyle = '#1e3a8a';
        G.roundRect(x * T + 2, TOP + y * T + 2, T - 4, T - 4, 6); ctx.fill();
        ctx.strokeStyle = '#507de5'; ctx.lineWidth = 2; ctx.stroke();
      } else if (ch === '_') {
        ctx.fillStyle = '#f9a8d4'; ctx.fillRect(x * T + 2, TOP + y * T + T / 2 - 2, T - 4, 4);
      } else if (ch === '.') {
        ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
      } else if (ch === 'o') {
        var pulse = 6 + Math.sin(Date.now() / 150) * 1.5;
        ctx.fillStyle = '#34d399';
        ctx.beginPath(); ctx.moveTo(cx, cy - pulse); ctx.lineTo(cx + pulse, cy); ctx.lineTo(cx, cy + pulse); ctx.lineTo(cx - pulse, cy); ctx.closePath(); ctx.fill();
      }
    }
  }
  function drawPlayer() {
    var x = (player.tx + player.dir[0] * player.prog) * T + T / 2;
    var y = TOP + (player.ty + player.dir[1] * player.prog) * T + T / 2;
    var squash = 1 + Math.sin(player.mouth) * 0.06;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#a855f7';
    ctx.beginPath(); ctx.ellipse(0, 0, 10 * squash, 10 / squash, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e9d5ff'; ctx.beginPath(); ctx.arc(-3, -4, 3, 0, Math.PI * 2); ctx.fill();
    var lx = player.dir[0] * 2, ly = player.dir[1] * 2;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-3.5 + lx, -1 + ly, 3, 0, Math.PI * 2); ctx.arc(3.5 + lx, -1 + ly, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f1147';
    ctx.beginPath(); ctx.arc(-3.5 + lx * 1.6, -1 + ly * 1.6, 1.5, 0, Math.PI * 2); ctx.arc(3.5 + lx * 1.6, -1 + ly * 1.6, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawBeetle(b) {
    var x = (b.tx + b.dir[0] * b.prog) * T + T / 2;
    var y = TOP + (b.ty + b.dir[1] * b.prog) * T + T / 2;
    var scared = b.mode === 'scared';
    var flash = scared && scaredT < 1.5 && Math.floor(scaredT * 6) % 2;
    var col = scared ? (flash ? '#e5e7eb' : '#3b82f6') : b.color;
    var leg = Math.sin(Date.now() / 80 + b.id) * 2;
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 2;
    for (var i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(-6, i * 4); ctx.lineTo(-11, i * 5 + leg); ctx.moveTo(6, i * 4); ctx.lineTo(11, i * 5 - leg); ctx.stroke();
    }
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(0, 1, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 10); ctx.stroke();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.ellipse(0, -8, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = scared ? '#fff' : '#fde047';
    ctx.beginPath(); ctx.arc(-2, -8.5, 1.3, 0, Math.PI * 2); ctx.arc(2, -8.5, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = '#0b1026'; ctx.fillRect(0, 0, G.W, G.H);
    G.text('SCORE ' + score, 12, TOP / 2, 17, '#fff');
    G.text('LEVEL ' + level, G.W / 2, TOP / 2, 15, '#8ea2e8', 'center');
    for (var i = 0; i < lives; i++) {
      ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.arc(G.W - 18 - i * 22, TOP / 2, 7, 0, Math.PI * 2); ctx.fill();
    }
    drawMaze();
    if (state !== 'ready') {
      beetles.forEach(function (b) { drawBeetle(b); });
      drawPlayer();
    }
    if (state === 'playing' && pauseT > 0) G.text('READY!', G.W / 2, TOP + 11 * T + T / 2, 22, '#fde047', 'center');
    if (state === 'ready') G.overlay('Maze Dash', 'Best ' + best + ' · Press Enter or tap Start', 0, TOP, G.W, G.H - TOP);
    else if (state === 'paused') G.overlay('Paused', 'Press P to continue', 0, TOP, G.W, G.H - TOP);
    else if (state === 'over') G.overlay('Game Over', 'Score ' + score + ' · Best ' + best + ' · Enter to retry', 0, TOP, G.W, G.H - TOP);
  }

  function loop(ts) {
    if (last === undefined) last = ts;
    var dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  level = 1; score = 0; lives = 3; parse(); placeActors(); state = 'ready'; best = G.best('maze-dash');
  requestAnimationFrame(loop);
})();
