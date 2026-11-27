import React from 'react';
import { motion } from 'framer-motion';
import type { CardColor, DeckSide, GameMode } from '../engine/types';

interface ColorPickerModalProps {
  title?: string;
  subtitle?: string;
  secondsLeft?: number;
  gameMode?: GameMode;
  activeSide?: DeckSide;
  onSelectColor: (color: CardColor) => void;
  onCancel?: () => void;
}

const LIGHT_COLOR_OPTIONS: Array<{
  color: CardColor;
  label: string;
  classes: string;
}> = [
  {
    color: 'red',
    label: 'Red',
    classes: 'from-[#FF3355] to-[#B50F2E] hover:shadow-neon-red border-rose-300/40',
  },
  {
    color: 'blue',
    label: 'Blue',
    classes: 'from-[#2B95FF] to-[#0C4BA8] hover:shadow-neon-blue border-sky-300/40',
  },
  {
    color: 'green',
    label: 'Green',
    classes: 'from-[#00E389] to-[#047A4B] hover:shadow-neon-green border-emerald-200/40',
  },
  {
    color: 'yellow',
    label: 'Yellow',
    classes:
      'from-[#FFE047] to-[#C28600] text-slate-950 hover:shadow-neon-yellow border-amber-100/60',
  },
];

const DARK_COLOR_OPTIONS: Array<{
  color: CardColor;
  label: string;
  classes: string;
}> = [
  {
    color: 'pink',
    label: 'Pink',
    classes: 'from-[#EC4899] to-[#9D174D] border-pink-300/40 shadow-[0_0_20px_rgba(236,72,153,0.35)]',
  },
  {
    color: 'teal',
    label: 'Teal',
    classes: 'from-[#14B8A6] to-[#115E59] border-teal-300/40 shadow-[0_0_20px_rgba(20,184,166,0.35)]',
  },
  {
    color: 'orange',
    label: 'Orange',
    classes: 'from-[#F97316] to-[#9A3412] border-orange-300/40 shadow-[0_0_20px_rgba(249,115,22,0.35)]',
  },
  {
    color: 'purple',
    label: 'Purple',
    classes: 'from-[#8B5CF6] to-[#4C1D95] border-violet-300/45 shadow-[0_0_20px_rgba(139,92,246,0.4)]',
  },
];

export const ColorPickerModal: React.FC<ColorPickerModalProps> = ({
  title = 'Choose Active Color',
  subtitle,
  secondsLeft,
  gameMode = 'zero-mercy',
  activeSide = 'light',
  onSelectColor,
  onCancel,
}) => {
  const options =
    gameMode === 'two-side' && activeSide === 'dark' ? DARK_COLOR_OPTIONS : LIGHT_COLOR_OPTIONS;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="glass-panel w-full max-w-sm rounded-3xl p-6 text-center"
      >
        <h3 className="font-display text-xl font-bold text-white">{title}</h3>
        {subtitle && <p className="mt-1 text-xs text-slate-300">{subtitle}</p>}
        {secondsLeft !== undefined && (
          <p className="mt-1 text-xs font-mono text-slate-400">Auto-picking in {secondsLeft}s</p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          {options.map((opt) => (
            <motion.button
              key={opt.color}
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onSelectColor(opt.color)}
              className={`h-20 rounded-2xl border bg-gradient-to-br font-display font-extrabold text-lg tracking-wide shadow-lg transition-shadow ${opt.classes}`}
            >
              {opt.label}
            </motion.button>
          ))}
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="mt-4 text-xs text-slate-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
        )}
      </motion.div>
    </div>
  );
};
