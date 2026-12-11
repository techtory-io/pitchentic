# Mock data

The screens need data that looks like a real, healthy account, so the product reads as lived-in. Mock data is a prop, never evidence: it must not look like (or be presented as) traction, revenue, or results.

## Sources, in order

1. **The repository's own sample data:** `#Preview` / `PreviewProvider` blocks, Compose `@Preview` sample objects, Storybook stories and args, widgetbook, test factories and fixtures, seeds, `mocks/`, MSW handlers, demo modes. Reuse them as they are.
2. **Content the code implies:** defaults, enum cases, onboarding examples, placeholder strings, empty-state copy.
3. **Synthetic content** written to the model, filling only what is missing.

## Rules for synthetic data

- **Exact shape.** Same field names, types, nullability, enums, units, ID formats, date formats, currency, decimal places, and string lengths the UI is designed for. If a title is truncated to one line in the UI, the mock title fits on one line (and one item may show the truncation if the UI does).
- **One world.** Decide the cast once: 3–6 fictional people (diverse, plausible, not celebrities, no real persons), one fictional organization if the app is B2B, a fixed "today" (use the deck date), a time zone and locale. Every screen draws from the same world, so the user's name in the header matches the avatar on the profile and the totals match the list.
- **Consistency.** Totals equal the sum of their items; counts match lists; charts are drawn from the same series the labels show; dates line up (a "yesterday" item really is the day before "today"); statuses follow the app's state machine.
- **Realistic, modest numbers.** A believable mid-tier account: not empty, not maxed out, not suspiciously perfect. Mix states: one overdue item, one completed, one in progress.
- **Domain-true.** Recipes have real ingredients, invoices real-looking line items, fitness apps plausible paces and heart rates. Use the target locale's names, addresses formats, units, and currency.
- **Safe.** No real people, companies, brands, logos, addresses, phone numbers, or emails. Use reserved domains (`example.com`, `.example`) and reserved phone ranges (for the US, 555-01xx). No real product names in "competitor" UI. Nothing offensive or sensitive (health, finance, kids) beyond what the app's purpose needs, and then conservative.
- **Media.** Avatars as initials on brand-colored circles unless the repo has illustration avatars. Product imagery from repo assets or drawn shapes and gradients in the app's palette. No stock photos.
- **Deterministic.** Hard-code the values (no `Math.random()` at runtime), so every opening and every export looks the same.

## File format

`pitchentic/deck/mock/mock.js`:

```js
// Mock data for the Pitchentic deck. Fictional; shaped like the app's models (see README.md).
window.PITCH_MOCK = {
  today: "2026-03-12",
  user: { id: "u_01", name: "Maya Okafor", initials: "MO", household: 4, diet: "vegetarian" },
  recipes: [
    { id: "r_101", title: "Roasted veggie grain bowl", minutes: 35, servings: 4, kcal: 540, tags: ["vegetarian"] },
    // …
  ],
};
```

Screens read it with `<script src="../mock/mock.js"></script>` before their render script. (`fetch` of a JSON file fails on `file://`, which is why this is a script.)

`pitchentic/deck/mock/README.md`: one section per dataset — the model it follows (file path and type name), which fields came from repo fixtures and which are synthetic, the cast, the fixed "today", and anything simplified.

## On slides

- When a slide could be mistaken for real results (a dashboard full of revenue, a chart of users), add a small `<span class="pe-tag-demo">Demo data</span>` near the device, and say "sample data" in the speaker notes.
- Real metrics (from the user) go on slides as text, charts, or counters — never typed into an app screen to make it look real.
