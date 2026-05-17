import os
import uuid
import shutil
from sqlalchemy.orm import Session
from sqlalchemy.sql.expression import func
from ..database import Song
from ..config import MUSIC_UPLOAD_DIR


def save_uploaded_file(upload_file) -> str:
    os.makedirs(MUSIC_UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(upload_file.filename)[1]
    filename = f"{uuid.uuid4()}{ext}"
    file_path = os.path.join(MUSIC_UPLOAD_DIR, filename)
    with open(file_path, "wb") as f:
        shutil.copyfileobj(upload_file.file, f)
    return file_path


def add_song(db: Session, name: str, emotion_tag: str, artist: str = None,
             image: str = None, external_url: str = None) -> Song:
    song = Song(
        name=name,
        artist=artist,
        emotion_tag=emotion_tag,
        image=image,
        external_url=external_url,
        source="netease" if external_url else "upload"
    )
    db.add(song)
    db.commit()
    db.refresh(song)
    return song


def get_songs_by_emotion(db: Session, emotion: str, limit: int = 10) -> list:
    return db.query(Song).filter(Song.emotion_tag == emotion).limit(limit).all()


def get_random_songs_by_emotion(db: Session, emotion: str, limit: int = 10) -> list:
    return db.query(Song).filter(
        Song.emotion_tag == emotion
    ).order_by(func.random()).limit(limit).all()


def get_all_songs(db: Session) -> list:
    return db.query(Song).order_by(Song.created_at.desc()).all()


def delete_song(db: Session, song_id: int) -> bool:
    song = db.query(Song).filter(Song.id == song_id).first()
    if not song:
        return False
    if song.file_path and os.path.exists(song.file_path):
        os.remove(song.file_path)
    db.delete(song)
    db.commit()
    return True
