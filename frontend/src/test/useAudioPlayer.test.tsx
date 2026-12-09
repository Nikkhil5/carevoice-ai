import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAudioPlayer } from '../hooks/useAudioPlayer';

describe('Phase B — useAudioPlayer (Web Audio API Cancellation)', () => {
  const mockSourceStart = vi.fn();
  const mockSourceStop = vi.fn();
  const mockSourceConnect = vi.fn();
  const mockSourceDisconnect = vi.fn();
  const mockResume = vi.fn(async () => {});
  const mockClose = vi.fn(async () => {});
  const mockDecodeAudioData = vi.fn();

  let latestSource: {
    buffer: AudioBuffer | null;
    connect: typeof mockSourceConnect;
    disconnect: typeof mockSourceDisconnect;
    start: typeof mockSourceStart;
    stop: typeof mockSourceStop;
    onended: (() => void) | null;
  } | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    latestSource = null;

    mockDecodeAudioData.mockResolvedValue({ duration: 1.5 } as AudioBuffer);

    class MockAudioContext {
      state: AudioContextState = 'running';
      destination = {} as AudioDestinationNode;
      resume = mockResume;
      close = mockClose;
      decodeAudioData = mockDecodeAudioData;
      createBufferSource = vi.fn(() => {
        latestSource = {
          buffer: null,
          connect: mockSourceConnect,
          disconnect: mockSourceDisconnect,
          start: mockSourceStart,
          stop: mockSourceStop,
          onended: null,
        };
        return latestSource as unknown as AudioBufferSourceNode;
      });
    }

    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: MockAudioContext,
    });

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: { cancel: vi.fn() },
    });
  });

  it('plays an ArrayBuffer and transitions from playing to idle on end', async () => {
    const onStart = vi.fn();
    const onEnd = vi.fn();
    const { result } = renderHook(() => useAudioPlayer());

    await act(async () => {
      const ok = await result.current.play(new ArrayBuffer(16), { onStart, onEnd });
      expect(ok).toBe(true);
    });

    expect(result.current.status).toBe('playing');
    expect(result.current.isPlaying).toBe(true);
    expect(mockSourceStart).toHaveBeenCalledWith(0);
    expect(onStart).toHaveBeenCalledTimes(1);

    act(() => {
      latestSource?.onended?.();
    });

    expect(result.current.status).toBe('idle');
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('immediately stops active audio on stopAllTts and prevents old audio from resuming', async () => {
    const onEnd = vi.fn();
    const { result } = renderHook(() => useAudioPlayer());

    await act(async () => {
      await result.current.play(new ArrayBuffer(16), { onEnd });
    });

    const sourceBeforeStop = latestSource;

    act(() => {
      result.current.stopAllTts();
    });

    expect(mockSourceStop).toHaveBeenCalledWith(0);
    expect(mockSourceDisconnect).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('idle');
    expect(sourceBeforeStop?.onended).toBeNull();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('handles repeated stopAllTts calls safely without throwing', async () => {
    const { result } = renderHook(() => useAudioPlayer());

    await act(async () => {
      await result.current.play(new ArrayBuffer(16));
    });

    act(() => {
      result.current.stopAllTts();
      result.current.stopAllTts();
      result.current.stopAllTts();
    });

    expect(result.current.status).toBe('idle');
    expect(mockSourceStop).toHaveBeenCalledTimes(1);
  });

  it('cancels stale decodeAudioData if stopAllTts is called mid-decode', async () => {
    let resolveDecode!: (buf: AudioBuffer) => void;
    mockDecodeAudioData.mockImplementation(
      () =>
        new Promise((res) => {
          resolveDecode = res;
        }),
    );

    const { result } = renderHook(() => useAudioPlayer());

    let playPromise!: Promise<boolean>;
    act(() => {
      playPromise = result.current.play(new ArrayBuffer(16));
    });

    act(() => {
      result.current.stopAllTts();
    });

    await act(async () => {
      resolveDecode({ duration: 1.0 } as AudioBuffer);
      const started = await playPromise;
      expect(started).toBe(false);
    });

    expect(mockSourceStart).not.toHaveBeenCalled();
    expect(result.current.status).toBe('idle');
  });

  it('closes AudioContext and stops active source on unmount', async () => {
    const { result, unmount } = renderHook(() => useAudioPlayer());

    await act(async () => {
      await result.current.play(new ArrayBuffer(16));
    });

    unmount();

    expect(mockSourceStop).toHaveBeenCalled();
    expect(mockClose).toHaveBeenCalledTimes(1);
  });

  it('schedules sequential chunks gaplessly via beginSequence and enqueue', async () => {
    const onStart = vi.fn();
    const onEnd = vi.fn();
    const { result } = renderHook(() => useAudioPlayer());

    let seqId = 0;
    await act(async () => {
      seqId = result.current.beginSequence();
      await result.current.enqueue(seqId, new ArrayBuffer(8), {
        isFirst: true,
        isLast: false,
        onStart,
        onEnd,
      });
      await result.current.enqueue(seqId, new ArrayBuffer(8), {
        isFirst: false,
        isLast: true,
        onStart,
        onEnd,
      });
    });

    expect(mockSourceStart).toHaveBeenNthCalledWith(1, 0);
    expect(mockSourceStart).toHaveBeenNthCalledWith(2, 1.5);
    expect(onStart).toHaveBeenCalledTimes(1);
  });
});
