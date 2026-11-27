import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Bot, Crown, HandMetal, Skull, WifiOff } from 'lucide-react';
import { DANGER_THRESHOLD, TURN_DURATION_MS } from '../engine/deck';
import type { Card, DeckSide, GameMode, PublicPlayer } from '../engine/types';
import { CardView } from './CardView';

export type OpponentFanSide = 'bottom' | 'left' | 'right';

interface OpponentSeatProps {
  player: PublicPlayer;
  isCurrentTurn: boolean;
  turnSecondsLeft: number;
  onCatch: (targetPlayerId: string) => void;
  compact?: boolean;
  dense?: boolean;
  fanSide?: OpponentFanSide;
  gameMode?: GameMode;
  cardSide?: DeckSide;
}

const OpponentCardFan: React.FC<{
  count: number;
  oppositeHand?: Card[];
  inDanger: boolean;
  compact?: boolean;
  dense?: boolean;
  fanSide?: OpponentFanSide;
  gameMode?: GameMode;
  cardSide?: DeckSide;
}> = ({
  count,
  oppositeHand,
  inDanger,
  compact = false,
  dense = false,
  fanSide = 'bottom',
  gameMode = 'zero-mercy',
  cardSide = 'light',
}) => {
  const isTwoSide = gameMode === 'two-side';
  const isSide = fanSide === 'left' || fanSide === 'right';
  const tight = compact || dense;

  if (isTwoSide && oppositeHand && oppositeHand.length > 0) {
    const visibleCards = oppositeHand.slice(0, 16);
    const total = visibleCards.length;
    const oppositeSide: DeckSide = cardSide === 'light' ? 'dark' : 'light';
    // Dynamically tune horizontal overlap so each card's top-left rank/icon & color strip stay visible
    const overlapPx =
      total <= 5
        ? compact
          ? -8
          : -7
        : total <= 8
          ? -12
          : total <= 12
            ? compact
              ? -15
              : -16
            : compact
              ? -17
              : -18;
    const maxAngle = Math.min(26, 6 + total * 1.8);

    return (
      <div className="relative flex flex-row items-center justify-center pointer-events-none shrink-0 mt-0.5 px-1">
        {visibleCards.map((oppCard, idx) => {
          const t = total === 1 ? 0 : idx / (total - 1) - 0.5;
          const rot = t * maxAngle;
          const ty = Math.abs(t) * (compact ? 4 : 6);

          return (
            <div
              key={oppCard.id}
              style={{
                marginLeft: idx === 0 ? 0 : `${overlapPx}px`,
                transform: `translateY(${ty}px) rotate(${rot}deg)`,
                zIndex: idx + 1,
              }}
              className="shrink-0"
            >
              <CardView
                card={oppCard}
                size="mini"
                gameMode="two-side"
                cardSide={oppositeSide}
              />
            </div>
          );
        })}
        {oppositeHand.length > visibleCards.length && (
          <span className="ml-1 z-30 px-1.5 py-0.5 rounded-full bg-black/90 border border-white/25 font-mono text-[9px] font-black text-violet-200 shadow">
            +{oppositeHand.length - visibleCards.length}
          </span>
        )}
      </div>
    );
  }

  const visible = Math.min(Math.max(count, 0), 24);
  if (visible === 0) return null;

  const cards = Array.from({ length: visible }, (_, i) => i);
  const maxSpread = tight ? Math.min(40, 10 + visible * 1.4) : Math.min(54, 12 + visible * 1.9);
  const spreadPx = isSide ? (tight ? 22 : 30) : tight ? 34 : 52;
  const arcDrop = tight ? 4 : 7;
  const isDark = isTwoSide && cardSide === 'dark';

  return (
    <div
      className={`relative flex items-center justify-center pointer-events-none shrink-0 ${
        isSide
          ? tight
            ? 'h-9 w-9'
            : 'h-12 w-12'
          : tight
            ? 'h-6 w-20 -mt-1'
            : 'h-9 w-28 -mt-1'
      }`}
    >
      {cards.map((idx) => {
        const t = visible === 1 ? 0 : idx / (visible - 1) - 0.5;
        const rot = isSide ? t * (maxSpread * 0.75) : t * maxSpread;
        const tx = isSide ? Math.abs(t) * (fanSide === 'right' ? 4 : -4) : t * spreadPx;
        const ty = isSide ? t * spreadPx : Math.abs(t) * arcDrop;

        return (
          <div
            key={idx}
            style={{
              backgroundColor: isDark ? '#150B26' : '#0B0B0D',
              transform: `translate(${tx}px, ${ty}px) rotate(${rot}deg)`,
              zIndex: idx + 1,
            }}
            className={`absolute rounded-[3px] border-[1.5px] border-black flex items-center justify-center ${
              tight ? 'w-3.5 h-5' : 'w-5 h-7'
            } ${
              inDanger
                ? 'shadow-[0_0_10px_rgba(255,68,34,0.8)] ring-1 ring-orange-400/75'
                : 'shadow-[1.5px_1.5px_0px_rgba(0,0,0,0.85)]'
            }`}
          >
            <div
              className="w-[82%] h-[54%] -rotate-[18deg] rounded-[50%] border border-black"
              style={{
                background: isTwoSide
                  ? 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 60%, #FFD400 100%)'
                  : gameMode === 'zero-mercy-expansion'
                    ? 'linear-gradient(135deg, #8C4A19 0%, #C28840 60%, #E6B87D 100%)'
                    : 'linear-gradient(135deg, #C81D11 0%, #C81D11 60%, #E5A913 100%)',
              }}
            />
          </div>
        );
      })}
    </div>
  );
};

export const OpponentSeat: React.FC<OpponentSeatProps> = ({
  player,
  isCurrentTurn,
  turnSecondsLeft,
  onCatch,
  compact = false,
  dense = false,
  fanSide = 'bottom',
  gameMode = 'zero-mercy',
  cardSide = 'light',
}) => {
  const inDanger =
    gameMode === 'zero-mercy' && !player.eliminated && player.cardCount >= DANGER_THRESHOLD;
  const totalSec = Math.round(TURN_DURATION_MS / 1000);
  const timerPct = Math.max(0, Math.min(100, (turnSecondsLeft / totalSec) * 100));
  const tight = compact || dense;

  const layoutClass =
    gameMode === 'two-side'
      ? 'flex-col items-center gap-0.5'
      : fanSide === 'left'
        ? 'flex-row items-center gap-0.5'
        : fanSide === 'right'
          ? 'flex-row-reverse items-center gap-0.5'
          : 'flex-col items-center gap-0.5';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: dense ? 0.84 : 1 }}
      transition={{ duration: 0.35 }}
      className={`flex origin-center ${layoutClass}`}
    >
      <div
        className={`relative z-10 glass-panel rounded-xl sm:rounded-2xl transition-all duration-500 ${
          dense
            ? 'px-2 py-1 min-w-[96px] max-w-[116px]'
            : compact
              ? 'px-2 py-1 min-w-[104px] max-w-[126px]'
              : 'px-3 py-1.5 min-w-[126px] max-w-[156px]'
        } ${
          player.eliminated
            ? 'opacity-45 grayscale border-rose-500/25'
            : inDanger
              ? 'border-orange-500/80 shadow-[0_0_20px_rgba(255,68,34,0.45)] animate-pulse-danger'
              : isCurrentTurn
                ? gameMode === 'two-side'
                  ? cardSide === 'dark'
                    ? 'border-violet-300/85 ring-2 ring-violet-400/50 bg-violet-950/55 shadow-[0_0_20px_rgba(139,92,246,0.4)]'
                    : 'border-pink-300/85 ring-2 ring-pink-400/50 bg-pink-950/45 shadow-[0_0_20px_rgba(244,114,182,0.4)]'
                  : gameMode === 'zero-mercy-expansion'
                    ? 'border-[#E6B87D]/85 ring-2 ring-[#C28840]/55 bg-[#3B2314]/65 shadow-[0_0_20px_rgba(217,119,6,0.4)]'
                    : 'border-emerald-300/85 ring-2 ring-emerald-400/50 bg-emerald-950/55 shadow-[0_0_20px_rgba(16,185,129,0.38)]'
                : 'border-white/15 bg-black/70'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <div
            className={`relative rounded-lg flex items-center justify-center font-display font-bold text-white shrink-0 border border-black/40 shadow-inner ${
              tight ? 'w-6 h-6 text-[10px]' : 'w-8 h-8 text-xs'
            }`}
            style={{
              background: player.eliminated
                ? '#262936'
                : `linear-gradient(135deg, ${player.avatarColor}, #111520)`,
            }}
          >
            {player.eliminated ? (
              <Skull className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              player.name.slice(0, 2).toUpperCase()
            )}
            {isCurrentTurn && !player.eliminated && (
              <span
                className={`absolute -bottom-1 -right-1 px-1 rounded font-mono text-[8px] font-black shadow transition-colors duration-500 ${
                  gameMode === 'two-side'
                    ? cardSide === 'dark'
                      ? 'bg-violet-400 text-black'
                      : 'bg-pink-400 text-black'
                    : gameMode === 'zero-mercy-expansion'
                      ? 'bg-[#E6B87D] text-black'
                      : 'bg-emerald-400 text-black'
                }`}
              >
                {turnSecondsLeft}s
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-0.5">
              <span
                className={`font-semibold truncate whitespace-nowrap ${
                  tight ? 'text-[10px]' : 'text-xs'
                } ${player.eliminated ? 'line-through text-slate-400' : 'text-white'}`}
              >
                {player.name}
              </span>
              {player.isHost && <Crown className="w-2.5 h-2.5 text-amber-400 shrink-0" />}
              {player.isBot && <Bot className="w-2.5 h-2.5 text-sky-400 shrink-0" />}
              {!player.connected && !player.isBot && (
                <WifiOff className="w-2.5 h-2.5 text-rose-400 shrink-0" />
              )}
            </div>

            <div className="flex items-center gap-1 mt-0.5">
              {player.eliminated ? (
                <span className="inline-flex items-center px-1 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[8px] font-extrabold tracking-wider">
                  ELIMINATED
                </span>
              ) : (
                <>
                  <span
                    className={`font-mono font-bold ${tight ? 'text-[9px]' : 'text-[11px]'} ${
                      inDanger ? 'text-orange-300' : 'text-slate-300'
                    }`}
                  >
                    {player.cardCount} {tight ? '' : player.cardCount === 1 ? 'card' : 'cards'}
                  </span>
                  {inDanger && (
                    <span className="inline-flex items-center gap-0.5 px-1 rounded bg-orange-500/25 text-orange-200 text-[8px] font-extrabold uppercase">
                      <AlertTriangle className="w-2 h-2" /> 20+
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {isCurrentTurn && !player.eliminated && (
          <div className="mt-1 h-1 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                gameMode === 'two-side'
                  ? cardSide === 'dark'
                    ? 'bg-violet-400'
                    : 'bg-pink-400'
                  : gameMode === 'zero-mercy-expansion'
                    ? 'bg-[#E6B87D]'
                    : 'bg-emerald-400'
              }`}
              style={{ width: `${timerPct}%` }}
            />
          </div>
        )}

        {!player.eliminated && player.cardCount === 1 && player.uknowCalled && (
          <div className="mt-1 inline-flex items-center px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[8px] font-bold uppercase tracking-wider">
            UKNOW Safe!
          </div>
        )}

        {!player.eliminated && player.cardCount === 1 && !player.uknowCalled && player.uknowVulnerable && (
          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => onCatch(player.id)}
            className="mt-1 w-full flex items-center justify-center gap-1 px-2 py-0.5 rounded-lg bg-gradient-to-r from-rose-500 to-amber-500 text-white text-[9px] font-black uppercase tracking-wider shadow-lg shadow-rose-500/35 animate-bounce"
          >
            <HandMetal className="w-2.5 h-2.5" /> Catch! (+2)
          </motion.button>
        )}
      </div>

      {!player.eliminated && (
        <OpponentCardFan
          count={player.cardCount}
          oppositeHand={player.oppositeHand}
          inDanger={inDanger}
          compact={compact}
          dense={dense}
          fanSide={fanSide}
          gameMode={gameMode}
          cardSide={cardSide}
        />
      )}
    </motion.div>
  );
};
