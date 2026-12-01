# Experiment

# Pocket Garden

A personal virtual phone: lock screen, home screen, Memories, Letters, Our Songs, and Mystery Garden.

- Run locally: `npm ci && npm run dev`
- Build the website: `npm run build` (output in `dist/`)
- Android APK and iOS app: see [BUILD.md](BUILD.md)

## Native apps (Android APK and iOS)

- **Web / Home Screen:** `npm run build` writes the site to `dist/`. Open it on an iPhone or iPad in Safari and use **Add to Home Screen**. Android and desktop browsers see a "made for iPhone & iPad" gate (Android gets the APK download when the file is published).
- **Android APK:** `npm run build && npx cap sync android`, then build in `android/` with Gradle (`./gradlew assembleDebug`). The CI workflow `.github/workflows/pages.yml` builds it and publishes it under `/downloads/pocket-garden.apk`. The current build is a **debug-signed** APK for sideloading, not a Play Store release.
- **iOS:** `npx cap sync ios`, then open `ios/App/App.xcworkspace` in Xcode on a Mac. Set your Team and bundle identifier, then Archive and upload to TestFlight / App Store Connect. Nothing in this repo is signed, and no IPA is produced here.
- **Icons and splash:** source artwork is in `resources/`. Regenerate with `npx capacitor-assets generate --android --ios --assetPath resources`.
- **Music:** the three songs play through their official YouTube videos (IFrame API). The app does not download, store, or re-host audio.
