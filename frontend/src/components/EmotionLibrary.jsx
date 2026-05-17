import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { API_BASE } from '../config';

const EMOTIONS = ['开心', '悲伤', '兴奋', '平静', '浪漫', '愤怒', '治愈', '紧张'];

export default function EmotionLibrary() {
  const [activeTab, setActiveTab] = useState('开心');
  const [songs, setSongs] = useState([]);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  // 加载当前情绪库的歌曲
  const loadSongs = useCallback(async (emotion) => {
    try {
      const res = await axios.get(`${API_BASE}/api/music/random/${emotion}?limit=50`);
      setSongs(res.data.songs || []);
    } catch {
      setSongs([]);
    }
  }, []);

  useEffect(() => {
    loadSongs(activeTab);
  }, [activeTab, loadSongs]);

  // 搜索网易云
  const handleSearch = async () => {
    if (!searchKeyword.trim()) return;
    setIsSearching(true);
    try {
      const res = await axios.get(`${API_BASE}/api/music/netease-search`, {
        params: { keyword: searchKeyword, limit: 8 },
      });
      setSearchResults(res.data.songs || []);
    } catch {
      setSearchResults([]);
    }
    setIsSearching(false);
  };

  // 添加歌曲到当前情绪库
  const handleAddSong = async (song) => {
    try {
      await axios.post(`${API_BASE}/api/music/save`, {
        name: song.name,
        artist: song.artists || song.artist || '',
        image: song.image || '',
        emotion_tag: activeTab,
        external_url: String(song.id),
      });
      // 刷新列表
      loadSongs(activeTab);
    } catch {}
  };

  // 删除歌曲
  const handleDeleteSong = async (songId) => {
    try {
      await axios.delete(`${API_BASE}/api/music/songs/${songId}`);
      loadSongs(activeTab);
    } catch {}
  };

  return (
    <div className="bg-gray-900 rounded-xl overflow-hidden">
      <h3 className="text-sm font-bold text-gray-300 px-3 pt-3 pb-1">歌单管理</h3>

      {/* 情绪 Tab 横滑 */}
      <div className="flex overflow-x-auto gap-1 px-3 pb-2 scrollbar-none">
        {EMOTIONS.map(em => (
          <button
            key={em}
            onClick={() => setActiveTab(em)}
            className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              activeTab === em
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
            }`}
          >
            {em}
          </button>
        ))}
      </div>

      {/* 搜索栏 */}
      <div className="flex gap-1 px-3 pb-2">
        <input
          type="text"
          value={searchKeyword}
          onChange={e => setSearchKeyword(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSearch()}
          placeholder="搜索网易云歌曲..."
          className="flex-1 bg-gray-700 text-white text-xs rounded-lg px-2 py-1.5
            focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        <button
          onClick={handleSearch}
          disabled={isSearching}
          className="bg-blue-600 text-white text-xs px-3 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
        >
          搜
        </button>
      </div>

      {/* 搜索结果 */}
      {searchResults.length > 0 && (
        <div className="px-3 pb-2">
          <p className="text-xs text-gray-500 mb-1">搜索结果：</p>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {searchResults.map((s, i) => (
              <div key={i} className="flex items-center gap-2 bg-gray-800 rounded-lg px-2 py-1">
                <div className="min-w-0 flex-1">
                  <p className="text-white text-xs truncate">{s.name}</p>
                  <p className="text-gray-500 text-xs truncate">{s.artists || s.artist || ''}</p>
                </div>
                <button
                  onClick={() => handleAddSong(s)}
                  className="text-green-400 hover:text-green-300 text-lg cursor-pointer flex-shrink-0"
                  title={`添加到${activeTab}`}
                >
                  +
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 当前情绪库歌曲列表 */}
      <div className="px-3 pb-3 max-h-40 overflow-y-auto">
        {songs.length === 0 ? (
          <p className="text-xs text-gray-500 text-center py-2">
            {activeTab}歌单还是空的，搜索并添加歌曲吧～
          </p>
        ) : (
          <div className="space-y-1">
            {songs.map(song => (
              <div key={song.id} className="flex items-center gap-2 bg-gray-800 rounded-lg px-2 py-1">
                {song.image && (
                  <img
                    src={song.image}
                    alt=""
                    className="w-7 h-7 rounded object-cover flex-shrink-0"
                    onError={e => { e.target.style.display = 'none'; }}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-white text-xs truncate">{song.name}</p>
                  <p className="text-gray-500 text-xs truncate">{song.artist || ''}</p>
                </div>
                <button
                  onClick={() => handleDeleteSong(song.id)}
                  className="text-red-400 hover:text-red-300 text-sm cursor-pointer flex-shrink-0"
                  title="删除"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
