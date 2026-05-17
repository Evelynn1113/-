const EMOTIONS = [
  { key: '开心', icon: '😊', color: 'bg-yellow-500 hover:bg-yellow-600' },
  { key: '悲伤', icon: '😢', color: 'bg-blue-500 hover:bg-blue-600' },
  { key: '兴奋', icon: '🔥', color: 'bg-red-500 hover:bg-red-600' },
  { key: '平静', icon: '😌', color: 'bg-green-500 hover:bg-green-600' },
  { key: '浪漫', icon: '💕', color: 'bg-pink-500 hover:bg-pink-600' },
  { key: '愤怒', icon: '😡', color: 'bg-orange-500 hover:bg-orange-600' },
  { key: '治愈', icon: '🌟', color: 'bg-purple-500 hover:bg-purple-600' },
  { key: '紧张', icon: '😰', color: 'bg-gray-500 hover:bg-gray-600' },
];

export default function EmotionPanel({ onEmotionSelect, currentEmotion }) {
  return (
    <div className="grid grid-cols-4 gap-2 p-4">
      {EMOTIONS.map((em) => (
        <button
          key={em.key}
          onClick={() => onEmotionSelect(em.key)}
          className={`${em.color} text-white rounded-xl px-3 py-4 text-center
            transition-all duration-200 transform hover:scale-105 cursor-pointer
            ${currentEmotion === em.key
              ? 'ring-4 ring-white shadow-lg scale-105'
              : 'shadow-md opacity-80 hover:opacity-100'
            }`}
        >
          <div className="text-2xl mb-1">{em.icon}</div>
          <div className="text-sm font-bold">{em.key}</div>
        </button>
      ))}
    </div>
  );
}
