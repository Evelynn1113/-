import { useState, useCallback, useEffect, useRef } from 'react';
import axios from 'axios';
import EmotionPanel from './components/EmotionPanel';
import ChatPanel from './components/ChatPanel';
import EmotionLibrary from './components/EmotionLibrary';
import { API_BASE } from './config';
import useSpeechSynthesis from './hooks/useSpeechSynthesis';

export default function App() {
  const [currentEmotion, setCurrentEmotion] = useState(null);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: '嗨！我是你的直播助手 点击情绪按钮让我为你放歌，或者直接跟我聊天吧～' }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [playlist, setPlaylist] = useState([]);
  const [currentSongIndex, setCurrentSongIndex] = useState(0);
  const { ttsEnabled, toggleTts, speak } = useSpeechSynthesis();
  const prevReplyRef = useRef('');

  // 当 AI 有新回复时自动朗读
  useEffect(() => {
    const lastMsg = messages[messages.length - 1];
    if (lastMsg && lastMsg.role === 'assistant' && lastMsg.content !== prevReplyRef.current) {
      prevReplyRef.current = lastMsg.content;
      speak(lastMsg.content);
    }
  }, [messages, speak]);

  const handleEmotionSelect = useCallback(async (emotion) => {
    setCurrentEmotion(emotion);
    setPlaylist([]);
    setCurrentSongIndex(0);

    const userMsg = { role: 'user', content: `${emotion} — 来点${emotion}的音乐！` };
    setMessages(prev => [...prev, userMsg]);

    // 只从本地歌单随机取一首，不调 AI
    try {
      const res = await axios.get(`${API_BASE}/api/music/random/${emotion}?limit=1`);
      const songs = res.data.songs || [];
      if (songs.length > 0) {
        setPlaylist(songs);
        setCurrentSongIndex(0);
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: `${songs[0].name} - ${songs[0].artist || '未知'}`,
          action: 'play_music',
          data: songs,
        }]);
      } else {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: `${emotion}歌单还没有歌曲，去"情绪歌单"里搜索添加吧～`,
        }]);
      }
    } catch {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `加载${emotion}歌单失败，请稍后重试`,
      }]);
    }
  }, []);

  const handleSendMessage = useCallback(async (text) => {
    const userMsg = { role: 'user', content: text };
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    // 音乐意图：并行搜索网易云
    const musicIntent = /播放|来点|放歌|听听|音乐|唱|歌|搜|找首|来首|点首/.test(text);
    const musicSearchPromise = musicIntent
      ? axios.get(`${API_BASE}/api/music/netease-search`, { params: { keyword: text.replace(/播放|来点|放歌|听听|给我|帮我|我想|请|一下|吧|吗/g, '').trim(), limit: 8 } })
          .then(r => r.data.songs || []).catch(() => [])
      : Promise.resolve(null);

    const recentHistory = messages.slice(-10).map(m => ({ role: m.role, content: m.content }));

    // 流式聊天请求
    const assistantIdx = messages.length + 1; // 占位消息的位置
    setMessages(prev => [...prev, { role: 'assistant', content: '', action: null, data: null }]);

    try {
      const response = await fetch(`${API_BASE}/api/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, emotion: currentEmotion, history: recentHistory }),
      });
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.type === 'text') {
              setMessages(prev => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last.role === 'assistant') {
                  updated[updated.length - 1] = { ...last, content: last.content + event.content };
                }
                return updated;
              });
            } else if (event.type === 'done') {
              setMessages(prev => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last.role === 'assistant') {
                  updated[updated.length - 1] = { ...last, action: event.action, data: event.data };
                }
                return updated;
              });
              if (event.action === 'play_music' && Array.isArray(event.data) && event.data.length > 0) {
                setPlaylist(event.data);
                setCurrentSongIndex(0);
              }
            }
          } catch {}
        }
      }
    } catch {
      setMessages(prev => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last.role === 'assistant' && !last.content) {
          updated[updated.length - 1] = { ...last, content: `连接失败：${API_BASE} 不可达` };
        }
        return updated;
      });
    }

    // 网易云搜索结果兜底（流式聊天结束或无结果时）
    const neteaseSongs = await musicSearchPromise;
    if (neteaseSongs && neteaseSongs.length > 0) {
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last.role === 'assistant' && last.action !== 'play_music' && last.data === null) {
          const updated = [...prev];
          updated[updated.length - 1] = { ...last, action: 'play_music', data: neteaseSongs };
          return updated;
        }
        return prev;
      });
      if (playlist.length === 0) {
        setPlaylist(neteaseSongs);
        setCurrentSongIndex(0);
      }
    }

    setIsLoading(false);
  }, [currentEmotion, messages, playlist.length]);

  return (
    <div className="h-dvh bg-gray-950 text-white flex flex-col overflow-hidden">
      {/* 桌面端：左右分栏 | 手机端：上下堆叠 */}
      <div className="max-w-6xl mx-auto p-2 md:p-4 flex flex-col md:grid md:grid-cols-12 gap-3 md:gap-4 flex-1 min-h-0 w-full">

        {/* 左侧面板 — 桌面 4 列，手机隐藏 */}
        <div className="hidden md:flex md:col-span-4 flex-col gap-3 md:gap-4 overflow-y-auto">
          <div className="bg-gray-900 rounded-xl p-3 flex-shrink-0">
            <h2 className="text-lg font-bold mb-1 text-center">情绪选择</h2>
            <EmotionPanel
              onEmotionSelect={handleEmotionSelect}
              currentEmotion={currentEmotion}
            />
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto">
            <EmotionLibrary />
          </div>
        </div>

        {/* 右侧聊天 — 桌面 8 列，手机占据剩余空间 */}
        <div className="flex-1 md:col-span-8 flex flex-col min-h-0">
          <ChatPanel
            messages={messages}
            onSendMessage={handleSendMessage}
            isLoading={isLoading}
            ttsEnabled={ttsEnabled}
            onToggleTts={toggleTts}
            playlist={playlist}
            currentIndex={currentSongIndex}
            onSongChange={setCurrentSongIndex}
          />
        </div>

        {/* 手机端底部栏：情绪按钮横滑 + 歌单 */}
        <div className="md:hidden flex-shrink-0 space-y-2 max-h-[40vh] overflow-y-auto">
          <div className="bg-gray-900 rounded-xl p-2">
            <EmotionPanel
              onEmotionSelect={handleEmotionSelect}
              currentEmotion={currentEmotion}
            />
          </div>
          <EmotionLibrary />
        </div>
      </div>
    </div>
  );
}
