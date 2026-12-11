/* Pitchentic runtime — interactive, 60fps HTML presentations.
 *
 *   <html data-pe-format="desktop|mobile">
 *   <main class="pe-deck" data-pe-transition="slide">
 *     <section class="pe-slide" data-pe-title="Problem" data-pe-transition="morph"> … </section>
 *   </main>
 *   <script src="runtime/pitchentic.js"></script>
 *
 * Motion is done with the Web Animations API and the View Transitions API,
 * animating transform and opacity only, so the compositor runs it at the
 * display's frame rate. No dependencies, works from file://.
 *
 * Every attribute and class is documented in references/runtime-api.md.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var deck = document.querySelector('.pe-deck');
  if (!deck) return;

  // ------------------------------------------------------------------ setup

  var FORMAT = root.getAttribute('data-pe-format') === 'mobile' ? 'mobile' : 'desktop';
  root.setAttribute('data-pe-format', FORMAT);
  var W = FORMAT === 'mobile' ? 1080 : 1920;
  var H = FORMAT === 'mobile' ? 1920 : 1080;

  var hash = parseHash();
  var STATIC = hash.flags.static !== undefined;
  var PRESENTER = hash.flags.presenter !== undefined;
  var REDUCED = !hash.flags.motion && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var HAS_WAAPI = typeof Element.prototype.animate === 'function';
  var ANIMATE = !STATIC && HAS_WAAPI;

  var EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';         // expo-out: fast start, long soft landing
  var EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
  var SPRING = springEasing(190, 17);                  // a little overshoot, for "pop"
  var SPRING_SOFT = springEasing(120, 18);

  var slides = Array.prototype.slice.call(deck.children).filter(function (el) {
    return el.classList && el.classList.contains('pe-slide');
  });
  var N = slides.length;
  if (!N) return;

  var viewport, chrome, slideInfo;
  var state = { index: -1, step: 0, busy: null, overview: false, sel: 0, scale: 1 };

  // --------------------------------------------------------------- layout

  function fit() {
    var vw = viewport.clientWidth || window.innerWidth;
    var vh = viewport.clientHeight || window.innerHeight;
    var s = Math.min(vw / W, vh / H);
    if (STATIC && Math.abs(vw - W) < 2 && Math.abs(vh - H) < 2) s = 1;
    state.scale = s;
    deck.style.transform = 'translate(-50%, -50%) scale(' + s + ')';
    if (state.overview) layoutOverview();
  }

  // ------------------------------------------------------------ analysis

  function analyseSlide(slide) {
    var builds = Array.prototype.slice.call(slide.querySelectorAll('[data-pe-build]'));
    var steps = builds.reduce(function (m, el) { return Math.max(m, parseInt(el.getAttribute('data-pe-build'), 10) || 1); }, 0);
    return { steps: steps };
  }

  function buildStepOf(el, slide) {
    var node = el;
    while (node && node !== slide) {
      if (node.hasAttribute && node.hasAttribute('data-pe-build')) return parseInt(node.getAttribute('data-pe-build'), 10) || 1;
      node = node.parentNode;
    }
    return 0;
  }

  // Elements that animate in when `step` is revealed on `slide`, with their delays.
  function groupFor(slide, step) {
    var list = [];
    var nodes = slide.querySelectorAll('[data-pe-enter], [data-pe-build], [data-pe-count], [data-pe-draw]');
    Array.prototype.forEach.call(nodes, function (el) {
      if (buildStepOf(el, slide) !== step) return;
      list.push(el);
    });
    return list;
  }

  function staggerDelay(el, slide) {
    var node = el.parentNode;
    while (node && node !== slide.parentNode) {
      if (node.hasAttribute && node.hasAttribute('data-pe-stagger')) {
        var gap = parseFloat(node.getAttribute('data-pe-stagger')) || 80;
        var items = Array.prototype.filter.call(node.querySelectorAll('[data-pe-enter]'), function (c) {
          return closestStagger(c, slide) === node;
        });
        var i = items.indexOf(el);
        return i < 0 ? 0 : i * gap;
      }
      node = node.parentNode;
    }
    return 0;
  }

  function closestStagger(el, slide) {
    var node = el.parentNode;
    while (node && node !== slide.parentNode) {
      if (node.hasAttribute && node.hasAttribute('data-pe-stagger')) return node;
      node = node.parentNode;
    }
    return null;
  }

  // ---------------------------------------------------------- navigation

  function next() {
    if (state.overview) return;
    var info = slideInfo[state.index];
    if (state.step < info.steps) { revealStep(state.index, state.step + 1, true); return; }
    if (state.index < N - 1) goTo(state.index + 1, { dir: 1 });
    else bump(1);
  }

  function prev() {
    if (state.overview) return;
    if (state.step > 0) { hideStep(state.index, state.step); state.step -= 1; sync(); return; }
    if (state.index > 0) goTo(state.index - 1, { dir: -1, step: 'all' });
    else bump(-1);
  }

  function goTo(target, opts) {
    opts = opts || {};
    target = clamp(target, 0, N - 1);
    var from = state.index >= 0 ? slides[state.index] : null;
    var to = slides[target];
    if (state.busy) state.busy.finish();
    if (from === to) {
      if (opts.step === 'all') revealAll(target);
      return;
    }
    var dir = opts.dir || (target > state.index ? 1 : -1);
    var type = transitionType(to, from, dir);
    var stepAll = opts.step === 'all';

    preloadAround(target);
    resetSlide(to);
    state.index = target;
    state.step = 0;

    var arrive = function () {
      if (stepAll) revealAll(target);
      else if (typeof opts.step === 'number' && opts.step > 0) {
        revealStep(target, 0, false);
        for (var s = 1; s <= opts.step; s++) revealStep(target, s, false);
      } else revealStep(target, 0, ANIMATE && !opts.instant && !REDUCED ? 'enter' : false);
      startLive(to);
    };

    if (!from || opts.instant || !ANIMATE) {
      if (from) { from.classList.remove('is-active'); stopLive(from); }
      to.classList.add('is-active');
      arrive();
    } else {
      runTransition(from, to, dir, REDUCED ? 'fade' : type, arrive);
    }
    sync();
  }

  function transitionType(to, from, dir) {
    // Going back uses the transition of the slide being left, reversed.
    var source = dir < 0 && from ? from : to;
    return source.getAttribute('data-pe-transition') || deck.getAttribute('data-pe-transition') || (FORMAT === 'mobile' ? 'rise' : 'slide');
  }

  function bump(dir) {
    if (!ANIMATE || REDUCED) return;
    var el = slides[state.index];
    var axis = FORMAT === 'mobile' ? 'Y' : 'X';
    el.animate([{ transform: 'none' }, { transform: 'translate' + axis + '(' + (-dir * 26) + 'px)' }, { transform: 'none' }],
      { duration: 420, easing: EASE_IN_OUT });
  }

  // ---------------------------------------------------------- transitions

  function transitionFrames(type, dir) {
    var ax = FORMAT === 'mobile' ? 'Y' : 'X';
    switch (type) {
      case 'fade':
        return { out: [{ opacity: 1 }, { opacity: 0 }], in: [{ opacity: 0 }, { opacity: 1 }], duration: 520, easing: EASE_IN_OUT };
      case 'zoom':
        return {
          out: [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(' + (dir > 0 ? 1.12 : 0.9) + ')' }],
          in: [{ opacity: 0, transform: 'scale(' + (dir > 0 ? 0.9 : 1.12) + ')' }, { opacity: 1, transform: 'scale(1)' }],
          duration: 760, easing: EASE,
        };
      case 'rise': ax = 'Y'; // falls through: a vertical push
      case 'slide':
      default:
        return {
          out: [
            { transform: 'translate' + ax + '(0) scale(1)', opacity: 1 },
            { transform: 'translate' + ax + '(' + (-dir * 30) + '%) scale(0.92)', opacity: 0.2 },
          ],
          in: [
            { transform: 'translate' + ax + '(' + (dir * 100) + '%)', opacity: 1 },
            { transform: 'translate' + ax + '(0)', opacity: 1 },
          ],
          duration: 820, easing: EASE,
        };
    }
  }

  function runTransition(from, to, dir, type, arrive) {
    if (type === 'none') {
      from.classList.remove('is-active'); stopLive(from); to.classList.add('is-active'); arrive(); return;
    }
    if (type === 'morph') {
      if (document.startViewTransition) { morphTransition(from, to, arrive); return; }
      type = 'fade';
    }
    var f = transitionFrames(type, dir);
    from.classList.remove('is-active');
    from.classList.add('is-leaving', 'is-animating');
    to.classList.add('is-active', 'is-animating');
    var a = from.animate(f.out, { duration: f.duration, easing: f.easing, fill: 'both' });
    var b = to.animate(f.in, { duration: f.duration, easing: f.easing, fill: 'both' });
    // Content starts arriving while the slide is still settling.
    var enterTimer = setTimeout(function () { if (!slideHasArrived(to)) arrive(); }, f.duration * 0.28);
    var done = false;
    var finish = function () {
      if (done) return; done = true;
      clearTimeout(enterTimer);
      if (!slideHasArrived(to)) arrive();
      a.finish(); b.finish();
    };
    state.busy = { finish: finish };
    Promise.all([a.finished, b.finished]).then(function () {
      if (!done) { done = true; clearTimeout(enterTimer); if (!slideHasArrived(to)) arrive(); }
      a.cancel(); b.cancel();
      from.classList.remove('is-leaving', 'is-animating');
      to.classList.remove('is-animating');
      stopLive(from);
      resetSlide(from, true);
      if (state.busy && state.busy.finish === finish) state.busy = null;
    }).catch(function () {});
  }

  function slideHasArrived(slide) { return slide.hasAttribute('data-pe-arrived'); }

  // Shared-element "magic move": elements with the same data-pe-morph key on
  // both slides glide from one position and size to the other.
  function morphTransition(from, to, arrive) {
    var keys = {};
    Array.prototype.forEach.call(from.querySelectorAll('[data-pe-morph]'), function (el) { keys[el.getAttribute('data-pe-morph')] = el; });
    var pairs = [];
    Array.prototype.forEach.call(to.querySelectorAll('[data-pe-morph]'), function (el) {
      var k = el.getAttribute('data-pe-morph');
      if (keys[k]) pairs.push([keys[k], el, 'pe-m-' + k.replace(/[^a-zA-Z0-9_-]/g, '_')]);
    });
    pairs.forEach(function (p) { p[0].style.viewTransitionName = p[2]; });
    root.classList.add('pe-morphing');
    var vt = document.startViewTransition(function () {
      pairs.forEach(function (p) { p[0].style.viewTransitionName = ''; p[1].style.viewTransitionName = p[2]; p[1].classList.add('pe-in'); });
      from.classList.remove('is-active');
      stopLive(from);
      to.classList.add('is-active');
      // Morphed elements are already in place; everything else enters as usual.
      arrive();
    });
    var finish = function () { try { vt.skipTransition(); } catch (e) {} };
    state.busy = { finish: finish };
    vt.finished.then(function () {
      pairs.forEach(function (p) { p[1].style.viewTransitionName = ''; });
      root.classList.remove('pe-morphing');
      resetSlide(from, true);
      if (state.busy && state.busy.finish === finish) state.busy = null;
    }).catch(function () {});
  }

  // View transition timing: long, soft, and the same easing as everything else.
  (function () {
    var css = document.createElement('style');
    css.textContent =
      '::view-transition-group(*){animation-duration:.78s;animation-timing-function:' + EASE + '}' +
      '::view-transition-old(root),::view-transition-new(root){animation-duration:.5s}' +
      '.pe-morphing .pe-progress > i{transition:none}';
    document.head.appendChild(css);
  })();

  // ------------------------------------------------------- enter & builds

  function revealStep(index, step, animate) {
    var slide = slides[index];
    slide.setAttribute('data-pe-arrived', '');
    if (step > 0) state.step = step;
    var els = groupFor(slide, step);
    var base = animate === 'enter' ? 60 : 0;
    els.forEach(function (el) {
      if (el.hasAttribute('data-pe-build') && buildStepOf(el, slide) === step) el.classList.add('pe-built');
      var delay = base + (parseFloat(el.getAttribute('data-pe-delay')) || 0) + staggerDelay(el, slide);
      if (el.hasAttribute('data-pe-enter') || (el.hasAttribute('data-pe-build') && !el.hasAttribute('data-pe-count') && !el.hasAttribute('data-pe-draw'))) {
        if (el.classList.contains('pe-in') && !animate) return;
        el.classList.add('pe-in');
        var morphed = el.hasAttribute('data-pe-morph') && root.classList.contains('pe-morphing');
        if (animate && ANIMATE && !morphed) enter(el, el.getAttribute('data-pe-enter') || 'rise', delay);
      }
      if (el.hasAttribute('data-pe-count')) {
        if (animate && ANIMATE && !REDUCED) countUp(el, delay + 120); else setCounter(el, 1);
      }
      if (el.hasAttribute('data-pe-draw')) {
        if (animate && ANIMATE && !REDUCED) draw(el, delay + 80); else undraw(el, false);
      }
    });
    if (step > 0) sync();
  }

  function revealAll(index) {
    var info = slideInfo[index];
    for (var s = 0; s <= info.steps; s++) revealStep(index, s, false);
    state.step = info.steps;
    sync();
  }

  function hideStep(index, step) {
    var slide = slides[index];
    groupFor(slide, step).forEach(function (el) {
      cancelAnims(el);
      if (el.hasAttribute('data-pe-build')) el.classList.remove('pe-built');
      el.classList.remove('pe-in');
      if (el.hasAttribute('data-pe-count')) setCounter(el, 0);
      if (el.hasAttribute('data-pe-draw')) undraw(el, true);
    });
  }

  function resetSlide(slide, deferred) {
    if (slide.classList.contains('is-active') && deferred) return;
    slide.removeAttribute('data-pe-arrived');
    Array.prototype.forEach.call(slide.querySelectorAll('.pe-in, .pe-built'), function (el) {
      cancelAnims(el);
      el.classList.remove('pe-in', 'pe-built');
    });
    Array.prototype.forEach.call(slide.querySelectorAll('[data-pe-count]'), function (el) { setCounter(el, 0); });
    Array.prototype.forEach.call(slide.querySelectorAll('[data-pe-draw]'), function (el) { undraw(el, true); });
  }

  function cancelAnims(el) {
    if (el._peAnims) { el._peAnims.forEach(function (a) { a.cancel(); }); el._peAnims = null; }
  }

  // Each preset is from/to transform lists of the same shape, composed with
  // the element's own transform so a tilted device stays tilted.
  var PRESETS = {
    fade: { t: ['', ''] },
    rise: { t: ['translate3d(0,56px,0)', 'translate3d(0,0,0)'] },
    drop: { t: ['translate3d(0,-56px,0)', 'translate3d(0,0,0)'] },
    left: { t: ['translate3d(-80px,0,0)', 'translate3d(0,0,0)'] },
    right: { t: ['translate3d(80px,0,0)', 'translate3d(0,0,0)'] },
    scale: { t: ['scale(0.86)', 'scale(1)'] },
    pop: { t: ['scale(0.5)', 'scale(1)'], easing: 'spring' },
    blur: { t: ['scale(1.06)', 'scale(1)'], filter: true },
    tilt: { t: ['perspective(1400px) rotateX(28deg) translate3d(0,90px,0)', 'perspective(1400px) rotateX(0deg) translate3d(0,0,0)'], easing: 'soft' },
    float: { t: ['translate3d(0,140px,0) rotate(6deg)', 'translate3d(0,0,0) rotate(0deg)'], easing: 'soft', duration: 1300 },
    'grow-y': { t: ['scaleY(0)', 'scaleY(1)'], noFade: true, duration: 1100 },
    'grow-x': { t: ['scaleX(0)', 'scaleX(1)'], noFade: true, duration: 1100 },
    mask: { clip: true },
    none: null,
  };

  function enter(el, name, delay) {
    var p = PRESETS[name] || PRESETS.rise;
    if (!p) return;
    cancelAnims(el);
    var dur = parseFloat(el.getAttribute('data-pe-duration')) || p.duration || 900;
    var easing = p.easing === 'spring' ? SPRING.easing : p.easing === 'soft' ? SPRING_SOFT.easing : EASE;
    if (p.easing === 'spring') dur = Math.max(dur, SPRING.duration);
    if (p.easing === 'soft') dur = Math.max(dur, SPRING_SOFT.duration);
    var anims = [];
    if (p.clip) {
      anims.push(el.animate([
        { clipPath: 'inset(0 0 100% 0)', transform: 'translate3d(0,30px,0)' },
        { clipPath: 'inset(0 0 0% 0)', transform: 'translate3d(0,0,0)' },
      ], { duration: dur, delay: delay, easing: EASE, fill: 'backwards' }));
    } else {
      var base = getComputedStyle(el).transform;
      base = base && base !== 'none' ? ' ' + base : '';
      var from = {}, to = {};
      if (p.t[0] || base) { from.transform = (p.t[0] || 'translate3d(0,0,0)') + base; to.transform = (p.t[1] || 'translate3d(0,0,0)') + base; }
      if (p.filter) { from.filter = 'blur(18px)'; to.filter = 'blur(0px)'; }
      if (!p.noFade) {
        // Opacity settles faster than motion so things never look washed out.
        anims.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.min(dur, 600), delay: delay, easing: 'ease-out', fill: 'backwards' }));
      }
      if (from.transform || from.filter) anims.push(el.animate([from, to], { duration: dur, delay: delay, easing: easing, fill: 'backwards' }));
    }
    el._peAnims = anims;
  }

  // --------------------------------------------------- counters & charts

  function setCounter(el, t) {
    var target = parseFloat(el.getAttribute('data-pe-count'));
    if (isNaN(target)) return;
    var from = parseFloat(el.getAttribute('data-pe-from')) || 0;
    el.textContent = formatNumber(el, from + (target - from) * t);
  }

  function countUp(el, delay) {
    var dur = parseFloat(el.getAttribute('data-pe-duration')) || 1600;
    var startTime = null;
    setCounter(el, 0);
    var token = {};
    el._peCount = token;
    var tick = function (now) {
      if (el._peCount !== token) return;
      if (startTime === null) startTime = now + delay;
      var t = Math.max(0, Math.min(1, (now - startTime) / dur));
      setCounter(el, 1 - Math.pow(1 - t, 4));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function formatNumber(el, v) {
    var decimals = parseInt(el.getAttribute('data-pe-decimals'), 10) || 0;
    var prefix = el.getAttribute('data-pe-prefix') || '';
    var suffix = el.getAttribute('data-pe-suffix') || '';
    var lang = root.getAttribute('lang') || undefined;
    var opts = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
    if (el.getAttribute('data-pe-compact') !== null) { opts.notation = 'compact'; opts.maximumFractionDigits = Math.max(decimals, 1); opts.minimumFractionDigits = 0; }
    var text;
    try { text = new Intl.NumberFormat(lang, opts).format(v); } catch (e) { text = v.toFixed(decimals); }
    return prefix + text + suffix;
  }

  function pathLength(el) {
    try { return el.getTotalLength(); } catch (e) { return 1000; }
  }

  function draw(el, delay) {
    var len = pathLength(el);
    var dur = parseFloat(el.getAttribute('data-pe-duration')) || 1600;
    el.style.strokeDasharray = len + ' ' + len;
    el.style.strokeDashoffset = '0';
    cancelAnims(el);
    el._peAnims = [el.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: dur, delay: delay, easing: EASE, fill: 'backwards' })];
  }

  function undraw(el, hidden) {
    var len = pathLength(el);
    el.style.strokeDasharray = len + ' ' + len;
    el.style.strokeDashoffset = hidden && !STATIC ? String(len) : '0';
  }

  // --------------------------------------------------------------- devices

  function parseSize(v, fallback) {
    var m = /^(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)$/.exec(v || '');
    return m ? { w: parseFloat(m[1]), h: parseFloat(m[2]) } : fallback;
  }

  var DEFAULT_VIEWPORTS = {
    iphone: { w: 402, h: 874 }, android: { w: 412, h: 915 }, ipad: { w: 1032, h: 1376 }, tablet: { w: 800, h: 1280 },
    browser: { w: 1440, h: 900 }, laptop: { w: 1440, h: 900 }, card: { w: 402, h: 874 },
  };

  function buildDevice(dev) {
    var kind = dev.getAttribute('data-device') || 'iphone';
    if (!DEFAULT_VIEWPORTS[kind]) kind = 'card';
    dev.setAttribute('data-device', kind);
    var vp = parseSize(dev.getAttribute('data-viewport'), DEFAULT_VIEWPORTS[kind]);
    if (dev.hasAttribute('data-landscape')) vp = { w: vp.h, h: vp.w };
    var contentH = parseFloat(dev.getAttribute('data-content-height')) || vp.h;
    var flow = (dev.getAttribute('data-flow') || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean);
    var src = dev.getAttribute('data-src') || flow[0] || '';
    if (!flow.length && src) flow = [src];

    var frame = document.createElement('div');
    frame.className = 'pe-device-frame';
    if (kind === 'browser') {
      var bar = document.createElement('div');
      bar.className = 'pe-browser-bar';
      bar.innerHTML = '<div class="pe-browser-dots"><i></i><i></i><i></i></div><div class="pe-browser-url"></div><div style="width:58px"></div>';
      bar.querySelector('.pe-browser-url').textContent = dev.getAttribute('data-url') || '';
      frame.appendChild(bar);
    }
    var screen = document.createElement('div');
    screen.className = 'pe-device-screen';
    screen.style.setProperty('--pe-dev-ar', String(vp.w / vp.h));
    if (dev.getAttribute('data-screen-bg')) screen.style.background = dev.getAttribute('data-screen-bg');
    frame.appendChild(screen);
    if (kind === 'iphone' && !dev.hasAttribute('data-no-cutout')) screen.appendChild(el('div', 'pe-island'));
    if (kind === 'android' && !dev.hasAttribute('data-no-cutout')) screen.appendChild(el('div', 'pe-punch'));
    dev.appendChild(frame);
    if (dev.hasAttribute('data-interactive')) dev.classList.add('is-interactive', 'pe-interactive');

    var layers = [makeLayer(), makeLayer()];
    layers.forEach(function (l) { screen.insertBefore(l.wrap, screen.firstChild); });
    layers[1].wrap.style.opacity = '0';

    function makeLayer() {
      var wrap = el('div', 'pe-device-layer');
      return { wrap: wrap, node: null, src: '' };
    }

    function setLayerSrc(layer, url) {
      if (layer.src === url) return;
      layer.src = url;
      if (layer.node) layer.wrap.removeChild(layer.node);
      var node;
      if (/\.html?(?:[?#].*)?$/i.test(url)) {
        node = document.createElement('iframe');
        node.setAttribute('loading', 'eager');
        node.setAttribute('scrolling', dev.hasAttribute('data-interactive') ? 'yes' : 'no');
        node.setAttribute('tabindex', '-1');
        node.setAttribute('title', dev.getAttribute('aria-label') || 'App screen');
        node.width = vp.w;
        node.height = contentH;
        node.style.width = vp.w + 'px';
        node.style.height = contentH + 'px';
        node.src = url;
      } else {
        node = document.createElement('img');
        node.alt = dev.getAttribute('aria-label') || '';
        node.decoding = 'async';
        node.src = url;
      }
      layer.node = node;
      layer.wrap.appendChild(node);
      size();
    }

    function size() {
      var sw = screen.clientWidth;
      if (!sw) return;
      var s = sw / vp.w;
      dev.style.setProperty('--w', dev.clientWidth + 'px');
      layers.forEach(function (l) {
        if (l.node && l.node.tagName === 'IFRAME') l.node.style.transform = 'scale(' + s + ')';
      });
      api.scale = s;
    }

    var api = {
      dev: dev, screen: screen, layers: layers, flow: flow, vp: vp, contentH: contentH, scale: 1,
      loaded: false, front: 0, timer: null, anims: [],
      load: function () { if (api.loaded || !flow.length) return; api.loaded = true; setLayerSrc(layers[0], flow[0]); },
      show: function (i, animate) {
        if (!flow.length) return;
        i = ((i % flow.length) + flow.length) % flow.length;
        var cur = layers[api.front];
        var nxt = layers[1 - api.front];
        setLayerSrc(nxt, flow[i]);
        api.index = i;
        if (!animate || !ANIMATE) {
          cur.wrap.style.opacity = '0'; nxt.wrap.style.opacity = '1'; api.front = 1 - api.front; return;
        }
        var swap = function () {
          nxt.wrap.style.opacity = '1';
          nxt.wrap.animate([{ opacity: 0, transform: 'translate3d(14%,0,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }], { duration: 620, easing: EASE });
          cur.wrap.animate([{ opacity: 1, transform: 'translate3d(0,0,0)' }, { opacity: 0, transform: 'translate3d(-8%,0,0)' }], { duration: 620, easing: EASE, fill: 'forwards' })
            .finished.then(function (a) { cur.wrap.style.opacity = '0'; try { a.cancel(); } catch (e) {} }).catch(function () {});
          api.front = 1 - api.front;
        };
        // Give the incoming page a moment to paint before showing it.
        if (nxt.node && nxt.node.tagName === 'IFRAME' && !nxt.node._peLoaded) {
          var go = false;
          var fire = function () { if (go) return; go = true; swap(); };
          nxt.node.addEventListener('load', function () { nxt.node._peLoaded = true; setTimeout(fire, 60); }, { once: true });
          setTimeout(fire, 900);
        } else swap();
      },
    };
    dev._pe = api;
    if (window.ResizeObserver) { var ro = new ResizeObserver(size); ro.observe(screen); ro.observe(dev); }
    if (STATIC) api.load();
  }

  function el(tag, cls) { var e = document.createElement(tag); e.className = cls; return e; }

  function preloadAround(index) {
    for (var i = index - 1; i <= index + 2; i++) {
      if (i < 0 || i >= N) continue;
      Array.prototype.forEach.call(slides[i].querySelectorAll('.pe-device'), function (d) { if (d._pe) d._pe.load(); });
    }
  }

  // Live elements: screen flows and auto-scrolling screens run only on the active slide.
  function startLive(slide) {
    if (STATIC) return;
    Array.prototype.forEach.call(slide.querySelectorAll('.pe-device'), function (d) {
      var api = d._pe;
      if (!api) return;
      api.load();
      stopDevice(api);
      if (REDUCED) return;
      var interval = parseFloat(d.getAttribute('data-flow-interval')) || 2800;
      var taps = (d.getAttribute('data-taps') || '').split('|');
      var startDelay = parseFloat(d.getAttribute('data-flow-delay')) || 1400;
      if (api.flow.length > 1) {
        var step = 0;
        var tick = function () {
          var tap = parseSize((taps[step % api.flow.length] || '').replace(',', 'x'), null);
          var advance = function () { step += 1; api.show(step, true); api.timer = setTimeout(tick, interval); };
          if (tap) { showTap(api, tap.w, tap.h); api.timer = setTimeout(advance, 520); } else advance();
        };
        api.timer = setTimeout(tick, startDelay);
        if (d.hasAttribute('data-interactive')) {
          d.addEventListener('pointerenter', function () { clearTimeout(api.timer); }, { once: true });
        }
      }
      if (d.hasAttribute('data-scroll') && api.contentH > api.vp.h) {
        var dist = (api.contentH - api.vp.h) * api.scale;
        var dur = parseFloat(d.getAttribute('data-scroll')) || 5200;
        var layer = api.layers[api.front].wrap;
        api.anims.push(layer.animate(
          [{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(0,0,0)', offset: 0.12 }, { transform: 'translate3d(0,' + (-dist) + 'px,0)', offset: 0.78 }, { transform: 'translate3d(0,' + (-dist) + 'px,0)' }],
          { duration: dur, delay: startDelay, easing: EASE_IN_OUT, iterations: Infinity, direction: 'alternate' }));
      }
    });
  }

  function stopLive(slide) {
    Array.prototype.forEach.call(slide.querySelectorAll('.pe-device'), function (d) {
      if (!d._pe) return;
      stopDevice(d._pe);
      if (d._pe.flow.length > 1 && d._pe.index) { d._pe.show(0, false); }
    });
  }

  function stopDevice(api) {
    clearTimeout(api.timer);
    api.anims.forEach(function (a) { a.cancel(); });
    api.anims = [];
  }

  function showTap(api, xPct, yPct) {
    if (!ANIMATE) return;
    var tap = el('div', 'pe-tap');
    tap.style.left = xPct + '%';
    tap.style.top = yPct + '%';
    api.screen.appendChild(tap);
    tap.animate([
      { opacity: 0, transform: 'scale(1.6)' },
      { opacity: 1, transform: 'scale(1)', offset: 0.35 },
      { opacity: 1, transform: 'scale(0.82)', offset: 0.55 },
      { opacity: 0, transform: 'scale(1.3)' },
    ], { duration: 760, easing: 'ease-out' }).finished.then(function () { tap.remove(); }).catch(function () { tap.remove(); });
  }

  // ----------------------------------------------------------------- input

  function bindInput() {
    var digits = '';
    document.addEventListener('keydown', function (e) { handleKey(e.key, e); });
    window.addEventListener('message', function (e) {
      var d = e.data;
      if (!d || typeof d !== 'object' || !d.pitchentic) return;
      if (d.pitchentic === 'key') handleKey(d.key, null);
      if (d.pitchentic === 'sync' && (d.index !== state.index || d.step !== state.step)) remoteGoTo(d.index, d.step);
    });

    function handleKey(key, e) {
      if (e && (e.metaKey || e.ctrlKey || e.altKey)) return;
      if (e && e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      var handled = true;
      switch (key) {
        case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': case 'n': case 'N':
          if (state.overview) moveOverview(key === 'ArrowDown' ? colsOverview() : 1); else next(); break;
        case 'ArrowLeft': case 'ArrowUp': case 'PageUp': case 'Backspace': case 'p': case 'P':
          if (state.overview) moveOverview(key === 'ArrowUp' ? -colsOverview() : -1); else prev(); break;
        case 'Home': goTo(0, { dir: -1 }); break;
        case 'End': goTo(N - 1, { dir: 1 }); break;
        case 'Enter':
          if (digits) { goTo(parseInt(digits, 10) - 1); digits = ''; }
          else if (state.overview) toggleOverview(false);
          else next();
          break;
        case 'o': case 'O': case 'g': case 'G': toggleOverview(); break;
        case 'Escape': if (root.classList.contains('pe-show-help')) root.classList.remove('pe-show-help'); else if (state.overview) toggleOverview(false); else handled = false; break;
        case 'f': case 'F': toggleFullscreen(); break;
        case 'b': case 'B': case '.': root.classList.toggle('pe-is-black'); break;
        case 's': case 'S': openPresenter(); break;
        case '?': case 'h': case 'H': root.classList.toggle('pe-show-help'); break;
        default:
          if (/^[0-9]$/.test(key)) { digits += key; setTimeout(function () { digits = ''; }, 1500); }
          else handled = false;
      }
      if (handled && e) e.preventDefault();
    }

    // Click / tap to advance (not on links, buttons, or interactive screens).
    viewport.addEventListener('click', function (e) {
      if (state.overview) {
        var s = e.target.closest && e.target.closest('.pe-slide');
        if (s) toggleOverview(false, slides.indexOf(s));
        return;
      }
      if (dragMoved) return;
      if (e.target.closest && e.target.closest('a, button, input, select, textarea, label, .pe-interactive, [data-pe-no-advance]')) return;
      if (window.getSelection && String(window.getSelection())) return;
      var x = e.clientX / window.innerWidth;
      if (x < 0.25) prev(); else next();
    });

    // Trackpad / wheel, debounced so one gesture is one step.
    var wheelAcc = 0, wheelLock = 0;
    viewport.addEventListener('wheel', function (e) {
      if (state.overview) return;
      if (e.target.closest && e.target.closest('.pe-interactive')) return;
      e.preventDefault();
      var now = Date.now();
      if (now < wheelLock) return;
      wheelAcc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(wheelAcc) > 60) {
        if (wheelAcc > 0) next(); else prev();
        wheelAcc = 0; wheelLock = now + 700;
      }
    }, { passive: false });

    // Touch: the slide follows the finger, then settles with the same easing.
    var drag = null, dragMoved = false;
    viewport.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' || state.overview || !ANIMATE) return;
      if (e.target.closest && e.target.closest('.pe-interactive')) return;
      drag = { x: e.clientX, y: e.clientY, t: performance.now(), active: false, id: e.pointerId };
      dragMoved = false;
    });
    viewport.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var vertical = FORMAT === 'mobile';
      var d = vertical ? e.clientY - drag.y : e.clientX - drag.x;
      var cross = vertical ? e.clientX - drag.x : e.clientY - drag.y;
      if (!drag.active) {
        if (Math.abs(d) < 12 || Math.abs(d) < Math.abs(cross)) return;
        var dir = d < 0 ? 1 : -1;
        if (!beginScrub(dir)) { drag = null; return; }
        drag.active = true; drag.dir = dir; dragMoved = true;
      }
      var span = (vertical ? viewport.clientHeight : viewport.clientWidth) || 1;
      updateScrub(Math.max(0, Math.min(1, (-d * drag.dir) / span)));
    });
    var endDrag = function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.active) {
        var vertical = FORMAT === 'mobile';
        var d = vertical ? e.clientY - drag.y : e.clientX - drag.x;
        var velocity = Math.abs(d) / Math.max(1, performance.now() - drag.t);
        var span = (vertical ? viewport.clientHeight : viewport.clientWidth) || 1;
        var p = (-d * drag.dir) / span;
        endScrub(p > 0.28 || (velocity > 0.45 && p > 0.04));
      }
      drag = null;
      setTimeout(function () { dragMoved = false; }, 30);
    };
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);

    // Parallax: elements with data-pe-depth drift with the pointer.
    if (!REDUCED && !STATIC && window.matchMedia && matchMedia('(hover: hover)').matches) {
      var px = 0, py = 0, raf = 0;
      window.addEventListener('pointermove', function (e) {
        px = e.clientX / window.innerWidth - 0.5;
        py = e.clientY / window.innerHeight - 0.5;
        if (!raf) raf = requestAnimationFrame(applyParallax);
      });
      var applyParallax = function () {
        raf = 0;
        var slide = slides[state.index];
        if (!slide) return;
        Array.prototype.forEach.call(slide.querySelectorAll('[data-pe-depth]'), function (n) {
          var depth = parseFloat(n.getAttribute('data-pe-depth')) || 0.03;
          n.style.translate = (-px * depth * W).toFixed(1) + 'px ' + (-py * depth * H).toFixed(1) + 'px';
        });
      };
    }

    // Hide the cursor and counter when idle.
    var idleTimer = 0;
    var wake = function () { root.classList.remove('pe-idle'); clearTimeout(idleTimer); idleTimer = setTimeout(function () { root.classList.add('pe-idle'); }, 2200); };
    window.addEventListener('pointermove', wake);
    wake();

    // If an interactive screen takes focus, give the keyboard back to the deck.
    window.addEventListener('blur', function () {
      setTimeout(function () {
        if (document.activeElement && document.activeElement.tagName === 'IFRAME') {
          try { document.activeElement.blur(); window.focus(); } catch (e) {}
        }
      }, 0);
    });

    window.addEventListener('hashchange', function () {
      var h = parseHash();
      if (h.index !== state.index) goTo(h.index);
    });
  }

  // Scrubbing: a paused transition driven by the finger.
  var scrub = null;
  function beginScrub(dir) {
    if (state.busy) state.busy.finish();
    var info = slideInfo[state.index];
    if (dir > 0 && state.step < info.steps) return false;  // pending builds: a tap reveals them
    var target = state.index + dir;
    if (target < 0 || target >= N) return false;
    var from = slides[state.index], to = slides[target];
    preloadAround(target);
    resetSlide(to);
    var type = FORMAT === 'mobile' ? 'rise' : 'slide';
    var f = transitionFrames(type, dir);
    from.classList.add('is-leaving', 'is-animating');
    to.classList.add('is-active', 'is-animating');
    from.classList.remove('is-active');
    if (dir < 0) revealAllQuiet(target); // going back shows the slide complete
    var a = from.animate(f.out, { duration: 1000, easing: 'linear', fill: 'both' });
    var b = to.animate(f.in, { duration: 1000, easing: 'linear', fill: 'both' });
    a.pause(); b.pause();
    scrub = { from: from, to: to, a: a, b: b, dir: dir, target: target, p: 0, type: type };
    return true;
  }

  function updateScrub(p) {
    if (!scrub) return;
    scrub.p = p;
    scrub.a.currentTime = p * 1000;
    scrub.b.currentTime = p * 1000;
  }

  function endScrub(commit) {
    if (!scrub) return;
    var s = scrub; scrub = null;
    var remaining = commit ? 1 - s.p : s.p;
    var dur = Math.max(220, 720 * remaining);
    s.a.commitStyles(); s.b.commitStyles();
    s.a.cancel(); s.b.cancel();
    var f = transitionFrames(s.type, s.dir);
    var aTo = commit ? f.out[1] : f.out[0];
    var bTo = commit ? f.in[1] : f.in[0];
    var a = s.from.animate([aTo], { duration: dur, easing: EASE, fill: 'forwards' });
    var b = s.to.animate([bTo], { duration: dur, easing: EASE, fill: 'forwards' });
    if (commit) {
      state.index = s.target; state.step = 0;
      if (s.dir > 0) setTimeout(function () { revealStep(s.target, 0, 'enter'); startLive(s.to); }, dur * 0.2);
      else { revealAll(s.target); startLive(s.to); }
      sync();
    }
    Promise.all([a.finished, b.finished]).then(function () {
      a.cancel(); b.cancel();
      s.from.style.transform = s.from.style.opacity = '';
      s.to.style.transform = s.to.style.opacity = '';
      s.from.classList.remove('is-animating', 'is-leaving');
      s.to.classList.remove('is-animating');
      if (commit) { stopLive(s.from); resetSlide(s.from, true); }
      else { s.to.classList.remove('is-active'); s.from.classList.add('is-active'); resetSlide(s.to); }
    }).catch(function () {});
  }

  // -------------------------------------------------------------- overview

  function colsOverview() { return FORMAT === 'mobile' ? Math.min(N, 6) : Math.min(N, Math.max(3, Math.ceil(Math.sqrt(N * 1.1)))); }

  function layoutOverview() {
    var cols = colsOverview();
    var rows = Math.ceil(N / cols);
    var gap = 0.06;
    var sc = Math.min(1 / (cols + (cols + 1) * gap), 1 / (rows + (rows + 1) * gap));
    var gridW = cols * sc + (cols - 1) * sc * gap, gridH = rows * sc + (rows - 1) * sc * gap;
    slides.forEach(function (slide, i) {
      var c = i % cols, r = Math.floor(i / cols);
      var x = (1 - gridW) / 2 + c * sc * (1 + gap), y = (1 - gridH) / 2 + r * sc * (1 + gap);
      slide.style.transformOrigin = '0 0';
      slide.style.transform = 'translate(' + (x * W) + 'px,' + (y * H) + 'px) scale(' + sc + ')';
      slide.classList.toggle('is-current', i === state.sel);
    });
  }

  function toggleOverview(force, pick) {
    var on = typeof force === 'boolean' ? force : !state.overview;
    if (on === state.overview) return;
    if (state.busy) state.busy.finish();
    if (on) {
      state.overview = true;
      state.sel = state.index;
      root.classList.add('pe-overview');
      slides.forEach(function (s, i) { preloadAround(i); if (i !== state.index) revealAllQuiet(i); });
      layoutOverview();
      return;
    }
    var sel = typeof pick === 'number' ? pick : state.sel;
    state.overview = false;
    slides[sel].style.zIndex = '5';
    // Slides glide back to full size while the overview class still provides the transition.
    slides.forEach(function (s) { s.style.transform = ''; });
    setTimeout(function () {
      root.classList.remove('pe-overview');
      slides.forEach(function (s) { s.style.transformOrigin = ''; s.style.zIndex = ''; s.classList.remove('is-current'); });
      if (sel !== state.index) {
        var old = slides[state.index];
        old.classList.remove('is-active');
        stopLive(old);
        resetSlide(old);
        state.index = -1;
      }
      slides.forEach(function (s, i) { if (i !== sel && i !== state.index) resetSlide(s); });
      if (state.index === -1) goTo(sel, { instant: true, step: 'all' });
    }, ANIMATE && !REDUCED ? 620 : 0);
  }

  function revealAllQuiet(i) {
    var info = slideInfo[i];
    for (var s = 0; s <= info.steps; s++) {
      groupFor(slides[i], s).forEach(function (n) {
        n.classList.add('pe-in');
        if (n.hasAttribute('data-pe-build')) n.classList.add('pe-built');
        if (n.hasAttribute('data-pe-count')) setCounter(n, 1);
        if (n.hasAttribute('data-pe-draw')) undraw(n, false);
      });
    }
  }

  function moveOverview(delta) {
    state.sel = clamp(state.sel + delta, 0, N - 1);
    slides.forEach(function (s, i) { s.classList.toggle('is-current', i === state.sel); });
  }

  // ---------------------------------------------------------------- chrome

  function buildChrome() {
    var progress = el('div', 'pe-progress');
    var bar = document.createElement('i');
    progress.appendChild(bar);
    var counter = el('div', 'pe-counter');
    var prevBtn = el('button', 'pe-navzone prev'); prevBtn.setAttribute('aria-label', 'Previous slide'); prevBtn.textContent = '‹';
    var nextBtn = el('button', 'pe-navzone next'); nextBtn.setAttribute('aria-label', 'Next slide'); nextBtn.textContent = '›';
    prevBtn.addEventListener('click', function (e) { e.stopPropagation(); prev(); });
    nextBtn.addEventListener('click', function (e) { e.stopPropagation(); next(); });
    var black = el('div', 'pe-blackout');
    black.addEventListener('click', function () { root.classList.remove('pe-is-black'); });
    var help = el('div', 'pe-help');
    help.innerHTML = '<table>' +
      row('→ Space', 'Next build or slide') + row('←', 'Back') + row('Home End', 'First / last slide') +
      row('3 Enter', 'Go to slide 3') + row('O', 'Overview') + row('F', 'Full screen') + row('S', 'Presenter window') +
      row('B', 'Black screen') + row('?', 'This help') + '</table>';
    help.addEventListener('click', function () { root.classList.remove('pe-show-help'); });
    var live = el('div', 'pe-live');
    live.setAttribute('aria-live', 'polite');
    live.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
    [progress, counter, prevBtn, nextBtn, black, help, live].forEach(function (n) { document.body.appendChild(n); });
    return { bar: bar, counter: counter, live: live };

    function row(k, v) {
      return '<tr><td>' + k.split(' ').map(function (x) { return '<kbd>' + x + '</kbd>'; }).join(' ') + '</td><td>' + v + '</td></tr>';
    }
  }

  function titleOf(slide) {
    if (!slide) return '';
    if (slide.getAttribute('data-pe-title')) return slide.getAttribute('data-pe-title');
    var h = slide.querySelector('h1, h2, h3, .pe-hero, .pe-h1, .pe-h2');
    return h ? h.textContent.trim().replace(/\s+/g, ' ').slice(0, 80) : '';
  }

  var lastHash = '';
  function sync() {
    if (state.index < 0) return;
    var total = N > 1 ? state.index / (N - 1) : 1;
    chrome.bar.style.transform = 'scaleX(' + total + ')';
    chrome.counter.textContent = (state.index + 1) + ' / ' + N;
    chrome.live.textContent = slides[state.index].getAttribute('aria-label') || '';
    var flags = location.hash.split('?')[1];
    var h = '#/' + (state.index + 1) + (flags ? '?' + flags : '');
    if (h !== lastHash && h !== location.hash) {
      lastHash = h;
      try { history.replaceState(null, '', h); } catch (e) { /* file:// in some browsers */ }
    }
    broadcast();
    if (PRESENTER) updatePresenter();
  }

  // ----------------------------------------------------- presenter & sync

  var peer = null;
  function openPresenter() {
    if (PRESENTER) return;
    var url = location.href.split('#')[0] + '#/' + (state.index + 1) + '?presenter';
    peer = window.open(url, 'pitchentic-presenter', 'width=1280,height=800');
  }

  function broadcast() {
    var msg = { pitchentic: 'sync', index: state.index, step: state.step };
    try { if (peer && !peer.closed) peer.postMessage(msg, '*'); } catch (e) {}
    try { if (window.opener && !window.opener.closed) window.opener.postMessage(msg, '*'); } catch (e) {}
  }

  function remoteGoTo(index, step) {
    if (index !== state.index) goTo(index, { step: step });
    else if (step > state.step) { for (var s = state.step + 1; s <= step; s++) revealStep(index, s, true); }
    else if (step < state.step) { for (var t = state.step; t > step; t--) hideStep(index, t); state.step = step; sync(); }
  }

  var presenterPanel = null, presenterStart = 0;
  function buildPresenter() {
    presenterPanel = el('div', 'pe-presenter-panel');
    presenterPanel.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between"><div class="pe-p-time">00:00</div>' +
      '<button type="button">Reset timer</button></div><div class="pe-p-meta"></div><div class="pe-p-next"></div><div class="pe-p-notes"></div>';
    document.body.appendChild(presenterPanel);
    presenterStart = Date.now();
    presenterPanel.querySelector('button').addEventListener('click', function () { presenterStart = Date.now(); });
    setInterval(function () {
      var s = Math.floor((Date.now() - presenterStart) / 1000);
      presenterPanel.querySelector('.pe-p-time').textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60);
    }, 500);
    fit();
    updatePresenter();
  }

  function updatePresenter() {
    if (!presenterPanel) return;
    var slide = slides[state.index];
    var info = slideInfo[state.index];
    var notes = slide.querySelector('.pe-notes');
    presenterPanel.querySelector('.pe-p-meta').textContent =
      'Slide ' + (state.index + 1) + ' of ' + N + (info.steps ? ' · build ' + state.step + ' of ' + info.steps : '');
    presenterPanel.querySelector('.pe-p-next').textContent =
      state.index < N - 1 ? 'Next: ' + (titleOf(slides[state.index + 1]) || 'slide ' + (state.index + 2)) : 'Last slide';
    presenterPanel.querySelector('.pe-p-notes').textContent = notes ? notes.textContent.trim().replace(/[ \t]+/g, ' ') : 'No notes for this slide.';
  }

  // ------------------------------------------------------------ autoplay

  function startAutoplay(seconds) {
    var pause = false;
    viewport.addEventListener('pointerdown', function () { pause = true; });
    setInterval(function () {
      if (pause || state.overview || document.hidden) return;
      if (state.index === N - 1 && state.step >= slideInfo[state.index].steps) goTo(0, { dir: 1 });
      else next();
    }, seconds * 1000);
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) { (root.requestFullscreen || root.webkitRequestFullscreen || function () {}).call(root); }
    else { (document.exitFullscreen || document.webkitExitFullscreen || function () {}).call(document); }
  }

  // ------------------------------------------------------------- helpers

  function parseHash() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    var parts = raw.split('?');
    var flags = {};
    (parts[1] || '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      if (i < 0) flags[decodeURIComponent(kv)] = ''; else flags[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
    var n = parseInt(parts[0], 10);
    return { index: isNaN(n) ? 0 : n - 1, flags: flags };
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // A damped spring sampled into a CSS linear() easing. Falls back to expo-out.
  function springEasing(stiffness, damping) {
    var supported = window.CSS && CSS.supports && CSS.supports('animation-timing-function', 'linear(0, 1)');
    var w0 = Math.sqrt(stiffness), zeta = damping / (2 * Math.sqrt(stiffness));
    var wd = w0 * Math.sqrt(Math.max(0, 1 - zeta * zeta));
    var f = function (t) {
      if (zeta < 1) return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t));
      return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    };
    var settle = 0.1;
    for (var t = 0; t < 4; t += 0.01) { if (Math.abs(1 - f(t)) > 0.002) settle = t + 0.01; }
    var duration = Math.round(Math.min(2000, Math.max(400, settle * 1000)));
    if (!supported) return { easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', duration: duration };
    var pts = [];
    for (var i = 0; i <= 48; i++) pts.push(+f((i / 48) * settle).toFixed(4));
    pts[pts.length - 1] = 1;
    return { easing: 'linear(' + pts.join(', ') + ')', duration: duration };
  }
  // Runs last, after every table and helper above is defined.
  function init() {
    root.classList.add('pe-js');
    if (STATIC) root.classList.add('pe-static');
    if (PRESENTER) root.classList.add('pe-presenter');

    viewport = document.createElement('div');
    viewport.className = 'pe-viewport';
    deck.parentNode.insertBefore(viewport, deck);
    viewport.appendChild(deck);

    chrome = buildChrome();
    slideInfo = slides.map(analyseSlide);

    slides.forEach(function (slide, i) {
      slide.setAttribute('role', 'group');
      slide.setAttribute('aria-roledescription', 'slide');
      slide.setAttribute('aria-label', (i + 1) + ' / ' + N + (titleOf(slide) ? ': ' + titleOf(slide) : ''));
    });
    Array.prototype.forEach.call(deck.querySelectorAll('.pe-device'), buildDevice);
    Array.prototype.forEach.call(deck.querySelectorAll('[data-pe-count]'), function (el) { setCounter(el, STATIC ? 1 : 0); });

    if (FORMAT === 'mobile') {
      var pageStyle = document.createElement('style');
      pageStyle.textContent = '@media print { @page { size: 1080px 1920px; margin: 0; } }';
      document.head.appendChild(pageStyle);
    }

    fit();
    window.addEventListener('resize', fit);
    if (window.ResizeObserver) new ResizeObserver(fit).observe(viewport);

    var start = clamp(hash.index, 0, N - 1);
    goTo(start, { instant: true, step: STATIC || hash.flags.build === 'all' ? 'all' : 0 });

    bindInput();
    if (PRESENTER) buildPresenter();
    if (hash.flags.autoplay && !STATIC) startAutoplay(parseFloat(hash.flags.autoplay) || 6);

    // Exposed for presenter sync, debugging and snapshot tooling.
    window.Pitchentic = {
      next: next, prev: prev, goTo: function (i, step) { goTo(i, { step: step || 0 }); },
      get index() { return state.index; }, get step() { return state.step; }, get count() { return N; },
      format: FORMAT,
    };
    root.setAttribute('data-pe-ready', '');
    document.dispatchEvent(new CustomEvent('pitchentic:ready'));
  }

  init();
})();
