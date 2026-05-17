from fastapi import APIRouter, Query, Depends
from sqlalchemy.orm import Session
from ..database import SessionLocal
from ..models.schemas import SongCreate
from ..services.netease_service import search_songs, get_song_url, get_song_detail
from ..services.music_service import add_song, get_random_songs_by_emotion, delete_song

router = APIRouter(prefix="/api/music", tags=["music"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/netease-search")
async def netease_search(keyword: str = Query(...), limit: int = Query(10)):
    songs = search_songs(keyword, limit)
    return {"songs": songs}


@router.get("/netease-url")
async def netease_url(song_id: int = Query(...), br: int = Query(320000)):
    url = get_song_url(song_id)
    return {"url": url}


@router.get("/netease-detail")
async def netease_detail(ids: str = Query(...)):
    id_list = [int(i) for i in ids.split(",") if i]
    songs = get_song_detail(id_list)
    return {"songs": songs}


@router.get("/random/{emotion}")
async def random_song(emotion: str, limit: int = Query(10), db: Session = Depends(get_db)):
    songs = get_random_songs_by_emotion(db, emotion, limit)
    return {
        "songs": [
            {
                "id": s.id,
                "name": s.name,
                "artist": s.artist,
                "emotion_tag": s.emotion_tag,
                "image": s.image,
                "external_url": s.external_url,
            }
            for s in songs
        ]
    }


@router.post("/save")
async def save_song(req: SongCreate, db: Session = Depends(get_db)):
    song = add_song(
        db,
        name=req.name,
        emotion_tag=req.emotion_tag,
        artist=req.artist,
        image=req.image,
        external_url=req.external_url,
    )
    return {
        "id": song.id,
        "name": song.name,
        "artist": song.artist,
        "emotion_tag": song.emotion_tag,
        "image": song.image,
        "external_url": song.external_url,
    }


@router.delete("/songs/{song_id}")
async def remove_song(song_id: int, db: Session = Depends(get_db)):
    success = delete_song(db, song_id)
    if not success:
        return {"error": "歌曲不存在"}, 404
    return {"ok": True}
