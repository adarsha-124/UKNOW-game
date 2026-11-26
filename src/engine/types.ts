export type CardColor = 'red' | 'yellow' | 'green' | 'blue';
export type AnyCardColor = CardColor | 'wild';

export type CardKind =
  | 'number'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'draw4'
  | 'skip_everyone'
  | 'discard_all'
  | 'wild_reverse_draw4'
  | 'wild_draw6'
  | 'wild_draw10'
  | 'wild_color_roulette';

export interface Card {
  id: string;
  color: AnyCardColor;
  kind: CardKind;
  number?: number; // 0-9 when kind === 'number'
}

export type PlayDirection = 1 | -1; // 1 = clockwise, -1 = counter-clockwise
export type GamePhase = 'lobby' | 'playing' | 'round_over';

export interface Player {
  id: string; // stable guest session ID or bot ID
  name: string;
  avatarColor: string;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
  seatIndex: number;
  hand: Card[];
  score: number;
  eliminated: boolean;
  eliminatedBy: string | null;
  uknowPreArmed: boolean;
  uknowCalled: boolean;
  uknowVulnerable: boolean;
  uknowVulnerableSince?: number | null;
}

export interface PublicPlayer {
  id: string;
  name: string;
  avatarColor: string;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
  seatIndex: number;
  cardCount: number;
  score: number;
  eliminated: boolean;
  eliminatedBy: string | null;
  uknowPreArmed: boolean;
  uknowCalled: boolean;
  uknowVulnerable: boolean;
  uknowVulnerableSince?: number | null;
}

export type PendingAction =
  | {
      type: 'choose_color';
      playerId: string;
      card: Card;
      expiresAt: number;
    }
  | {
      type: 'roulette_color';
      attackerId: string;
      playerId: string;
      expiresAt: number;
    }
  | {
      type: 'swap_hand';
      playerId: string;
      expiresAt: number;
    };

export interface RouletteEvent {
  id: string;
  attackerId: string;
  attackerName: string;
  victimId: string;
  victimName: string;
  targetColor: CardColor;
  revealedCards: Card[];
  revealedCount: number;
  victimEliminated: boolean;
  createdAt: number;
}

export interface GameLogEntry {
  id: string;
  message: string;
  tone: 'neutral' | 'action' | 'danger' | 'uknow' | 'win';
  timestamp: number;
}

export interface RoundScoreBreakdown {
  winnerId: string;
  winnerName: string;
  reason: 'emptied_hand' | 'last_standing';
  handPoints: number;
  mercyEliminations: number;
  mercyBonus: number;
  totalRoundPoints: number;
  playerSummaries: Array<{
    id: string;
    name: string;
    eliminated: boolean;
    remainingCards: number;
    handPointValue: number;
    totalScore: number;
  }>;
}

export interface LastTableEvent {
  id: string;
  type: 'play' | 'discard_all' | 'draw' | 'penalty_draw';
  playerId: string;
  cardIds: string[];
  cards: Card[];
  count: number;
  heavyImpact: boolean;
  timestamp: number;
}

export interface ServerGameState {
  roomCode: string;
  roundNumber: number;
  phase: GamePhase;
  players: Player[];
  drawPile: Card[];
  discardPile: Card[];
  graveyard: Card[];
  activeColor: CardColor;
  direction: PlayDirection;
  currentTurnIndex: number;
  pendingDrawCount: number;
  lastDrawValue: number; // 0 when no draw stack active; else 2, 4, 6, or 10
  hasDrawnThisTurn: boolean;
  lastDrawnCardId: string | null;
  pendingAction: PendingAction | null;
  rouletteEvent: RouletteEvent | null;
  lastEvent: LastTableEvent | null;
  turnExpiresAt: number;
  mercyEliminationsCount: number;
  lastPenaltyAttackerId: string | null;
  roundSummary: RoundScoreBreakdown | null;
  logs: GameLogEntry[];
  revision: number;
}

export interface ClientGameView {
  roomCode: string;
  roundNumber: number;
  phase: GamePhase;
  players: PublicPlayer[];
  myPlayerId: string;
  myHand: Card[];
  drawPileCount: number;
  topCard: Card | null;
  recentDiscards: Card[];
  discardPileCount: number;
  graveyardCount: number;
  activeColor: CardColor;
  direction: PlayDirection;
  currentTurnPlayerId: string | null;
  pendingDrawCount: number;
  lastDrawValue: number;
  hasDrawnThisTurn: boolean;
  lastDrawnCardId: string | null;
  pendingAction: PendingAction | null;
  rouletteEvent: RouletteEvent | null;
  lastEvent: LastTableEvent | null;
  turnExpiresAt: number;
  mercyEliminationsCount: number;
  roundSummary: RoundScoreBreakdown | null;
  logs: GameLogEntry[];
  revision: number;
}

export type ClientAction =
  | { type: 'ADD_BOT'; botName?: string }
  | { type: 'REMOVE_BOT'; botId: string }
  | { type: 'START_GAME' }
  | { type: 'PLAY_CARD'; cardId: string; chosenColor?: CardColor }
  | { type: 'CHOOSE_COLOR'; color: CardColor }
  | { type: 'SWAP_HAND'; targetPlayerId: string }
  | { type: 'DRAW_CARD' }
  | { type: 'PASS_AFTER_DRAW' }
  | { type: 'ACCEPT_DRAW_PENALTY' }
  | { type: 'CALL_UKNOW' }
  | { type: 'CATCH_UKNOW'; targetPlayerId: string }
  | { type: 'NEXT_ROUND' };
