import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  Copy,
  Crown,
  Flame,
  HelpCircle,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Shield,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react';
import { TWO_SIDE_MAX_PLAYERS, getMaxPlayersForMode } from '../engine/deck';
import type { ClientGameView, GameMode } from '../engine/types';
import type { TransportKind } from '../services/multiplayer/types';
import type { SavedRoomSession } from '../services/session';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { CornerWatermark } from './CornerWatermark';
import { FullscreenButton } from './FullscreenButton';
import { UknowLogo } from './UknowLogo';

interface LobbyScreenProps {
  playerName: string;
  onChangeName: (name: string) => void;
  selectedMode: GameMode | null;
  onSelectMode: (mode: GameMode | null) => void;
  savedRoom: SavedRoomSession | null;
  roomState: ClientGameView | null;
  transportKind: TransportKind | null;
  connecting: boolean;
  error: string | null;
  onCreateOnlineRoom: (mode: GameMode) => void;
  onCreateSoloRoom: (mode: GameMode) => void;
  onJoinRoom: (code: string) => void;
  onRejoinSaved: () => void;
  onChangeGameMode: (mode: GameMode) => void;
  onAddBot: () => void;
  onRemoveBot: (botId: string) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onOpenRules: (mode?: GameMode) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isShortLandscape: boolean;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  playerName,
  onChangeName,
  selectedMode,
  onSelectMode,
  savedRoom,
  roomState,
  transportKind,
  connecting,
  error,
  onCreateOnlineRoom,
  onCreateSoloRoom,
  onJoinRoom,
  onRejoinSaved,
  onChangeGameMode,
  onAddBot,
  onRemoveBot,
  onStartGame,
  onLeaveRoom,
  onOpenRules,
  isFullscreen,
  onToggleFullscreen,
  isShortLandscape,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopyInvite = async () => {
    if (!roomState) return;
    const shareUrl = `${window.location.origin}/?room=${roomState.roomCode}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  // Waiting Room View once inside a room
  if (roomState) {
    const me = roomState.players.find((p) => p.id === roomState.myPlayerId);
    const isHost = Boolean(me?.isHost);
    const isTwoSide = roomState.gameMode === 'two-side';
    const isExpansion = roomState.gameMode === 'zero-mercy-expansion';
    const maxPlayers = getMaxPlayersForMode(roomState.gameMode);
    const tooManyForTwoSide = !isTwoSide && roomState.players.length > TWO_SIDE_MAX_PLAYERS;
    const canStart = isHost && roomState.players.length >= 2 && roomState.players.length <= maxPlayers;

    return (
      <div className="h-dvh w-screen overflow-hidden flex flex-col items-center justify-center p-2.5 sm:p-6 relative">
        <CornerWatermark mode={roomState.gameMode} showCredit />
        <div
          className={`pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[620px] h-[620px] rounded-full blur-[130px] transition-colors duration-500 ${
            isTwoSide
              ? 'bg-violet-600/20'
              : isExpansion
                ? 'bg-[#C28840]/22'
                : 'bg-rose-600/15'
          }`}
        />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className={`glass-panel w-full max-w-2xl max-h-[calc(100dvh-20px)] overflow-y-auto rounded-3xl relative z-10 border ${
            isTwoSide
              ? 'border-violet-400/25'
              : isExpansion
                ? 'border-[#E6B87D]/35'
                : 'border-white/10'
          } ${isShortLandscape ? 'p-4' : 'p-6 sm:p-8'}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 sm:pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`font-display text-lg sm:text-2xl font-black tracking-tight bg-clip-text text-transparent ${
                    isTwoSide
                      ? 'bg-gradient-to-r from-violet-300 via-fuchsia-300 to-amber-300'
                      : isExpansion
                        ? 'bg-gradient-to-r from-[#FDE68A] via-[#E6B87D] to-[#D97706]'
                        : 'bg-gradient-to-r from-rose-400 via-amber-300 to-sky-400'
                  }`}
                >
                  {isTwoSide
                    ? 'UKNOW: Two Side'
                    : isExpansion
                      ? 'UKNOW: Zero Mercy Expansion'
                      : 'UKNOW: Zero Mercy'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/10 text-slate-300">
                  {transportKind === 'server'
                    ? 'Server Authoritative'
                    : transportKind === 'realtime'
                      ? 'Realtime'
                      : 'Solo vs AI'}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] sm:text-xs text-slate-400">
                Share the room code or link so friends can join on any device.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <FullscreenButton isFullscreen={isFullscreen} onToggle={onToggleFullscreen} />
              <button
                type="button"
                onClick={() => onOpenRules(roomState.gameMode)}
                className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-slate-300"
                title="Rules"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onLeaveRoom}
                className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300"
              >
                Leave
              </button>
            </div>
          </div>

          {/* Host Mode Switcher (synced live across room) */}
          <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/[0.03] border border-white/10 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Game Mode
              </span>
              {tooManyForTwoSide && (
                <span className="text-[10px] font-semibold text-amber-300">
                  (Two Side max {TWO_SIDE_MAX_PLAYERS} players)
                </span>
              )}
            </div>
            {isHost ? (
              <div className="inline-flex flex-wrap rounded-xl bg-black/40 p-1 border border-white/10 gap-1">
                <button
                  type="button"
                  onClick={() => onChangeGameMode('zero-mercy')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    roomState.gameMode === 'zero-mercy'
                      ? 'bg-gradient-to-r from-[#C81D11] to-[#E5A913] text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Zero Mercy (10P)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeGameMode('zero-mercy-expansion')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    isExpansion
                      ? 'bg-gradient-to-r from-[#8C4A19] via-[#C28840] to-[#B45309] text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Expansion (10P)
                </button>
                <button
                  type="button"
                  disabled={tooManyForTwoSide}
                  title={
                    tooManyForTwoSide
                      ? `Two Side supports up to ${TWO_SIDE_MAX_PLAYERS} players`
                      : 'Switch to UKNOW: Two Side'
                  }
                  onClick={() => onChangeGameMode('two-side')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                    isTwoSide
                      ? 'bg-gradient-to-r from-[#6D28D9] to-[#8B5CF6] text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Two Side (5P)
                </button>
              </div>
            ) : (
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                  isTwoSide
                    ? 'bg-violet-500/20 text-violet-200 border border-violet-400/35'
                    : isExpansion
                      ? 'bg-[#C28840]/20 text-[#FCD38D] border border-[#E6B87D]/40'
                      : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                }`}
              >
                {isTwoSide
                  ? 'UKNOW: Two Side'
                  : isExpansion
                    ? 'UKNOW: Zero Mercy Expansion'
                    : 'UKNOW: Zero Mercy'}
              </span>
            )}
          </div>

          {/* Room Code + Copy URL */}
          <div className="mt-3 sm:mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 sm:p-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                Room Code
              </span>
              <p className="font-mono text-2xl sm:text-3xl font-extrabold tracking-[0.22em] text-white">
                {roomState.roomCode}
              </p>
            </div>

            <button
              type="button"
              onClick={handleCopyInvite}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#0D0F14] font-display font-bold text-sm hover:bg-slate-200 transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Link Copied!' : 'Copy Room Link'}
            </button>
          </div>

          {/* Seated Players */}
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Players ({roomState.players.length}/{maxPlayers})
              </span>
              {isHost && roomState.players.length < maxPlayers && (
                <button
                  type="button"
                  onClick={onAddBot}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-xs font-bold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Add AI Bot
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {roomState.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-3 py-2 rounded-2xl bg-white/[0.04] border border-white/10"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center font-display font-bold text-xs text-white shrink-0"
                      style={{ background: p.avatarColor }}
                    >
                      {p.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-sm text-white truncate">
                          {p.name}
                          {p.id === roomState.myPlayerId && (
                            <span className="ml-1 text-xs text-slate-400">(You)</span>
                          )}
                        </span>
                        {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        {p.isBot && <Bot className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {p.isBot ? 'AI Strategist' : p.connected ? 'Online' : 'Reconnecting...'}
                      </span>
                    </div>
                  </div>

                  {isHost && p.isBot && (
                    <button
                      type="button"
                      onClick={() => onRemoveBot(p.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      title="Remove bot"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="mt-3 px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="mt-5">
            {isHost ? (
              <button
                type="button"
                disabled={!canStart}
                onClick={onStartGame}
                className={`w-full flex items-center justify-center gap-2 px-6 py-3 rounded-2xl disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-extrabold text-base shadow-lg hover:brightness-110 transition-all ${
                  isTwoSide
                    ? 'bg-gradient-to-r from-[#6D28D9] via-[#8B5CF6] to-[#6D28D9] shadow-violet-500/25'
                    : isExpansion
                      ? 'bg-gradient-to-r from-[#8C4A19] via-[#C28840] to-[#B45309] shadow-[#B45309]/30'
                      : 'bg-gradient-to-r from-[#C81D11] via-[#E5A913] to-[#C81D11] shadow-rose-500/25'
                }`}
              >
                <Play className="w-5 h-5 fill-current" />
                {roomState.players.length < 2
                  ? 'Add a Player or AI Bot to Start'
                  : `Deal Cards (${roomState.players.length} Players)`}
              </button>
            ) : (
              <div className="w-full text-center py-3 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-slate-300">
                Waiting for the host to start the match...
              </div>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  // Landing Hub & Mode-Themed Room Setup
  const isTwoSideSelected = selectedMode === 'two-side';
  const isExpansionSelected = selectedMode === 'zero-mercy-expansion';

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col justify-between p-2.5 sm:p-5 relative">
      {/* Mode-reactive ambient glows */}
      <div
        className={`pointer-events-none absolute -top-44 -left-32 w-[520px] h-[520px] rounded-full blur-[135px] transition-colors duration-700 ${
          isTwoSideSelected
            ? 'bg-violet-600/25'
            : isExpansionSelected
              ? 'bg-[#C28840]/25'
              : 'bg-rose-600/15'
        }`}
      />
      <div
        className={`pointer-events-none absolute -bottom-44 -right-32 w-[520px] h-[520px] rounded-full blur-[135px] transition-colors duration-700 ${
          isTwoSideSelected
            ? 'bg-fuchsia-600/20'
            : isExpansionSelected
              ? 'bg-[#B45309]/20'
              : 'bg-amber-500/15'
        }`}
      />

      {/* Top HUD Bar */}
      <div className="relative z-20 flex items-center justify-between gap-2 shrink-0">
        {selectedMode ? (
          <button
            type="button"
            onClick={() => onSelectMode(null)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> All Modes
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="font-display font-black text-base sm:text-lg tracking-tight bg-gradient-to-r from-[#FFE629] via-[#E6B87D] to-[#8B5CF6] bg-clip-text text-transparent">
              UKNOW
            </span>
            <span className="hidden sm:inline-block text-[11px] text-slate-400 font-medium">
              3-Mode Multiplayer Card Arena
            </span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenRules(selectedMode ?? 'zero-mercy')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5" /> Rules
          </button>
          <FullscreenButton isFullscreen={isFullscreen} onToggle={onToggleFullscreen} />
        </div>
      </div>

      {/* Main Content (Zero-Scroll 100dvh Center) */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center">
        <AnimatePresence mode="wait">
          {!selectedMode ? (
            /* STEP 1: TWO-MODE SELECTOR HUB */
            <motion.div
              key="mode-hub"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className="w-full max-w-5xl flex flex-col items-center justify-center max-h-full"
            >
              {savedRoom && (
                <button
                  type="button"
                  disabled={connecting}
                  onClick={onRejoinSaved}
                  className="mb-2 sm:mb-3.5 w-full max-w-md flex items-center justify-between px-4 py-1.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-xs sm:text-sm font-semibold transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <RotateCcw className="w-4 h-4" />
                    Rejoin active room <strong className="font-mono">{savedRoom.roomCode}</strong>
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <div className={`text-center ${isShortLandscape ? 'mb-2' : 'mb-4'}`}>
                <h1
                  className={`font-display font-black text-white tracking-tight ${
                    isShortLandscape ? 'text-lg' : 'text-2xl sm:text-4xl'
                  }`}
                >
                  Choose Your Game Mode
                </h1>
                <p className="text-[11px] sm:text-sm text-slate-400 mt-0.5">
                  Play Solo vs AI Bots or Online Across Devices
                </p>
              </div>

              <div className="w-full grid grid-cols-3 gap-2.5 sm:gap-4">
                {/* Mode 1: UKNOW: Zero Mercy */}
                <motion.div
                  whileHover={{ y: -4, scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => onSelectMode('zero-mercy')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onSelectMode('zero-mercy');
                  }}
                  className={`cursor-pointer glass-panel rounded-2xl sm:rounded-3xl border border-amber-400/35 hover:border-amber-300/75 bg-gradient-to-br from-rose-950/35 via-[#141720] to-amber-950/25 flex flex-col items-center justify-between text-center transition-all shadow-[0_14px_40px_rgba(200,29,17,0.2)] ${
                    isShortLandscape ? 'p-2.5' : 'p-4 sm:p-5'
                  }`}
                >
                  <div className="flex flex-col items-center">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-widest mb-1.5">
                      <Flame className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> Mode 1
                    </span>
                    <UknowLogo mode="zero-mercy" size={isShortLandscape ? 'corner' : 'sm'} />
                    <h2 className="mt-1.5 font-display font-extrabold text-xs sm:text-base text-white leading-tight">
                      UKNOW: Zero Mercy
                    </h2>
                    <p className="mt-1 text-[9px] sm:text-xs text-slate-300 leading-snug">
                      2–10P • 168 Cards • +6/+10 Stacking • 25-Card KO
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectMode('zero-mercy');
                    }}
                    className={`mt-2.5 w-full rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#C81D11] via-[#E5A913] to-[#C81D11] border-2 border-black text-white font-display font-black shadow-[3px_3px_0px_#000] hover:brightness-110 transition-all ${
                      isShortLandscape ? 'py-1.5 text-[11px]' : 'py-2.5 text-xs sm:text-sm'
                    }`}
                  >
                    Play Zero Mercy
                  </button>
                </motion.div>

                {/* Mode 2: UKNOW: Two Side */}
                <motion.div
                  whileHover={{ y: -4, scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => onSelectMode('two-side')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onSelectMode('two-side');
                  }}
                  className={`cursor-pointer glass-panel rounded-2xl sm:rounded-3xl border border-violet-500/45 hover:border-violet-400/85 bg-gradient-to-br from-violet-950/45 via-[#131020] to-fuchsia-950/25 flex flex-col items-center justify-between text-center transition-all shadow-[0_14px_40px_rgba(109,40,217,0.28)] ${
                    isShortLandscape ? 'p-2.5' : 'p-4 sm:p-5'
                  }`}
                >
                  <div className="flex flex-col items-center">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/20 border border-violet-400/40 text-violet-200 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-widest mb-1.5">
                      <Repeat className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> Mode 2
                    </span>
                    <UknowLogo mode="two-side" size={isShortLandscape ? 'corner' : 'sm'} />
                    <h2 className="mt-1.5 font-display font-extrabold text-xs sm:text-base text-white leading-tight">
                      UKNOW: Two Side
                    </h2>
                    <p className="mt-1 text-[9px] sm:text-xs text-slate-300 leading-snug">
                      2–5P • Double-Sided • Light &amp; Dark Sides • Peek
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectMode('two-side');
                    }}
                    className={`mt-2.5 w-full rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#6D28D9] via-[#8B5CF6] to-[#6D28D9] border-2 border-black text-white font-display font-black shadow-[3px_3px_0px_#000] hover:brightness-110 transition-all ${
                      isShortLandscape ? 'py-1.5 text-[11px]' : 'py-2.5 text-xs sm:text-sm'
                    }`}
                  >
                    Play Two Side
                  </button>
                </motion.div>

                {/* Mode 3: UKNOW: Zero Mercy Expansion */}
                <motion.div
                  whileHover={{ y: -4, scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => onSelectMode('zero-mercy-expansion')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onSelectMode('zero-mercy-expansion');
                  }}
                  className={`cursor-pointer glass-panel rounded-2xl sm:rounded-3xl border border-[#E6B87D]/45 hover:border-[#FCD38D]/85 bg-gradient-to-br from-[#3B2314]/55 via-[#18120D] to-[#5C3A21]/30 flex flex-col items-center justify-between text-center transition-all shadow-[0_14px_40px_rgba(194,136,64,0.25)] ${
                    isShortLandscape ? 'p-2.5' : 'p-4 sm:p-5'
                  }`}
                >
                  <div className="flex flex-col items-center">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#C28840]/20 border border-[#E6B87D]/45 text-[#FCD38D] text-[9px] sm:text-[10px] font-extrabold uppercase tracking-widest mb-1.5">
                      <Shield className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> Mode 3
                    </span>
                    <UknowLogo
                      mode="zero-mercy-expansion"
                      size={isShortLandscape ? 'corner' : 'sm'}
                    />
                    <h2 className="mt-1.5 font-display font-extrabold text-xs sm:text-base text-white leading-tight">
                      Zero Mercy Expansion
                    </h2>
                    <p className="mt-1 text-[9px] sm:text-xs text-slate-300 leading-snug">
                      2–10P • 196 Cards • Shield, Swap +4, +8 &amp; Skip x2
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectMode('zero-mercy-expansion');
                    }}
                    className={`mt-2.5 w-full rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#8C4A19] via-[#C28840] to-[#B45309] border-2 border-black text-white font-display font-black shadow-[3px_3px_0px_#000] hover:brightness-110 transition-all ${
                      isShortLandscape ? 'py-1.5 text-[11px]' : 'py-2.5 text-xs sm:text-sm'
                    }`}
                  >
                    Play Expansion
                  </button>
                </motion.div>
              </div>
            </motion.div>
          ) : (
            /* STEP 2: MODE-THEMED ROOM SETUP */
            <motion.div
              key={`setup-${selectedMode}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className={`w-full ${
                isShortLandscape
                  ? 'max-w-4xl grid grid-cols-[0.82fr_1.18fr] gap-4 items-center max-h-full'
                  : 'max-w-xl'
              }`}
            >
              {/* Mode Hero Header */}
              <div className={`text-center ${isShortLandscape ? 'mb-0 px-2' : 'mb-4'}`}>
                <div className="flex flex-col items-center">
                  <UknowLogo
                    mode={selectedMode}
                    size={isShortLandscape ? 'sm' : 'hero'}
                    className="mx-auto"
                  />
                  <p className="mt-1 text-[10px] tracking-wide font-medium text-white/55">
                    made by adarsha_124
                  </p>
                </div>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
                  {isTwoSideSelected
                    ? '2–5 Players • Double-Sided Deck • Light & Dark Sides'
                    : isExpansionSelected
                      ? '2–10 Players • 196 Cards • Wild Shield, Swap +4, +8 & Skip x2'
                      : '2–10 Players • 168-Card Chaos • +6/+10 Stacking • 25-Card Elimination'}
                </p>
              </div>

              {/* Room Actions Card */}
              <div
                className={`glass-panel rounded-3xl border ${
                  isTwoSideSelected
                    ? 'border-violet-400/35'
                    : isExpansionSelected
                      ? 'border-[#E6B87D]/35'
                      : 'border-amber-400/25'
                } ${
                  isShortLandscape
                    ? 'p-4 space-y-2.5 max-h-[calc(100dvh-64px)] overflow-y-auto'
                    : 'p-6 sm:p-7 space-y-4'
                }`}
              >
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Your Display Name
                  </label>
                  <input
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => onChangeName(e.target.value)}
                    placeholder="Enter nickname..."
                    className={`w-full px-3.5 rounded-2xl bg-white/[0.05] border border-white/15 focus:border-white/40 focus:outline-none text-white placeholder:text-slate-500 font-medium ${
                      isShortLandscape ? 'py-2 text-sm' : 'py-3'
                    }`}
                  />
                </div>

                {error && (
                  <div className="px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-300">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={connecting || !playerName.trim()}
                    onClick={() => onCreateOnlineRoom(selectedMode)}
                    className={`flex items-center justify-center gap-1.5 px-3 rounded-2xl disabled:opacity-45 text-white font-display font-bold shadow-lg hover:brightness-110 transition-all ${
                      isTwoSideSelected
                        ? 'bg-gradient-to-r from-[#6D28D9] to-[#8B5CF6] shadow-violet-500/25'
                        : isExpansionSelected
                          ? 'bg-gradient-to-r from-[#8C4A19] via-[#C28840] to-[#B45309] shadow-[#B45309]/25'
                          : 'bg-gradient-to-r from-[#C81D11] to-[#E5A913] shadow-rose-500/20'
                    } ${isShortLandscape ? 'py-2.5 text-xs' : 'py-3.5 text-sm'}`}
                  >
                    <Wifi className="w-4 h-4 shrink-0" />
                    {isSupabaseConfigured ? 'Online Room' : 'Play Online'}
                  </button>

                  <button
                    type="button"
                    disabled={connecting || !playerName.trim()}
                    onClick={() => onCreateSoloRoom(selectedMode)}
                    className={`flex items-center justify-center gap-1.5 px-3 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] disabled:opacity-45 border border-white/15 text-white font-display font-bold transition-all ${
                      isShortLandscape ? 'py-2.5 text-xs' : 'py-3.5 text-sm'
                    }`}
                  >
                    <Bot
                      className={`w-4 h-4 shrink-0 ${
                        isTwoSideSelected
                          ? 'text-violet-400'
                          : isExpansionSelected
                            ? 'text-[#E6B87D]'
                            : 'text-sky-400'
                      }`}
                    />
                    Solo vs AI
                  </button>
                </div>

                {!isSupabaseConfigured && !isShortLandscape && (
                  <p className="text-[11px] text-slate-400 text-center">
                    Supabase keys not configured — Solo vs AI Bots works immediately!
                  </p>
                )}

                <div className={`border-t border-white/10 ${isShortLandscape ? 'pt-2.5' : 'pt-4'}`}>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Join with Room Code
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="e.g. K7X9P2"
                      className={`flex-1 px-3.5 rounded-2xl bg-white/[0.05] border border-white/15 focus:border-white/40 focus:outline-none font-mono uppercase tracking-widest text-white placeholder:text-slate-500 ${
                        isShortLandscape ? 'py-1.5 text-sm' : 'py-2.5'
                      }`}
                    />
                    <button
                      type="button"
                      disabled={connecting || !joinCode.trim() || !playerName.trim()}
                      onClick={() => onJoinRoom(joinCode.trim())}
                      className={`px-4 rounded-2xl bg-white text-[#0D0F14] font-display font-bold text-sm disabled:opacity-40 hover:bg-slate-200 transition-colors ${
                        isShortLandscape ? 'py-1.5' : 'py-2.5'
                      }`}
                    >
                      Join
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Watermark on Mode Selector Hub */}
      <div className="relative z-20 text-center shrink-0">
        {!selectedMode && (
          <p className="text-[10px] tracking-wide font-medium text-white/50">
            made by adarsha_124
          </p>
        )}
      </div>
    </div>
  );
};
