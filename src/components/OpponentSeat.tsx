import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Bot, Crown, HandMetal, Skull, WifiOff } from 'lucide-react';
import { DANGER_THRESHOLD, TURN_DURATION_MS } from '../engine/deck';
import type { PublicPlayer } from '../engine/types';

export type OpponentFanSide = 'bottom' | 'left' | 'right';

interface OpponentSeatProps {
  player: PublicPlayer;
  isCurrentTurn: boolean;
  turnSecondsLeft: number;
  onCatch: (targetPlayerId: string) => void;
  compact?: boolean;
  dense?: boolean;
  fanSide?: OpponentFanSide;
}

/**
 * Renders a fanned arc of miniature face-down UKNOW cards tucked inward toward the table center.
 */
const OpponentCardFan: React.FC<{
  count: number;
  inDanger: boolean;
  compact?: boolean;
  dense?: boolean;
  fanSide?: OpponentFanSide;
}> = ({ count, inDanger, compact = false, dense = false, fanSide = 'bottom' }) => {
  const visible = Math.min(Math.max(count, 0), 24);
  if (visible === 0) return null;

  const cards = Array.from({ length: visible }, (_, i) => i);
  const tight = compact || dense;
  const isSide = fanSide === 'left' || fanSide === 'right';
  const maxSpread = tight ? Math.min(40, 10 + visible * 1.4) : Math.min(54, 12 + visible * 1.9);
  const spreadPx = isSide ? (tight ? 22 : 30) : tight ? 34 : 52;
  const arcDrop = tight ? 4 : 7;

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
              backgroundColor: '#0B0B0D',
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
                background: 'linear-gradient(135deg, #C81D11 0%, #C81D11 60%, #E5A913 100%)',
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
}) => {
  const inDanger = !player.eliminated && player.cardCount >= DANGER_THRESHOLD;
  const totalSec = Math.round(TURN_DURATION_MS / 1000);
  const timerPct = Math.max(0, Math.min(100, (turnSecondsLeft / totalSec) * 100));
  const tight = compact || dense;

  const layoutClass =
    fanSide === 'left'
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
      {/* Avatar & Status Pill */}
      <div
        className={`relative z-10 glass-panel rounded-xl sm:rounded-2xl transition-all duration-300 ${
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
                ? 'border-emerald-300/85 ring-2 ring-emerald-400/50 bg-emerald-950/55 shadow-[0_0_20px_rgba(16,185,129,0.38)]'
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
              <span className="absolute -bottom-1 -right-1 px-1 rounded bg-emerald-400 text-black font-mono text-[8px] font-black shadow">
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

        {/* Active 90s Turn Progress Bar */}
        {isCurrentTurn && !player.eliminated && (
          <div className="mt-1 h-1 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-500"
              style={{ width: `${timerPct}%` }}
            />
          </div>
        )}

        {/* UKNOW Safe / Catchable Button */}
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

      {/* Inward Fanned Face-Down Cards */}
      {!player.eliminated && (
        <OpponentCardFan
          count={player.cardCount}
          inDanger={inDanger}
          compact={compact}
          dense={dense}
          fanSide={fanSide}
        />
      )}
    </motion.div>
  );
};
