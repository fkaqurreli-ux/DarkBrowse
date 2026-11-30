import os
import requests
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="DarkBrowse Tor Gateway", version="0.1.0")
origins = [x.strip() for x in os.getenv("CORS_ORIGINS", "").split(",") if x.strip()]
if origins:
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET"], allow_headers=["content-type"])

TOR_PROXY = os.getenv("TOR_SOCKS_PROXY", "socks5h://tor:9050")

@app.get("/api/health")
def health():
    return {"service": "darkbrowse-api", "status": "ok"}

@app.get("/api/tor/status")
def tor_status():
    try:
        response = requests.get("https://check.torproject.org/api/ip", proxies={"http": TOR_PROXY, "https": TOR_PROXY}, timeout=18)
        response.raise_for_status()
        data = response.json()
        is_tor = bool(data.get("IsTor"))
        return {"configured": True, "connected": is_tor, "exit_ip": data.get("IP") if is_tor else None}
    except (requests.RequestException, ValueError):
        return {"configured": True, "connected": False, "exit_ip": None}
