import json
from typing import Optional, List, Generator
from openai import OpenAI
from ..config import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, DEEPSEEK_MODEL, EMOTIONS
from .search_service import search_web
from .netease_service import search_songs
from .music_service import add_song as add_song_to_library


EMOTION_KEYWORDS = {
    "开心": "欢快",
    "悲伤": "伤感",
    "兴奋": "劲爆",
    "平静": "轻音乐",
    "浪漫": "浪漫",
    "愤怒": "摇滚",
    "治愈": "治愈",
    "紧张": "大气",
}

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "search_web",
            "description": "当需要查找实时信息、新闻、百科知识时使用。query 为搜索关键词。",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "搜索关键词"}
                },
                "required": ["query"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "search_netease_music",
            "description": "在网易云音乐在线搜索歌曲。当主播选择情绪或要求播放音乐时调用此工具。keyword 为搜索关键词，emotion 为情绪标签。",
            "parameters": {
                "type": "object",
                "properties": {
                    "keyword": {"type": "string", "description": "音乐搜索关键词"},
                    "emotion": {"type": "string", "description": "当前情绪", "enum": EMOTIONS}
                },
                "required": ["keyword"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "add_to_emotion_library",
            "description": "将一首歌曲添加到指定情绪的歌单库中，之后主播点该情绪时会随机播放。song_name 为歌曲名，artist 为歌手名，emotion 为目标情绪标签。",
            "parameters": {
                "type": "object",
                "properties": {
                    "song_name": {"type": "string", "description": "歌曲名称"},
                    "artist": {"type": "string", "description": "歌手名称"},
                    "emotion": {"type": "string", "description": "情绪标签", "enum": EMOTIONS},
                    "netease_id": {"type": "integer", "description": "网易云歌曲ID（可选）"}
                },
                "required": ["song_name", "artist", "emotion"]
            }
        }
    }
]

SYSTEM_PROMPT = """你是一个直播助手智能体，为主播和观众服务。你的能力：

1. **在线音乐搜索**：当主播选择情绪或要求播放音乐时，调用 search_netease_music 工具在网易云音乐搜索歌曲。
   情绪标签有：{emotions}
   搜索关键词应结合情绪和场景，比如"开心的歌"、"伤感歌曲"等。

2. **添加歌曲到情绪歌单**：当用户明确要求把某首歌存入某个情绪歌单时（如"把稻香加到开心歌单"），调用 add_to_emotion_library 工具。

3. **联网搜索**：当被问到实时信息、新闻、百科问题时，调用 search_web 工具搜索。

4. **基础对话**：进行友好的日常聊天，活跃直播间气氛。回复要简短有趣，像直播间朋友一样说话。

**重要规则**：
- 每次回复控制在 50 字以内（搜索结果可以展示完整列表）
- 用口语化中文，偶尔加表情符号
- 如果用户明确选择了情绪，立刻调用 search_netease_music
- 不要编造信息，不确定的事用 search_web 查找"""


class LiveAssistantAgent:

    def __init__(self, db_session_factory):
        self.db_session_factory = db_session_factory
        self.client = OpenAI(
            api_key=DEEPSEEK_API_KEY,
            base_url=DEEPSEEK_BASE_URL,
        )

    def _execute_tool(self, tool_name: str, tool_args: dict) -> str:
        if tool_name == "search_web":
            results = search_web(tool_args.get("query", ""))
            return json.dumps(results, ensure_ascii=False, indent=2)

        elif tool_name == "search_netease_music":
            keyword = tool_args.get("keyword", "")
            emotion = tool_args.get("emotion", "")
            songs = search_songs(keyword, limit=10)
            if not songs and emotion and emotion in EMOTION_KEYWORDS:
                songs = search_songs(EMOTION_KEYWORDS[emotion], limit=10)
            if not songs:
                return "未找到相关歌曲，换个关键词试试吧～"
            result = [{"id": s["id"], "name": s["name"], "artists": s.get("artists", ""),
                       "album": s.get("album", ""), "image": s.get("image", "")} for s in songs]
            return json.dumps(result, ensure_ascii=False, indent=2)

        elif tool_name == "add_to_emotion_library":
            db = self.db_session_factory()
            try:
                song = add_song_to_library(
                    db,
                    name=tool_args.get("song_name", ""),
                    emotion_tag=tool_args.get("emotion", ""),
                    artist=tool_args.get("artist", ""),
                    external_url=str(tool_args.get("netease_id", "")) if tool_args.get("netease_id") else None,
                )
                return json.dumps({"ok": True, "id": song.id, "name": song.name}, ensure_ascii=False)
            except Exception as e:
                return json.dumps({"ok": False, "error": str(e)}, ensure_ascii=False)
            finally:
                db.close()

        return "未知工具"

    def chat_stream(self, user_message: str, emotion: Optional[str] = None,
                    history: Optional[List[dict]] = None) -> Generator[str, None, None]:
        system_content = SYSTEM_PROMPT.format(emotions="、".join(EMOTIONS))
        messages = [{"role": "system", "content": system_content}]
        if history:
            for msg in history[-10:]:
                messages.append({"role": msg["role"], "content": msg["content"]})
        current_msg = user_message
        if emotion and emotion not in current_msg:
            current_msg = f"[当前情绪:{emotion}] {current_msg}"
        messages.append({"role": "user", "content": current_msg})

        try:
            response = self.client.chat.completions.create(
                model=DEEPSEEK_MODEL,
                messages=messages,
                tools=TOOLS,
                temperature=0.7,
                max_tokens=512,
                stream=True,
            )
        except Exception as e:
            error_msg = str(e)
            if "401" in error_msg or "Authentication" in error_msg:
                yield f"data: {json.dumps({'type': 'text', 'content': 'DeepSeek API Key 无效'})}\n\n"
            else:
                yield f"data: {json.dumps({'type': 'text', 'content': f'出错：{error_msg[:80]}'})}\n\n"
            yield f"data: {json.dumps({'type': 'done', 'action': None, 'data': None})}\n\n"
            return

        # 收集流式块中的 content 和 tool_calls
        content_parts = []
        tool_call_buffers = {}

        for chunk in response:
            delta = chunk.choices[0].delta if chunk.choices else None
            if not delta:
                continue
            if delta.content:
                content_parts.append(delta.content)
                yield f"data: {json.dumps({'type': 'text', 'content': delta.content})}\n\n"
            if delta.tool_calls:
                for tc in delta.tool_calls:
                    idx = tc.index
                    if idx not in tool_call_buffers:
                        tool_call_buffers[idx] = {"id": tc.id or "", "name": "", "arguments": ""}
                    if tc.id:
                        tool_call_buffers[idx]["id"] = tc.id
                    if tc.function:
                        if tc.function.name:
                            tool_call_buffers[idx]["name"] += tc.function.name
                        if tc.function.arguments:
                            tool_call_buffers[idx]["arguments"] += tc.function.arguments

        if tool_call_buffers:
            # 执行工具调用
            tc = list(tool_call_buffers.values())[0]
            tool_name = tc["name"]
            try:
                tool_args = json.loads(tc["arguments"]) if tc["arguments"] else {}
            except json.JSONDecodeError:
                tool_args = {}
            yield f"data: {json.dumps({'type': 'tool_call', 'tool': tool_name})}\n\n"
            tool_result = self._execute_tool(tool_name, tool_args)

            if tool_name == "search_netease_music":
                action = "play_music"
                try:
                    data = json.loads(tool_result) if isinstance(tool_result, str) else tool_result
                except (json.JSONDecodeError, TypeError):
                    data = tool_result
                if isinstance(data, list) and len(data) > 0:
                    songs_preview = [f"{s['name']} - {s.get('artists', s.get('artist', ''))}" for s in data[:5]]
                    reply = f"找到 {len(data)} 首歌：\n" + "\n".join(songs_preview)
                else:
                    reply = "未找到相关歌曲"
                    data = None
                yield f"data: {json.dumps({'type': 'text', 'content': reply})}\n\n"
                yield f"data: {json.dumps({'type': 'done', 'action': action, 'data': data})}\n\n"
                return
            elif tool_name == "add_to_emotion_library":
                try:
                    data = json.loads(tool_result) if isinstance(tool_result, str) else tool_result
                except (json.JSONDecodeError, TypeError):
                    data = tool_result
                if isinstance(data, dict) and data.get("ok"):
                    song_name = data.get('name', '')
                    yield f"data: {json.dumps({'type': 'text', 'content': f'已将《{song_name}》加入情绪歌单'})}\n\n"
                else:
                    yield f"data: {json.dumps({'type': 'text', 'content': '添加失败'})}\n\n"
                yield f"data: {json.dumps({'type': 'done', 'action': 'library_updated', 'data': data})}\n\n"
                return
            elif tool_name == "search_web":
                # 二次调用获取总结
                messages.append({"role": "assistant", "content": "".join(content_parts), "tool_calls": [{
                    "id": tc["id"], "type": "function",
                    "function": {"name": tool_name, "arguments": tc["arguments"]}
                }]})
                messages.append({"role": "tool", "tool_call_id": tc["id"], "content": str(tool_result)})
                try:
                    response2 = self.client.chat.completions.create(
                        model=DEEPSEEK_MODEL,
                        messages=messages,
                        temperature=0.7,
                        max_tokens=512,
                        stream=True,
                    )
                    for chunk2 in response2:
                        delta2 = chunk2.choices[0].delta if chunk2.choices else None
                        if delta2 and delta2.content:
                            yield f"data: {json.dumps({'type': 'text', 'content': delta2.content})}\n\n"
                except Exception:
                    yield f"data: {json.dumps({'type': 'text', 'content': f'搜索结果：\n{str(tool_result)[:300]}'})}\n\n"
                yield f"data: {json.dumps({'type': 'done', 'action': 'search', 'data': tool_result})}\n\n"
                return

        # 无工具调用，纯文本回复
        yield f"data: {json.dumps({'type': 'done', 'action': None, 'data': None})}\n\n"

    def chat(self, user_message: str, emotion: Optional[str] = None, history: Optional[List[dict]] = None) -> dict:
        system_content = SYSTEM_PROMPT.format(emotions="、".join(EMOTIONS))
        messages = [{"role": "system", "content": system_content}]

        if history:
            for msg in history[-10:]:
                messages.append({"role": msg["role"], "content": msg["content"]})

        current_msg = user_message
        if emotion and emotion not in current_msg:
            current_msg = f"[当前情绪:{emotion}] {current_msg}"

        messages.append({"role": "user", "content": current_msg})

        try:
            response = self.client.chat.completions.create(
                model=DEEPSEEK_MODEL,
                messages=messages,
                tools=TOOLS,
                temperature=0.7,
                max_tokens=512,
            )
        except Exception as e:
            error_msg = str(e)
            if "401" in error_msg or "Authentication" in error_msg or "invalid" in error_msg:
                return {"reply": "DeepSeek API Key 无效，请检查后重新设置。", "action": None, "data": None}
            return {"reply": f"API 调用出错：{error_msg[:100]}", "action": None, "data": None}

        choice = response.choices[0]
        msg = choice.message
        action = None
        data = None
        reply = msg.content or ""

        if msg.tool_calls:
            tool_call = msg.tool_calls[0]
            tool_name = tool_call.function.name
            tool_args = json.loads(tool_call.function.arguments)
            tool_result = self._execute_tool(tool_name, tool_args)

            if tool_name == "search_netease_music":
                action = "play_music"
                try:
                    data = json.loads(tool_result) if isinstance(tool_result, str) else tool_result
                except (json.JSONDecodeError, TypeError):
                    data = tool_result
                if isinstance(data, list) and len(data) > 0:
                    songs_preview = [f"{s['name']} - {s.get('artists', s.get('artist', ''))}" for s in data[:5]]
                    reply = f"已为你找到 {len(data)} 首歌：\n" + "\n".join(songs_preview)
                else:
                    reply = "未找到相关歌曲"
            elif tool_name == "add_to_emotion_library":
                action = "library_updated"
                try:
                    data = json.loads(tool_result) if isinstance(tool_result, str) else tool_result
                except (json.JSONDecodeError, TypeError):
                    data = tool_result
                if isinstance(data, dict) and data.get("ok"):
                    reply = f"已将《{data.get('name', '')}》加入情绪歌单"
                else:
                    reply = f"添加失败：{data.get('error', '未知错误')}" if isinstance(data, dict) else "添加失败"
            elif tool_name == "search_web":
                action = "search"
                try:
                    data = json.loads(tool_result) if isinstance(tool_result, str) else tool_result
                except (json.JSONDecodeError, TypeError):
                    data = tool_result
                try:
                    messages.append({"role": "assistant", "content": msg.content or "", "tool_calls": [{
                        "id": tool_call.id,
                        "type": "function",
                        "function": {"name": tool_name, "arguments": tool_call.function.arguments}
                    }]})
                    messages.append({"role": "tool", "tool_call_id": tool_call.id, "content": str(tool_result)})
                    final_response = self.client.chat.completions.create(
                        model=DEEPSEEK_MODEL,
                        messages=messages,
                        temperature=0.7,
                        max_tokens=512,
                    )
                    reply = final_response.choices[0].message.content or ""
                except Exception:
                    reply = f"搜索结果：\n{tool_result[:300]}"

        return {"reply": reply, "action": action, "data": data}
