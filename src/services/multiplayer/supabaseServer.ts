import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Card, ClientAction, ClientGameView, GameMode, PublicPlayer } from '../../engine/types';
import { supabase } from '../supabaseClient';
import type { RoomConnectionEvents, RoomTransport } from './types';

interface RoomRow {
  room_code: string;
  public_state: Omit<ClientGameView, 'myPlayerId' | 'myHand'>;
  revision: number;
}

interface HandRow {
  room_code: string;
  player_id: string;
  hand: Card[];
}

export async function connectSupabaseServerRoom(
  roomCode: string,
  playerId: string,
  playerName: string,
  isCreator: boolean,
  events: RoomConnectionEvents,
  gameMode: GameMode = 'zero-mercy',
): Promise<RoomTransport> {
  if (!supabase) throw new Error('Supabase is not configured.');

  const normalizedCode = roomCode.toUpperCase();
  events.onStatusChange?.('connecting');

  // Join or create room via Edge Function
  const { data: initData, error: initErr } = await supabase.functions.invoke('uknow-action', {
    body: {
      operation: isCreator ? 'CREATE_OR_JOIN' : 'JOIN',
      roomCode: normalizedCode,
      playerName,
      gameMode,
    },
  });

  if (initErr) {
    throw new Error(initErr.message || 'Server Edge Function unavailable');
  }
  if (initData?.error) {
    throw new Error(initData.error);
  }

  let latestPublic: RoomRow['public_state'] | null = initData?.publicState ?? null;
  let latestHand: Card[] = initData?.hand ?? [];
  let privateRoulette: RoomRow['public_state']['rouletteEvent'] =
    initData?.publicState?.rouletteEvent ?? null;

  const emitCombined = () => {
    if (!latestPublic) return;
    const mergedRoulette =
      privateRoulette &&
      latestPublic.rouletteEvent &&
      privateRoulette.id === latestPublic.rouletteEvent.id &&
      privateRoulette.revealedCards.length > 0
        ? privateRoulette
        : latestPublic.rouletteEvent;

    events.onStateChange({
      ...latestPublic,
      rouletteEvent: mergedRoulette,
      myPlayerId: playerId,
      myHand: latestHand,
    });
  };

  emitCombined();

  const channel: RealtimeChannel = supabase
    .channel(`uknow-db:${normalizedCode}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'uknow_rooms',
        filter: `room_code=eq.${normalizedCode}`,
      },
      (payload) => {
        const row = payload.new as RoomRow | undefined;
        if (row?.public_state) {
          latestPublic = row.public_state;
          emitCombined();
        }
      },
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'uknow_hands',
        filter: `room_code=eq.${normalizedCode}`,
      },
      (payload) => {
        const row = payload.new as HandRow | undefined;
        if (row && row.player_id === playerId) {
          latestHand = row.hand ?? [];
          emitCombined();
        }
      },
    );

  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      events.onStatusChange?.('connected');
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      events.onStatusChange?.('reconnecting');
    }
  });

  // Periodic server tick for AI bots & 90s turn timeout
  const tickTimer = window.setInterval(async () => {
    if (!latestPublic || latestPublic.phase !== 'playing') return;
    const now = Date.now();
    const currentPlayer: PublicPlayer | undefined = latestPublic.players.find(
      (p) => p.id === latestPublic?.currentTurnPlayerId,
    );
    const pendingActor = latestPublic.pendingAction
      ? latestPublic.players.find((p) => p.id === latestPublic?.pendingAction?.playerId)
      : undefined;

    const hasAnyBot = latestPublic.players.some((p) => p.isBot && !p.eliminated);
    const hasVulnerablePlayer = latestPublic.players.some(
      (p) => !p.eliminated && p.uknowVulnerable && !p.uknowCalled,
    );
    const needsBotStep = Boolean(
      currentPlayer?.isBot || pendingActor?.isBot || (hasAnyBot && hasVulnerablePlayer),
    );
    const isExpired =
      (latestPublic.pendingAction && now >= latestPublic.pendingAction.expiresAt) ||
      now >= latestPublic.turnExpiresAt;

    if (needsBotStep || isExpired) {
      await supabase?.functions.invoke('uknow-action', {
        body: {
          operation: 'TICK',
          roomCode: normalizedCode,
        },
      });
    }
  }, 1100);

  return {
    kind: 'server',
    roomCode: normalizedCode,
    playerId,
    async dispatch(action: ClientAction) {
      const { data, error } = await supabase!.functions.invoke('uknow-action', {
        body: {
          operation: 'ACTION',
          roomCode: normalizedCode,
          action,
        },
      });
      if (error) {
        events.onError(error.message);
        return;
      }
      if (data?.error) {
        events.onError(data.error);
        return;
      }
      if (data?.publicState) {
        latestPublic = data.publicState;
        if (data.publicState.rouletteEvent?.revealedCards?.length > 0) {
          privateRoulette = data.publicState.rouletteEvent;
        }
      }
      if (data?.hand) latestHand = data.hand;
      emitCombined();
    },
    disconnect() {
      window.clearInterval(tickTimer);
      void supabase?.removeChannel(channel);
    },
  };
}
