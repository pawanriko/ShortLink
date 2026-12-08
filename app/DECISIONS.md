# ShortLink app — Decisions Log

Choices made where the spec was silent, or where the Expo/RN reality
differed from the spec.

1. **Routes live in `app/`, not `src/app/`.** The scaffold's AGENTS.md
   says routes belong in `src/app/`, but the task spec (and Expo Router
   itself) supports the root `app/` directory, which is what this build
   uses. No functional difference; the parent spec wins.
2. **Expo SDK 58 (not 52/53).** `npx create-expo-app` on 8 Dec 2026
   scaffolded SDK 58 / React 19.3 / React Native 0.88. All APIs used
   were checked against the installed packages, not training memory.
3. **Expo FileSystem legacy API.** SDK 58 moved `writeAsStringAsync` /
   `documentDirectory` / `EncodingType` to `expo-file-system/legacy`.
   `src/lib/download.ts` imports from there (works on web too).
4. **Donut: real SVG pie slices.** `react-native-svg` 15.16 exports
   cleanly to web (verified by `expo export --platform web`), so the
   devices donut is a true donut with SVG arc paths, not stacked bars.
   Line chart is an SVG polyline + area fill from the same library.
   Bar charts are plain Views.
5. **QR: SVG display + hand-rolled PNG.** The `qrcode` package's canvas
   renderer needs a DOM, so display uses its module matrix rendered as
   an SVG string via `<SvgXml>` (native + web). PNG download uses a
   minimal hand-written 1-bit greyscale PNG encoder (stored DEFLATE
   blocks, CRC32 + Adler32, no zlib dependency) — verified byte-level by
   `scripts/verify-qr.mjs` (signature, IHDR, inflate, Adler, bitmap not
   blank/solid). Web downloads via anchor; native writes base64 with
   FileSystem and opens the share sheet.
6. **Fonts: Manrope + JetBrains Mono via @expo-google-fonts** on all
   platforms, including web (same Google Fonts source). Geist Mono is a
   web-only font and has no Expo package, so JetBrains Mono stands in
   for it everywhere, per the spec. No custom `index.html` — the fonts
   load through `expo-font`, which keeps the export self-contained.
7. **Hero heading: solid colour, not a gradient.** A text gradient
   needs a DOM/CSS trick on web and has no React Native equivalent, so
   the hero uses solid near-black (light) / near-white (dark) text,
   matching the dark end of the spec's `#000000 → #666666` gradient.
   No other gradients anywhere.
8. **90-day series: 60 zero days + the 30-day series.** All 8 links were
   created inside the last 30 days, so every click genuinely falls
   inside the 90-day window; the leading zeros are honest. The 90-day
   KPI therefore equals the link total, and the series sums to it
   exactly.
9. **Chart tooltips: values shown inline.** React Native has no hover
   tooltip primitive, so bar charts print the exact count above each
   bar and line charts label the first/last day. Same information,
   always visible.
10. **Scroll reveals: IntersectionObserver on web, mount animation on
    native.** React Native has no IntersectionObserver; the `Reveal`
    component uses it on web (via the host ref) and falls back to a
    mount-time rise + fade on native. Reduced motion shows the final
    state immediately on both.
11. **Tagline reveal: real spaces.** Words are separate animated spans
    joined by literal `{' '}` text nodes, never margin-only spacing —
    the DOM contains real spaces (the old build's bug).
12. **Sidebar: full viewport height, user card pinned to the bottom.**
    The sidebar is a flex column with `justifyContent: space-between`
    inside a full-height row; the user card + Log out sit in the bottom
    block. On screens narrower than 900px the sidebar is replaced by
    the bottom tab bar (same three items).
13. **Tab screens scroll.** React Navigation tab scenes do not scroll
    by themselves, so every tab screen and the analytics detail page
    render inside a `ScreenScroll` wrapper (max width 1120, centred).
14. **Modal focus trap + Escape (web only).** The modal adds a document
    keydown listener on web: Escape closes, Tab cycles inside the
    dialog. Native uses the system back button (`onRequestClose`).
15. **Skip-to-content link (web only).** Rendered as a real `<a>` on
    web, visually hidden until focused; the landing main content has
    `nativeID="main-content"`.
16. **Newly created links start at 0 clicks** and show the analytics
    empty state ("No clicks yet. Share this link to see analytics
    here."), per the spec.
17. **Delete-account copy is dynamic.** The confirm modal counts the
    live link list (`all N links`), so it stays correct after links
    are added or deleted.
18. **Prebuild warning (cosmetic).** `expo prebuild` notes
    "userInterfaceStyle: Install expo-system-ui in your project to
    enable this feature." It does not block the build; left as is
    rather than adding a dependency for a cosmetic flag.
19. **`/tmp` is a 512 MB tmpfs on this VM and fills up**, which breaks
    Metro with `ENOSPC`. Metro commands were run with
    `TMPDIR=~/workspace/.tmp`. See README.
20. **AGENTS.md `bunx` rule:** the project uses npm
    (`package-lock.json`, no `bun.lock`), so `npx` is correct here.
