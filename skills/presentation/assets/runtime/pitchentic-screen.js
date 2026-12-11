/* Pitchentic screen helper — load it in every app-screen replica.
 *
 *   <script src="../runtime/pitchentic-screen.js"></script>
 *
 * - Forwards navigation keys to the deck, so the presenter keeps control
 *   after clicking inside an interactive screen (works from file://).
 * - Elements with data-goto="other-screen.html" navigate to that replica with
 *   a short native-like push, so an interactive device follows the app's
 *   real routes. data-goto="back" goes back.
 * - Elements with data-toggle-class="is-on" toggle a class on click, for
 *   switches, tabs and checkboxes that the real UI toggles locally.
 */
(function () {
  'use strict';
  var KEYS = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' ', 'Home', 'End', 'Escape', 'o', 'O', 'f', 'F', 'b', 'B', 's', 'S', '?'];

  document.addEventListener('keydown', function (e) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.metaKey || e.ctrlKey || e.altKey || KEYS.indexOf(e.key) < 0) return;
    if (window.parent !== window) {
      e.preventDefault();
      window.parent.postMessage({ pitchentic: 'key', key: e.key }, '*');
    }
  });

  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-goto], [data-toggle-class]');
    if (!t) return;
    if (t.hasAttribute('data-toggle-class')) {
      t.classList.toggle(t.getAttribute('data-toggle-class'));
      return;
    }
    e.preventDefault();
    var dest = t.getAttribute('data-goto');
    var back = dest === 'back';
    var leave = function () { if (back) history.back(); else location.href = dest; };
    if (reduced || !document.body.animate) { leave(); return; }
    var anim = document.body.animate(
      [{ transform: 'translate3d(0,0,0)', opacity: 1 }, { transform: 'translate3d(' + (back ? '30%' : '-30%') + ',0,0)', opacity: 0 }],
      { duration: 220, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }
    );
    anim.finished.then(leave, leave);
  });

  // Arriving from a data-goto link: slide in.
  if (!reduced && document.body && document.body.animate && document.referrer && /\.html?$/i.test(document.referrer.split(/[?#]/)[0])) {
    document.body.animate(
      [{ transform: 'translate3d(30%,0,0)', opacity: 0 }, { transform: 'translate3d(0,0,0)', opacity: 1 }],
      { duration: 380, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );
  }
})();
