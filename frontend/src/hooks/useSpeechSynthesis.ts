import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseSpeechSynthesisOptions {
  rate?: number;
  pitch?: number;
}

export function useSpeechSynthesis(options: UseSpeechSynthesisOptions = {}) {
  const { rate = 1.0, pitch = 1.0 } = options;
  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const mountedRef = useRef(true);

  const pickEnglishVoice = useCallback((available: SpeechSynthesisVoice[]) => {
    if (!available.length) return null;
    return (
      available.find((v) => v.lang === 'en-IN') ??
      available.find((v) => v.lang.startsWith('en-GB')) ??
      available.find((v) => v.lang.startsWith('en-US')) ??
      available.find((v) => v.lang.startsWith('en')) ??
      available[0]
    );
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (!isSupported) return;

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (mountedRef.current && list.length > 0) {
        setVoices(list);
        setSelectedVoice((prev) => prev ?? pickEnglishVoice(list));
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      mountedRef.current = false;
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis.cancel();
    };
  }, [isSupported, pickEnglishVoice]);

  const cancel = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    if (mountedRef.current) setIsSpeaking(false);
  }, [isSupported]);

  const pause = useCallback(() => {
    if (isSupported) window.speechSynthesis.pause();
  }, [isSupported]);

  const resume = useCallback(() => {
    if (isSupported) window.speechSynthesis.resume();
  }, [isSupported]);

  const speak = useCallback(
    (
      text: string,
      callbacks?: {
        onStart?: (timestampMs: number) => void;
        onEnd?: () => void;
        onError?: (err: string) => void;
      },
    ) => {
      if (!isSupported) {
        callbacks?.onEnd?.();
        return;
      }

      // Clear any queued speech before speaking
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      if (selectedVoice) utterance.voice = selectedVoice;
      utterance.lang = selectedVoice?.lang ?? 'en-IN';
      utterance.rate = rate;
      utterance.pitch = pitch;

      utterance.onstart = () => {
        if (mountedRef.current) setIsSpeaking(true);
        callbacks?.onStart?.(performance.now());
      };

      utterance.onend = () => {
        if (mountedRef.current) setIsSpeaking(false);
        callbacks?.onEnd?.();
      };

      utterance.onerror = (ev) => {
        if (mountedRef.current) setIsSpeaking(false);
        if (ev.error !== 'interrupted' && ev.error !== 'canceled') {
          callbacks?.onError?.(ev.error);
        }
      };

      window.speechSynthesis.speak(utterance);
    },
    [isSupported, pitch, rate, selectedVoice],
  );

  return {
    isSupported,
    voices,
    selectedVoice,
    setSelectedVoice,
    isSpeaking,
    speak,
    pause,
    resume,
    cancel,
  };
}
