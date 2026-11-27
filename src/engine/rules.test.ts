import { describe, expect, it } from 'vitest';
import {
  CARD_COLORS,
  DARK_COLORS,
  LIGHT_COLORS,
  MAX_PLAYERS,
  TURN_DURATION_MS,
  createFullDeck,
  createTwoSideDeck,
  createZeroMercyExpansionDeck,
  getCardPoints,
  getDrawValue,
} from './deck';
import {
  addOrReconnectPlayer,
  applyGameAction,
  createLobbyState,
  isCardPlayable,
  resolveExpiredTurn,
  sanitizeStateForPlayer,
  startRound,
} from './rules';
import type { Card, ServerGameState } from './types';

function makeTestMatch(playerCount = 3): ServerGameState {
  let state = createLobbyState('TEST01', 'p1', 'Alice');
  for (let i = 2; i <= playerCount; i++) {
    state = addOrReconnectPlayer(state, `p${i}`, `Player${i}`).state;
  }
  state = startRound(state, () => 0.42, 10_000).state;
  // Normalize starter state so unit tests are isolated from random starter action cards
  state.pendingDrawCount = 0;
  state.lastDrawValue = 0;
  state.direction = 1;
  state.currentTurnIndex = 0;
  return state;
}

describe('UKNOW: Zero Mercy — Exact 168-Card Deck Composition', () => {
  it('contains exactly 168 cards matching UKNOW: Zero Mercy counts', () => {
    const deck = createFullDeck();
    expect(deck).toHaveLength(168);

    const colored = deck.filter((c) => c.color !== 'wild');
    const wilds = deck.filter((c) => c.color === 'wild');
    expect(colored).toHaveLength(144);
    expect(wilds).toHaveLength(24);

    for (const color of CARD_COLORS) {
      const ofColor = colored.filter((c) => c.color === color);
      expect(ofColor).toHaveLength(36);

      for (let num = 0; num <= 9; num++) {
        expect(ofColor.filter((c) => c.kind === 'number' && c.number === num)).toHaveLength(2);
      }
      expect(ofColor.filter((c) => c.kind === 'skip')).toHaveLength(3);
      expect(ofColor.filter((c) => c.kind === 'reverse')).toHaveLength(3);
      expect(ofColor.filter((c) => c.kind === 'draw2')).toHaveLength(3);
      expect(ofColor.filter((c) => c.kind === 'draw4')).toHaveLength(2);
      expect(ofColor.filter((c) => c.kind === 'skip_everyone')).toHaveLength(2);
      expect(ofColor.filter((c) => c.kind === 'discard_all')).toHaveLength(3);
    }

    expect(wilds.filter((c) => c.kind === 'wild_reverse_draw4')).toHaveLength(8);
    expect(wilds.filter((c) => c.kind === 'wild_draw6')).toHaveLength(4);
    expect(wilds.filter((c) => c.kind === 'wild_draw10')).toHaveLength(4);
    expect(wilds.filter((c) => c.kind === 'wild_color_roulette')).toHaveLength(8);
  });

  it('deals 7 cards per player and starts discard pile with a non-Wild card', () => {
    const state = makeTestMatch(4);
    expect(state.players.every((p) => p.hand.length === 7)).toBe(true);
    expect(state.discardPile).toHaveLength(1);
    expect(state.discardPile[0].color).not.toBe('wild');
    expect(state.drawPile.length).toBe(168 - 28 - 1);
  });
});

describe('Stacking Penalties & Wild Draw Rules', () => {
  it('allows equal or higher draw cards to stack regardless of color, rejects lower or roulette', () => {
    const state = makeTestMatch(3);
    state.pendingDrawCount = 4;
    state.lastDrawValue = 4;
    state.activeColor = 'red';

    const bluePlus2: Card = { id: 't1', color: 'blue', kind: 'draw2' };
    const greenPlus4: Card = { id: 't2', color: 'green', kind: 'draw4' };
    const wildRev4: Card = { id: 't3', color: 'wild', kind: 'wild_reverse_draw4' };
    const wild6: Card = { id: 't4', color: 'wild', kind: 'wild_draw6' };
    const wild10: Card = { id: 't5', color: 'wild', kind: 'wild_draw10' };
    const roulette: Card = { id: 't6', color: 'wild', kind: 'wild_color_roulette' };

    expect(isCardPlayable(bluePlus2, state)).toBe(false);
    expect(isCardPlayable(greenPlus4, state)).toBe(true);
    expect(isCardPlayable(wildRev4, state)).toBe(true);
    expect(isCardPlayable(wild6, state)).toBe(true);
    expect(isCardPlayable(wild10, state)).toBe(true);
    expect(isCardPlayable(roulette, state)).toBe(false);
    expect(getDrawValue(roulette)).toBeNull();
  });

  it('treats Colored Draw 4 as colored action on normal turn (matches color or any +4) and sets its color when stacked', () => {
    let state = makeTestMatch(3);
    state.pendingDrawCount = 0;
    state.activeColor = 'red';
    state.discardPile = [{ id: 'top-rev4', color: 'wild', kind: 'wild_reverse_draw4' }];

    const blueDraw4: Card = { id: 'bd4', color: 'blue', kind: 'draw4' };
    const yellowDraw2: Card = { id: 'yd2', color: 'yellow', kind: 'draw2' };

    // On normal turn, Blue +4 matches Wild Reverse +4 symbol even though activeColor is red
    expect(isCardPlayable(blueDraw4, state)).toBe(true);
    expect(isCardPlayable(yellowDraw2, state)).toBe(false);

    // On a regular red 5, Blue +4 is NOT playable (not a Wild!)
    state.discardPile = [{ id: 'top-r5', color: 'red', kind: 'number', number: 5 }];
    expect(isCardPlayable(blueDraw4, state)).toBe(false);

    // During a +2 penalty stack, Blue +4 CAN stack regardless of activeColor and sets activeColor to blue
    state.players[0].hand = [blueDraw4, { id: 'keep', color: 'red', kind: 'number', number: 1 }];
    state.pendingDrawCount = 2;
    state.lastDrawValue = 2;
    state.currentTurnIndex = 0;

    state = applyGameAction(state, 'p1', { type: 'PLAY_CARD', cardId: 'bd4' }).state;
    expect(state.pendingDrawCount).toBe(6);
    expect(state.lastDrawValue).toBe(4);
    expect(state.activeColor).toBe('blue');
  });

  it('handles 2-player Wild Reverse Draw 4 bouncing back onto the player who played it', () => {
    let state = makeTestMatch(2);
    const p1 = state.players[0];
    const p2 = state.players[1];

    const rev4: Card = { id: 'rev4', color: 'wild', kind: 'wild_reverse_draw4' };
    p1.hand = [rev4, { id: 'keep1', color: 'red', kind: 'number', number: 5 }];
    p2.hand = [{ id: 'p2c', color: 'blue', kind: 'number', number: 3 }];
    state.currentTurnIndex = 0;

    state = applyGameAction(state, 'p1', {
      type: 'PLAY_CARD',
      cardId: 'rev4',
      chosenColor: 'blue',
    }).state;

    expect(state.pendingDrawCount).toBe(4);
    expect(state.activeColor).toBe('blue');
    // Bounced back onto p1 in 2-player mode!
    expect(state.players[state.currentTurnIndex].id).toBe('p1');
  });
});

describe('Special Card Mechanics & Mercy Rule', () => {
  it('Discard All discards all same-color cards and wins immediately if hand empties', () => {
    let state = makeTestMatch(2);
    const p1 = state.players[0];
    p1.hand = [
      { id: 'd1', color: 'green', kind: 'discard_all' },
      { id: 'd2', color: 'green', kind: 'number', number: 9 },
      { id: 'd3', color: 'green', kind: 'skip' },
    ];
    state.activeColor = 'green';
    state.currentTurnIndex = 0;

    state = applyGameAction(state, 'p1', { type: 'PLAY_CARD', cardId: 'd1' }).state;
    expect(state.phase).toBe('round_over');
    expect(state.roundSummary?.winnerId).toBe('p1');
  });

  it('Skip Everyone lets the current player immediately take another turn', () => {
    let state = makeTestMatch(3);
    state.players[0].hand = [
      { id: 'se1', color: 'red', kind: 'skip_everyone' },
      { id: 'r5', color: 'red', kind: 'number', number: 5 },
    ];
    state.activeColor = 'red';
    state.currentTurnIndex = 0;

    state = applyGameAction(state, 'p1', { type: 'PLAY_CARD', cardId: 'se1' }).state;
    expect(state.players[state.currentTurnIndex].id).toBe('p1');
  });

  it('0 passes every active hand in the current direction', () => {
    let state = makeTestMatch(3);
    const c1: Card = { id: 'p1-0', color: 'red', kind: 'number', number: 0 };
    const c1Keep: Card = { id: 'p1-k', color: 'blue', kind: 'number', number: 2 };
    const c2: Card = { id: 'p2-a', color: 'green', kind: 'number', number: 4 };
    const c3: Card = { id: 'p3-a', color: 'yellow', kind: 'number', number: 8 };

    state.players[0].hand = [c1, c1Keep];
    state.players[1].hand = [c2];
    state.players[2].hand = [c3];
    state.activeColor = 'red';
    state.direction = 1;
    state.currentTurnIndex = 0;

    state = applyGameAction(state, 'p1', { type: 'PLAY_CARD', cardId: 'p1-0' }).state;

    // Direction 1: p1 -> p2, p2 -> p3, p3 -> p1
    expect(state.players[0].hand.map((c) => c.id)).toEqual(['p3-a']);
    expect(state.players[1].hand.map((c) => c.id)).toEqual(['p1-k']);
    expect(state.players[2].hand.map((c) => c.id)).toEqual(['p2-a']);
  });

  it('7 triggers swap modal and wins immediately if played as last card', () => {
    let state = makeTestMatch(3);
    state.players[0].hand = [
      { id: 'seven', color: 'blue', kind: 'number', number: 7 },
      { id: 'extra', color: 'blue', kind: 'number', number: 3 },
    ];
    state.players[2].hand = [{ id: 'target-card', color: 'red', kind: 'number', number: 1 }];
    state.activeColor = 'blue';
    state.currentTurnIndex = 0;

    state = applyGameAction(state, 'p1', { type: 'PLAY_CARD', cardId: 'seven' }).state;
    expect(state.pendingAction?.type).toBe('swap_hand');

    state = applyGameAction(state, 'p1', { type: 'SWAP_HAND', targetPlayerId: 'p3' }).state;
    expect(state.pendingAction).toBeNull();
    expect(state.players[0].hand.map((c) => c.id)).toEqual(['target-card']);
    expect(state.players[2].hand.map((c) => c.id)).toEqual(['extra']);

    // Last card 7 wins without swap
    state.currentTurnIndex = 0;
    state.activeColor = 'red';
    state.players[0].hand = [{ id: 'last7', color: 'red', kind: 'number', number: 7 }];
    state = applyGameAction(state, 'p1', { type: 'PLAY_CARD', cardId: 'last7' }).state;
    expect(state.phase).toBe('round_over');
    expect(state.roundSummary?.winnerId).toBe('p1');
  });

  it('eliminates a player immediately at 25+ cards and awards +250 Mercy bonus', () => {
    let state = makeTestMatch(2);
    state.players[0].hand = [{ id: 'w10', color: 'wild', kind: 'wild_draw10' }];
    state.players[0].hand.push({ id: 'keep', color: 'red', kind: 'number', number: 1 });
    state.players[1].hand = Array.from({ length: 16 }, (_, i) => ({
      id: `f-${i}`,
      color: 'blue' as const,
      kind: 'number' as const,
      number: 5,
    }));
    state.currentTurnIndex = 0;

    state = applyGameAction(state, 'p1', {
      type: 'PLAY_CARD',
      cardId: 'w10',
      chosenColor: 'red',
    }).state;

    // p2 takes +10 -> 26 cards >= 25 -> immediate elimination -> p1 last standing!
    state = applyGameAction(state, 'p2', { type: 'ACCEPT_DRAW_PENALTY' }).state;
    expect(state.players[1].eliminated).toBe(true);
    expect(state.phase).toBe('round_over');
    expect(state.roundSummary?.reason).toBe('last_standing');
    expect(state.roundSummary?.mercyBonus).toBe(250);
  });

  it('Wild Color Roulette prompts victim, requires strict color match (Wilds do NOT count), and hides cards from others', () => {
    let state = makeTestMatch(3);
    state.players[0].hand = [
      { id: 'cr', color: 'wild', kind: 'wild_color_roulette' },
      { id: 'k', color: 'red', kind: 'number', number: 2 },
    ];
    state.players[1].hand = [{ id: 'b1', color: 'blue', kind: 'number', number: 1 }];
    state.drawPile = [
      { id: 'match-green', color: 'green', kind: 'number', number: 3 },
      { id: 'wild-skip', color: 'wild', kind: 'wild_draw6' },
      { id: 'wrong-red', color: 'red', kind: 'number', number: 9 },
    ];
    state.currentTurnIndex = 0;

    // Caster plays Wild Color Roulette -> turn moves to victim (p2) with pendingAction 'roulette_color'
    state = applyGameAction(state, 'p1', { type: 'PLAY_CARD', cardId: 'cr' }).state;
    expect(state.pendingAction?.type).toBe('roulette_color');
    expect(state.pendingAction?.playerId).toBe('p2');
    expect(state.players[state.currentTurnIndex].id).toBe('p2');

    // Victim chooses green -> flips wrong-red, wild-skip (Wild does NOT stop!), then match-green
    state = applyGameAction(state, 'p2', { type: 'CHOOSE_COLOR', color: 'green' }).state;
    expect(state.activeColor).toBe('green');
    expect(state.rouletteEvent?.revealedCards.map((c) => c.id)).toEqual([
      'wrong-red',
      'wild-skip',
      'match-green',
    ]);
    expect(state.players[1].hand).toHaveLength(4);
    expect(state.players[state.currentTurnIndex].id).toBe('p3');

    // Private draw visibility: victim sees revealedCards, other players do not
    const victimView = sanitizeStateForPlayer(state, 'p2');
    const casterView = sanitizeStateForPlayer(state, 'p1');
    expect(victimView.rouletteEvent?.revealedCards).toHaveLength(3);
    expect(casterView.rouletteEvent?.revealedCards).toEqual([]);
    expect(casterView.rouletteEvent?.revealedCount).toBe(3);
  });

  it('Single-card draw passes immediately if unplayable, or offers play/keep if playable', () => {
    let state = makeTestMatch(2);
    state.activeColor = 'red';
    state.discardPile = [{ id: 'top-r4', color: 'red', kind: 'number', number: 4 }];
    state.players[0].hand = [{ id: 'b9', color: 'blue', kind: 'number', number: 9 }];
    state.players[1].hand = [{ id: 'g1', color: 'green', kind: 'number', number: 1 }];
    state.drawPile = [
      { id: 'drawn-playable', color: 'red', kind: 'number', number: 6 },
      { id: 'drawn-miss', color: 'yellow', kind: 'number', number: 2 },
    ];
    state.currentTurnIndex = 0;

    // p1 draws yellow 2 (not playable on red 4) -> auto-passes to p2!
    state = applyGameAction(state, 'p1', { type: 'DRAW_CARD' }).state;
    expect(state.players[0].hand).toHaveLength(2);
    expect(state.hasDrawnThisTurn).toBe(false);
    expect(state.players[state.currentTurnIndex].id).toBe('p2');

    // p2 draws red 6 (playable on red 4) -> stays on p2 with Play/Pass choice!
    state = applyGameAction(state, 'p2', { type: 'DRAW_CARD' }).state;
    expect(state.hasDrawnThisTurn).toBe(true);
    expect(state.lastDrawnCardId).toBe('drawn-playable');
    expect(state.players[state.currentTurnIndex].id).toBe('p2');

    // p2 chooses Keep & Pass -> passes to p1
    state = applyGameAction(state, 'p2', { type: 'PASS_AFTER_DRAW' }).state;
    expect(state.hasDrawnThisTurn).toBe(false);
    expect(state.players[state.currentTurnIndex].id).toBe('p1');
  });

  it('keeps UKNOW vulnerability open across subsequent turns until caught or called', () => {
    let state = makeTestMatch(3);
    state.players[0].hand = [
      { id: 'a1', color: 'red', kind: 'number', number: 1 },
      { id: 'a2', color: 'red', kind: 'number', number: 2 },
    ];
    state.players[1].hand = [
      { id: 'b1', color: 'red', kind: 'number', number: 5 },
      { id: 'b2', color: 'blue', kind: 'number', number: 8 },
    ];
    state.activeColor = 'red';
    state.currentTurnIndex = 0;

    // p1 plays down to 1 without calling UKNOW
    state = applyGameAction(state, 'p1', { type: 'PLAY_CARD', cardId: 'a1' }).state;
    expect(state.players[0].uknowVulnerable).toBe(true);

    // p2 plays a card, moving turn to p3 — p1 STILL remains vulnerable!
    state = applyGameAction(state, 'p2', { type: 'PLAY_CARD', cardId: 'b1' }).state;
    expect(state.players[0].uknowVulnerable).toBe(true);

    // p3 catches p1 for +2 penalty cards
    state = applyGameAction(state, 'p3', { type: 'CATCH_UKNOW', targetPlayerId: 'p1' }).state;
    expect(state.players[0].hand).toHaveLength(3);
    expect(state.players[0].uknowVulnerable).toBe(false);
  });

  it('supports UKNOW catch (+2 penalty), reshuffle on empty draw pile, and timeout fallback', () => {
    let state = makeTestMatch(2);
    state.players[0].hand = [
      { id: 'a1', color: 'red', kind: 'number', number: 1 },
      { id: 'a2', color: 'red', kind: 'number', number: 2 },
    ];
    state.activeColor = 'red';
    state.currentTurnIndex = 0;

    // Play down to 1 without calling UKNOW
    state = applyGameAction(state, 'p1', { type: 'PLAY_CARD', cardId: 'a1' }).state;
    expect(state.players[0].uknowVulnerable).toBe(true);

    // Opponent catches before taking turn
    state = applyGameAction(state, 'p2', { type: 'CATCH_UKNOW', targetPlayerId: 'p1' }).state;
    expect(state.players[0].hand).toHaveLength(3);

    // Timeout fallback resolves pending color choice without deadlocking
    state.pendingAction = {
      type: 'choose_color',
      playerId: 'p2',
      card: { id: 'w6', color: 'wild', kind: 'wild_draw6' },
      expiresAt: 5000,
    };
    const resolved = resolveExpiredTurn(state, () => 0.5, 6000);
    expect(resolved?.pendingAction).toBeNull();
    expect(resolved?.pendingDrawCount).toBe(6);

    // Sanitized client view hides opponents' cards
    const view = sanitizeStateForPlayer(state, 'p1');
    expect(view.myHand).toHaveLength(3);
    expect('drawPile' in view).toBe(false);
    expect(getCardPoints({ id: 'x', color: 'wild', kind: 'wild_draw10' })).toBe(50);
  });

  it('supports up to 10 players and uses a 90-second turn timer', () => {
    expect(MAX_PLAYERS).toBe(10);
    expect(TURN_DURATION_MS).toBe(90_000);

    let lobby = createLobbyState('TEN10', 'p1', 'Alice');
    for (let i = 2; i <= 10; i++) {
      lobby = addOrReconnectPlayer(lobby, `p${i}`, `Player${i}`).state;
    }
    expect(lobby.players).toHaveLength(10);

    const extra = addOrReconnectPlayer(lobby, 'p11', 'Overflow');
    expect(extra.error).toContain('10');

    const state = startRound(lobby, () => 0.42, 10_000).state;
    expect(state.players.every((p) => p.hand.length === 7)).toBe(true);
    expect(state.turnExpiresAt - 10_000).toBe(90_000);
  });
});

describe('UKNOW: Two Side — 112-Card Double-Sided Mode', () => {
  it('builds a 112-card double-sided deck with exact Light and Dark face distributions', () => {
    const deck = createTwoSideDeck(() => 0.37);
    expect(deck).toHaveLength(112);
    expect(deck.every((c) => Boolean(c.lightFace && c.darkFace))).toBe(true);

    for (const col of LIGHT_COLORS) {
      const ofCol = deck.filter((c) => c.lightFace?.color === col);
      expect(ofCol).toHaveLength(26);
      for (let n = 1; n <= 9; n++) {
        expect(ofCol.filter((c) => c.lightFace?.kind === 'number' && c.lightFace.number === n)).toHaveLength(2);
      }
      expect(ofCol.filter((c) => c.lightFace?.kind === 'draw1')).toHaveLength(2);
      expect(ofCol.filter((c) => c.lightFace?.kind === 'reverse')).toHaveLength(2);
      expect(ofCol.filter((c) => c.lightFace?.kind === 'skip')).toHaveLength(2);
      expect(ofCol.filter((c) => c.lightFace?.kind === 'flip')).toHaveLength(2);
    }
    expect(deck.filter((c) => c.lightFace?.kind === 'wild')).toHaveLength(4);
    expect(deck.filter((c) => c.lightFace?.kind === 'wild_draw2')).toHaveLength(4);

    for (const col of DARK_COLORS) {
      const ofCol = deck.filter((c) => c.darkFace?.color === col);
      expect(ofCol).toHaveLength(26);
      for (let n = 1; n <= 9; n++) {
        expect(ofCol.filter((c) => c.darkFace?.kind === 'number' && c.darkFace.number === n)).toHaveLength(2);
      }
      expect(ofCol.filter((c) => c.darkFace?.kind === 'draw5')).toHaveLength(2);
      expect(ofCol.filter((c) => c.darkFace?.kind === 'reverse')).toHaveLength(2);
      expect(ofCol.filter((c) => c.darkFace?.kind === 'skip_everyone')).toHaveLength(2);
      expect(ofCol.filter((c) => c.darkFace?.kind === 'flip')).toHaveLength(2);
    }
    expect(deck.filter((c) => c.darkFace?.kind === 'wild')).toHaveLength(4);
    expect(deck.filter((c) => c.darkFace?.kind === 'wild_draw_color')).toHaveLength(4);
  });

  it('flips activeSide, hands, draw pile, and discard pile when Flip is played, and handles Dark Side +5 / Wild Draw Color without Mercy elimination', () => {
    let lobby = createLobbyState('TSIDE1', 'p1', 'Alice', 'two-side');
    lobby = addOrReconnectPlayer(lobby, 'p2', 'Bob').state;
    lobby = addOrReconnectPlayer(lobby, 'p3', 'Cara').state;
    let state = startRound(lobby, () => 0.15, 10_000).state;

    expect(state.gameMode).toBe('two-side');
    expect(state.players.every((p) => p.hand.length === 7)).toBe(true);

    // Force Light side state with a Flip card in p1 hand
    state.activeSide = 'light';
    state.activeColor = 'red';
    state.direction = 1;
    state.currentTurnIndex = 0;
    state.discardPile = [
      {
        id: 'top',
        color: 'red',
        kind: 'number',
        number: 3,
        lightFace: { color: 'red', kind: 'number', number: 3 },
        darkFace: { color: 'pink', kind: 'number', number: 8 },
      },
    ];
    state.players[0].hand = [
      {
        id: 'flip-1',
        color: 'red',
        kind: 'flip',
        lightFace: { color: 'red', kind: 'flip' },
        darkFace: { color: 'purple', kind: 'flip' },
      },
      {
        id: 'p1-hold',
        color: 'blue',
        kind: 'number',
        number: 5,
        lightFace: { color: 'blue', kind: 'number', number: 5 },
        darkFace: { color: 'teal', kind: 'draw5' },
      },
    ];

    state = applyGameAction(state, 'p1', { type: 'PLAY_CARD', cardId: 'flip-1' }).state;
    expect(state.activeSide).toBe('dark');
    expect(state.activeColor).toBe('purple');
    expect(state.lastEvent?.type).toBe('flip');
    expect(state.players[0].hand[0].color).toBe('teal');
    expect(state.players[0].hand[0].kind).toBe('draw5');
    expect(state.players[state.currentTurnIndex].id).toBe('p2');

    // Dark side Wild Draw Color draws until matching dark color, and does NOT Mercy-eliminate at 25+
    state.players[1].hand = Array.from({ length: 24 }, (_, idx) => ({
      id: `p2-keep-${idx}`,
      color: 'teal' as const,
      kind: 'number' as const,
      number: 2,
    }));
    state.players[1].hand.push({
      id: 'wdc',
      color: 'wild',
      kind: 'wild_draw_color',
      lightFace: { color: 'wild', kind: 'wild_draw2' },
      darkFace: { color: 'wild', kind: 'wild_draw_color' },
    });
    state.drawPile = [
      { id: 'hit-pink', color: 'pink', kind: 'number', number: 9 },
      { id: 'miss-wild', color: 'wild', kind: 'wild' },
      { id: 'miss-orange', color: 'orange', kind: 'number', number: 4 },
    ];

    state = applyGameAction(state, 'p2', {
      type: 'PLAY_CARD',
      cardId: 'wdc',
      chosenColor: 'pink',
    }).state;

    // p3 drew miss-orange, miss-wild, hit-pink (3 cards) and lost turn -> back to p1
    expect(state.players[2].hand.length).toBeGreaterThanOrEqual(10);
    expect(state.players[2].eliminated).toBe(false);
    expect(state.players[state.currentTurnIndex].id).toBe('p1');
    // p2 still has 24 cards and is NOT eliminated because Two Side has no Mercy rule
    expect(state.players[1].eliminated).toBe(false);
  });

  it('caps Two Side rooms at 5 players, blocks >5 switch from Zero Mercy, and exposes opposite-side opponent hands and draw top in client view', () => {
    // 1. Two Side room rejects 6th player and 6th bot
    let tsLobby = createLobbyState('TSCAP5', 'p1', 'Host', 'two-side');
    for (let i = 2; i <= 5; i++) {
      const added = addOrReconnectPlayer(tsLobby, `p${i}`, `Player ${i}`);
      expect(added.error).toBeUndefined();
      tsLobby = added.state;
    }
    expect(tsLobby.players).toHaveLength(5);

    const extraHuman = addOrReconnectPlayer(tsLobby, 'p6', 'Player 6');
    expect(extraHuman.error).toContain('5');
    expect(extraHuman.state.players).toHaveLength(5);

    const extraBot = applyGameAction(tsLobby, 'p1', { type: 'ADD_BOT' });
    expect(extraBot.error).toContain('5');
    expect(extraBot.state.players).toHaveLength(5);

    // 2. Zero Mercy room with 6 players cannot switch to Two Side
    let zmLobby = createLobbyState('ZMCAP6', 'p1', 'Host', 'zero-mercy');
    for (let i = 2; i <= 6; i++) {
      zmLobby = addOrReconnectPlayer(zmLobby, `p${i}`, `Player ${i}`).state;
    }
    const switchBlocked = applyGameAction(zmLobby, 'p1', {
      type: 'SET_GAME_MODE',
      gameMode: 'two-side',
    });
    expect(switchBlocked.error).toContain('5');
    expect(switchBlocked.state.gameMode).toBe('zero-mercy');

    // 3. ClientGameView in Two Side exposes opponent oppositeHand and drawPileTopOpposite, plus dual-face myHand
    let tsState = startRound(tsLobby, () => 0.25, 20_000).state;
    tsState.activeSide = 'light';
    const topDraw = tsState.drawPile[tsState.drawPile.length - 1];
    const oppFirstCard = tsState.players[1].hand[0];

    const view = sanitizeStateForPlayer(tsState, 'p1');
    expect(view.myHand[0].lightFace).toBeDefined();
    expect(view.myHand[0].darkFace).toBeDefined();
    expect(view.drawPileTopOpposite).toBeTruthy();
    expect(view.drawPileTopOpposite?.color).toBe(topDraw.darkFace?.color);
    expect(view.drawPileTopOpposite?.kind).toBe(topDraw.darkFace?.kind);

    const oppPublic = view.players.find((p) => p.id === 'p2')!;
    expect(oppPublic.oppositeHand).toHaveLength(7);
    expect(oppPublic.oppositeHand?.[0].color).toBe(oppFirstCard.darkFace?.color);
    expect(oppPublic.oppositeHand?.[0].kind).toBe(oppFirstCard.darkFace?.kind);
    expect(oppPublic.oppositeHand?.[0].lightFace).toBeUndefined();
    expect(oppPublic.oppositeHand?.[0].darkFace).toBeUndefined();

    // Viewer's own PublicPlayer does not duplicate oppositeHand
    const mePublic = view.players.find((p) => p.id === 'p1')!;
    expect(mePublic.oppositeHand).toBeUndefined();
  });
});

describe('UKNOW: Zero Mercy Expansion — 196-Card Mode & Mechanics', () => {
  it('builds the exact 196-card Expansion deck including +8, +10x8, Shield, Swap+4, Colored +6, and Skip x2', () => {
    const deck = createZeroMercyExpansionDeck();
    expect(deck).toHaveLength(196);
    expect(deck.filter((c) => c.kind === 'wild_draw10')).toHaveLength(8);
    expect(deck.filter((c) => c.kind === 'wild_draw8')).toHaveLength(4);
    expect(deck.filter((c) => c.kind === 'wild_shield')).toHaveLength(4);
    expect(deck.filter((c) => c.kind === 'wild_swap_draw4')).toHaveLength(4);
    expect(deck.filter((c) => c.kind === 'draw6')).toHaveLength(4);
    expect(deck.filter((c) => c.kind === 'skip_two')).toHaveLength(8);
    for (const col of CARD_COLORS) {
      expect(deck.filter((c) => c.color === col && c.kind === 'draw6')).toHaveLength(1);
      expect(deck.filter((c) => c.color === col && c.kind === 'skip_two')).toHaveLength(2);
    }
  });

  it('supports Skip x2, +6/+8/+10 stacking, Wild Shield stack bounce, Wild Swap +4, reactive Shield block, and custom Roulette', () => {
    let lobby = createLobbyState('EXP001', 'p1', 'Alice', 'zero-mercy-expansion');
    lobby = addOrReconnectPlayer(lobby, 'p2', 'Bob').state;
    lobby = addOrReconnectPlayer(lobby, 'p3', 'Cara').state;
    lobby = addOrReconnectPlayer(lobby, 'p4', 'Dan').state;
    let state = startRound(lobby, () => 0.12, 30_000).state;

    // 1. Skip x2 skips p2 and p3, landing on p4
    state.direction = 1;
    state.currentTurnIndex = 0;
    state.pendingDrawCount = 0;
    state.lastDrawValue = 0;
    state.pendingAction = null;
    state.activeColor = 'green';
    state.discardPile = [{ id: 'top-g', color: 'green', kind: 'number', number: 2 }];
    state.players[0].hand = [
      { id: 'sk2', color: 'green', kind: 'skip_two' },
      { id: 'keep1', color: 'red', kind: 'number', number: 1 },
    ];
    state = applyGameAction(state, 'p1', { type: 'PLAY_CARD', cardId: 'sk2' }).state;
    expect(state.players[state.currentTurnIndex].id).toBe('p4');

    // 2. Colored +6 -> Wild +8 -> Wild Shield bounce forward onto p3 (p2 does not draw!)
    state.players[3].hand = [
      { id: 'cd6', color: 'green', kind: 'draw6' },
      { id: 'keep4', color: 'yellow', kind: 'number', number: 3 },
    ];
    state.players[0].hand = [
      { id: 'wd8', color: 'wild', kind: 'wild_draw8' },
      { id: 'keep1b', color: 'blue', kind: 'number', number: 4 },
    ];
    state.players[1].hand = [
      { id: 'shd1', color: 'wild', kind: 'wild_shield' },
      { id: 'keep2', color: 'red', kind: 'number', number: 5 },
    ];

    state = applyGameAction(state, 'p4', { type: 'PLAY_CARD', cardId: 'cd6' }).state;
    expect(state.pendingDrawCount).toBe(6);
    expect(state.players[state.currentTurnIndex].id).toBe('p1');

    state = applyGameAction(state, 'p1', {
      type: 'PLAY_CARD',
      cardId: 'wd8',
      chosenColor: 'yellow',
    }).state;
    expect(state.pendingDrawCount).toBe(14);
    expect(state.lastDrawValue).toBe(8);
    expect(state.players[state.currentTurnIndex].id).toBe('p2');

    // p2 plays Wild Shield against +14 stack -> blocks draw & bounces +14 to p3
    state = applyGameAction(state, 'p2', {
      type: 'PLAY_CARD',
      cardId: 'shd1',
      chosenColor: 'blue',
    }).state;
    expect(state.players[1].hand).toHaveLength(1); // still has keep2, drew 0 cards!
    expect(state.activeColor).toBe('blue');
    expect(state.pendingDrawCount).toBe(14);
    expect(state.players[state.currentTurnIndex].id).toBe('p3');

    // Clear stack on p3 by adjusting state and verify Wild Swap +4 + reactive Wild Shield
    state.pendingDrawCount = 0;
    state.lastDrawValue = 0;
    state.currentTurnIndex = 2; // p3
    state.players[2].hand = [
      { id: 'sw4', color: 'wild', kind: 'wild_swap_draw4' },
      { id: 'p3-a', color: 'red', kind: 'number', number: 9 },
      { id: 'p3-b', color: 'blue', kind: 'number', number: 6 },
    ];
    // Target p4 who does NOT have Shield -> swaps and forces p4 to draw 4
    state.players[3].hand = [{ id: 'p4-only', color: 'green', kind: 'number', number: 8 }];
    state = applyGameAction(state, 'p3', {
      type: 'PLAY_CARD',
      cardId: 'sw4',
      chosenColor: 'red',
    }).state;
    expect(state.pendingAction?.type).toBe('swap_hand');
    state = applyGameAction(state, 'p3', { type: 'SWAP_HAND', targetPlayerId: 'p4' }).state;
    expect(state.players[2].hand).toHaveLength(1); // p3 got p4-only
    expect(state.players[3].hand).toHaveLength(6); // p4 got 2 cards + 4 drawn

    // Reactive Shield against Wild Swap +4 when target holds Wild Shield
    state.currentTurnIndex = 0; // p1
    state.players[0].hand = [
      { id: 'sw4-2', color: 'wild', kind: 'wild_swap_draw4' },
      { id: 'p1-extra', color: 'red', kind: 'number', number: 2 },
    ];
    state.players[3].hand = [
      { id: 'shd-react', color: 'wild', kind: 'wild_shield' },
      { id: 'p4-stay', color: 'yellow', kind: 'number', number: 7 },
    ];
    state = applyGameAction(state, 'p1', {
      type: 'PLAY_CARD',
      cardId: 'sw4-2',
      chosenColor: 'green',
    }).state;
    state = applyGameAction(state, 'p1', { type: 'SWAP_HAND', targetPlayerId: 'p4' }).state;
    expect(state.pendingAction?.type).toBe('shield_react');
    expect(state.pendingAction?.playerId).toBe('p4');
    state = applyGameAction(state, 'p4', {
      type: 'RESOLVE_SHIELD',
      useShield: true,
      color: 'yellow',
    }).state;
    // Hand swap blocked, activeColor becomes yellow, and +4 bounces forward!
    expect(state.players[3].hand).toHaveLength(1);
    expect(state.players[3].hand[0].id).toBe('p4-stay');
    expect(state.pendingDrawCount).toBe(4);
    expect(state.activeColor).toBe('yellow');

    // Custom Wild Color Roulette in Expansion uses exact Zero Mercy strict color match rule
    state.pendingDrawCount = 0;
    state.lastDrawValue = 0;
    state.currentTurnIndex = 0;
    state.players[0].hand = [
      { id: 'rlt', color: 'wild', kind: 'wild_color_roulette' },
      { id: 'keep1c', color: 'blue', kind: 'number', number: 1 },
    ];
    state.drawPile = [
      { id: 'hit-b', color: 'blue', kind: 'number', number: 5 },
      { id: 'miss-w', color: 'wild', kind: 'wild_draw8' },
    ];
    state = applyGameAction(state, 'p1', { type: 'PLAY_CARD', cardId: 'rlt' }).state;
    expect(state.pendingAction?.type).toBe('roulette_color');
    expect(state.pendingAction?.playerId).toBe('p2');
    state = applyGameAction(state, 'p2', { type: 'CHOOSE_COLOR', color: 'blue' }).state;
    expect(state.rouletteEvent?.revealedCount).toBe(2);
  });
});
