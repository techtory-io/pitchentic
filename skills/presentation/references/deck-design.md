# Deck design: story, layout, type, motion

## Story

- **One idea per slide.** If a slide needs two headlines, it is two slides (or one slide with builds).
- **The product early and often.** The real UI appears by slide 3, and the demo is the emotional center. Abstract slides (market, model) sit between product moments, not in a long block.
- **Headlines are sentences that carry the point** ("Dinner planned in 30 seconds"), not labels ("Solution"). The label goes in the small `pe-kicker` above.
- **Audience first:** investors hear problem → product → market → business → proof → team → ask; customers hear their problem → cost → product → fit → results → next step; launch audiences hear hook → product → features → try it → availability.
- **Speaker notes** on every slide: what to say in 20–40 seconds, what to click, which taps work on interactive screens, sources for numbers.

## Layout

- Canvas: 1920×1080 (desktop) or 1080×1920 (mobile). Author in px; the runtime scales.
- Margins: the slide padding (`--pe-pad-x`, `--pe-pad-y`) is the safe area; only backgrounds and intentional device bleeds cross it.
- A consistent grid: `pe-split` (text | visual), `pe-split-wide`, `pe-grid-2/3/4`, centered statements. Alternate layouts between consecutive slides so the deck has rhythm.
- **Desktop:** text left, device right is the default rhythm; flip it for variety. Phones at 380–460 px wide; browser frames 1000–1300 px wide.
- **Mobile:** one column. Kicker + headline at the top third, the device or visual filling the rest, bleeding off the bottom edge when it helps. Phones 520–640 px wide. At most 3 bullets or 2 stats per slide. Vertical swipe; tap targets ≥ 88 px.
- **Hierarchy:** one dominant element per slide (the headline or the device), at most one supporting line at roughly 40% of the headline size, small proof (source, tag) last.
- **Devices:** tilt with flat rotation (`pe-tilt-left/right`, ±8–14°) or gentle perspective (`pe-perspective`); never so far that the screen becomes unreadable. Never cover a screen with text.

## Type

- Display font: the brand's when available; otherwise a clean grotesque (system UI). Body the same family or a matching text cut.
- Sizes on the desktop canvas: hero 120–140, h1 96–110, h2 64–76, lead 34–40, body 28–32, minimum 22 (footnotes 18). Mobile canvas: everything ~15% larger, minimum 28.
- Tight tracking on big type (-0.02 to -0.035em), `text-wrap: balance` on headlines, max ~30 characters per headline line.
- Contrast: 4.5:1 for body text, 3:1 for text over 48px. Check text over gradients and glows at their brightest point.
- Numbers use `font-variant-numeric: tabular-nums` (the `pe-num` class) so counters don't wobble.

## Color

- From the brand: `--pe-accent` is the app's primary; `--pe-accent-2` a secondary or a lighter tint. Background dark or light per the chosen look; one accent per slide area.
- Use `pe-accent-bg` for at most one or two emphasis slides (the ask, a key number).
- Glows (`pe-glow`) at most on the title, one middle beat, and the close.

## Motion (60fps rules)

The runtime handles transitions, entrances, builds, counters, chart growth, device flows, parallax, and morphs with the Web Animations and View Transitions APIs on `transform` and `opacity`. Use it, and keep within these rules:

1. **Compositor-only properties.** Animate `transform` and `opacity`. `filter: blur()` only on small elements and only for entrances (`blur` preset). Never animate `width`, `height`, `top/left`, `margin`, `padding`, `font-size`, `box-shadow`, or `background-position` on anything large. Custom CSS animations follow the same rule (`validate_deck.py` checks).
2. **Few things move at once.** One transition + one group of entrances; a live device flow only after the entrances finish (`data-flow-delay` ≥ 1200 ms).
3. **Durations:** slide transitions ~800 ms with the expo-out curve (built in); entrances 600–1000 ms; staggers 60–140 ms; counters ~1.6 s; nothing over 1.4 s except ambient loops.
4. **Meaningful motion:** entrances follow reading order (kicker → headline → body → visual); a build reveals what the speaker is about to say; morphs connect the same object across slides (logo, a device, a number).
5. **Ambient motion is slow and subtle:** glows drift over 20 s+, `pe-float-loop` bobs ±10 px over 6 s. At most one ambient loop per slide.
6. **Reduced motion:** the runtime switches to fades and instant entrances when the OS asks; don't fight it.
7. **Heavy things load early:** devices on the next slide preload; a device whose first screen is heavy should not be the first thing that animates on a slide.
8. **Large blurred layers stay still.** Glows are pre-blurred and only translate/scale; never animate the blur radius of a large element.

## Transitions

- Deck default: `slide` (desktop) or `rise` (mobile).
- `zoom` for the opening and the closing.
- `morph` when consecutive slides share an element (`data-pe-morph` on both).
- `fade` when the background changes dramatically (dark → light).
- `none` for builds that pretend to be the same slide.
