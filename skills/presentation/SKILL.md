---
name: presentation
description: Turns any web, native mobile (SwiftUI, UIKit, Jetpack Compose, Android XML) or cross-platform (Flutter, React Native, Expo, .NET MAUI, Kotlin Multiplatform, Ionic) codebase into an interactive HTML pitch presentation with smooth 60fps animations. It interviews the user (desktop or mobile format, number of slides, purpose of the pitch, which slides from a list suggested for this project and purpose, the contact slide, and whether to customize each slide or let Pitchentic research and surprise them), reads the code, generates realistic mock data from the app's data models, rebuilds the app's real screens as live HTML replicas inside device frames (clickable and animated, not videos), researches competitors, market size and the tech stack when asked, and delivers an upload-ready static website (plus an offline deck, presenter view, overview grid, and PDF export). No app build, simulator, or emulator is needed. Invoke when the user runs /pitchentic:presentation, or asks to make a pitch deck, investor deck, sales deck, demo-day deck, product presentation, or slides from a repository.
user-invocable: true
---

# Pitchentic: presentation

## Mission

Make the presentation a founder, product lead, or sales engineer would want to give about this app: a short, honest story with the product itself as the proof. Read the repository, interview the user, generate believable mock data shaped exactly like the app's models, rebuild the app's real screens as HTML replicas, and place them as **live, interactive screens** inside device frames on animated slides. The end result is a built static website, `pitchentic/web/`, ready to upload to any host as is, plus a zip of it; it opens in any modern browser, runs at the display's frame rate, works offline, and exports to PDF.

The app is never built, installed, or launched. A SwiftUI or Compose screen is translated to HTML/CSS the same way a React screen is.

Paths in this file (`scripts/…`, `references/…`, `assets/…`) are relative to this skill's directory.

## Non-negotiable principles

1. **Replicate, never invent product.** Every screen shown is a translation of real UI code: the same layout, components, strings, tokens, icons, and states. Never add a screen, control, or capability the code does not have. When a slide talks about a feature that is planned, say "planned" or "roadmap" on the slide.
2. **Mock data is labelled as such; business facts are never invented.** Mock data fills the app's UI so it looks lived-in. It never becomes a claim. Traction, revenue, users, growth, retention, the raise, valuation, team bios, customer logos, testimonials, awards, and partnerships appear only when the user supplied them (or they are in the repository's own docs and the user confirmed them). Researched figures (market size, competitor facts) carry a source and date on the slide or in the notes.
3. **Research honestly.** Facts about competitors and markets come from pages fetched in this run, never from memory. Search only with generic category terms: never send the user's unreleased product name, private details, or code to a search engine. If the web is unavailable, say so and mark the research as not performed.
4. **60fps or it does not ship.** Everything that moves animates `transform` or `opacity` (and, sparingly, `filter` or `clip-path` on small elements). No layout-property animation, no JS-driven per-frame layout, no autoplaying video as a substitute for a live screen. Respect `prefers-reduced-motion`. The runtime in `assets/runtime/` already follows these rules: use it, do not hand-roll a slide engine.
5. **Offline and self-contained.** The deck loads nothing from the network: fonts, images, icons, and libraries are copied into the deck folder. It must work by double-clicking `index.html`.
6. **Protect the project.** Write only inside `pitchentic/` at the repository root. Do not modify app source, commit, install dependencies, run the app, access production systems, or read secrets (`.env` values, keys, tokens, signing files, user databases). Ask before installing anything.
7. **Be honest about the method.** The delivery report says that screens are rebuilt from code with mock data, lists every approximation, every researched source, and every placeholder the user still has to fill.

## Workflow

### Phase 0 — Check the environment and earlier work

```bash
python scripts/render_html.py --check
```

The deck itself needs nothing but a browser. The renderer (Python 3 standard library plus any Chromium-based browser; Pillow for PDF) is used for screen checks and the PNG/PDF export. If no browser is found, carry on and skip those steps, telling the user how to enable them.

If `pitchentic/brief.md` already exists, ask once: **update the existing deck** (reuse answers, screens, mock data, research; ask only what changed) / **make a new deck** (write to `pitchentic/<slug>/`, keep the old one).

### Phase 1 — Understand the project (before asking anything)

The interview suggests slides for *this* project, so read first. Read `references/project-discovery.md` and do a focused pass, about a few minutes, not a full audit:

1. **Platform and stack:** web (React, Next.js, Vue, Nuxt, Svelte, Angular, Rails/Django templates…), native iOS (SwiftUI, UIKit), native Android (Compose, XML), cross-platform (Flutter, React Native, Expo, .NET MAUI, KMP/Compose Multiplatform, Ionic/Capacitor). Note every target (a repo can have a web app and a mobile app).
2. **What the product does:** README, landing-page copy, store listing text, onboarding strings, app name and tagline, `package.json`/`pubspec.yaml`/`Info.plist`/`AndroidManifest.xml` descriptions.
3. **Screens and flows:** routes/navigation graph, the 5–10 screens that best show the value, and the 1–3 flows worth demoing (entry → key action → result).
4. **Data models:** types, schemas, entities, DTOs, ORM models, GraphQL/OpenAPI specs, fixtures, seeds, previews, Storybook stories. These shape the mock data.
5. **Brand:** colors, fonts, logo, app icon, radii, light/dark default, illustration style. Record the file each value came from.
6. **Business signals already in the repo:** pricing tables, plans, paywall copy, analytics events, feature flags, roadmap docs, changelogs, `docs/`, existing decks. Treat numbers here as unconfirmed until the user confirms them.
7. **Contact candidates:** author fields, website and support URLs, social links, `CODEOWNERS`. Never harvest personal emails from git history.

Write `pitchentic/brief.md` from `assets/templates/brief-template.md` with what was found and the evidence paths.

### Phase 2 — The questionnaire

Read `references/questionnaire.md` and follow it exactly. It defines every question, the options, how suggestions are generated, and how answers are reconciled. In short:

Use the `AskUserQuestion` tool (at most four questions per call, two to four options each, the recommended option first and marked "(Recommended)"; the user can always type their own answer). When the tool is unavailable, ask the same questions as a short numbered list and wait. Skip anything the user's request already answered.

1. **Round 1 — shape:** format (desktop 16:9 or mobile 9:16), number of slides, purpose of the pitch, and the look.
2. **Round 2 — slides:** checkbox lists (multi-select questions) of slide titles suggested from `references/slide-catalog.md` for this purpose and this project, written with the project's own names and screens. Reconcile the picks with the slide count.
3. **Round 3 — contact and customization:** whether to include a contact slide and with what details (ask for the details in plain text), and whether to customize the slides: **yes** (per-slide questions) or **no, surprise me** (research and decide).
4. **Round 4 —** either the **per-slide customization** rounds, or, for "surprise me", go straight to Phase 3 research.
5. **Facts round (both paths, only when needed):** one short request for the facts the code cannot know and the chosen slides need (traction, the ask, team, pricing, customers). Anything the user does not give is left out or replaced as `references/questionnaire.md` describes, never invented.

Record every answer in the "Interview" section of `brief.md`.

**When nobody can answer** (non-interactive run, or "just do it"): desktop format, 10 slides, purpose inferred from the repository (default: product demo), brand look, the recommended slides, no contact slide unless public contact details exist in the repo (then a contact slide with only those), surprise-me path with research. Record that these were defaults.

### Phase 3 — Research (for "surprise me", or when a customized slide asks for it)

Read `references/research-playbook.md`. Depending on the purpose and the chosen slides:

- **Competitors and alternatives:** 4–8 real products found by category searches, with positioning, pricing model, platforms, and a fair comparison on dimensions the code supports.
- **Market size:** top-down figures from cited reports *and* a bottom-up estimate with every assumption written down. Never present a single unsourced TAM.
- **Trends and "why now":** dated, cited.
- **Tech stack and architecture:** from the code itself: platforms, frameworks, notable engineering (offline-first, real-time sync, on-device ML, accessibility, test coverage, CI), presented as strengths only where the code shows them.
- **Business model benchmarks:** how comparable products price, from their public pricing pages.

Write `pitchentic/research.md` with every source URL and the date fetched. Each slide that uses research cites it in a `.pe-source` line or in the speaker notes.

### Phase 4 — Story and slide plan

Read `references/deck-design.md` (narrative, layout, typography, motion) and the entry for each chosen slide in `references/slide-catalog.md`.

For each slide write, in `brief.md` → "Slide plan": the title, the one message (a sentence a listener should remember), the visual (which screen or flow, chart, table, or diagram), the motion (enter style, builds, transition), the speaker notes in 2–4 sentences, and the evidence for every claim (code path, user answer, or research source). One idea per slide; the product appears early (by slide 3 at the latest) and often.

Map the demo moments to real flows: which replica screens each device shows, which taps the flow animates, which device is interactive.

### Phase 5 — Mock data

Read `references/mock-data.md`. Generate one consistent world of demo data from the app's models: same field names, types, units, enums, formats, lengths, and limits; one cast of fictional people and entities reused across every screen; dates relative to a fixed "today"; numbers that look like a healthy but modest account, never a claim. Prefer the repository's own fixtures, previews, and seeds; extend them only as needed.

Write it as `pitchentic/deck/mock/mock.js` (`window.PITCH_MOCK = {…}`, so replicas can read it from `file://`) plus a readable `mock/README.md` listing each dataset, the model it follows (file path), and what is synthetic.

### Phase 6 — Rebuild the screens

Read `references/screen-reconstruction.md`. For each screen the slide plan uses:

1. Read the whole screen: the component and its children, the theme/tokens, the strings in the deck's language, the assets, and the state to show. Resolve every value to a literal.
2. Write `pitchentic/deck/screens/<name>.html` at the target's logical viewport (for example 402×874 for iPhone, 412×915 for Android, 1440×900 for a desktop web app), with shared tokens in `screens/shared.css`. Render content from `../mock/mock.js` with a few lines of plain JS so every screen shows the same world.
3. Copy the fonts, icons, and images the screen uses into `pitchentic/deck/assets/` and reference them relatively.
4. Wire the real navigation: elements that navigate in the app get `data-goto="other-screen.html"` (or `"back"`); local toggles get `data-toggle-class`. Load `../runtime/pitchentic-screen.js` in every screen so an interactive device keeps the deck's keyboard working.
5. Render each screen once for review (`python scripts/render_html.py screens/home.html -o ../../.pitchentic-work/home.png --width 402 --height 874 --scale 2`, outputs under `pitchentic/.pitchentic-work/`), compare it against the code with the fidelity checklist, and fix every difference and every renderer warning.
6. Log approximations (substituted fonts, SF Symbols drawn as SVG, platform controls drawn by hand, runtime-computed values) in `pitchentic/evidence-map.md`.

Unlike screenshots, the replicas **stay in the deck**: they are the live screens.

### Phase 7 — Build the deck

Read `references/runtime-api.md` and start from `assets/templates/deck.html`.

1. Copy `assets/runtime/` into `pitchentic/deck/runtime/` (all three files).
2. Write `pitchentic/deck/theme.css` from the brand: `--pe-bg`, `--pe-fg`, `--pe-accent`, `--pe-accent-2`, surfaces, fonts (with `@font-face` pointing at `assets/fonts/`), radius. Check text contrast (4.5:1 for body, 3:1 for large text).
3. Write `pitchentic/deck/index.html`: `<html data-pe-format="desktop|mobile" lang="…">`, one `<section class="pe-slide">` per planned slide with `data-pe-title`, the layout recipe from the slide catalog, enter animations (`data-pe-enter`, `data-pe-stagger`), builds (`data-pe-build`) where the speaker reveals a point, counters (`data-pe-count`) for real numbers, charts that grow or draw, devices (`.pe-device` with `data-device`, `data-viewport`, `data-src` or `data-flow`, `data-taps`, `data-interactive`, `data-scroll`), shared-element morphs (`data-pe-morph`) between consecutive slides, and `<aside class="pe-notes">` speaker notes on every slide.
4. Desktop format puts phone screens in device frames beside the message; web apps go in a `browser` (or `laptop`) frame. Mobile format makes the screen the hero: one large device or a full-bleed screen, text above it, vertical transitions.
5. Keep motion purposeful: one transition style for the deck plus at most two accents (a `zoom` for the opening and closing, `morph` where an element continues), entrances of 600–1000 ms, staggers of 60–140 ms, at most one live element moving at once per slide.

### Phase 8 — Check

```bash
python scripts/validate_deck.py pitchentic/deck/index.html --expect-slides <n> --brief pitchentic/brief.md
python scripts/export_deck.py pitchentic/deck/index.html --out pitchentic/.pitchentic-work/check
```

1. Fix every `[FAIL]`, and every `[WARN]` that is not a deliberate choice (the validator also warns when `research.md` or `evidence-map.md` is missing next to the brief: write each screen's entry as you build it in Phase 6, not at the end). Trace every figure the validator lists to the brief's evidence column.
2. Look at every exported slide image (and a contact sheet of all of them): nothing clipped or overflowing the canvas, the headline is the first thing seen, text is at least 22px on desktop and 28px on mobile, contrast is sufficient, devices are not cut off unless on purpose, screens look like the app.
3. Open the deck in a browser when one is available to you (serve the folder with `python -m http.server` if the preview cannot load local files), step through every slide and build, and confirm: no console errors, flows advance, interactive devices respond, morphs connect, back navigation shows complete slides. Measure the frame rate during a few transitions (a `requestAnimationFrame` loop; average frame time near the display's refresh interval, no repeated long frames). Fix anything that stutters: usually too many simultaneously animating layers, a large blurred element moving, or an iframe loading mid-transition (preload it on the previous slide).
4. Re-read every slide against the evidence: no invented business fact, every researched number sourced, mock data never presented as traction.

### Phase 9 — Deliver

1. Unless the user declined it, export the PDF and PNGs to `pitchentic/exports/` with `scripts/export_deck.py` (static, fully built slides; screen flows show their first screen).
2. **Build the website** (always; this is the deliverable):

   ```bash
   python scripts/build_web.py pitchentic/deck
   ```

   It writes `pitchentic/web/` (index.html at the root, every path relative, so it works on any static host and under any sub-path) and `pitchentic/exports/<name>-web.zip`. It removes speaker notes from the page source, adds a favicon, description and Open Graph tags, blocks search engines (`noindex` + robots.txt), fingerprints CSS/JS with `?v=<hash>`, copies `deck.pdf` and slide 1 as `og.png`, writes `_headers`, and fails on missing files or network loads. Pass `--base-url https://…` when the user knows the address (link previews then show slide 1), `--index` only if they want it findable, `--keep-notes` only if they asked. Serve `web/` once (`python3 -m http.server` inside it) and check a few slides before handing it over.
3. Delete `pitchentic/.pitchentic-work/`.
4. Tell the user how to open it: double-click `deck/index.html` in a real browser, or serve the folder (`python3 -m http.server` in `pitchentic/deck`) and open `http://127.0.0.1:8000/`. Some editors' and apps' built-in file previews show a static snapshot of an HTML file without its linked CSS, fonts and scripts, so a screen opened there looks like unstyled text even though the deck is fine. Never point the user at a single `screens/*.html` file in such a preview.
5. Confirm nothing outside `pitchentic/` changed (`git status` when it is a git repository).

Final structure:

```text
pitchentic/
├── brief.md            # project summary, interview answers, slide plan with evidence
├── research.md         # competitors, market, trends, tech stack — with sources and dates (when researched)
├── evidence-map.md     # every claim → source; every screen → source files; approximations
├── deck/               # the presentation: open index.html, or zip and share this folder
│   ├── index.html
│   ├── theme.css
│   ├── runtime/        # pitchentic.js, pitchentic.css, pitchentic-screen.js
│   ├── screens/        # live HTML replicas of the app's screens + shared.css
│   ├── mock/           # mock.js and README.md
│   └── assets/         # fonts, logo, icons, images copied from the repo
├── web/                # THE DELIVERABLE: built static site, upload this folder as is
│   ├── index.html      # deck without speaker notes, + favicon, meta, noindex
│   ├── deck.pdf, og.png, robots.txt, _headers
│   └── runtime/ screens/ mock/ assets/ theme.css
└── exports/            # deck.pdf, slides/*.png, <name>-web.zip
```

The final message states: where the built website and its zip are and how to publish them (drag the zip or the `web/` folder into Netlify Drop, Cloudflare Pages, or Vercel; upload the folder's contents to S3, GitHub Pages, or any web server; nothing to install or build), that notes were removed and search engines are blocked; where the editable deck is and how to open it (double-click `pitchentic/deck/index.html`, or `python -m http.server` in that folder for browsers that restrict local iframes); the keyboard controls (→/Space next, ← back, O overview, F full screen, S presenter window with notes and timer, B black screen, number + Enter to jump); the format and slide list with what each shows; which screens are interactive; the answers used and which were defaults; the research sources; the placeholders and facts the user still needs to supply; the approximations in the screens; that the data on screens is mock data; and that the app source was not changed.

## Failure handling

- **A screen cannot be determined from code** (server-driven UI, remote config, WebView of a remote site, runtime-built game scenes): pick another screen for that moment, or ask the user for one screenshot to place as an image in the device, and record it.
- **Assets the browser cannot load** (Android vector drawables, PDF/HEIC, asset-catalog symbols, Lottie/Rive): convert a copy into `deck/assets/` as `references/screen-reconstruction.md` describes, or use a representative static frame; never substitute unrelated art.
- **No web access for research:** ask the user for competitor names, links, or reports. Without them, build the competition and market slides from what the user knows, label them, and say in the report that research was not performed. Never fall back to memory for figures.
- **The user wants an invented number** ("just put 10k users"): explain that the deck must survive due diligence; offer a clearly labelled target or goal ("Goal: 10k users by Q4") instead.
- **Slide picks do not match the slide count:** follow the reconciliation rules in `references/questionnaire.md`; never silently drop a slide the user picked.
- **A web app that needs a backend:** replicas never call APIs. Everything renders from `mock/mock.js`.
- **The renderer is unavailable:** build and validate the deck anyway (`validate_deck.py` needs only Python), skip the PNG/PDF export, and tell the user how to enable it or how to print to PDF from the browser (the runtime has print styles: one slide per page).
- **Very large repository or many apps:** ask which app or target the pitch is about before Phase 1 goes deep.

## Example requests

- `/pitchentic:presentation`
- "Make an investor pitch deck from this repo."
- "/pitchentic:presentation for our demo day, mobile format, 6 slides."
- "Turn this Flutter app into a sales presentation for gyms."
- "Make a product launch presentation of the web dashboard with a live demo slide."
- "Update the pitch deck with the new onboarding screens."
