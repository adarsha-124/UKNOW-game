import React from 'react';
import { motion } from 'framer-motion';
import { Ban, Layers, RefreshCw, Repeat, Shield, ShieldAlert, Shuffle } from 'lucide-react';
import type { AnyCardColor, Card, DeckSide, GameMode } from '../engine/types';

interface CardViewProps {
  card?: Card;
  faceDown?: boolean;
  size?: 'mini' | 'xs' | 'sm' | 'md' | 'lg' | 'pile';
  playable?: boolean;
  hoverAction?: boolean;
  dimmed?: boolean;
  isNew?: boolean;
  gameMode?: GameMode;
  cardSide?: DeckSide;
  onClick?: () => void;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CardViewProps['size']>, string> = {
  mini: 'w-6 h-9 sm:w-7 sm:h-10 rounded-md text-[10px]',
  xs: 'w-11 h-16 rounded-lg text-xs',
  sm: 'w-16 h-24 rounded-xl text-sm',
  md: 'w-20 h-28 sm:w-24 sm:h-36 rounded-2xl text-base',
  lg: 'w-24 h-36 sm:w-28 sm:h-40 rounded-2xl text-lg',
  pile: 'w-[clamp(54px,7.5vw,84px)] h-[clamp(78px,11vw,124px)] rounded-xl sm:rounded-2xl text-sm',
};

const FULL_BLEED_BG: Record<AnyCardColor, string> = {
  red: '#C81D11',
  blue: '#16498C',
  green: '#1E6B2B',
  yellow: '#E5A913',
  pink: '#C2185B',
  teal: '#0F766E',
  orange: '#D95B0B',
  purple: '#6D28D9',
  wild: '#0B0B0D',
};

const OVAL_FILL: Record<AnyCardColor, string> = {
  red: '#C81D11',
  blue: '#16498C',
  green: '#1E6B2B',
  yellow: '#E5A913',
  pink: '#C2185B',
  teal: '#0F766E',
  orange: '#D95B0B',
  purple: '#6D28D9',
  wild: '#F5F5F5',
};

const DistressedOverlay: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 120 180"
    preserveAspectRatio="none"
    className="pointer-events-none absolute inset-0 w-full h-full opacity-30 mix-blend-overlay"
  >
    <path
      d="M8 14 L26 6 M92 18 L114 34 M14 148 L42 172 M84 164 L112 142 M18 68 L34 62 M94 96 L112 88"
      stroke="#FFFFFF"
      strokeWidth="1.2"
      strokeLinecap="round"
      opacity="0.55"
    />
    <path
      d="M4 42 L22 50 M78 8 L96 24 M12 108 L28 118 M70 144 L98 166 M44 12 L52 20 M62 162 L74 174"
      stroke="#000000"
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.7"
    />
    <circle cx="20" cy="28" r="1.2" fill="#FFF" opacity="0.6" />
    <circle cx="98" cy="48" r="1.4" fill="#000" opacity="0.6" />
    <circle cx="28" cy="142" r="1.5" fill="#000" opacity="0.55" />
    <circle cx="92" cy="128" r="1.1" fill="#FFF" opacity="0.65" />
  </svg>
);

const MiniFourCardStack: React.FC<{ small?: boolean; darkPalette?: boolean }> = ({
  small = false,
  darkPalette = false,
}) => {
  const tileCls = small ? 'w-1.5 h-2 rounded-[2px]' : 'w-2 h-3 rounded-[2px]';
  const colors = darkPalette
    ? ['#C2185B', '#0F766E', '#D95B0B', '#6D28D9']
    : ['#C81D11', '#16498C', '#1E6B2B', '#E5A913'];
  return (
    <div className="relative flex items-center justify-center w-5 h-5">
      <span
        className={`absolute border border-black ${tileCls} -rotate-12 -translate-x-1 translate-y-0.5`}
        style={{ backgroundColor: colors[0] }}
      />
      <span
        className={`absolute border border-black ${tileCls} -rotate-3 -translate-x-0.5 -translate-y-0.5`}
        style={{ backgroundColor: colors[1] }}
      />
      <span
        className={`absolute border border-black ${tileCls} rotate-6 translate-x-0.5 translate-y-0.5`}
        style={{ backgroundColor: colors[2] }}
      />
      <span
        className={`absolute border border-black ${tileCls} rotate-12 translate-x-1 -translate-y-0.5`}
        style={{ backgroundColor: colors[3] }}
      />
    </div>
  );
};

function CornerBadge({
  card,
  size,
  cardSide,
}: {
  card: Card;
  size: NonNullable<CardViewProps['size']>;
  cardSide?: DeckSide;
}) {
  if (card.kind === 'wild_color_roulette' || card.kind === 'wild_draw_color') {
    return (
      <MiniFourCardStack
        small={size === 'mini' || size === 'xs' || size === 'sm' || size === 'pile'}
        darkPalette={card.kind === 'wild_draw_color' || cardSide === 'dark'}
      />
    );
  }

  let label = '';
  switch (card.kind) {
    case 'number':
      label = String(card.number ?? 0);
      break;
    case 'skip':
      label = 'Ø';
      break;
    case 'skip_two':
      label = 'Øx2';
      break;
    case 'reverse':
      label = '⇄';
      break;
    case 'draw1':
      label = '+1';
      break;
    case 'draw2':
      label = '+2';
      break;
    case 'draw4':
      label = '+4';
      break;
    case 'draw5':
      label = '+5';
      break;
    case 'draw6':
      label = '+6';
      break;
    case 'flip':
      label = 'FLIP';
      break;
    case 'skip_everyone':
      label = 'ØØ';
      break;
    case 'discard_all':
      label = 'ALL';
      break;
    case 'wild':
      label = 'W';
      break;
    case 'wild_draw2':
      label = '+2';
      break;
    case 'wild_reverse_draw4':
      label = '⇄4';
      break;
    case 'wild_swap_draw4':
      label = '⇄+4';
      break;
    case 'wild_draw6':
      label = '+6';
      break;
    case 'wild_draw8':
      label = '+8';
      break;
    case 'wild_draw10':
      label = '+10';
      break;
    case 'wild_shield':
      label = 'SHD';
      break;
  }

  const textCls =
    size === 'mini'
      ? 'text-[7px]'
      : size === 'xs'
        ? 'text-[9px]'
        : size === 'sm' || size === 'pile'
          ? 'text-[10px] sm:text-xs'
          : 'text-sm sm:text-base';

  return (
    <span
      className={`font-display font-black leading-none text-white card-corner-shadow tracking-tight ${textCls}`}
    >
      {label}
    </span>
  );
}

function MiniCardCascade({ count, compact }: { count: 6 | 8 | 10; compact: boolean }) {
  const palette = ['#C81D11', '#16498C', '#1E6B2B', '#E5A913', '#F5F5F5'];
  const items = Array.from({ length: count }, (_, i) => i);
  const w = compact ? 9 : 12;
  const h = compact ? 13 : 17;
  const perRow = count >= 8 ? (count === 8 ? 4 : 5) : 3;
  const centerIdx = (perRow - 1) / 2;

  return (
    <div className="relative flex items-center justify-center w-full h-full">
      {items.map((idx) => {
        const col = Math.floor(idx / perRow);
        const rowPos = idx % perRow;
        const xOffset =
          (rowPos - centerIdx) * (compact ? 6.5 : 8.5) + (col === 1 ? 3 : -3);
        const yOffset = (col === 0 ? -1 : 1) * (compact ? 5 : 7) + (rowPos - 1) * 1.2;
        const rot = (rowPos - centerIdx) * 9;
        return (
          <div
            key={idx}
            style={{
              width: `${w}px`,
              height: `${h}px`,
              backgroundColor: palette[idx % palette.length],
              transform: `translate(${xOffset}px, ${yOffset}px) rotate(${rot}deg)`,
            }}
            className="absolute rounded-[2.5px] border-[1.5px] border-black shadow-[1.5px_1.5px_0px_#000]"
          />
        );
      })}
    </div>
  );
}

function FourTileStack({
  compact,
  darkPalette = false,
}: {
  compact: boolean;
  darkPalette?: boolean;
}) {
  const colors = darkPalette
    ? ['#C2185B', '#0F766E', '#D95B0B', '#6D28D9']
    : ['#C81D11', '#16498C', '#1E6B2B', '#E5A913'];
  const tiles = [
    { color: colors[0], tx: compact ? -9 : -12, ty: compact ? -5 : -7, rot: -16 },
    { color: colors[1], tx: compact ? -3 : -4, ty: compact ? 3 : 4, rot: -6 },
    { color: colors[2], tx: compact ? 4 : 5, ty: compact ? -4 : -5, rot: 7 },
    { color: colors[3], tx: compact ? 10 : 13, ty: compact ? 4 : 5, rot: 16 },
  ];
  const w = compact ? 13 : 18;
  const h = compact ? 19 : 26;

  return (
    <div className="relative flex items-center justify-center w-full h-full">
      {tiles.map((t, idx) => (
        <div
          key={idx}
          style={{
            width: `${w}px`,
            height: `${h}px`,
            backgroundColor: t.color,
            transform: `translate(${t.tx}px, ${t.ty}px) rotate(${t.rot}deg)`,
          }}
          className="absolute rounded-[4px] border-[2px] border-black shadow-[2px_2px_0px_#000]"
        />
      ))}
    </div>
  );
}

function CenterArtwork({
  card,
  size,
  cardSide,
}: {
  card: Card;
  size: NonNullable<CardViewProps['size']>;
  cardSide?: DeckSide;
}) {
  const compact = size === 'mini' || size === 'xs' || size === 'sm' || size === 'pile';
  const isMini = size === 'mini';
  const numCls =
    isMini
      ? 'text-xs sm:text-sm'
      : size === 'xs'
        ? 'text-xl'
        : size === 'sm' || size === 'pile'
          ? 'text-2xl sm:text-3xl'
          : size === 'md'
            ? 'text-4xl sm:text-5xl'
            : 'text-5xl sm:text-6xl';
  const iconCls =
    isMini
      ? 'w-3 h-3 sm:w-3.5 sm:h-3.5'
      : size === 'xs'
        ? 'w-5 h-5'
        : size === 'sm' || size === 'pile'
          ? 'w-6 h-6 sm:w-7 sm:h-7'
          : 'w-9 h-9 sm:w-11 sm:h-11';

  switch (card.kind) {
    case 'number': {
      const n = card.number ?? 0;
      const hasUnderline = n === 6 || n === 9;
      return (
        <div className="flex flex-col items-center justify-center leading-none">
          <span
            className={`font-display font-black text-white card-text-shadow ${numCls} ${
              hasUnderline ? 'underline decoration-[3px] underline-offset-4' : ''
            }`}
          >
            {n}
          </span>
          {n === 0 && !compact && (
            <span className="mt-0.5 flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black text-white text-[8px] font-black uppercase tracking-wider">
              <Repeat className="w-2.5 h-2.5" /> Pass
            </span>
          )}
          {n === 7 && !compact && (
            <span className="mt-0.5 flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black text-white text-[8px] font-black uppercase tracking-wider">
              <Shuffle className="w-2.5 h-2.5" /> Swap
            </span>
          )}
        </div>
      );
    }

    case 'skip':
      return <Ban className={`${iconCls} text-white stroke-[3] drop-shadow-[3px_3px_0px_#000]`} />;

    case 'skip_two':
      return (
        <div className="flex flex-col items-center">
          <div className="flex items-center -space-x-2">
            <Ban className={`${compact ? 'w-4 h-4' : 'w-6 h-6'} text-white stroke-[3] drop-shadow-[2px_2px_0px_#000]`} />
            <Ban className={`${compact ? 'w-4 h-4' : 'w-6 h-6'} text-white stroke-[3] drop-shadow-[2px_2px_0px_#000]`} />
          </div>
          {!compact && (
            <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black text-amber-300 text-[8px] font-black uppercase tracking-wider">
              Skip x2
            </span>
          )}
        </div>
      );

    case 'reverse':
      return (
        <RefreshCw className={`${iconCls} text-white stroke-[3] drop-shadow-[3px_3px_0px_#000]`} />
      );

    case 'draw1':
      return (
        <span className={`font-display font-black text-white card-text-shadow ${numCls}`}>+1</span>
      );

    case 'draw2':
      return (
        <span className={`font-display font-black text-white card-text-shadow ${numCls}`}>+2</span>
      );

    case 'draw4':
      return (
        <span className={`font-display font-black text-white card-text-shadow ${numCls}`}>+4</span>
      );

    case 'draw5':
      return (
        <span className={`font-display font-black text-white card-text-shadow ${numCls}`}>+5</span>
      );

    case 'draw6':
      return (
        <span className={`font-display font-black text-white card-text-shadow ${numCls}`}>+6</span>
      );

    case 'flip':
      return (
        <div className="flex flex-col items-center">
          <Repeat
            className={`${iconCls} text-white stroke-[3] drop-shadow-[3px_3px_0px_#000]`}
          />
          {!compact && (
            <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black text-[#FFE629] text-[8px] font-black uppercase tracking-wider">
              Flip Side
            </span>
          )}
        </div>
      );

    case 'skip_everyone':
      return (
        <div className="flex flex-col items-center">
          <ShieldAlert
            className={`${iconCls} text-white stroke-[2.8] drop-shadow-[3px_3px_0px_#000]`}
          />
          {!compact && (
            <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black text-white text-[8px] font-black uppercase tracking-wider">
              Skip All
            </span>
          )}
        </div>
      );

    case 'discard_all':
      return (
        <div className="flex flex-col items-center">
          <Layers
            className={`${iconCls} text-white stroke-[2.8] drop-shadow-[3px_3px_0px_#000]`}
          />
          {!compact && (
            <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black text-white text-[8px] font-black uppercase tracking-wider">
              Drop All
            </span>
          )}
        </div>
      );

    case 'wild': {
      const quadColors =
        cardSide === 'dark'
          ? ['#C2185B', '#0F766E', '#D95B0B', '#6D28D9']
          : ['#C81D11', '#16498C', '#1E6B2B', '#E5A913'];
      return (
        <div
          className={`${
            size === 'mini' ? 'w-3.5 h-3.5 border-[1.5px]' : compact ? 'w-7 h-7 border-[2.5px]' : 'w-10 h-10 border-[2.5px]'
          } rounded-full border-black shadow-[2px_2px_0px_#000] overflow-hidden grid grid-cols-2 grid-rows-2`}
        >
          {quadColors.map((col, idx) => (
            <span key={idx} style={{ backgroundColor: col }} />
          ))}
        </div>
      );
    }

    case 'wild_draw2':
      return (
        <div className="flex flex-col items-center justify-center">
          <span
            className={`font-display font-black text-[#16498C] [text-shadow:2px_2px_0px_#000] ${
              size === 'mini' ? 'text-[11px]' : compact ? 'text-lg' : 'text-2xl sm:text-3xl'
            }`}
          >
            +2
          </span>
          {!compact && (
            <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black text-white text-[8px] font-black uppercase tracking-wider">
              Wild +2
            </span>
          )}
        </div>
      );

    case 'wild_reverse_draw4':
      return (
        <div className="flex flex-col items-center justify-center">
          <div className="flex items-center gap-0.5">
            <RefreshCw className={`${compact ? 'w-4 h-4' : 'w-6 h-6'} text-black stroke-[3]`} />
            <span
              className={`font-display font-black text-[#C81D11] [text-shadow:2px_2px_0px_#000] ${
                compact ? 'text-lg' : 'text-2xl sm:text-3xl'
              }`}
            >
              +4
            </span>
          </div>
          {!compact && (
            <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black text-[#E5A913] text-[8px] font-black uppercase tracking-wider">
              Rev +4
            </span>
          )}
        </div>
      );

    case 'wild_swap_draw4':
      return (
        <div className="flex flex-col items-center justify-center">
          <div className="flex items-center gap-0.5">
            <Shuffle className={`${compact ? 'w-4 h-4' : 'w-5 h-5'} text-black stroke-[3]`} />
            <span
              className={`font-display font-black text-[#B45309] [text-shadow:2px_2px_0px_#000] ${
                compact ? 'text-base' : 'text-xl sm:text-2xl'
              }`}
            >
              +4
            </span>
          </div>
          {!compact && (
            <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black text-[#FCD38D] text-[8px] font-black uppercase tracking-wider">
              Swap +4
            </span>
          )}
        </div>
      );

    case 'wild_draw6':
      return <MiniCardCascade count={6} compact={compact} />;

    case 'wild_draw8':
      return <MiniCardCascade count={8} compact={compact} />;

    case 'wild_draw10':
      return <MiniCardCascade count={10} compact={compact} />;

    case 'wild_shield':
      return (
        <div className="flex flex-col items-center justify-center">
          <Shield
            className={`${compact ? 'w-6 h-6' : 'w-9 h-9'} text-[#D97706] fill-[#FDE68A] stroke-[2.5] drop-shadow-[2px_2px_0px_#000]`}
          />
          {!compact && (
            <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black text-[#FCD38D] text-[8px] font-black uppercase tracking-wider">
              Shield
            </span>
          )}
        </div>
      );

    case 'wild_draw_color':
      if (size === 'mini') {
        return <MiniFourCardStack small darkPalette />;
      }
      return (
        <div className="relative flex flex-col items-center justify-center w-full h-full">
          <FourTileStack compact={compact} darkPalette />
          <span
            className={`relative z-10 px-1.5 py-0.5 rounded bg-black text-[#C084FC] font-display font-black ${
              compact ? 'text-[8px]' : 'text-[10px]'
            }`}
          >
            +CLR
          </span>
        </div>
      );

    case 'wild_color_roulette':
      return <FourTileStack compact={compact} />;
  }
}

export const CardView: React.FC<CardViewProps> = ({
  card,
  faceDown = false,
  size = 'md',
  playable = false,
  hoverAction = false,
  dimmed = false,
  isNew = false,
  gameMode = 'zero-mercy',
  cardSide = 'light',
  onClick,
  className = '',
}) => {
  const sizeCls = SIZE_CLASSES[size];
  const isMini = size === 'mini';
  const isTwoSideDark = gameMode === 'two-side' && cardSide === 'dark';

  if (faceDown || !card) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        whileHover={onClick ? { y: -4, scale: 1.03 } : undefined}
        whileTap={onClick ? { scale: 0.96 } : undefined}
        style={{ backgroundColor: isTwoSideDark ? '#150B26' : '#0B0B0D' }}
        className={`relative select-none overflow-hidden border-[2.5px] border-black shadow-[4px_4px_0px_rgba(0,0,0,0.85)] flex items-center justify-center ${sizeCls} ${
          onClick ? 'cursor-pointer' : 'cursor-default'
        } ${className}`}
      >
        <DistressedOverlay />
        <div
          className="relative z-10 w-[84%] h-[58%] -rotate-[18deg] rounded-[50%] border-[3px] border-black shadow-[3px_3px_0px_#000] flex items-center justify-center"
          style={{
            background:
              gameMode === 'two-side'
                ? 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 62%, #FFD400 100%)'
                : gameMode === 'zero-mercy-expansion'
                  ? 'linear-gradient(135deg, #8C4A19 0%, #C28840 62%, #FFE45E 100%)'
                  : 'linear-gradient(135deg, #C81D11 0%, #C81D11 62%, #E5A913 100%)',
          }}
        >
          <span
            className={`font-display font-black tracking-tight text-[#FFE45E] card-corner-shadow rotate-[4deg] ${
              size === 'xs'
                ? 'text-[9px]'
                : size === 'sm' || size === 'pile'
                  ? 'text-[10px]'
                  : 'text-sm sm:text-base'
            }`}
          >
            UKNOW
          </span>
        </div>
      </motion.button>
    );
  }

  const bgHex = FULL_BLEED_BG[card.color];
  const ovalHex = OVAL_FILL[card.color];

  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      whileHover={
        playable && onClick
          ? { y: -16, scale: 1.07 }
          : hoverAction && onClick
            ? { y: -4, scale: 1.03 }
            : undefined
      }
      whileTap={(playable || hoverAction) && onClick ? { scale: 0.95 } : undefined}
      style={{ backgroundColor: bgHex }}
      className={`relative select-none overflow-hidden transition-all duration-150 flex items-center justify-center ${
        isMini ? 'border-[1.5px]' : 'border-[2.5px]'
      } ${
        isTwoSideDark ? 'border-[#1E1036] ring-1 ring-inset ring-white/15' : 'border-black'
      } ${sizeCls} ${
        playable
          ? 'cursor-pointer ring-[3px] ring-white shadow-[0_0_24px_rgba(255,255,255,0.55),4px_4px_0px_#000]'
          : hoverAction && onClick
            ? 'cursor-pointer shadow-[4px_4px_0px_rgba(0,0,0,0.8)]'
            : onClick
              ? 'cursor-not-allowed shadow-[4px_4px_0px_rgba(0,0,0,0.75)]'
              : isMini
                ? 'cursor-default shadow-[2px_2px_0px_rgba(0,0,0,0.8)]'
                : 'cursor-default shadow-[4px_4px_0px_rgba(0,0,0,0.75)]'
      } ${dimmed ? 'opacity-45 saturate-50 scale-[0.95]' : ''} ${className}`}
    >
      {!isMini && <DistressedOverlay />}

      <div className={`pointer-events-none absolute z-20 ${isMini ? 'top-0.5 left-0.5' : 'top-1.5 left-1.5'}`}>
        <CornerBadge card={card} size={size} cardSide={cardSide} />
      </div>

      {!isMini && (
        <div className="pointer-events-none absolute bottom-1.5 right-1.5 z-20 rotate-180">
          <CornerBadge card={card} size={size} cardSide={cardSide} />
        </div>
      )}

      <div
        style={{ backgroundColor: ovalHex }}
        className={`relative z-10 w-[76%] h-[62%] -rotate-[18deg] rounded-[50%] border-black flex items-center justify-center ${
          isMini ? 'border-[1.5px] shadow-[1.5px_1.5px_0px_#000]' : 'border-[3px] shadow-[4px_4px_0px_#000]'
        }`}
      >
        <div className="rotate-[18deg] flex items-center justify-center w-full h-full">
          <CenterArtwork card={card} size={size} cardSide={cardSide} />
        </div>
      </div>

      {isNew && (
        <span className="absolute top-0 right-1.5 z-30 px-1.5 py-0.5 rounded-b-md bg-white border-x border-b border-black text-black text-[9px] font-black tracking-wider shadow">
          NEW
        </span>
      )}
    </motion.button>
  );
};
