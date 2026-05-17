import os

DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY", "your-deepseek-api-key")
DEEPSEEK_BASE_URL = "https://api.deepseek.com"
DEEPSEEK_MODEL = "deepseek-chat"

MUSIC_UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "..", "uploads", "music")

DATABASE_URL = f"sqlite:///{os.path.join(os.path.dirname(__file__), '..', 'assistant.db')}"

EMOTIONS = ["开心", "悲伤", "兴奋", "平静", "浪漫", "愤怒", "治愈", "紧张"]
