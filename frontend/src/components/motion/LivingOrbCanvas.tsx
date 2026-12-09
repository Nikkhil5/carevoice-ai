import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { ConversationState } from '../../types';

interface LivingOrbCanvasProps {
  state: ConversationState;
}

/**
 * Three-layer organic morphing Canvas orb inspired by the user's Luna concept.
 * Reacts smoothly to IDLE, LISTENING, PROCESSING, and SPEAKING states.
 */
export function LivingOrbCanvas({ state }: LivingOrbCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<ConversationState>(state);
  const prefersReduced = useReducedMotion();

  stateRef.current = state;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 520;
    let t = 0;
    let lvl = 0;
    let rafId = 0;

    const layers: [string, number, number, number][] = [
      ['#0f766e', 1, 0, 0.9],
      ['#f0b43c', 0.78, 2.1, 0.78],
      ['#111315', 0.5, 4.2, 0.9],
    ];

    const draw = () => {
      const current = stateRef.current;
      t += prefersReduced ? 0 : 0.016;
      const target =
        current === 'SPEAKING'
          ? 0.55 + 0.25 * Math.sin(t * 9)
          : current === 'LISTENING'
            ? 0.35 + 0.3 * Math.abs(Math.sin(t * 5) * Math.sin(t * 2.3))
            : current === 'PROCESSING'
              ? 0.24 + 0.1 * Math.sin(t * 4)
              : 0.08;

      lvl += (target - lvl) * 0.08;
      ctx.clearRect(0, 0, W, W);

      layers.forEach(([color, scale, phase, alpha], j) => {
        ctx.beginPath();
        const base = 150 * scale;
        for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.05) {
          const r =
            base +
            (12 + lvl * 36) * Math.sin(a * 3 + t * (1.2 + j * 0.5) + phase) +
            (7 + lvl * 22) * Math.sin(a * 5 - t * 1.7 + j);
          const x = W / 2 + Math.cos(a) * r;
          const y = W / 2 + Math.sin(a) * r;
          if (a === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.fill();
      });

      ctx.globalAlpha = 1;
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [prefersReduced]);

  return (
    <canvas
      ref={canvasRef}
      width={520}
      height={520}
      aria-hidden="true"
      className="h-56 w-56 sm:h-64 sm:w-64"
    />
  );
}
