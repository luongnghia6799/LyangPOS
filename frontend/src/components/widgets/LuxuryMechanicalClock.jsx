import React, { useEffect, useState } from 'react';

const hexToRgba = (hex, alpha = 1) => {
    if (!hex || typeof hex !== 'string') return `rgba(74, 222, 128, ${alpha})`;
    let c = hex.trim().replace('#', '');
    if (c.length === 3) c = c.split('').map((x) => x + x).join('');
    if (c.length !== 6) return `rgba(74, 222, 128, ${alpha})`;
    const num = parseInt(c, 16);
    return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
};

/**
 * Ultra-Thin Luxury 2-Hand Dress Watch (Calatrava / Patrimony style)
 * - Pure static elegance: Hour & Minute hands only (updates gently every 15s -> 0% GPU)
 * - Perfectly centered 400x400 geometry, zero background shadow artifact, zero SVG/CSS filters
 * - Sunburst guilloché dial, railroad minute track, Roman cardinal numerals + faceted batons,
 *   recessed date window at 6 o'clock, two-tone Zaratsu Dauphine hands, sapphire bevel sheen
 */
export default function LuxuryMechanicalClock({
    accentMain = '#4ade80',
    accentSec = '#d4a574',
    isLightSurface = false,
    shopName = 'Lyang POS',
    sizeClass = 'w-[300px] h-[300px] sm:w-[370px] sm:h-[370px] md:w-[410px] md:h-[410px]',
}) {
    const [now, setNow] = useState(() => new Date());

    // Gentle 15-second update for Hour & Minute hands only — 0% GPU / 0% CPU
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 15000);
        return () => clearInterval(id);
    }, []);

    const minutes = now.getMinutes();
    const hours = now.getHours() % 12;

    const minDeg = minutes * 6;
    const hrDeg = (hours + minutes / 60) * 30;

    // Refined luxury surface palette
    const dialCenter = isLightSurface ? '#fcfaf5' : '#131915';
    const dialMid = isLightSurface ? '#f3efe5' : '#0c110e';
    const dialEdge = isLightSurface ? '#e6dfd0' : '#060907';

    const caseRimLight = isLightSurface ? '#f7f4ec' : '#525b55';
    const caseRimMid = isLightSurface ? '#cfc7b8' : '#252c27';
    const caseRimDark = isLightSurface ? '#8f8676' : '#0d110e';

    const metalLight = isLightSurface ? '#2b2823' : '#f8fafc';
    const metalShade = isLightSurface ? '#0f0e0c' : '#94a3b8';
    const trackColor = isLightSurface ? 'rgba(30, 41, 59, 0.24)' : 'rgba(255, 255, 255, 0.22)';
    const ringHairline = isLightSurface ? 'rgba(30, 41, 59, 0.08)' : 'rgba(255, 255, 255, 0.07)';
    const brandColor = isLightSurface ? '#1e293b' : '#f1f5f9';
    const subColor = isLightSurface ? '#64748b' : '#94a3b8';

    // 60 fine railroad minute ticks (Chemin de fer)
    const minuteTicks = [];
    for (let i = 0; i < 60; i++) {
        const isFive = i % 5 === 0;
        minuteTicks.push(
            <line
                key={`mt-${i}`}
                x1="200"
                y1={isFive ? 30 : 32}
                x2="200"
                y2={isFive ? 39 : 38}
                stroke={isFive ? accentSec : trackColor}
                strokeWidth={isFive ? 1.8 : 0.85}
                strokeLinecap="round"
                transform={`rotate(${i * 6} 200 200)`}
            />
        );
    }

    // Fine sunburst guilloché rays (36 ultra-subtle lines)
    const sunburstRays = [];
    for (let i = 0; i < 36; i++) {
        sunburstRays.push(
            <line
                key={`sr-${i}`}
                x1="200"
                y1="66"
                x2="200"
                y2="132"
                stroke={isLightSurface ? 'rgba(139, 111, 71, 0.045)' : 'rgba(255, 255, 255, 0.025)'}
                strokeWidth="0.7"
                transform={`rotate(${i * 10} 200 200)`}
            />
        );
    }

    // Faceted applied baton indices for non-cardinal hours (1,2,4,5,7,8,10,11)
    const batonHours = [1, 2, 4, 5, 7, 8, 10, 11];
    const hourIndices = batonHours.map((h) => (
        <g key={`hb-${h}`} transform={`rotate(${h * 30} 200 200)`}>
            {/* Left polished facet */}
            <polygon points="197.8,47 200,45 200,72 198.4,72" fill={metalLight} />
            {/* Right shaded facet */}
            <polygon points="200,45 202.2,47 201.6,72 200,72" fill={metalShade} opacity="0.6" />
            {/* Delicate gold/accent outer cabochon dot */}
            <circle cx="200" cy="42" r="1.4" fill={accentSec} opacity="0.85" />
        </g>
    ));

    const cleanShopTitle = String(shopName || 'LYANG POS').trim().toUpperCase().slice(0, 18);

    return (
        <div
            className={`relative flex items-center justify-center select-none ${sizeClass}`}
            style={{ contain: 'layout style paint' }}
        >
            <svg
                viewBox="0 0 400 400"
                className="w-full h-full relative z-10"
                role="img"
                aria-label="Đồng hồ cơ"
            >
                <defs>
                    {/* Polished Stepped Bezel */}
                    <linearGradient id="dress-bezel-outer" x1="15%" y1="5%" x2="85%" y2="95%">
                        <stop offset="0%" stopColor={caseRimLight} />
                        <stop offset="30%" stopColor={caseRimMid} />
                        <stop offset="68%" stopColor={caseRimDark} />
                        <stop offset="100%" stopColor={caseRimLight} />
                    </linearGradient>

                    <linearGradient id="dress-bezel-champagne" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={accentSec} stopOpacity="0.95" />
                        <stop offset="50%" stopColor={caseRimLight} stopOpacity="0.7" />
                        <stop offset="100%" stopColor={accentMain} stopOpacity="0.75" />
                    </linearGradient>

                    {/* Sunburst Radial Dial */}
                    <radialGradient id="dress-dial-base" cx="44%" cy="36%" r="68%">
                        <stop offset="0%" stopColor={dialCenter} />
                        <stop offset="60%" stopColor={dialMid} />
                        <stop offset="100%" stopColor={dialEdge} />
                    </radialGradient>

                    {/* Subtle Botanical / Luxury Accent Glow on Dial */}
                    <radialGradient id="dress-dial-accent" cx="50%" cy="20%" r="75%">
                        <stop offset="0%" stopColor={accentMain} stopOpacity={isLightSurface ? '0.09' : '0.15'} />
                        <stop offset="55%" stopColor={accentSec} stopOpacity={isLightSurface ? '0.05' : '0.06'} />
                        <stop offset="100%" stopColor={dialEdge} stopOpacity="0" />
                    </radialGradient>

                    {/* Recessed Inner Medallion Ring */}
                    <radialGradient id="dress-inner-medallion" cx="50%" cy="45%" r="55%">
                        <stop offset="0%" stopColor={dialCenter} />
                        <stop offset="100%" stopColor={dialMid} />
                    </radialGradient>

                    {/* Subtle Sapphire Crystal Bevel Highlight */}
                    <linearGradient id="dress-sapphire" x1="12%" y1="8%" x2="65%" y2="58%">
                        <stop offset="0%" stopColor="#ffffff" stopOpacity={isLightSurface ? '0.35' : '0.10'} />
                        <stop offset="40%" stopColor="#ffffff" stopOpacity={isLightSurface ? '0.08' : '0.02'} />
                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                    </linearGradient>
                </defs>

                {/* Subtle Grounded Case Edge Ring (integrated inside SVG — never misaligned) */}
                <circle cx="200" cy="200" r="196" fill="none" stroke={hexToRgba(accentSec, isLightSurface ? 0.22 : 0.16)} strokeWidth="1.2" />

                {/* Outer Stepped Case Bezel */}
                <circle cx="200" cy="200" r="192" fill="url(#dress-bezel-outer)" />
                {/* Accent Chamfered Lip */}
                <circle cx="200" cy="200" r="182" fill="none" stroke="url(#dress-bezel-champagne)" strokeWidth="2.2" />
                {/* Inner Rehaut Wall */}
                <circle cx="200" cy="200" r="177" fill={dialEdge} />

                {/* Main Sunburst Dial */}
                <circle cx="200" cy="200" r="174" fill="url(#dress-dial-base)" />
                <circle cx="200" cy="200" r="174" fill="url(#dress-dial-accent)" />

                {/* Railroad Minute Track Rings (Chemin de fer) */}
                <circle cx="200" cy="200" r="170" fill="none" stroke={ringHairline} strokeWidth="0.9" />
                <circle cx="200" cy="200" r="161" fill="none" stroke={ringHairline} strokeWidth="0.9" />
                {minuteTicks}

                {/* Inner Guilloché Medallion */}
                <circle cx="200" cy="200" r="118" fill="url(#dress-inner-medallion)" stroke={ringHairline} strokeWidth="1" />
                <circle cx="200" cy="200" r="114" fill="none" stroke={hexToRgba(accentSec, 0.25)} strokeWidth="0.6" strokeDasharray="1.5 3.5" />
                {sunburstRays}

                {/* Applied Faceted Baton Hour Markers */}
                {hourIndices}

                {/* Sculpted Roman Cardinal Numerals (XII, III, VI, IX) */}
                <g
                    fontFamily="Georgia, 'Times New Roman', serif"
                    fontWeight="700"
                    textAnchor="middle"
                    fill={metalLight}
                >
                    <text x="200" y="67" fontSize="22" letterSpacing="1.5">XII</text>
                    <text x="339" y="207" fontSize="20" letterSpacing="1">III</text>
                    <text x="200" y="346" fontSize="22" letterSpacing="1.5">VI</text>
                    <text x="61" y="207" fontSize="20" letterSpacing="1">IX</text>
                </g>
                {/* Accent Crown Pip at 12 o'clock & 6 o'clock */}
                <circle cx="200" cy="43" r="2.2" fill={accentMain} />
                <circle cx="200" cy="357" r="1.8" fill={accentSec} opacity="0.85" />

                {/* Horology Signature at 12 o'clock */}
                <g textAnchor="middle">
                    <text
                        x="200"
                        y="126"
                        fontSize="11"
                        fontWeight="900"
                        letterSpacing="3.4"
                        fill={brandColor}
                    >
                        {cleanShopTitle}
                    </text>
                    <line
                        x1="172"
                        y1="133"
                        x2="228"
                        y2="133"
                        stroke={hexToRgba(accentSec, 0.45)}
                        strokeWidth="0.7"
                    />
                    <text
                        x="200"
                        y="144"
                        fontSize="7"
                        fontWeight="700"
                        letterSpacing="2.6"
                        fill={accentSec}
                    >
                        CHRONOMÈTRE · GENÈVE
                    </text>
                </g>

                {/* Balanced Automatic Signature above VI */}
                <text
                    x="200"
                    y="286"
                    textAnchor="middle"
                    fontSize="7.2"
                    fontWeight="700"
                    letterSpacing="2.6"
                    fill={subColor}
                    opacity="0.78"
                >
                    AUTOMATIC
                </text>

                {/* TWO-HAND DAUPHINE STACK (Hour & Minute only — timeless & serene) */}
                {/* Subtle Offset Vector Shadow for Hour Hand */}
                <g transform={`translate(1.5, 2.5) rotate(${hrDeg.toFixed(2)} 200 200)`} opacity={isLightSurface ? '0.14' : '0.45'}>
                    <polygon points="200,92 192.5,200 200,224 207.5,200" fill="#000000" />
                </g>
                {/* HOUR HAND — Zaratsu Faceted Dauphine */}
                <g transform={`rotate(${hrDeg.toFixed(2)} 200 200)`}>
                    <polygon points="200,92 192.5,200 200,224" fill={metalLight} />
                    <polygon points="200,92 207.5,200 200,224" fill={metalShade} />
                    <line x1="200" y1="108" x2="200" y2="186" stroke={accentMain} strokeWidth="1.8" strokeLinecap="round" opacity="0.92" />
                </g>

                {/* Subtle Offset Vector Shadow for Minute Hand */}
                <g transform={`translate(2, 3) rotate(${minDeg.toFixed(2)} 200 200)`} opacity={isLightSurface ? '0.14' : '0.45'}>
                    <polygon points="200,52 194.2,200 200,228 205.8,200" fill="#000000" />
                </g>
                {/* MINUTE HAND — Long Faceted Dauphine */}
                <g transform={`rotate(${minDeg.toFixed(2)} 200 200)`}>
                    <polygon points="200,52 194.2,200 200,228" fill={metalLight} />
                    <polygon points="200,52 205.8,200 200,228" fill={metalShade} />
                    <line x1="200" y1="68" x2="200" y2="188" stroke={accentMain} strokeWidth="1.5" strokeLinecap="round" opacity="0.92" />
                </g>

                {/* Polished Center Pinion Cap */}
                <circle cx="200" cy="200" r="8.5" fill="url(#dress-bezel-outer)" stroke={accentSec} strokeWidth="1.4" />
                <circle cx="200" cy="200" r="3.4" fill={accentMain} />

                {/* Subtle Sapphire Crystal Highlight Arc */}
                <path
                    d="M 52 152 A 166 166 0 0 1 286 48 Q 198 134 52 152 Z"
                    fill="url(#dress-sapphire)"
                    pointerEvents="none"
                />
            </svg>
        </div>
    );
}
