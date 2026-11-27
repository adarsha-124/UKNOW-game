import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Repeat, Shield, ShieldAlert, Trophy, X } from 'lucide-react';
import type { Card, GameMode } from '../engine/types';
import { CardView } from './CardView';

interface RulesModalProps {
  gameMode: GameMode;
  onClose: () => void;
}

interface CardGuideEntry {
  title: string;
  badge?: string;
  description: string;
  card: Card;
  side?: 'light' | 'dark';
}

const ZERO_MERCY_CARD_GUIDE: CardGuideEntry[] = [
  {
    title: '0 — Pass Hands',
    badge: 'Table Swap',
    description:
      'Every active player immediately passes their entire hand to the next active player in the current direction of play.',
    card: { id: 'guide-0', color: 'blue', kind: 'number', number: 0 },
  },
  {
    title: '7 — Swap Hands',
    badge: 'Targeted',
    description:
      'Choose any active opponent and swap your entire hand with theirs. Playing 7 as your very last card wins immediately without swapping.',
    card: { id: 'guide-7', color: 'yellow', kind: 'number', number: 7 },
  },
  {
    title: 'Skip',
    description: 'The next player in turn order loses their turn.',
    card: { id: 'guide-skip', color: 'red', kind: 'skip' },
  },
  {
    title: 'Reverse',
    description:
      'Flips the direction of play around the table. In 2-player games, Reverse acts like a Skip so you go again.',
    card: { id: 'guide-rev', color: 'green', kind: 'reverse' },
  },
  {
    title: 'Skip Everyone',
    badge: 'Extra Turn',
    description: 'Skips every other player at the table so you immediately take another turn.',
    card: { id: 'guide-skip-all', color: 'blue', kind: 'skip_everyone' },
  },
  {
    title: 'Discard All',
    badge: 'Combo Dump',
    description:
      'Automatically discards every other card in your hand sharing the same color, leaving Discard All on top.',
    card: { id: 'guide-drop-all', color: 'red', kind: 'discard_all' },
  },
  {
    title: 'Draw 2 (Colored +2)',
    badge: 'Stackable',
    description:
      'Next player draws 2 cards and loses their turn, unless they stack any +2 or higher draw card.',
    card: { id: 'guide-d2', color: 'green', kind: 'draw2' },
  },
  {
    title: 'Draw 4 (Colored +4)',
    badge: 'Stackable',
    description:
      'Next player draws 4 cards and loses their turn. Unlike a Wild, it does NOT change the active color freely—on normal turns it matches color or any +4, and when stacked on +2/+4 it sets the active color to its own.',
    card: { id: 'guide-d4', color: 'yellow', kind: 'draw4' },
  },
  {
    title: 'Wild Reverse Draw 4',
    badge: '2P Bounce!',
    description:
      'Pick a color, reverse direction first, and apply +4 to the new next player. In 2-player games, reversing acts like a Skip and bounces the +4 right back onto you unless you stack!',
    card: { id: 'guide-wrev4', color: 'wild', kind: 'wild_reverse_draw4' },
  },
  {
    title: 'Wild Draw 6',
    badge: 'Stackable',
    description:
      'Choose any active color; the next player draws 6 cards and forfeits their turn unless they stack +6 or +10.',
    card: { id: 'guide-w6', color: 'wild', kind: 'wild_draw6' },
  },
  {
    title: 'Wild Draw 10',
    badge: 'Max Penalty',
    description:
      'Choose any active color; the next player faces a massive +10 penalty unless they stack another Wild Draw 10!',
    card: { id: 'guide-w10', color: 'wild', kind: 'wild_draw10' },
  },
  {
    title: 'Wild Color Roulette',
    badge: 'Non-Stackable',
    description:
      'Play passes to the next player, who chooses Red, Blue, Green, or Yellow and draws cards one by one (visible only to them) until revealing an exact match for that color. Wild cards do NOT count! Cannot be stacked.',
    card: { id: 'guide-roulette', color: 'wild', kind: 'wild_color_roulette' },
  },
];

const TWO_SIDE_CARD_GUIDE: CardGuideEntry[] = [
  {
    title: 'Flip Card (Light & Dark)',
    badge: 'Flip the Table',
    description:
      'Toggles the active side between Light Side and Dark Side, flipping every hand, the draw pile, and the discard pile to the opposite face!',
    card: { id: 'ts-flip-l', color: 'blue', kind: 'flip' },
    side: 'light',
  },
  {
    title: 'Draw One (+1) — Light Side',
    badge: 'Light Action',
    description: 'Next player immediately draws 1 card and loses their turn.',
    card: { id: 'ts-d1', color: 'green', kind: 'draw1' },
    side: 'light',
  },
  {
    title: 'Wild Draw Two (+2) — Light Side',
    badge: 'Light Wild',
    description: 'Choose Red, Blue, Green, or Yellow; the next player draws 2 cards and loses their turn.',
    card: { id: 'ts-wd2', color: 'wild', kind: 'wild_draw2' },
    side: 'light',
  },
  {
    title: 'Draw Five (+5) — Dark Side',
    badge: 'Dark Action',
    description: 'Next player immediately draws 5 cards and loses their turn!',
    card: { id: 'ts-d5', color: 'pink', kind: 'draw5' },
    side: 'dark',
  },
  {
    title: 'Skip Everyone — Dark Side',
    badge: 'Extra Turn',
    description: 'Skips every other player at the table so you immediately take another turn.',
    card: { id: 'ts-se', color: 'teal', kind: 'skip_everyone' },
    side: 'dark',
  },
  {
    title: 'Wild Draw Color — Dark Side',
    badge: 'Dark Wild',
    description:
      'Choose Pink, Teal, Orange, or Purple; the next player draws cards one by one until revealing your chosen color, then loses their turn!',
    card: { id: 'ts-wdc', color: 'wild', kind: 'wild_draw_color' },
    side: 'dark',
  },
];

const EXPANSION_CARD_GUIDE: CardGuideEntry[] = [
  {
    title: 'Wild Shield / Deflect',
    badge: 'Reactive Block!',
    description:
      'Play on any incoming Draw stack (+2/+4/+6/+8/+10) to block it completely, choose the new active color, and bounce the full stack forward! Also activates reactively if targeted by 7 Swap, Swap +4, 0 Pass, or Skip Everyone.',
    card: { id: 'exp-shield', color: 'wild', kind: 'wild_shield' },
  },
  {
    title: 'Wild Swap & Draw 4',
    badge: 'Swap + 4',
    description:
      'Choose the active color, pick any opponent, swap entire hands with them, and force them to draw 4 cards!',
    card: { id: 'exp-swap4', color: 'wild', kind: 'wild_swap_draw4' },
  },
  {
    title: 'Wild Draw 8 (+8)',
    badge: 'Stackable',
    description:
      'Pick the active color; the next player draws 8 cards unless they stack +8, +10, or block with Wild Shield!',
    card: { id: 'exp-w8', color: 'wild', kind: 'wild_draw8' },
  },
  {
    title: 'Wild Draw 10 (+10 x8 in Deck)',
    badge: '8 Copies!',
    description:
      'Expansion doubles Wild Draw 10 to 8 total cards in the deck! Next player draws 10 unless they stack another +10 or play Wild Shield.',
    card: { id: 'exp-w10', color: 'wild', kind: 'wild_draw10' },
  },
  {
    title: 'Colored Draw 6 (+6)',
    badge: 'Stackable',
    description:
      'Matches active color, Colored +6, or Wild +6 on normal turns; stacks on any +2/+4/+6 and adds +6 to the penalty!',
    card: { id: 'exp-d6', color: 'blue', kind: 'draw6' },
  },
  {
    title: 'Double Skip (SKIP x2)',
    badge: 'Skip 2',
    description: 'Skips the next TWO players in turn order instead of one!',
    card: { id: 'exp-sk2', color: 'green', kind: 'skip_two' },
  },
  ...ZERO_MERCY_CARD_GUIDE.filter((entry) => entry.card.kind !== 'wild_draw10'),
];

export const RulesModal: React.FC<RulesModalProps> = ({ gameMode, onClose }) => {
  const isTwoSide = gameMode === 'two-side';
  const isExpansion = gameMode === 'zero-mercy-expansion';
  const guide = isTwoSide
    ? TWO_SIDE_CARD_GUIDE
    : isExpansion
      ? EXPANSION_CARD_GUIDE
      : ZERO_MERCY_CARD_GUIDE;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5">
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className={`glass-panel w-full max-w-3xl max-h-[88dvh] flex flex-col rounded-3xl overflow-hidden border ${
          isExpansion ? 'border-[#E6B87D]/35' : 'border-white/15'
        }`}
      >
        {/* Sticky Header */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-4 border-b border-white/10 bg-[#0D0F14]/90 backdrop-blur-md">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-black text-white tracking-tight">
              {isTwoSide
                ? 'UKNOW: Two Side — Rulebook'
                : isExpansion
                  ? 'UKNOW: Zero Mercy Expansion — Rulebook'
                  : 'UKNOW: Zero Mercy — Rulebook'}
            </h2>
            <p className="text-xs text-slate-400">
              {isTwoSide
                ? '112 Double-Sided Cards • Light & Dark Sides • 2–5 Players • 90s Turn Timer'
                : isExpansion
                  ? '196-Card Expansion Deck • 2–10 Players • 90s Turn Timer • 25-Card Mercy Limit'
                  : '168-Card Deck • 2–10 Players • 90s Turn Timer • 25-Card Mercy Limit'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/15 text-slate-300 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-5 sm:p-7 space-y-6 text-sm text-slate-300">
          {/* Core Gameplay Rules */}
          <section className="space-y-3">
            <h3
              className={`font-display text-sm font-extrabold uppercase tracking-widest flex items-center gap-2 ${
                isTwoSide
                  ? 'text-violet-300'
                  : isExpansion
                    ? 'text-[#FCD38D]'
                    : 'text-amber-300'
              }`}
            >
              {isTwoSide ? (
                <Repeat className="w-4 h-4" />
              ) : isExpansion ? (
                <Shield className="w-4 h-4" />
              ) : (
                <Flame className="w-4 h-4" />
              )}{' '}
              Core Gameplay Rules
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4">
                <h4 className="font-display font-bold text-white">Starting Hand &amp; Play</h4>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                  Every player starts with <strong>7 cards</strong>
                  {isTwoSide ? ' on the Light Side' : ''}. Match the discard pile&apos;s{' '}
                  <strong>active color</strong>, <strong>number</strong>, or <strong>symbol</strong>
                  —or drop any Wild card. Each turn has a <strong>90-second timer</strong>.
                </p>
              </div>

              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4">
                <h4 className="font-display font-bold text-white">Single-Card Draw</h4>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                  On a normal turn, drawing pulls <strong>1 card</strong>. If it isn&apos;t
                  playable, your turn ends immediately. If it <strong>is</strong> playable, you can
                  either <strong>Play Drawn Card</strong> right away or <strong>Keep &amp; Pass</strong>.
                </p>
              </div>

              {isTwoSide ? (
                <>
                  <div className="rounded-2xl bg-violet-500/12 border border-violet-400/30 p-4">
                    <h4 className="font-display font-bold text-violet-200">
                      Light Side vs Dark Side (2–5 Players)
                    </h4>
                    <p className="mt-1 text-xs text-violet-100/90 leading-relaxed">
                      Every card is physically double-sided! Opponents&apos; hands and the top of the{' '}
                      <strong>Draw Deck</strong> display their outward-facing opposite side at all
                      times. Playing a <strong>Flip</strong> card flips the entire table between
                      Light Side (Red/Blue/Green/Yellow) and Dark Side (Pink/Teal/Orange/Purple).
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4">
                    <h4 className="font-display font-bold text-white">
                      Hold to Peek &amp; UKNOW!
                    </h4>
                    <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                      Hold <strong>Shift</strong> or <strong>Space</strong> (or press-and-hold{' '}
                      <strong>Hold to Peek Other Side</strong> on mobile/mouse) anytime to flip your
                      hand privately and inspect the opposite faces. No 25-card elimination or 0/7
                      swaps—call <strong>UKNOW!</strong> at 1–2 cards or opponents can{' '}
                      <strong>Catch!</strong> (+2).
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4">
                    <h4 className="font-display font-bold text-white">
                      {isExpansion ? 'Draw Stacking & Wild Shield' : 'Draw Stacking'}
                    </h4>
                    <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                      Stack any Draw card (<code className="text-amber-300">+2</code>,{' '}
                      <code className="text-amber-300">+4</code>,{' '}
                      <code className="text-amber-300">{isExpansion ? '+6' : 'Wild +6'}</code>,{' '}
                      {isExpansion && <><code className="text-amber-300">Wild +8</code>, </>}
                      <code className="text-amber-300">Wild +10</code>) whose draw value is{' '}
                      <strong>equal to or greater than</strong> the previous draw card played,
                      ignoring color.{' '}
                      {isExpansion ? (
                        <>
                          Or play <strong>Wild Shield</strong> to block and bounce any stack
                          forward! <strong>Wild Color Roulette</strong> uses the custom UKNOW rule
                          and cannot be stacked.
                        </>
                      ) : (
                        <>
                          <strong>Wild Color Roulette</strong> cannot be stacked.
                        </>
                      )}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4">
                    <h4 className="font-display font-bold text-rose-300 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" /> 25-Card Mercy Rule &amp; UKNOW!
                    </h4>
                    <p className="mt-1 text-xs text-rose-100/90 leading-relaxed">
                      Hold <strong>25 or more cards</strong> at any moment and you are{' '}
                      <strong>immediately eliminated</strong>! Pre-arm <strong>UKNOW!</strong> at
                      2 cards or press it at 1 card—if you forget, you stay vulnerable until you
                      press it or an opponent hits <strong>Catch!</strong> (+2 penalty cards).
                    </p>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Visual Card Guide */}
          <section className="space-y-3">
            <h3 className="font-display text-sm font-extrabold uppercase tracking-widest text-sky-300">
              {isTwoSide
                ? 'Visual Two Side Card Guide (112 Double-Sided Cards)'
                : isExpansion
                  ? 'Visual Expansion Card Guide (196-Card Deck)'
                  : 'Visual Special Card Guide (168-Card Deck)'}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {guide.map((entry) => (
                <div
                  key={entry.title}
                  className="flex items-center gap-3.5 rounded-2xl bg-white/[0.035] border border-white/10 p-3.5"
                >
                  <div className="shrink-0 pointer-events-none">
                    <CardView
                      card={entry.card}
                      size="sm"
                      gameMode={gameMode}
                      cardSide={entry.side ?? 'light'}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="font-display font-bold text-sm text-white">{entry.title}</h4>
                      {entry.badge && (
                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          {entry.badge}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                      {entry.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Scoring Breakdown */}
          <section className="rounded-2xl bg-emerald-500/10 border border-emerald-400/25 p-4">
            <h3 className="font-display text-sm font-extrabold uppercase tracking-widest text-emerald-300 flex items-center gap-2">
              <Trophy className="w-4 h-4" /> Round Scoring Breakdown
            </h3>
            <p className="mt-1.5 text-xs text-slate-200 leading-relaxed">
              {isTwoSide
                ? 'The first player to empty their hand wins the round and scores all cards remaining in opponents’ hands:'
                : 'The first player to empty their hand—or the last survivor standing—wins the round and scores all cards left in active opponents’ hands plus Mercy knockout bonuses:'}
            </p>
            <div
              className={`mt-3 grid gap-2 text-center ${
                isTwoSide ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              <div className="rounded-xl bg-black/35 border border-white/10 p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Numbers</p>
                <p className="font-mono font-bold text-sm text-white">Face Value</p>
              </div>
              <div className="rounded-xl bg-black/35 border border-white/10 p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Colored Action</p>
                <p className="font-mono font-bold text-sm text-sky-300">
                  {isTwoSide || isExpansion ? '20–30 pts' : '20 pts'}
                </p>
              </div>
              <div className="rounded-xl bg-black/35 border border-white/10 p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Wild Cards</p>
                <p className="font-mono font-bold text-sm text-amber-300">50 pts</p>
              </div>
              {!isTwoSide && (
                <div className="rounded-xl bg-black/35 border border-rose-500/30 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-rose-300">Per Mercy KO</p>
                  <p className="font-mono font-bold text-sm text-rose-300">+250 pts</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </motion.div>
    </div>
  );
};
