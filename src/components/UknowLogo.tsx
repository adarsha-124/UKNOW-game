import React from 'react';
import type { GameMode } from '../engine/types';

export interface UknowLogoProps {
  mode?: GameMode;
  size?: 'corner' | 'sm' | 'hero';
  className?: string;
}

const SIZE_CLASS: Record<NonNullable<UknowLogoProps['size']>, string> = {
  corner: 'w-[70px] sm:w-[86px]',
  sm: 'w-[114px] sm:w-[138px]',
  hero: 'w-[175px] sm:w-[225px]',
};

/**
 * Displays the transparent PNG emblem for UKNOW modes.
 */
export const UknowLogo: React.FC<UknowLogoProps> = ({
  mode = 'zero-mercy',
  size = 'hero',
  className = '',
}) => {
  const src =
    mode === 'two-side'
      ? '/logos/uknow-two-side.png'
      : mode === 'zero-mercy-expansion'
        ? '/logos/uknow-zero-mercy-expansion.png'
        : '/logos/uknow-zero-mercy.png';
  const alt =
    mode === 'two-side'
      ? 'UKNOW: Two Side'
      : mode === 'zero-mercy-expansion'
        ? 'UKNOW: Zero Mercy Expansion'
        : 'UKNOW: Zero Mercy';

  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={`h-auto block select-none object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)] ${SIZE_CLASS[size]} ${className}`}
    />
  );
};
