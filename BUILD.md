# Pocket Garden — build & install guide

Pocket Garden is one React + Vite + TypeScript app. The same code produces three things:

| Target | How | Output |
| --- | --- | --- |
| Website (any host, works offline after first visit) | `npm run build` | `dist/` (single `index.html`, plus `manifest`, `sw.js`, and photos/icons) |
| Android APK | Capacitor + Gradle | `android/app/build/outputs/apk/…/*.apk` |
| iOS app | Capacitor + Xcode | Archive from `ios/App/App.xcworkspace` |

Your photos, songs, and letters are stored **on the device** (IndexedDB / localStorage). Nothing is uploaded anywhere.

## 1. Web version

```bash
npm ci
npm run dev          # local preview at http://localhost:5173
npm run build        # production build -> dist/
npm run preview      # preview the production build
```

Host the `dist/` folder on any static host (Netlify, Vercel, GitHub Pages, or a plain web server). Paths are relative, so it also works from a sub-folder.

Add your photos to `public/photos/` as `photo-1.jpg` … `photo-7.jpg` before building. They are listed in `src/gallerySeed.ts`. Keep personal photos out of Git (`public/photos/*` is ignored by default).

## 2. Android APK

Requirements: Node 22+, JDK 21, Android Studio (or the Android SDK command-line tools with platform 35+).

```bash
npm ci
npm run build
npx cap sync android          # copies dist/ into the Android project
npx cap open android          # optional: opens Android Studio
cd android
./gradlew assembleDebug       # -> app/build/outputs/apk/debug/app-debug.apk
```

Install the debug APK on a phone: enable "Install unknown apps", copy the file over, and tap it.

For a signed release APK (for the Play Store or sharing): in Android Studio use **Build → Generate Signed App Bundle / APK**, create a keystore once, and keep it safe. Then `./gradlew assembleRelease` with the signing config.

## 3. iOS app

Requirements: a Mac with Xcode 16+ and CocoaPods (`sudo gem install cocoapods`).

```bash
npm ci
npm run build
npx cap sync ios
npx cap open ios              # opens Xcode
```

In Xcode: select the **App** target → *Signing & Capabilities* → choose your Apple ID team, then run on a simulator or your iPhone. To distribute, use **Product → Archive** and upload to TestFlight.

Note: iOS builds can only be produced on macOS. The CI workflow (`.github/workflows/build.yml`) checks the iOS project compiles on a macOS runner.

## 4. Continuous integration

`.github/workflows/build.yml` runs on every push and pull request:
- `web`: type-check, build, and upload the `dist/` folder.
- `android`: builds a debug APK and uploads it as an artifact.
- `ios`: compiles the app for the iOS Simulator (unsigned).

Download the APK from the workflow run's **Artifacts** section.

## Updating after code changes

```bash
npm run build && npx cap sync      # refresh both native projects
```

## Notes

- Placeholder music: until you upload a song, that track plays a short synthesized melody (Buko 38 s, About You 36 s, Palagi 40 s). Upload your own MP3/M4A per song in **Our Songs**.
- The app asks for no special permissions. Photo and audio pickers use the system file chooser.
