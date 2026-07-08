import { useState, useEffect, useCallback, useRef } from 'react';

export const useSpeechSynthesis = () => {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string | null>(null);
  const [volume, setVolume] = useState(1); // 0 to 1
  const [rate, setRate] = useState(1);     // 0.1 to 10
  const [pitch, setPitch] = useState(1);   // 0 to 2
  const [isMuted, setIsMuted] = useState(false);

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Load voices helper
  const loadVoices = useCallback(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      const availableVoices = window.speechSynthesis.getVoices();
      setVoices(availableVoices);
      
      // Select a default English voice if available, otherwise first voice
      if (availableVoices.length > 0) {
        const defaultVoice = 
          availableVoices.find(v => v.name.includes('Google US English') || v.name.includes('Samantha') || v.lang === 'en-US') || 
          availableVoices.find(v => v.lang.startsWith('en')) || 
          availableVoices[0];
        
        setSelectedVoice(prev => prev || defaultVoice.name);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      setIsSupported(true);
      loadVoices();
      
      // Chrome loads voices asynchronously
      if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = loadVoices;
      }
    }
  }, [loadVoices]);

  const cancel = useCallback(() => {
    if (isSupported) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, [isSupported]);

  const speak = useCallback((text: string) => {
    if (!isSupported) return;

    // Stop any current voice playback
    cancel();

    if (isMuted || !text.trim()) return;

    const utterance = new SpeechSynthesisUtterance(text);
    utteranceRef.current = utterance;

    // Apply voice settings
    utterance.volume = volume;
    utterance.rate = rate;
    utterance.pitch = pitch;

    if (selectedVoice) {
      const voiceObj = voices.find(v => v.name === selectedVoice);
      if (voiceObj) {
        utterance.voice = voiceObj;
      }
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = (e) => {
      // In some browsers, cancelling generates an error event; ignore that
      if (e.error !== 'interrupted') {
        console.error('Speech Synthesis Error:', e);
      }
      setIsSpeaking(false);
    };

    window.speechSynthesis.speak(utterance);
  }, [isSupported, isMuted, voices, selectedVoice, volume, rate, pitch, cancel]);

  const toggleMute = useCallback(() => {
    setIsMuted(prev => {
      const nextMute = !prev;
      if (nextMute) {
        cancel();
      }
      return nextMute;
    });
  }, [cancel]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return {
    isSpeaking,
    isSupported,
    voices,
    selectedVoice,
    setSelectedVoice,
    volume,
    setVolume,
    rate,
    setRate,
    pitch,
    setPitch,
    isMuted,
    toggleMute,
    speak,
    cancel
  };
};
