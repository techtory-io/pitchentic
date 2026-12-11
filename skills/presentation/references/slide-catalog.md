# Slide catalog

Every slide Pitchentic suggests, what it must contain, where its content comes from, and how to lay it out with the runtime. Use it to build the Round 2 suggestions (rewritten in the project's own words) and to plan each slide.

## Sequences by purpose

Slides in narrative order. **Bold** = recommended for that purpose at the default length. Counts include the title slide and the contact slide.

| Purpose | 5 slides | 10 slides (default) | 12–15 slides adds |
|---|---|---|---|
| **Raise investment** | Title, Problem, Demo, Why us, Contact | **Title, Problem, Solution, Live demo, Market, Business model, Traction, Competition, Team, Ask + contact** | Why now, Go-to-market, Tech & moat, Roadmap, Vision, Use of funds |
| **Win customers** | Title, Their problem, Demo, Results/ROI, Next step | **Title, Their problem, Cost of the status quo, Solution, Live demo, Key features, How it fits (integrations/platforms), Results/ROI, Pricing, Next step + contact** | Case study, Security & trust, Onboarding plan, Support, Roadmap |
| **Product launch / demo** | Title, Problem, Demo, Features, Try it | **Title, Hook, Problem, Meet the product, Live demo, Key features, Try it (interactive), Platforms, What's next, Contact** | How it works, Design details, Tech under the hood, Availability & pricing |
| **Internal / stakeholders** | Title, Summary, Progress, Next, Decisions | **Title, Summary, Goals, What shipped (demo), Metrics, Learnings, Risks, Roadmap, Decisions needed, Contact/owners** | Team & capacity, Budget, Dependencies, Timeline |

Mapping for other purposes: hackathon / demo day → product launch (short); accelerator or grant application → raise investment (add "Impact" and "Milestones"); partnership → win customers ("How we fit together"); recruiting → product launch + "Team" + "Culture" + "Open roles"; school or portfolio project → product launch + "Tech under the hood".

## Slides

For each: **Message** (what the listener should remember), **Content and sources**, **Needs from the user**, **Desktop layout**, **Mobile layout**, **Motion**.

### Title
- Message: what this is, in one line.
- Content: app name or logo, a one-line value proposition (from README/store copy, sharpened), optional hero device with the most recognizable screen, presenter name/date when given.
- Desktop: `pe-split` — headline left, tilted phone or browser right; or centered `pe-hero` with the app icon above. Mobile: icon, `pe-hero`, one line, the device below bleeding off the bottom.
- Motion: slide transition `zoom`; icon `pop`, headline `rise`, device `float`. Give the logo `data-pe-morph="logo"` to carry it into slide 2.

### Hook / Problem
- Message: the pain, felt, in the audience's words.
- Content: one sharp statement, optional 1–3 facts **with sources** (research) or a short scenario. For investors, who has the problem and how often; for customers, their own process.
- Needs: nothing; figures need sources.
- Desktop: big `pe-h1` statement, a `pe-grid-3` of `pe-stat` with counters, a `.pe-source` line. Mobile: statement, stats stacked.
- Motion: statement `rise`; stats staggered 120 ms with `data-pe-count`; optional builds to reveal each fact as you speak.

### Why now
- Message: something changed that makes this possible or urgent.
- Content: 2–3 dated, cited shifts (platform change, regulation, cost curve, behavior).
- Layout: `pe-timeline` or three `pe-card`s. Motion: staggered `rise`.

### Solution / Meet the product
- Message: the product, in one sentence, with the main screen as proof.
- Content: one-line description, 3 benefit bullets tied to real features, the app's hero screen in a device.
- Desktop: `pe-split` — text left (`pe-list` with `left` entrances), device right (`float`, `data-pe-depth` for parallax). Mobile: headline, device large, bullets as `pe-chips`.
- Motion: device enters with `float`; bullets stagger 110 ms.

### Live demo (flow)
- Message: it works, and it's simple.
- Content: a real flow of 2–4 replica screens with taps (`data-flow`, `data-taps`), captions that change with builds, or several devices each showing one step.
- Desktop: a centered phone with step captions left (`data-pe-build` per step), or a `browser` frame for web apps with `data-scroll` on long pages. Mobile: one full-height device, caption above.
- Motion: `data-flow-interval` 2400–3200 ms; the tap ripple shows where to tap. Keep everything else still while the flow runs.

### Try it (interactive)
- Message: touch it.
- Content: one device with `data-interactive`, the screen wired with `data-goto` along real routes, a one-line instruction.
- Note in speaker notes which taps work. Keep the flow short and dead-end free (every screen has a way back).

### Key features
- Message: the 3 (max 4) things that make it worth using.
- Content: each feature → a real screen crop or small device + one line. Features must exist in code.
- Desktop: `pe-grid-3` of `pe-card`s, each with a small `card` device; or alternating feature rows with builds. Mobile: one feature per build, the device swapping via `data-flow` or builds.
- Motion: cards stagger; or `morph` the device between consecutive feature slides.

### How it works
- Message: the mechanism in 3 steps.
- Layout: 3 numbered `pe-card`s or a `pe-timeline`; optional arrows as inline SVG drawn with `data-pe-draw`.

### Platforms (web + mobile)
- Message: wherever the user is.
- Content: the same account shown on each real target (browser + phone + tablet), only targets the code has.
- Layout: `pe-stage` with a `laptop`/`browser` device and a phone overlapping it. Motion: browser `rise`, phone `float` 200 ms later.

### Market size
- Message: the opportunity is big enough, and you understand it precisely.
- Content: TAM/SAM/SOM from research — top-down figures **with sources** and a bottom-up calculation (users × price × frequency) with assumptions in the notes.
- Layout: `pe-market` circles beside a short explanation; or a bottom-up equation with counters. `.pe-source` required.
- Motion: circles `scale` staggered, SOM `pop`; counters.

### Competition
- Message: where this fits and why it wins for its audience.
- Content: 4–6 real alternatives from research (including "do nothing" / spreadsheets), compared on dimensions the code supports. Never disparage; never use competitor logos (names in text are fine).
- Layout: `pe-table` with the product's column marked `is-us`, rows as builds; or a `pe-map` 2×2 with dots placed by `--x`/`--y`. Mobile: table with at most 3 competitors, or the map.
- Motion: rows build one by one; map dots `pop` staggered, the product's last.

### Business model / Pricing
- Message: how it makes money, simply.
- Content: plans and prices from the code (paywall, plan constants, Stripe price IDs → names only) or the user; researched comparables labelled as such.
- Layout: 2–3 `pe-card`s as plan tiers, the main one highlighted with `pe-accent-bg`. Motion: tiers rise, highlighted one `pop`.

### Traction / Metrics
- Message: it's working.
- Content: **only user-supplied numbers**, with dates. Without them: product milestones from tags/changelog ("Shipped: iOS · Android · Web").
- Layout: `pe-bars` (`grow-y`), a drawn line chart (`data-pe-draw`), or big `pe-stat` counters. Mobile: one big number per build.
- Motion: bars grow staggered 90 ms; counters run once; never loop.

### Go-to-market
- Message: how the first customers are reached.
- Content: channels, the first segment, partnerships the user named. Layout: funnel built from three `pe-card`s or `pe-hbars`.

### Tech & moat / Under the hood
- Message: the engineering is a strength.
- Content: from the code only — stack, platforms from one codebase, offline-first, real-time sync, on-device ML, security, accessibility, test coverage, CI. No vanity metrics ("100k lines of code").
- Layout: architecture diagram as inline SVG (boxes and arrows drawn with `data-pe-draw`) or a `pe-grid-3` of capability cards with `pe-chips` for the stack.

### Case study / Results / ROI
- Message: someone like you got this result.
- Content: only real, permitted case data. Otherwise a worked ROI example with stated assumptions, labelled "Example".

### Roadmap / What's next
- Message: where it goes next.
- Content: shipped vs planned, from the user or from issues/flags (checked with the user). Layout: `pe-timeline` with `is-done` milestones. Motion: staggered.

### Team
- Message: these people can do it.
- Content: user-supplied names, roles, one line each; photos only from files the user gave; otherwise `pe-avatar` initials.
- Layout: `pe-team`. Motion: staggered `rise`.

### The ask / Next step
- Message: what you want from the audience.
- Content: amount + instrument + use of funds (user-supplied), or a concrete next step (pilot, trial, intro).
- Layout: huge `pe-hero` amount with a counter, use-of-funds `pe-hbars`. Motion: counter, bars grow.

### Summary / Vision
- Message: one sentence to remember.
- Layout: centered `pe-hero`, optional faint device collage behind (`data-pe-depth`).

### Contact
- Message: how to continue the conversation.
- Content: exactly the details the user gave (Round 3), as real links; logo; optional closing line.
- Layout: `pe-split` — `Thank you` + `pe-contact` list left, a tilted device or the logo right. Mobile: stacked, large tap targets.
- Motion: `zoom` transition; contact rows stagger from the left.
