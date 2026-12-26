import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { Palette, X, Timer, ChevronDown, Check, Moon, Sun, Leaf } from 'lucide-react';
import { Lunar } from 'lunar-javascript';
import { cn } from '../../lib/utils';
import { useFlatTheme } from '../../utils/cardGlassStyle';
import Portal from './Portal';
import SwissClockScreensaver from './SwissClockScreensaver';

// Vietnamese translations for GanZhi (Can Chi)
const CAN_MAP = {
    '甲': 'Giáp', '乙': 'Ất', '丙': 'Bính', '丁': 'Đinh', '戊': 'Mậu',
    '己': 'Kỷ', '庚': 'Canh', '辛': 'Tân', '壬': 'Nhâm', '癸': 'Quý'
};

const CHI_MAP = {
    '子': 'Tý', '丑': 'Sửu', '寅': 'Dần', '卯': 'Mão', '辰': 'Thìn', '巳': 'Tỵ',
    '午': 'Ngọ', '未': 'Mùi', '申': 'Thân', '酉': 'Dậu', '戌': 'Tuất', '亥': 'Hợi'
};

const translateGanZhi = (gzStr) => {
    if (!gzStr || typeof gzStr !== 'string') return '';
    return gzStr.split('').map(ch => CAN_MAP[ch] || CHI_MAP[ch] || ch).join(' ');
};

const hexToRgba = (hex, alpha = 1) => {
    if (!hex || typeof hex !== 'string') return `rgba(45, 80, 22, ${alpha})`;
    let c = hex.trim().replace('#', '');
    if (c.length === 3) c = c.split('').map(x => x + x).join('');
    if (c.length !== 6) return `rgba(45, 80, 22, ${alpha})`;
    const num = parseInt(c, 16);
    return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
};

// Curated Minimal Botanical & Accent Color Themes for Standby Screensaver
export const SCREENSAVER_COLOR_THEMES = [
    { id: 'agri', name: 'Botanical Xanh Lá', color: '#4ade80', lightColor: '#2d5016', secondary: '#d4a574' },
    { id: 'zen', name: 'Zen Mộc Nhiên', color: '#8fa37e', lightColor: '#5c6b4e', secondary: '#de8c5a' },
    { id: 'luxury', name: 'Espresso Hoàng Gia', color: '#d4a574', lightColor: '#8b5a2b', secondary: '#f3e5ab' },
    { id: 'red-dragon', name: 'Hồng Phát Đỏ', color: '#f87171', lightColor: '#dc2626', secondary: '#f59e0b' },
    { id: 'cyber-neon', name: 'Tím Tinh Vân', color: '#c084fc', lightColor: '#7e22ce', secondary: '#38bdf8' },
    { id: 'ocean', name: 'Đại Dương Lam', color: '#38bdf8', lightColor: '#0284c7', secondary: '#818cf8' },
    { id: 'gold-luxury', name: 'Hoàng Kim Cát Tường', color: '#facc15', lightColor: '#b45309', secondary: '#fb923c' }
];

// Idle Timeout Options in Seconds
const TIMEOUT_OPTIONS = [
    { label: 'Tắt tự động', value: 0 },
    { label: '1 phút', value: 60 },
    { label: '2 phút', value: 120 },
    { label: '3 phút', value: 180 },
    { label: '5 phút', value: 300 },
    { label: '10 phút', value: 600 },
    { label: '15 phút', value: 900 }
];

export default function StandbyScreensaver({
    isOpen,
    onClose,
    theme = 'agri',
    shopName = 'Lyang POS',
    onThemeSelect
}) {
    const isFlatTheme = useFlatTheme();
    const [currentTime, setCurrentTime] = useState(new Date());

    // Configurable Screensaver Theme Color
    const [activeTheme, setActiveTheme] = useState(() => {
        return localStorage.getItem('pos_screensaver_theme') || theme || 'agri';
    });

    // Configurable Surface Mode (dark OLED default vs airy botanical light)
    const [surfaceMode, setSurfaceMode] = useState(() => {
        return localStorage.getItem('pos_screensaver_surface') || 'dark';
    });

    // Configurable Idle Timeout
    const [activeTimeout, setActiveTimeout] = useState(() => {
        const saved = localStorage.getItem('pos_welcome_screensaver_timeout');
        return saved !== null ? parseInt(saved, 10) : 300;
    });
    const [showTimeoutMenu, setShowTimeoutMenu] = useState(false);

    useEffect(() => {
        const saved = localStorage.getItem('pos_screensaver_theme');
        if (saved) {
            setActiveTheme(saved);
        } else if (theme) {
            setActiveTheme(theme);
        }
    }, [theme, isOpen]);

    useEffect(() => {
        const saved = localStorage.getItem('pos_welcome_screensaver_timeout');
        if (saved !== null) {
            setActiveTimeout(parseInt(saved, 10));
        }
    }, [isOpen]);

    const handleThemeChange = (newTheme) => {
        setActiveTheme(newTheme);
        localStorage.setItem('pos_screensaver_theme', newTheme);
        if (onThemeSelect) onThemeSelect(newTheme);
    };

    const toggleSurfaceMode = () => {
        const next = surfaceMode === 'dark' ? 'light' : 'dark';
        setSurfaceMode(next);
        try { localStorage.setItem('pos_screensaver_surface', next); } catch {}
    };

    const handleTimeoutSelect = (val) => {
        setActiveTimeout(val);
        localStorage.setItem('pos_welcome_screensaver_timeout', String(val));
        window.dispatchEvent(new CustomEvent('pos_screensaver_timeout_changed', { detail: val }));
        setShowTimeoutMenu(false);
    };

    const [burnInOffset, setBurnInOffset] = useState({ x: 0, y: 0 });
    const openTimestampRef = useRef(0);

    // Track open timestamp to prevent immediate close / opening flicker
    useEffect(() => {
        if (isOpen) {
            openTimestampRef.current = Date.now();
            setShowTimeoutMenu(false);
        }
    }, [isOpen]);

    // Live Clock (Second-based)
    useEffect(() => {
        if (!isOpen) return;
        setCurrentTime(new Date());
        const clockInterval = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        return () => clearInterval(clockInterval);
    }, [isOpen]);

    // Anti-Burn-In Protection (subtle pixel drift every 30 seconds)
    useEffect(() => {
        if (!isOpen) return;
        const driftInterval = setInterval(() => {
            const dx = Math.floor(Math.random() * 36) - 18;
            const dy = Math.floor(Math.random() * 26) - 13;
            setBurnInOffset({ x: dx, y: dy });
        }, 30000);
        return () => clearInterval(driftInterval);
    }, [isOpen]);

    const handleScreenClick = useCallback(() => {
        if (showTimeoutMenu) {
            setShowTimeoutMenu(false);
            return;
        }
        if (Date.now() - openTimestampRef.current < 350) return;
        onClose();
    }, [showTimeoutMenu, onClose]);

    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e) => {
            if (Date.now() - openTimestampRef.current < 350) return;

            if (showTimeoutMenu && e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setShowTimeoutMenu(false);
                return;
            }

            if (e.key === 'F7' || e.keyCode === 118 || e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onClose();
                return;
            }
            onClose();
        };

        window.addEventListener('keydown', handleKeyDown, true);
        return () => {
            window.removeEventListener('keydown', handleKeyDown, true);
        };
    }, [isOpen, showTimeoutMenu, onClose]);

    // Lunar & Solar calculations
    const lunarData = useMemo(() => {
        try {
            const l = Lunar.fromDate(currentTime);
            return {
                day: l.getDay(),
                month: Math.abs(l.getMonth()),
                yearGanZhi: translateGanZhi(l.getYearInGanZhi()),
                monthGanZhi: translateGanZhi(l.getMonthInGanZhi()),
                dayGanZhi: translateGanZhi(l.getDayInGanZhi()),
                isLeap: l.getMonth() < 0
            };
        } catch (e) {
            return {
                day: currentTime.getDate(),
                month: currentTime.getMonth() + 1,
                yearGanZhi: 'Bính Ngọ',
                monthGanZhi: '',
                dayGanZhi: '',
                isLeap: false
            };
        }
    }, [currentTime]);

    const formatFullDateVN = (date) => {
        const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
        const dayName = days[date.getDay()];
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${dayName}, ${day} tháng ${month}, ${year}`;
    };

    const hours = String(currentTime.getHours()).padStart(2, '0');
    const minutes = String(currentTime.getMinutes()).padStart(2, '0');
    const seconds = String(currentTime.getSeconds()).padStart(2, '0');
    const isPm = currentTime.getHours() >= 12;

    const currentThemeObj = useMemo(
        () => SCREENSAVER_COLOR_THEMES.find((t) => t.id === activeTheme) || SCREENSAVER_COLOR_THEMES[0],
        [activeTheme]
    );

    const isLightSurface = surfaceMode === 'light';
    const accentMain = isLightSurface ? currentThemeObj.lightColor : currentThemeObj.color;
    const accentSec = currentThemeObj.secondary;

    const activeTimeoutLabel = useMemo(() => {
        const found = TIMEOUT_OPTIONS.find(o => o.value === activeTimeout);
        return found ? found.label : `${Math.round(activeTimeout / 60)} phút`;
    }, [activeTimeout]);

    const backdropGradient = isLightSurface
        ? `radial-gradient(circle at 0% 0%, ${hexToRgba(accentMain, 0.16)} 0%, transparent 48%), radial-gradient(circle at 100% 100%, ${hexToRgba(accentSec, 0.24)} 0%, transparent 52%)`
        : `radial-gradient(circle at 0% 0%, ${hexToRgba(accentMain, 0.16)} 0%, transparent 48%), radial-gradient(circle at 100% 100%, ${hexToRgba(accentSec, 0.14)} 0%, transparent 52%)`;

    const capsuleCardBg = isLightSurface
        ? `radial-gradient(circle at 0% 0%, ${hexToRgba(accentMain, 0.1)} 0%, transparent 60%), radial-gradient(circle at 100% 100%, ${hexToRgba(accentSec, 0.14)} 0%, transparent 60%)`
        : `radial-gradient(circle at 0% 0%, ${hexToRgba(accentMain, 0.14)} 0%, transparent 60%), radial-gradient(circle at 100% 100%, ${hexToRgba(accentSec, 0.12)} 0%, transparent 60%)`;

    if (isFlatTheme) {
        return (
            <Portal>
                <AnimatePresence>
                    {isOpen && (
                        <m.div
                            key="swiss-flat-screensaver-motion"
                            initial={{ opacity: 0, scale: 0.985 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{
                                opacity: 0,
                                scale: 1.015,
                                transition: { duration: 0.24, ease: [0.32, 0.72, 0, 1] }
                            }}
                            transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
                            className="fixed inset-0 z-[99990]"
                        >
                            <SwissClockScreensaver
                                currentTime={currentTime}
                                hours={hours}
                                minutes={minutes}
                                seconds={seconds}
                                isPm={isPm}
                                lunarData={lunarData}
                                formattedDate={formatFullDateVN(currentTime)}
                                shopName={shopName}
                                burnInOffset={burnInOffset}
                                isLightSurface={isLightSurface}
                                activeTheme={activeTheme}
                                accentMain={accentMain}
                                colorThemes={SCREENSAVER_COLOR_THEMES}
                                activeTimeout={activeTimeout}
                                activeTimeoutLabel={activeTimeoutLabel}
                                timeoutOptions={TIMEOUT_OPTIONS}
                                showTimeoutMenu={showTimeoutMenu}
                                setShowTimeoutMenu={setShowTimeoutMenu}
                                onThemeChange={handleThemeChange}
                                onToggleSurface={toggleSurfaceMode}
                                onTimeoutSelect={handleTimeoutSelect}
                                onScreenClick={handleScreenClick}
                                onClose={onClose}
                            />
                        </m.div>
                    )}
                </AnimatePresence>
            </Portal>
        );
    }

    return (
        <Portal>
        <AnimatePresence>
            {isOpen && (
                <m.div
                    key="global-standby-screensaver"
                    initial={{ opacity: 0, scale: 0.985 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{
                        opacity: 0,
                        scale: 1.02,
                        transition: { duration: 0.28, ease: [0.32, 0.72, 0, 1] }
                    }}
                    transition={{ duration: 0.34, ease: [0.32, 0.72, 0, 1] }}
                    onClick={handleScreenClick}
                    className={cn(
                        "manga-screensaver fixed inset-0 z-[99990] w-screen h-[100dvh] flex flex-col justify-between items-center select-none overflow-hidden cursor-pointer transition-colors duration-500",
                        isLightSurface ? "bg-[#f6f7f5] text-slate-900" : "bg-[#060b07] text-slate-100"
                    )}
                    style={{ backgroundImage: backdropGradient }}
                >
                    {/* Subtle Botanical Micro-Dot Texture */}
                    <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                            opacity: isLightSurface ? 0.08 : 0.05,
                            backgroundImage: `radial-gradient(${accentMain} 1.2px, transparent 1.2px)`,
                            backgroundSize: '36px 36px'
                        }}
                    />

                    {/* TOP FLOATING BOTANICAL CAPSULE */}
                    <header className="w-full shrink-0 pt-6 sm:pt-7 px-4 flex justify-center z-30 pointer-events-auto">
                        <div
                            onClick={(e) => e.stopPropagation()}
                            style={{ backgroundImage: capsuleCardBg }}
                            className={cn(
                                "px-3.5 py-2 rounded-full border shadow-xl flex items-center gap-2.5 sm:gap-3 transition-all duration-300 cursor-default",
                                isLightSurface
                                    ? "bg-white/90 border-[#2d5016]/15 shadow-[0_10px_28px_-12px_rgba(45,80,22,0.18)]"
                                    : "bg-[#0e1510]/90 border-white/12 shadow-[0_14px_36px_-10px_rgba(0,0,0,0.75)]"
                            )}
                        >
                            {/* Color Theme Dots */}
                            <div className={cn(
                                "flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider pl-1",
                                isLightSurface ? "text-slate-500" : "text-white/60"
                            )}>
                                <Palette size={13} />
                                <span className="hidden sm:inline">Màu sắc</span>
                            </div>
                            <div className={cn("h-3.5 w-px", isLightSurface ? "bg-slate-200" : "bg-white/15")} />
                            <div className="flex items-center gap-1.5">
                                {SCREENSAVER_COLOR_THEMES.map((themeOpt) => {
                                    const isSelected = activeTheme === themeOpt.id;
                                    return (
                                        <button
                                            key={themeOpt.id}
                                            type="button"
                                            onClick={() => handleThemeChange(themeOpt.id)}
                                            title={themeOpt.name}
                                            className={cn(
                                                "h-5 rounded-full border-0 outline-none transition-all duration-300 cursor-pointer relative flex items-center justify-center cursor-color-btn",
                                                isSelected
                                                    ? "w-8 opacity-100 scale-105"
                                                    : "w-5 opacity-45 hover:opacity-85 hover:scale-110"
                                            )}
                                            style={{
                                                background: `linear-gradient(135deg, ${themeOpt.color} 0%, ${themeOpt.secondary} 100%)`,
                                                boxShadow: isSelected
                                                    ? `0 4px 14px -2px ${hexToRgba(themeOpt.color, 0.75)}, inset 0 1px 1px rgba(255,255,255,0.45)`
                                                    : 'none',
                                            }}
                                        >
                                            {isSelected && (
                                                <Check size={11} strokeWidth={3.5} className="text-white drop-shadow-sm" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className={cn("h-3.5 w-px", isLightSurface ? "bg-slate-200" : "bg-white/15")} />

                            {/* Light / Dark Surface Toggle */}
                            <button
                                type="button"
                                onClick={toggleSurfaceMode}
                                title={isLightSurface ? 'Chuyển nền tối dịu mắt (OLED)' : 'Chuyển nền sáng Botanical'}
                                className={cn(
                                    "w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-90",
                                    isLightSurface
                                        ? "bg-[#f6f7f5] hover:bg-slate-200/70 text-slate-600"
                                        : "bg-white/8 hover:bg-white/15 text-amber-300"
                                )}
                            >
                                {isLightSurface ? <Moon size={13} /> : <Sun size={13} />}
                            </button>

                            {/* Idle Timeout Selector Dropdown */}
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setShowTimeoutMenu(prev => !prev)}
                                    className={cn(
                                        "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer border",
                                        isLightSurface
                                            ? "bg-[#f6f7f5] hover:bg-slate-200/60 text-slate-700 border-slate-200/80"
                                            : "bg-white/8 hover:bg-white/14 text-white/90 border-white/12"
                                    )}
                                    title="Thời gian tự động vào màn hình chờ khi không hoạt động"
                                >
                                    <Timer size={12} style={{ color: activeTimeout > 0 ? accentMain : undefined }} className={activeTimeout <= 0 ? 'opacity-40' : ''} />
                                    <span>{activeTimeoutLabel}</span>
                                    <ChevronDown size={11} className={cn("transition-transform duration-200 opacity-60", showTimeoutMenu && "rotate-180")} />
                                </button>

                                <AnimatePresence>
                                    {showTimeoutMenu && (
                                        <m.div
                                            initial={{ opacity: 0, scale: 0.95, y: -6 }}
                                            animate={{ opacity: 1, scale: 1, y: 0 }}
                                            exit={{ opacity: 0, scale: 0.95, y: -6 }}
                                            transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
                                            style={{ backgroundImage: capsuleCardBg }}
                                            className={cn(
                                                "absolute top-full mt-2.5 left-1/2 -translate-x-1/2 min-w-[148px] p-1.5 rounded-2xl border shadow-2xl z-50 flex flex-col gap-0.5",
                                                isLightSurface
                                                    ? "bg-white border-[#2d5016]/15 text-slate-800"
                                                    : "bg-[#0d140f] border-white/15 text-white"
                                            )}
                                        >
                                            <div className={cn(
                                                "px-2.5 py-1 text-[9px] font-black uppercase tracking-widest border-b mb-1",
                                                isLightSurface ? "text-slate-400 border-slate-100" : "text-white/40 border-white/10"
                                            )}>
                                                Tự động bật sau
                                            </div>
                                            {TIMEOUT_OPTIONS.map((opt) => {
                                                const isSelected = activeTimeout === opt.value;
                                                return (
                                                    <button
                                                        key={opt.value}
                                                        type="button"
                                                        onClick={() => handleTimeoutSelect(opt.value)}
                                                        className={cn(
                                                            "w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left",
                                                            isSelected
                                                                ? isLightSurface
                                                                    ? "bg-[#2d5016]/10 text-[#2d5016] font-bold"
                                                                    : "bg-white/15 text-white font-bold"
                                                                : isLightSurface
                                                                    ? "text-slate-600 hover:bg-slate-100"
                                                                    : "text-white/70 hover:bg-white/10 hover:text-white"
                                                        )}
                                                    >
                                                        <span>{opt.label}</span>
                                                        {isSelected && <Check size={12} style={{ color: accentMain }} />}
                                                    </button>
                                                );
                                            })}
                                        </m.div>
                                    )}
                                </AnimatePresence>
                            </div>

                            <div className={cn("h-3.5 w-px", isLightSurface ? "bg-slate-200" : "bg-white/15")} />

                            {/* Close Button */}
                            <button
                                type="button"
                                onClick={onClose}
                                title="Đóng màn hình chờ (ESC / F7)"
                                className={cn(
                                    "w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-90",
                                    isLightSurface
                                        ? "text-slate-500 hover:text-rose-500 hover:bg-rose-50"
                                        : "text-white/60 hover:text-white hover:bg-white/15"
                                )}
                            >
                                <X size={14} strokeWidth={2.5} />
                            </button>
                        </div>
                    </header>

                    {/* CENTER CLOCK STAGE — Editorial Botanical Minimalism */}
                    <main
                        className="flex-1 w-full flex flex-col items-center justify-center relative z-20 px-6 transition-transform duration-1000"
                        style={{
                            transform: `translate3d(${burnInOffset.x}px, ${burnInOffset.y}px, 0)`
                        }}
                    >
                        <div className="text-center flex flex-col items-center max-w-4xl">
                            {/* Subtle Store Identity Pill */}
                            <div
                                style={{
                                    backgroundColor: hexToRgba(accentMain, isLightSurface ? 0.1 : 0.14),
                                    borderColor: hexToRgba(accentMain, isLightSurface ? 0.22 : 0.28),
                                    color: accentMain
                                }}
                                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-[11px] font-black uppercase tracking-[0.18em] mb-6"
                            >
                                <Leaf size={13} />
                                <span>{shopName || 'LyangPOS'}</span>
                            </div>

                            {/* Oversized Precision Digital Clock */}
                            <div className="relative flex items-baseline justify-center tracking-tighter select-none tabular-nums">
                                <span
                                    style={{
                                        backgroundImage: `linear-gradient(155deg, ${accentMain} 0%, ${isLightSurface ? '#1e293b' : '#ffffff'} 55%, ${accentSec} 100%)`,
                                    }}
                                    className="text-[5.5rem] sm:text-[10.5rem] md:text-[13rem] font-black leading-[0.95] bg-clip-text text-transparent font-mono"
                                >
                                    {hours}
                                    <span className="opacity-70 mx-0.5">:</span>
                                    {minutes}
                                </span>
                                <div className="flex flex-col ml-3 sm:ml-6 text-left">
                                    <span className={cn(
                                        "text-2xl sm:text-4xl md:text-5xl font-mono font-bold leading-none tabular-nums",
                                        isLightSurface ? "text-slate-400" : "text-white/45"
                                    )}>
                                        :{seconds}
                                    </span>
                                    <span
                                        style={{
                                            backgroundColor: hexToRgba(accentSec, isLightSurface ? 0.18 : 0.16),
                                            color: isLightSurface ? accentMain : accentSec,
                                        }}
                                        className="mt-2.5 px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-black uppercase tracking-widest text-center"
                                    >
                                        {isPm ? 'PM' : 'AM'}
                                    </span>
                                </div>
                            </div>

                            {/* Solar Date & Lunar Capsule Strip */}
                            <div className="mt-6 sm:mt-8 flex flex-col items-center gap-3">
                                <p className={cn(
                                    "text-lg sm:text-2xl font-extrabold tracking-tight",
                                    isLightSurface ? "text-slate-800" : "text-white/90"
                                )}>
                                    {formatFullDateVN(currentTime)}
                                </p>

                                <div className="flex flex-wrap items-center justify-center gap-2">
                                    <span
                                        style={{
                                            backgroundImage: capsuleCardBg,
                                            borderColor: hexToRgba(accentMain, isLightSurface ? 0.2 : 0.25),
                                        }}
                                        className={cn(
                                            "px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold border inline-flex items-center gap-2",
                                            isLightSurface
                                                ? "bg-white/85 text-slate-700"
                                                : "bg-[#0e1510]/85 text-white/85"
                                        )}
                                    >
                                        <Moon size={14} style={{ color: accentSec }} className="shrink-0" />
                                        <span>
                                            Âm lịch: <b>{String(lunarData.day).padStart(2, '0')}/{String(lunarData.month).padStart(2, '0')}</b>
                                            {lunarData.isLeap ? ' (Nhuận)' : ''} · Năm <b>{lunarData.yearGanZhi}</b>
                                        </span>
                                    </span>
                                    {lunarData.dayGanZhi && (
                                        <span className={cn(
                                            "px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold border",
                                            isLightSurface
                                                ? "bg-white/75 border-slate-200/80 text-slate-600"
                                                : "bg-white/[0.05] border-white/10 text-white/70"
                                        )}>
                                            Ngày {lunarData.dayGanZhi}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    </main>

                    {/* Bottom balance spacer */}
                    <div className="h-6 sm:h-8 shrink-0 pointer-events-none" />
                </m.div>
            )}
        </AnimatePresence>
        </Portal>
    );
}
