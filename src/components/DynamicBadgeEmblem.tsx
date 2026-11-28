import { useId, useState } from 'react';
import {
  Crown,
  Flame,
  Heart,
  Hexagon,
  Lock,
  Orbit,
  Snowflake,
  Sparkles,
} from 'lucide-react';
import type { DynamicBadgeVisualTheme } from '../types/training';

export type DynamicBadgeEmblemState = 'active' | 'expired' | 'locked' | 'preview';
export type DynamicBadgeEmblemSize = 'sm' | 'md' | 'lg' | 'xl';

export interface DynamicBadgePalette {
  primary: string;
  secondary: string;
  highlight: string;
  surface: string;
  orbitStroke: string;
  ringStroke: string;
  textColor: string;
  subtleBg: string;
  borderColor: string;
}

export const DYNAMIC_BADGE_PALETTES: Record<DynamicBadgeVisualTheme, DynamicBadgePalette> = {
  aurora: {
    primary: '#2554C7',
    secondary: '#0E7490',
    highlight: '#38BDF8',
    surface: '#F0F9FF',
    orbitStroke: '#60A5FA',
    ringStroke: '#93C5FD',
    textColor: 'text-[#1D429E]',
    subtleBg: 'bg-[#EEF5FF]',
    borderColor: 'border-[#BFDBFE]',
  },
  solar: {
    primary: '#B45309',
    secondary: '#D97706',
    highlight: '#FBBF24',
    surface: '#FFFBEB',
    orbitStroke: '#F59E0B',
    ringStroke: '#FDE68A',
    textColor: 'text-[#92400E]',
    subtleBg: 'bg-[#FFFBEB]',
    borderColor: 'border-[#FDE68A]',
  },
  glacier: {
    primary: '#0369A1',
    secondary: '#0F766E',
    highlight: '#67E8F9',
    surface: '#ECFEFF',
    orbitStroke: '#22D3EE',
    ringStroke: '#A5F3FC',
    textColor: 'text-[#0E7490]',
    subtleBg: 'bg-[#ECFEFF]',
    borderColor: 'border-[#A5F3FC]',
  },
  crimson: {
    primary: '#BE123C',
    secondary: '#EA580C',
    highlight: '#FB7185',
    surface: '#FFF1F2',
    orbitStroke: '#F43F5E',
    ringStroke: '#FECDD3',
    textColor: 'text-[#9F1239]',
    subtleBg: 'bg-[#FFF1F2]',
    borderColor: 'border-[#FECDD3]',
  },
  astral: {
    primary: '#4F46E5',
    secondary: '#7C3AED',
    highlight: '#A78BFA',
    surface: '#F5F3FF',
    orbitStroke: '#818CF8',
    ringStroke: '#DDD6FE',
    textColor: 'text-[#4338CA]',
    subtleBg: 'bg-[#F5F3FF]',
    borderColor: 'border-[#DDD6FE]',
  },
  emerald: {
    primary: '#047857',
    secondary: '#0F766E',
    highlight: '#34D399',
    surface: '#ECFDF5',
    orbitStroke: '#10B981',
    ringStroke: '#A7F3D0',
    textColor: 'text-[#065F46]',
    subtleBg: 'bg-[#ECFDF5]',
    borderColor: 'border-[#A7F3D0]',
  },
};

const SIZE_MAP: Record<
  DynamicBadgeEmblemSize,
  { px: number; iconClass: string; lockClass: string }
> = {
  sm: { px: 56, iconClass: 'w-5 h-5', lockClass: 'w-4 h-4' },
  md: { px: 76, iconClass: 'w-6 h-6', lockClass: 'w-5 h-5' },
  lg: { px: 96, iconClass: 'w-8 h-8', lockClass: 'w-6 h-6' },
  xl: { px: 128, iconClass: 'w-10 h-10', lockClass: 'w-7 h-7' },
};

function ThemeCenterIcon({
  theme,
  className,
}: {
  theme: DynamicBadgeVisualTheme;
  className: string;
}) {
  switch (theme) {
    case 'aurora':
      return <Sparkles className={className} />;
    case 'solar':
      return <Crown className={className} />;
    case 'glacier':
      return <Snowflake className={className} />;
    case 'crimson':
      return <Flame className={className} />;
    case 'astral':
      return <Orbit className={className} />;
    case 'emerald':
      return <Hexagon className={className} />;
    default:
      return <Heart className={className} />;
  }
}

function CrestPolygon({
  theme,
  fill,
  opacity,
}: {
  theme: DynamicBadgeVisualTheme;
  fill: string;
  opacity: number;
}) {
  switch (theme) {
    case 'solar':
      // 12-point solar star medallion
      return (
        <polygon
          points="50,11 58,20 70,16 72,28 84,30 80,42 89,50 80,58 84,70 72,72 70,84 58,80 50,89 42,80 30,84 28,72 16,70 20,58 11,50 20,42 16,30 28,28 30,16 42,20"
          fill={fill}
          opacity={opacity}
        />
      );
    case 'glacier':
      // Crisp 6-point crystalline hexagon
      return (
        <polygon
          points="50,12 83,31 83,69 50,88 17,69 17,31"
          fill={fill}
          opacity={opacity}
        />
      );
    case 'crimson':
      // Faceted shield-octagon
      return (
        <polygon
          points="50,12 76,22 86,50 76,78 50,88 24,78 14,50 24,22"
          fill={fill}
          opacity={opacity}
        />
      );
    case 'astral':
      // 8-point astrolabe compass star
      return (
        <polygon
          points="50,10 61,26 80,20 74,39 90,50 74,61 80,80 61,74 50,90 39,74 20,80 26,61 10,50 26,39 20,20 39,26"
          fill={fill}
          opacity={opacity}
        />
      );
    case 'emerald':
      // Cut emerald prism octagon
      return (
        <polygon
          points="33,13 67,13 87,33 87,67 67,87 33,87 13,67 13,33"
          fill={fill}
          opacity={opacity}
        />
      );
    case 'aurora':
    default:
      // 10-point faceted aurora crest
      return (
        <polygon
          points="50,11 63,18 77,23 82,37 89,50 82,63 77,77 63,82 50,89 37,82 23,77 18,63 11,50 18,37 23,23 37,18"
          fill={fill}
          opacity={opacity}
        />
      );
  }
}

interface DynamicBadgeEmblemProps {
  theme: DynamicBadgeVisualTheme;
  state: DynamicBadgeEmblemState;
  size?: DynamicBadgeEmblemSize;
  interactiveTilt?: boolean;
}

export function DynamicBadgeEmblem({
  theme,
  state,
  size = 'md',
  interactiveTilt = false,
}: DynamicBadgeEmblemProps) {
  const uid = useId().replace(/:/g, '');
  const palette = DYNAMIC_BADGE_PALETTES[theme];
  const dims = SIZE_MAP[size];
  const isAnimated = state === 'active' || state === 'preview';
  const isMuted = state === 'locked' || state === 'expired';

  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactiveTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: Number((-y * 14).toFixed(2)), ry: Number((x * 14).toFixed(2)) });
  };

  const handlePointerLeave = () => {
    if (!interactiveTilt) return;
    setTilt({ rx: 0, ry: 0 });
  };

  const gradId = `dyn-grad-${uid}`;
  const auraId = `dyn-aura-${uid}`;
  const clipId = `dyn-clip-${uid}`;
  const sheenId = `dyn-sheen-${uid}`;

  return (
    <div
      className="relative flex items-center justify-center shrink-0 select-none"
      style={{
        width: dims.px,
        height: dims.px,
        perspective: interactiveTilt ? '640px' : undefined,
      }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-hidden="true"
    >
      <div
        className="relative w-full h-full flex items-center justify-center transition-transform duration-150 ease-out"
        style={{
          transform: interactiveTilt
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            : undefined,
        }}
      >
        <svg viewBox="0 0 100 100" width={dims.px} height={dims.px} className="block overflow-visible">
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isMuted ? '#CBD5E1' : palette.highlight} />
              <stop offset="48%" stopColor={isMuted ? '#94A3B8' : palette.primary} />
              <stop offset="100%" stopColor={isMuted ? '#64748B' : palette.secondary} />
            </linearGradient>

            <radialGradient id={auraId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={palette.highlight} stopOpacity="0.32" />
              <stop offset="70%" stopColor={palette.primary} stopOpacity="0.1" />
              <stop offset="100%" stopColor={palette.primary} stopOpacity="0" />
            </radialGradient>

            <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>

            <clipPath id={clipId}>
              <circle cx="50" cy="50" r="35" />
            </clipPath>
          </defs>

          {/* Subtle Breathing Aura (Active / Preview Only) */}
          {isAnimated && (
            <circle
              cx="50"
              cy="50"
              r="49"
              fill={`url(#${auraId})`}
              className="badge-aura-breathe"
            />
          )}

          {/* Outer Astrolabe Orbital Ring (Clockwise Rotation) */}
          <g className={isAnimated ? 'badge-orbit-cw' : undefined}>
            <circle
              cx="50"
              cy="50"
              r="46"
              fill="none"
              stroke={isMuted ? '#CBD5E1' : palette.orbitStroke}
              strokeWidth="1.15"
              strokeDasharray="6 4 1.5 4"
              opacity={isMuted ? 0.5 : 0.85}
            />
            {isAnimated && (
              <>
                <circle cx="50" cy="4" r="2.2" fill={palette.highlight} />
                <circle cx="96" cy="50" r="1.6" fill={palette.primary} />
                <circle cx="50" cy="96" r="2" fill={palette.secondary} />
                <circle cx="4" cy="50" r="1.5" fill={palette.orbitStroke} />
              </>
            )}
          </g>

          {/* Counter-Rotating Inner Precision Tick Ring */}
          {isAnimated && (
            <g className="badge-orbit-ccw">
              <circle
                cx="50"
                cy="50"
                r="41.5"
                fill="none"
                stroke={palette.ringStroke}
                strokeWidth="0.9"
                strokeDasharray="2 5"
                opacity="0.9"
              />
            </g>
          )}

          {/* Geometric Faceted Crest Body */}
          <CrestPolygon
            theme={theme}
            fill={`url(#${gradId})`}
            opacity={state === 'locked' ? 0.42 : state === 'expired' ? 0.65 : 1}
          />

          {/* Enamel Inner Medallion */}
          <circle
            cx="50"
            cy="50"
            r="26"
            fill={isMuted ? '#F8FAFC' : palette.surface}
            stroke={isMuted ? '#E2E8F0' : palette.ringStroke}
            strokeWidth="2.2"
          />

          {/* Inner Architectural Hairline */}
          <circle
            cx="50"
            cy="50"
            r="21.5"
            fill="none"
            stroke={isMuted ? '#CBD5E1' : palette.primary}
            strokeWidth="0.85"
            strokeDasharray="2.5 2.5"
            opacity="0.65"
          />

          {/* Metallic Diagonal Foil Sheen Sweep */}
          {isAnimated && (
            <g clipPath={`url(#${clipId})`}>
              <rect
                x="15"
                y="12"
                width="26"
                height="76"
                fill={`url(#${sheenId})`}
                className="badge-foil-sheen"
              />
            </g>
          )}
        </svg>

        {/* Center Emblem Icon */}
        <div className="absolute inset-0 flex items-center justify-center">
          {state === 'locked' ? (
            <Lock className={`${dims.lockClass} text-[#94A3B8]`} />
          ) : (
            <span
              style={{
                color: state === 'expired' ? '#64748B' : palette.primary,
              }}
            >
              <ThemeCenterIcon theme={theme} className={dims.iconClass} />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
