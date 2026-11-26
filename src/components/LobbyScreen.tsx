import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  Check,
  Copy,
  Crown,
  Flame,
  HelpCircle,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react';
import type { ClientGameView } from '../engine/types';
import { MAX_PLAYERS } from '../engine/deck';
import type { TransportKind } from '../services/multiplayer/types';
import type { SavedRoomSession } from '../services/session';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { CardView } from './CardView';
import { CornerWatermark } from './CornerWatermark';
import { FullscreenButton } from './FullscreenButton';
import { UknowLogo } from './UknowLogo';

interface LobbyScreenProps {
  playerName: string;
  onChangeName: (name: string) => void;
  savedRoom: SavedRoomSession | null;
  roomState: ClientGameView | null;
  transportKind: TransportKind | null;
  connecting: boolean;
  error: string | null;
  onCreateOnlineRoom: () => void;
  onCreateSoloRoom: () => void;
  onJoinRoom: (code: string) => void;
  onRejoinSaved: () => void;
  onAddBot: () => void;
  onRemoveBot: (botId: string) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onOpenRules: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isShortLandscape: boolean;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  playerName,
  onChangeName,
  savedRoom,
  roomState,
  transportKind,
  connecting,
  error,
  onCreateOnlineRoom,
  onCreateSoloRoom,
  onJoinRoom,
  onRejoinSaved,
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
    const canStart = isHost && roomState.players.length >= 2;

    return (
      <div className="h-dvh w-screen overflow-hidden flex flex-col items-center justify-center p-2.5 sm:p-6 relative">
        <CornerWatermark />
        <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[620px] h-[620px] rounded-full bg-rose-600/15 blur-[130px]" />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className={`glass-panel w-full max-w-2xl max-h-[calc(100dvh-20px)] overflow-y-auto rounded-3xl relative z-10 ${
            isShortLandscape ? 'p-4' : 'p-6 sm:p-8'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 sm:pb-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-xl sm:text-2xl font-black tracking-tight bg-gradient-to-r from-rose-400 via-amber-300 to-sky-400 bg-clip-text text-transparent">
                  UKNOW
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/10 text-slate-300">
                  {transportKind === 'server'
                    ? 'Server Authoritative'
                    : transportKind === 'realtime'
                      ? 'Realtime Multiplayer'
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
                onClick={onOpenRules}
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

          {/* Room Code + Copy URL */}
          <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl bg-white/[0.03] border border-white/10 p-4">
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
          <div className="mt-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Players ({roomState.players.length}/{MAX_PLAYERS})
              </span>
              {isHost && roomState.players.length < MAX_PLAYERS && (
                <button
                  type="button"
                  onClick={onAddBot}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-xs font-bold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Add AI Bot
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {roomState.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-xs text-white shrink-0"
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
            <div className="mt-4 px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between gap-4">
            {isHost ? (
              <button
                type="button"
                disabled={!canStart}
                onClick={onStartGame}
                className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 via-amber-500 to-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-extrabold text-base shadow-lg shadow-rose-500/25 hover:brightness-110 transition-all"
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

  // Landing / Create or Join Screen
  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col justify-between p-3 sm:p-6 relative">
      {/* Ambient glows */}
      <div className="pointer-events-none absolute -top-44 -left-32 w-[500px] h-[500px] rounded-full bg-rose-600/15 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-44 -right-32 w-[500px] h-[500px] rounded-full bg-sky-600/15 blur-[130px]" />

      {/* Top-Right HUD Bar */}
      <div className="relative z-20 flex items-center justify-end gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenRules}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
        >
          <HelpCircle className="w-3.5 h-3.5" /> Rules
        </button>
        <FullscreenButton isFullscreen={isFullscreen} onToggle={onToggleFullscreen} />
      </div>

      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className={`w-full ${
            isShortLandscape
              ? 'max-w-4xl grid grid-cols-[0.82fr_1.18fr] gap-4 items-center max-h-full'
              : 'max-w-xl'
          }`}
        >
          {/* Header & Decorative Card Fan */}
          <div className={`text-center ${isShortLandscape ? 'mb-0 px-2' : 'mb-5'}`}>
            <div className={`flex items-center justify-center gap-2 ${isShortLandscape ? 'mb-2' : 'mb-4'}`}>
              <div className="-rotate-12 translate-y-2">
                <CardView size="xs" card={{ id: 'demo-1', color: 'red', kind: 'draw2' }} />
              </div>
              <div className="-translate-y-1 z-10">
                <CardView
                  size={isShortLandscape ? 'xs' : 'sm'}
                  card={{ id: 'demo-2', color: 'wild', kind: 'wild_draw10' }}
                />
              </div>
              <div className="rotate-12 translate-y-2">
                <CardView size="xs" card={{ id: 'demo-3', color: 'blue', kind: 'skip_everyone' }} />
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[10px] font-bold uppercase tracking-widest mb-1.5">
              <Flame className="w-3 h-3" /> 168-Card Deck
            </div>
            <div className="flex flex-col items-center">
              <UknowLogo size={isShortLandscape ? 'sm' : 'hero'} className="mx-auto" />
              <p className="mt-1 text-[10px] tracking-wide font-medium text-white/55">
                made by adarsh_124
              </p>
            </div>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
              Stackable +10s, Color Roulette, Hand Swaps &amp; the 25-Card Mercy Rule.
            </p>
          </div>

          <div
            className={`glass-panel rounded-3xl ${
              isShortLandscape ? 'p-4 space-y-2.5 max-h-[calc(100dvh-58px)] overflow-y-auto' : 'p-6 sm:p-7 space-y-4'
            }`}
          >
            {savedRoom && (
              <button
                type="button"
                disabled={connecting}
                onClick={onRejoinSaved}
                className="w-full flex items-center justify-between px-3.5 py-2 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-xs sm:text-sm font-semibold transition-colors"
              >
                <span className="flex items-center gap-2">
                  <RotateCcw className="w-4 h-4" />
                  Rejoin active room <strong className="font-mono">{savedRoom.roomCode}</strong>
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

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

            {/* Create Buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={connecting || !playerName.trim()}
                onClick={onCreateOnlineRoom}
                className={`flex items-center justify-center gap-1.5 px-3 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 disabled:opacity-45 text-white font-display font-bold shadow-lg shadow-rose-500/20 hover:brightness-110 transition-all ${
                  isShortLandscape ? 'py-2.5 text-xs' : 'py-3.5 text-sm'
                }`}
              >
                <Wifi className="w-4 h-4 shrink-0" />
                {isSupabaseConfigured ? 'Online Room' : 'Play Online'}
              </button>

              <button
                type="button"
                disabled={connecting || !playerName.trim()}
                onClick={onCreateSoloRoom}
                className={`flex items-center justify-center gap-1.5 px-3 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] disabled:opacity-45 border border-white/15 text-white font-display font-bold transition-all ${
                  isShortLandscape ? 'py-2.5 text-xs' : 'py-3.5 text-sm'
                }`}
              >
                <Bot className="w-4 h-4 text-sky-400 shrink-0" />
                Solo vs AI
              </button>
            </div>

            {!isSupabaseConfigured && !isShortLandscape && (
              <p className="text-[11px] text-slate-400 text-center">
                Supabase keys not configured — Solo vs AI Bots works immediately! Add{' '}
                <code className="text-slate-200">VITE_SUPABASE_URL</code> &amp;{' '}
                <code className="text-slate-200">VITE_SUPABASE_ANON_KEY</code> in{' '}
                <code className="text-slate-200">.env</code> for cross-device rooms.
              </p>
            )}

            {/* Join by Code */}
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
      </div>
    </div>
  );
};
