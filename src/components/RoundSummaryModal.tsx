import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Flame, Play, Skull, Trophy } from 'lucide-react';
import type { RoundScoreBreakdown } from '../engine/types';

interface RoundSummaryModalProps {
  summary: RoundScoreBreakdown;
  roundNumber: number;
  roomCode: string;
  onNextRound: () => void;
}

export const RoundSummaryModal: React.FC<RoundSummaryModalProps> = ({
  summary,
  roundNumber,
  roomCode,
  onNextRound,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const url = `${window.location.origin}/?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const sorted = [...summary.playerSummaries].sort((a, b) => b.totalScore - a.totalScore);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="glass-panel w-full max-w-3xl max-h-[88dvh] flex flex-col overflow-hidden rounded-3xl p-4 sm:p-6 border border-white/15"
      >
        {/* Two-Column Body on Landscape & Desktop */}
        <div className="grid grid-cols-1 sm:grid-cols-[0.88fr_1.12fr] gap-3 sm:gap-5 flex-1 min-h-0 items-stretch">
          {/* Left Column: Winner Banner, Trophy & Round Points */}
          <div className="flex flex-col items-center justify-center text-center rounded-2xl bg-white/[0.03] border border-white/10 p-3 sm:p-5">
            <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-300 to-rose-500 p-[2px] shadow-xl shrink-0">
              <div className="w-full h-full rounded-[14px] bg-[#0D0F14] flex items-center justify-center">
                <Trophy className="w-5 h-5 sm:w-7 sm:h-7 text-amber-300" />
              </div>
            </div>

            <span className="mt-2 text-[10px] sm:text-xs font-bold uppercase tracking-widest text-amber-300">
              Round {roundNumber} Complete
            </span>
            <h2 className="mt-0.5 font-display text-[clamp(1.15rem,3.2vw,1.85rem)] font-black text-white leading-tight">
              {summary.winnerName} Wins!
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400">
              {summary.reason === 'last_standing'
                ? 'Last survivor standing'
                : 'Emptied entire hand first'}
            </p>

            {/* Total Round Points + Breakdown */}
            <div className="mt-3 w-full rounded-2xl bg-emerald-500/12 border border-emerald-400/30 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
                Round Points Gained
              </p>
              <p className="font-mono text-xl sm:text-2xl font-black text-emerald-300">
                +{summary.totalRoundPoints} pts
              </p>
            </div>

            <div className="mt-2 w-full grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-white/[0.04] border border-white/10 px-2 py-1.5">
                <p className="text-[9px] uppercase tracking-wider text-slate-400">Hand Pts</p>
                <p className="font-mono text-xs sm:text-sm font-bold text-white">
                  +{summary.handPoints}
                </p>
              </div>
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-2 py-1.5">
                <p className="text-[9px] uppercase tracking-wider text-rose-300 flex items-center justify-center gap-0.5">
                  <Flame className="w-2.5 h-2.5" /> Mercy ({summary.mercyEliminations})
                </p>
                <p className="font-mono text-xs sm:text-sm font-bold text-rose-300">
                  +{summary.mercyBonus}
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Compact Scoreboard Table */}
          <div className="flex flex-col min-h-0 rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
            <div className="grid grid-cols-[24px_1fr_54px_56px_64px] items-center px-3 py-2 border-b border-white/10 bg-black/30 text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
              <span>#</span>
              <span>Player</span>
              <span className="text-right">Cards</span>
              <span className="text-right">Hand</span>
              <span className="text-right">Total</span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-white/[0.06]">
              {sorted.map((p, idx) => (
                <div
                  key={p.id}
                  className={`grid grid-cols-[24px_1fr_54px_56px_64px] items-center px-3 py-1.5 text-xs ${
                    p.id === summary.winnerId ? 'bg-amber-400/10' : ''
                  }`}
                >
                  <span className="font-mono text-[11px] text-slate-400">{idx + 1}</span>
                  <div className="flex items-center gap-1.5 min-w-0 pr-1">
                    <span className="font-semibold text-white truncate">{p.name}</span>
                    {p.eliminated && (
                      <span
                        className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-bold shrink-0"
                        title="Eliminated by Mercy Rule"
                      >
                        <Skull className="w-2.5 h-2.5" /> KO
                      </span>
                    )}
                  </div>
                  <span className="text-right font-mono text-[11px] text-slate-300">
                    {p.eliminated ? '—' : p.remainingCards}
                  </span>
                  <span className="text-right font-mono text-[11px] text-slate-400">
                    {p.id === summary.winnerId || p.eliminated ? '0' : `${p.handPointValue}`}
                  </span>
                  <span className="text-right font-mono font-bold text-white">
                    {p.totalScore}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Pinned Bottom Actions */}
        <div className="shrink-0 mt-3 pt-3 border-t border-white/10">
          <div className="flex flex-row gap-2.5">
            <button
              type="button"
              onClick={onNextRound}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#C81D11] via-[#E5A913] to-[#C81D11] border-2 border-black text-white font-display font-black text-xs sm:text-sm shadow-[3px_3px_0px_#000] hover:brightness-110 transition-all"
            >
              <Play className="w-4 h-4 fill-current" /> Play Next Round
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs sm:text-sm font-semibold text-white transition-all"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Copy Room Link'}
            </button>
          </div>
          <p className="mt-2 text-center text-[10px] tracking-wide font-medium text-white/45">
            made by adarsh_124
          </p>
        </div>
      </motion.div>
    </div>
  );
};
