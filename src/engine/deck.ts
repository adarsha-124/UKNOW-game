import type { Card, CardColor, CardKind } from './types.ts';

export const CARD_COLORS: readonly CardColor[] = ['red', 'yellow', 'green', 'blue'] as const;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const MERCY_LIMIT = 25;
export const DANGER_THRESHOLD = 20;
export const TURN_DURATION_MS = 90_000;
export const MERCY_ELIMINATION_BONUS = 250;

/**
 * Builds the exact 168-card UNO Show 'Em No Mercy deck:
 * - 4 colors x 36 cards = 144 colored cards:
 *   - 0-9: 2 each (20 per color)
 *   - Skip: 3 per color
 *   - Reverse: 3 per color
 *   - Draw 2 (+2): 3 per color
 *   - Draw 4 (+4 colored): 2 per color
 *   - Skip Everyone: 2 per color
 *   - Discard All: 3 per color
 * - 24 Wild cards:
 *   - Wild Reverse Draw 4 (+4): 8
 *   - Wild Draw 6 (+6): 4
 *   - Wild Draw 10 (+10): 4
 *   - Wild Color Roulette: 8
 */
export function createFullDeck(): Card[] {
  const cards: Card[] = [];
  let seq = 1;
  const nextId = () => `c-${String(seq++).padStart(3, '0')}`;

  for (const color of CARD_COLORS) {
    // Numbers 0-9: 2 of each (20 cards per color)
    for (let num = 0; num <= 9; num++) {
      cards.push({ id: nextId(), color, kind: 'number', number: num });
      cards.push({ id: nextId(), color, kind: 'number', number: num });
    }

    // Colored Action Cards (16 cards per color)
    const coloredActions: Array<[CardKind, number]> = [
      ['skip', 3],
      ['reverse', 3],
      ['draw2', 3],
      ['draw4', 2],
      ['skip_everyone', 2],
      ['discard_all', 3],
    ];

    for (const [kind, count] of coloredActions) {
      for (let i = 0; i < count; i++) {
        cards.push({ id: nextId(), color, kind });
      }
    }
  }

  // Wild Cards (24 cards total)
  const wilds: Array<[CardKind, number]> = [
    ['wild_reverse_draw4', 8],
    ['wild_draw6', 4],
    ['wild_draw10', 4],
    ['wild_color_roulette', 8],
  ];

  for (const [kind, count] of wilds) {
    for (let i = 0; i < count; i++) {
      cards.push({ id: nextId(), color: 'wild', kind });
    }
  }

  return cards;
}

export function shuffleCards<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Returns the draw penalty value if the card is a stackable Draw card,
 * or null if it cannot start/continue a draw stack.
 */
export function getDrawValue(card: Card): number | null {
  switch (card.kind) {
    case 'draw2':
      return 2;
    case 'draw4':
    case 'wild_reverse_draw4':
      return 4;
    case 'wild_draw6':
      return 6;
    case 'wild_draw10':
      return 10;
    default:
      return null;
  }
}

export function isWildCard(card: Card): boolean {
  return card.color === 'wild';
}

export function getCardPoints(card: Card): number {
  if (card.kind === 'number') {
    return card.number ?? 0;
  }
  if (card.color === 'wild') {
    return 50;
  }
  return 20;
}

export function getCardLabel(card: Card): string {
  switch (card.kind) {
    case 'number':
      return String(card.number ?? 0);
    case 'skip':
      return 'Skip';
    case 'reverse':
      return 'Reverse';
    case 'draw2':
      return '+2';
    case 'draw4':
      return '+4';
    case 'skip_everyone':
      return 'Skip Everyone';
    case 'discard_all':
      return 'Discard All';
    case 'wild_reverse_draw4':
      return 'Wild Reverse +4';
    case 'wild_draw6':
      return 'Wild +6';
    case 'wild_draw10':
      return 'Wild +10';
    case 'wild_color_roulette':
      return 'Color Roulette';
  }
}

export function formatCardName(card: Card): string {
  const label = getCardLabel(card);
  if (card.color === 'wild') return label;
  return `${card.color[0].toUpperCase()}${card.color.slice(1)} ${label}`;
}
