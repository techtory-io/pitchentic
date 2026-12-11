# Project discovery

A focused read of the repository so the interview can suggest slides with this project's real names, screens, and features. Read; never build, install, or run.

## 1. Identify the stack

| Signal | Stack |
|---|---|
| `package.json` with `next`, `react`, `vite`, `@remix-run`, `astro` | Web: React family. Routes in `app/`, `pages/`, `src/routes/` |
| `nuxt`, `vue` | Web: Vue. Routes in `pages/`, `src/router` |
| `@sveltejs/kit`, `svelte` | Web: Svelte. Routes in `src/routes/` |
| `@angular/core` | Web: Angular. Routes in `*-routing.module.ts`, `app.routes.ts` |
| `Gemfile` + `app/views`, `manage.py` + `templates/`, `*.blade.php`, `*.cshtml` | Server-rendered web: templates + CSS |
| `react-native`, `expo`, `app.json` with `expo` | React Native / Expo. Navigation in `app/` (expo-router) or `react-navigation` stacks |
| `pubspec.yaml` with `flutter` | Flutter. Routes in `MaterialApp(routes:)`, `go_router`, `auto_route` |
| `*.xcodeproj`, `Package.swift`, `*.swift` with `import SwiftUI` | iOS SwiftUI. Entry `@main App`, `NavigationStack`, `TabView` |
| `*.swift` with `UIViewController`, storyboards, `*.xib` | iOS UIKit |
| `build.gradle(.kts)` with `androidx.compose` | Android Jetpack Compose. `NavHost`, `composable("route")` |
| `res/layout/*.xml`, `Activity`, `Fragment` | Android Views/XML. `nav_graph.xml` |
| `shared/` + `composeApp/` or `commonMain` | Kotlin/Compose Multiplatform |
| `*.csproj` with `Maui`, `*.xaml` | .NET MAUI |
| `@ionic/*`, `capacitor.config.*` | Ionic/Capacitor (web UI in a native shell) |

A monorepo can contain several: list every app (`apps/web`, `apps/mobile`, `ios/`, `android/`). If the pitch could be about more than one product, ask which before going deeper.

## 2. What the product is

Read, in this order, and stop when the picture is clear:

1. `README*`, `docs/`, `marketing/`, landing pages (`app/(marketing)`, `pages/index`, `src/pages/landing`), store metadata (`fastlane/metadata`, `store/`, `metadata/`), `Info.plist` `CFBundleDisplayName`, `strings.xml` `app_name`.
2. Onboarding screens and empty states: they state the value proposition in the product's own words.
3. Paywall and pricing code: plan names, prices, feature lists, trial lengths.
4. Changelog, release notes, git tags: what shipped and when (milestones for traction-less decks).
5. Feature flags, TODOs, open issues (when the repo has them locally): roadmap candidates, always confirmed with the user.

Write the one-sentence purpose, the audience as evidenced, and the 5–8 strongest features, each with the file that proves it.

Count things (levels, screens, products, plans) by parsing the data structure (for example the array literal with a short script), not with `grep -c`, and never quote a count in a questionnaire option before it is counted that way.

## 3. Screens and flows

1. Build the navigation graph from the router/navigator/NavHost: entry, tabs, stacks, modals.
2. Rank screens by pitch value: the screen that shows the core job done (dashboard, plan, feed, editor, results) first; then the key action; then the payoff (result, summary, success state). Settings, auth, and legal screens rarely belong in a pitch (sign-up only when onboarding *is* the product).
3. Pick 1–3 demo flows of 2–4 screens along real routes, and note the element tapped at each step (its position as a percentage of the screen, for `data-taps`).
4. Note screen states that need data (lists, charts) — they drive the mock data.
5. Check for responsive/adaptive layouts (breakpoints, size classes, `WindowSizeClass`, `LayoutBuilder`): they decide whether a tablet or desktop frame is honest.

## 4. Data models

Collect the shapes the screens render:

| Stack | Where |
|---|---|
| TypeScript | `types/`, `models/`, `*.d.ts`, Zod schemas, tRPC routers, Prisma `schema.prisma`, Drizzle tables, GraphQL `*.graphql` / codegen, OpenAPI `openapi.(yaml|json)` |
| Swift | `struct … : Codable/Identifiable`, SwiftData `@Model`, Core Data `.xcdatamodeld`, `#Preview` blocks and `PreviewProvider` sample data |
| Kotlin | `data class`, Room `@Entity`, kotlinx `@Serializable`, `@Preview` functions with sample data |
| Dart | model classes, `freezed`/`json_serializable` classes, `fromJson` factories |
| C# | records/classes in `Models/`, EF Core entities |
| Backend | migrations, seeds, fixtures, factories (`factory_bot`, `Faker` seeds), `fixtures/*.json` |

Existing fixtures, previews, seeds, and Storybook stories are the best mock-data source: reuse them first.

## 5. Brand

| Stack | Colors and type |
|---|---|
| Web | `tailwind.config.*` theme, CSS variables in global CSS, design-token JSON, `theme.ts` (MUI, Chakra, styled-components), shadcn `globals.css` |
| SwiftUI/UIKit | `Assets.xcassets/*.colorset/Contents.json`, `Color(...)` extensions, `Font.custom`, bundled `.ttf/.otf` in `Info.plist` `UIAppFonts` |
| Compose/Android | `ui/theme/Color.kt`, `Theme.kt`, `Type.kt`, `res/values/colors.xml`, `res/font/` |
| Flutter | `ThemeData`, `ColorScheme`, `pubspec.yaml` `fonts:` |
| React Native | `theme.ts`, `constants/Colors.ts`, `expo-font` loads, `assets/fonts/` |

Also: logo and app icon (`AppIcon.appiconset` largest PNG, `mipmap-xxxhdpi/ic_launcher*`, `public/logo.svg`, `assets/icon.png`), illustration style, corner radii, default light/dark.

## 6. Contact candidates

Only public, intended-for-contact details: website, support or sales email in the app or README, social handles in the app's settings/about screen, `package.json` `homepage`, the contact email in a privacy policy or terms file (`privacy-policy.md`, `legal.ts`, `PRIVACY.md`), and store URLs in link constants (`APP_STORE_URL`, `PLAY_STORE_URL`). Do not pull personal emails from git history or commit metadata. Offer what you found in Round 3; the user decides.

## 7. Output

Fill the "Project" section of `brief.md`: stack and targets, purpose, audience, features with evidence, screens and flows ranked, data models found (paths), brand tokens (paths), business signals found (marked unconfirmed), contact candidates, and open questions.
