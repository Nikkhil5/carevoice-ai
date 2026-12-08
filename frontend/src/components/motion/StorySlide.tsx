import type { ReactNode } from 'react';

interface StorySlideProps {
  children: ReactNode;
  zIndex: number;
  className?: string;
  /** Pin slide as a full-height curtain sheet on scroll. */
  pin?: boolean;
}

/**
 * Stacked-curtain slide so each section glides smoothly over the
 * previous section while scrolling up and down.
 */
export function StorySlide({
  children,
  zIndex,
  className = '',
  pin = true,
}: StorySlideProps) {
  return (
    <div
      style={{ zIndex }}
      className={`relative rounded-t-[2rem] shadow-[0_-20px_50px_rgba(0,0,0,0.12)] sm:rounded-t-[2.75rem] ${
        pin ? 'md:sticky md:top-16 md:min-h-[calc(100vh-4rem)] md:flex md:flex-col md:justify-center' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}
