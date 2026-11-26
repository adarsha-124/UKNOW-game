import { ensurePlayerIdentity, isSupabaseConfigured } from '../supabaseClient';
import { connectLocalRoom } from './localEngine';
import { connectSupabaseRealtimeRoom } from './supabaseRealtime';
import { connectSupabaseServerRoom } from './supabaseServer';
import type { RoomConnectionEvents, RoomTransport, TransportKind } from './types';

export interface ConnectRoomOptions {
  roomCode: string;
  playerName: string;
  isCreator: boolean;
  preferredMode?: TransportKind | 'auto';
  events: RoomConnectionEvents;
}

export async function connectToRoom(options: ConnectRoomOptions): Promise<RoomTransport> {
  const envMode =
    (import.meta.env.VITE_MULTIPLAYER_MODE as TransportKind | 'auto' | undefined) ?? 'auto';
  const mode = options.preferredMode ?? envMode;

  const { playerId, hasSupabaseAuth } = await ensurePlayerIdentity();

  if (mode === 'local' || !isSupabaseConfigured) {
    return connectLocalRoom(options.roomCode, playerId, options.playerName, options.events);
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
    );
  }

  if (mode === 'realtime') {
    return connectSupabaseRealtimeRoom(
      options.roomCode,
      playerId,
      options.playerName,
      options.isCreator,
      options.events,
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
  );
}
