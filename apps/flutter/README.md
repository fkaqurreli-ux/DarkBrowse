# DarkBrowse Flutter application

This directory is reserved for the shared native application.

The browser must not be implemented as a normal WebView with a Tor badge. A real release requires:
- an embedded Tor core (candidate: Foundation Devices' Arti-based `tor` Flutter plugin);
- a browser engine configured to send **all** supported traffic through that Tor instance;
- verified DNS and v3 onion-service handling;
- fail-closed behavior when Tor disconnects;
- platform-specific privacy and security tests.

The Tor plugin's ability to open a SOCKS proxy is not by itself proof that WebView traffic uses it. Android, iOS and desktop browser-engine integration must be implemented and tested before this becomes a usable browser.

See [the cross-platform plan](../../docs/CROSS_PLATFORM_PLAN.md).
