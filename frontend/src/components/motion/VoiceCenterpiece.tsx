import { motion, useReducedMotion } from 'framer-motion';
import type { ConversationState } from '../../types';

interface VoiceCenterpieceProps {
  state?: ConversationState;
  size?: 'hero' | 'compact';
}

export function VoiceCenterpiece({
  state = 'IDLE',
  size = 'hero',
}: VoiceCenterpieceProps) {
  const prefersReduced = useReducedMotion();
  const dim = size === 'hero' ? 'h-72 w-72 sm:h-96 sm:w-96' : 'h-48 w-48';

  const isListening = state === 'LISTENING';
  const isSpeaking = state === 'SPEAKING';
  const isProcessing = state === 'PROCESSING';

  const zoomScale = isSpeaking
    ? [1, 0.88, 1]
    : isListening
      ? [1, 0.91, 1]
      : [1, 0.93, 1];
  const zoomDuration = isSpeaking ? 1.4 : isListening ? 2.0 : 3.2;

  const ringColor = isSpeaking
    ? '#10b981'
    : isListening
      ? '#0f766e'
      : isProcessing
        ? '#d97706'
        : '#dc2626';

  return (
    <div
      className={`relative flex items-center justify-center select-none ${dim}`}
      aria-hidden="true"
    >
      {/* Subtle crimson depth glow */}
      <div
        className="absolute inset-10 rounded-full opacity-20 blur-3xl transition-colors duration-700"
        style={{
          background: `radial-gradient(circle, ${ringColor} 0%, transparent 72%)`,
        }}
      />

      {/* Outer concentric pulse ring */}
      <motion.svg
        viewBox="0 0 360 360"
        className="absolute inset-0 h-full w-full"
        animate={
          prefersReduced
            ? undefined
            : {
                scale: [1, 1.07, 1],
                opacity: [0.22, 0.45, 0.22],
              }
        }
        transition={{ duration: zoomDuration, repeat: Infinity, ease: 'easeInOut' }}
      >
        <circle
          cx="180"
          cy="180"
          r="152"
          fill="none"
          stroke={ringColor}
          strokeOpacity="0.26"
          strokeWidth="1.25"
          strokeDasharray="6 10"
        />
      </motion.svg>

      {/* Mid concentric pulse ring */}
      <motion.svg
        viewBox="0 0 360 360"
        className="absolute inset-0 h-full w-full"
        animate={
          prefersReduced
            ? undefined
            : {
                scale: [1, 1.05, 1],
                opacity: [0.28, 0.55, 0.28],
              }
        }
        transition={{ duration: zoomDuration * 0.9, repeat: Infinity, ease: 'easeInOut' }}
      >
        <circle
          cx="180"
          cy="180"
          r="122"
          fill="none"
          stroke={ringColor}
          strokeOpacity="0.34"
          strokeWidth="1.5"
        />
      </motion.svg>

      {/* Center Red Medical Cross — strictly upright, pure centered zoom-out/zoom-in */}
      <motion.svg
        viewBox="0 0 360 360"
        className="relative h-full w-full"
        animate={prefersReduced ? undefined : { scale: zoomScale, rotate: 0 }}
        transition={{ duration: zoomDuration, repeat: Infinity, ease: 'easeInOut' }}
      >
        <defs>
          <linearGradient id="cv-red-cross" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
        </defs>

        <rect
          x="152"
          y="104"
          width="56"
          height="152"
          rx="4"
          fill="url(#cv-red-cross)"
        />
        <rect
          x="104"
          y="152"
          width="152"
          height="56"
          rx="4"
          fill="url(#cv-red-cross)"
        />
      </motion.svg>
    </div>
  );
}
