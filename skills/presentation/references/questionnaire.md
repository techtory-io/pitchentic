# The questionnaire

Run it after Phase 1, so every suggestion can name this project's real screens, features, and audience. Ask with `AskUserQuestion` when available.

**Tool limits to design around:** at most 4 questions per call; each question has 2–4 options; `multiSelect: true` turns a question into a checkbox list; the user can always type an "Other" answer; headers are at most 12 characters. Put the recommended option first with " (Recommended)" at the end of its label. Make each question stand on its own: the user may see only the dialog, so name the project and say what was found when it matters ("Found: SwiftUI iOS app + Next.js web dashboard").

When `AskUserQuestion` is not available, ask each round as a short numbered list in one message, with the options under each question, and wait for the reply.

Skip any question the user's request already answered ("mobile format, 6 slides" skips two questions). Never ask the same thing twice in one run.

---

## Round 1 — shape (one call, four questions)

**Q1 · Format** — header `Format`
"Which format should the presentation be in?"
- **Desktop 16:9 (Recommended)** — "For screen sharing, meeting rooms, and laptops. Phone screens sit in device frames beside the message."
- **Mobile 9:16** — "A vertical deck meant to be opened and swiped on a phone (send it as a link). The app's screens fill most of each slide."

Recommend mobile instead only when the user said the deck will be sent to be read on phones, or the purpose is a social or story-style share.

**Q2 · Slides** — header `Slides`
"How many slides? (You'll pick which ones next.)"
- **10 (Recommended)** — "The classic length: room for problem, product, demo, market, business, and ask."
- **6–7** — "A short pitch: demo day, a 3-minute slot, or a first intro."
- **12–15** — "A full deck for a long meeting or for reading on its own."
- **5** — "A lightning pitch: hook, product, demo, why us, contact."

Accept any whole number from 3 to 30 typed as "Other". For "6–7" and "12–15", pick the exact number in Round 2 from how many slides the user selects.

**Q3 · Purpose** — header `Purpose`
"What is the pitch for?"
- **Raise investment** — "Pre-seed to Series A investors, accelerators, angels."
- **Win customers** — "A sales or partnership pitch to a buyer; leads with their problem and ROI."
- **Product launch / demo** — "Show what the product does: launch event, demo day, conference talk, users."
- **Internal / stakeholders** — "Board, leadership, team, or client update: progress, roadmap, decisions."

Mark as recommended the purpose the repository suggests (a pricing page and B2B copy suggest customers; an early prototype with a README pitch suggests investors; otherwise product demo). "Other" covers hackathons, grants, accelerators, recruiting, school projects; map those to the closest catalog purpose (`references/slide-catalog.md` lists the mapping).

**Q4 · Look** — header `Look`
"How should it look?"
- **Match the app's brand (Recommended)** — "The app's own colors, fonts, and logo, dark or light as the app is."
- **Dark & cinematic** — "Deep background, glowing accents, big type. Best on screens and projectors."
- **Light & editorial** — "Clean white space, crisp type. Best for documents and bright rooms."
- **Bold & colorful** — "Saturated brand-color slides. Best for consumer apps and demo days."

All looks keep the app's accent color and logo; only the surroundings change.

---

## Round 2 — which slides (one call, up to four checkbox questions)

### Build the suggestion list

1. Take the purpose's sequence from `references/slide-catalog.md`.
2. Rewrite every candidate as **this project's** slide: a concrete title and a description that names what it will show. Not "Product demo" but "Live demo: plan → recipe → grocery list (iPhone)". Not "Traction" but "Traction — needs your numbers".
3. Drop candidates the project cannot support (no web app → no "Web dashboard" slide; no pricing anywhere → "Business model" says "needs your input").
4. Mark the best `count` candidates as recommended, so that accepting every recommendation gives exactly the slide count from Round 1. The title slide is always included and is not offered. The contact slide is decided in Round 3 but counts toward the total: if the user is likely to want one (investors, customers), reserve one slot for it and say so in the question text.

### Ask

Group the candidates into up to four multi-select questions by narrative act, each with 2–4 options (so up to 16 candidates):

| Header | Question | Typical options |
|---|---|---|
| `Opening` | "Which opening slides? (title slide is always included)" | Hook / problem, Who it's for, Why now, Vision |
| `Product` | "Which product slides? These show the app's real screens." | Solution overview, Live demo flow, Key features, Interactive try-it, Platforms (web + mobile), How it works |
| `Proof` | "Which proof and business slides?" | Market size, Competition, Business model, Traction, Go-to-market, Tech & moat, Case study / ROI |
| `Closing` | "Which closing slides?" | Roadmap, Team, The ask / next steps, Summary |

Append " (Recommended)" to recommended options and list them first within each question. Put the slide's purpose and what it will show in each option's description, and add "needs your input" when the slide depends on facts only the user has (traction, team, the ask, pricing, customers). Order is decided by the catalog's narrative, not by the answer order; the user can type a different order or extra slides as "Other".

### Reconcile with the count

Let `picked` = 1 (title) + selected slides (+ 1 if the contact slide is planned).

- **Equal:** continue.
- **Fewer than the count:** in the next call, ask `Count` — "You picked {picked} slides but asked for {count}. What should I do?" Options: "Add my top suggestions (Recommended)" — name them / "Keep {picked} slides".
- **More than the count:** ask `Count` — "You picked {picked} slides for a {count}-slide deck." Options: "Use {picked} slides (Recommended)" / "Merge into {count}" — say which pairs would merge (for example Market + Competition) / "Let me drop some". For "Let me drop some", ask a multi-select of the picked slides to remove.
- For ranges ("6–7", "12–15") take the number of slides picked if it is inside the range; otherwise reconcile against the nearer end.

Never silently drop or add a slide.

---

## Round 3 — contact and customization (one call, two or three questions)

**Q1 · Contact slide** — header `Contact`
"Should the deck end with a contact slide?"
- **Yes, I'll give the details (Recommended)** — "Name, role, email, phone, website, LinkedIn, booking link: you choose which."
- **Yes, use what you found** — only when Phase 1 found public contact details; list them in the description ("hello@acme.com, acme.com, @acme").
- **No contact slide**

If the user chose to give the details, send one plain-text message right after this call (not an `AskUserQuestion`, which cannot take free-form fields):

> For the contact slide, reply with any of these (leave out what you don't want shown):
> Name · Role/title · Company · Email · Phone · Website · LinkedIn · X/Twitter · Booking/calendar link · Location · Photo or logo file path · A closing line (e.g. "Raising $1.5M — let's talk")

Show the details exactly as given. Links become real `href`s (`mailto:`, `tel:`, `https:`). Do not add a QR code from an external service.

**Q2 · Customize** — header `Customize`
"Do you want to customize each slide's content?"
- **No — surprise me (Recommended)** — "I research competitors, market size, trends, and your tech stack, then write every slide myself. You review the finished deck."
- **Yes, slide by slide** — "A few quick questions per slide: the message, which screens, which numbers."
- **Only some slides** — "Pick the slides you care about; I'll decide the rest."

For "Only some slides", follow with a multi-select of the chosen slides (in groups of up to four per question) asking which to customize.

**Q3 · Language** (ask only when the repository has more than one localization, or the user wrote in a language other than the app's main one) — header `Language`
"Which language should the slides and the app screens use?" Options: the app's locales, recommended first the language the user writes in.

---

## Round 4a — per-slide customization

For each slide being customized, ask one question in the slide's own terms, batched four slides per call. Header: a short slide name (`Problem`, `Demo`, `Market`…). Build the options from what Phase 1 found; the user types their own text as "Other".

| Slide | Question | Options (examples) |
|---|---|---|
| Hook / problem | "What problem should the opening hit?" | 2–3 problem statements written from the app's onboarding/README copy / "I'll write it" |
| Solution / demo | "Which flow should the demo show?" | the 2–3 strongest flows from the navigation graph, named by their screens / "Several, one per device" |
| Features | "Which features should be shown?" (multi-select) | features found in the code, each mapped to its screen |
| Try it | "Which screen should be interactive?" | main screens found |
| Market | "How should the market be sized?" | "Research it, top-down + bottom-up (Recommended)" / "Use my numbers" / "Skip sizing, show the segment" |
| Competition | "How should competitors be shown?" | "Comparison table" / "2×2 positioning map" / "Logos-free list with one line each" — plus "Name the competitors yourself" via Other |
| Business model | "What is the pricing?" | pricing found in code (paywall, plans) / "Research comparable pricing" / "I'll give it" |
| Traction | "Which numbers should be shown?" | "I'll give them" / "Product milestones instead (from the changelog/git tags)" / "Skip this slide" |
| Team | "Who is on the team?" | "I'll list them" / "Skip this slide" |
| Ask | "What is the ask?" | "I'll give the amount and use of funds" / "A next step instead (pilot, intro, trial)" |
| Roadmap | "What should the roadmap show?" | "From the repo: TODOs, issues, flags (needs your check)" / "I'll list it" |

After the answers, for every slide the user wanted to write themselves, ask in plain text for that content in one message.

Slides the user did not customize are written as in the "surprise me" path.

## Round 4b — "surprise me"

Do not ask more questions about content. Run Phase 3 research for the chosen slides, write the slide plan, and continue. The user reviews the finished deck.

---

## Facts round (both paths)

The code cannot know some facts. If any chosen slide needs them, ask **once**, in one plain-text message, listing only what the chosen slides need:

> A few facts only you know (skip any — I'll leave that part out rather than guess):
> - Traction: users/customers, revenue or MRR, growth, retention, with dates
> - The ask: amount, instrument, use of funds, runway
> - Team: names, roles, one line of background each (photos: file paths)
> - Customers or pilots you may name, and quotes you have permission to use
> - Pricing, if not in the code

What to do with gaps:

| Missing | Do instead |
|---|---|
| Traction numbers | Product milestones (shipped features, platforms, releases from tags/changelog) — or drop the slide and say so |
| The ask | A next-step slide ("Let's run a 4-week pilot") — never a made-up amount |
| Team | Drop the slide, or a "We're hiring" slide if the user wants it |
| Customer names, quotes | Describe the customer type ("independent gyms"), no names or quotes |
| Pricing | "Pricing in validation" with researched comparables, clearly labelled |

Never insert a placeholder like "XX users" into the deck. Report every gap in the final message.
