import { useState, useCallback, useRef } from 'react';

export default function useSpeechSynthesis() {
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const speakingRef = useRef(false);

  const speak = useCallback((text) => {
    if (!ttsEnabled || !text) return;
    if (!window.speechSynthesis) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = 1.1;
    utterance.pitch = 1.0;
    utterance.volume = 0.8;

    utterance.onstart = () => { speakingRef.current = true; };
    utterance.onend = () => { speakingRef.current = false; };

    window.speechSynthesis.speak(utterance);
  }, [ttsEnabled]);

  const toggleTts = useCallback(() => {
    setTtsEnabled(prev => {
      if (prev) window.speechSynthesis?.cancel();
      return !prev;
    });
  }, []);

  return { ttsEnabled, toggleTts, speak };
}
