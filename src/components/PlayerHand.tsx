import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Card, DeckSide, GameMode } from '../engine/types';
import { CardView } from './CardView';

interface PlayerHandProps {
  cards: Card[];
  isMyTurn: boolean;
  lastDrawnCardId: string | null;
  canPlayCard: (card: Card) => boolean;
  onPlayCard: (card: Card) => void;
  compact?: boolean;
  gameMode?: GameMode;
  cardSide?: DeckSide;
  flipKey?: number;
  isPeeking?: boolean;
}

export const PlayerHand: React.FC<PlayerHandProps> = ({
  cards,
  isMyTurn,
  lastDrawnCardId,
  canPlayCard,
  onPlayCard,
  compact = false,
  gameMode = 'zero-mercy',
  cardSide = 'light',
  flipKey = 0,
  isPeeking = false,
}) => {
  const overlapClass = compact
    ? cards.length > 16
      ? '-ml-7'
      : cards.length > 10
        ? '-ml-5'
        : '-ml-2.5'
    : cards.length > 16
      ? '-ml-9 sm:-ml-10'
      : cards.length > 11
        ? '-ml-6 sm:-ml-7'
        : '-ml-3 sm:-ml-4';

  return (
    <div className="w-full max-w-5xl mx-auto px-2 sm:px-4" style={{ perspective: '1000px' }}>
      <motion.div
        key={flipKey}
        initial={flipKey > 0 ? { rotateY: 90, scale: 0.96 } : false}
        animate={{ rotateY: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className={`hand-scroll flex items-end justify-start sm:justify-center overflow-x-auto overflow-y-hidden touch-pan-x px-4 ${
          compact ? 'h-[106px] pt-2.5 pb-1.5' : 'pt-7 pb-3'
        }`}
      >
        <AnimatePresence initial={false}>
          {cards.map((card, index) => {
            const playable = !isPeeking && isMyTurn && canPlayCard(card);
            const dimmed = !isPeeking && isMyTurn && !playable;

            const mid = (cards.length - 1) / 2;
            const offset = index - mid;
            const rotate = cards.length <= 15 ? offset * (compact ? 1.15 : 1.55) : 0;
            const arcY = cards.length <= 15 ? Math.abs(offset) * (compact ? 0.85 : 1.9) : 0;

            return (
              <motion.div
                key={card.id}
                layout
                initial={{ opacity: 0, y: 28, scale: 0.84 }}
                animate={{ opacity: 1, y: arcY, rotate, scale: 1 }}
                exit={{ opacity: 0, y: -44, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 360, damping: 25 }}
                style={{ zIndex: index + 1 }}
                className={`shrink-0 ${index === 0 ? '' : overlapClass} hover:z-50`}
              >
                <CardView
                  card={card}
                  size={compact ? 'sm' : 'md'}
                  playable={playable}
                  dimmed={dimmed}
                  isNew={card.id === lastDrawnCardId}
                  gameMode={gameMode}
                  cardSide={cardSide}
                  onClick={playable ? () => onPlayCard(card) : undefined}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
