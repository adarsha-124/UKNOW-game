import React, { useId } from 'react';

export interface UknowLogoProps {
  size?: 'corner' | 'sm' | 'hero';
  className?: string;
}

const SIZE_CLASS: Record<NonNullable<UknowLogoProps['size']>, string> = {
  corner: 'w-[68px] sm:w-[82px]',
  sm: 'w-[165px]',
  hero: 'w-[225px] sm:w-[275px]',
};

/**
 * Custom stacked 3D street-art SVG logo for UKNOW NO MERCY.
 */
export const UknowLogo: React.FC<UknowLogoProps> = ({ size = 'hero', className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `uknow-gold-${uid}`;

  // Extrusion offsets stepping down-left for deep 3D block shadow
  const extrudeSteps = [
    [-11, 9],
    [-9, 7.5],
    [-7.5, 6],
    [-6, 5],
    [-4.5, 3.8],
    [-3, 2.5],
    [-1.5, 1.2],
  ];

  return (
    <svg
      viewBox="0 0 360 162"
      role="img"
      aria-label="UKNOW NO MERCY"
      className={`h-auto block overflow-visible ${SIZE_CLASS[size]} ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFE629" />
          <stop offset="55%" stopColor="#FFD400" />
          <stop offset="100%" stopColor="#F5B400" />
        </linearGradient>
      </defs>

      {/* Top Layer: Chunky Tilted 3D "UKNOW" */}
      <g transform="rotate(-5 180 62)">
        {/* 3D Extruded Black Drop-Shadow */}
        {extrudeSteps.map(([dx, dy], idx) => (
          <text
            key={idx}
            x={182 + dx}
            y={82 + dy}
            textAnchor="middle"
            fill="#0B0B0D"
            stroke="#0B0B0D"
            strokeWidth="12"
            strokeLinejoin="round"
            fontFamily="'Space Grotesk', 'Arial Black', Impact, sans-serif"
            fontWeight="900"
            fontSize="74"
            letterSpacing="-2"
          >
            UKNOW
          </text>
        ))}

        {/* Thick Pitch-Black Outer Stroke */}
        <text
          x="182"
          y="82"
          textAnchor="middle"
          fill="#0B0B0D"
          stroke="#0B0B0D"
          strokeWidth="13"
          strokeLinejoin="round"
          fontFamily="'Space Grotesk', 'Arial Black', Impact, sans-serif"
          fontWeight="900"
          fontSize="74"
          letterSpacing="-2"
        >
          UKNOW
        </text>

        {/* Crisp White Inner Outline */}
        <text
          x="182"
          y="82"
          textAnchor="middle"
          fill="#FFFFFF"
          stroke="#FFFFFF"
          strokeWidth="6.5"
          strokeLinejoin="round"
          fontFamily="'Space Grotesk', 'Arial Black', Impact, sans-serif"
          fontWeight="900"
          fontSize="74"
          letterSpacing="-2"
        >
          UKNOW
        </text>

        {/* Golden-Yellow Front Fill */}
        <text
          x="182"
          y="82"
          textAnchor="middle"
          fill={`url(#${gradId})`}
          fontFamily="'Space Grotesk', 'Arial Black', Impact, sans-serif"
          fontWeight="900"
          fontSize="74"
          letterSpacing="-2"
        >
          UKNOW
        </text>

        {/* Subtle Distressed Scuff & Speckle Overlay on Letters/Extrusion */}
        <g opacity="0.45" pointerEvents="none">
          <path d="M46 42 L58 39 M118 28 L128 32 M212 46 L224 41 M294 34 L308 39" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M72 72 L86 76 M162 78 L174 74 M254 74 L268 79" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" />
          <circle cx="52" cy="64" r="1.4" fill="#FFFFFF" />
          <circle cx="136" cy="54" r="1.2" fill="#FFFFFF" />
          <circle cx="195" cy="36" r="1.3" fill="#FFFFFF" />
          <circle cx="272" cy="58" r="1.4" fill="#FFFFFF" />
          <circle cx="318" cy="48" r="1.1" fill="#FFFFFF" />
        </g>
      </g>

      {/* Bottom Overlapping Distressed Black Banner: "NO MERCY" */}
      <g transform="rotate(-3 180 120)">
        {/* Hard Offset Shadow */}
        <rect x="30" y="99" width="298" height="47" rx="3" fill="#000000" opacity="0.9" />
        {/* Pitch-Black Banner */}
        <rect
          x="34"
          y="94"
          width="296"
          height="47"
          rx="3"
          fill="#0B0B0D"
          stroke="#272B38"
          strokeWidth="1.4"
        />

        {/* Bold Heavy White "NO MERCY" Typography */}
        <text
          x="182"
          y="129"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="'Space Grotesk', 'Arial Black', Impact, sans-serif"
          fontWeight="900"
          fontSize="36"
          letterSpacing="2.2"
        >
          NO MERCY
        </text>

        {/* Distressed Scratches & Grit Speckles Across Banner */}
        <g opacity="0.38" pointerEvents="none">
          <path d="M42 103 L56 97 M94 137 L108 130 M162 96 L172 104 M236 138 L248 131 M302 100 L318 107" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M126 112 L134 116 M276 118 L286 114" stroke="#0B0B0D" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="64" cy="126" r="1.1" fill="#FFFFFF" />
          <circle cx="144" cy="102" r="1" fill="#FFFFFF" />
          <circle cx="212" cy="134" r="1.2" fill="#FFFFFF" />
          <circle cx="294" cy="126" r="1" fill="#FFFFFF" />
          <circle cx="322" cy="112" r="1.2" fill="#FFFFFF" />
        </g>
      </g>
    </svg>
  );
};
