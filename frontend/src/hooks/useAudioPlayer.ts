import { useCallback, useEffect, useRef, useState } from 'react';

export type AudioPlayerStatus = 'idle' | 'loading' | 'playing' | 'error';

export interface PlayAudioCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

/**
 * Isolated Web Audio API player for deterministic, immediate TTS cancellation.
 * Uses a monotonic playback token so interrupted/stale audio can never resume.
 */
export function useAudioPlayer() {
  const [status, setStatus] = useState<AudioPlayerStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playbackIdRef = useRef(0);
  const mountedRef = useRef(true);

  const getOrCreateContext = useCallback((): AudioContext => {
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      return audioCtxRef.current;
    }
    const win = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctor = win.AudioContext ?? win.webkitAudioContext;
    if (!Ctor) {
      throw new Error('Web Audio API (AudioContext) is not supported in this browser.');
    }
    const ctx = new Ctor();
    audioCtxRef.current = ctx;
    return ctx;
  }, []);

  const stopActiveSource = useCallback(() => {
    const source = sourceRef.current;
    sourceRef.current = null;
    if (source) {
      source.onended = null;
      try {
        source.stop(0);
      } catch {
        // ignore if source has already stopped
      }
      try {
        source.disconnect();
      } catch {
        // ignore disconnect errors
      }
    }
  }, []);

  const stopAllTts = useCallback(() => {
    playbackIdRef.current += 1;
    stopActiveSource();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (mountedRef.current) {
      setStatus('idle');
    }
  }, [stopActiveSource]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      playbackIdRef.current += 1;
      stopActiveSource();
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx && ctx.state !== 'closed') {
        void ctx.close().catch(() => {});
      }
    };
  }, [stopActiveSource]);

  const play = useCallback(
    async (audioData: ArrayBuffer, callbacks?: PlayAudioCallbacks): Promise<boolean> => {
      const currentId = ++playbackIdRef.current;
      stopActiveSource();

      if (mountedRef.current) {
        setError(null);
        setStatus('loading');
      }

      try {
        const ctx = getOrCreateContext();
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        if (playbackIdRef.current !== currentId || !mountedRef.current) {
          return false;
        }

        const buffer = await ctx.decodeAudioData(audioData.slice(0));
        if (playbackIdRef.current !== currentId || !mountedRef.current) {
          return false;
        }

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        sourceRef.current = source;

        source.onended = () => {
          if (sourceRef.current === source) {
            sourceRef.current = null;
          }
          if (playbackIdRef.current === currentId && mountedRef.current) {
            setStatus('idle');
            callbacks?.onEnd?.();
          }
        };

        if (mountedRef.current) {
          setStatus('playing');
        }
        source.start(0);
        callbacks?.onStart?.();
        return true;
      } catch (err) {
        if (playbackIdRef.current !== currentId) {
          return false;
        }
        const msg = err instanceof Error ? err.message : 'Failed to play audio buffer.';
        if (mountedRef.current) {
          setError(msg);
          setStatus('error');
        }
        callbacks?.onError?.(msg);
        return false;
      }
    },
    [getOrCreateContext, stopActiveSource],
  );

  return {
    status,
    isPlaying: status === 'playing',
    error,
    play,
    stopAllTts,
  };
}
