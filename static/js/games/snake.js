/* Snake: 20 x 20 grid under a 40px score bar. */
(function () {
  var G = GameUI, ctx = G.ctx;
  var N = 20, S = 24, TOP = 40;
  var DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  var snake, dir, queue, food, score, best, state, acc, last, speed;

  function reset() {
    snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
    dir = [1, 0]; queue = []; score = 0; speed = 130; acc = 0;
    placeFood(); state = 'playing';
  }
  function placeFood() {
    var free = [];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      if (!snake.some(function (p) { return p.x === x && p.y === y; })) free.push({ x: x, y: y });
    }
    food = free[Math.floor(Math.random() * free.length)];
  }

  G.onKey(function (k) {
    if (k === 'Enter') { if (state === 'paused') state = 'playing'; else if (state !== 'playing') reset(); return; }
    if (k === 'p') { if (state === 'playing') state = 'paused'; else if (state === 'paused') state = 'playing'; return; }
    var d = DIRS[k];
    if (!d) return;
    if (state === 'ready') reset();
    if (state !== 'playing') return;
    var lastDir = queue.length ? queue[queue.length - 1] : dir;
    if (d[0] === -lastDir[0] && d[1] === -lastDir[1]) return;   // no reversing into yourself
    if (d[0] === lastDir[0] && d[1] === lastDir[1]) return;
    if (queue.length < 2) queue.push(d);
  });

  G.buttons([
    { label: '◀', key: 'ArrowLeft' },
    { label: '▲', key: 'ArrowUp' },
    { label: '▼', key: 'ArrowDown' },
    { label: '▶', key: 'ArrowRight' },
    { label: 'Start', key: 'Enter', secondary: true },
    { label: 'Pause', key: 'p', secondary: true }
  ]);

  function step() {
    if (queue.length) dir = queue.shift();
    var head = { x: snake[0].x + dir[0], y: snake[0].y + dir[1] };
    var eating = head.x === food.x && head.y === food.y;
    var body = eating ? snake : snake.slice(0, -1);
    if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N ||
        body.some(function (p) { return p.x === head.x && p.y === head.y; })) {
      state = 'over'; best = G.best('snake', score); return;
    }
    snake.unshift(head);
    if (eating) {
      score += 10; speed = Math.max(60, speed - 3);
      if (snake.length === N * N) { state = 'over'; best = G.best('snake', score); return; }
      placeFood();
    } else {
      snake.pop();
    }
  }

  function draw() {
    ctx.fillStyle = '#0f1630'; ctx.fillRect(0, 0, G.W, G.H);
    G.text('SCORE ' + score, 14, TOP / 2, 18, '#fff');
    G.text('BEST ' + Math.max(best, score), G.W - 14, TOP / 2, 18, '#8ea2e8', 'right');
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#16224a' : '#192752';
      ctx.fillRect(x * S, TOP + y * S, S, S);
    }
    if (food) {
      var fx = food.x * S + S / 2, fy = TOP + food.y * S + S / 2;
      ctx.fillStyle = '#f87171';
      ctx.beginPath(); ctx.arc(fx, fy + 1, S * 0.36, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4ade80'; ctx.fillRect(fx - 1, fy - S * 0.45, 3, 6);
    }
    if (snake) {
      for (var i = snake.length - 1; i >= 0; i--) {
        var p = snake[i];
        ctx.fillStyle = i === 0 ? '#86efac' : (i % 2 ? '#22c55e' : '#16a34a');
        G.roundRect(p.x * S + 2, TOP + p.y * S + 2, S - 4, S - 4, 7); ctx.fill();
      }
      var h = snake[0], cx = h.x * S + S / 2, cy = TOP + h.y * S + S / 2;
      var ox = dir[1] !== 0 ? 5 : 0, oy = dir[0] !== 0 ? 5 : 0;
      ctx.fillStyle = '#0f1630';
      ctx.beginPath(); ctx.arc(cx + dir[0] * 4 - ox, cy + dir[1] * 4 - oy, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + dir[0] * 4 + ox, cy + dir[1] * 4 + oy, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    if (state === 'ready') G.overlay('Snake', 'Press Enter, an arrow key or tap Start', 0, TOP, G.W, G.H - TOP);
    else if (state === 'paused') G.overlay('Paused', 'Press P to continue', 0, TOP, G.W, G.H - TOP);
    else if (state === 'over') G.overlay('Game Over', 'Score ' + score + ' · Enter to play again', 0, TOP, G.W, G.H - TOP);
  }

  function loop(ts) {
    if (last === undefined) last = ts;
    var dt = Math.min(100, ts - last); last = ts;
    if (state === 'playing') {
      acc += dt;
      while (acc >= speed && state === 'playing') { acc -= speed; step(); }
    }
    draw();
    requestAnimationFrame(loop);
  }

  snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }]; dir = [1, 0];
  score = 0; best = G.best('snake'); state = 'ready';
  food = { x: 14, y: 10 };
  requestAnimationFrame(loop);
})();
