# Rebuilding app screens as live HTML

Pitchentic does not run the app. It reads each screen's UI code and writes an HTML/CSS/JS replica that the deck shows live inside a device frame. Replicas stay in the deck (`pitchentic/deck/screens/`) because they *are* the screens: they animate, scroll, and respond to taps.

The standard: **someone holding the real app next to the replica should not find a difference the code could have told you about.** The only intended difference is the data, which comes from `mock/mock.js`.

## 1. Viewports

Write each replica at the target's logical size so 1 pt / dp / CSS px in the source = 1 CSS px. Pass the same size to the device as `data-viewport="WxH"`.

| Target | Viewport | Device frame |
|---|---|---|
| iPhone (Dynamic Island, 6.3") | 402 × 874 | `iphone` |
| iPhone (6.1") | 393 × 852 | `iphone` |
| iPhone large (6.9") | 440 × 956 | `iphone` |
| Android phone | 412 × 915 (or 360 × 800) | `android` |
| iPad 11" / 13" | 834 × 1194 / 1032 × 1376 | `ipad` |
| Android tablet | 800 × 1280 | `tablet` |
| Web, desktop | 1440 × 900 (or 1280 × 800) | `browser` or `laptop` |
| Web, mobile breakpoint | 390 × 844 | `iphone` / `android` / `card` |

For a page taller than the viewport, write the replica at its full height and give the device `data-content-height="<full height>"` and `data-scroll` to glide through it. Swap width and height (or add `data-landscape`) for landscape.

System areas (unless the code draws under them): iPhone 62 px top safe area on 402/440-wide devices (59 on others) with a clean status bar (9:41, full signal, Wi-Fi, battery) and the 34 px home indicator; Android 24 dp status bar and a gesture bar. The device frame draws the Dynamic Island or punch-hole on top; leave that area as the status bar.

## 2. Read before you write

For each screen, collect and resolve to literal values:

- **Structure:** the full component tree as rendered, including parents' navigation bars, tab bars, sheets, FABs.
- **Layout:** direction, alignment, spacing, padding, sizes, flex/weights, grids, scroll direction, safe areas.
- **Tokens:** every color (right light/dark variant), font family/size/weight/line height/letter spacing, radius, border, shadow/elevation, opacity.
- **Content:** strings from the localization files in the deck's language; data fields from the mock data. Find every visible label in the source (`grep` the string) before typing it: banners, button text, rule prompts and combo labels often live in config files, not in the screen. Never paraphrase UI copy.
- **Assets:** the exact image, icon, illustration, and font files.
- **State:** the branch that renders for the chosen state (populated, selected tab, completed step).

Server-driven or runtime-only UI that cannot be derived: choose another screen (see `SKILL.md` → Failure handling).

### Canvas, game and chart renderers

Screens drawn at runtime (Skia, CanvasKit, SpriteKit, Flame, Unity, Matter.js/Box2D scenes, chart libraries) have no markup to copy, but their inputs are usually data:

- Port the drawing data, not the pixels: palettes, sizes/radii, face or icon geometry, z-order, from the config and renderer files, into inline SVG or CSS. One shared `screens/<name>.js` that draws the characters keeps every replica consistent.
- Place world objects from mock data with a deterministic layout (for physics piles, a "drop and settle" pass that keeps the lowest resting spot is enough). Never `Math.random` without a seed.
- If the repository has the app's own screenshots (`store-assets/`, `fastlane/screenshots/`, `marketing/`), use them as the geometry reference for HUDs, containers and proportions, and list them in the evidence map. Rebuild; don't paste the screenshot into the deck as the screen.
- Bring the scene to life with transform/opacity loops only (falling, swaying, a merge pop), and record every simplification in the evidence map.

## 3. Base file

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=402">
<link rel="stylesheet" href="shared.css">
<style>/* screen-specific rules */</style>
</head><body>
  … markup …
  <script src="../mock/mock.js"></script>
  <script>/* render lists/charts from window.PITCH_MOCK */</script>
  <script src="../runtime/pitchentic-screen.js"></script>
</body></html>
```

`shared.css` starts with:

```css
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html,body{width:100%;height:100%;overflow:hidden}   /* for scrolling pages: overflow:visible; height:auto */
body{-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
img,svg{display:block}
```

Render repeated content from the mock data with tiny template functions (`list.innerHTML = PITCH_MOCK.recipes.map(r => \`…\`).join('')`), so all screens agree. No frameworks, no network, no `fetch` (it fails on `file://`).

## 4. Native and cross-platform → CSS

| Source | CSS |
|---|---|
| SwiftUI `VStack` / Compose `Column` / Flutter `Column` / RN `View` / vertical `LinearLayout` | `display:flex; flex-direction:column` |
| `HStack` / `Row` / RN `flexDirection:'row'` | `display:flex; flex-direction:row` |
| `ZStack` / `Box` / `Stack` / `FrameLayout` | `display:grid` with children at `grid-area:1/1`, or relative + absolute |
| `Spacer()` / `Expanded` / `weight(1f)` / RN `flex:1` | `flex:1 1 0; min-width:0; min-height:0` |
| `spacing:` / `Arrangement.spacedBy` / RN `gap` | `gap` |
| SwiftUI `.padding()` without value | `16px` |
| `LazyVGrid` / `LazyVerticalGrid` / `GridView` | `display:grid; grid-template-columns:repeat(n,1fr)` |
| `ConstraintLayout` / Auto Layout | absolute positioning or grid from the constraints |
| `ScrollView` / `LazyColumn` / `ListView` / `FlatList` | a column cut off at the viewport (or full height + `data-scroll`) |
| `.cornerRadius` / `RoundedCornerShape` / `BorderRadius.circular` | `border-radius` |
| iOS `.shadow(radius:r,x:,y:)` | `box-shadow: x y (2r) color` |
| `elevation: e` (Android/Compose/Flutter) | `box-shadow: 0 (e/2) e rgba(0,0,0,.2), 0 0 (e/4) rgba(0,0,0,.12)` |
| SwiftUI materials / `BlurView` | `backdrop-filter: blur(20px) saturate(180%)` on a translucent fill |
| pt / dp / sp / Flutter logical px | px, 1:1 |
| RN defaults | text 14px; `View` = column, `align-items:stretch`, `flex-shrink:0` |

Always set `line-height` explicitly: the code's value, else about 1.19× for SF Pro, 1.17× for Roboto, `normal` for custom fonts.

**Stock components** at their platform metrics, in the app's tint/theme roles (never the platform's default blue/purple unless the app keeps it): iOS nav bar 44 pt (large title 34 px bold), tab bar 49 pt + 34 pt home area with 25 pt icons and 10 px labels, inset grouped list rows ≥ 44 pt on `#F2F2F7`; toggle 51×31; Material 3 top app bar 64 dp, navigation bar 80 dp with a 64×32 pill, FAB 56 dp/16 dp radius, buttons 40 dp fully rounded, cards 12 dp radius; Material 2 uses 56 dp bars and 4 dp radii. Flutter follows Material unless it uses Cupertino widgets (`useMaterial3`).

## 5. Web projects

The web is already HTML, but the deck cannot run the app's build. Replicate the *rendered* page:

- **Components:** read the page component and its children and write the resulting markup (expanded JSX/templates, no framework runtime). Keep the semantic structure and class names when useful.
- **Tailwind:** resolve each utility class to its CSS using the project's `tailwind.config` theme (colors, spacing, radii, fonts), and write only the rules used into `shared.css`. Do not link the Tailwind CDN. If the project already has compiled CSS on disk (a `dist/`, `.next/static/css`, `build/`), you may copy the relevant rules from it.
- **CSS-in-JS / CSS modules / SCSS:** resolve to plain CSS with literal values.
- **Component libraries** (shadcn/Radix, MUI, Chakra, Ant): draw each used component at the library's default metrics with the project's theme overrides.
- **Charts** (Recharts, Chart.js, D3): draw static SVG from the mock series, same colors, axes, and labels.
- **Responsive:** use the layout the code produces at the chosen viewport (apply the breakpoint classes that are active at that width).
- **Running the real app** is out of scope by default. If the user explicitly asks for real captures and the project runs locally without secrets, ask before starting anything, then place the captures as images in the devices and record it.

## 6. Fonts, icons, images

- **Bundled fonts:** copy into `deck/assets/fonts/`, declare with `@font-face` in `shared.css` and `theme.css`.
- **iOS system font:** `-apple-system, "SF Pro Text", "SF Pro Display", system-ui` (renders as SF on Apple devices; on others it falls back — record it, consider Inter if bundled).
- **Android system font:** `Roboto, "Noto Sans", system-ui`.
- **Web fonts loaded from Google Fonts or a CDN:** only if a copy exists in the repo or `node_modules`; otherwise the closest local font, recorded. Never add network font links.
- **Images:** copy the highest-resolution variant (`@3x`, `xxxhdpi`, `3.0x/`) into `deck/assets/`.
- **Asset catalogs:** read `Contents.json` in the `.imageset`; `.colorset` gives exact colors including dark variants.
- **Icon fonts** (`@expo/vector-icons`, `MaterialIcons`, Font Awesome): copy the TTF from `node_modules` if present and use the glyph codepoint; else the identical icon as inline SVG.
- **Android vector drawables:** convert to inline SVG (`viewportWidth/Height` → `viewBox`, `pathData` → `d`, `fillColor` → `fill`).
- **SF Symbols:** cannot be loaded; draw the closest glyph as inline SVG at the same weight, record each one.
- **PDF/HEIC assets:** convert a copy (`sips -s format png` on macOS, or Pillow) into `deck/assets/`.
- **Lottie/Rive:** a representative static frame if it can be extracted faithfully; otherwise a state without it.
- **Remote images** (avatars, photos from an API): neutral placeholders the code itself shows, or simple brand-colored shapes; illustrative photos only from the repo. No stock photos, no real people's photos.
- **Maps, camera, video, web views:** the platform's neutral placeholder, recorded; or another screen.

## 7. Making screens interactive

Only along routes the code really has:

- `data-goto="detail.html"` on the element that navigates (row, card, tab, button); `data-goto="back"` on back buttons. The helper animates a short push.
- `data-toggle-class="is-on"` for local state the UI really toggles (checkbox, switch, segmented control, favorite), with the "on" style written from the code.
- Inputs may be real `<input>`s showing mock values; no submission anywhere.
- Every interactive path needs a way back; no dead ends.
- For animated flows on non-interactive devices, list the screens in order in `data-flow` and the tap point of each step in `data-taps` (percent x,y of the element that is tapped *on that screen*).

## 8. Fidelity checklist

Render each replica (`scripts/render_html.py`, viewport size, scale 2) and check it beside the source. Don't use Chrome's `--window-size` for phone viewports: headless Chrome keeps a minimum window width (about 500px), so a 402px screen renders wider and looks clipped.

- [ ] Every element the code renders for this state is present, and nothing else.
- [ ] Order, alignment, nesting, spacing, and sizes match the code's literal values.
- [ ] Colors match tokens in the right appearance; fonts match (no silent fallback).
- [ ] Strings match the localization files; data matches the mock world and the model's formats.
- [ ] Icons and images are the app's own or recorded approximations; nothing stretched or blurry.
- [ ] Navigation chrome matches the navigator and the route; selected states are right.
- [ ] Status bar and home indicator are clean and consistent across screens.
- [ ] Long content is cut off at the viewport edge (or scrolls by `data-scroll`), never squeezed.
- [ ] No lorem ipsum, debug text, or overflow; the renderer printed no warnings.
- [ ] `data-goto` links lead to replicas that exist; the deck's keys still work after clicking inside.

## 9. Evidence map entry

Per screen in `pitchentic/evidence-map.md`: screen and route; source files read; state shown and why the code produces it; mock datasets used; viewport, locale, appearance; approximations; repository commit when available.
