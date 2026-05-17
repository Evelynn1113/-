from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class ChatRequest(BaseModel):
    message: str
    emotion: Optional[str] = None
    conversation_id: Optional[int] = None
    history: Optional[list] = None


class ChatResponse(BaseModel):
    reply: str
    action: Optional[str] = None
    data: Optional[dict] = None


class SongCreate(BaseModel):
    name: str
    emotion_tag: str
    artist: Optional[str] = None
    image: Optional[str] = None
    external_url: Optional[str] = None


class SongResponse(BaseModel):
    id: int
    name: str
    artist: Optional[str] = None
    emotion_tag: str
    image: Optional[str] = None
    source: str
    external_url: Optional[str] = None
    created_at: datetime


class SearchRequest(BaseModel):
    query: str
