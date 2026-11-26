import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { GameLogEntry } from '../engine/types';

interface ToastFeedProps {
  logs: GameLogEntry[];
}

const TONE_CLASS: Record<GameLogEntry['tone'], string> = {
  neutral: 'border-white/10 text-slate-300',
  action: 'border-sky-400/30 text-sky-200',
  danger: 'border-rose-500/40 text-rose-200 bg-rose-500/10',
  uknow: 'border-amber-400/40 text-amber-200 bg-amber-500/10',
  win: 'border-emerald-400/40 text-emerald-200 bg-emerald-500/10',
};

export const ToastFeed: React.FC<ToastFeedProps> = ({ logs }) => {
  const recent = logs.slice(-3);

  return (
    <div className="pointer-events-none flex flex-col gap-1.5 w-full max-w-md mx-auto sm:mx-0">
      <AnimatePresence initial={false}>
        {recent.map((entry) => (
          <motion.div
            key={entry.id}
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            className={`glass-panel rounded-xl px-3 py-1.5 text-[11px] sm:text-xs font-medium border truncate ${
              TONE_CLASS[entry.tone]
            }`}
          >
            {entry.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
