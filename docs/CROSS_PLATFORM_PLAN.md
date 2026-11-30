# DarkBrowse — Cross-platform plan

## Goal
Deliver native installable builds for Android, iPhone/iPad, Windows, macOS and Linux. A shared Flutter application is the planned UI layer; the existing Electron Windows app remains available until each replacement passes tests.

## Important security boundary
A Tor proxy being available does **not** automatically route a browser's WebView through Tor. The browser engine must be explicitly configured to use the proxy, DNS and onion hostname resolution must be tested, and navigation must fail closed if Tor is unavailable. Do not label a build as Tor-connected until those checks pass.

## Proposed components
- UI: Flutter, responsive phone/tablet/desktop layout.
- Tor core: evaluate the Foundation Devices `tor` Flutter plugin (Arti-based; its published platform matrix lists Android, iOS, Linux, macOS and Windows). Pin and audit the exact version before shipping.
- Android browser engine: GeckoView is the preferred candidate for a Firefox-based engine; validate proxy and .onion routing with the embedded Tor core.
- iOS browser engine: WKWebView is required by Apple's platform rules. Validate proxy integration and document that iOS cannot provide the same browser protections as Tor Browser.
- Desktop browser engine: keep the existing Electron implementation initially; a Flutter desktop migration is a separate milestone.

## Milestones
1. Build and test the shared Flutter shell on Android, iOS, Windows, macOS and Linux.
2. Integrate the native Arti Tor core and expose truthful bootstrap state.
3. Integrate each platform's browser engine with Tor, including DNS and .onion support.
4. Add automated leak/fail-closed tests, navigation tests, and reproducible release builds.
5. Only then publish Android APK/AAB, iOS archive (requires macOS/Xcode and Apple signing), Windows installer, macOS package and Linux package.

## Current status
The repository currently contains an experimental Electron Windows prototype only. This plan is not a claim that mobile or desktop cross-platform binaries already exist. No platform should be described as a secure Tor Browser replacement; use the official Tor Browser for sensitive anonymity needs.
