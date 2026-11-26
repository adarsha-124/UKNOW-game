import React from 'react';
import { UknowLogo } from './UknowLogo';

interface CornerWatermarkProps {
  showCredit?: boolean;
}

export const CornerWatermark: React.FC<CornerWatermarkProps> = ({ showCredit = true }) => {
  return (
    <div className="pointer-events-none select-none fixed top-2 left-2.5 z-30 flex flex-col items-start">
      <UknowLogo size="corner" className="opacity-85" />
      {showCredit && (
        <p className="mt-0.5 text-[8px] leading-none tracking-tight font-medium text-white/45">
          made by adarsh_124
        </p>
      )}
    </div>
  );
};
