import type { ReactNode } from 'react';

interface StorySlideProps {
  children: ReactNode;
  zIndex: number;
  className?: string;
}

/**
 * Sticky stacked-curtain slide so each section glides smoothly over the
 * previous section while scrolling up and down.
 */
export function StorySlide({ children, zIndex, className = '' }: StorySlideProps) {
  return (
    <div
      style={{ zIndex }}
      className={`relative rounded-t-[2rem] shadow-[0_-20px_50px_rgba(0,0,0,0.08)] sm:rounded-t-[2.75rem] lg:sticky lg:top-16 ${className}`}
    >
      {children}
    </div>
  );
}
