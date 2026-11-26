import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  Copy,
  Flame,
  HelpCircle,
  LogOut,
  Maximize2,
  Minimize2,
  MoreVertical,
  RotateCcw,
  RotateCw,
  Skull,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DANGER_THRESHOLD, MERCY_LIMIT, TURN_DURATION_MS } from '../engine/deck';
import { isCardPlayable } from '../engine/rules';
import type { Card, CardColor, ClientAction, ClientGameView, PublicPlayer } from '../engine/types';
import { soundEngine } from '../services/audio';
import { CardView } from './CardView';
import { ColorPickerModal } from './ColorPickerModal';
import { CornerWatermark } from './CornerWatermark';
import { OpponentSeat, type OpponentFanSide } from './OpponentSeat';
import { PlayerHand } from './PlayerHand';
import { RouletteModal } from './RouletteModal';
import { RoundSummaryModal } from './RoundSummaryModal';
import { SwapHandModal } from './SwapHandModal';

interface GameTableProps {
  view: ClientGameView;
  onAction: (action: ClientAction) => void;
  onLeave: () => void;
  onOpenRules: () => void;
  error: string | null;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isShortLandscape: boolean;
}

interface SeatSlot {
  left: string;
  top: string;
  angleDeg: number; // 0 = top-center, 90 = right, 180 = bottom, -90 = left
  fanSide: OpponentFanSide;
  vector: { x: number; y: number };
}

interface FlyingDrawItem {
  id: string;
  toX: number;
  toY: number;
  delay: number;
}

const ACTIVE_COLOR_STYLES: Record<
  CardColor,
  { glow: string; pill: string; ring: string; label: string }
> = {
  red: {
    glow: 'bg-[#C81D11]/25',
    pill: 'bg-[#C81D11] text-white border-black',
    ring: '#FF4136',
    label: 'Red',
  },
  blue: {
    glow: 'bg-[#16498C]/30',
    pill: 'bg-[#16498C] text-white border-black',
    ring: '#3898FF',
    label: 'Blue',
  },
  green: {
    glow: 'bg-[#1E6B2B]/30',
    pill: 'bg-[#1E6B2B] text-white border-black',
    ring: '#2EE57B',
    label: 'Green',
  },
  yellow: {
    glow: 'bg-[#E5A913]/25',
    pill: 'bg-[#E5A913] text-black border-black',
    ring: '#FFD12A',
    label: 'Yellow',
  },
};

function buildSlot(leftPct: number, topPct: number): SeatSlot {
  const dx = leftPct - 50;
  const dy = 52 - topPct;
  const angleDeg = (Math.atan2(dx, dy) * 180) / Math.PI;
  const fanSide: OpponentFanSide =
    leftPct <= 16 ? 'left' : leftPct >= 84 ? 'right' : 'bottom';
  return {
    left: `${leftPct}%`,
    top: `${topPct}%`,
    angleDeg,
    fanSide,
    vector: {
      x: Math.round(dx * 4.8),
      y: Math.round((topPct - 52) * 3.6),
    },
  };
}

/**
 * Outer stadium/horseshoe perimeter seat positions strictly outside the centered oval table
 * so 1 to 9 opponents (2 to 10 total players) never overlap on mobile landscape or desktop.
 */
function getSeatSlots(opponentCount: number): SeatSlot[] {
  switch (opponentCount) {
    case 1:
      return [buildSlot(50, 9)];
    case 2:
      return [buildSlot(24, 13), buildSlot(76, 13)];
    case 3:
      return [buildSlot(10, 48), buildSlot(50, 9), buildSlot(90, 48)];
    case 4:
      return [buildSlot(9, 48), buildSlot(28, 11), buildSlot(72, 11), buildSlot(91, 48)];
    case 5:
      return [
        buildSlot(8, 48),
        buildSlot(23, 12),
        buildSlot(50, 9),
        buildSlot(77, 12),
        buildSlot(92, 48),
      ];
    case 6:
      return [
        buildSlot(8, 60),
        buildSlot(10, 25),
        buildSlot(34, 10),
        buildSlot(66, 10),
        buildSlot(90, 25),
        buildSlot(92, 60),
      ];
    case 7:
      return [
        buildSlot(8, 60),
        buildSlot(10, 25),
        buildSlot(30, 10),
        buildSlot(50, 9),
        buildSlot(70, 10),
        buildSlot(90, 25),
        buildSlot(92, 60),
      ];
    case 8:
      return [
        buildSlot(7, 61),
        buildSlot(9, 26),
        buildSlot(25, 10),
        buildSlot(42, 9),
        buildSlot(58, 9),
        buildSlot(75, 10),
        buildSlot(91, 26),
        buildSlot(93, 61),
      ];
    default:
      // 9 opponents (10 players): 2 on left (y: 62%, 26%), 5 evenly across top, 2 on right (y: 26%, 62%)
      return [
        buildSlot(7, 62),
        buildSlot(9, 26),
        buildSlot(22, 10),
        buildSlot(36, 9),
        buildSlot(50, 9),
        buildSlot(64, 9),
        buildSlot(78, 10),
        buildSlot(91, 26),
        buildSlot(93, 62),
      ];
  }
}

/**
 * Deterministic natural landing angle (-14deg to +14deg) and slight jitter per card ID.
 */
function getCardLandingTransform(cardId: string): { rotate: number; x: number; y: number } {
  let hash = 0;
  for (let i = 0; i < cardId.length; i++) {
    hash = (hash * 31 + cardId.charCodeAt(i)) | 0;
  }
  const abs = Math.abs(hash);
  const rotate = (abs % 29) - 14; // -14 to +14 deg
  const x = ((abs >> 4) % 9) - 4;
  const y = ((abs >> 8) % 9) - 4;
  return { rotate, x, y };
}

export const GameTable: React.FC<GameTableProps> = ({
  view,
  onAction,
  onLeave,
  onOpenRules,
  error,
  isFullscreen,
  onToggleFullscreen,
  isShortLandscape,
}) => {
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [wildPendingCard, setWildPendingCard] = useState<Card | null>(null);
  const [dismissedRouletteId, setDismissedRouletteId] = useState<string | null>(null);
  const [flyingDraws, setFlyingDraws] = useState<FlyingDrawItem[]>([]);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const prevRevisionRef = useRef(view.revision);
  const prevTopIdRef = useRef(view.topCard?.id ?? null);
  const prevStackRef = useRef(view.pendingDrawCount);
  const prevEliminatedRef = useRef(view.mercyEliminationsCount);
  const prevPhaseRef = useRef(view.phase);
  const prevEventIdRef = useRef(view.lastEvent?.id ?? null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [menuOpen]);

  const me = view.players.find((p) => p.id === view.myPlayerId);
  const opponents = useMemo(() => {
    const myIndex = view.players.findIndex((p) => p.id === view.myPlayerId);
    if (myIndex === -1) return view.players;
    const ordered: PublicPlayer[] = [];
    for (let i = 1; i < view.players.length; i++) {
      ordered.push(view.players[(myIndex + i) % view.players.length]);
    }
    return ordered;
  }, [view.players, view.myPlayerId]);

  const seatSlots = useMemo(() => getSeatSlots(opponents.length), [opponents.length]);

  const seatLookup = useMemo(() => {
    const map = new Map<string, SeatSlot>();
    map.set(view.myPlayerId, {
      left: '50%',
      top: '94%',
      angleDeg: 180,
      fanSide: 'bottom',
      vector: { x: 0, y: 205 },
    });
    opponents.forEach((opp, idx) => {
      const slot = seatSlots[idx] ?? seatSlots[0];
      if (slot) map.set(opp.id, slot);
    });
    return map;
  }, [opponents, seatSlots, view.myPlayerId]);

  // Audio & flight/impact animation reactions
  useEffect(() => {
    if (view.revision === prevRevisionRef.current) return;
    prevRevisionRef.current = view.revision;

    if (view.phase === 'round_over' && prevPhaseRef.current !== 'round_over') {
      soundEngine.playVictory();
    }
    prevPhaseRef.current = view.phase;

    if (view.mercyEliminationsCount > prevEliminatedRef.current) {
      soundEngine.playMercyElimination();
    }
    prevEliminatedRef.current = view.mercyEliminationsCount;

    if (view.pendingDrawCount > prevStackRef.current) {
      soundEngine.playStackTension(view.pendingDrawCount);
    } else if (view.topCard?.id && view.topCard.id !== prevTopIdRef.current) {
      soundEngine.playCardSnap();
    }
    prevTopIdRef.current = view.topCard?.id ?? null;
    prevStackRef.current = view.pendingDrawCount;

    const evt = view.lastEvent;
    if (evt && evt.id !== prevEventIdRef.current) {
      prevEventIdRef.current = evt.id;

      if (evt.type === 'draw' || evt.type === 'penalty_draw') {
        const target = seatLookup.get(evt.playerId)?.vector ?? { x: 0, y: 210 };
        const visibleCount = Math.min(Math.max(evt.count, 1), 5);
        const batch: FlyingDrawItem[] = Array.from({ length: visibleCount }, (_, i) => ({
          id: `${evt.id}-d-${i}`,
          toX: target.x,
          toY: target.y,
          delay: i * 0.065,
        }));
        setFlyingDraws((curr) => [...curr, ...batch]);
        window.setTimeout(() => {
          setFlyingDraws((curr) => curr.filter((item) => !item.id.startsWith(evt.id)));
        }, 900 + batch.length * 100);
      }
    }
  }, [
    view.revision,
    view.phase,
    view.mercyEliminationsCount,
    view.pendingDrawCount,
    view.topCard?.id,
    view.lastEvent,
    seatLookup,
  ]);

  const isMyTurn =
    view.phase === 'playing' &&
    view.currentTurnPlayerId === view.myPlayerId &&
    !view.pendingAction &&
    !me?.eliminated;

  const turnDeadline = view.pendingAction?.expiresAt ?? view.turnExpiresAt;
  const turnSecondsLeft = Math.max(0, Math.ceil((turnDeadline - now) / 1000));

  const canPlayCard = (card: Card): boolean => {
    if (!isMyTurn) return false;
    if (view.hasDrawnThisTurn && view.lastDrawnCardId && card.id !== view.lastDrawnCardId) {
      return false;
    }
    return isCardPlayable(card, {
      phase: view.phase,
      pendingAction: view.pendingAction,
      pendingDrawCount: view.pendingDrawCount,
      lastDrawValue: view.lastDrawValue,
      activeColor: view.activeColor,
      discardPile: view.topCard ? [view.topCard] : [],
    });
  };

  const hasPlayableInHand = view.myHand.some((c) => canPlayCard(c));
  const drawnPlayableCard =
    view.hasDrawnThisTurn && view.lastDrawnCardId
      ? view.myHand.find((c) => c.id === view.lastDrawnCardId && canPlayCard(c)) ?? null
      : null;

  const handleCardClick = (card: Card) => {
    if (!canPlayCard(card)) return;
    if (card.color === 'wild' && card.kind !== 'wild_color_roulette' && view.myHand.length > 1) {
      setWildPendingCard(card);
      return;
    }
    onAction({ type: 'PLAY_CARD', cardId: card.id });
  };

  const handleToggleMute = () => setMuted(soundEngine.toggleMute());

  const handleCopyRoom = async () => {
    const url = `${window.location.origin}/?room=${view.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const showUknowButton =
    view.phase === 'playing' &&
    me &&
    !me.eliminated &&
    ((view.myHand.length === 2 && !me.uknowPreArmed) ||
      (view.myHand.length === 1 && !me.uknowCalled));

  const colorStyle = ACTIVE_COLOR_STYLES[view.activeColor];
  const activeSeatAngle = view.currentTurnPlayerId
    ? seatLookup.get(view.currentTurnPlayerId)?.angleDeg ?? 180
    : 180;

  // Last 3-4 played cards visible underneath in the discard pile
  const visibleDiscardStack =
    view.recentDiscards?.length > 0
      ? view.recentDiscards
      : view.topCard
        ? [view.topCard]
        : [];

  const lastEvt = view.lastEvent;
  const lastEvtOrigin = lastEvt ? seatLookup.get(lastEvt.playerId)?.vector ?? { x: 0, y: 210 } : { x: 0, y: 210 };

  const showServerColorModal =
    (view.pendingAction?.type === 'choose_color' || view.pendingAction?.type === 'roulette_color') &&
    view.pendingAction.playerId === view.myPlayerId;
  const isRouletteColorPick = view.pendingAction?.type === 'roulette_color';
  const showSwapModal =
    view.pendingAction?.type === 'swap_hand' && view.pendingAction.playerId === view.myPlayerId;
  // Private draw visibility: ONLY the victim sees the Color Roulette card-reveal modal
  const showRouletteModal =
    Boolean(view.rouletteEvent) &&
    view.rouletteEvent?.victimId === view.myPlayerId &&
    view.rouletteEvent?.revealedCards.length > 0 &&
    view.rouletteEvent?.id !== dismissedRouletteId;

  const rouletteWaitingVictim =
    view.pendingAction?.type === 'roulette_color' &&
    view.pendingAction.playerId !== view.myPlayerId
      ? view.players.find((p) => p.id === view.pendingAction?.playerId) ?? null
      : null;

  const rouletteObserverBanner =
    view.rouletteEvent &&
    view.rouletteEvent.victimId !== view.myPlayerId &&
    now - view.rouletteEvent.createdAt < 4500
      ? view.rouletteEvent
      : null;

  const activeOpponents = opponents.filter((o) => !o.eliminated);
  const myDanger = Boolean(me && !me.eliminated && view.myHand.length >= DANGER_THRESHOLD);
  const isDenseTable = view.players.length >= 7;
  const totalTurnSec = Math.round(TURN_DURATION_MS / 1000);
  const myTimerPct = Math.max(0, Math.min(100, (turnSecondsLeft / totalTurnSec) * 100));

  // Keep only essential critical alerts (UKNOW call/catch, Mercy 25-card elimination); ignore routine play-by-play
  const criticalAlert = useMemo(() => {
    for (let i = view.logs.length - 1; i >= 0; i--) {
      const entry = view.logs[i];
      if (now - entry.timestamp > 5000) break;
      const isMercy = entry.tone === 'danger' && entry.message.includes('MERCY RULE');
      const isUknow = entry.tone === 'uknow';
      if (isMercy || isUknow) {
        return entry;
      }
    }
    return null;
  }, [view.logs, now]);

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col justify-between bg-[#0D0F14] relative">
      {/* Ambient Room Lighting */}
      <div
        className={`pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[720px] h-[520px] rounded-full blur-[160px] transition-colors duration-700 ${colorStyle.glow}`}
      />

      {/* Top-Left Compact Logo (credit hidden during active match) */}
      <CornerWatermark showCredit={view.phase !== 'playing'} />

      {/* Top-Right Floating Three-Dot Menu */}
      <div ref={menuRef} className="fixed top-3 right-3 z-50 flex flex-col items-end">
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="Game menu"
          aria-expanded={menuOpen}
          className="w-9 h-9 rounded-full glass-panel border border-white/20 flex items-center justify-center text-slate-200 hover:text-white hover:bg-white/15 shadow-lg transition-colors"
        >
          <MoreVertical className="w-4 h-4" />
        </button>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -6 }}
              transition={{ duration: 0.16 }}
              className="mt-2 w-56 rounded-2xl border border-white/15 bg-[#12151F]/95 backdrop-blur-xl shadow-2xl p-1.5 text-xs text-slate-200"
            >
              {/* 1. Room Code & Round Info */}
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] mb-1">
                <div>
                  <p className="font-mono font-bold text-white">Room: {view.roomCode}</p>
                  <p className="text-[10px] text-slate-400">Round {view.roundNumber}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleCopyRoom();
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" /> Copy
                    </>
                  )}
                </button>
              </div>

              {/* 2. Sound Toggle */}
              <button
                type="button"
                onClick={() => {
                  handleToggleMute();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 transition-colors text-left font-medium"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                )}
                <span>{muted ? 'Sound: Muted (Tap to Unmute)' : 'Sound: On (Tap to Mute)'}</span>
              </button>

              {/* 3. Rules */}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenRules();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 transition-colors text-left font-medium"
              >
                <HelpCircle className="w-4 h-4 text-sky-400" />
                <span>Rules &amp; Card Guide</span>
              </button>

              {/* 4. Fullscreen Toggle */}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onToggleFullscreen();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 transition-colors text-left font-medium"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4 text-amber-300" />
                ) : (
                  <Maximize2 className="w-4 h-4 text-amber-300" />
                )}
                <span>{isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
              </button>

              <div className="my-1 border-t border-white/10" />

              {/* 5. Leave Game */}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onLeave();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-rose-300 hover:bg-rose-500/20 transition-colors text-left font-semibold"
              >
                <LogOut className="w-4 h-4" />
                <span>Leave Game</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main 3D-Perspective Oval Table Area */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-2 sm:px-3 pt-2 pb-1">
        <div
          className={`relative w-full max-w-6xl flex items-center justify-center ${
            isShortLandscape
              ? 'h-[clamp(225px,62dvh,325px)]'
              : 'h-[clamp(280px,60dvh,530px)]'
          }`}
        >
          {/* 3D Perspective Balanced Oval Felt Table (centered cleanly inside opponent horseshoe) */}
          <div
            className="relative z-0 flex items-center justify-center"
            style={{
              perspective: '1100px',
              width: isShortLandscape ? 'min(64vw, 500px)' : 'min(70vw, 660px)',
              height: isShortLandscape ? 'min(46dvh, 210px)' : 'min(50dvh, 320px)',
              marginTop: isShortLandscape ? '18px' : '24px',
            }}
          >
            <div
              className="relative w-full h-full rounded-[9999px] p-2 sm:p-3 shadow-[0_24px_60px_rgba(0,0,0,0.85)] border-[3px] border-black"
              style={{
                transform: 'rotateX(14deg)',
                background: 'linear-gradient(180deg, #252936 0%, #101219 100%)',
              }}
            >
              {/* Inner Stitched Rim + Dark Emerald-Obsidian Felt */}
              <div
                className="relative w-full h-full rounded-[9999px] border-2 border-emerald-400/20 overflow-hidden flex items-center justify-center shadow-[inset_0_10px_36px_rgba(0,0,0,0.85)]"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 45%, #143D30 0%, #0C261D 55%, #07130F 100%)',
                }}
              >
                {/* Faint UKNOW Felt Watermark */}
                <span className="pointer-events-none select-none font-display font-black text-3xl sm:text-6xl tracking-[0.22em] text-white/[0.045]">
                  UKNOW
                </span>

                {/* Orbiting Curved Direction Arrows Ring (18s rotation, 0.6s Reverse flip) */}
                <motion.div
                  key={`dir-flip-${view.direction}`}
                  initial={{ scale: 1.16, opacity: 1 }}
                  animate={{ scale: 1, opacity: 0.85 }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute w-40 h-40 sm:w-64 sm:h-64 flex items-center justify-center"
                >
                  <motion.div
                    animate={{ rotate: view.direction === 1 ? [0, 360] : [0, -360] }}
                    transition={{ repeat: Infinity, duration: 18, ease: 'linear' }}
                    className="w-full h-full"
                  >
                    <svg
                      viewBox="0 0 220 220"
                      className="w-full h-full"
                      style={{
                        transform: view.direction === -1 ? 'scaleX(-1)' : undefined,
                        filter: `drop-shadow(0 0 10px ${colorStyle.ring})`,
                      }}
                    >
                      {[0, 90, 180, 270].map((deg) => (
                        <g key={deg} transform={`rotate(${deg} 110 110)`}>
                          <path
                            d="M 202.7 134.9 A 96 96 0 0 1 139.7 201.3"
                            fill="none"
                            stroke={colorStyle.ring}
                            strokeWidth="3.2"
                            strokeLinecap="round"
                            opacity="0.9"
                          />
                          <polygon
                            points="130,203.9 145.2,206.8 140.4,193.6"
                            fill={colorStyle.ring}
                          />
                        </g>
                      ))}
                    </svg>
                  </motion.div>
                </motion.div>

                {/* Bright Glowing Directional Triangle Pointer Toward Active Seat */}
                <motion.div
                  animate={{ rotate: activeSeatAngle }}
                  transition={{ type: 'spring', stiffness: 170, damping: 24 }}
                  className="pointer-events-none absolute w-44 h-44 sm:w-72 sm:h-72 flex items-start justify-center"
                >
                  <div
                    className="w-0 h-0 -mt-1 drop-shadow-[0_0_12px_rgba(255,255,255,0.9)]"
                    style={{
                      borderLeft: '9px solid transparent',
                      borderRight: '9px solid transparent',
                      borderBottom: `15px solid ${colorStyle.ring}`,
                    }}
                  />
                </motion.div>
              </div>
            </div>
          </div>

          {/* Outer Horseshoe Opponent Seats (z-30, strictly above/outside center piles) */}
          <div className="pointer-events-none absolute inset-0 z-30">
            {opponents.map((opp, idx) => {
              const slot = seatSlots[idx] ?? seatSlots[0];
              return (
                <div
                  key={opp.id}
                  style={{ left: slot.left, top: slot.top }}
                  className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
                >
                  <OpponentSeat
                    player={opp}
                    compact={isShortLandscape}
                    dense={isDenseTable}
                    fanSide={slot.fanSide}
                    isCurrentTurn={view.currentTurnPlayerId === opp.id && view.phase === 'playing'}
                    turnSecondsLeft={turnSecondsLeft}
                    onCatch={(targetId) =>
                      onAction({ type: 'CATCH_UKNOW', targetPlayerId: targetId })
                    }
                  />
                </div>
              );
            })}
          </div>

          {/* Center Interactive Piles (z-10, strictly inside middle of oval table) */}
          <div
            className="absolute z-10 flex items-center gap-4 sm:gap-8"
            style={{ marginTop: isShortLandscape ? '18px' : '24px' }}
          >
            {/* 3D Angled Draw Pile Stack */}
            <div className="flex flex-col items-center gap-1.5">
              <div className="relative">
                {/* Physical 3D deck thickness layers */}
                <div
                  className="absolute inset-0 translate-x-1.5 translate-y-2 rounded-2xl border-2 border-black bg-[#0B0B0D]"
                  aria-hidden="true"
                />
                <div
                  className="absolute inset-0 translate-x-0.5 translate-y-1 rounded-2xl border-2 border-black bg-[#15171F]"
                  aria-hidden="true"
                />
                <CardView
                  faceDown
                  size="pile"
                  onClick={
                    isMyTurn && view.pendingDrawCount === 0 && !view.hasDrawnThisTurn
                      ? () => {
                          soundEngine.playCardDraw();
                          onAction({ type: 'DRAW_CARD' });
                        }
                      : undefined
                  }
                  className={
                    isMyTurn &&
                    view.pendingDrawCount === 0 &&
                    !view.hasDrawnThisTurn &&
                    !hasPlayableInHand
                      ? 'ring-[3px] ring-[#FFD12A] shadow-[0_0_28px_rgba(255,209,42,0.55)]'
                      : ''
                  }
                />
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded-full bg-black border border-white/25 font-mono text-[10px] font-bold text-white shadow">
                  {view.drawPileCount}
                </span>
              </div>
              <span className="mt-0.5 text-[10px] font-bold text-slate-300 drop-shadow">
                {isMyTurn &&
                view.pendingDrawCount === 0 &&
                !view.hasDrawnThisTurn &&
                !hasPlayableInHand
                  ? 'Tap to Draw!'
                  : 'Draw Deck'}
              </span>
            </div>

            {/* Discard Pile (Last 3-4 Played Cards + Silkier Flight Drop + 120ms Discard All Stagger) */}
            <div className="flex flex-col items-center gap-1 relative">
              <div className="relative w-[clamp(54px,7.5vw,84px)] h-[clamp(78px,11vw,124px)] flex items-center justify-center">
                <AnimatePresence initial={false}>
                  {visibleDiscardStack.map((card, idx) => {
                    const landing = getCardLandingTransform(card.id);
                    const isNewlyPlayed =
                      Boolean(lastEvt) &&
                      (lastEvt!.type === 'play' || lastEvt!.type === 'discard_all') &&
                      lastEvt!.cardIds.includes(card.id);
                    const staggerPos = isNewlyPlayed
                      ? Math.max(0, lastEvt!.cardIds.indexOf(card.id))
                      : 0;

                    return (
                      <motion.div
                        key={card.id}
                        style={{ zIndex: idx + 1 }}
                        className="absolute inset-0 flex items-center justify-center"
                        initial={
                          isNewlyPlayed
                            ? {
                                x: lastEvtOrigin.x,
                                y: lastEvtOrigin.y,
                                scale: 0.72,
                                rotate: -22,
                                opacity: 0.65,
                              }
                            : {
                                scale: 0.9,
                                opacity: 0.85,
                                rotate: landing.rotate,
                              }
                        }
                        animate={{
                          x: landing.x,
                          y: landing.y,
                          scale: isNewlyPlayed ? [0.72, 1.12, 1] : 1,
                          rotate: landing.rotate,
                          opacity: 1,
                        }}
                        transition={{
                          type: 'spring',
                          stiffness: 170,
                          damping: 24,
                          mass: 1.1,
                          delay: isNewlyPlayed ? staggerPos * 0.12 : 0,
                        }}
                      >
                        <CardView card={card} size="pile" />
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {/* Live Stack Penalty Counter Badge */}
                <AnimatePresence>
                  {view.pendingDrawCount > 0 && (
                    <motion.div
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.4, opacity: 0 }}
                      className="absolute -top-3 -right-3.5 z-30 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#C81D11] to-[#E5A913] text-white font-display font-black text-xs sm:text-sm shadow-[3px_3px_0px_#000] border-2 border-black animate-bounce"
                    >
                      <Flame className="w-3.5 h-3.5 fill-current" />+{view.pendingDrawCount}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Active Color + Direction Pill */}
              <div className="mt-0.5 flex items-center gap-1.5">
                <span
                  className={`px-2.5 py-0.5 rounded-full border-2 text-[10px] font-black uppercase tracking-wider shadow-[2px_2px_0px_#000] ${colorStyle.pill}`}
                >
                  {colorStyle.label}
                </span>
                <span
                  className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-black/80 border border-white/20 text-white"
                  title={view.direction === 1 ? 'Clockwise' : 'Counter-Clockwise'}
                >
                  {view.direction === 1 ? (
                    <RotateCw className="w-3 h-3" />
                  ) : (
                    <RotateCcw className="w-3 h-3" />
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Transient Card Draw Flight Animations (0.5s smooth ease) */}
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            {flyingDraws.map((item) => (
              <motion.div
                key={item.id}
                initial={{ x: -54, y: 12, scale: 0.85, rotate: -10, opacity: 1 }}
                animate={{ x: item.toX, y: item.toY, scale: 0.5, rotate: 14, opacity: 0.12 }}
                transition={{
                  duration: 0.5,
                  ease: [0.22, 1, 0.36, 1],
                  delay: item.delay,
                }}
                className="absolute"
              >
                <CardView faceDown size="xs" />
              </motion.div>
            ))}
          </div>
        </div>

        {/* Turn Contextual Action Bar */}
        <div
          className={`flex flex-wrap items-center justify-center gap-2 shrink-0 ${
            isShortLandscape ? 'mt-0 min-h-[28px]' : 'mt-1 min-h-[40px]'
          }`}
        >
          {isMyTurn && view.pendingDrawCount > 0 && (
            <button
              type="button"
              onClick={() => onAction({ type: 'ACCEPT_DRAW_PENALTY' })}
              className="px-5 py-2 rounded-2xl bg-[#C81D11] hover:bg-rose-600 border-2 border-black text-white font-display font-extrabold text-sm shadow-[4px_4px_0px_#000] transition-transform active:translate-y-0.5"
            >
              Take +{view.pendingDrawCount} Cards
              {hasPlayableInHand ? ` (or stack +${view.lastDrawValue}+)` : ''}
            </button>
          )}

          {isMyTurn &&
            view.pendingDrawCount === 0 &&
            view.hasDrawnThisTurn &&
            drawnPlayableCard && (
              <>
                <button
                  type="button"
                  onClick={() => handleCardClick(drawnPlayableCard)}
                  className="px-5 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-2 border-black text-black font-display font-black text-sm shadow-[4px_4px_0px_#000] transition-transform active:translate-y-0.5"
                >
                  Play Drawn Card
                </button>
                <button
                  type="button"
                  onClick={() => onAction({ type: 'PASS_AFTER_DRAW' })}
                  className="px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white transition-colors"
                >
                  Keep &amp; Pass Turn
                </button>
              </>
            )}

          {isMyTurn && view.pendingDrawCount === 0 && !view.hasDrawnThisTurn && !hasPlayableInHand && (
            <span className="px-4 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-200 text-xs font-semibold">
              No playable card — tap Draw Deck to draw 1 card!
            </span>
          )}

          {/* Essential Critical Alerts Only (UKNOW call/catch, Mercy 25-card elimination, Color Roulette) */}
          {rouletteWaitingVictim && (
            <span className="px-4 py-1 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold animate-pulse">
              {rouletteWaitingVictim.name} is choosing a color for Color Roulette...
            </span>
          )}
          {!rouletteWaitingVictim && rouletteObserverBanner && (
            <span className="px-4 py-1 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-100 text-xs font-bold">
              {rouletteObserverBanner.victimName} chose{' '}
              {rouletteObserverBanner.targetColor.toUpperCase()} and drew{' '}
              {rouletteObserverBanner.revealedCount} card
              {rouletteObserverBanner.revealedCount === 1 ? '' : 's'} for Color Roulette!
            </span>
          )}
          {!rouletteWaitingVictim && !rouletteObserverBanner && criticalAlert && (
            <motion.span
              key={criticalAlert.id}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`px-4 py-1 rounded-full border text-xs font-extrabold tracking-wide ${
                criticalAlert.tone === 'danger'
                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                  : 'bg-amber-500/20 border-amber-400/50 text-amber-200'
              }`}
            >
              {criticalAlert.message}
            </motion.span>
          )}
          {error && (
            <span className="text-center text-xs text-rose-400 font-semibold">{error}</span>
          )}
        </div>
      </main>

      {/* Bottom Current Player Area */}
      <footer
        className={`relative z-20 bg-gradient-to-t from-black/85 via-black/50 to-transparent shrink-0 ${
          isShortLandscape ? 'pb-1 pt-0.5' : 'pb-3 pt-1'
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            {me && (
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border ${
                  me.eliminated
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : isMyTurn
                      ? 'bg-emerald-500/15 border-emerald-400/60 text-white shadow-[0_0_18px_rgba(16,185,129,0.28)]'
                      : 'bg-white/[0.06] border-white/10 text-slate-300'
                }`}
              >
                <span className="font-semibold text-xs sm:text-sm">
                  {me.name} <span className="text-slate-400">(You)</span>
                </span>
                <span className="font-mono text-xs font-bold px-1.5 py-0.5 rounded bg-black/40">
                  {view.myHand.length}/{MERCY_LIMIT}
                </span>
                {isMyTurn && (
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black text-emerald-300">
                      YOUR TURN • {turnSecondsLeft}s / {totalTurnSec}s
                    </span>
                    <div className="w-12 h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-500"
                        style={{ width: `${myTimerPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {myDanger && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-500/20 border border-orange-500/50 text-orange-200 text-xs font-extrabold animate-pulse">
                <AlertTriangle className="w-3.5 h-3.5" /> DANGER: {MERCY_LIMIT - view.myHand.length}{' '}
                FROM ELIMINATION!
              </span>
            )}

            {me?.uknowPreArmed && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold">
                UKNOW Armed!
              </span>
            )}
          </div>

          <AnimatePresence>
            {showUknowButton && (
              <motion.button
                type="button"
                initial={{ scale: 0.75, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.75, opacity: 0 }}
                whileHover={{ scale: 1.07 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  soundEngine.playUknowShout();
                  onAction({ type: 'CALL_UKNOW' });
                }}
                className={`rounded-2xl bg-gradient-to-r from-[#C81D11] via-[#E5A913] to-[#C81D11] text-white font-display font-black tracking-wider uppercase border-2 border-black shadow-[4px_4px_0px_#000,0_0_24px_rgba(229,169,19,0.55)] animate-pulse ${
                  isShortLandscape ? 'px-4 py-1 text-xs' : 'px-6 py-2.5 text-base'
                }`}
              >
                UKNOW!
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {me?.eliminated ? (
          <div className="my-4 flex items-center justify-center gap-2 text-rose-300 font-display font-bold text-sm sm:text-base">
            <Skull className="w-5 h-5" /> You were eliminated by the 25-Card Mercy Rule — spectating
            round
          </div>
        ) : (
          <PlayerHand
            cards={view.myHand}
            isMyTurn={isMyTurn}
            lastDrawnCardId={view.lastDrawnCardId}
            canPlayCard={canPlayCard}
            onPlayCard={handleCardClick}
            compact={isShortLandscape}
          />
        )}
      </footer>

      {/* Modals */}
      {(wildPendingCard || showServerColorModal) && (
        <ColorPickerModal
          title={isRouletteColorPick ? 'Color Roulette — Pick a Color!' : 'Choose Active Color'}
          subtitle={
            isRouletteColorPick
              ? 'Draw cards until revealing an exact color match (Wilds do NOT count!).'
              : undefined
          }
          secondsLeft={showServerColorModal ? turnSecondsLeft : undefined}
          onSelectColor={(color) => {
            if (showServerColorModal) {
              onAction({ type: 'CHOOSE_COLOR', color });
            } else if (wildPendingCard) {
              onAction({ type: 'PLAY_CARD', cardId: wildPendingCard.id, chosenColor: color });
              setWildPendingCard(null);
            }
          }}
          onCancel={wildPendingCard ? () => setWildPendingCard(null) : undefined}
        />
      )}

      {showSwapModal && (
        <SwapHandModal
          opponents={activeOpponents}
          secondsLeft={turnSecondsLeft}
          onSelectOpponent={(targetPlayerId) => onAction({ type: 'SWAP_HAND', targetPlayerId })}
        />
      )}

      {showRouletteModal && view.rouletteEvent && (
        <RouletteModal
          event={view.rouletteEvent}
          onDismiss={() => setDismissedRouletteId(view.rouletteEvent!.id)}
        />
      )}

      {view.phase === 'round_over' && view.roundSummary && (
        <RoundSummaryModal
          summary={view.roundSummary}
          roundNumber={view.roundNumber}
          roomCode={view.roomCode}
          onNextRound={() => onAction({ type: 'NEXT_ROUND' })}
        />
      )}
    </div>
  );
};
