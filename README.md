<div align="center">

# Pitchentic

### Interactive pitch presentations, generated from your app's code.

**A Claude Code plugin that reads a web, native mobile, or cross-platform codebase and turns it into an interactive HTML pitch deck with smooth 60fps animations: your real screens rebuilt as live replicas, filled with realistic mock data, playing inside device frames.**

No screen recordings. No app build. No simulator. No design tool.

```text
/pitchentic:presentation
```

[Quick start](#quick-start) · [How it works](#how-it-works) · [The questionnaire](#the-questionnaire) · [Presentation engine](#the-presentation-engine) · [Supported stacks](#supported-stacks) · [FAQ](#faq)

<img src="docs/images/overview.jpg" alt="All eleven slides of the Pitchentic demo deck for a fictional meal-planning app" width="100%">

<sub>The bundled demo deck for <b>Kettle</b>, a fictional meal-planning app. Every phone and browser on these slides is a live HTML screen, not a picture.</sub>

</div>

---

## Why Pitchentic

Pitch decks show products as screenshots or screen recordings. Those go stale with every release, can't be clicked, look blurry on a projector, and need a running app with good-looking data to capture in the first place.

Pitchentic works from the source instead:

| | Screenshots & videos | Pitchentic |
|---|---|---|
| Needs a running app, simulator, or device | Yes | **No**: screens are translated from UI code |
| Needs realistic data in a real account | Yes | **No**: mock data is generated from your models |
| Sharp at any resolution | Rarely | **Always**: it's HTML and SVG |
| Interactive during the pitch | No | **Yes**: tap through the real flow on stage |
| Motion | Fixed video | **60fps** transitions, builds, flows, morphs |
| Works offline, from one folder | Mostly | **Yes**: no network, no dependencies |
| Research and story | You write it | Researched, cited, and written for your purpose |

## Quick start

**1. Add the marketplace and install the plugin**

```bash
claude plugin marketplace add techtory-io/pitchentic
```

```bash
claude plugin install pitchentic@pitchentic-marketplace
```

**2. Open your app's repository in Claude Code and run**

```text
/pitchentic:presentation
```

**3. Answer a few questions.** You get `pitchentic/web/`, a built static website ready to upload anywhere, and a zip of it. To look at it locally, open `pitchentic/deck/index.html` in any browser and press <kbd>→</kbd>.

### Requirements

| Needed for | What |
|---|---|
| Generating a deck | Claude Code |
| Viewing and presenting | Any modern browser (Chrome, Edge, Safari, Firefox) |
| PNG/PDF export and screen checks *(optional)* | Python 3, a Chromium-based browser, and `python3 -m pip install Pillow` |

If the renderer doesn't find your browser automatically, point it there with `PITCHENTIC_BROWSER=/path/to/chrome`.

## How it works

```mermaid
flowchart LR
    A[Your repository] --> B[Discover<br/>stack, screens,<br/>models, brand]
    B --> C[Questionnaire<br/>format, purpose,<br/>slides, contact]
    C --> D{Customize?}
    D -- Yes --> E[Per-slide<br/>questions]
    D -- Surprise me --> F[Research<br/>competitors, market,<br/>trends, tech]
    E --> G[Slide plan]
    F --> G
    G --> H[Mock data<br/>shaped like<br/>your models]
    H --> I[Screen replicas<br/>HTML from SwiftUI,<br/>Compose, React,<br/>Flutter…]
    I --> J[Deck<br/>60fps runtime,<br/>device frames]
    J --> K[Check<br/>validator, render,<br/>fps measurement]
    K --> L[deck/ + PDF + PNGs]
```

| Phase | What happens |
|---|---|
| **1. Discover** | Detects the stack and reads product copy, routes and navigation, data models, design tokens, fonts, icons, pricing code, and git history. Secrets and `.env` files are never read. |
| **2. Questionnaire** | Asks the [questions below](#the-questionnaire), with options tailored to what it found in your code. |
| **3. Research** | *Surprise me* only: competitors and app-store listings, top-down and bottom-up market size, why-now trends, pricing benchmarks. Every figure is written down with its source and date. Searches use generic category terms, never your product's name. |
| **4. Slide plan** | A story arc for your purpose: one message per slide, with the evidence behind it. |
| **5. Mock data** | One consistent, deterministic fictional world in the exact shape of your models. Real seed and fixture data is preferred when the repo has it. |
| **6. Screens** | Rebuilds the chosen screens as HTML at the real device viewport, with literal values for every color, size, spacing, and string. Canvas and game renderers are ported from their drawing data. |
| **7. Deck** | Writes the slides, theme, entrances, builds, flows, and speaker notes. |
| **8. Check** | Runs the validator, renders every slide, checks overflow and contrast, measures frame rate in a browser, and traces every number back to its source. |
| **9. Deliver** | Builds the upload-ready website `pitchentic/web/` and its zip, plus `deck.pdf` and one PNG per slide. Nothing outside `pitchentic/` is touched. |

## The questionnaire

After a quick read of the repository, Pitchentic interviews you in a few short rounds:

1. **Format**: desktop 16:9 (screen share, meeting rooms) or mobile 9:16 (sent to phones and swiped vertically).
2. **How many slides.**
3. **Purpose**: raise investment, win customers, product launch or demo, internal update, or your own.
4. **Look**: your app's brand, dark & cinematic, light & editorial, or bold & colorful.
5. **Which slides**: checkbox lists of slides suggested for *your* project and purpose (for example "Live demo: plan → recipe → grocery list"), reconciled with the slide count.
6. **Contact slide**: whether to include one, using details you type or public ones found in the repo.
7. **Customize the slides?**
   - **Yes**: a few questions per slide covering the message, which flow to demo, and which numbers to show.
   - **No, surprise me**: it researches competitors, market size, trends, and your tech stack, then writes every slide itself, citing sources.

Facts only you know (traction, the ask, team) are asked once. Anything you skip is replaced with an honest substitute (shipped milestones instead of metrics, a next step instead of an amount) and flagged in the speaker notes. It is never invented.

## What you get

```text
pitchentic/
├── brief.md            # project summary, your answers, slide plan with evidence
├── research.md         # competitors, market, trends, tech — with sources and dates
├── evidence-map.md     # every claim → source; every screen → source files and approximations
├── web/                # ★ the built website — upload this folder as is
├── deck/               # the editable source of the deck
│   ├── index.html
│   ├── theme.css       # your brand tokens
│   ├── runtime/        # the presentation engine (no dependencies, works offline)
│   ├── screens/        # live HTML replicas of your app's screens
│   ├── mock/           # mock data shaped like your models
│   └── assets/         # fonts, logo, images from your repo
└── exports/            # deck.pdf, one PNG per slide, <name>-web.zip
```

### Publishing

`pitchentic/web/` is a finished static site: no build step, no dependencies, and every path is relative, so it works at a domain root or under any sub-path.

| Host | How |
|---|---|
| Netlify Drop, Cloudflare Pages, Vercel | Drag the `web/` folder or `exports/<name>-web.zip` into the dashboard |
| GitHub Pages | Commit the contents of `web/` to a `gh-pages` branch or a `/docs` folder |
| S3, GCS, any web server | Upload the contents of `web/` |
| Email or data room | Send the zip; it opens offline from `index.html` |

The build strips speaker notes from the public page, blocks search engines (`noindex` plus robots.txt), adds a favicon and link-preview tags, and fingerprints CSS/JS so a re-upload is never served stale. Rebuild with different options:

```bash
python3 skills/presentation/scripts/build_web.py pitchentic/deck --base-url https://pitch.example.com
```

`--base-url` turns on the slide-1 link preview image, `--index` allows search engines, and `--keep-notes` keeps speaker notes in the page.

<table>
<tr>
<td width="50%"><img src="docs/images/slide-live-demo.jpg" alt="An interactive, tilted iPhone showing a live replica of the app's home screen"><br><sub><b>Interactive device.</b> The audience watches you tap through the real flow. Arrow keys still drive the deck.</sub></td>
<td width="50%"><img src="docs/images/slide-browser.jpg" alt="A browser frame showing the web dashboard replica"><br><sub><b>Browser frame.</b> A long web page glides down and back, rendered at the real 1280px viewport.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/slide-title.jpg" alt="Title slide with drifting brand-colored glows"><br><sub><b>Brand theme.</b> Colors, fonts, and radii come from your design tokens.</sub></td>
<td width="50%"><img src="docs/images/slide-market.jpg" alt="Market sizing slide with TAM, SAM and SOM circles"><br><sub><b>Data slides.</b> Market circles, counters, bar charts, and self-drawing lines, all animated.</sub></td>
</tr>
</table>

<div align="center">
<img src="docs/images/mobile.jpg" alt="Four slides of the mobile 9:16 demo deck" width="80%"><br>
<sub><b>Mobile format (9:16).</b> Made to be sent to a phone: swipe up to advance, and the slide follows your finger.</sub>
</div>

## The presentation engine

A small, dependency-free runtime ([`skills/presentation/assets/runtime/`](skills/presentation/assets/runtime/)) built for 60fps:

- **Compositor-only motion.** Every transition, entrance, build, chart, and device flow animates only `transform` and `opacity` with the Web Animations API. It measured about 60 fps during transitions on real decks, including slides with four live device screens.
- **Transitions:** slide, rise, fade, zoom, and **shared-element morphs** (View Transitions API) that glide a logo or device from one slide to the next.
- **Entrances and builds:** rise, drop, scale, spring pop, blur, 3D tilt, mask wipe, staggered groups, and points revealed one press at a time.
- **Data:** counters that count up, bar charts that grow, lines that draw themselves, TAM/SAM/SOM circles, comparison tables, 2×2 maps, timelines.
- **Live devices:** iPhone, Android, iPad, tablet, browser window, laptop, or a bare card. Each shows an HTML replica that can play a flow with tap ripples, auto-scroll a long page, or be fully interactive.
- **Presenting:** keyboard, click, wheel, and touch; an overview grid; a presenter window with notes, timer, and next slide; deep links; autoplay for kiosks.
- **Robust:** scales to any window, respects reduced motion, prints one slide per page, and works from `file://` with no server.

### Keyboard

| Key | Action |
|---|---|
| <kbd>→</kbd> <kbd>↓</kbd> <kbd>Space</kbd> <kbd>PageDown</kbd> | Next build, then next slide |
| <kbd>←</kbd> <kbd>↑</kbd> <kbd>PageUp</kbd> <kbd>Backspace</kbd> | Back |
| <kbd>Home</kbd> / <kbd>End</kbd> | First / last slide |
| number + <kbd>Enter</kbd> | Go to that slide |
| <kbd>O</kbd> or <kbd>G</kbd> | Overview grid |
| <kbd>S</kbd> | Presenter window (notes, timer, next slide; kept in sync) |
| <kbd>F</kbd> | Full screen |
| <kbd>B</kbd> or <kbd>.</kbd> | Black screen |
| <kbd>?</kbd> | Shortcut help |

### URL flags

| URL | Effect |
|---|---|
| `index.html#/5` | Open slide 5 |
| `?static` | No motion, every build visible (used by the exporter) |
| `?build=all` | Show all builds |
| `?presenter` | Open as the presenter view |
| `?autoplay=6` | Advance every 6 s and loop, for kiosks and booths |
| `?motion` | Ignore the OS reduced-motion setting |

### A slide in markup

Decks are plain HTML, so they are easy to tweak by hand after generation:

```html
<section class="pe-slide" data-pe-title="Live demo">
  <div class="pe-split">
    <div class="pe-col">
      <div class="pe-kicker" data-pe-enter="fade">Live demo</div>
      <h2 class="pe-h1" data-pe-enter="rise">Plan, cook, shop.</h2>
      <p class="pe-lead" data-pe-build="1">Revealed on the next key press.</p>
    </div>
    <div class="pe-device" data-device="iphone" data-viewport="402x874"
         data-flow="screens/home.html|screens/recipe.html|screens/list.html"
         data-taps="50,40|50,93|" data-pe-enter="float" style="width: 420px"></div>
  </div>
  <aside class="pe-notes">Speaker notes for the presenter window.</aside>
</section>
```

The full reference is in [`references/runtime-api.md`](skills/presentation/references/runtime-api.md).

### Try the demo

```bash
python3 -m http.server 8765
```

Then open `http://localhost:8765/examples/demo-deck/` (desktop) or `http://localhost:8765/examples/demo-deck/mobile.html` (mobile). Opening `examples/demo-deck/index.html` directly in a browser works too.

## Supported stacks

Screens are translated from code, so no toolchain needs to be installed.

| Platform | Frameworks |
|---|---|
| **Web** | React, Next.js, Vue, Nuxt, Svelte, Angular, server-rendered templates; Tailwind resolved to literal CSS |
| **iOS** | SwiftUI, UIKit |
| **Android** | Jetpack Compose, XML layouts |
| **Cross-platform** | Flutter, React Native, Expo, .NET MAUI, Kotlin/Compose Multiplatform, Ionic |
| **Canvas & games** | Skia, CanvasKit, SpriteKit, Flame, and physics scenes, ported from their drawing data (palettes, geometry, sizes) |

Native controls are mapped to CSS with platform-accurate metrics (navigation bars, tab bars, sheets, lists, switches, Material components), and every approximation is recorded in `evidence-map.md`.

## Principles

- **Replicate, never invent.** Screens come from real UI code, and UI copy is copied from the source, never paraphrased. Planned features are labelled as planned.
- **Mock data is a prop, not a claim.** Business numbers come only from you. Researched figures carry a source and a date. Demo data is labelled on the slide.
- **Your code is untouched.** Everything is written to `pitchentic/`. Nothing is built, run, installed, or committed.
- **Private by default.** Web research uses generic category queries. Looking up your own product's public listing needs your OK first.
- **Offline and self-contained.** The deck loads nothing from the network, so you can zip it, email it, or present it from a USB stick.

## Scripts

All scripts use only the Python standard library, except the PDF export, which needs Pillow.

| Script | Purpose |
|---|---|
| `scripts/validate_deck.py deck/index.html --expect-slides 10 --brief brief.md` | Checks structure, titles and notes, the contact slide, missing files, network loads, layout-property animations, placeholder text, and that `research.md` and `evidence-map.md` exist. Lists every figure that needs a source. |
| `scripts/build_web.py pitchentic/deck` | Builds the upload-ready site `pitchentic/web/` and its zip: notes removed, favicon and meta added, noindex, fingerprinted assets, `_headers`, and a missing-file and network check. Options: `--base-url`, `--index`, `--keep-notes`, `--no-pdf`, `--no-zip`. |
| `scripts/export_deck.py deck/index.html` | Writes one PNG per slide (fully built, no motion) and `deck.pdf`. Options: `--out`, `--scale`, `--no-pdf`. |
| `scripts/render_html.py` | Headless-Chromium renderer (over CDP, standard library only) used for screen checks and export. Adapted from [Storify](https://github.com/techtory-io/storify). |

## Repository layout

```text
.
├── .claude-plugin/
│   ├── plugin.json              # plugin manifest
│   └── marketplace.json         # marketplace entry
├── skills/presentation/
│   ├── SKILL.md                 # the /pitchentic:presentation workflow
│   ├── references/              # questionnaire, discovery, screen reconstruction,
│   │                            # mock data, research, slide catalog, design, runtime API
│   ├── assets/runtime/          # pitchentic.css, pitchentic.js, pitchentic-screen.js
│   ├── assets/templates/        # deck, theme, and brief starters
│   └── scripts/                 # build_web.py, validate_deck.py, export_deck.py, render_html.py
├── examples/demo-deck/          # the Kettle demo (desktop + mobile)
└── docs/images/                 # README images
```

## Troubleshooting

**A screen or the deck looks like unstyled text.** Some editors and apps preview HTML files as a static snapshot without their linked CSS, fonts, and scripts. Open `deck/index.html` in a real browser, or serve the folder with `python3 -m http.server` inside `pitchentic/deck`. Open the deck, not a single file from `screens/`.

**Export says no browser was found.** Install Chrome, Edge, Brave, or Chromium, or set `PITCHENTIC_BROWSER` to its executable.

**The PDF wasn't written.** Install Pillow with `python3 -m pip install Pillow`. The PNGs are still exported without it.

**A transition stutters.** Usually a large blurred element is moving, or an iframe is loading mid-transition. Devices on the current, previous, and next two slides are preloaded; keep heavy effects static.

## FAQ

**Does it run my app?**
No. It never builds, installs, or launches anything. Screens are rebuilt from the UI source code.

**Will the screens match my app exactly?**
Layout, colors, fonts, spacing, and copy come from literal values in your code. Platform chrome and runtime-drawn content are close approximations, and each one is listed in `evidence-map.md`. If your repository has store screenshots, they are used as a geometry reference.

**Is my data or code sent anywhere?**
Only what Claude Code itself processes. The research phase searches the web with generic category terms (for example "mobile puzzle games market revenue"), never your product's name, unless you allow it.

**Can I edit the deck afterwards?**
Yes. It's plain HTML and CSS with documented `data-pe-*` attributes. Change a headline, reorder slides, or swap a screen by hand, or ask Claude to do it.

**How do I share it?**
Upload `pitchentic/web/` to any static host and send the link, or send `exports/<name>-web.zip`, which opens offline in any browser. Send `exports/deck.pdf` when motion doesn't matter.

**Does it make videos?**
No, by design. A live deck stays sharp and interactive. For store videos and screenshots, see the sister plugin [Storify](https://github.com/techtory-io/storify).

## Contributing

Issues and pull requests are welcome. Before opening a PR:

```bash
claude plugin validate .
```

```bash
python3 skills/presentation/scripts/validate_deck.py examples/demo-deck/index.html
```

```bash
python3 skills/presentation/scripts/export_deck.py examples/demo-deck/index.html --out /tmp/pitchentic-check
```

Keep the runtime dependency-free and compositor-only (`transform` and `opacity`), and document every new attribute in `references/runtime-api.md`.

## License

[MIT](LICENSE). `render_html.py` is adapted from [Storify](https://github.com/techtory-io/storify) (MIT).
