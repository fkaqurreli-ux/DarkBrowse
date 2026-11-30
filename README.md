# DarkBrowse

DarkBrowse is an experimental Windows 10/11 x64 desktop browser shell built with Electron. Its build pipeline downloads the **official Tor Expert Bundle** from the Tor Project and packages the Tor executable with the Windows installer. When Tor bootstraps successfully, browser HTTP/HTTPS traffic is configured to use the local Tor SOCKS proxy and `.onion` hostnames can be opened.

> [!WARNING]
> **This is experimental software, not a secure replacement for Tor Browser.** Electron/Chromium does not provide Tor Browser's anti-fingerprinting defenses, hardened configuration, first-party isolation model, or independently audited privacy protections. Do not use DarkBrowse for sensitive activity, protection from a capable adversary, or situations where anonymity is essential. Prefer the official [Tor Browser](https://www.torproject.org/download/) for those purposes.

## Current capabilities

- Windows x64 desktop app with a dark interface.
- Starts the bundled Tor process automatically (no separate Tor installation required in the packaged build).
- Uses a local SOCKS5 proxy after Tor reports 100% bootstrap.
- Opens regular HTTP/HTTPS websites and `.onion` addresses.
- Blocks app-initiated navigation until Tor is connected; no intentional direct-connect fallback.
- Denies browser permission requests and disables QUIC / non-proxied WebRTC UDP as additional precautions.

## Download the Windows installer

1. Open the repository's [Actions page](https://github.com/fkaqurreli-ux/DarkBrowse/actions).
2. Open the latest successful **Build DarkBrowse for Windows** run.
3. Under **Artifacts**, download `DarkBrowse-Windows-x64` and extract the installer.
4. Run the installer on Windows 10/11 x64.

The first Tor connection can take a few minutes and may be blocked by restrictive networks or firewalls. The workflow obtains the Tor Expert Bundle from the official Tor Project distribution server. Tor bundle version is pinned in `.github/workflows/build-windows.yml` and should be updated deliberately.

## Build locally

Requirements: Node.js 22+, npm, Windows x64, and the official Tor Expert Bundle.

1. Clone this repository.
2. Extract the official Windows x64 Tor Expert Bundle and copy the folder containing `tor.exe` and its companion files into `vendor/tor/`.
3. Run:

   ```powershell
   npm install
   npm start
   ```

4. To create the installer:

   ```powershell
   npm run dist
   ```

For development, alternatively set `TOR_PATH` to the full path of `tor.exe`.

## Test Tor connectivity

After the status indicates Tor is connected, visit [check.torproject.org](https://check.torproject.org/) from inside DarkBrowse. This is a basic routing check only; it is not a privacy or anonymity audit.

To try an onion service, enter its complete `.onion` hostname in the address bar. Onion services can be offline, mistyped, or malicious. Only use onion addresses from sources you trust.

## Known limitations / security work still required

- No Tor Browser-style anti-fingerprinting or standardized browser identity.
- No independently audited network-leak testing; DNS, WebRTC, Chromium networking, extensions, downloads, and crash behavior require further review.
- No automatic update mechanism for the Tor bundle or DarkBrowse.
- The packaged Tor archive is downloaded from the official distribution server by CI; signature verification is not yet automated.
- No signed Windows installer.

Use the official Tor Browser when privacy and anonymity matter.

## Android development build

A native Android application is now under [apps/android](apps/android). It embeds the Tor Project's Arti Mobile runtime and configures Android WebView to use its local SOCKS proxy. The proxy configuration deliberately has no direct-connection fallback, so a failed Tor route should fail closed.

To build a debug APK, open the [Android APK workflow](https://github.com/fkaqurreli-ux/DarkBrowse/actions/workflows/build-android.yml), run it with **Run workflow**, then download the `DarkBrowse-Android-debug` artifact from a successful run. This is a development build, not a security-audited Tor Browser replacement. Verify routing at [check.torproject.org](https://check.torproject.org/); WebView proxy behavior, DNS handling, onion services, and leak resistance still require device testing. Do not use it for sensitive anonymity needs yet.

The desktop prototype remains Windows-only. Cross-platform plans are in [docs/CROSS_PLATFORM_PLAN.md](docs/CROSS_PLATFORM_PLAN.md).

## License

MIT. Tor is a separate project distributed by the Tor Project under its own licenses and terms.
