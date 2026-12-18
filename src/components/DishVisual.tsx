import { useState } from 'react';
import type { Dish } from '../types';

interface DishVisualProps {
  dish: Pick<Dish, 'name' | 'chineseName' | 'image' | 'visualTone' | 'category' | 'prepMinutes'>;
  className?: string;
  aspectClass?: string;
  showCaption?: boolean;
}

const TONE_PALETTES: Record<
  Dish['visualTone'],
  { bg: string; plateOuter: string; plateInner: string; ink: string; accent: string }
> = {
  celadon: {
    bg: 'linear-gradient(145deg, #dce5df 0%, #c6d4cc 100%)',
    plateOuter: '#edf2ee',
    plateInner: '#d5e0d8',
    ink: '#1e352e',
    accent: '#597a6e',
  },
  jade: {
    bg: 'linear-gradient(145deg, #cfded6 0%, #b1c8bc 100%)',
    plateOuter: '#e7f0eb',
    plateInner: '#c8d9d0',
    ink: '#173028',
    accent: '#3e6e5d',
  },
  clay: {
    bg: 'linear-gradient(145deg, #e9dfd3 0%, #d8c4ae 100%)',
    plateOuter: '#f5efe6',
    plateInner: '#e2d2be',
    ink: '#3a261a',
    accent: '#a95c3c',
  },
  plum: {
    bg: 'linear-gradient(145deg, #3c2b35 0%, #271b22 100%)',
    plateOuter: '#4c3844',
    plateInner: '#36252f',
    ink: '#f0dfd5',
    accent: '#d4845a',
  },
  stone: {
    bg: 'linear-gradient(145deg, #dfdfd9 0%, #c6c7be 100%)',
    plateOuter: '#efefea',
    plateInner: '#d5d6ce',
    ink: '#242925',
    accent: '#636d65',
  },
  ink: {
    bg: 'linear-gradient(145deg, #1d2825 0%, #101715 100%)',
    plateOuter: '#293733',
    plateInner: '#1b2623',
    ink: '#ece5d6',
    accent: '#c8b288',
  },
};

export function DishVisual({
  dish,
  className = '',
  aspectClass = 'aspect-[4/3]',
  showCaption = true,
}: DishVisualProps) {
  const [failed, setFailed] = useState(false);
  const palette = TONE_PALETTES[dish.visualTone] ?? TONE_PALETTES.celadon;
  const hasPhoto = Boolean(dish.image) && !failed;

  return (
    <div
      className={`relative overflow-hidden ${aspectClass} ${className}`}
      style={hasPhoto ? { backgroundColor: 'var(--surface-alt)' } : { background: palette.bg }}
    >
      {hasPhoto ? (
        <img
          src={dish.image}
          alt={dish.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover themed-photo group-hover:scale-[1.04]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center select-none">
          <svg
            viewBox="0 0 240 180"
            className="h-full w-full max-w-[260px] transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            aria-hidden="true"
          >
            {/* Subtle architectural ceramic plate composition */}
            <circle cx="120" cy="88" r="66" fill={palette.plateOuter} opacity="0.92" />
            <circle cx="120" cy="88" r="66" fill="none" stroke={palette.accent} strokeWidth="0.7" opacity="0.45" />
            <circle cx="120" cy="88" r="52" fill={palette.plateInner} opacity="0.85" />
            <circle cx="120" cy="88" r="52" fill="none" stroke={palette.ink} strokeWidth="0.5" opacity="0.22" />
            {/* Minimal botanical sprig */}
            <path
              d="M84 114 C102 98, 128 84, 152 60"
              fill="none"
              stroke={palette.accent}
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.7"
            />
            <ellipse
              cx="104"
              cy="97"
              rx="10"
              ry="4"
              transform="rotate(-28 104 97)"
              fill="none"
              stroke={palette.accent}
              strokeWidth="0.9"
              opacity="0.65"
            />
            <ellipse
              cx="132"
              cy="79"
              rx="10"
              ry="4"
              transform="rotate(-48 132 79)"
              fill="none"
              stroke={palette.accent}
              strokeWidth="0.9"
              opacity="0.65"
            />
            {/* Chinese dish title */}
            <text
              x="120"
              y="92"
              textAnchor="middle"
              fill={palette.ink}
              fontSize="17"
              letterSpacing="4"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
              fontWeight="600"
            >
              {dish.chineseName}
            </text>
            {showCaption && (
              <text
                x="120"
                y="112"
                textAnchor="middle"
                fill={palette.ink}
                fontSize="8.5"
                letterSpacing="1.6"
                opacity="0.68"
                style={{ fontFamily: "'Manrope', sans-serif" }}
              >
                {`${dish.prepMinutes} MIN · KITCHEN STUDY`}
              </text>
            )}
          </svg>
        </div>
      )}
    </div>
  );
}
