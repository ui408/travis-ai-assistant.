import React from 'react';
import { PERIOD_PALETTES, type TimePeriod } from '../lib/theme';

export type CoreState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface JarvisCoreProps {
  state: CoreState;
  period: TimePeriod;
  size?: 'sm' | 'lg';
  audioLevel?: number;
}

export const JarvisCore: React.FC<JarvisCoreProps> = ({
  state,
  period,
  size = 'lg',
  audioLevel = 0,
}) => {
  const dim = size === 'lg' ? 148 : 44;
  const palette = PERIOD_PALETTES[period];
  const isActive = state !== 'idle';
  const clampedAudio = Math.max(0, Math.min(1, audioLevel));

  // Keep voice-active state brighter within the time-of-day color family
  const primaryColor = palette.corePrimary;
  const secondaryColor = palette.coreSecondary;
  const centerGlowColor = palette.coreCenterGlow;

  const outerRingStyle: React.CSSProperties = {
    animation: isActive
      ? 'jarvis-spin-slow 8s linear infinite'
      : 'jarvis-spin-slow 26s linear infinite',
  };

  const innerRingStyle: React.CSSProperties = {
    animation: isActive
      ? 'jarvis-spin-reverse 5s linear infinite'
      : 'jarvis-spin-reverse 18s linear infinite',
  };

  const pulseRadius =
    state === 'listening'
      ? 26 + clampedAudio * 7
      : state === 'speaking'
      ? 28
      : state === 'thinking'
      ? 27
      : 25;

  const clipId = `travisEmblemClip-${period}-${size}`;

  return (
    <div
      className="relative flex items-center justify-center shrink-0 select-none"
      style={{ width: dim, height: dim }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        shapeRendering="geometricPrecision"
        className="w-full h-full overflow-visible"
      >
        <defs>
          <radialGradient id={`jarvisCoreGlow-${period}-${size}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={centerGlowColor} stopOpacity="0.98" />
            <stop offset="40%" stopColor={primaryColor} stopOpacity="0.58" />
            <stop offset="100%" stopColor={primaryColor} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`jarvisBevel-${period}-${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
            <stop offset="50%" stopColor={primaryColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.35" />
          </linearGradient>
          <clipPath id={clipId}>
            <circle cx="60" cy="60" r={size === 'lg' ? 32 : 28} />
          </clipPath>
        </defs>

        {/* Reactive radial glow */}
        <circle
          cx="60"
          cy="60"
          r={isActive ? 54 + clampedAudio * 14 : 48}
          fill={`url(#jarvisCoreGlow-${period}-${size})`}
          className="transition-all duration-150"
          opacity={isActive ? 0.68 + clampedAudio * 0.32 : 0.36}
        />

        {/* Ultra-fine 4K micro-degree ring */}
        <circle
          cx="60"
          cy="60"
          r="56"
          fill="none"
          stroke={primaryColor}
          strokeWidth="0.75"
          strokeDasharray="1.5 6.5"
          opacity="0.52"
        />

        {/* Outer calibrated ring */}
        <g style={{ transformOrigin: '60px 60px', ...outerRingStyle }}>
          <circle
            cx="60"
            cy="60"
            r="50"
            fill="none"
            stroke={primaryColor}
            strokeWidth="2.2"
            strokeDasharray="48 16 14 16"
            strokeLinecap="round"
            opacity="0.92"
          />
          <circle
            cx="60"
            cy="60"
            r="44.5"
            fill="none"
            stroke={secondaryColor}
            strokeWidth="0.7"
            strokeDasharray="6 18"
            opacity="0.55"
          />
        </g>

        {/* Secondary precision ring */}
        <g style={{ transformOrigin: '60px 60px', ...innerRingStyle }}>
          <circle
            cx="60"
            cy="60"
            r="38"
            fill="none"
            stroke={secondaryColor}
            strokeWidth="1.9"
            strokeDasharray="24 12"
            strokeLinecap="round"
            opacity="0.78"
          />
        </g>

        {/* TRAVIS official emblem */}
        <circle cx="60" cy="60" r={size === 'lg' ? 32 : 28} fill={palette.coreBg} />
        <image
          href="/assets/aistudio/watermarked_img_4384700097209981653_0090d63e.jpg"
          x={size === 'lg' ? '22' : '26'}
          y={size === 'lg' ? '26' : '30'}
          width={size === 'lg' ? '76' : '68'}
          height={size === 'lg' ? '76' : '68'}
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${clipId})`}
        />

        {/* Reactive optical rim */}
        <circle
          cx="60"
          cy="60"
          r={size === 'lg' ? 32 : 28}
          fill="none"
          stroke={`url(#jarvisBevel-${period}-${size})`}
          strokeWidth={isActive ? '2.2' : '1.4'}
        />
        {isActive && (
          <circle
            cx="60"
            cy="60"
            r={pulseRadius}
            fill="none"
            stroke={primaryColor}
            strokeWidth="1"
            opacity={0.45 + clampedAudio * 0.4}
            className="transition-all duration-100"
          />
        )}
      </svg>
    </div>
  );
};
