import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Shield } from 'lucide-react';
import { LIGHT_COLORS } from '../engine/deck';
import type { CardColor } from '../engine/types';

interface ShieldReactModalProps {
  attackerName: string;
  trigger: 'zero_pass' | 'seven_swap' | 'swap_draw4' | 'skip_everyone';
  secondsLeft: number;
  onBlock: (color: CardColor) => void;
  onDecline: () => void;
}

const TRIGGER_LABELS: Record<ShieldReactModalProps['trigger'], string> = {
  zero_pass: '0 — All Hands Pass',
  seven_swap: '7 — Hand Swap Target',
  swap_draw4: 'Wild Swap & Draw +4',
  skip_everyone: 'Skip Everyone Extra Turn',
};

const COLOR_STYLES: Record<CardColor, { bg: string; label: string }> = {
  red: { bg: '#C81D11', label: 'Red' },
  blue: { bg: '#16498C', label: 'Blue' },
  green: { bg: '#1E6B2B', label: 'Green' },
  yellow: { bg: '#E5A913', label: 'Yellow' },
  pink: { bg: '#C2185B', label: 'Pink' },
  teal: { bg: '#0F766E', label: 'Teal' },
  orange: { bg: '#D95B0B', label: 'Orange' },
  purple: { bg: '#6D28D9', label: 'Purple' },
};

export const ShieldReactModal: React.FC<ShieldReactModalProps> = ({
  attackerName,
  trigger,
  secondsLeft,
  onBlock,
  onDecline,
}) => {
  const [pickingColor, setPickingColor] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="glass-panel w-full max-w-md rounded-3xl p-6 border border-[#E6B87D]/45"
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#C28840]/25 border border-[#E6B87D]/50 flex items-center justify-center text-[#FCD38D] shrink-0">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-display text-lg sm:text-xl font-extrabold text-white">
              Wild Shield Ready! ({secondsLeft}s)
            </h3>
            <p className="text-xs text-slate-300">
              <strong>{attackerName}</strong> played{' '}
              <span className="text-[#FCD38D] font-semibold">{TRIGGER_LABELS[trigger]}</span>.
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs text-slate-300 leading-relaxed">
          {trigger === 'swap_draw4'
            ? 'Activate your Wild Shield to block the hand swap completely, bounce +4 forward onto the next player, and choose the new active color!'
            : 'Activate your Wild Shield to block this action completely and choose the new active color!'}
        </p>

        {!pickingColor ? (
          <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => setPickingColor(true)}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-gradient-to-r from-[#8C4A19] via-[#C28840] to-[#B45309] border-2 border-black text-white font-display font-black text-sm shadow-[3px_3px_0px_#000] hover:brightness-110 transition-all"
            >
              <Shield className="w-4 h-4" /> Block with Shield
            </button>
            <button
              type="button"
              onClick={onDecline}
              className="px-4 py-3 rounded-2xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 text-xs sm:text-sm font-semibold text-slate-200 transition-colors"
            >
              Decline
            </button>
          </div>
        ) : (
          <div className="mt-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FCD38D] mb-2">
              Pick New Active Color:
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {LIGHT_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => onBlock(col)}
                  style={{ backgroundColor: COLOR_STYLES[col].bg }}
                  className="py-2.5 rounded-2xl border-2 border-black font-display font-black text-sm text-white shadow-[3px_3px_0px_#000] hover:brightness-110 transition-transform active:scale-95"
                >
                  {COLOR_STYLES[col].label}
                </button>
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
