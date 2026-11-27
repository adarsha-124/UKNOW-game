import type { GameMode } from '../../engine/types';
import { ensurePlayerIdentity, isSupabaseConfigured } from '../supabaseClient';
import { connectLocalRoom } from './localEngine';
import { connectSupabaseRealtimeRoom } from './supabaseRealtime';
import { connectSupabaseServerRoom } from './supabaseServer';
import type { RoomConnectionEvents, RoomTransport, TransportKind } from './types';

export interface ConnectRoomOptions {
  roomCode: string;
  playerName: string;
  isCreator: boolean;
  gameMode?: GameMode;
  preferredMode?: TransportKind | 'auto';
  events: RoomConnectionEvents;
}

export async function connectToRoom(options: ConnectRoomOptions): Promise<RoomTransport> {
  const envMode =
    (import.meta.env.VITE_MULTIPLAYER_MODE as TransportKind | 'auto' | undefined) ?? 'auto';
  const mode = options.preferredMode ?? envMode;
  const gameMode: GameMode = options.gameMode ?? 'zero-mercy';

  const { playerId, hasSupabaseAuth } = await ensurePlayerIdentity();

  if (mode === 'local' || !isSupabaseConfigured) {
    return connectLocalRoom(
      options.roomCode,
      playerId,
      options.playerName,
      options.events,
      gameMode,
    );
  }

  if (mode === 'server') {
    if (!hasSupabaseAuth) {
      throw new Error('Server-Authoritative mode requires Supabase Anonymous Auth to be enabled.');
    }
    return connectSupabaseServerRoom(
      options.roomCode,
      playerId,
      options.playerName,
      options.isCreator,
      options.events,
      gameMode,
    );
  }

  if (mode === 'realtime') {
    return connectSupabaseRealtimeRoom(
      options.roomCode,
      playerId,
      options.playerName,
      options.isCreator,
      options.events,
      gameMode,
    );
  }

  // Auto mode: try Server Edge Function when Anonymous Auth is active, else seamlessly use Realtime
  if (hasSupabaseAuth) {
    try {
      return await connectSupabaseServerRoom(
        options.roomCode,
        playerId,
        options.playerName,
        options.isCreator,
        options.events,
        gameMode,
      );
    } catch {
      // Edge function not deployed yet -> fall back to Host-Validated Supabase Realtime
    }
  }

  return connectSupabaseRealtimeRoom(
    options.roomCode,
    playerId,
    options.playerName,
    options.isCreator,
    options.events,
    gameMode,
  );
}
