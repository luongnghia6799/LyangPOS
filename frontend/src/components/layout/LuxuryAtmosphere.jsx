import React from 'react';
import { useLuxuryTheme } from '../../utils/cardGlassStyle';
import LuxuryScrollRail from './LuxuryScrollRail';

/**
 * Lightweight ornamental overlay & interactive couture scroll rail for Theme Luxury.
 * Renders 0 DOM nodes and consumes 0 GPU when Luxury theme is inactive.
 * Adapted from D:\web\index.html botanical gold corner filigree & scroll rail.
 */
const LuxuryAtmosphere = () => {
  const isLuxuryTheme = useLuxuryTheme();

  if (!isLuxuryTheme) return null;

  return (
    <>
      <div
        className="luxury-atmosphere-layer pointer-events-none fixed inset-0 z-[1] overflow-hidden print:hidden"
        aria-hidden="true"
      >
        {/* Top 1px Champagne-Gold Viewport Hairline */}
        <div
          className="absolute top-0 left-0 right-0 h-[1px]"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(222, 194, 146, 0.50) 22%, #c5a267 50%, rgba(222, 194, 146, 0.50) 78%, transparent 100%)',
          }}
        />

        {/* Whisper Bottom Hairline Accent */}
        <div
          className="absolute bottom-0 left-0 right-0 h-[1px] opacity-55"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(197, 162, 103, 0.28) 30%, rgba(197, 162, 103, 0.42) 50%, rgba(197, 162, 103, 0.28) 70%, transparent 100%)',
          }}
        />

        {/* Top-Right Fine Horological Arc & Botanical Gold Filigree */}
        <svg
          className="absolute top-0 right-0 w-[340px] h-[340px] text-[#9c7c46] dark:text-[#dec292] opacity-[0.11] dark:opacity-[0.09]"
          viewBox="0 0 340 340"
          fill="none"
        >
          {/* Outer delicate compass arcs */}
          <circle cx="340" cy="0" r="300" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 7" opacity="0.55" />
          <circle cx="340" cy="0" r="230" stroke="currentColor" strokeWidth="0.7" opacity="0.5" />
          <circle cx="340" cy="0" r="158" stroke="currentColor" strokeWidth="0.55" opacity="0.45" />
          {/* Botanical branch accent */}
          <path d="M322 180C318 100 256 36 168 24" stroke="currentColor" strokeWidth="0.9" opacity="0.75" />
          <path d="M276 96C296 90 308 74 310 54C290 60 278 74 276 96Z" stroke="currentColor" strokeWidth="0.8" opacity="0.7" />
          <path d="M238 62C218 66 200 58 190 42C210 40 228 48 238 62Z" stroke="currentColor" strokeWidth="0.8" opacity="0.65" />
          <circle cx="168" cy="24" r="2.4" fill="currentColor" opacity="0.8" />
        </svg>

        {/* Bottom-Right Subtle Corner Hairline Filigree */}
        <svg
          className="absolute bottom-3 right-3 w-[190px] h-[190px] text-[#9c7c46] dark:text-[#dec292] opacity-[0.11] dark:opacity-[0.08]"
          viewBox="0 0 190 190"
          fill="none"
        >
          <path d="M178 14C176 98 110 166 14 178" stroke="currentColor" strokeWidth="0.9" opacity="0.75" />
          <path d="M158 24C148 92 94 148 26 158" stroke="currentColor" strokeWidth="0.6" strokeDasharray="3 6" opacity="0.5" />
          <path d="M126 102C146 108 158 124 160 144C140 138 128 124 126 102Z" stroke="currentColor" strokeWidth="0.8" opacity="0.7" />
          <circle cx="14" cy="178" r="2.4" fill="currentColor" opacity="0.8" />
        </svg>

        {/* Minimal Atelier Corner Diamond Mark (Bottom-Left of canvas) */}
        <svg
          className="absolute bottom-5 left-24 w-[28px] h-[28px] text-[#9c7c46] dark:text-[#dec292] opacity-[0.18] dark:opacity-[0.14]"
          viewBox="0 0 28 28"
          fill="none"
        >
          <rect x="14" y="5" width="12.7" height="12.7" rx="1.5" transform="rotate(45 14 5)" stroke="currentColor" strokeWidth="0.9" />
          <circle cx="14" cy="14" r="1.6" fill="currentColor" />
        </svg>
      </div>
      <LuxuryScrollRail />
    </>
  );
};

export default LuxuryAtmosphere;
