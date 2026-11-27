// Rotating pictures at the top of the homepage (managed in Admin > Slideshow).
// The first slide is already visible in the HTML, so everything still works
// as a normal static picture if this script doesn't run.
(function () {
  var root = document.querySelector('[data-hero-slider]');
  if (!root) return;
  var slides = Array.prototype.slice.call(root.querySelectorAll('[data-hero-slide]'));
  if (slides.length < 2) return;
  var dots = Array.prototype.slice.call(root.querySelectorAll('[data-hero-dot]'));
  var interval = parseInt(root.getAttribute('data-interval'), 10);
  if (!interval || interval < 2000) interval = 5000;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var current = 0;
  var timer = null;
  var paused = false;

  // Slides that link somewhere should only be tabbable while visible.
  function sync() {
    slides.forEach(function (slide, i) {
      var active = i === current;
      slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-hidden', active ? 'false' : 'true');
      var link = slide.querySelector('a');
      if (link) link.setAttribute('tabindex', active ? '0' : '-1');
    });
    dots.forEach(function (dot, i) {
      dot.classList.toggle('is-active', i === current);
      dot.setAttribute('aria-current', i === current ? 'true' : 'false');
    });
  }

  function show(index) {
    current = (index + slides.length) % slides.length;
    sync();
  }

  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  function start() {
    stop();
    if (reduceMotion || paused || document.hidden) return;
    timer = setInterval(function () { show(current + 1); }, interval);
  }

  function go(index) { show(index); start(); }

  var prev = root.querySelector('[data-hero-prev]');
  var next = root.querySelector('[data-hero-next]');
  if (prev) prev.addEventListener('click', function () { go(current - 1); });
  if (next) next.addEventListener('click', function () { go(current + 1); });
  dots.forEach(function (dot) {
    dot.addEventListener('click', function () {
      go(parseInt(dot.getAttribute('data-hero-dot'), 10));
    });
  });

  // Pause while the pointer or keyboard focus is on the picture.
  root.addEventListener('mouseenter', function () { paused = true; stop(); });
  root.addEventListener('mouseleave', function () { paused = false; start(); });
  root.addEventListener('focusin', function () { paused = true; stop(); });
  root.addEventListener('focusout', function () { paused = false; start(); });
  document.addEventListener('visibilitychange', start);

  // Swipe on touch screens.
  var startX = null;
  root.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; }, { passive: true });
  root.addEventListener('touchend', function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX;
    startX = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? current + 1 : current - 1);
  });

  // Arrow keys when the slideshow has focus.
  root.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { go(current - 1); }
    else if (e.key === 'ArrowRight') { go(current + 1); }
  });

  sync();
  start();
})();
