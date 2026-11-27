import React from 'react';
import { motion } from 'framer-motion';
import { Shuffle } from 'lucide-react';
import type { PublicPlayer } from '../engine/types';

interface SwapHandModalProps {
  opponents: PublicPlayer[];
  secondsLeft: number;
  drawPenalty?: number;
  onSelectOpponent: (playerId: string) => void;
}

export const SwapHandModal: React.FC<SwapHandModalProps> = ({
  opponents,
  secondsLeft,
  drawPenalty,
  onSelectOpponent,
}) => {
  const minCards = Math.min(...opponents.map((o) => o.cardCount));
  const isSwapDraw4 = Boolean(drawPenalty && drawPenalty > 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className={`glass-panel w-full max-w-md rounded-3xl p-6 ${
          isSwapDraw4 ? 'border border-[#E6B87D]/45' : ''
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-2xl border flex items-center justify-center ${
              isSwapDraw4
                ? 'bg-[#C28840]/25 border-[#E6B87D]/45 text-[#FCD38D]'
                : 'bg-sky-500/20 border-sky-400/30 text-sky-300'
            }`}
          >
            <Shuffle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-xl font-bold text-white">
              {isSwapDraw4 ? `Wild Swap +${drawPenalty}!` : '7 — Swap Hands!'}
            </h3>
            <p className="text-xs text-slate-400">
              {isSwapDraw4
                ? `Swap hands with an opponent and force them to draw ${drawPenalty} cards (${secondsLeft}s)`
                : `Choose an opponent to trade entire hands with (${secondsLeft}s)`}
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          {opponents.map((opp) => {
            const isBest = opp.cardCount === minCards;
            return (
              <motion.button
                key={opp.id}
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onSelectOpponent(opp.id)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-white/25 transition-all text-left"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-sm text-white"
                    style={{ background: opp.avatarColor }}
                  >
                    {opp.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-white">{opp.name}</p>
                    {isBest && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                        Fewest Cards
                      </span>
                    )}
                  </div>
                </div>
                <span className="font-mono font-bold text-sm px-3 py-1 rounded-xl bg-white/10 text-white">
                  {opp.cardCount} {opp.cardCount === 1 ? 'card' : 'cards'}
                </span>
              </motion.button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
};
