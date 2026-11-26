import { CARD_COLORS, getDrawValue } from './deck.ts';
import { isCardPlayable } from './rules.ts';
import type { Card, CardColor, ClientAction, Player, ServerGameState } from './types.ts';

function bestColorInHand(hand: Card[]): CardColor {
  const counts: Record<CardColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const c of hand) {
    if (c.color !== 'wild') counts[c.color]++;
  }
  return CARD_COLORS.reduce((best, c) => (counts[c] > counts[best] ? c : best), 'red');
}

function scoreCardPriority(card: Card, hand: Card[]): number {
  if (card.kind === 'discard_all') {
    const sameColorCount = hand.filter((c) => c.color === card.color).length;
    return 90 + sameColorCount * 15;
  }
  if (card.kind === 'skip_everyone') return 85;
  if (card.kind === 'wild_draw10') return 75;
  if (card.kind === 'wild_draw6') return 70;
  if (card.kind === 'wild_color_roulette') return 65;
  if (card.kind === 'draw4' || card.kind === 'wild_reverse_draw4') return 60;
  if (card.kind === 'draw2') return 55;
  if (card.kind === 'skip' || card.kind === 'reverse') return 50;
  if (card.kind === 'number' && card.number === 7) return 45;
  if (card.kind === 'number') return 20 + (card.number ?? 0);
  return 10;
}

/**
 * Computes the next action for whichever AI bot currently owns the turn or pending modal.
 */
export function decideBotAction(
  state: ServerGameState,
  rng: () => number = Math.random,
  now: number = Date.now(),
): { botId: string; action: ClientAction } | null {
  if (state.phase !== 'playing') return null;

  // Check if a bot should catch a vulnerable player after a realistic ~2.2s human reaction window
  const vulnerable = state.players.find(
    (p) =>
      p.uknowVulnerable &&
      !p.eliminated &&
      p.hand.length === 1 &&
      now - (p.uknowVulnerableSince ?? 0) >= 2200,
  );
  if (vulnerable) {
    const botCatcher = state.players.find((p) => p.isBot && !p.eliminated && p.id !== vulnerable.id);
    if (botCatcher && rng() < 0.55) {
      return {
        botId: botCatcher.id,
        action: { type: 'CATCH_UKNOW', targetPlayerId: vulnerable.id },
      };
    }
  }

  // Pending modal action
  if (state.pendingAction) {
    const pendingBot = state.players.find(
      (p) => p.id === state.pendingAction!.playerId && p.isBot && !p.eliminated,
    );
    if (!pendingBot) return null;

    if (state.pendingAction.type === 'choose_color' || state.pendingAction.type === 'roulette_color') {
      return {
        botId: pendingBot.id,
        action: { type: 'CHOOSE_COLOR', color: bestColorInHand(pendingBot.hand) },
      };
    }

    if (state.pendingAction.type === 'swap_hand') {
      const opponents = state.players
        .filter((p) => !p.eliminated && p.id !== pendingBot.id)
        .sort((a, b) => a.hand.length - b.hand.length);
      if (opponents.length > 0) {
        return {
          botId: pendingBot.id,
          action: { type: 'SWAP_HAND', targetPlayerId: opponents[0].id },
        };
      }
    }
  }

  // Any bot sitting at 1 card without having called UKNOW shouts it after a realistic ~1.6s delay
  const vulnerableBot = state.players.find(
    (p) =>
      p.isBot &&
      !p.eliminated &&
      p.hand.length === 1 &&
      p.uknowVulnerable &&
      !p.uknowCalled &&
      now - (p.uknowVulnerableSince ?? 0) >= 1600,
  );
  if (vulnerableBot) {
    return { botId: vulnerableBot.id, action: { type: 'CALL_UKNOW' } };
  }

  const current: Player | undefined = state.players[state.currentTurnIndex];
  if (!current || !current.isBot || current.eliminated) return null;

  // Call UKNOW! automatically ~55% of the time when down to 2 cards before playing (leaving ~45% catchable for ~1.6s)
  if (current.hand.length === 2 && !current.uknowPreArmed && rng() < 0.55) {
    const hasPlayable = current.hand.some((c) => isCardPlayable(c, state));
    if (hasPlayable) {
      return { botId: current.id, action: { type: 'CALL_UKNOW' } };
    }
  }

  const playable = current.hand.filter((c) => isCardPlayable(c, state));

  // If stack is active, stack the smallest sufficient draw card (or biggest if cornered)
  if (state.pendingDrawCount > 0) {
    if (playable.length > 0) {
      const sorted = [...playable].sort(
        (a, b) => (getDrawValue(a) ?? 99) - (getDrawValue(b) ?? 99),
      );
      const chosen = sorted[0];
      return {
        botId: current.id,
        action: {
          type: 'PLAY_CARD',
          cardId: chosen.id,
          chosenColor: chosen.color === 'wild' ? bestColorInHand(current.hand) : undefined,
        },
      };
    }
    return { botId: current.id, action: { type: 'ACCEPT_DRAW_PENALTY' } };
  }

  // If bot just drew a single playable card this turn, immediately play it
  if (state.hasDrawnThisTurn && state.lastDrawnCardId) {
    const drawnCard = current.hand.find((c) => c.id === state.lastDrawnCardId);
    if (drawnCard && isCardPlayable(drawnCard, state)) {
      return {
        botId: current.id,
        action: {
          type: 'PLAY_CARD',
          cardId: drawnCard.id,
          chosenColor:
            drawnCard.color === 'wild' && drawnCard.kind !== 'wild_color_roulette'
              ? bestColorInHand(current.hand)
              : undefined,
        },
      };
    }
    return { botId: current.id, action: { type: 'PASS_AFTER_DRAW' } };
  }

  // Normal turn: play highest priority playable card
  if (playable.length > 0) {
    const sorted = [...playable].sort(
      (a, b) => scoreCardPriority(b, current.hand) - scoreCardPriority(a, current.hand),
    );
    const chosen = sorted[0];

    // If playing 7 would swap a 1-card hand into an opponent's 10-card hand, prefer another playable card if available
    let finalCard = chosen;
    if (chosen.kind === 'number' && chosen.number === 7 && current.hand.length <= 2) {
      const alt = sorted.find((c) => !(c.kind === 'number' && c.number === 7));
      if (alt) finalCard = alt;
    }

    return {
      botId: current.id,
      action: {
        type: 'PLAY_CARD',
        cardId: finalCard.id,
        chosenColor:
          finalCard.color === 'wild' && finalCard.kind !== 'wild_color_roulette'
            ? bestColorInHand(current.hand)
            : undefined,
      },
    };
  }

  // No playable card -> Draw 1 card (Single-Card Draw)
  return { botId: current.id, action: { type: 'DRAW_CARD' } };
}
