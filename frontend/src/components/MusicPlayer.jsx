import { useState, useRef, useEffect, useCallback } from 'react';
import { API_BASE } from '../config';

export default function MusicPlayer({ playlist, currentIndex, onSongChange }) {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [progress, setProgress] = useState(0);
  const progressBarRef = useRef(null);
  const urlCache = useRef({});
  const prefetched = useRef(new Set());

  const currentSong = playlist && playlist[currentIndex];
  const songId = currentSong ? (currentSong.external_url || currentSong.id) : null;

  // 加载并播放当前歌曲（优先用缓存）
  useEffect(() => {
    if (!songId) return;

    const audio = audioRef.current;
    if (!audio) return;

    let cancelled = false;
    audio.pause();
    setIsPlaying(false);

    const playUrl = (url) => {
      if (cancelled) return;
      audio.src = url;
      audio.load();
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    };

    if (urlCache.current[songId]) {
      playUrl(urlCache.current[songId]);
      return () => { cancelled = true; };
    }

    fetch(`${API_BASE}/api/music/netease-url?song_id=${songId}`)
      .then(r => r.json())
      .then(data => {
        if (cancelled || !data.url) return;
        urlCache.current[songId] = data.url;
        prefetched.current.add(String(songId));
        playUrl(data.url);
      })
      .catch(() => {});

    return () => { cancelled = true; };
  }, [songId]);

  // 预取接下来 2 首的播放链接
  useEffect(() => {
    if (!playlist || playlist.length <= 1) return;
    const toFetch = [];
    for (let i = 1; i <= 2; i++) {
      const idx = (currentIndex + i) % playlist.length;
      const song = playlist[idx];
      const id = song.external_url || song.id;
      if (id && !prefetched.current.has(String(id))) {
        toFetch.push(id);
        prefetched.current.add(String(id));
      }
    }
    toFetch.forEach(id => {
      fetch(`${API_BASE}/api/music/netease-url?song_id=${id}`)
        .then(r => r.json())
        .then(data => {
          if (data.url) urlCache.current[id] = data.url;
        })
        .catch(() => {});
    });
  }, [playlist, currentIndex]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  }, [isPlaying]);

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (audio && audio.duration) {
      setProgress((audio.currentTime / audio.duration) * 100);
    }
  };

  const handleProgressClick = (e) => {
    const audio = audioRef.current;
    const bar = progressBarRef.current;
    if (!audio || !bar || !audio.duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
    setProgress(ratio * 100);
  };

  const handlePrev = () => {
    const newIndex = currentIndex <= 0 ? playlist.length - 1 : currentIndex - 1;
    onSongChange(newIndex);
  };

  const handleNext = () => {
    const newIndex = currentIndex >= playlist.length - 1 ? 0 : currentIndex + 1;
    onSongChange(newIndex);
  };

  if (!currentSong) {
    return (
      <div className="bg-gray-800 rounded-xl p-4 text-center text-gray-400 text-sm">
        点击情绪按钮，AI 从网易云为你找歌
      </div>
    );
  }

  return (
    <div className="bg-gray-800 rounded-xl p-4">
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleNext}
        preload="auto"
      />

      {/* 封面 + 信息 */}
      <div className="flex items-center gap-3 mb-3">
        {currentSong.image && (
          <img
            src={currentSong.image}
            alt=""
            className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
            onError={(e) => { e.target.style.display = 'none'; }}
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-white font-bold text-sm truncate">{currentSong.name}</p>
          <p className="text-gray-400 text-xs truncate">
            {currentSong.artist || currentSong.artists || ''}
          </p>
        </div>
      </div>

      {/* 进度条 */}
      <div
        ref={progressBarRef}
        className="w-full bg-gray-600 rounded-full h-1.5 mb-3 cursor-pointer group"
        onClick={handleProgressClick}
      >
        <div
          className="bg-blue-500 h-1.5 rounded-full transition-all duration-100 group-hover:bg-blue-400"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* 控制按钮 */}
      <div className="flex items-center justify-center gap-4">
        <button onClick={handlePrev} className="text-gray-300 hover:text-white cursor-pointer">
          ⏮
        </button>
        <button
          onClick={togglePlay}
          className="bg-blue-600 text-white rounded-full p-3 hover:bg-blue-700 cursor-pointer"
        >
          {isPlaying ? '⏸' : '▶'}
        </button>
        <button onClick={handleNext} className="text-gray-300 hover:text-white cursor-pointer">
          ⏭
        </button>
        <div className="flex items-center gap-1 ml-2">
          <span className="text-gray-400 text-xs">🔊</span>
          <input
            type="range"
            min="0" max="1" step="0.05"
            value={volume}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              setVolume(v);
              if (audioRef.current) audioRef.current.volume = v;
            }}
            className="w-16 h-1 accent-blue-500"
          />
        </div>
      </div>
    </div>
  );
}
