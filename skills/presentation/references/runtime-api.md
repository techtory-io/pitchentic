# Runtime API

The runtime is three files in `assets/runtime/`, copied into every deck as `deck/runtime/`:

- `pitchentic.css` — stage, typography, layout helpers, components, devices, chrome, print styles.
- `pitchentic.js` — the engine: scaling, navigation, transitions, entrances, builds, counters, charts, devices, presenter, overview. No dependencies; works from `file://`.
- `pitchentic-screen.js` — loaded by each screen replica: key forwarding, `data-goto` navigation, `data-toggle-class`.

`examples/demo-deck/` in the plugin repository uses every feature below.

## Document

```html
<!doctype html>
<html lang="en" data-pe-format="desktop">          <!-- or "mobile" (1080×1920) -->
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>Product — Pitch</title>
  <link rel="stylesheet" href="runtime/pitchentic.css">
  <link rel="stylesheet" href="theme.css">
</head>
<body>
  <main class="pe-deck" data-pe-transition="slide">
    <section class="pe-slide" data-pe-title="Problem"> … <aside class="pe-notes">…</aside></section>
  </main>
  <script src="runtime/pitchentic.js"></script>
</body>
</html>
```

`<html>` attributes: `data-pe-format` (`desktop` | `mobile`), `data-pe-chrome="none"` hides the progress bar, counter, and arrows.

## Slides

`<section class="pe-slide">` — direct children of `.pe-deck`, each a full canvas, a flex column centered vertically with `gap`. Add `pe-top` / `pe-bottom` to change vertical alignment, `pe-center` to center text.

| Attribute | Meaning |
|---|---|
| `data-pe-title` | Name in the overview, presenter view, and screen-reader label. Falls back to the first heading. |
| `data-pe-transition` | How this slide arrives: `slide` (desktop default), `rise` (mobile default), `fade`, `zoom`, `morph`, `none`. Going back reverses the transition of the slide being left. Set a deck default on `.pe-deck`. |
| `<aside class="pe-notes">` | Speaker notes; hidden on the slide, shown in the presenter window. |

Background helpers on a slide: `pe-glow` (two slowly drifting brand-color glows), `pe-grid-bg`, `pe-light` (light palette), `pe-accent-bg` (accent background).

## Entrances, builds, morphs

| Attribute | Values |
|---|---|
| `data-pe-enter` | `rise` (default), `fade`, `drop`, `left`, `right`, `scale`, `pop` (spring), `blur`, `tilt` (3D tip-in), `float` (devices), `grow-y` / `grow-x` (bars), `mask` (wipe up), `none` |
| `data-pe-delay` | Extra delay in ms |
| `data-pe-duration` | Duration in ms (default 900; counters 1600) |
| `data-pe-stagger` | On a container: its `data-pe-enter` descendants enter this many ms apart (default 80) |
| `data-pe-build="n"` | Hidden until the n-th press of "next" on this slide (1, 2, 3…). Its `data-pe-enter` (default `rise`) plays then, and so do entrances, counters, and drawings inside it. Back hides it again. |
| `data-pe-morph="key"` | Same key on an element of this slide and the next: with `data-pe-transition="morph"` on the next slide, the element glides between the two positions and sizes (View Transitions API; falls back to a fade). |
| `data-pe-depth="0.03"` | Parallax: drifts against the pointer by that fraction of the canvas (desktop with a mouse only). Uses the `translate` property, so it combines with entrances. Don't put it on an element that also has `pe-float-loop`. |
| `data-pe-no-advance` | Clicks on this element do not advance the deck (links, buttons, inputs, and interactive devices are excluded automatically). |

Elements keep their own CSS `transform` (for example `pe-tilt-left`); entrances are composed on top of it.

## Numbers and charts

| Markup | Effect |
|---|---|
| `<span data-pe-count="12500">12,500</span>` | Counts up from 0 (or `data-pe-from`) when revealed. Options: `data-pe-decimals`, `data-pe-prefix="$"`, `data-pe-suffix="%"`, `data-pe-compact` (12.5K). Locale from `<html lang>`. Write the final value as the text too (print/no-JS fallback). |
| `.pe-bars > .pe-bar-col > .pe-bar[style="--v:.6"][data-value="3.6k"] + .pe-bar-label` | Vertical bar chart; add `data-pe-enter="grow-y"` to each bar and `data-pe-stagger` on `.pe-bars`. |
| `.pe-hbars > .pe-hbar-row > span + .pe-hbar[style="--v:.4"]` | Horizontal bars; `grow-x`. |
| `<path data-pe-draw …>` in an inline SVG (`.pe-chart`) | Line/arc draws itself (stroke-dashoffset). Works for line charts, donuts (`<circle>`), arrows, diagrams. |
| `.pe-market > div ×3` | TAM / SAM / SOM circles (`<b>` value, `<span>` label). |
| `.pe-table` with `.is-us` cells, `.pe-yes` / `.pe-part` / `.pe-no` | Comparison table; put `data-pe-build` on rows to reveal them one by one. |
| `.pe-map` with `.pe-map-dot[style="--x:70;--y:80"]`, `.pe-map-axis.x/.y` | 2×2 positioning map; `.is-us` highlights the product. |
| `.pe-timeline > .pe-milestone(.is-done) > b + span` | Roadmap; vertical on mobile. |

## Devices (live app screens)

```html
<div class="pe-device" data-device="iphone" data-viewport="402x874"
     data-src="screens/home.html" style="width: 430px"></div>
```

| Attribute | Meaning |
|---|---|
| `data-device` | `iphone`, `android`, `ipad`, `tablet`, `browser`, `laptop`, `card` (no body, rounded screen) |
| `data-viewport="WxH"` | The replica's logical size; the screen is scaled into the frame. Defaults: iphone 402×874, android 412×915, ipad 1032×1376, tablet 800×1280, browser/laptop 1440×900. |
| `data-landscape` | Swap the viewport |
| `data-src` | One screen: an `.html` replica (live iframe) or an image |
| `data-flow="a.html\|b.html\|c.html"` | A sequence that plays while the slide is shown, with a sliding crossfade |
| `data-taps="50,40\|50,93\|"` | Per flow step: where the tap ripple appears (percent x,y of the screen) before moving on; empty = no tap |
| `data-flow-interval`, `data-flow-delay` | ms between steps (2800) and before the first step (1400) |
| `data-interactive` | The screen receives clicks and scrolling; the flow pauses when the pointer enters |
| `data-content-height="1800"` + `data-scroll="6000"` | The replica is taller than the viewport; the screen glides down and back over that many ms |
| `data-url` | The address shown in a `browser` frame |
| `data-screen-bg`, `data-no-cutout`, `aria-label` | Screen background while loading; hide the island/punch-hole; accessible name |

Size a device with CSS `width` only; the height follows the viewport's aspect ratio. Tilt with `pe-tilt-left`, `pe-tilt-right`, `pe-perspective`, `pe-perspective-right`. Devices on the current, previous, and next two slides are loaded; others load when approached.

## Layout and components

`pe-row`, `pe-col`, `pe-center`, `pe-split`, `pe-split-wide`, `pe-grid-2/3/4`, `pe-stage` (stack children in one cell), `pe-fill`, `pe-top`, `pe-bottom`.
Type: `pe-kicker`, `pe-hero`, `pe-h1`, `pe-h2`, `pe-h3`, `pe-lead`, `pe-body`, `pe-small`, `pe-muted`, `pe-faint`, `pe-accent`, `pe-gradient-text`, `pe-num`, `pe-mono`, `pe-source` (footnote at the bottom-left), `pe-tag-demo` (small "demo data" pill).
Components: `pe-card` (+ `pe-card-icon`, `h3`, `p`), `pe-stat` (`pe-stat-value`, `pe-stat-label`), `pe-chip(s)`, `pe-list`, `pe-quote` (+ `cite`), `pe-team` / `pe-person` / `pe-avatar`, `pe-contact` (`a` or `span` with an `<i>` icon), `pe-logo`, `pe-app-icon`, `pe-float-loop`.

## Theme variables

Set in `theme.css` on `:root`: `--pe-bg`, `--pe-bg-2`, `--pe-fg`, `--pe-muted`, `--pe-faint`, `--pe-accent`, `--pe-accent-2`, `--pe-on-accent`, `--pe-surface`, `--pe-surface-2`, `--pe-border`, `--pe-positive`, `--pe-negative`, `--pe-font-display`, `--pe-font-body`, `--pe-font-mono`, `--pe-radius`, `--pe-radius-sm`, `--pe-pad-x`, `--pe-pad-y`, `--pe-gap`, `--pe-letterbox`, and the type scale `--pe-size-hero`, `-h1`, `-h2`, `-h3`, `-lead`, `-body`, `-small`, `-kicker`.

## Presenting

| Input | Action |
|---|---|
| → ↓ Space PageDown N, click (right ¾), swipe, wheel | Next build, then next slide |
| ← ↑ PageUp Backspace P, click (left ¼) | Back |
| Home / End, number + Enter | First / last / go to slide |
| O or G | Overview grid (arrows + Enter, or click) |
| F | Full screen |
| S | Presenter window: notes, timer, next slide; both windows stay in sync |
| B or . | Black screen |
| ? | Shortcut help |

On touch screens the slide follows the finger (horizontal on desktop decks, vertical on mobile decks) and settles with the deck's easing.

## URL flags

`index.html#/5` opens slide 5. Flags after `?`: `static` (no motion, every build visible — used by the exporter), `build=all`, `presenter`, `autoplay=6` (advance every 6 s, loops; for kiosks), `motion` (ignore the OS reduced-motion setting).

## Script API

`window.Pitchentic`: `next()`, `prev()`, `goTo(index, step)`, `index`, `step`, `count`, `format`. A `pitchentic:ready` event fires on `document` after setup, and `<html>` gets `data-pe-ready`.

## Screen helper (`pitchentic-screen.js`)

Load it at the end of every replica: `<script src="../runtime/pitchentic-screen.js"></script>`.
- `data-goto="detail.html"` / `data-goto="back"` — navigate with a short push animation.
- `data-toggle-class="is-on"` — toggle a class on click.
- Arrow keys, Space, O, F, S, B pressed inside an interactive screen are forwarded to the deck.
