import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Skull, Sparkles } from 'lucide-react';
import type { RouletteEvent } from '../engine/types';
import { soundEngine } from '../services/audio';
import { CardView } from './CardView';

interface RouletteModalProps {
  event: RouletteEvent;
  onDismiss: () => void;
}

const COLOR_BADGE: Record<RouletteEvent['targetColor'], string> = {
  red: 'bg-rose-500 text-white',
  blue: 'bg-sky-500 text-white',
  green: 'bg-emerald-500 text-slate-950',
  yellow: 'bg-amber-400 text-slate-950',
  pink: 'bg-pink-500 text-white',
  teal: 'bg-teal-400 text-slate-950',
  orange: 'bg-orange-500 text-white',
  purple: 'bg-purple-600 text-white',
};

export const RouletteModal: React.FC<RouletteModalProps> = ({ event, onDismiss }) => {
  const [revealedCount, setRevealedCount] = useState(1);
  const total = event.revealedCards.length;

  useEffect(() => {
    setRevealedCount(1);
    if (total <= 1) {
      soundEngine.playRouletteTick(0);
      return;
    }

    let current = 1;
    soundEngine.playRouletteTick(0);
    const interval = window.setInterval(() => {
      current += 1;
      setRevealedCount(current);
      soundEngine.playRouletteTick(current - 1);
      if (current >= total) {
        window.clearInterval(interval);
        if (event.victimEliminated) {
          soundEngine.playMercyElimination();
        }
      }
    }, 430);

    return () => window.clearInterval(interval);
  }, [event.id, total, event.victimEliminated]);

  const doneRevealing = revealedCount >= total;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel w-full max-w-xl rounded-3xl p-6 text-center"
      >
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-bold uppercase tracking-widest text-slate-200">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Wild Color Roulette
        </div>

        <h3 className="mt-3 font-display text-2xl font-extrabold text-white">
          {event.victimName} is flipping for{' '}
          <span
            className={`inline-block px-2.5 py-0.5 rounded-lg uppercase text-base ${
              COLOR_BADGE[event.targetColor]
            }`}
          >
            {event.targetColor}
          </span>
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          Played by {event.attackerName} — Wild cards do NOT count; draw until an exact{' '}
          {event.targetColor} match!
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 max-h-60 overflow-y-auto py-2">
          {event.revealedCards.slice(0, revealedCount).map((card, i) => (
            <motion.div
              key={card.id}
              initial={{ opacity: 0, rotateY: 90, scale: 0.8 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              transition={{ duration: 0.28 }}
            >
              <CardView card={card} size="sm" playable={i === total - 1 && !event.victimEliminated} />
            </motion.div>
          ))}
        </div>

        {doneRevealing && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5">
            {event.victimEliminated ? (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-sm font-bold">
                <Skull className="w-4 h-4" /> Hit 25+ cards — {event.victimName} ELIMINATED!
              </div>
            ) : (
              <p className="text-sm font-semibold text-slate-200">
                {event.victimName} drew {total} card{total === 1 ? '' : 's'} and lost their turn.
              </p>
            )}

            <div className="mt-4">
              <button
                type="button"
                onClick={onDismiss}
                className="px-6 py-2.5 rounded-2xl bg-white text-[#0D0F14] font-display font-bold text-sm hover:bg-slate-200 transition-colors"
              >
                Continue
              </button>
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};
