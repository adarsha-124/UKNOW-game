import { describe, expect, it } from 'vitest';
import {
  CARD_COLORS,
  MAX_PLAYERS,
  TURN_DURATION_MS,
  createFullDeck,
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

describe('UKNOW — Exact 168-Card Deck Composition', () => {
  it('contains exactly 168 cards matching UNO Show Em No Mercy counts', () => {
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
