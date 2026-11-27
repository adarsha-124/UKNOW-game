import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Flame, Home, Play, Skull, Trophy } from 'lucide-react';
import type { DeckSide, GameMode, RoundScoreBreakdown } from '../engine/types';

interface RoundSummaryModalProps {
  summary: RoundScoreBreakdown;
  roundNumber: number;
  roomCode: string;
  gameMode: GameMode;
  activeSide?: DeckSide;
  onNextRound: () => void;
  onMainMenu: () => void;
}

export const RoundSummaryModal: React.FC<RoundSummaryModalProps> = ({
  summary,
  roundNumber,
  roomCode,
  gameMode,
  activeSide = 'light',
  onNextRound,
  onMainMenu,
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
  const isTwoSide = gameMode === 'two-side';
  const isLightTwoSide = isTwoSide && activeSide === 'light';
  const isExpansion = gameMode === 'zero-mercy-expansion';

  const mainMenuBtnClass = isTwoSide
    ? isLightTwoSide
      ? 'border-pink-300/60 bg-pink-950/50 hover:bg-pink-900/65 text-pink-100'
      : 'border-violet-400/60 bg-violet-950/60 hover:bg-violet-900/75 text-violet-100'
    : isExpansion
      ? 'border-[#E6B87D]/60 bg-[#3B2314]/70 hover:bg-[#5C3A21]/80 text-[#FCD38D]'
      : 'border-amber-400/50 bg-rose-950/50 hover:bg-rose-900/65 text-amber-200';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className={`glass-panel w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden rounded-3xl p-3.5 sm:p-6 border ${
          isExpansion
            ? 'border-[#E6B87D]/30'
            : isLightTwoSide
              ? 'border-pink-300/30'
              : isTwoSide
                ? 'border-violet-400/30'
                : 'border-white/15'
        }`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-[0.88fr_1.12fr] gap-2.5 sm:gap-5 flex-1 min-h-0 overflow-hidden items-stretch">
          {/* Left Column */}
          <div className="flex flex-col items-center justify-start sm:justify-center min-h-0 overflow-y-auto text-center rounded-2xl bg-white/[0.03] border border-white/10 p-2.5 sm:p-5">
            <div
              className={`w-10 h-10 sm:w-14 sm:h-14 rounded-2xl p-[2px] shadow-xl shrink-0 ${
                isTwoSide
                  ? isLightTwoSide
                    ? 'bg-gradient-to-br from-pink-300 to-pink-500'
                    : 'bg-gradient-to-br from-violet-400 to-fuchsia-500'
                  : isExpansion
                    ? 'bg-gradient-to-br from-[#E6B87D] to-[#B45309]'
                    : 'bg-gradient-to-br from-amber-300 to-rose-500'
              }`}
            >
              <div className="w-full h-full rounded-[14px] bg-[#0D0F14] flex items-center justify-center">
                <Trophy
                  className={`w-5 h-5 sm:w-7 sm:h-7 ${
                    isTwoSide
                      ? isLightTwoSide
                        ? 'text-pink-200'
                        : 'text-violet-300'
                      : isExpansion
                        ? 'text-[#E6B87D]'
                        : 'text-amber-300'
                  }`}
                />
              </div>
            </div>

            <span
              className={`mt-1.5 sm:mt-2 text-[10px] sm:text-xs font-bold uppercase tracking-widest ${
                isTwoSide
                  ? isLightTwoSide
                    ? 'text-pink-200'
                    : 'text-violet-300'
                  : isExpansion
                    ? 'text-[#E6B87D]'
                    : 'text-amber-300'
              }`}
            >
              {isTwoSide
                ? 'UKNOW: Two Side'
                : isExpansion
                  ? 'UKNOW: Zero Mercy Expansion'
                  : 'UKNOW: Zero Mercy'}{' '}
              • Round {roundNumber}
            </span>
            <h2 className="mt-0.5 font-display text-[clamp(1.1rem,3vw,1.85rem)] font-black text-white leading-tight">
              {summary.winnerName} Wins!
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400">
              {summary.reason === 'last_standing'
                ? 'Last survivor standing'
                : 'Emptied entire hand first'}
            </p>

            <div className="mt-2 sm:mt-3 w-full rounded-2xl bg-emerald-500/12 border border-emerald-400/30 px-3 py-1.5 sm:py-2">
              <p className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
                Round Points Gained
              </p>
              <p className="font-mono text-lg sm:text-2xl font-black text-emerald-300">
                +{summary.totalRoundPoints} pts
              </p>
            </div>

            <div
              className={`mt-2 w-full grid gap-2 text-center ${
                isTwoSide ? 'grid-cols-1' : 'grid-cols-2'
              }`}
            >
              <div className="rounded-xl bg-white/[0.04] border border-white/10 px-2 py-1.5">
                <p className="text-[9px] uppercase tracking-wider text-slate-400">Hand Pts</p>
                <p className="font-mono text-xs sm:text-sm font-bold text-white">
                  +{summary.handPoints}
                </p>
              </div>
              {!isTwoSide && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-2 py-1.5">
                  <p className="text-[9px] uppercase tracking-wider text-rose-300 flex items-center justify-center gap-0.5">
                    <Flame className="w-2.5 h-2.5" /> Mercy ({summary.mercyEliminations})
                  </p>
                  <p className="font-mono text-xs sm:text-sm font-bold text-rose-300">
                    +{summary.mercyBonus}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Column */}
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
          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <button
              type="button"
              onClick={onNextRound}
              className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-black text-white font-display font-black text-xs sm:text-sm shadow-[3px_3px_0px_#000] hover:brightness-110 transition-all ${
                isTwoSide
                  ? isLightTwoSide
                    ? 'bg-gradient-to-r from-[#DB2777] via-[#F472B6] to-[#DB2777]'
                    : 'bg-gradient-to-r from-[#6D28D9] via-[#8B5CF6] to-[#6D28D9]'
                  : isExpansion
                    ? 'bg-gradient-to-r from-[#8C4A19] via-[#C28840] to-[#B45309]'
                    : 'bg-gradient-to-r from-[#C81D11] via-[#E5A913] to-[#C81D11]'
              }`}
            >
              <Play className="w-4 h-4 fill-current shrink-0" /> Play Next Round
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl border font-display font-bold text-xs sm:text-sm transition-all shrink-0 ${mainMenuBtnClass}`}
            >
              <Home className="w-4 h-4 shrink-0" /> Main Menu
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs sm:text-sm font-semibold text-white transition-all shrink-0"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
              <span>{copied ? 'Copied!' : 'Copy Link'}</span>
            </button>
          </div>
          <p className="mt-2 text-center text-[10px] tracking-wide font-medium text-white/45">
            made by adarsha_124
          </p>
        </div>
      </motion.div>
    </div>
  );
};
