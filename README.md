# DarkBrowse

**DarkBrowse** is an early Windows desktop browser prototype using Electron and a local Tor process. It is intended to route web traffic through Tor and support ordinary websites and `.onion` services.

> **Security warning:** This prototype is not a replacement for the official Tor Browser and is not ready for sensitive or high-risk activity. Tor routing alone does not provide Tor Browser's anti-fingerprinting, isolation, hardened configuration, or complete privacy protections.

## Features in this prototype

- Electron desktop shell for Windows.
- Local Tor process startup and SOCKS5 proxy configuration.
- HTTP/HTTPS navigation and `.onion` address support.
- Navigation controls and a dark interface.
- No intentional direct-connection fallback: navigation is blocked when Tor is not bootstrapped.

## Requirements

- Windows 10/11 x64
- Node.js LTS and npm
- Tor Expert Bundle for Windows (the `tor.exe` executable)

Download Tor only from the official Tor Project: https://www.torproject.org/download/tor/

## Run from source

1. Install Node.js.
2. Download and extract the Windows Tor Expert Bundle from the official Tor Project.
3. Clone this repository and open PowerShell in the project folder.
4. Install dependencies:

   ```powershell
   npm install
   ```

5. Set the path to your Tor executable (adjust the path to where you extracted it):

   ```powershell
   $env:TOR_PATH = "C:\Tools\Tor\tor.exe"
   ```

6. Start DarkBrowse:

   ```powershell
   npm start
   ```

If `tor.exe` is already available on PATH, the `TOR_PATH` variable is not required.

## Build the Windows installer

From PowerShell in the repository:

```powershell
npm install
npm run dist
```

The NSIS installer will be created in the `dist` folder. The installer currently does **not** bundle Tor; users must install the official Tor Expert Bundle and configure `TOR_PATH` or PATH.

## Verify Tor routing

After DarkBrowse reports that Tor is connected, visit https://check.torproject.org/ in the app. Do not enter sensitive credentials while testing this prototype.

## Roadmap before a public stable release

- Bundle a verified, official Tor Expert Bundle with the installer and maintain its update process.
- Add secure browser defaults, site isolation, download controls, and permission prompts.
- Review DNS, WebRTC, proxy bypass, crash reporting, and all network paths for leaks.
- Add automated tests and independent security review.
- Add signed Windows releases and a documented update channel.

## License

MIT
