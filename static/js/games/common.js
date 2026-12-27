/* Shared helpers for the games in static/js/games/.
   Gives every game: the canvas + 2D context, keyboard handling (held keys
   and key presses), on-screen buttons for touch screens, canvas-relative
   mouse positions, best-score storage and a few drawing helpers. */
(function () {
  var canvas = document.getElementById('game-canvas');
  var ctx = canvas.getContext('2d');
  var handlers = [];
  var held = {};
  var GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Spacebar'];

  function norm(key) {
    if (key === 'Spacebar') return ' ';
    return key.length === 1 ? key.toLowerCase() : key;
  }

  function press(key) {
    for (var i = 0; i < handlers.length; i++) handlers[i](key);
  }

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    var key = norm(e.key);
    if (GAME_KEYS.indexOf(e.key) !== -1) e.preventDefault();   // stop arrows/space scrolling the page
    held[key] = true;
    press(key);
  });
  document.addEventListener('keyup', function (e) { held[norm(e.key)] = false; });
  window.addEventListener('blur', function () { held = {}; GameUI.held = held; });

  var GameUI = {
    canvas: canvas,
    ctx: ctx,
    W: canvas.width,
    H: canvas.height,
    held: held,

    isHeld: function (key) { return !!held[key]; },

    /* fn(key) is called for each key press (keyboard or on-screen button). */
    onKey: function (fn) { handlers.push(fn); },

    /* Adds on-screen buttons. Each item: {label, key, hold?, repeat?, secondary?}
       hold:   key counts as held while the button is pressed (e.g. ship movement)
       repeat: key press repeats while held (e.g. moving a brick) */
    buttons: function (list) {
      var bar = document.getElementById('game-controls');
      list.forEach(function (b) {
        var el = document.createElement('button');
        el.type = 'button';
        el.textContent = b.label;
        if (b.secondary) el.className = 'secondary';
        var timer = null;
        function down(e) {
          e.preventDefault();
          el.classList.add('is-down');
          if (b.hold) held[b.key] = true;
          press(b.key);
          if (b.repeat) {
            clearInterval(timer);
            timer = setInterval(function () { press(b.key); }, 110);
          }
          canvas.focus({ preventScroll: true });
        }
        function up() {
          el.classList.remove('is-down');
          if (b.hold) held[b.key] = false;
          clearInterval(timer);
        }
        el.addEventListener('pointerdown', down);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointerleave', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        bar.appendChild(el);
      });
    },

    /* Mouse/touch event -> canvas coordinates (canvas may be scaled by CSS). */
    pos: function (e) {
      var r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height)
      };
    },

    /* Best score kept in this browser. best(name) reads, best(name, score) saves if higher. */
    best: function (name, score) {
      var k = 'rgc-game-best-' + name, cur = 0;
      try { cur = parseInt(localStorage.getItem(k), 10) || 0; } catch (e) { cur = 0; }
      if (score !== undefined && score > cur) {
        cur = score;
        try { localStorage.setItem(k, String(score)); } catch (e) { /* storage blocked */ }
      }
      return cur;
    },

    roundRect: function (x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    },

    /* Dimmed panel with a title and a smaller line under it. */
    overlay: function (title, sub, x, y, w, h) {
      x = x || 0; y = y || 0; w = w || canvas.width; h = h || canvas.height;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 32, 0.72)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 34px Poppins, "Segoe UI", sans-serif';
      ctx.fillText(title, x + w / 2, y + h / 2 - 18);
      if (sub) {
        ctx.font = '16px "Open Sans", "Segoe UI", sans-serif';
        ctx.fillStyle = '#cfd8ff';
        ctx.fillText(sub, x + w / 2, y + h / 2 + 22);
      }
      ctx.restore();
    },

    text: function (str, x, y, size, color, align, weight) {
      ctx.save();
      ctx.font = (weight || 'bold') + ' ' + size + 'px Poppins, "Segoe UI", sans-serif';
      ctx.fillStyle = color || '#fff';
      ctx.textAlign = align || 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(str, x, y);
      ctx.restore();
    }
  };

  // Clicking the canvas gives it keyboard focus without scrolling.
  canvas.addEventListener('pointerdown', function () { canvas.focus({ preventScroll: true }); });

  window.GameUI = GameUI;
})();
