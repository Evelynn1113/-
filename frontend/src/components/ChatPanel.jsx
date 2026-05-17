import { useState, useRef, useEffect } from 'react';
import useSpeechRecognition from '../hooks/useSpeechRecognition';
import MusicPlayer from './MusicPlayer';

export default function ChatPanel({ messages, onSendMessage, isLoading, ttsEnabled, onToggleTts,
  playlist, currentIndex, onSongChange }) {
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);
  const { isListening, startListening } = useSpeechRecognition();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    if (!input.trim() || isLoading) return;
    onSendMessage(input);
    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleVoice = () => {
    startListening((text) => {
      if (text) onSendMessage(text);
    });
  };

  return (
    <div className="flex flex-col h-full bg-gray-900 rounded-xl overflow-hidden">
      {/* 顶部工具栏 */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <span className="text-gray-300 text-sm font-medium">对话</span>
        <button
          onClick={onToggleTts}
          className={`text-xs px-2 py-1 rounded cursor-pointer transition-colors ${
            ttsEnabled
              ? 'bg-green-600 text-white'
              : 'bg-gray-600 text-gray-300'
          }`}
        >
          {ttsEnabled ? '🔊 语音播报开' : '🔇 语音播报关'}
        </button>
      </div>

      {/* 消息区 */}
      <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-3">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] md:max-w-[80%] rounded-2xl px-4 py-2 ${
              msg.role === 'user'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-100'
            }`}>
              <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
              {msg.action === 'play_music' && Array.isArray(msg.data) && msg.data.length > 0 && (
                <div className="mt-2 pt-2 border-t border-gray-500/50">
                  <p className="text-xs opacity-70">已从网易云推荐 {msg.data.length} 首歌</p>
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-gray-700 text-gray-300 rounded-2xl px-4 py-2">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay:'0.1s'}}></span>
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay:'0.2s'}}></span>
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* 音乐播放器 — 唯一实例，桌面/手机共用 */}
      <div className="flex-shrink-0 px-2 md:px-3 pb-1">
        <MusicPlayer
          playlist={playlist}
          currentIndex={currentIndex}
          onSongChange={onSongChange}
        />
      </div>

      {/* 输入区 */}
      <div className="p-2 md:p-3 bg-gray-800 flex gap-2 items-center">
        <button
          onClick={handleVoice}
          disabled={isLoading}
          className={`rounded-full p-2.5 cursor-pointer transition-all ${
            isListening
              ? 'bg-red-500 text-white animate-pulse'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
          title="语音输入"
        >
          🎤
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={isListening ? '正在聆听...' : '打字或点🎤说话...'}
          className="flex-1 bg-gray-700 text-white rounded-lg px-3 py-2 text-sm
            focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-0"
          disabled={isLoading}
        />
        <button
          onClick={handleSend}
          disabled={isLoading || !input.trim()}
          className="bg-blue-600 text-white rounded-lg px-4 py-2 text-sm
            hover:bg-blue-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          发送
        </button>
      </div>
    </div>
  );
}
