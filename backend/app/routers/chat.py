from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from ..database import SessionLocal, Conversation
from ..models.schemas import ChatRequest
from ..services.agent import LiveAssistantAgent

router = APIRouter(prefix="/api", tags=["chat"])

agent: LiveAssistantAgent = None


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/chat/stream")
async def chat_stream(req: ChatRequest, db: Session = Depends(get_db)):
    history_msgs = req.history or []
    return StreamingResponse(
        agent.chat_stream(req.message, req.emotion, history_msgs),
        media_type="text/event-stream",
        headers={"X-Accel-Buffering": "no", "Cache-Control": "no-cache"}
    )


@router.post("/chat")
async def chat(req: ChatRequest, db: Session = Depends(get_db)):
    history_msgs = []
    if req.history:
        history_msgs = req.history
    elif req.conversation_id:
        history = db.query(Conversation).filter(
            Conversation.id <= req.conversation_id
        ).order_by(Conversation.created_at.desc()).limit(20).all()
        history_msgs = [{"role": h.role, "content": h.content} for h in reversed(history)]

    result = agent.chat(req.message, req.emotion, history_msgs)

    db.add(Conversation(role="user", content=req.message, emotion=req.emotion))
    db.add(Conversation(role="assistant", content=result["reply"]))
    db.commit()

    return result
