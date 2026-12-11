# Research playbook

For the "surprise me" path, and for any customized slide that asks for research. The output is `pitchentic/research.md`, and every researched fact on a slide traces to an entry there.

## Ground rules

- **Fetched, not remembered.** Every fact comes from a page fetched in this run (web search, web fetch, or `curl`), with its URL and the date. If no web tool works, stop researching, tell the user, and ask for names, links, or reports.
- **Generic queries only.** Search by category and problem ("meal planning app", "grocery list app pricing", "household food waste statistics"), never with the user's unreleased product name, private details, customer names, or code.
- **Prefer primary sources:** official statistics offices, regulators, public company filings, the competitor's own site and pricing page, app store listings, peer-reviewed studies, and reputable research firms' public summaries. Treat blog posts and press releases as weak; note the publisher.
- **Recent.** Prefer the last 2–3 years; always show the year of a figure.
- **Never fabricate precision.** If sources disagree, show the range and both sources. If nothing credible exists, say "no reliable public figure" and use a bottom-up estimate instead.
- **Fair to competitors.** Describe them from their own public materials; compare on dimensions that matter to the audience and that the code can back for this product. No disparaging language; competitor names in text only, no logos.
- **Not advice.** Market and financial figures are context for a pitch, not investment advice; say so in `research.md`.

## 1. Competitors and alternatives

1. Search the category in 2–3 phrasings plus the app stores when the product is mobile (App Store: `https://itunes.apple.com/search?term=<term>&entity=software&country=us&limit=25`; Google Play search page). Include indirect alternatives: spreadsheets, pen and paper, agencies, doing nothing.
2. Pick 4–8: the obvious leaders, the closest in approach, and the most common workaround.
3. For each, from their own site/listing: one-line positioning, target customer, platforms, pricing model and entry price, 3 notable features, rating and review count when public (with date).
4. Build the comparison: 4–6 dimensions where the difference is real and backed by this product's code (for example "works offline" only if the app is offline-capable). Mark partial support honestly.
5. Optionally place them on a 2×2 with two axes the audience cares about; justify each position in the notes.
6. Looking up the product's **own** public listing (for example `https://itunes.apple.com/lookup?id=<id>` for release date, current version and ratings) sends the product's identity to a third party. Ask first, in the facts round ("May I read Fruitizy's public App Store listing for launch date and ratings?"); without a yes, use the repository's own dates.

## 2. Market size

Always both:

- **Top-down:** the broad market (TAM) from cited reports or statistics, narrowed to the serviceable segment (SAM) with stated filters (geography, segment, platform).
- **Bottom-up:** number of target customers × price × purchase frequency = SAM; a realistic share for SOM over a stated period, with reasoning. Every input sourced or labelled as an assumption.

Show on the slide: the three numbers, the year, and the source line; put the formula and assumptions in the speaker notes and `research.md`. Never show a TAM alone.

## 3. Why now and trends

2–4 dated shifts that make the product timely: platform or API changes, regulation, cost curves, behavior data, adoption of a technology the product uses (only if the code uses it). One source each.

## 4. Business model benchmarks

From competitors' public pricing pages: model (subscription, freemium, per seat, usage, one-time, marketplace take rate), entry and typical price, free tier limits, trial length. Use it to frame the product's pricing (from code or user) or, if there is none yet, as "comparable pricing", clearly labelled.

## 5. Tech stack and moat (from the code, not the web)

Inspect the repository for strengths a technical listener would credit:

- Platforms from one codebase (Flutter/RN/KMP), native performance, a shared design system.
- Offline-first storage, sync engines, real-time features (websockets, CRDTs), background processing.
- On-device or server ML/AI components, and which models or APIs (from the code).
- Security and privacy (encryption, auth provider, data minimization), accessibility support (labels, dynamic type, contrast), localization count.
- Engineering quality: tests (count test files, not coverage you did not measure), CI/CD workflows, typed APIs, infrastructure as code.

State only what the code shows, with file paths in `research.md`. No vanity metrics.

## 6. `research.md` layout

```markdown
# Research — <project>, <date>
> Context for a pitch, not investment advice. Figures are from the sources listed, fetched on <date>.

## Competitors
| Product | Positioning | Platforms | Pricing | Notes | Source (fetched) |
…
### Comparison dimensions and evidence for <product>

## Market size
- TAM … (source, year) · SAM … (filters) · SOM … (reasoning)
- Bottom-up: … = … (assumptions listed)

## Why now
## Pricing benchmarks
## Tech stack & strengths (from code)
## Not found / uncertain
```
