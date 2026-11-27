import React from 'react';
import type { GameMode } from '../engine/types';
import { UknowLogo } from './UknowLogo';

interface CornerWatermarkProps {
  mode?: GameMode;
  showCredit?: boolean;
}

export const CornerWatermark: React.FC<CornerWatermarkProps> = ({
  mode = 'zero-mercy',
  showCredit = true,
}) => {
  return (
    <div className="pointer-events-none select-none fixed top-2 left-2.5 z-30 flex flex-col items-start">
      <UknowLogo mode={mode} size="corner" className="opacity-90" />
      {showCredit && (
        <p className="mt-0.5 text-[8px] leading-none tracking-tight font-medium text-white/50">
          made by adarsha_124
        </p>
      )}
    </div>
  );
};
