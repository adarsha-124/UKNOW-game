import type {
  Card,
  CardColor,
  CardFace,
  CardKind,
  DarkCardColor,
  DeckSide,
  GameMode,
  LightCardColor,
} from './types.ts';

export const LIGHT_COLORS: readonly LightCardColor[] = ['red', 'yellow', 'green', 'blue'] as const;
export const DARK_COLORS: readonly DarkCardColor[] = ['pink', 'teal', 'orange', 'purple'] as const;
export const CARD_COLORS = LIGHT_COLORS;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const TWO_SIDE_MAX_PLAYERS = 5;
export const MERCY_LIMIT = 25;
export const DANGER_THRESHOLD = 20;
export const TURN_DURATION_MS = 90_000;
export const MERCY_ELIMINATION_BONUS = 250;

export function getMaxPlayersForMode(gameMode: GameMode): number {
  return gameMode === 'two-side' ? TWO_SIDE_MAX_PLAYERS : MAX_PLAYERS;
}

export function getColorsForState(
  gameMode: GameMode,
  activeSide: DeckSide = 'light',
): readonly CardColor[] {
  if (gameMode === 'two-side' && activeSide === 'dark') {
    return DARK_COLORS;
  }
  return LIGHT_COLORS;
}

/**
 * Builds the exact 168-card UKNOW: Zero Mercy deck:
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

  for (const color of LIGHT_COLORS) {
    for (let num = 0; num <= 9; num++) {
      cards.push({ id: nextId(), color, kind: 'number', number: num });
      cards.push({ id: nextId(), color, kind: 'number', number: num });
    }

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

/**
 * Builds the 196-card UKNOW: Zero Mercy Expansion deck:
 * Base 168 Zero Mercy cards + 28 Expansion Pack cards:
 * - +4 extra Wild Draw 10 (total 8 in deck)
 * - +4 Wild Draw 8
 * - +4 Wild Shield / Deflect
 * - +4 Wild Swap & Draw 4
 * - +4 Colored Draw 6 (1 per color)
 * - +8 Double Skip / Skip Two (2 per color)
 */
export function createZeroMercyExpansionDeck(): Card[] {
  const cards = createFullDeck();
  let seq = cards.length + 1;
  const nextId = () => `cx-${String(seq++).padStart(3, '0')}`;

  for (const color of LIGHT_COLORS) {
    cards.push({ id: nextId(), color, kind: 'draw6' });
    cards.push({ id: nextId(), color, kind: 'skip_two' });
    cards.push({ id: nextId(), color, kind: 'skip_two' });
  }

  const expansionWilds: Array<[CardKind, number]> = [
    ['wild_draw10', 4],
    ['wild_draw8', 4],
    ['wild_shield', 4],
    ['wild_swap_draw4', 4],
  ];

  for (const [kind, count] of expansionWilds) {
    for (let i = 0; i < count; i++) {
      cards.push({ id: nextId(), color: 'wild', kind });
    }
  }

  return cards;
}

/**
 * Builds the 112-card double-sided UKNOW: Two Side deck:
 * - Light Side (112 faces):
 *   - 4 colors (red, blue, green, yellow) x (1-9 x2 [18] + draw1 x2 + reverse x2 + skip x2 + flip x2 [8]) = 104
 *   - Wild x4 + Wild Draw 2 x4 = 8
 * - Dark Side (112 faces):
 *   - 4 colors (pink, teal, orange, purple) x (1-9 x2 [18] + draw5 x2 + reverse x2 + skip_everyone x2 + flip x2 [8]) = 104
 *   - Wild x4 + Wild Draw Color x4 = 8
 */
export function createTwoSideDeck(rng: () => number = Math.random): Card[] {
  const lightFaces: CardFace[] = [];
  const darkFaces: CardFace[] = [];

  for (const color of LIGHT_COLORS) {
    for (let num = 1; num <= 9; num++) {
      lightFaces.push({ color, kind: 'number', number: num });
      lightFaces.push({ color, kind: 'number', number: num });
    }
    const actions: CardKind[] = ['draw1', 'reverse', 'skip', 'flip'];
    for (const kind of actions) {
      lightFaces.push({ color, kind });
      lightFaces.push({ color, kind });
    }
  }
  for (let i = 0; i < 4; i++) {
    lightFaces.push({ color: 'wild', kind: 'wild' });
    lightFaces.push({ color: 'wild', kind: 'wild_draw2' });
  }

  for (const color of DARK_COLORS) {
    for (let num = 1; num <= 9; num++) {
      darkFaces.push({ color, kind: 'number', number: num });
      darkFaces.push({ color, kind: 'number', number: num });
    }
    const actions: CardKind[] = ['draw5', 'reverse', 'skip_everyone', 'flip'];
    for (const kind of actions) {
      darkFaces.push({ color, kind });
      darkFaces.push({ color, kind });
    }
  }
  for (let i = 0; i < 4; i++) {
    darkFaces.push({ color: 'wild', kind: 'wild' });
    darkFaces.push({ color: 'wild', kind: 'wild_draw_color' });
  }

  const shuffledLight = shuffleCards(lightFaces, rng);
  const shuffledDark = shuffleCards(darkFaces, rng);

  return shuffledLight.map((lf, idx) => ({
    id: `ts-${String(idx + 1).padStart(3, '0')}`,
    color: lf.color,
    kind: lf.kind,
    number: lf.number,
    lightFace: lf,
    darkFace: shuffledDark[idx],
  }));
}

export function applySideToCard(card: Card, side: DeckSide): Card {
  const face = side === 'dark' ? card.darkFace : card.lightFace;
  if (!face) return card;
  return {
    ...card,
    color: face.color,
    kind: face.kind,
    number: face.number,
  };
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
 * Returns the draw penalty value if the card is a stackable Draw card in Zero Mercy,
 * or null if it cannot start/continue a draw stack.
 */
export function getDrawValue(card: Card): number | null {
  switch (card.kind) {
    case 'draw2':
      return 2;
    case 'draw4':
    case 'wild_reverse_draw4':
      return 4;
    case 'draw6':
    case 'wild_draw6':
      return 6;
    case 'wild_draw8':
      return 8;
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
  if (
    card.kind === 'draw5' ||
    card.kind === 'draw6' ||
    card.kind === 'skip_two' ||
    card.kind === 'skip_everyone'
  ) {
    return 30;
  }
  return 20;
}

export function getCardLabel(card: Card): string {
  switch (card.kind) {
    case 'number':
      return String(card.number ?? 0);
    case 'skip':
      return 'Skip';
    case 'skip_two':
      return 'Skip x2';
    case 'reverse':
      return 'Reverse';
    case 'draw1':
      return '+1';
    case 'draw2':
      return '+2';
    case 'draw4':
      return '+4';
    case 'draw5':
      return '+5';
    case 'draw6':
      return '+6';
    case 'flip':
      return 'Flip';
    case 'skip_everyone':
      return 'Skip Everyone';
    case 'discard_all':
      return 'Discard All';
    case 'wild':
      return 'Wild';
    case 'wild_draw2':
      return 'Wild +2';
    case 'wild_reverse_draw4':
      return 'Wild Reverse +4';
    case 'wild_swap_draw4':
      return 'Wild Swap +4';
    case 'wild_draw6':
      return 'Wild +6';
    case 'wild_draw8':
      return 'Wild +8';
    case 'wild_draw10':
      return 'Wild +10';
    case 'wild_shield':
      return 'Wild Shield';
    case 'wild_draw_color':
      return 'Wild Draw Color';
    case 'wild_color_roulette':
      return 'Color Roulette';
  }
}

export function formatCardName(card: Card): string {
  const label = getCardLabel(card);
  if (card.color === 'wild') return label;
  return `${card.color[0].toUpperCase()}${card.color.slice(1)} ${label}`;
}
