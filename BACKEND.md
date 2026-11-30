# DarkBrowse backend foundation

GitHub Pages serves only the static interface. The Tor client must run on a separately hosted server. This Compose stack is the first backend layer: a Tor client and a small API that verifies outbound Tor connectivity.

## Start locally

Requirements: Docker Engine and Docker Compose.

```sh
cp .env.example .env
docker compose up --build -d
curl http://127.0.0.1:8000/api/health
curl http://127.0.0.1:8000/api/tor/status
```

The status endpoint reports `connected: true` only when the Tor Project check confirms the request came through Tor. The API binds to loopback by default. Put it behind HTTPS and authentication before exposing it.

## Security boundary

This is **not yet an embedded browser or an open proxy**. It deliberately does not accept arbitrary URLs or relay page content. A production embedded browser needs isolated remote-browser sessions, per-session authentication, strict egress controls, DNS/IP/redirect validation, resource and time limits, abuse prevention, and protection against cross-session data leakage. Never expose a general-purpose Tor SOCKS port publicly.

## Planned production architecture

- Static PWA frontend (GitHub Pages or a custom HTTPS domain).
- Authenticated API gateway with short-lived session tokens and rate limits.
- Isolated browser worker per session, with Chromium routed through the private Tor SOCKS network.
- Browser UI streamed to the frontend; navigation and interaction stay inside DarkBrowse.
- No TLS interception, credential collection, or shared browser profiles.

The browser-worker/streaming layer and production hosting are not included yet. GitHub Pages cannot host the Tor daemon or browser worker.
