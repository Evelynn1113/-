import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import SessionLocal
from .routers import chat, music, search
from .services.agent import LiveAssistantAgent

app = FastAPI(title="直播助手智能体", version="2.0.0")

# 生产环境允许所有来源（Vercel 部署的前端域名为动态），本地开发也一并放行
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

chat.agent = LiveAssistantAgent(db_session_factory=SessionLocal)

app.include_router(chat.router)
app.include_router(music.router)
app.include_router(search.router)


@app.get("/")
def root():
    return {"message": "直播助手智能体 v2.0 API 运行中"}


@app.get("/health")
def health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=True)
