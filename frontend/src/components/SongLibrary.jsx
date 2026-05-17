import { useState } from 'react';
import axios from 'axios';

const API = '';

export default function SongLibrary({ songs, onRefresh }) {
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('name', file.name.replace(/\.[^.]+$/, ''));
    formData.append('emotion_tag', '平静');

    setUploading(true);
    try {
      await axios.post(`${API}/api/music/upload`, formData);
      onRefresh();
      setShowUpload(false);
    } catch (err) {
      alert('上传失败：' + err.message);
    }
    setUploading(false);
  };

  const handleDelete = async (id) => {
    if (!confirm('确定删除这首歌曲？')) return;
    await axios.delete(`${API}/api/music/${id}`);
    onRefresh();
  };

  return (
    <div className="bg-gray-800 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-white font-bold">歌曲库</h3>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="bg-green-600 text-white text-sm px-3 py-1 rounded-lg hover:bg-green-700 cursor-pointer"
        >
          上传
        </button>
      </div>

      {showUpload && (
        <div className="mb-3 p-3 bg-gray-700 rounded-lg">
          <input
            type="file"
            accept=".mp3,.wav,.flac,.m4a,.ogg"
            onChange={handleUpload}
            disabled={uploading}
            className="text-gray-300 text-sm"
          />
          {uploading && <p className="text-blue-400 text-xs mt-1">上传中...</p>}
        </div>
      )}

      <div className="max-h-48 overflow-y-auto space-y-1">
        {songs.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-4">暂无歌曲</p>
        ) : (
          songs.map((song) => (
            <div key={song.id} className="flex items-center justify-between py-1 px-2 rounded hover:bg-gray-700">
              <div>
                <p className="text-gray-200 text-sm truncate">{song.name}</p>
                <span className="text-xs text-gray-400">{song.emotion_tag}</span>
              </div>
              <button onClick={() => handleDelete(song.id)} className="text-red-400 hover:text-red-300 cursor-pointer">
                删除
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
