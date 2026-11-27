import {
  MERCY_ELIMINATION_BONUS,
  MERCY_LIMIT,
  TURN_DURATION_MS,
  TWO_SIDE_MAX_PLAYERS,
  applySideToCard,
  createFullDeck,
  createTwoSideDeck,
  createZeroMercyExpansionDeck,
  formatCardName,
  getCardPoints,
  getColorsForState,
  getDrawValue,
  getMaxPlayersForMode,
  isWildCard,
  shuffleCards,
} from './deck.ts';
import type {
  Card,
  CardColor,
  ClientAction,
  ClientGameView,
  GameLogEntry,
  GameMode,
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

function isMercyMode(gameMode: GameMode): boolean {
  return gameMode === 'zero-mercy' || gameMode === 'zero-mercy-expansion';
}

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
  gameMode: GameMode = 'zero-mercy',
): ServerGameState {
  return {
    roomCode: roomCode.toUpperCase(),
    gameMode,
    activeSide: 'light',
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
  const maxPlayers = getMaxPlayersForMode(next.gameMode);
  if (next.players.length >= maxPlayers) {
    return {
      state,
      error: `Room is full (maximum ${maxPlayers} players${next.gameMode === 'two-side' ? ' in UKNOW: Two Side' : ''}).`,
    };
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

function flipAllCards(state: ServerGameState): void {
  state.activeSide = state.activeSide === 'light' ? 'dark' : 'light';
  state.drawPile = state.drawPile.map((c) => applySideToCard(c, state.activeSide));
  state.discardPile = state.discardPile.map((c) => applySideToCard(c, state.activeSide));
  state.graveyard = state.graveyard.map((c) => applySideToCard(c, state.activeSide));
  for (const p of state.players) {
    p.hand = p.hand.map((c) => applySideToCard(c, state.activeSide));
  }
  const top = state.discardPile[state.discardPile.length - 1];
  const validColors = getColorsForState(state.gameMode, state.activeSide);
  if (top && top.color !== 'wild' && validColors.includes(top.color)) {
    state.activeColor = top.color;
  } else {
    state.activeColor = validColors[0];
  }
}

export function startRound(
  state: ServerGameState,
  rng: () => number = Math.random,
  now: number = Date.now(),
): { state: ServerGameState; error?: string } {
  if (state.players.length < 2) {
    return { state, error: 'Need at least 2 players (or add AI bots) to start.' };
  }
  const maxPlayers = getMaxPlayersForMode(state.gameMode);
  if (state.players.length > maxPlayers) {
    return {
      state,
      error: `${state.gameMode === 'two-side' ? 'UKNOW: Two Side' : 'This mode'} supports at most ${maxPlayers} players.`,
    };
  }

  const next = structuredClone(state);
  next.roundNumber += 1;
  next.phase = 'playing';
  next.activeSide = 'light';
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

  let deck =
    next.gameMode === 'two-side'
      ? createTwoSideDeck(rng)
      : next.gameMode === 'zero-mercy-expansion'
        ? shuffleCards(createZeroMercyExpansionDeck(), rng)
        : shuffleCards(createFullDeck(), rng);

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

  // Apply non-modal starting action effects
  if (next.gameMode === 'two-side' && starter.kind === 'flip') {
    flipAllCards(next);
    pushLog(next, `Starter Flip card flipped the deck to the DARK SIDE!`, 'action', now);
  } else if (next.gameMode === 'two-side' && starter.kind === 'draw1') {
    const first = next.players[0];
    const drawn = pullOneCard(next, rng, now);
    if (drawn) first.hand.push(drawn);
    next.currentTurnIndex = getNextActiveIndex(next, 0, 1);
    pushLog(next, `Starter +1 made ${first.name} draw 1 card and skipped them!`, 'action', now);
  } else if (starter.kind === 'skip') {
    next.currentTurnIndex = getNextActiveIndex(next, 0, 1);
    pushLog(next, `Starter card ${formatCardName(starter)} skipped ${next.players[0].name}!`, 'action', now);
  } else if (starter.kind === 'reverse') {
    next.direction = -1;
    if (next.players.length > 2) {
      next.currentTurnIndex = next.players.length - 1;
    }
    pushLog(next, `Starter card ${formatCardName(starter)} reversed play direction!`, 'action', now);
  } else if (starter.kind === 'skip_two') {
    next.currentTurnIndex = getNextActiveIndex(next, 0, 2);
    pushLog(next, `Starter card ${formatCardName(starter)} skipped the first 2 players!`, 'action', now);
  } else if (isMercyMode(next.gameMode) && starter.kind === 'draw2') {
    next.pendingDrawCount = 2;
    next.lastDrawValue = 2;
    pushLog(next, `Starter card ${formatCardName(starter)} starts with a +2 stack!`, 'danger', now);
  } else if (isMercyMode(next.gameMode) && starter.kind === 'draw4') {
    next.pendingDrawCount = 4;
    next.lastDrawValue = 4;
    pushLog(next, `Starter card ${formatCardName(starter)} starts with a +4 stack!`, 'danger', now);
  } else if (isMercyMode(next.gameMode) && starter.kind === 'draw6') {
    next.pendingDrawCount = 6;
    next.lastDrawValue = 6;
    pushLog(next, `Starter card ${formatCardName(starter)} starts with a +6 stack!`, 'danger', now);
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

  // When a draw stack is active, stack drawValue >= lastDrawValue OR play Wild Shield to deflect
  if (state.pendingDrawCount > 0) {
    if (card.kind === 'wild_shield') return true;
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

  // Colored +6 matches either Colored +6 or Wild +6 on normal turns
  if (card.kind === 'draw6' && (topCard.kind === 'draw6' || topCard.kind === 'wild_draw6')) {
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
    card.kind === 'draw5' ||
    card.kind === 'draw6' ||
    card.kind === 'skip_two' ||
    card.kind === 'flip' ||
    card.kind === 'wild_reverse_draw4' ||
    card.kind === 'wild_swap_draw4' ||
    card.kind === 'wild_draw6' ||
    card.kind === 'wild_draw8' ||
    card.kind === 'wild_draw10' ||
    card.kind === 'wild_shield' ||
    card.kind === 'wild_draw_color' ||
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

function findShieldDefender(
  state: ServerGameState,
  attackerId: string,
  specificTargetId?: string,
): Player | null {
  if (state.gameMode !== 'zero-mercy-expansion') return null;

  if (specificTargetId) {
    const target = state.players.find(
      (p) => p.id === specificTargetId && !p.eliminated && p.id !== attackerId,
    );
    if (!target) return null;
    return target.hand.some((c) => c.kind === 'wild_shield') ? target : null;
  }

  const count = state.players.length;
  for (let step = 1; step < count; step++) {
    const idx = (state.currentTurnIndex + state.direction * step + count * 4) % count;
    const candidate = state.players[idx];
    if (
      candidate &&
      !candidate.eliminated &&
      candidate.id !== attackerId &&
      candidate.hand.some((c) => c.kind === 'wild_shield')
    ) {
      return candidate;
    }
  }
  return null;
}

function executeZeroPassHands(state: ServerGameState, actor: Player, now: number): void {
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
    pushLog(state, `${actor.name} played 0 — ALL HANDS PASSED!`, 'action', now);
    for (const idx of activeIndices) {
      if (state.players[idx].hand.length >= MERCY_LIMIT) {
        eliminatePlayer(state, state.players[idx], actor.id, now);
      }
    }
    if (checkLastStandingWinner(state, now)) return;
  }
  advanceTurn(state, 1, now);
}

function executeSwapHandTarget(
  state: ServerGameState,
  actor: Player,
  target: Player,
  drawPenalty: number | undefined,
  rng: () => number,
  now: number,
): void {
  const temp = actor.hand;
  actor.hand = target.hand;
  target.hand = temp;

  let drawnCount = 0;
  if (drawPenalty && drawPenalty > 0) {
    for (let i = 0; i < drawPenalty; i++) {
      const c = pullOneCard(state, rng, now);
      if (!c) break;
      target.hand.push(c);
      drawnCount++;
      if (target.hand.length >= MERCY_LIMIT) break;
    }
  }

  resetUknowFlags(actor);
  resetUknowFlags(target);

  if (drawPenalty && drawPenalty > 0) {
    pushLog(
      state,
      `${actor.name} played Wild Swap +4 — swapped hands with ${target.name} and forced +${drawnCount}!`,
      'danger',
      now,
    );
  } else {
    pushLog(state, `${actor.name} played 7 and swapped hands with ${target.name}!`, 'action', now);
  }

  if (actor.hand.length >= MERCY_LIMIT) {
    eliminatePlayer(state, actor, actor.id, now);
  }
  if (target.hand.length >= MERCY_LIMIT) {
    eliminatePlayer(state, target, actor.id, now);
  }
  if (checkLastStandingWinner(state, now)) return;

  advanceTurn(state, 1, now);
}

function resolveWildAndColoredEffect(
  state: ServerGameState,
  player: Player,
  card: Card,
  chosenColor: CardColor | undefined,
  rng: () => number,
  now: number,
): void {
  const activeCount = getActivePlayers(state).length;

  switch (card.kind) {
    case 'number': {
      state.activeColor = card.color as CardColor;
      if (isMercyMode(state.gameMode) && card.number === 0) {
        const defender = findShieldDefender(state, player.id);
        if (defender) {
          state.pendingAction = {
            type: 'shield_react',
            playerId: defender.id,
            attackerId: player.id,
            trigger: 'zero_pass',
            card,
            expiresAt: now + TURN_DURATION_MS,
          };
          state.turnExpiresAt = now + TURN_DURATION_MS;
          pushLog(
            state,
            `${player.name} played 0 (Pass Hands) — ${defender.name} can Shield it!`,
            'action',
            now,
          );
          return;
        }
        executeZeroPassHands(state, player, now);
        return;
      }

      if (isMercyMode(state.gameMode) && card.number === 7) {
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

    case 'skip_two': {
      state.activeColor = card.color as CardColor;
      const skipped1 = state.players[getNextActiveIndex(state, state.currentTurnIndex, 1)];
      const skipped2 = state.players[getNextActiveIndex(state, state.currentTurnIndex, 2)];
      pushLog(
        state,
        `${player.name} played ${formatCardName(card)}, skipping ${skipped1.name} & ${skipped2.name}!`,
        'action',
        now,
      );
      advanceTurn(state, 3, now);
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
      const defender = findShieldDefender(state, player.id);
      if (defender) {
        state.pendingAction = {
          type: 'shield_react',
          playerId: defender.id,
          attackerId: player.id,
          trigger: 'skip_everyone',
          card,
          expiresAt: now + TURN_DURATION_MS,
        };
        state.turnExpiresAt = now + TURN_DURATION_MS;
        pushLog(
          state,
          `${player.name} played ${formatCardName(card)} — ${defender.name} can Shield it!`,
          'action',
          now,
        );
        return;
      }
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

    case 'draw6': {
      state.activeColor = card.color as CardColor;
      state.pendingDrawCount += 6;
      state.lastDrawValue = 6;
      state.lastPenaltyAttackerId = player.id;
      pushLog(
        state,
        `${player.name} stacked ${formatCardName(card)}! Penalty is now +${state.pendingDrawCount}!`,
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

    case 'wild_swap_draw4': {
      const targetColor = chosenColor ?? 'red';
      state.activeColor = targetColor;
      state.pendingAction = {
        type: 'swap_hand',
        playerId: player.id,
        drawPenalty: 4,
        expiresAt: now + TURN_DURATION_MS,
      };
      state.turnExpiresAt = now + TURN_DURATION_MS;
      pushLog(
        state,
        `${player.name} played Wild Swap +4 (${targetColor.toUpperCase()}) — choosing a target!`,
        'danger',
        now,
      );
      return;
    }

    case 'wild_draw6':
    case 'wild_draw8':
    case 'wild_draw10': {
      const targetColor = chosenColor ?? 'red';
      const val = card.kind === 'wild_draw6' ? 6 : card.kind === 'wild_draw8' ? 8 : 10;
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

    case 'wild_shield': {
      const targetColor = chosenColor ?? 'red';
      state.activeColor = targetColor;
      if (state.pendingDrawCount > 0) {
        state.lastPenaltyAttackerId = player.id;
        pushLog(
          state,
          `SHIELD! ${player.name} blocked +${state.pendingDrawCount} (${targetColor.toUpperCase()}) and bounced it forward!`,
          'action',
          now,
        );
      } else {
        pushLog(
          state,
          `${player.name} played Wild Shield (${targetColor.toUpperCase()})!`,
          'action',
          now,
        );
      }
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

    case 'draw1':
    case 'draw5':
    case 'wild_draw2': {
      const validColors = getColorsForState(state.gameMode, state.activeSide);
      const drawAmt = card.kind === 'draw1' ? 1 : card.kind === 'wild_draw2' ? 2 : 5;
      state.activeColor =
        card.color === 'wild' ? chosenColor ?? validColors[0] : (card.color as CardColor);

      const victimIdx = getNextActiveIndex(state, state.currentTurnIndex, 1);
      const victim = state.players[victimIdx];
      for (let i = 0; i < drawAmt; i++) {
        const c = pullOneCard(state, rng, now);
        if (c) victim.hand.push(c);
      }
      resetUknowFlags(victim);

      pushLog(
        state,
        `${player.name} played ${formatCardName(card)} — ${victim.name} drew ${drawAmt} and lost their turn!`,
        'danger',
        now,
      );
      state.currentTurnIndex = victimIdx;
      advanceTurn(state, 1, now);
      return;
    }

    case 'flip': {
      flipAllCards(state);
      state.lastEvent = {
        id: uid('evt'),
        type: 'flip',
        playerId: player.id,
        cardIds: [card.id],
        cards: [card],
        count: 1,
        heavyImpact: true,
        timestamp: now,
      };
      pushLog(
        state,
        `FLIP! ${player.name} flipped the deck to the ${state.activeSide.toUpperCase()} SIDE!`,
        'action',
        now,
      );
      advanceTurn(state, 1, now);
      return;
    }

    case 'wild': {
      const validColors = getColorsForState(state.gameMode, state.activeSide);
      state.activeColor = chosenColor ?? validColors[0];
      pushLog(
        state,
        `${player.name} played Wild (${state.activeColor.toUpperCase()})!`,
        'action',
        now,
      );
      advanceTurn(state, 1, now);
      return;
    }

    case 'wild_draw_color': {
      const validColors = getColorsForState(state.gameMode, state.activeSide);
      const targetColor = chosenColor ?? validColors[0];
      state.activeColor = targetColor;
      const victimIdx = getNextActiveIndex(state, state.currentTurnIndex, 1);
      const victim = state.players[victimIdx];
      let drawnCount = 0;
      let guard = 0;
      while (guard < 112) {
        guard++;
        const flipped = pullOneCard(state, rng, now);
        if (!flipped) break;
        victim.hand.push(flipped);
        drawnCount++;
        if (flipped.color === targetColor) {
          break;
        }
      }
      resetUknowFlags(victim);
      pushLog(
        state,
        `${player.name} played Wild Draw Color (${targetColor.toUpperCase()}) — ${victim.name} drew ${drawnCount} card${drawnCount === 1 ? '' : 's'}!`,
        'danger',
        now,
      );
      state.currentTurnIndex = victimIdx;
      advanceTurn(state, 1, now);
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
    case 'SET_GAME_MODE': {
      if (next.phase !== 'lobby') return { state, error: 'Can only switch game mode in the lobby.' };
      if (!actor?.isHost) return { state, error: 'Only the host can switch game mode.' };
      if (action.gameMode === 'two-side' && next.players.length > TWO_SIDE_MAX_PLAYERS) {
        return {
          state,
          error: `UKNOW: Two Side supports up to ${TWO_SIDE_MAX_PLAYERS} players. Remove ${next.players.length - TWO_SIDE_MAX_PLAYERS} player(s) before switching.`,
        };
      }
      next.gameMode = action.gameMode;
      next.activeSide = 'light';
      next.activeColor = 'red';
      const modeLabel =
        action.gameMode === 'two-side'
          ? 'UKNOW: Two Side'
          : action.gameMode === 'zero-mercy-expansion'
            ? 'UKNOW: Zero Mercy Expansion'
            : 'UKNOW: Zero Mercy';
      pushLog(next, `Mode switched to ${modeLabel}.`, 'action', now);
      next.revision += 1;
      return { state: next };
    }

    case 'ADD_BOT': {
      if (next.phase !== 'lobby') return { state, error: 'Can only add bots in the lobby.' };
      if (!actor?.isHost) return { state, error: 'Only the host can add bots.' };
      const maxPlayers = getMaxPlayersForMode(next.gameMode);
      if (next.players.length >= maxPlayers) {
        return { state, error: `Room is already at ${maxPlayers} players.` };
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
      if (isMercyMode(next.gameMode) && target.hand.length >= MERCY_LIMIT) {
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
      if (!getColorsForState(next.gameMode, next.activeSide).includes(action.color)) {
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

      const drawPenalty = next.pendingAction.drawPenalty;
      next.pendingAction = null;

      const defender = findShieldDefender(next, actor.id, target.id);
      if (defender) {
        next.pendingAction = {
          type: 'shield_react',
          playerId: defender.id,
          attackerId: actor.id,
          trigger: drawPenalty ? 'swap_draw4' : 'seven_swap',
          card: {
            id: 'swap-trigger',
            color: drawPenalty ? 'wild' : next.activeColor,
            kind: drawPenalty ? 'wild_swap_draw4' : 'number',
            number: drawPenalty ? undefined : 7,
          },
          targetPlayerId: target.id,
          expiresAt: now + TURN_DURATION_MS,
        };
        next.turnExpiresAt = now + TURN_DURATION_MS;
        pushLog(
          next,
          `${actor.name} targeted ${target.name} with ${drawPenalty ? 'Wild Swap +4' : '7 Swap'} — ${defender.name} can Shield it!`,
          'action',
          now,
        );
        next.revision += 1;
        return { state: next };
      }

      executeSwapHandTarget(next, actor, target, drawPenalty, rng, now);
      next.revision += 1;
      return { state: next };
    }

    case 'RESOLVE_SHIELD': {
      if (next.phase !== 'playing' || next.pendingAction?.type !== 'shield_react') {
        return { state, error: 'No Shield reaction pending.' };
      }
      const pending = next.pendingAction;
      if (pending.playerId !== playerId || !actor) {
        return { state, error: 'Not your Shield reaction.' };
      }

      const attacker = next.players.find((p) => p.id === pending.attackerId);
      next.pendingAction = null;

      if (action.useShield) {
        const shieldIdx = actor.hand.findIndex((c) => c.kind === 'wild_shield');
        if (shieldIdx === -1) {
          return { state, error: 'No Wild Shield card in hand.' };
        }
        const [shieldCard] = actor.hand.splice(shieldIdx, 1);
        next.discardPile.push(shieldCard);
        const validColors = getColorsForState(next.gameMode, next.activeSide);
        const chosenColor =
          action.color && validColors.includes(action.color) ? action.color : validColors[0];
        next.activeColor = chosenColor;
        next.lastEvent = {
          id: uid('evt'),
          type: 'play',
          playerId: actor.id,
          cardIds: [shieldCard.id],
          cards: [shieldCard],
          count: 1,
          heavyImpact: true,
          timestamp: now,
        };

        if (actor.hand.length === 0) {
          finishRound(next, actor, 'emptied_hand', now);
          next.revision += 1;
          return { state: next };
        }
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

        const actorSeat = next.players.findIndex((p) => p.id === actor.id);
        if (actorSeat !== -1) {
          next.currentTurnIndex = actorSeat;
        }

        if (pending.trigger === 'swap_draw4') {
          next.pendingDrawCount = 4;
          next.lastDrawValue = 4;
          next.lastPenaltyAttackerId = actor.id;
          pushLog(
            next,
            `SHIELD! ${actor.name} blocked Wild Swap +4 (${chosenColor.toUpperCase()}) and bounced +4 forward!`,
            'danger',
            now,
          );
        } else {
          const attackLabel =
            pending.trigger === 'seven_swap'
              ? '7 Swap'
              : pending.trigger === 'zero_pass'
                ? '0 Pass Hands'
                : 'Skip Everyone';
          pushLog(
            next,
            `SHIELD! ${actor.name} blocked ${attackLabel} and set color to ${chosenColor.toUpperCase()}!`,
            'action',
            now,
          );
        }
        advanceTurn(next, 1, now);
        next.revision += 1;
        return { state: next };
      }

      // Declined Shield: execute the deferred targeted effect
      if (!attacker || attacker.eliminated) {
        advanceTurn(next, 1, now);
        next.revision += 1;
        return { state: next };
      }

      if (pending.trigger === 'zero_pass') {
        executeZeroPassHands(next, attacker, now);
      } else if (pending.trigger === 'skip_everyone') {
        pushLog(
          next,
          `${attacker.name} played Skip Everyone — everyone skipped! Play again!`,
          'action',
          now,
        );
        next.hasDrawnThisTurn = false;
        next.lastDrawnCardId = null;
        next.turnExpiresAt = now + TURN_DURATION_MS;
      } else if (pending.targetPlayerId) {
        const target = next.players.find(
          (p) => p.id === pending.targetPlayerId && !p.eliminated,
        );
        if (target) {
          executeSwapHandTarget(
            next,
            attacker,
            target,
            pending.trigger === 'swap_draw4' ? 4 : undefined,
            rng,
            now,
          );
        } else {
          advanceTurn(next, 1, now);
        }
      }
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

      if (isMercyMode(next.gameMode) && actor.hand.length >= MERCY_LIMIT) {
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

function pickBestColorForPlayer(player: Player, state: Pick<ServerGameState, 'gameMode' | 'activeSide'>): CardColor {
  const validColors = getColorsForState(state.gameMode, state.activeSide);
  const counts = new Map<CardColor, number>();
  for (const col of validColors) counts.set(col, 0);
  for (const c of player.hand) {
    if (c.color !== 'wild' && counts.has(c.color)) {
      counts.set(c.color, (counts.get(c.color) ?? 0) + 1);
    }
  }
  return validColors.reduce(
    (best, col) => ((counts.get(col) ?? 0) > (counts.get(best) ?? 0) ? col : best),
    validColors[0],
  );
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
      const color = pickBestColorForPlayer(actor, state);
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

    if (state.pendingAction.type === 'shield_react') {
      return applyGameAction(
        state,
        actor.id,
        { type: 'RESOLVE_SHIELD', useShield: false },
        rng,
        now,
      ).state;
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
          ? pickBestColorForPlayer(current, state)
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

function stripOppositeSide(card: Card): Card {
  return {
    id: card.id,
    color: card.color,
    kind: card.kind,
    number: card.number,
  };
}

export function sanitizeStateForPlayer(
  state: ServerGameState,
  viewerId: string,
): ClientGameView {
  const viewer = state.players.find((p) => p.id === viewerId);
  const isTwoSide = state.gameMode === 'two-side';
  const oppositeSide = state.activeSide === 'light' ? 'dark' : 'light';

  const publicPlayers: PublicPlayer[] = state.players.map((p) => ({
    id: p.id,
    name: p.name,
    avatarColor: p.avatarColor,
    isBot: p.isBot,
    isHost: p.isHost,
    connected: p.connected,
    seatIndex: p.seatIndex,
    cardCount: p.hand.length,
    oppositeHand:
      isTwoSide && p.id !== viewerId && !p.eliminated
        ? p.hand.map((c) => stripOppositeSide(applySideToCard(c, oppositeSide)))
        : undefined,
    score: p.score,
    eliminated: p.eliminated,
    eliminatedBy: p.eliminatedBy,
    uknowPreArmed: p.uknowPreArmed,
    uknowCalled: p.uknowCalled,
    uknowVulnerable: p.uknowVulnerable,
  }));

  const rawTop =
    state.discardPile.length > 0 ? state.discardPile[state.discardPile.length - 1] : null;
  const topCard = rawTop ? stripOppositeSide(rawTop) : null;
  const recentDiscards = state.discardPile.slice(-4).map(stripOppositeSide);
  const rawDrawTop =
    state.drawPile.length > 0 ? state.drawPile[state.drawPile.length - 1] : null;
  const drawPileTopOpposite =
    isTwoSide && rawDrawTop
      ? stripOppositeSide(applySideToCard(rawDrawTop, oppositeSide))
      : null;
  const currentTurnPlayer =
    state.phase === 'playing' ? state.players[state.currentTurnIndex] ?? null : null;
  // Private Roulette Visibility: only the victim receives revealed card faces
  const sanitizedRoulette = state.rouletteEvent
    ? {
        ...state.rouletteEvent,
        revealedCards:
          state.rouletteEvent.victimId === viewerId
            ? state.rouletteEvent.revealedCards.map(stripOppositeSide)
            : [],
      }
    : null;

  return {
    roomCode: state.roomCode,
    gameMode: state.gameMode,
    activeSide: state.activeSide,
    roundNumber: state.roundNumber,
    phase: state.phase,
    players: publicPlayers,
    myPlayerId: viewerId,
    // In Two Side mode, the player physically holds double-sided cards so Hold-to-Peek works client-side
    myHand: viewer
      ? isTwoSide
        ? viewer.hand.map((c) => structuredClone(c))
        : viewer.hand.map(stripOppositeSide)
      : [],
    drawPileCount: state.drawPile.length,
    drawPileTopOpposite,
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
