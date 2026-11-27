import type { RealtimeChannel } from '@supabase/supabase-js';
import { decideBotAction } from '../../engine/bot';
import {
  addOrReconnectPlayer,
  applyGameAction,
  createLobbyState,
  resolveExpiredTurn,
  sanitizeStateForPlayer,
  setPlayerConnection,
} from '../../engine/rules';
import type { ClientAction, ClientGameView, GameMode, ServerGameState } from '../../engine/types';
import { supabase } from '../supabaseClient';
import type { RoomConnectionEvents, RoomTransport } from './types';

const HOST_BACKUP_PREFIX = 'uknow_rt_host_';

interface BroadcastPayload {
  type: 'state_sync' | 'join_request' | 'client_action' | 'action_error';
  senderId: string;
  targetId?: string;
  playerName?: string;
  action?: ClientAction;
  views?: Record<string, ClientGameView>;
  message?: string;
  revision?: number;
}

function loadHostBackup(roomCode: string): ServerGameState | null {
  try {
    const raw = localStorage.getItem(`${HOST_BACKUP_PREFIX}${roomCode.toUpperCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ServerGameState;
    return parsed;
  } catch {
    return null;
  }
}

function saveHostBackup(state: ServerGameState): void {
  try {
    localStorage.setItem(`${HOST_BACKUP_PREFIX}${state.roomCode}`, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export async function connectSupabaseRealtimeRoom(
  roomCode: string,
  playerId: string,
  playerName: string,
  isCreator: boolean,
  events: RoomConnectionEvents,
  gameMode: GameMode = 'zero-mercy',
): Promise<RoomTransport> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const normalizedCode = roomCode.toUpperCase();
  let serverState: ServerGameState | null = null;
  let amIHost = isCreator;

  // Recover host state from localStorage if the host refreshed mid-game
  const backup = loadHostBackup(normalizedCode);
  if (backup && backup.players.some((p) => p.id === playerId && p.isHost)) {
    amIHost = true;
    serverState = addOrReconnectPlayer(backup, playerId, playerName).state;
  } else if (isCreator) {
    serverState = createLobbyState(normalizedCode, playerId, playerName, gameMode);
    saveHostBackup(serverState);
  }

  events.onStatusChange?.('connecting');

  const channel: RealtimeChannel = supabase.channel(`uknow:room:${normalizedCode}`, {
    config: {
      broadcast: { self: true },
      presence: { key: playerId },
    },
  });

  const broadcastStateToAll = (state: ServerGameState) => {
    saveHostBackup(state);
    const views: Record<string, ClientGameView> = {};
    for (const p of state.players) {
      if (!p.isBot) {
        views[p.id] = sanitizeStateForPlayer(state, p.id);
      }
    }
    void channel.send({
      type: 'broadcast',
      event: 'uknow',
      payload: {
        type: 'state_sync',
        senderId: playerId,
        views,
        revision: state.revision,
      } satisfies BroadcastPayload,
    });
  };

  let latestRevision = 0;

  channel.on('broadcast', { event: 'uknow' }, ({ payload }) => {
    const msg = payload as BroadcastPayload;

    if (msg.type === 'state_sync' && msg.views) {
      const myView = msg.views[playerId];
      if (myView && (msg.revision ?? 0) >= latestRevision) {
        latestRevision = msg.revision ?? latestRevision;
        events.onStateChange(myView);
      }
      return;
    }

    if (msg.type === 'action_error' && msg.targetId === playerId && msg.message) {
      events.onError(msg.message);
      return;
    }

    // Host-only authoritative handling
    if (!amIHost || !serverState) return;

    if (msg.type === 'join_request' && msg.senderId) {
      const res = addOrReconnectPlayer(
        serverState,
        msg.senderId,
        msg.playerName || 'Player',
      );
      if (res.error) {
        void channel.send({
          type: 'broadcast',
          event: 'uknow',
          payload: {
            type: 'action_error',
            senderId: playerId,
            targetId: msg.senderId,
            message: res.error,
          } satisfies BroadcastPayload,
        });
      } else {
        serverState = res.state;
        lastMoveAt = Date.now();
        broadcastStateToAll(serverState);
      }
      return;
    }

    if (msg.type === 'client_action' && msg.senderId && msg.action) {
      const res = applyGameAction(serverState, msg.senderId, msg.action);
      if (res.error) {
        void channel.send({
          type: 'broadcast',
          event: 'uknow',
          payload: {
            type: 'action_error',
            senderId: playerId,
            targetId: msg.senderId,
            message: res.error,
          } satisfies BroadcastPayload,
        });
      } else {
        serverState = res.state;
        lastMoveAt = Date.now();
        broadcastStateToAll(serverState);
      }
    }
  });

  channel.on('presence', { event: 'sync' }, () => {
    if (!amIHost || !serverState) return;
    const presenceState = channel.presenceState();
    const onlineIds = new Set(Object.keys(presenceState));
    let updated = serverState;
    for (const p of updated.players) {
      if (!p.isBot) {
        updated = setPlayerConnection(updated, p.id, onlineIds.has(p.id));
      }
    }
    if (updated !== serverState) {
      serverState = updated;
      broadcastStateToAll(serverState);
    }
  });

  await new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      reject(new Error('Timed out connecting to Supabase Realtime channel.'));
    }, 10_000);

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        window.clearTimeout(timeout);
        events.onStatusChange?.('connected');
        await channel.track({ playerId, name: playerName, onlineAt: Date.now() });

        if (amIHost && serverState) {
          broadcastStateToAll(serverState);
        } else {
          // Request seat & current state from host
          void channel.send({
            type: 'broadcast',
            event: 'uknow',
            payload: {
              type: 'join_request',
              senderId: playerId,
              playerName,
            } satisfies BroadcastPayload,
          });
        }
        resolve();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        window.clearTimeout(timeout);
        events.onStatusChange?.('reconnecting');
      }
    });
  });

  // Periodic rejoin retry if guest hasn't received state yet + host bot/timeout loop
  let lastMoveAt = Date.now();
  let joinRetries = 0;

  const broadcastStateAndResetPacing = (state: ServerGameState) => {
    lastMoveAt = Date.now();
    broadcastStateToAll(state);
  };

  const loop = window.setInterval(() => {
    if (!amIHost && latestRevision === 0 && joinRetries < 8) {
      joinRetries++;
      void channel.send({
        type: 'broadcast',
        event: 'uknow',
        payload: {
          type: 'join_request',
          senderId: playerId,
          playerName,
        } satisfies BroadcastPayload,
      });
    }

    if (!amIHost || !serverState || serverState.phase !== 'playing') return;
    const now = Date.now();

    const expired = resolveExpiredTurn(serverState, Math.random, now);
    if (expired) {
      serverState = expired;
      broadcastStateAndResetPacing(serverState);
      return;
    }

    if (now - lastMoveAt >= 1050) {
      const botDecision = decideBotAction(serverState);
      if (botDecision) {
        const res = applyGameAction(
          serverState,
          botDecision.botId,
          botDecision.action,
          Math.random,
          now,
        );
        if (!res.error) {
          serverState = res.state;
          broadcastStateAndResetPacing(serverState);
        }
      }
    }
  }, 250);

  return {
    kind: 'realtime',
    roomCode: normalizedCode,
    playerId,
    async dispatch(action: ClientAction) {
      if (amIHost && serverState) {
        const res = applyGameAction(serverState, playerId, action);
        if (res.error) {
          events.onError(res.error);
          return;
        }
        serverState = res.state;
        broadcastStateAndResetPacing(serverState);
        return;
      }

      await channel.send({
        type: 'broadcast',
        event: 'uknow',
        payload: {
          type: 'client_action',
          senderId: playerId,
          action,
        } satisfies BroadcastPayload,
      });
    },
    disconnect() {
      window.clearInterval(loop);
      void channel.untrack().finally(() => {
        void supabase?.removeChannel(channel);
      });
    },
  };
}
