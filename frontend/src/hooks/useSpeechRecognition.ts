import { useCallback, useEffect, useRef, useState } from 'react';
import type { MicPermissionState } from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((ev: Event) => void) | null;
  onspeechstart: ((ev: Event) => void) | null;
  onend: ((ev: Event) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface UseSpeechRecognitionOptions {
  lang?: string;
  onInterim?: (transcript: string) => void;
  onFinal?: (transcript: string, sttStartMs: number, sttEndMs: number) => void;
  onError?: (errorCode: string) => void;
}

export function useSpeechRecognition(options: UseSpeechRecognitionOptions = {}) {
  const { lang = 'en-IN', onInterim, onFinal, onError } = options;

  const isSupported = Boolean(getSpeechRecognitionCtor());
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [permission, setPermission] = useState<MicPermissionState>(
    isSupported ? 'prompt' : 'unsupported',
  );
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const sttStartRef = useRef<number>(0);
  const lastFinalRef = useRef<{ text: string; time: number }>({ text: '', time: 0 });
  const mountedRef = useRef(true);

  const onInterimRef = useRef(onInterim);
  const onFinalRef = useRef(onFinal);
  const onErrorRef = useRef(onError);
  onInterimRef.current = onInterim;
  onFinalRef.current = onFinal;
  onErrorRef.current = onError;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mountedRef.current) {
      setIsListening(false);
      setInterimTranscript('');
    }
  }, []);

  const abort = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }
    if (mountedRef.current) {
      setIsListening(false);
      setInterimTranscript('');
    }
  }, []);

  const start = useCallback(async () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setPermission('unsupported');
      setError('Speech recognition is not supported in this browser.');
      return false;
    }

    setError(null);

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        if (mountedRef.current) setPermission('granted');
      } catch {
        if (mountedRef.current) {
          setPermission('denied');
          setError('Microphone permission denied. You can type your message below.');
        }
        onErrorRef.current?.('not-allowed');
        return false;
      }
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }

    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      sttStartRef.current = 0;
      if (mountedRef.current) {
        setIsListening(true);
        setInterimTranscript('');
      }
    };

    recognition.onspeechstart = () => {
      if (!sttStartRef.current) {
        sttStartRef.current = performance.now();
      }
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      let finalText = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalText += text;
        } else {
          interim += text;
        }
      }

      if (interim && mountedRef.current) {
        if (!sttStartRef.current) {
          sttStartRef.current = performance.now();
        }
        setInterimTranscript(interim.trim());
        onInterimRef.current?.(interim.trim());
      }

      const cleanedFinal = finalText.trim();
      if (cleanedFinal) {
        const now = performance.now();
        // Duplicate event prevention within 1200ms
        if (
          cleanedFinal === lastFinalRef.current.text &&
          now - lastFinalRef.current.time < 1200
        ) {
          return;
        }
        lastFinalRef.current = { text: cleanedFinal, time: now };
        if (mountedRef.current) {
          setInterimTranscript('');
        }
        onFinalRef.current?.(cleanedFinal, sttStartRef.current || now, now);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (!mountedRef.current) return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setPermission('denied');
        setError('Microphone access was blocked.');
      } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
        setError(`Speech recognition error: ${event.error}`);
      }
      setIsListening(false);
      onErrorRef.current?.(event.error);
    };

    recognition.onend = () => {
      if (mountedRef.current) {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      return true;
    } catch {
      if (mountedRef.current) {
        setIsListening(false);
        setError('Could not start speech recognition.');
      }
      return false;
    }
  }, [lang]);

  return {
    isSupported,
    isListening,
    interimTranscript,
    permission,
    error,
    start,
    stop,
    abort,
  };
}
