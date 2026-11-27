import { decideBotAction } from '../../engine/bot';
import {
  addOrReconnectPlayer,
  applyGameAction,
  createLobbyState,
  resolveExpiredTurn,
  sanitizeStateForPlayer,
} from '../../engine/rules';
import type { ClientAction, GameMode, ServerGameState } from '../../engine/types';
import type { RoomConnectionEvents, RoomTransport } from './types';

const STORAGE_PREFIX = 'uknow_local_room_';

function loadLocalRoom(roomCode: string): ServerGameState | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${roomCode.toUpperCase()}`);
    if (!raw) return null;
    return JSON.parse(raw) as ServerGameState;
  } catch {
    return null;
  }
}

function saveLocalRoom(state: ServerGameState): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${state.roomCode}`, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function connectLocalRoom(
  roomCode: string,
  playerId: string,
  playerName: string,
  events: RoomConnectionEvents,
  gameMode: GameMode = 'zero-mercy',
): RoomTransport {
  let state: ServerGameState;
  const existing = loadLocalRoom(roomCode);

  if (existing) {
    const rejoined = addOrReconnectPlayer(existing, playerId, playerName);
    state = rejoined.state;
  } else {
    state = createLobbyState(roomCode, playerId, playerName, gameMode);
    // Pre-populate 1 AI bot so solo testing is ready in 1 click (host can add up to 9 or remove)
    state = applyGameAction(state, playerId, { type: 'ADD_BOT' }).state;
  }

  saveLocalRoom(state);
  events.onStatusChange?.('connected');
  events.onStateChange(sanitizeStateForPlayer(state, playerId));

  let lastMoveAt = Date.now();

  const timer = window.setInterval(() => {
    const now = Date.now();
    if (state.phase !== 'playing') return;

    // 1. Check 90s turn timeout
    const expired = resolveExpiredTurn(state, Math.random, now);
    if (expired) {
      lastMoveAt = now;
      state = expired;
      saveLocalRoom(state);
      events.onStateChange(sanitizeStateForPlayer(state, playerId));
      return;
    }

    // 2. Drive AI bots with a natural 1050ms pause between turns
    if (now - lastMoveAt >= 1050) {
      const botDecision = decideBotAction(state);
      if (botDecision) {
        const res = applyGameAction(state, botDecision.botId, botDecision.action, Math.random, now);
        if (!res.error) {
          lastMoveAt = now;
          state = res.state;
          saveLocalRoom(state);
          events.onStateChange(sanitizeStateForPlayer(state, playerId));
        }
      }
    }
  }, 250);

  return {
    kind: 'local',
    roomCode: state.roomCode,
    playerId,
    async dispatch(action: ClientAction) {
      const res = applyGameAction(state, playerId, action);
      if (res.error) {
        events.onError(res.error);
        return;
      }
      lastMoveAt = Date.now();
      state = res.state;
      saveLocalRoom(state);
      events.onStateChange(sanitizeStateForPlayer(state, playerId));
    },
    disconnect() {
      window.clearInterval(timer);
    },
  };
}
