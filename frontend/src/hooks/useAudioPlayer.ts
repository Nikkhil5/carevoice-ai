import { useCallback, useEffect, useRef, useState } from 'react';

export type AudioPlayerStatus = 'idle' | 'loading' | 'playing' | 'error';

export interface PlayAudioCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export interface EnqueueAudioOptions extends PlayAudioCallbacks {
  isFirst?: boolean;
  isLast?: boolean;
}

/**
 * Web Audio API player supporting both single-buffer `play()` and gapless
 * scheduled `enqueue()` for sentence-pipelined TTS, with deterministic
 * `stopAllTts()` cancellation.
 */
export function useAudioPlayer() {
  const [status, setStatus] = useState<AudioPlayerStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef(0);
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

  const stopActiveSources = useCallback(() => {
    nextStartTimeRef.current = 0;
    for (const source of activeSourcesRef.current) {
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
    activeSourcesRef.current.clear();
  }, []);

  const stopAllTts = useCallback(() => {
    playbackIdRef.current += 1;
    stopActiveSources();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (mountedRef.current) {
      setStatus('idle');
    }
  }, [stopActiveSources]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      playbackIdRef.current += 1;
      stopActiveSources();
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx && ctx.state !== 'closed') {
        void ctx.close().catch(() => {});
      }
    };
  }, [stopActiveSources]);

  const scheduleBuffer = useCallback(
    async (
      audioData: ArrayBuffer,
      currentId: number,
      opts?: EnqueueAudioOptions,
    ): Promise<boolean> => {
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
        activeSourcesRef.current.add(source);

        const startAt = Math.max(ctx.currentTime ?? 0, nextStartTimeRef.current);
        nextStartTimeRef.current = startAt + (buffer.duration || 0);

        source.onended = () => {
          activeSourcesRef.current.delete(source);
          if (
            playbackIdRef.current === currentId &&
            mountedRef.current &&
            (opts?.isLast ?? true) &&
            activeSourcesRef.current.size === 0
          ) {
            nextStartTimeRef.current = 0;
            setStatus('idle');
            opts?.onEnd?.();
          }
        };

        if (mountedRef.current) {
          setStatus('playing');
        }
        source.start(startAt);
        if (opts?.isFirst ?? true) {
          opts?.onStart?.();
        }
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
        opts?.onError?.(msg);
        return false;
      }
    },
    [getOrCreateContext],
  );

  const play = useCallback(
    async (audioData: ArrayBuffer, callbacks?: PlayAudioCallbacks): Promise<boolean> => {
      const currentId = ++playbackIdRef.current;
      stopActiveSources();

      if (mountedRef.current) {
        setError(null);
        setStatus('loading');
      }
      return scheduleBuffer(audioData, currentId, { ...callbacks, isFirst: true, isLast: true });
    },
    [scheduleBuffer, stopActiveSources],
  );

  const beginSequence = useCallback((): number => {
    const currentId = ++playbackIdRef.current;
    stopActiveSources();
    if (mountedRef.current) {
      setError(null);
      setStatus('loading');
    }
    return currentId;
  }, [stopActiveSources]);

  const enqueue = useCallback(
    async (
      sequenceId: number,
      audioData: ArrayBuffer,
      opts?: EnqueueAudioOptions,
    ): Promise<boolean> => {
      if (playbackIdRef.current !== sequenceId || !mountedRef.current) {
        return false;
      }
      return scheduleBuffer(audioData, sequenceId, opts);
    },
    [scheduleBuffer],
  );

  return {
    status,
    isPlaying: status === 'playing',
    error,
    play,
    beginSequence,
    enqueue,
    stopAllTts,
  };
}
