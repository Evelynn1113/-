import os
import httpx

NETEASE_API_URL = os.getenv("NETEASE_API_URL", "http://127.0.0.1:3000")


def search_songs(keyword: str, limit: int = 10) -> list:
    try:
        r = httpx.get(f"{NETEASE_API_URL}/search", params={"keywords": keyword, "limit": limit}, timeout=10)
        if r.status_code == 200:
            return r.json()
        return []
    except Exception:
        return []


def get_song_url(song_id: int) -> str:
    try:
        r = httpx.get(f"{NETEASE_API_URL}/song/url", params={"id": song_id}, timeout=10)
        if r.status_code == 200:
            data = r.json()
            return data.get("url", "")
        return ""
    except Exception:
        return ""


def get_song_detail(ids: list) -> list:
    try:
        r = httpx.get(f"{NETEASE_API_URL}/song/detail", params={"ids": ",".join(map(str, ids))}, timeout=10)
        if r.status_code == 200:
            return r.json()
        return []
    except Exception:
        return []
