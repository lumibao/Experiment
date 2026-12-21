# Pocket Garden overhaul: audit, design direction, and staged plan

Status: Stage 1 (audit) and Stage 2 (direction) are written here. Stage 4.1 (lock screen) is built and
tested. Stage 4.2 (home screen) is partly done: the wallpaper has living layers (drifting clouds, moonlight,
a rare shooting star). Not yet done in 4.2: icon artwork and new notification indicators. The existing
hidden discoveries (loose star, held tulip, wallpaper tulips) were kept as they are. Stage 4.3 (Mystery
Garden) has not started. Each stage is built, tested, and reported separately.

## 1. Audit (measured on branch arena/eacc52a5-experiment at 85415d3)

### Inventory
- Source: 85 files, about 18,900 lines of TypeScript/TSX (`src/`). Largest areas: arcade (12 files,
  2,464 lines), apps (4 files, 1,934 lines: Memories, Letters, Music, Mystery Garden), components
  (10 files, 2,149 lines), social (9 files, 1,617 lines), universe (9 files, 1,327 lines), adventure
  (5 files, 1,578 lines).
- Phone entry: `src/boot/PowerOn.tsx` (275 lines), `src/components/LockScreen.tsx` (185),
  `src/components/HomeScreen.tsx` (334), `src/components/StatusBar.tsx` (127), plus Wallpaper,
  QuickSettings, RecentApps, PasscodeEntry, DownloadSheet, DeviceGate.
- Apps (AppId): home, memories, letters, documents, music, mystery, calendar, youtube, camera,
  arcade, adventure, messages, settings, calculator, clock, circle, pixelgram, littlebird, universe.
- Animation: 80 `@keyframes` in `src/index.css`. Per-app launch veils in `src/launch/specs.ts`.
  The Universe has its own veil system (`uni-*`).
- Assets: `public/assets/images` 12 MB, `public/assets/videos` 34 MB, `public/assets/pixel` 88 KB
  (generated pixel derivatives). Originals are untouched.
- Build: `dist` 48,815,996 bytes; `index.html` 703,798 bytes (gzip 207.9 KB for the HTML).
- Android: Capacitor (`capacitor.config.ts`, app ID `app.pocketgarden.virtualphone`, web dir `dist`)
  and an `android/` project. The APK cannot be built in this sandbox. CI builds it.

### Storage (what must survive any redesign)
- IndexedDB `PocketGardenVirtualPhoneDB`, schema v2 (`src/storage.ts`): memories, audioTracks,
  trackCovers, mysteryFlower, galleryMedia. v2 must stay readable. Any new store needs a migration
  step that keeps the existing stores.
- localStorage `pg:*` keys: adventure, documents, arcade, pixelgram, littlebird, circle, messages-to-you,
  notes, universe (`pg:universe:v1`), and the phone settings and passcode.

### What works and must be preserved
- Photos, videos, letters, the secret long letter (gated), the Messages thread, Hatsuki's sender
  identity, purple tulips, the Mystery Garden secret, the Universe journal, and the anniversary letter.
- Launch veils, boot sequence, and the passcode lock (application-level privacy only).
- Reduced motion exists in 9 files, and safe-area handling in 5. Both need an audit pass per screen.

### Known problems and open items
- Pixelgram tab row overflows at 390 px (the last tab is cut off).
- Pixelgram and Little Bird contain placeholder text I wrote (bio, album titles, names, seeded posts).
  They need the owner's approval before they ship.
- Clock reopen bug: not reproduced in the current build; a planted-timer case is untested.
- Secret Documents letter: not re-run from the Universe's final world in the latest build.
- GitHub Pages source is still `legacy` (switch blocked by a 403). Pages is not updated from this branch.
- The Universe performance measurements were headless Chromium, not a real Android or iPhone device.
- Size: the build is 48.8 MB. The 100 MB or 1 GB target is still open. Reaching it means adding large
  real content, not generated filler. This needs an explicit decision.

### Risks
- Mystery Garden is one 1,000-line file. Rewriting it in one step would break the flower logic and
  storage. It needs a staged refactor with the existing behaviour tested first.
- The brief asks for "Memory Archive timeline", "anniversary", "observatory", and "journal". The Universe
  already covers the observatory, the journal, and the final message. New work must extend it, not
  duplicate it.
- Every animation added to the phone affects low-end Android. Each one needs a budget and a
  reduced-motion path.

## 2. Design direction

Identity: keep the pixel-art foundation. Move it from "pixel-themed website" to a handmade world.
- Palette: Void Black, Deep Space Navy, Nebula Indigo, Twilight Plum, Aurora Rose, Stardust Gold.
  Each app takes its own atmosphere from this palette (for example, the Memories archive is warm
  amber, the Garden is green-violet, the Letters room is paper and ink).
- Depth comes from layers: far scenery (slow), mid (medium), and the interface (fixed). Parallax is
  driven by device tilt or drag only where it is cheap, never by scroll listeners on many nodes.
- Light: one soft light source per screen, used for emphasis, not glow on every element.
- Type: keep the existing pixel and handwritten faces. Minimum readable size 12 px for labels, 14 px for body.
- Avoid: generic cards everywhere, decoration with no purpose, looping motion that exists only to look busy.

## 3. Animation system (rules)

- Three durations: 180 ms (press and hover), 420 ms (screen change), 900 ms (reveal or discovery).
- Easing: `cubic-bezier(0.2, 0.8, 0.2, 1)` for arrivals, `ease-in` for departures, and stepped
  (`steps()`) for pixel-stepped reveals. No bounce on navigation.
- Only `transform` and `opacity` are animated. Layout properties are never animated.
- Every loop has a pause condition: hidden tab, screen off, or app closed. Reduced motion removes
  loops and shortens transitions to 150 ms.
- Each important reveal has a written sequence (for example: lock wakes, then clock, then greeting,
  then the swipe hint), with a total length stated in the code.

## 4. Stages (in order, each tested before the next)

| Stage | Scope | Acceptance |
|---|---|---|
| 4.1 Lock screen and wake | Lighting, clock typography, greeting, unlock feedback, particles paused when hidden | Screenshots at 390×844 and a short 360×740 check; unlock path tested; reduced motion tested |
| 4.2 Home screen | Wallpaper layers, icon treatment, hidden discoveries (a secret star, a flower) | No icon overflow; every hidden object reachable within 60 s of exploring; reveal tested |
| 4.3 Mystery Garden (signature) | Environment layers, touchable tulips, fireflies, the final reveal sequence | Frame budget checked in a headless run; the existing secret and garden state preserved; final sequence tested |
| 4.4 Memories | Timeline view, photo viewer, captions, original files untouched | Every existing photo still opens; no crop or re-encode of originals; empty state tested |
| 4.5 Letters | Page-turn, page indicator, sealed letter, secret discovery | Original letter text byte-identical to the source; the secret still gated; page-turn tested |
| 4.6 Music | Listening-room layout, real playback only, visualizer driven by real audio state | No autoplay; controls drive the real audio element; a missing file shows a clear message |
| 4.7 Integration and performance | Pause effects when hidden, asset lazy-loading, Android check through CI | Build size reported; no new background loops left running |
| 4.8 Final review | Re-read against the brief's 10 questions | Written report of what is and is not done |

Priority reasoning: the first moment (4.1) and the garden (4.3) matter most to the brief. They come
first. The Universe already covers much of Phase 5 (observatory, journal, final message). Phase 5
work is limited to the anniversary experience, and only after 4.3.

## 5. Constraints carried over from earlier instructions

- Do not remove features, personal content, photos, letters, or music. Change presentation only.
- The Hatsuki reply lines stay empty until the owner supplies them. Do not write them.
- Music must not autoplay, and no fake playback indicator is allowed.
- The passcode is an application-level privacy lock only. Do not describe it as device security.
- Do not use copyrighted audio, artwork, or dialogue. Replaceable original audio is acceptable.
- Never invent personal memories, dates, or photos.
- Measure build size after each batch. Do not confuse source lines or `dist` size with APK size.
