import React, { memo, useMemo } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { Palette, X, Timer, ChevronDown, Check, Moon, Sun } from 'lucide-react';
import { cn } from '../../lib/utils';

// Precompute 60 precision Swiss watch bezel ticks (matches SwissRadialDashboard.jsx)
const BEZEL_TICKS = Array.from({ length: 60 }, (_, i) => {
    const angle = (i * 6 - 90) * (Math.PI / 180);
    const isMajor = i % 5 === 0;
    const isQuarter = i % 15 === 0;
    const rOuter = 178;
    const rInner = isQuarter ? 160 : isMajor ? 166 : 171;
    return {
        i,
        isMajor,
        isQuarter,
        x1: 190 + Math.cos(angle) * rInner,
        y1: 190 + Math.sin(angle) * rInner,
        x2: 190 + Math.cos(angle) * rOuter,
        y2: 190 + Math.sin(angle) * rOuter,
    };
});

// Deep dial fill & bright accent light per screensaver theme (mirrors --swiss-deep / --swiss-accent-light)
const SWISS_DIAL_COLORS = {
    agri: { lightDeep: '#2d5016', darkDeep: '#0d1b10', lightAccent: '#bbf7d0', darkAccent: '#4ade80' },
    zen: { lightDeep: '#4a573f', darkDeep: '#121811', lightAccent: '#dce6d3', darkAccent: '#8fa37e' },
    luxury: { lightDeep: '#6b4423', darkDeep: '#1a130c', lightAccent: '#f3e5ab', darkAccent: '#d4a574' },
    'red-dragon': { lightDeep: '#991b1b', darkDeep: '#1d0d0d', lightAccent: '#fecaca', darkAccent: '#f87171' },
    'cyber-neon': { lightDeep: '#581c87', darkDeep: '#160d1f', lightAccent: '#e9d5ff', darkAccent: '#c084fc' },
    ocean: { lightDeep: '#075985', darkDeep: '#0b1620', lightAccent: '#bae6fd', darkAccent: '#38bdf8' },
    'gold-luxury': { lightDeep: '#854d0e', darkDeep: '#1c150a', lightAccent: '#fef08a', darkAccent: '#facc15' },
};

const getStoredAvatarSrc = () => {
    try {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        const custom =
            (user?.username && localStorage.getItem(`user_avatar_${user.username}`)) ||
            (user?.id && localStorage.getItem(`user_avatar_${user.id}`)) ||
            localStorage.getItem('user_avatar') ||
            '';
        return custom || '/logo.png';
    } catch {
        return '/logo.png';
    }
};

const SwissClockScreensaver = memo(function SwissClockScreensaver({
    currentTime,
    hours,
    minutes,
    seconds,
    isPm,
    lunarData,
    formattedDate,
    shopName,
    burnInOffset,
    isLightSurface,
    activeTheme,
    accentMain,
    colorThemes,
    activeTimeout,
    activeTimeoutLabel,
    timeoutOptions,
    showTimeoutMenu,
    setShowTimeoutMenu,
    onThemeChange,
    onToggleSurface,
    onTimeoutSelect,
    onScreenClick,
    onClose,
}) {
    const dialTone = SWISS_DIAL_COLORS[activeTheme] || SWISS_DIAL_COLORS.agri;
    const avatarSrc = useMemo(() => getStoredAvatarSrc(), []);

    // Pure flat Swiss editorial palette (zero gradients, zero shadows, zero blur)
    const palette = isLightSurface
        ? {
              bg: '#f4f3ef',
              surface: '#ffffff',
              surfaceAlt: '#ebeae3',
              ink: '#111311',
              muted: '#5e635a',
              rule: '#d8d6ce',
              ruleStrong: '#b5b2a6',
              dialDeep: dialTone.lightDeep,
              dialAccentLight: dialTone.lightAccent,
              quarterTick: dialTone.lightDeep,
              secondPointer: '#dc2626',
          }
        : {
              bg: '#080b08',
              surface: '#101511',
              surfaceAlt: '#151c16',
              ink: '#edf5ec',
              muted: '#8b998a',
              rule: '#1c241d',
              ruleStrong: '#2c3a2e',
              dialDeep: dialTone.darkDeep,
              dialAccentLight: dialTone.darkAccent,
              quarterTick: dialTone.darkAccent,
              secondPointer: '#dc2626',
          };

    // Live Swiss railway vermilion second pointer orbiting r=151 track (exact Dashboard geometry)
    const secNum = currentTime.getSeconds();
    const secAngle = (secNum * 6 - 90) * (Math.PI / 180);
    const secDotX = 190 + Math.cos(secAngle) * 151;
    const secDotY = 190 + Math.sin(secAngle) * 151;
    const secTailX = 190 + Math.cos(secAngle) * 138;
    const secTailY = 190 + Math.sin(secAngle) * 138;

    // Live workday progress arc (06:00 -> 20:00, exact Dashboard geometry)
    const ringRadius = 136;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const mins = currentTime.getHours() * 60 + currentTime.getMinutes();
    const workdayRatio = Math.max(0.04, Math.min(1, (mins - 360) / (14 * 60)));
    const ringOffset = ringCircumference * (1 - workdayRatio);

    const shortDateStr = currentTime
        .toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })
        .toUpperCase();
    const shortLunarStr = `ÂL ${String(lunarData.day).padStart(2, '0')}/${String(lunarData.month).padStart(2, '0')}${lunarData.isLeap ? 'N' : ''}`;

    return (
        <div
            onClick={onScreenClick}
            style={{ backgroundColor: palette.bg, color: palette.ink }}
            className="swiss-flat-screensaver fixed inset-0 z-[99990] w-screen h-[100dvh] flex flex-col justify-between select-none overflow-hidden cursor-pointer"
        >
            {/* Subtle Architectural Swiss Grid Hairlines (0 GPU cost) */}
            <div className="pointer-events-none fixed inset-0">
                <div
                    className="absolute inset-x-0 top-1/2 h-px"
                    style={{ backgroundColor: palette.rule, opacity: 0.4 }}
                />
                <div
                    className="absolute inset-y-0 left-1/2 w-px"
                    style={{ backgroundColor: palette.rule, opacity: 0.4 }}
                />
            </div>

            {/* TOP SWISS EDITORIAL CONTROL BAR */}
            <header
                className="relative z-30 w-full shrink-0 px-4 sm:px-6 pt-4 sm:pt-5 flex items-center justify-between gap-3 pointer-events-auto"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Brand / Mode Tag */}
                <div
                    style={{
                        backgroundColor: palette.surface,
                        borderColor: palette.ruleStrong,
                    }}
                    className="hidden sm:flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border cursor-default"
                >
                    <span
                        className="w-2 h-2 shrink-0 swiss-circle"
                        style={{ backgroundColor: accentMain }}
                    />
                    <span className="text-[11px] font-black uppercase tracking-[0.16em]">
                        {shopName || 'LYANG POS'}
                    </span>
                    <span
                        className="h-3 w-px"
                        style={{ backgroundColor: palette.ruleStrong }}
                    />
                    <span
                        className="text-[10px] font-mono font-bold uppercase tracking-[0.14em]"
                        style={{ color: palette.muted }}
                    >
                        SWISS CHRONO
                    </span>
                </div>

                {/* Right Control Strip */}
                <div
                    style={{
                        backgroundColor: palette.surface,
                        borderColor: palette.ruleStrong,
                    }}
                    className="ml-auto flex items-center gap-2 sm:gap-2.5 px-3 sm:px-3.5 py-1.5 rounded-full border cursor-default"
                >
                    {/* Accent Color Swatches (solid fills so theme-flat never overrides them) */}
                    <div
                        className="hidden md:flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wider"
                        style={{ color: palette.muted }}
                    >
                        <Palette size={12} />
                        <span>Màu</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        {colorThemes.map((themeOpt) => {
                            const isSelected = activeTheme === themeOpt.id;
                            const swatchColor = isLightSurface ? themeOpt.lightColor : themeOpt.color;
                            return (
                                <button
                                    key={themeOpt.id}
                                    type="button"
                                    onClick={() => onThemeChange(themeOpt.id)}
                                    title={themeOpt.name}
                                    style={{
                                        backgroundColor: swatchColor,
                                        borderColor: isSelected ? palette.ink : 'transparent',
                                    }}
                                    className={cn(
                                        'swiss-circle h-4 border outline-none cursor-pointer flex items-center justify-center',
                                        isSelected ? 'w-6 opacity-100' : 'w-4 opacity-55 hover:opacity-95'
                                    )}
                                >
                                    {isSelected && (
                                        <Check size={10} strokeWidth={3.5} className="text-white" />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    <div
                        className="h-3.5 w-px"
                        style={{ backgroundColor: palette.ruleStrong }}
                    />

                    {/* Light / Dark Paper Toggle */}
                    <button
                        type="button"
                        onClick={onToggleSurface}
                        title={isLightSurface ? 'Chuyển nền tối (OLED)' : 'Chuyển nền giấy sáng Swiss'}
                        style={{
                            backgroundColor: palette.surfaceAlt,
                            borderColor: palette.rule,
                            color: palette.ink,
                        }}
                        className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer"
                    >
                        {isLightSurface ? <Moon size={13} /> : <Sun size={13} />}
                    </button>

                    {/* Idle Timeout Dropdown */}
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setShowTimeoutMenu((prev) => !prev)}
                            style={{
                                backgroundColor: palette.surfaceAlt,
                                borderColor: palette.rule,
                                color: palette.ink,
                            }}
                            className="flex items-center gap-1.5 px-3 h-7 rounded-full border text-[11px] font-mono font-bold cursor-pointer"
                            title="Thời gian tự động vào màn hình chờ"
                        >
                            <Timer
                                size={12}
                                style={{ color: activeTimeout > 0 ? accentMain : palette.muted }}
                            />
                            <span>{activeTimeoutLabel}</span>
                            <ChevronDown
                                size={11}
                                className={cn(showTimeoutMenu && 'rotate-180')}
                                style={{ color: palette.muted }}
                            />
                        </button>

                        <AnimatePresence>
                            {showTimeoutMenu && (
                                <m.div
                                    initial={{ opacity: 0, scale: 0.95, y: -6 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95, y: -6 }}
                                    transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
                                    style={{
                                        backgroundColor: palette.surface,
                                        borderColor: palette.ruleStrong,
                                        color: palette.ink,
                                    }}
                                    className="absolute top-full mt-2 right-0 min-w-[152px] p-1.5 rounded-2xl border z-50 flex flex-col gap-0.5"
                                >
                                <div
                                    style={{
                                        color: palette.muted,
                                        borderColor: palette.rule,
                                    }}
                                    className="px-2 py-1 text-[9px] font-mono font-black uppercase tracking-widest border-b mb-0.5"
                                >
                                    Tự động bật sau
                                </div>
                                {timeoutOptions.map((opt) => {
                                    const isSelected = activeTimeout === opt.value;
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => onTimeoutSelect(opt.value)}
                                            style={
                                                isSelected
                                                    ? {
                                                          backgroundColor: palette.surfaceAlt,
                                                          color: palette.ink,
                                                      }
                                                    : { color: palette.muted }
                                            }
                                            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold cursor-pointer text-left"
                                        >
                                            <span>{opt.label}</span>
                                            {isSelected && (
                                                <Check size={12} style={{ color: accentMain }} />
                                            )}
                                        </button>
                                    );
                                })}
                                </m.div>
                            )}
                        </AnimatePresence>
                    </div>

                    <div
                        className="h-3.5 w-px"
                        style={{ backgroundColor: palette.ruleStrong }}
                    />

                    {/* Close Button */}
                    <button
                        type="button"
                        onClick={onClose}
                        title="Đóng màn hình chờ (ESC / F7)"
                        style={{
                            backgroundColor: palette.surfaceAlt,
                            borderColor: palette.rule,
                            color: palette.ink,
                        }}
                        className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer"
                    >
                        <X size={14} strokeWidth={2.5} />
                    </button>
                </div>
            </header>

            {/* CENTER STAGE: DASHBOARD-IDENTICAL SWISS INSTRUMENT ORB */}
            <main
                className="relative z-20 flex-1 w-full flex flex-col items-center justify-center px-6"
                style={{
                    transform: `translate3d(${burnInOffset.x}px, ${burnInOffset.y}px, 0)`,
                }}
            >
                {/* Swiss Instrument Orb with 4 Blueprint Registration Marks */}
                <div className="relative flex items-center justify-center">
                    <span
                        className="hidden sm:block absolute -top-2 -left-2 text-xs font-mono leading-none"
                        style={{ color: palette.ruleStrong }}
                    >
                        +
                    </span>
                    <span
                        className="hidden sm:block absolute -top-2 -right-2 text-xs font-mono leading-none"
                        style={{ color: palette.ruleStrong }}
                    >
                        +
                    </span>
                    <span
                        className="hidden sm:block absolute -bottom-2 -left-2 text-xs font-mono leading-none"
                        style={{ color: palette.ruleStrong }}
                    >
                        +
                    </span>
                    <span
                        className="hidden sm:block absolute -bottom-2 -right-2 text-xs font-mono leading-none"
                        style={{ color: palette.ruleStrong }}
                    >
                        +
                    </span>

                    <svg
                        viewBox="0 0 380 380"
                        className="w-[min(340px,56vh)] h-[min(340px,56vh)] sm:w-[min(480px,64vh)] sm:h-[min(480px,64vh)] lg:w-[min(540px,68vh)] lg:h-[min(540px,68vh)] pointer-events-none"
                        aria-label={`Đồng hồ Thụy Sĩ ${hours}:${minutes}:${seconds}`}
                    >
                        {/* Outer Tonal Ring */}
                        <circle
                            cx="190"
                            cy="190"
                            r="184"
                            fill={palette.surfaceAlt}
                            stroke={palette.ruleStrong}
                            strokeWidth="1"
                        />

                        {/* 60 Precision Watch Bezel Ticks */}
                        {BEZEL_TICKS.map((t) => (
                            <line
                                key={t.i}
                                x1={t.x1}
                                y1={t.y1}
                                x2={t.x2}
                                y2={t.y2}
                                stroke={
                                    t.isQuarter
                                        ? palette.quarterTick
                                        : t.isMajor
                                            ? palette.muted
                                            : palette.ruleStrong
                                }
                                strokeWidth={t.isQuarter ? 2.4 : t.isMajor ? 1.4 : 0.9}
                            />
                        ))}

                        {/* Seconds Precision Track */}
                        <circle
                            cx="190"
                            cy="190"
                            r="151"
                            fill="none"
                            stroke={palette.ruleStrong}
                            strokeWidth="0.75"
                            strokeDasharray="2 4"
                        />

                        {/* Iconic Swiss Railway Vermilion Second Pointer */}
                        <line
                            x1={secTailX}
                            y1={secTailY}
                            x2={secDotX}
                            y2={secDotY}
                            stroke={palette.secondPointer}
                            strokeWidth="1.8"
                        />
                        <circle cx={secDotX} cy={secDotY} r="4.2" fill={palette.secondPointer} />

                        {/* Deep Theme-Synced Chronometer Dial Face */}
                        <circle
                            cx="190"
                            cy="190"
                            r="142"
                            fill={palette.dialDeep}
                        />

                        {/* Live Workday Progress Arc */}
                        <circle
                            cx="190"
                            cy="190"
                            r={ringRadius}
                            fill="none"
                            stroke="rgba(255,255,255,0.12)"
                            strokeWidth="4"
                        />
                        <circle
                            cx="190"
                            cy="190"
                            r={ringRadius}
                            fill="none"
                            stroke={palette.dialAccentLight}
                            strokeWidth="4"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringOffset}
                            transform="rotate(-90 190 190)"
                        />

                        {/* Fine Concentric Inner Architectural Rings */}
                        <circle
                            cx="190"
                            cy="190"
                            r="124"
                            fill="none"
                            stroke="rgba(255,255,255,0.12)"
                            strokeWidth="0.75"
                        />
                        <circle
                            cx="190"
                            cy="190"
                            r="94"
                            fill="none"
                            stroke="rgba(255,255,255,0.06)"
                            strokeWidth="0.75"
                            strokeDasharray="2 6"
                        />
                    </svg>

                    {/* Center Dial Readout (matches SwissInstrumentOrb proportions) */}
                    <div className="swiss-circle absolute w-[74%] h-[74%] flex flex-col items-center justify-center gap-3 sm:gap-4 px-6 text-center text-white">
                        {/* 12 O'Clock: Store Crest + Short Date/Lunar */}
                        <div className="flex flex-col items-center gap-2">
                            <div
                                style={{ borderColor: palette.dialAccentLight }}
                                className="swiss-circle w-11 h-11 sm:w-14 sm:h-14 overflow-hidden border bg-white/10 flex items-center justify-center shrink-0"
                            >
                                <img
                                    src={avatarSrc}
                                    alt={shopName || 'LyangPOS'}
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                        e.currentTarget.onerror = null;
                                        e.currentTarget.src = '/logo.png';
                                    }}
                                />
                            </div>
                            <div className="text-[11px] sm:text-xs font-black tracking-[0.14em] text-white/75 uppercase">
                                {shortDateStr}{' '}
                                <span style={{ color: palette.dialAccentLight }} className="mx-0.5">
                                    •
                                </span>{' '}
                                {shortLunarStr}
                            </div>
                        </div>

                        {/* Center Oversized Precision Clock */}
                        <div className="flex flex-col items-center justify-center gap-1.5">
                            <div className="flex items-baseline justify-center leading-none">
                                <span className="text-[clamp(44px,9.5vh,84px)] font-black tracking-[-0.04em] text-white tabular-nums">
                                    {hours}
                                </span>
                                <span
                                    style={{ color: palette.dialAccentLight }}
                                    className="text-[clamp(36px,7.5vh,66px)] font-black mx-0.5 leading-none"
                                >
                                    :
                                </span>
                                <span className="text-[clamp(44px,9.5vh,84px)] font-black tracking-[-0.04em] text-white tabular-nums">
                                    {minutes}
                                </span>
                            </div>

                            <div className="flex items-center gap-2 text-xs sm:text-sm font-black tracking-[0.14em] uppercase text-white/75">
                                <span
                                    style={{ color: palette.dialAccentLight }}
                                    className="tabular-nums"
                                >
                                    {seconds}S
                                </span>
                                <span className="opacity-30">/</span>
                                <span>{isPm ? 'PM' : 'AM'}</span>
                            </div>
                        </div>

                        {/* 6 O'Clock: Shop Name */}
                        <div className="text-[10px] sm:text-[11px] font-mono font-bold tracking-[0.2em] uppercase text-white/55 truncate max-w-[80%]">
                            {shopName || 'LYANG POS'}
                        </div>
                    </div>
                </div>

                {/* Minimal Swiss Editorial Date & Lunar Strip Below Orb */}
                <div className="mt-6 sm:mt-8 flex flex-col items-center gap-2 text-center">
                    <p
                        className="text-sm sm:text-base font-extrabold tracking-tight"
                        style={{ color: palette.ink }}
                    >
                        {formattedDate}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                        <span
                            style={{
                                backgroundColor: palette.surface,
                                borderColor: palette.ruleStrong,
                                color: palette.ink,
                            }}
                            className="px-3.5 py-1 rounded-full border text-[11px] sm:text-xs font-mono font-bold"
                        >
                            ÂM LỊCH {String(lunarData.day).padStart(2, '0')}/
                            {String(lunarData.month).padStart(2, '0')}
                            {lunarData.isLeap ? ' (NHUẬN)' : ''} · NĂM {lunarData.yearGanZhi}
                        </span>
                        {lunarData.dayGanZhi && (
                            <span
                                style={{
                                    backgroundColor: palette.surface,
                                    borderColor: palette.ruleStrong,
                                    color: palette.muted,
                                }}
                                className="px-3.5 py-1 rounded-full border text-[11px] sm:text-xs font-mono font-bold"
                            >
                                NGÀY {lunarData.dayGanZhi}
                            </span>
                        )}
                    </div>
                </div>
            </main>

            {/* BOTTOM ARCHITECTURAL STATUS FOOTER */}
            <footer
                style={{
                    borderColor: palette.rule,
                    color: palette.muted,
                }}
                className="relative z-20 w-full shrink-0 px-5 sm:px-8 py-3 border-t flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-[0.16em] pointer-events-none"
            >
                <span>CHẠM HOẶC NHẤN PHÍM BẤT KỲ ĐỂ MỞ LẠI</span>
                <span className="hidden sm:inline">
                    F7 / ESC · TỰ ĐỘNG: {activeTimeoutLabel}
                </span>
            </footer>
        </div>
    );
});

export default SwissClockScreensaver;
