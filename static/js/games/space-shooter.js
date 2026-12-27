/* Space Shooter: waves of alien drones sweep side to side and step down. */
(function () {
  var G = GameUI, ctx = G.ctx, W = G.W, H = G.H;
  var player, bullets, enemyShots, enemies, particles, stars, score, lives, wave, state, last;
  var formDir, formSpeed, fireCooldown, enemyFireTimer, invuln, waveBanner, best;
  var ENEMY_COLORS = ['#f472b6', '#a78bfa', '#38bdf8', '#4ade80'];

  stars = [];
  for (var i = 0; i < 80; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.6 + 0.4, v: Math.random() * 40 + 20 });

  function reset() {
    player = { x: W / 2, y: H - 60, w: 40, h: 30 };
    score = 0; lives = 3; wave = 0; particles = [];
    startWave();
    state = 'playing';
  }
  function startWave() {
    wave++;
    bullets = []; enemyShots = []; enemies = [];
    var cols = 8, rows = Math.min(5, 3 + Math.floor(wave / 2));
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      enemies.push({ x: 60 + c * 50, y: 70 + r * 42, w: 32, h: 24, row: r, alive: true, phase: Math.random() * 6 });
    }
    formDir = 1; formSpeed = 30 + wave * 8;
    fireCooldown = 0; enemyFireTimer = 1.2; invuln = 1.5; waveBanner = 1.6;
  }
  function burst(x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = Math.random() * 160 + 40;
      particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + Math.random() * 0.4, color: color });
    }
  }
  function hit(a, b) {
    return Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;
  }

  G.onKey(function (k) {
    if (k === 'Enter') { if (state === 'paused') state = 'playing'; else if (state !== 'playing') reset(); return; }
    if (k === 'p') { if (state === 'playing') state = 'paused'; else if (state === 'paused') state = 'playing'; return; }
    if (state === 'ready' && k === ' ') reset();
  });

  G.buttons([
    { label: '◀', key: 'ArrowLeft', hold: true },
    { label: 'Fire', key: ' ', hold: true },
    { label: '▶', key: 'ArrowRight', hold: true },
    { label: 'Start', key: 'Enter', secondary: true },
    { label: 'Pause', key: 'p', secondary: true }
  ]);

  function update(dt) {
    stars.forEach(function (s) { s.y += s.v * dt; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } });
    particles.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
    particles = particles.filter(function (p) { return p.life > 0; });
    if (state !== 'playing') return;

    waveBanner = Math.max(0, waveBanner - dt);
    invuln = Math.max(0, invuln - dt);
    var left = G.isHeld('ArrowLeft') || G.isHeld('a'), right = G.isHeld('ArrowRight') || G.isHeld('d');
    if (left) player.x -= 300 * dt;
    if (right) player.x += 300 * dt;
    player.x = Math.max(24, Math.min(W - 24, player.x));

    fireCooldown -= dt;
    if (G.isHeld(' ') && fireCooldown <= 0) {
      bullets.push({ x: player.x, y: player.y - 18, w: 4, h: 14 });
      fireCooldown = 0.28;
    }
    bullets.forEach(function (b) { b.y -= 520 * dt; });
    bullets = bullets.filter(function (b) { return b.y > -20; });

    // formation movement
    var alive = enemies.filter(function (e) { return e.alive; });
    var speed = formSpeed * (1 + (1 - alive.length / enemies.length) * 1.6);
    var minX = Infinity, maxX = -Infinity;
    alive.forEach(function (e) { e.x += formDir * speed * dt; e.phase += dt * 4; minX = Math.min(minX, e.x); maxX = Math.max(maxX, e.x); });
    if ((formDir > 0 && maxX > W - 24) || (formDir < 0 && minX < 24)) {
      formDir *= -1;
      alive.forEach(function (e) { e.y += 18; e.x += formDir * 4; });
    }

    // enemy fire from the lowest drone in a random column
    enemyFireTimer -= dt;
    if (enemyFireTimer <= 0 && alive.length) {
      var shooter = alive[Math.floor(Math.random() * alive.length)];
      alive.forEach(function (e) { if (Math.abs(e.x - shooter.x) < 10 && e.y > shooter.y) shooter = e; });
      enemyShots.push({ x: shooter.x, y: shooter.y + 14, w: 6, h: 12 });
      enemyFireTimer = Math.max(0.35, 1.3 - wave * 0.1) * (0.6 + Math.random() * 0.8);
    }
    enemyShots.forEach(function (s) { s.y += (200 + wave * 15) * dt; });
    enemyShots = enemyShots.filter(function (s) { return s.y < H + 20; });

    // collisions
    bullets.forEach(function (b) {
      alive.forEach(function (e) {
        if (e.alive && !b.dead && hit(b, e)) {
          e.alive = false; b.dead = true;
          score += (4 - Math.min(3, e.row)) * 10 * wave;
          burst(e.x, e.y, ENEMY_COLORS[e.row % 4], 14);
        }
      });
    });
    bullets = bullets.filter(function (b) { return !b.dead; });

    var hurt = false;
    if (invuln <= 0) {
      enemyShots.forEach(function (s) { if (!s.dead && hit(s, player)) { s.dead = true; hurt = true; } });
    }
    enemyShots = enemyShots.filter(function (s) { return !s.dead; });
    alive.forEach(function (e) { if (e.alive && e.y + 12 >= player.y - 15) { lives = 0; hurt = true; } });
    if (hurt) {
      lives = Math.max(0, lives - 1); invuln = 2;
      burst(player.x, player.y, '#facc15', 26);
      if (lives === 0) { state = 'over'; best = G.best('space-shooter', score); }
    }
    if (state === 'playing' && !enemies.some(function (e) { return e.alive; })) startWave();
  }

  function drawShip(x, y) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#60a5fa';
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(18, 14); ctx.lineTo(6, 9); ctx.lineTo(0, 14); ctx.lineTo(-6, 9); ctx.lineTo(-18, 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.ellipse(0, -2, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb923c'; ctx.fillRect(-3, 14, 6, 4 + Math.random() * 5);
    ctx.restore();
  }
  function drawDrone(e) {
    ctx.save(); ctx.translate(e.x, e.y);
    var col = ENEMY_COLORS[e.row % 4], wob = Math.sin(e.phase) * 3;
    ctx.fillStyle = col;
    ctx.beginPath();
    for (var i = 0; i < 6; i++) {
      var a = Math.PI / 6 + i * Math.PI / 3;
      ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 10);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-17, 6 + wob); ctx.moveTo(12, 0); ctx.lineTo(17, 6 - wob); ctx.stroke();
    ctx.fillStyle = '#0f1630'; ctx.beginPath(); ctx.arc(0, -1, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(1, -2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = '#070b1d'; ctx.fillRect(0, 0, W, H);
    stars.forEach(function (s) { ctx.fillStyle = 'rgba(255,255,255,' + (0.3 + s.s / 3) + ')'; ctx.fillRect(s.x, s.y, s.s, s.s); });
    if (enemies) enemies.forEach(function (e) { if (e.alive) drawDrone(e); });
    ctx.fillStyle = '#fde047';
    if (bullets) bullets.forEach(function (b) { ctx.fillRect(b.x - 2, b.y - 7, 4, 14); });
    ctx.fillStyle = '#f87171';
    if (enemyShots) enemyShots.forEach(function (s) { G.roundRect(s.x - 3, s.y - 6, 6, 12, 3); ctx.fill(); });
    var blink = invuln > 0 && Math.floor(invuln * 10) % 2;
    if (player && state !== 'ready' && lives > 0 && !blink) drawShip(player.x, player.y);
    particles.forEach(function (p) { ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 3, 3); });
    ctx.globalAlpha = 1;

    G.text('SCORE ' + (score || 0), 14, 22, 17, '#fff');
    G.text('BEST ' + Math.max(best, score || 0), W / 2, 22, 15, '#8ea2e8', 'center');
    for (var i = 0; i < (lives || 0); i++) {
      ctx.save(); ctx.translate(W - 22 - i * 26, 22); ctx.scale(0.55, 0.55);
      ctx.fillStyle = '#60a5fa'; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(18, 14); ctx.lineTo(0, 8); ctx.lineTo(-18, 14); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (state === 'playing' && waveBanner > 0) G.text('WAVE ' + wave, W / 2, H / 2, 36, 'rgba(255,255,255,' + Math.min(1, waveBanner) + ')', 'center');
    if (state === 'ready') G.overlay('Space Shooter', 'Press Enter or tap Start');
    else if (state === 'paused') G.overlay('Paused', 'Press P to continue');
    else if (state === 'over') G.overlay('Game Over', 'Score ' + score + ' · Enter to play again');
  }

  function loop(ts) {
    if (last === undefined) last = ts;
    var dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  state = 'ready'; score = 0; lives = 3; particles = []; best = G.best('space-shooter');
  requestAnimationFrame(loop);
})();
