import type { ClientAction, ClientGameView } from '../../engine/types';

export type TransportKind = 'local' | 'realtime' | 'server';

export interface RoomConnectionEvents {
  onStateChange: (view: ClientGameView) => void;
  onError: (message: string) => void;
  onStatusChange?: (status: 'connecting' | 'connected' | 'reconnecting' | 'offline') => void;
}

export interface RoomTransport {
  readonly kind: TransportKind;
  readonly roomCode: string;
  readonly playerId: string;
  dispatch: (action: ClientAction) => Promise<void>;
  disconnect: () => void;
}
