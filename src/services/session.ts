const SESSION_ID_KEY = 'uknow_guest_session_id';
const PLAYER_NAME_KEY = 'uknow_player_name';
const LAST_ROOM_KEY = 'uknow_last_room';

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getGuestSessionId(): string {
  try {
    const existing = localStorage.getItem(SESSION_ID_KEY);
    if (existing) return existing;
    const created = generateId();
    localStorage.setItem(SESSION_ID_KEY, created);
    return created;
  } catch {
    return generateId();
  }
}

export function setGuestSessionId(id: string): void {
  try {
    localStorage.setItem(SESSION_ID_KEY, id);
  } catch {
    // ignore
  }
}

export function getSavedPlayerName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): void {
  try {
    localStorage.setItem(PLAYER_NAME_KEY, name.trim().slice(0, 18));
  } catch {
    // ignore
  }
}

export interface SavedRoomSession {
  roomCode: string;
  mode: 'local' | 'realtime' | 'server';
  updatedAt: number;
}

export function getSavedRoom(): SavedRoomSession | null {
  try {
    const raw = localStorage.getItem(LAST_ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedRoomSession;
    // Expire stale room links after 6 hours
    if (Date.now() - parsed.updatedAt > 6 * 60 * 60 * 1000) {
      localStorage.removeItem(LAST_ROOM_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveRoom(roomCode: string, mode: SavedRoomSession['mode']): void {
  try {
    localStorage.setItem(
      LAST_ROOM_KEY,
      JSON.stringify({ roomCode: roomCode.toUpperCase(), mode, updatedAt: Date.now() }),
    );
  } catch {
    // ignore
  }
}

export function clearSavedRoom(): void {
  try {
    localStorage.removeItem(LAST_ROOM_KEY);
  } catch {
    // ignore
  }
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
