/* Solitaire (Klondike, turn one card). Click a card then a destination;
   double-click sends a card to the foundations. */
(function () {
  var G = GameUI, ctx = G.ctx, W = G.W, H = G.H;
  var CW = 84, CH = 118, GAP = 20, LEFT = 18, TOPY = 18, TABY = 160;
  var SUITS = ['♠', '♥', '♦', '♣'], RED = [false, true, true, false];
  var RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var st, sel, history, moves, startTime, won, lastClick = { t: 0, key: '' };

  function colX(i) { return LEFT + i * (CW + GAP); }

  function newGame() {
    var deck = [];
    for (var s = 0; s < 4; s++) for (var r = 1; r <= 13; r++) deck.push({ s: s, r: r, up: false });
    for (var i = deck.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
    st = { stock: [], waste: [], found: [[], [], [], []], tab: [[], [], [], [], [], [], []] };
    for (var c = 0; c < 7; c++) for (var k = 0; k <= c; k++) {
      var card = deck.pop(); card.up = (k === c); st.tab[c].push(card);
    }
    st.stock = deck;
    sel = null; history = []; moves = 0; startTime = Date.now(); won = false;
  }
  function snapshot() { history.push(JSON.stringify(st)); if (history.length > 200) history.shift(); }
  function undo() { if (history.length && !won) { st = JSON.parse(history.pop()); sel = null; moves++; } }

  // Vertical offsets for a tableau column, squeezed so tall columns still fit.
  function offsets(col) {
    var cards = st.tab[col], down = 14, up = 30, maxH = H - TABY - CH - 12;
    var need = 0;
    for (var i = 0; i < cards.length - 1; i++) need += cards[i].up ? up : down;
    var f = need > maxH ? maxH / need : 1, ys = [], y = TABY;
    for (i = 0; i < cards.length; i++) { ys.push(y); y += (cards[i].up ? up : down) * f; }
    return ys;
  }

  function canStack(card, target) {      // tableau rule
    if (!target) return card.r === 13;
    return target.up && RED[card.s] !== RED[target.s] && card.r === target.r - 1;
  }
  function canFound(card, pile) {        // foundation rule
    if (!pile.length) return card.r === 1;
    var top = pile[pile.length - 1];
    return top.s === card.s && card.r === top.r + 1;
  }
  function flipTops() {
    st.tab.forEach(function (col) { if (col.length && !col[col.length - 1].up) col[col.length - 1].up = true; });
  }
  function checkWin() {
    if (st.found.every(function (p) { return p.length === 13; })) { won = Date.now(); G.best('solitaire-wins', G.best('solitaire-wins') + 1); }
  }

  // Cards picked up from a source: {from, col, idx}
  function pick(src) {
    if (src.from === 'waste') return st.waste.slice(-1);
    if (src.from === 'found') return st.found[src.col].slice(-1);
    return st.tab[src.col].slice(src.idx);
  }
  function removeFrom(src, n) {
    if (src.from === 'waste') st.waste.splice(-n, n);
    else if (src.from === 'found') st.found[src.col].splice(-n, n);
    else st.tab[src.col].splice(src.idx, n);
  }
  function tryMove(src, dest) {
    var cards = pick(src);
    if (!cards.length) return false;
    if (dest.from === 'found') {
      if (cards.length !== 1 || !canFound(cards[0], st.found[dest.col])) return false;
      if (src.from === 'found' && src.col === dest.col) return false;
      snapshot(); removeFrom(src, 1); st.found[dest.col].push(cards[0]);
    } else if (dest.from === 'tab') {
      if (src.from === 'tab' && src.col === dest.col) return false;
      var col = st.tab[dest.col];
      if (!canStack(cards[0], col[col.length - 1])) return false;
      snapshot(); removeFrom(src, cards.length); Array.prototype.push.apply(col, cards);
    } else return false;
    flipTops(); moves++; checkWin();
    return true;
  }
  function autoFound(src) {
    var cards = pick(src);
    if (cards.length !== 1) return false;
    for (var f = 0; f < 4; f++) if (tryMove(src, { from: 'found', col: f })) return true;
    return false;
  }
  function drawStock() {
    snapshot();
    if (st.stock.length) { var c = st.stock.pop(); c.up = true; st.waste.push(c); }
    else if (st.waste.length) { st.stock = st.waste.reverse().map(function (c) { c.up = false; return c; }); st.waste = []; }
    else { history.pop(); return; }
    moves++;
  }

  function hitTest(x, y) {
    if (y >= TOPY && y <= TOPY + CH) {
      if (x >= colX(0) && x <= colX(0) + CW) return { from: 'stock' };
      if (x >= colX(1) && x <= colX(1) + CW + 28) return st.waste.length ? { from: 'waste' } : null;
      for (var f = 0; f < 4; f++) if (x >= colX(3 + f) && x <= colX(3 + f) + CW) return { from: 'found', col: f };
    }
    for (var c = 0; c < 7; c++) {
      if (x < colX(c) || x > colX(c) + CW) continue;
      var col = st.tab[c], ys = offsets(c);
      if (!col.length) return (y >= TABY && y <= TABY + CH) ? { from: 'tab', col: c, idx: 0, empty: true } : null;
      for (var i = col.length - 1; i >= 0; i--) {
        var bottom = i === col.length - 1 ? ys[i] + CH : ys[i + 1];
        if (y >= ys[i] && y <= bottom) return { from: 'tab', col: c, idx: i };
      }
    }
    return null;
  }

  G.canvas.addEventListener('click', function (e) {
    if (won) { newGame(); return; }
    var p = G.pos(e), hit = hitTest(p.x, p.y);
    var key = hit ? hit.from + (hit.col || 0) + ':' + (hit.idx || 0) : '';
    var dbl = key && key === lastClick.key && Date.now() - lastClick.t < 380;
    lastClick = { t: Date.now(), key: key };
    if (!hit) { sel = null; return; }

    if (hit.from === 'stock') { sel = null; drawStock(); return; }

    if (dbl && (hit.from === 'waste' || (hit.from === 'tab' && !hit.empty && hit.idx === st.tab[hit.col].length - 1))) {
      sel = null; autoFound(hit); return;
    }
    if (sel) {
      var dest = hit.from === 'tab' ? { from: 'tab', col: hit.col } : hit.from === 'found' ? { from: 'found', col: hit.col } : null;
      if (dest && tryMove(sel, dest)) { sel = null; return; }
    }
    // select a new source
    if (hit.from === 'tab') {
      if (hit.empty) { sel = null; return; }
      var card = st.tab[hit.col][hit.idx];
      if (!card.up) {
        if (hit.idx === st.tab[hit.col].length - 1) { snapshot(); card.up = true; moves++; }
        sel = null; return;
      }
      sel = { from: 'tab', col: hit.col, idx: hit.idx };
    } else if (hit.from === 'waste') sel = { from: 'waste' };
    else if (hit.from === 'found') sel = st.found[hit.col].length ? { from: 'found', col: hit.col } : null;
  });

  G.onKey(function (k) {
    if (k === 'u') undo();
    else if (k === 'n') newGame();
  });
  G.buttons([
    { label: '↶ Undo', key: 'u', secondary: true },
    { label: 'New Game', key: 'n' }
  ]);

  function cardFace(c, x, y, highlight) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
    G.roundRect(x, y, CW, CH, 8); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();
    ctx.lineWidth = highlight ? 3 : 1; ctx.strokeStyle = highlight ? '#facc15' : '#cbd5e1';
    G.roundRect(x, y, CW, CH, 8); ctx.stroke();
    var color = RED[c.s] ? '#dc2626' : '#111827';
    ctx.fillStyle = color; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.font = 'bold 17px "Segoe UI", Arial, sans-serif';
    ctx.fillText(RANKS[c.r], x + 7, y + 6);
    ctx.font = '16px "Segoe UI Symbol", "Segoe UI", Arial, sans-serif';
    ctx.fillText(SUITS[c.s], x + 7, y + 25);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (c.r > 10) {
      ctx.font = 'bold 30px Georgia, serif'; ctx.fillText(RANKS[c.r], x + CW / 2, y + CH / 2 - 8);
      ctx.font = '22px "Segoe UI Symbol", "Segoe UI", Arial, sans-serif'; ctx.fillText(SUITS[c.s], x + CW / 2, y + CH / 2 + 22);
    } else {
      ctx.font = '40px "Segoe UI Symbol", "Segoe UI", Arial, sans-serif'; ctx.fillText(SUITS[c.s], x + CW / 2, y + CH / 2 + 6);
    }
  }
  function cardBack(x, y) {
    G.roundRect(x, y, CW, CH, 8); ctx.fillStyle = '#3a5fc0'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; G.roundRect(x + 5, y + 5, CW - 10, CH - 10, 6); ctx.stroke();
    ctx.save(); G.roundRect(x + 5, y + 5, CW - 10, CH - 10, 6); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
    for (var i = -CH; i < CW + CH; i += 10) { ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i + CH, y + CH); ctx.stroke(); }
    ctx.restore();
  }
  function slot(x, y, label) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
    G.roundRect(x, y, CW, CH, 8); ctx.stroke(); ctx.setLineDash([]);
    if (label) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = '30px "Segoe UI Symbol", "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + CW / 2, y + CH / 2);
    }
  }
  function isSel(from, col, idx) {
    if (!sel || sel.from !== from) return false;
    if (from === 'waste') return true;
    if (from === 'found') return sel.col === col;
    return sel.col === col && idx >= sel.idx;
  }

  function draw() {
    var grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#15803d'); grd.addColorStop(1, '#0f5f2e');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);

    // stock
    if (st.stock.length) cardBack(colX(0), TOPY); else slot(colX(0), TOPY, '↻');
    // waste (show up to 3 fanned)
    if (st.waste.length) {
      var show = st.waste.slice(-3);
      show.forEach(function (c, i) {
        var top = i === show.length - 1;
        cardFace(c, colX(1) + i * 14, TOPY, top && isSel('waste'));
      });
    } else slot(colX(1), TOPY);
    // foundations
    for (var f = 0; f < 4; f++) {
      var pile = st.found[f];
      if (pile.length) cardFace(pile[pile.length - 1], colX(3 + f), TOPY, isSel('found', f));
      else slot(colX(3 + f), TOPY, 'A');
    }
    // tableau
    for (var c = 0; c < 7; c++) {
      var col = st.tab[c], ys = offsets(c);
      if (!col.length) slot(colX(c), TABY, 'K');
      col.forEach(function (card, i) {
        if (card.up) cardFace(card, colX(c), ys[i], isSel('tab', c, i));
        else cardBack(colX(c), ys[i]);
      });
    }
    var secs = Math.floor(((won ? won : Date.now()) - startTime) / 1000);
    G.text('Moves ' + moves + '   ·   Time ' + Math.floor(secs / 60) + ':' + ('0' + secs % 60).slice(-2),
      colX(2) + CW / 2, TOPY + CH + 18, 14, 'rgba(255,255,255,0.85)', 'center', 'normal');
    if (won) G.overlay('You won!', moves + ' moves · Click to play again');
  }

  function loop() { draw(); requestAnimationFrame(loop); }
  newGame();
  requestAnimationFrame(loop);
})();
