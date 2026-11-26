import {
  CARD_COLORS,
  MAX_PLAYERS,
  MERCY_ELIMINATION_BONUS,
  MERCY_LIMIT,
  TURN_DURATION_MS,
  createFullDeck,
  formatCardName,
  getCardPoints,
  getDrawValue,
  isWildCard,
  shuffleCards,
} from './deck.ts';
import type {
  Card,
  CardColor,
  ClientAction,
  ClientGameView,
  GameLogEntry,
  Player,
  PublicPlayer,
  ServerGameState,
} from './types.ts';

const AVATAR_PALETTE = [
  '#FF3355',
  '#1E88FF',
  '#00D97E',
  '#FFD12A',
  '#A855F7',
  '#FF7A2F',
  '#06B6D4',
  '#EC4899',
  '#84CC16',
  '#F97316',
];

const BOT_NAMES = [
  'Nova Bot',
  'Blitz Bot',
  'Apex Bot',
  'Vortex Bot',
  'Cipher Bot',
  'Echo Bot',
  'Pulse Bot',
  'Neon Bot',
  'Flux Bot',
];

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function pushLog(
  state: ServerGameState,
  message: string,
  tone: GameLogEntry['tone'] = 'neutral',
  now: number = Date.now(),
): void {
  state.logs = [
    ...state.logs.slice(-29),
    { id: uid('log'), message, tone, timestamp: now },
  ];
}

export function createLobbyState(
  roomCode: string,
  hostId: string,
  hostName: string,
): ServerGameState {
  return {
    roomCode: roomCode.toUpperCase(),
    roundNumber: 0,
    phase: 'lobby',
    players: [
      {
        id: hostId,
        name: hostName.trim() || 'Player 1',
        avatarColor: AVATAR_PALETTE[0],
        isBot: false,
        isHost: true,
        connected: true,
        seatIndex: 0,
        hand: [],
        score: 0,
        eliminated: false,
        eliminatedBy: null,
        uknowPreArmed: false,
        uknowCalled: false,
        uknowVulnerable: false,
      },
    ],
    drawPile: [],
    discardPile: [],
    graveyard: [],
    activeColor: 'red',
    direction: 1,
    currentTurnIndex: 0,
    pendingDrawCount: 0,
    lastDrawValue: 0,
    hasDrawnThisTurn: false,
    lastDrawnCardId: null,
    pendingAction: null,
    rouletteEvent: null,
    lastEvent: null,
    turnExpiresAt: 0,
    mercyEliminationsCount: 0,
    lastPenaltyAttackerId: null,
    roundSummary: null,
    logs: [
      {
        id: uid('log'),
        message: `Room ${roomCode.toUpperCase()} created by ${hostName.trim() || 'Player 1'}.`,
        tone: 'neutral',
        timestamp: Date.now(),
      },
    ],
    revision: 1,
  };
}

export function addOrReconnectPlayer(
  state: ServerGameState,
  playerId: string,
  playerName: string,
): { state: ServerGameState; error?: string } {
  const next = structuredClone(state);
  const existing = next.players.find((p) => p.id === playerId);
  if (existing) {
    existing.connected = true;
    if (playerName.trim()) {
      existing.name = playerName.trim().slice(0, 18);
    }
    next.revision += 1;
    return { state: next };
  }

  if (next.phase !== 'lobby') {
    return { state, error: 'Game already in progress. Only existing seated players can rejoin.' };
  }
  if (next.players.length >= MAX_PLAYERS) {
    return { state, error: `Room is full (maximum ${MAX_PLAYERS} players).` };
  }

  const seatIndex = next.players.length;
  const cleanName = playerName.trim().slice(0, 18) || `Player ${seatIndex + 1}`;
  next.players.push({
    id: playerId,
    name: cleanName,
    avatarColor: AVATAR_PALETTE[seatIndex % AVATAR_PALETTE.length],
    isBot: false,
    isHost: false,
    connected: true,
    seatIndex,
    hand: [],
    score: 0,
    eliminated: false,
    eliminatedBy: null,
    uknowPreArmed: false,
    uknowCalled: false,
    uknowVulnerable: false,
  });
  pushLog(next, `${cleanName} joined the table.`, 'neutral');
  next.revision += 1;
  return { state: next };
}

export function setPlayerConnection(
  state: ServerGameState,
  playerId: string,
  connected: boolean,
): ServerGameState {
  const next = structuredClone(state);
  const player = next.players.find((p) => p.id === playerId);
  if (!player || player.connected === connected) return state;
  player.connected = connected;
  next.revision += 1;
  return next;
}

export function getActivePlayers(state: ServerGameState): Player[] {
  return state.players.filter((p) => !p.eliminated);
}

export function getNextActiveIndex(
  state: ServerGameState,
  fromIndex: number,
  steps: number = 1,
): number {
  const count = state.players.length;
  if (count === 0) return 0;
  let idx = fromIndex;
  let remaining = Math.max(0, steps);
  let guard = 0;

  while (remaining > 0 && guard < count * 12) {
    idx = (idx + state.direction + count) % count;
    if (!state.players[idx].eliminated) {
      remaining--;
    }
    guard++;
  }
  return idx;
}

function reshuffleDrawPile(
  state: ServerGameState,
  rng: () => number = Math.random,
  now: number = Date.now(),
): void {
  if (state.drawPile.length > 0) return;

  const topCard = state.discardPile.length > 0 ? state.discardPile[state.discardPile.length - 1] : null;
  const underDiscard = state.discardPile.length > 1 ? state.discardPile.slice(0, -1) : [];
  const pool = [...underDiscard, ...state.graveyard];

  if (pool.length === 0) return;

  state.drawPile = shuffleCards(pool, rng);
  state.discardPile = topCard ? [topCard] : [];
  state.graveyard = [];
  pushLog(state, `Draw pile exhausted — reshuffled ${state.drawPile.length} cards.`, 'action', now);
}

function pullOneCard(
  state: ServerGameState,
  rng: () => number = Math.random,
  now: number = Date.now(),
): Card | null {
  if (state.drawPile.length === 0) {
    reshuffleDrawPile(state, rng, now);
  }
  if (state.drawPile.length === 0) {
    return null;
  }
  return state.drawPile.pop() ?? null;
}

function resetUknowFlags(player: Player): void {
  player.uknowPreArmed = false;
  player.uknowCalled = false;
  player.uknowVulnerable = false;
  player.uknowVulnerableSince = null;
}

function eliminatePlayer(
  state: ServerGameState,
  victim: Player,
  attackerId: string | null,
  now: number,
): void {
  if (victim.eliminated) return;
  victim.eliminated = true;
  victim.eliminatedBy = attackerId;
  resetUknowFlags(victim);
  if (victim.hand.length > 0) {
    state.graveyard.push(...victim.hand);
    victim.hand = [];
  }
  state.mercyEliminationsCount += 1;
  pushLog(
    state,
    `MERCY RULE! ${victim.name} hit ${MERCY_LIMIT}+ cards and is ELIMINATED!`,
    'danger',
    now,
  );
}

function finishRound(
  state: ServerGameState,
  winner: Player,
  reason: 'emptied_hand' | 'last_standing',
  now: number,
): void {
  state.phase = 'round_over';
  state.pendingAction = null;
  state.pendingDrawCount = 0;
  state.lastDrawValue = 0;
  state.hasDrawnThisTurn = false;
  state.lastDrawnCardId = null;

  let handPoints = 0;
  const playerSummaries = state.players.map((p) => {
    const pts = p.id === winner.id ? 0 : p.hand.reduce((sum, c) => sum + getCardPoints(c), 0);
    if (p.id !== winner.id && !p.eliminated) {
      handPoints += pts;
    }
    return {
      id: p.id,
      name: p.name,
      eliminated: p.eliminated,
      remainingCards: p.hand.length,
      handPointValue: pts,
      totalScore: p.score,
    };
  });

  const mercyBonus = state.mercyEliminationsCount * MERCY_ELIMINATION_BONUS;
  const totalRoundPoints = handPoints + mercyBonus;
  winner.score += totalRoundPoints;

  for (const summary of playerSummaries) {
    if (summary.id === winner.id) {
      summary.totalScore = winner.score;
    }
  }

  state.roundSummary = {
    winnerId: winner.id,
    winnerName: winner.name,
    reason,
    handPoints,
    mercyEliminations: state.mercyEliminationsCount,
    mercyBonus,
    totalRoundPoints,
    playerSummaries,
  };

  const reasonLabel =
    reason === 'last_standing' ? 'is the last survivor standing' : 'emptied their hand';
  pushLog(
    state,
    `${winner.name} ${reasonLabel} and wins Round ${state.roundNumber} (+${totalRoundPoints} pts)!`,
    'win',
    now,
  );
}

function checkLastStandingWinner(state: ServerGameState, now: number): boolean {
  const active = getActivePlayers(state);
  if (active.length === 1) {
    finishRound(state, active[0], 'last_standing', now);
    return true;
  }
  return false;
}

export function startRound(
  state: ServerGameState,
  rng: () => number = Math.random,
  now: number = Date.now(),
): { state: ServerGameState; error?: string } {
  if (state.players.length < 2) {
    return { state, error: 'Need at least 2 players (or add AI bots) to start.' };
  }

  const next = structuredClone(state);
  next.roundNumber += 1;
  next.phase = 'playing';
  next.direction = 1;
  next.pendingDrawCount = 0;
  next.lastDrawValue = 0;
  next.hasDrawnThisTurn = false;
  next.lastDrawnCardId = null;
  next.pendingAction = null;
  next.rouletteEvent = null;
  next.lastEvent = null;
  next.mercyEliminationsCount = 0;
  next.lastPenaltyAttackerId = null;
  next.roundSummary = null;
  next.graveyard = [];

  let deck = shuffleCards(createFullDeck(), rng);

  for (const p of next.players) {
    p.hand = [];
    p.eliminated = false;
    p.eliminatedBy = null;
    resetUknowFlags(p);
  }

  // Deal 7 cards to each player
  for (let round = 0; round < 7; round++) {
    for (const p of next.players) {
      const card = deck.pop();
      if (card) p.hand.push(card);
    }
  }

  // Flip top card for discard pile; reshuffle Wilds until a non-Wild starts
  let starter = deck.pop()!;
  let safety = 0;
  while (isWildCard(starter) && safety < 50) {
    deck.unshift(starter);
    deck = shuffleCards(deck, rng);
    starter = deck.pop()!;
    safety++;
  }

  next.drawPile = deck;
  next.discardPile = [starter];
  next.activeColor = starter.color === 'wild' ? 'red' : starter.color;
  next.currentTurnIndex = 0;

  // Apply non-modal starting action effects if the starter card is Skip / Reverse / Draw
  if (starter.kind === 'skip') {
    next.currentTurnIndex = getNextActiveIndex(next, 0, 1);
    pushLog(next, `Starter card ${formatCardName(starter)} skipped ${next.players[0].name}!`, 'action', now);
  } else if (starter.kind === 'reverse') {
    next.direction = -1;
    if (next.players.length > 2) {
      next.currentTurnIndex = next.players.length - 1;
    }
    pushLog(next, `Starter card ${formatCardName(starter)} reversed play direction!`, 'action', now);
  } else if (starter.kind === 'draw2') {
    next.pendingDrawCount = 2;
    next.lastDrawValue = 2;
    pushLog(next, `Starter card ${formatCardName(starter)} starts with a +2 stack!`, 'danger', now);
  } else if (starter.kind === 'draw4') {
    next.pendingDrawCount = 4;
    next.lastDrawValue = 4;
    pushLog(next, `Starter card ${formatCardName(starter)} starts with a +4 stack!`, 'danger', now);
  } else if (starter.kind === 'skip_everyone') {
    pushLog(next, `Round ${next.roundNumber} begins with ${formatCardName(starter)}!`, 'action', now);
  } else {
    pushLog(
      next,
      `Round ${next.roundNumber} started! Top card: ${formatCardName(starter)}.`,
      'neutral',
      now,
    );
  }

  next.turnExpiresAt = now + TURN_DURATION_MS;
  next.revision += 1;
  return { state: next };
}

export function isCardPlayable(
  card: Card,
  state: Pick<
    ServerGameState,
    'phase' | 'pendingAction' | 'pendingDrawCount' | 'lastDrawValue' | 'activeColor' | 'discardPile'
  >,
): boolean {
  if (state.phase !== 'playing' || state.pendingAction) return false;

  // When a draw stack is active, ONLY draw cards with drawValue >= lastDrawValue can be stacked (any color).
  if (state.pendingDrawCount > 0) {
    const dv = getDrawValue(card);
    return dv !== null && dv >= state.lastDrawValue;
  }

  // Normal turn: Wilds are always playable
  if (card.color === 'wild') return true;

  // Color match
  if (card.color === state.activeColor) return true;

  // Symbol / number match against top discard card
  const topCard = state.discardPile[state.discardPile.length - 1];
  if (!topCard) return true;

  if (card.kind === 'number' && topCard.kind === 'number') {
    return card.number === topCard.number;
  }

  // Colored +4 matches either Colored +4 or Wild Reverse +4 on normal turns
  if (
    card.kind === 'draw4' &&
    (topCard.kind === 'draw4' || topCard.kind === 'wild_reverse_draw4')
  ) {
    return true;
  }

  if (card.kind !== 'number' && card.kind === topCard.kind) {
    return true;
  }

  return false;
}

export function hasAnyPlayableCard(state: ServerGameState, playerId: string): boolean {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) return false;
  return player.hand.some((card) => isCardPlayable(card, state));
}

function isHeavyImpactCard(card: Card): boolean {
  return (
    card.kind === 'draw4' ||
    card.kind === 'wild_reverse_draw4' ||
    card.kind === 'wild_draw6' ||
    card.kind === 'wild_draw10' ||
    card.kind === 'skip_everyone' ||
    card.kind === 'wild_color_roulette'
  );
}

function advanceTurn(state: ServerGameState, steps: number, now: number): void {
  state.currentTurnIndex = getNextActiveIndex(state, state.currentTurnIndex, steps);
  state.hasDrawnThisTurn = false;
  state.lastDrawnCardId = null;
  state.turnExpiresAt = now + TURN_DURATION_MS;
}

function resolveWildAndColoredEffect(
  state: ServerGameState,
  player: Player,
  card: Card,
  chosenColor: CardColor | undefined,
  _rng: () => number,
  now: number,
): void {
  const activeCount = getActivePlayers(state).length;

  switch (card.kind) {
    case 'number': {
      state.activeColor = card.color as CardColor;
      if (card.number === 0) {
        // 0 = Pass Hands to next active player in current direction
        const activeIndices = state.players
          .map((p, idx) => (!p.eliminated ? idx : -1))
          .filter((idx) => idx !== -1);

        if (activeIndices.length >= 2) {
          const snapshotHands = activeIndices.map((idx) => state.players[idx].hand);
          for (let i = 0; i < activeIndices.length; i++) {
            const targetPos =
              state.direction === 1
                ? (i + 1) % activeIndices.length
                : (i - 1 + activeIndices.length) % activeIndices.length;
            const receiver = state.players[activeIndices[targetPos]];
            receiver.hand = snapshotHands[i];
            resetUknowFlags(receiver);
          }
          pushLog(state, `${player.name} played 0 — ALL HANDS PASSED!`, 'action', now);
          // Safety Mercy check after swaps
          for (const idx of activeIndices) {
            if (state.players[idx].hand.length >= MERCY_LIMIT) {
              eliminatePlayer(state, state.players[idx], player.id, now);
            }
          }
          if (checkLastStandingWinner(state, now)) return;
        }
        advanceTurn(state, 1, now);
        return;
      }

      if (card.number === 7) {
        state.pendingAction = {
          type: 'swap_hand',
          playerId: player.id,
          expiresAt: now + TURN_DURATION_MS,
        };
        state.turnExpiresAt = now + TURN_DURATION_MS;
        pushLog(state, `${player.name} played 7 — choosing someone to swap hands with!`, 'action', now);
        return;
      }

      pushLog(state, `${player.name} played ${formatCardName(card)}.`, 'neutral', now);
      advanceTurn(state, 1, now);
      return;
    }

    case 'skip': {
      state.activeColor = card.color as CardColor;
      const skippedIdx = getNextActiveIndex(state, state.currentTurnIndex, 1);
      pushLog(
        state,
        `${player.name} played ${formatCardName(card)}, skipping ${state.players[skippedIdx].name}!`,
        'action',
        now,
      );
      advanceTurn(state, 2, now);
      return;
    }

    case 'reverse': {
      state.activeColor = card.color as CardColor;
      state.direction = state.direction === 1 ? -1 : 1;
      if (activeCount === 2) {
        pushLog(
          state,
          `${player.name} played ${formatCardName(card)} (acts like Skip in 2-player)!`,
          'action',
          now,
        );
        state.hasDrawnThisTurn = false;
        state.lastDrawnCardId = null;
        state.turnExpiresAt = now + TURN_DURATION_MS;
      } else {
        pushLog(state, `${player.name} reversed the table direction!`, 'action', now);
        advanceTurn(state, 1, now);
      }
      return;
    }

    case 'skip_everyone': {
      state.activeColor = card.color as CardColor;
      pushLog(
        state,
        `${player.name} played ${formatCardName(card)} — everyone skipped! Play again!`,
        'action',
        now,
      );
      state.hasDrawnThisTurn = false;
      state.lastDrawnCardId = null;
      state.turnExpiresAt = now + TURN_DURATION_MS;
      return;
    }

    case 'discard_all': {
      state.activeColor = card.color as CardColor;
      pushLog(state, `${player.name} played ${formatCardName(card)}!`, 'action', now);
      advanceTurn(state, 1, now);
      return;
    }

    case 'draw2': {
      state.activeColor = card.color as CardColor;
      state.pendingDrawCount += 2;
      state.lastDrawValue = 2;
      state.lastPenaltyAttackerId = player.id;
      pushLog(
        state,
        `${player.name} stacked ${formatCardName(card)}! Penalty is now +${state.pendingDrawCount}.`,
        'danger',
        now,
      );
      advanceTurn(state, 1, now);
      return;
    }

    case 'draw4': {
      state.activeColor = card.color as CardColor;
      state.pendingDrawCount += 4;
      state.lastDrawValue = 4;
      state.lastPenaltyAttackerId = player.id;
      pushLog(
        state,
        `${player.name} stacked ${formatCardName(card)}! Penalty is now +${state.pendingDrawCount}.`,
        'danger',
        now,
      );
      advanceTurn(state, 1, now);
      return;
    }

    case 'wild_reverse_draw4': {
      const targetColor = chosenColor ?? 'red';
      state.activeColor = targetColor;
      state.direction = state.direction === 1 ? -1 : 1;
      state.pendingDrawCount += 4;
      state.lastDrawValue = 4;
      state.lastPenaltyAttackerId = player.id;

      if (activeCount === 2) {
        // 2-player edge case: Reverse acts as Skip, bouncing +4 back onto the player who played it!
        pushLog(
          state,
          `${player.name} played Wild Reverse +4 (${targetColor.toUpperCase()})! In 2-player it bounces back (+${state.pendingDrawCount})!`,
          'danger',
          now,
        );
        state.hasDrawnThisTurn = false;
        state.lastDrawnCardId = null;
        state.turnExpiresAt = now + TURN_DURATION_MS;
      } else {
        pushLog(
          state,
          `${player.name} reversed direction with Wild Reverse +4 (${targetColor.toUpperCase()})! Stack: +${state.pendingDrawCount}.`,
          'danger',
          now,
        );
        advanceTurn(state, 1, now);
      }
      return;
    }

    case 'wild_draw6':
    case 'wild_draw10': {
      const targetColor = chosenColor ?? 'red';
      const val = card.kind === 'wild_draw6' ? 6 : 10;
      state.activeColor = targetColor;
      state.pendingDrawCount += val;
      state.lastDrawValue = val;
      state.lastPenaltyAttackerId = player.id;
      pushLog(
        state,
        `${player.name} dropped Wild +${val} (${targetColor.toUpperCase()})! Stack is +${state.pendingDrawCount}!`,
        'danger',
        now,
      );
      advanceTurn(state, 1, now);
      return;
    }

    case 'wild_color_roulette': {
      // Victim (next active player) chooses the target color!
      const victimIdx = getNextActiveIndex(state, state.currentTurnIndex, 1);
      const victim = state.players[victimIdx];
      state.currentTurnIndex = victimIdx;
      state.hasDrawnThisTurn = false;
      state.lastDrawnCardId = null;
      state.pendingAction = {
        type: 'roulette_color',
        attackerId: player.id,
        playerId: victim.id,
        expiresAt: now + TURN_DURATION_MS,
      };
      state.turnExpiresAt = now + TURN_DURATION_MS;
      pushLog(
        state,
        `${player.name} played Wild Color Roulette — ${victim.name} must pick a color!`,
        'danger',
        now,
      );
      return;
    }
  }
}

export function applyGameAction(
  state: ServerGameState,
  playerId: string,
  action: ClientAction,
  rng: () => number = Math.random,
  now: number = Date.now(),
): { state: ServerGameState; error?: string } {
  const next = structuredClone(state);
  const actor = next.players.find((p) => p.id === playerId);

  switch (action.type) {
    case 'ADD_BOT': {
      if (next.phase !== 'lobby') return { state, error: 'Can only add bots in the lobby.' };
      if (!actor?.isHost) return { state, error: 'Only the host can add bots.' };
      if (next.players.length >= MAX_PLAYERS) {
        return { state, error: `Room is already at ${MAX_PLAYERS} players.` };
      }

      const seatIndex = next.players.length;
      const usedNames = new Set(next.players.map((p) => p.name));
      const botName =
        action.botName?.trim() ||
        BOT_NAMES.find((n) => !usedNames.has(n)) ||
        `Bot ${seatIndex + 1}`;

      next.players.push({
        id: uid('bot'),
        name: botName,
        avatarColor: AVATAR_PALETTE[seatIndex % AVATAR_PALETTE.length],
        isBot: true,
        isHost: false,
        connected: true,
        seatIndex,
        hand: [],
        score: 0,
        eliminated: false,
        eliminatedBy: null,
        uknowPreArmed: false,
        uknowCalled: false,
        uknowVulnerable: false,
      });
      pushLog(next, `${botName} joined the table.`, 'neutral', now);
      next.revision += 1;
      return { state: next };
    }

    case 'REMOVE_BOT': {
      if (next.phase !== 'lobby') return { state, error: 'Can only remove bots in the lobby.' };
      if (!actor?.isHost) return { state, error: 'Only the host can remove bots.' };
      const target = next.players.find((p) => p.id === action.botId && p.isBot);
      if (!target) return { state, error: 'Bot not found.' };

      next.players = next.players
        .filter((p) => p.id !== action.botId)
        .map((p, idx) => ({ ...p, seatIndex: idx }));
      pushLog(next, `${target.name} removed from lobby.`, 'neutral', now);
      next.revision += 1;
      return { state: next };
    }

    case 'START_GAME': {
      if (next.phase !== 'lobby') return { state, error: 'Game already started.' };
      if (!actor?.isHost) return { state, error: 'Only the host can start the game.' };
      return startRound(next, rng, now);
    }

    case 'NEXT_ROUND': {
      if (next.phase !== 'round_over') return { state, error: 'Round is not over yet.' };
      if (!actor) return { state, error: 'Player not in room.' };
      return startRound(next, rng, now);
    }

    case 'CALL_UKNOW': {
      if (next.phase !== 'playing' || !actor || actor.eliminated) {
        return { state, error: 'Cannot call UKNOW right now.' };
      }
      if (actor.hand.length === 2) {
        actor.uknowPreArmed = true;
        pushLog(next, `${actor.name} armed UKNOW!`, 'uknow', now);
        next.revision += 1;
        return { state: next };
      }
      if (actor.hand.length === 1) {
        actor.uknowCalled = true;
        actor.uknowVulnerable = false;
        actor.uknowPreArmed = false;
        actor.uknowVulnerableSince = null;
        pushLog(next, `${actor.name} shouted UKNOW!`, 'uknow', now);
        next.revision += 1;
        return { state: next };
      }
      return { state, error: 'You can only call UKNOW with 1 or 2 cards.' };
    }

    case 'CATCH_UKNOW': {
      if (next.phase !== 'playing' || !actor || actor.eliminated) {
        return { state, error: 'Cannot catch right now.' };
      }
      const target = next.players.find((p) => p.id === action.targetPlayerId);
      if (!target || target.id === actor.id || target.eliminated) {
        return { state, error: 'Invalid catch target.' };
      }
      if (!target.uknowVulnerable || target.hand.length !== 1 || target.uknowCalled) {
        return { state, error: `${target.name} already called UKNOW or is no longer catchable.` };
      }

      // Draw 2 penalty cards
      for (let i = 0; i < 2; i++) {
        const c = pullOneCard(next, rng, now);
        if (c) target.hand.push(c);
      }
      resetUknowFlags(target);
      pushLog(
        next,
        `CAUGHT! ${actor.name} caught ${target.name} not saying UKNOW (+2 penalty cards)!`,
        'uknow',
        now,
      );
      if (target.hand.length >= MERCY_LIMIT) {
        eliminatePlayer(next, target, actor.id, now);
        checkLastStandingWinner(next, now);
      }
      next.revision += 1;
      return { state: next };
    }

    case 'PLAY_CARD': {
      if (next.phase !== 'playing') return { state, error: 'Round is not active.' };
      const current = next.players[next.currentTurnIndex];
      if (!actor || current?.id !== actor.id || actor.eliminated) {
        return { state, error: 'Not your turn.' };
      }
      if (next.pendingAction) {
        return { state, error: 'Finish the pending choice first.' };
      }

      const cardIdx = actor.hand.findIndex((c) => c.id === action.cardId);
      if (cardIdx === -1) return { state, error: 'Card not in your hand.' };

      const card = actor.hand[cardIdx];
      if (next.hasDrawnThisTurn && next.lastDrawnCardId && card.id !== next.lastDrawnCardId) {
        return { state, error: 'After drawing, you can only play the drawn card or pass.' };
      }
      if (!isCardPlayable(card, next)) {
        return { state, error: 'That card cannot be played right now.' };
      }

      // Remove played card
      actor.hand.splice(cardIdx, 1);

      // Discard All: automatically discard all other cards of the same color underneath the Discard All card
      const discardedGroup: Card[] = [];
      if (card.kind === 'discard_all') {
        const remaining: Card[] = [];
        for (const c of actor.hand) {
          if (c.color === card.color) {
            discardedGroup.push(c);
          } else {
            remaining.push(c);
          }
        }
        actor.hand = remaining;
        if (discardedGroup.length > 0) {
          next.discardPile.push(...discardedGroup);
        }
      }

      // Place played card on top of discard pile
      next.discardPile.push(card);
      const allPlayedCards = [...discardedGroup, card];
      next.lastEvent = {
        id: uid('evt'),
        type: card.kind === 'discard_all' && discardedGroup.length > 0 ? 'discard_all' : 'play',
        playerId: actor.id,
        cardIds: allPlayedCards.map((c) => c.id),
        cards: allPlayedCards,
        count: allPlayedCards.length,
        heavyImpact: isHeavyImpactCard(card),
        timestamp: now,
      };

      // Immediate win if hand is now empty (even on 7, 0, Wild, Discard All)
      if (actor.hand.length === 0) {
        finishRound(next, actor, 'emptied_hand', now);
        next.revision += 1;
        return { state: next };
      }

      // Update UKNOW status
      if (actor.hand.length === 1) {
        if (actor.uknowPreArmed) {
          actor.uknowCalled = true;
          actor.uknowVulnerable = false;
          actor.uknowPreArmed = false;
          actor.uknowVulnerableSince = null;
        } else {
          actor.uknowCalled = false;
          actor.uknowVulnerable = true;
          actor.uknowVulnerableSince = now;
        }
      } else {
        resetUknowFlags(actor);
      }

      next.hasDrawnThisTurn = false;
      next.lastDrawnCardId = null;

      // Wild card requires color choice from caster (except Wild Color Roulette, where victim chooses!)
      if (card.color === 'wild' && card.kind !== 'wild_color_roulette' && !action.chosenColor) {
        next.pendingAction = {
          type: 'choose_color',
          playerId: actor.id,
          card,
          expiresAt: now + TURN_DURATION_MS,
        };
        next.turnExpiresAt = now + TURN_DURATION_MS;
        next.revision += 1;
        return { state: next };
      }

      resolveWildAndColoredEffect(next, actor, card, action.chosenColor, rng, now);
      next.revision += 1;
      return { state: next };
    }

    case 'CHOOSE_COLOR': {
      if (
        next.phase !== 'playing' ||
        (next.pendingAction?.type !== 'choose_color' &&
          next.pendingAction?.type !== 'roulette_color')
      ) {
        return { state, error: 'No color choice pending.' };
      }
      if (next.pendingAction.playerId !== playerId || !actor) {
        return { state, error: 'Not your color choice.' };
      }
      if (!CARD_COLORS.includes(action.color)) {
        return { state, error: 'Invalid color.' };
      }

      if (next.pendingAction.type === 'choose_color') {
        const pendingCard = next.pendingAction.card;
        next.pendingAction = null;
        resolveWildAndColoredEffect(next, actor, pendingCard, action.color, rng, now);
        next.revision += 1;
        return { state: next };
      }

      // Wild Color Roulette: victim chose color — strict color match (Wilds do NOT count!)
      const attackerId = next.pendingAction.attackerId;
      const attacker = next.players.find((p) => p.id === attackerId);
      const targetColor = action.color;
      next.pendingAction = null;
      next.activeColor = targetColor;

      const revealedCards: Card[] = [];
      let victimEliminated = false;

      let guard = 0;
      while (guard < 168) {
        guard++;
        const flipped = pullOneCard(next, rng, now);
        if (!flipped) break;
        revealedCards.push(flipped);
        actor.hand.push(flipped);
        resetUknowFlags(actor);

        if (actor.hand.length >= MERCY_LIMIT) {
          victimEliminated = true;
          eliminatePlayer(next, actor, attackerId, now);
          break;
        }
        if (flipped.color === targetColor) {
          break;
        }
      }

      next.rouletteEvent = {
        id: uid('roulette'),
        attackerId,
        attackerName: attacker?.name ?? 'Opponent',
        victimId: actor.id,
        victimName: actor.name,
        targetColor,
        revealedCards,
        revealedCount: revealedCards.length,
        victimEliminated,
        createdAt: now,
      };

      next.lastEvent = {
        id: uid('evt'),
        type: 'penalty_draw',
        playerId: actor.id,
        cardIds: [],
        cards: [],
        count: revealedCards.length,
        heavyImpact: true,
        timestamp: now,
      };

      pushLog(
        next,
        `${actor.name} chose ${targetColor.toUpperCase()} and drew ${revealedCards.length} card${revealedCards.length === 1 ? '' : 's'} for Color Roulette${victimEliminated ? ' — ELIMINATED!' : '!'}`,
        'danger',
        now,
      );

      if (!checkLastStandingWinner(next, now)) {
        // End victim's turn and advance to next active player
        advanceTurn(next, 1, now);
      }
      next.revision += 1;
      return { state: next };
    }

    case 'SWAP_HAND': {
      if (next.phase !== 'playing' || next.pendingAction?.type !== 'swap_hand') {
        return { state, error: 'No hand swap pending.' };
      }
      if (next.pendingAction.playerId !== playerId || !actor) {
        return { state, error: 'Not your hand swap.' };
      }
      const target = next.players.find(
        (p) => p.id === action.targetPlayerId && p.id !== actor.id && !p.eliminated,
      );
      if (!target) {
        return { state, error: 'Invalid swap target.' };
      }

      next.pendingAction = null;
      const temp = actor.hand;
      actor.hand = target.hand;
      target.hand = temp;
      resetUknowFlags(actor);
      resetUknowFlags(target);

      pushLog(next, `${actor.name} played 7 and swapped hands with ${target.name}!`, 'action', now);

      if (actor.hand.length >= MERCY_LIMIT) {
        eliminatePlayer(next, actor, actor.id, now);
      }
      if (target.hand.length >= MERCY_LIMIT) {
        eliminatePlayer(next, target, actor.id, now);
      }
      if (checkLastStandingWinner(next, now)) {
        next.revision += 1;
        return { state: next };
      }

      advanceTurn(next, 1, now);
      next.revision += 1;
      return { state: next };
    }

    case 'DRAW_CARD': {
      if (next.phase !== 'playing') return { state, error: 'Round is not active.' };
      const current = next.players[next.currentTurnIndex];
      if (!actor || current?.id !== actor.id || actor.eliminated) {
        return { state, error: 'Not your turn.' };
      }
      if (next.pendingAction) {
        return { state, error: 'Resolve pending action first.' };
      }
      if (next.pendingDrawCount > 0) {
        return { state, error: 'Stack penalty is active — stack a higher/equal draw card or take the penalty.' };
      }
      if (next.hasDrawnThisTurn) {
        return { state, error: 'You already drew a card this turn — play it or pass.' };
      }

      const drawn = pullOneCard(next, rng, now);
      if (!drawn) {
        // Extremely rare: no cards left anywhere; pass turn to prevent deadlock
        pushLog(next, `No cards left in deck — ${actor.name}'s turn passed.`, 'neutral', now);
        advanceTurn(next, 1, now);
        next.revision += 1;
        return { state: next };
      }

      actor.hand.push(drawn);
      resetUknowFlags(actor);
      next.lastEvent = {
        id: uid('evt'),
        type: 'draw',
        playerId: actor.id,
        cardIds: [drawn.id],
        cards: [],
        count: 1,
        heavyImpact: false,
        timestamp: now,
      };

      if (actor.hand.length >= MERCY_LIMIT) {
        eliminatePlayer(next, actor, null, now);
        if (!checkLastStandingWinner(next, now)) {
          advanceTurn(next, 1, now);
        }
        next.revision += 1;
        return { state: next };
      }

      if (!isCardPlayable(drawn, next)) {
        pushLog(
          next,
          `${actor.name} drew 1 card (not playable) — turn passed.`,
          'neutral',
          now,
        );
        advanceTurn(next, 1, now);
        next.revision += 1;
        return { state: next };
      }

      next.hasDrawnThisTurn = true;
      next.lastDrawnCardId = drawn.id;
      next.turnExpiresAt = now + TURN_DURATION_MS;
      pushLog(next, `${actor.name} drew a playable card!`, 'neutral', now);
      next.revision += 1;
      return { state: next };
    }

    case 'PASS_AFTER_DRAW': {
      if (next.phase !== 'playing') return { state, error: 'Round is not active.' };
      const current = next.players[next.currentTurnIndex];
      if (!actor || current?.id !== actor.id || actor.eliminated) {
        return { state, error: 'Not your turn.' };
      }
      if (next.pendingAction || next.pendingDrawCount > 0 || !next.hasDrawnThisTurn) {
        return { state, error: 'Draw a card first.' };
      }

      pushLog(next, `${actor.name} kept the drawn card and passed.`, 'neutral', now);
      advanceTurn(next, 1, now);
      next.revision += 1;
      return { state: next };
    }

    case 'ACCEPT_DRAW_PENALTY': {
      if (next.phase !== 'playing') return { state, error: 'Round is not active.' };
      const current = next.players[next.currentTurnIndex];
      if (!actor || current?.id !== actor.id || actor.eliminated) {
        return { state, error: 'Not your turn.' };
      }
      if (next.pendingAction || next.pendingDrawCount <= 0) {
        return { state, error: 'No draw penalty to accept.' };
      }

      const penalty = next.pendingDrawCount;
      let drawnCount = 0;
      for (let i = 0; i < penalty; i++) {
        const c = pullOneCard(next, rng, now);
        if (!c) break;
        actor.hand.push(c);
        drawnCount++;
        if (actor.hand.length >= MERCY_LIMIT) {
          break;
        }
      }

      resetUknowFlags(actor);
      next.pendingDrawCount = 0;
      next.lastDrawValue = 0;
      next.lastEvent = {
        id: uid('evt'),
        type: 'penalty_draw',
        playerId: actor.id,
        cardIds: [],
        cards: [],
        count: drawnCount,
        heavyImpact: drawnCount >= 4,
        timestamp: now,
      };

      pushLog(
        next,
        `${actor.name} drew ${drawnCount} penalty card${drawnCount === 1 ? '' : 's'}!`,
        'danger',
        now,
      );

      if (actor.hand.length >= MERCY_LIMIT) {
        eliminatePlayer(next, actor, next.lastPenaltyAttackerId, now);
        if (checkLastStandingWinner(next, now)) {
          next.revision += 1;
          return { state: next };
        }
      }

      advanceTurn(next, 1, now);
      next.revision += 1;
      return { state: next };
    }
  }
}

function pickBestColorForPlayer(player: Player): CardColor {
  const counts: Record<CardColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const c of player.hand) {
    if (c.color !== 'wild') counts[c.color]++;
  }
  return CARD_COLORS.reduce((best, col) => (counts[col] > counts[best] ? col : best), 'red');
}

/**
 * Deterministic 90-second turn timeout auto-fallback to guarantee zero deadlocks.
 */
export function resolveExpiredTurn(
  state: ServerGameState,
  rng: () => number = Math.random,
  now: number = Date.now(),
): ServerGameState | null {
  if (state.phase !== 'playing') return null;

  if (state.pendingAction && now >= state.pendingAction.expiresAt) {
    const actor = state.players.find((p) => p.id === state.pendingAction!.playerId);
    if (!actor) return null;

    if (state.pendingAction.type === 'choose_color' || state.pendingAction.type === 'roulette_color') {
      const color = pickBestColorForPlayer(actor);
      return applyGameAction(state, actor.id, { type: 'CHOOSE_COLOR', color }, rng, now).state;
    }

    if (state.pendingAction.type === 'swap_hand') {
      const candidates = state.players
        .filter((p) => !p.eliminated && p.id !== actor.id)
        .sort((a, b) => a.hand.length - b.hand.length);
      if (candidates.length > 0) {
        return applyGameAction(
          state,
          actor.id,
          { type: 'SWAP_HAND', targetPlayerId: candidates[0].id },
          rng,
          now,
        ).state;
      }
    }
  }

  if (!state.pendingAction && now >= state.turnExpiresAt) {
    const current = state.players[state.currentTurnIndex];
    if (!current || current.eliminated) return null;

    if (state.pendingDrawCount > 0) {
      return applyGameAction(state, current.id, { type: 'ACCEPT_DRAW_PENALTY' }, rng, now).state;
    }

    if (state.hasDrawnThisTurn) {
      return applyGameAction(state, current.id, { type: 'PASS_AFTER_DRAW' }, rng, now).state;
    }

    // Play a playable card or draw 1 card and pass
    const playable = current.hand.find((c) => isCardPlayable(c, state));
    if (playable) {
      const chosenColor =
        playable.color === 'wild' && playable.kind !== 'wild_color_roulette'
          ? pickBestColorForPlayer(current)
          : undefined;
      let working = applyGameAction(
        state,
        current.id,
        { type: 'PLAY_CARD', cardId: playable.id, chosenColor },
        rng,
        now,
      ).state;
      if (working.pendingAction?.type === 'swap_hand') {
        const candidates = working.players
          .filter((p) => !p.eliminated && p.id !== current.id)
          .sort((a, b) => a.hand.length - b.hand.length);
        if (candidates.length > 0) {
          working = applyGameAction(
            working,
            current.id,
            { type: 'SWAP_HAND', targetPlayerId: candidates[0].id },
            rng,
            now,
          ).state;
        }
      }
      return working;
    }

    // Draw 1 card; if playable, auto-pass so turn advances cleanly
    let afterDraw = applyGameAction(state, current.id, { type: 'DRAW_CARD' }, rng, now).state;
    if (afterDraw.hasDrawnThisTurn && afterDraw.players[afterDraw.currentTurnIndex]?.id === current.id) {
      afterDraw = applyGameAction(afterDraw, current.id, { type: 'PASS_AFTER_DRAW' }, rng, now).state;
    }
    return afterDraw;
  }

  return null;
}

export function sanitizeStateForPlayer(
  state: ServerGameState,
  viewerId: string,
): ClientGameView {
  const viewer = state.players.find((p) => p.id === viewerId);
  const publicPlayers: PublicPlayer[] = state.players.map((p) => ({
    id: p.id,
    name: p.name,
    avatarColor: p.avatarColor,
    isBot: p.isBot,
    isHost: p.isHost,
    connected: p.connected,
    seatIndex: p.seatIndex,
    cardCount: p.hand.length,
    score: p.score,
    eliminated: p.eliminated,
    eliminatedBy: p.eliminatedBy,
    uknowPreArmed: p.uknowPreArmed,
    uknowCalled: p.uknowCalled,
    uknowVulnerable: p.uknowVulnerable,
  }));

  const topCard =
    state.discardPile.length > 0 ? state.discardPile[state.discardPile.length - 1] : null;
  const recentDiscards = state.discardPile.slice(-4);
  const currentTurnPlayer =
    state.phase === 'playing' ? state.players[state.currentTurnIndex] ?? null : null;
  // Private Roulette Visibility: only the victim receives revealed card faces
  const sanitizedRoulette = state.rouletteEvent
    ? {
        ...state.rouletteEvent,
        revealedCards:
          state.rouletteEvent.victimId === viewerId ? state.rouletteEvent.revealedCards : [],
      }
    : null;

  return {
    roomCode: state.roomCode,
    roundNumber: state.roundNumber,
    phase: state.phase,
    players: publicPlayers,
    myPlayerId: viewerId,
    myHand: viewer ? [...viewer.hand] : [],
    drawPileCount: state.drawPile.length,
    topCard,
    recentDiscards,
    discardPileCount: state.discardPile.length,
    graveyardCount: state.graveyard.length,
    activeColor: state.activeColor,
    direction: state.direction,
    currentTurnPlayerId: currentTurnPlayer?.id ?? null,
    pendingDrawCount: state.pendingDrawCount,
    lastDrawValue: state.lastDrawValue,
    hasDrawnThisTurn: state.hasDrawnThisTurn,
    lastDrawnCardId: state.lastDrawnCardId,
    pendingAction: state.pendingAction,
    rouletteEvent: sanitizedRoulette,
    lastEvent: state.lastEvent,
    turnExpiresAt: state.turnExpiresAt,
    mercyEliminationsCount: state.mercyEliminationsCount,
    roundSummary: state.roundSummary,
    logs: state.logs,
    revision: state.revision,
  };
}
