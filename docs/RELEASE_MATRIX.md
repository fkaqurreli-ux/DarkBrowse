# Release matrix

| Platform | Planned package | Required release environment | Status |
|---|---|---|---|
| Android | APK / AAB | Android SDK; signing key for store release | Planned; not built |
| iOS | IPA / App Store archive | macOS, Xcode, Apple Developer signing | Planned; not built |
| Windows | NSIS installer | Windows CI runner | Existing experimental Electron prototype |
| macOS | DMG | macOS CI runner and signing/notarization for distribution | Planned; not built |
| Linux | AppImage / deb | Linux CI runner | Planned; not built |

A successful compile is not a privacy validation. Every platform needs verified Tor routing, DNS/onion tests and fail-closed behavior before public release.
