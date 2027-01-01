import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { X, Timer, Check, Moon, Sun, Leaf, Clock } from 'lucide-react';
import { Lunar } from 'lunar-javascript';
import { cn } from '../../lib/utils';
import Portal from './Portal';
import LuxuryMechanicalClock from './LuxuryMechanicalClock';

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
    { label: 'Tắt tự động', short: 'Tắt', value: 0 },
    { label: '1 phút', short: '1p', value: 60 },
    { label: '2 phút', short: '2p', value: 120 },
    { label: '3 phút', short: '3p', value: 180 },
    { label: '5 phút', short: '5p', value: 300 },
    { label: '10 phút', short: '10p', value: 600 },
    { label: '15 phút', short: '15p', value: 900 }
];

export default function StandbyScreensaver({
    isOpen,
    onClose,
    theme = 'agri',
    shopName = 'Lyang POS',
    onThemeSelect
}) {
    const [currentTime, setCurrentTime] = useState(new Date());

    // Configurable Screensaver Theme Color
    const [activeTheme, setActiveTheme] = useState(() => {
        return localStorage.getItem('pos_screensaver_theme') || theme || 'agri';
    });

    // Configurable Surface Mode (dark OLED default vs airy botanical light)
    const [surfaceMode, setSurfaceMode] = useState(() => {
        return localStorage.getItem('pos_screensaver_surface') || 'dark';
    });

    // Configurable Clock Style ('digital' | 'mechanical')
    const [clockMode, setClockMode] = useState(() => {
        return localStorage.getItem('pos_screensaver_clock_mode') || 'digital';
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

    const handleClockModeChange = (mode) => {
        setClockMode(mode);
        try { localStorage.setItem('pos_screensaver_clock_mode', mode); } catch {}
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

    // Live Clock (1s for Digital; 15s for serene 2-hand Mechanical mode -> 0% CPU/GPU)
    useEffect(() => {
        if (!isOpen) return;
        setCurrentTime(new Date());
        const clockInterval = setInterval(() => {
            setCurrentTime(new Date());
        }, clockMode === 'mechanical' ? 15000 : 1000);
        return () => clearInterval(clockInterval);
    }, [isOpen, clockMode]);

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

    const activeTimeoutShort = useMemo(() => {
        const found = TIMEOUT_OPTIONS.find(o => o.value === activeTimeout);
        return found ? found.short : `${Math.round(activeTimeout / 60)}p`;
    }, [activeTimeout]);

    const backdropGradient = isLightSurface
        ? `radial-gradient(circle at 0% 0%, ${hexToRgba(accentMain, 0.14)} 0%, transparent 48%), radial-gradient(circle at 100% 100%, ${hexToRgba(accentSec, 0.22)} 0%, transparent 52%)`
        : `radial-gradient(circle at 0% 0%, ${hexToRgba(accentMain, 0.14)} 0%, transparent 48%), radial-gradient(circle at 100% 100%, ${hexToRgba(accentSec, 0.12)} 0%, transparent 52%)`;

    const capsuleCardBg = isLightSurface
        ? `radial-gradient(circle at 0% 0%, ${hexToRgba(accentMain, 0.08)} 0%, transparent 60%), radial-gradient(circle at 100% 100%, ${hexToRgba(accentSec, 0.12)} 0%, transparent 60%)`
        : `radial-gradient(circle at 0% 0%, ${hexToRgba(accentMain, 0.12)} 0%, transparent 60%), radial-gradient(circle at 100% 100%, ${hexToRgba(accentSec, 0.10)} 0%, transparent 60%)`;

    const flipTileStyle = {
        backgroundImage: isLightSurface
            ? `linear-gradient(180deg, #ffffff 0%, #f6f3ec 49.5%, #ebe6da 50.5%, #f9f7f2 100%)`
            : `linear-gradient(180deg, #151c17 0%, #0d130f 49.5%, #070b08 50.5%, #111813 100%)`,
        borderColor: hexToRgba(accentMain, isLightSurface ? 0.18 : 0.22),
        boxShadow: isLightSurface
            ? `0 22px 44px -18px ${hexToRgba(accentMain, 0.22)}, inset 0 1px 0 rgba(255,255,255,0.95)`
            : `0 24px 52px -16px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255,255,255,0.08)`,
    };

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
                        "fixed inset-0 z-[99990] w-screen h-[100dvh] flex items-center justify-center select-none overflow-hidden cursor-pointer transition-colors duration-500",
                        isLightSurface ? "bg-[#f6f7f5] text-slate-900" : "bg-[#060b07] text-slate-100"
                    )}
                    style={{ backgroundImage: backdropGradient }}
                >
                    {/* Subtle Botanical Micro-Dot Texture */}
                    <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                            opacity: isLightSurface ? 0.07 : 0.045,
                            backgroundImage: `radial-gradient(${accentMain} 1.2px, transparent 1.2px)`,
                            backgroundSize: '36px 36px'
                        }}
                    />

                    {/* RIGHT-SIDE VERTICAL FLOATING CONTROL DOCK */}
                    <aside
                        onClick={(e) => e.stopPropagation()}
                        className="fixed right-3.5 sm:right-5 top-1/2 -translate-y-1/2 z-30 pointer-events-auto"
                    >
                        <div
                            style={{ backgroundImage: capsuleCardBg }}
                            className={cn(
                                "px-2 py-2.5 rounded-[28px] border shadow-xl flex flex-col items-center gap-2.5 transition-all duration-300 cursor-default",
                                isLightSurface
                                    ? "bg-white/92 border-[#2d5016]/15 shadow-[0_14px_32px_-12px_rgba(45,80,22,0.18)]"
                                    : "bg-[#0e1510]/92 border-white/12 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.78)]"
                            )}
                        >
                            {/* Close Button */}
                            <button
                                type="button"
                                onClick={onClose}
                                title="Đóng màn hình chờ (ESC / F7)"
                                className={cn(
                                    "w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-90",
                                    isLightSurface
                                        ? "bg-slate-100/80 text-slate-500 hover:text-rose-500 hover:bg-rose-50"
                                        : "bg-white/8 text-white/65 hover:text-white hover:bg-rose-500/25"
                                )}
                            >
                                <X size={14} strokeWidth={2.6} />
                            </button>

                            <div className={cn("w-5 h-px", isLightSurface ? "bg-slate-200" : "bg-white/15")} />

                            {/* Vertical Clock Style Switcher: Số / Cơ */}
                            <div
                                className={cn(
                                    "flex flex-col items-center p-0.5 rounded-2xl border gap-0.5",
                                    isLightSurface
                                        ? "bg-[#f6f7f5] border-slate-200/80"
                                        : "bg-white/6 border-white/10"
                                )}
                                title="Chọn kiểu đồng hồ (Số / Đồng hồ cơ)"
                            >
                                {[
                                    { id: 'digital', label: 'Số' },
                                    { id: 'mechanical', label: 'Cơ' },
                                ].map((opt) => {
                                    const active = clockMode === opt.id;
                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => handleClockModeChange(opt.id)}
                                            style={active ? { backgroundColor: accentMain } : undefined}
                                            className={cn(
                                                "w-8 h-7 rounded-xl text-[10px] font-black uppercase tracking-wide transition-all cursor-pointer flex items-center justify-center gap-0.5",
                                                active
                                                    ? (isLightSurface ? "text-white shadow-xs" : "text-slate-950 shadow-xs")
                                                    : (isLightSurface ? "text-slate-600 hover:text-slate-900" : "text-white/65 hover:text-white")
                                            )}
                                        >
                                            {opt.id === 'mechanical' ? <Clock size={12} strokeWidth={2.5} /> : <span>{opt.label}</span>}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className={cn("w-5 h-px", isLightSurface ? "bg-slate-200" : "bg-white/15")} />

                            {/* Vertical Color Theme Dots */}
                            <div className="flex flex-col items-center gap-1.5 py-0.5">
                                {SCREENSAVER_COLOR_THEMES.map((themeOpt) => {
                                    const isSelected = activeTheme === themeOpt.id;
                                    return (
                                        <button
                                            key={themeOpt.id}
                                            type="button"
                                            onClick={() => handleThemeChange(themeOpt.id)}
                                            title={themeOpt.name}
                                            className={cn(
                                                "w-5 rounded-full border-0 outline-none transition-all duration-300 cursor-pointer relative flex items-center justify-center cursor-color-btn",
                                                isSelected
                                                    ? "h-7 opacity-100 scale-105"
                                                    : "h-5 opacity-45 hover:opacity-85"
                                            )}
                                            style={{
                                                background: `linear-gradient(135deg, ${themeOpt.color} 0%, ${themeOpt.secondary} 100%)`,
                                                boxShadow: isSelected
                                                    ? `0 4px 12px -2px ${hexToRgba(themeOpt.color, 0.7)}, inset 0 1px 1px rgba(255,255,255,0.45)`
                                                    : 'none',
                                            }}
                                        >
                                            {isSelected && (
                                                <Check size={10} strokeWidth={3.5} className="text-white" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className={cn("w-5 h-px", isLightSurface ? "bg-slate-200" : "bg-white/15")} />

                            {/* Light / Dark Surface Toggle */}
                            <button
                                type="button"
                                onClick={toggleSurfaceMode}
                                title={isLightSurface ? 'Chuyển nền tối dịu mắt (OLED)' : 'Chuyển nền sáng Botanical'}
                                className={cn(
                                    "w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-90",
                                    isLightSurface
                                        ? "bg-[#f6f7f5] hover:bg-slate-200/70 text-slate-600"
                                        : "bg-white/8 hover:bg-white/15 text-amber-300"
                                )}
                            >
                                {isLightSurface ? <Moon size={14} /> : <Sun size={14} />}
                            </button>

                            {/* Idle Timeout Selector Popover (opens to the LEFT of the right dock) */}
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setShowTimeoutMenu(prev => !prev)}
                                    className={cn(
                                        "w-8 py-1.5 rounded-2xl text-[10px] font-black transition-all cursor-pointer border flex flex-col items-center justify-center gap-0.5",
                                        isLightSurface
                                            ? "bg-[#f6f7f5] hover:bg-slate-200/60 text-slate-700 border-slate-200/80"
                                            : "bg-white/8 hover:bg-white/14 text-white/90 border-white/12"
                                    )}
                                    title="Thời gian tự động vào màn hình chờ"
                                >
                                    <Timer size={12} style={{ color: activeTimeout > 0 ? accentMain : undefined }} className={activeTimeout <= 0 ? 'opacity-40' : ''} />
                                    <span className="leading-none tabular-nums">{activeTimeoutShort}</span>
                                </button>

                                <AnimatePresence>
                                    {showTimeoutMenu && (
                                        <m.div
                                            initial={{ opacity: 0, scale: 0.95, x: 8 }}
                                            animate={{ opacity: 1, scale: 1, x: 0 }}
                                            exit={{ opacity: 0, scale: 0.95, x: 8 }}
                                            transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
                                            style={{ backgroundImage: capsuleCardBg }}
                                            className={cn(
                                                "absolute right-full mr-3 top-1/2 -translate-y-1/2 min-w-[148px] p-1.5 rounded-2xl border shadow-2xl z-50 flex flex-col gap-0.5",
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
                        </div>
                    </aside>

                    {/* CENTER CLOCK STAGE — Uninterrupted Full Canvas */}
                    <main
                        className="w-full h-full flex flex-col items-center justify-center relative z-20 px-6 pr-16 sm:pr-20 transition-transform duration-1000"
                        style={{
                            transform: `translate3d(${burnInOffset.x}px, ${burnInOffset.y}px, 0)`
                        }}
                    >
                        <div className="text-center flex flex-col items-center max-w-4xl">
                            {clockMode === 'mechanical' ? (
                                <div className="flex flex-col items-center">
                                    <LuxuryMechanicalClock
                                        accentMain={accentMain}
                                        accentSec={accentSec}
                                        isLightSurface={isLightSurface}
                                        shopName={shopName}
                                    />

                                    {/* Solar/Lunar Strip below Mechanical Dial */}
                                    <div className="mt-6 flex flex-col items-center gap-2.5">
                                        <p className={cn(
                                            "text-lg sm:text-xl font-extrabold tracking-tight",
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
                            ) : (
                                /* REDESIGNED ARCHITECTURAL FLIP-STYLE DIGITAL CLOCK */
                                <div className="flex flex-col items-center">
                                    {/* Store Identity Eyebrow */}
                                    <div
                                        style={{
                                            backgroundColor: hexToRgba(accentMain, isLightSurface ? 0.09 : 0.12),
                                            borderColor: hexToRgba(accentMain, isLightSurface ? 0.22 : 0.26),
                                            color: accentMain
                                        }}
                                        className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-[11px] font-black uppercase tracking-[0.22em] mb-7"
                                    >
                                        <Leaf size={12} />
                                        <span>{shopName || 'LyangPOS'}</span>
                                    </div>

                                    {/* Twin Sculpted Flip-Clock Tiles */}
                                    <div className="flex items-center justify-center gap-3 sm:gap-5 select-none">
                                        {/* HOURS TILE */}
                                        <div
                                            style={flipTileStyle}
                                            className="relative w-[132px] h-[148px] sm:w-[215px] sm:h-[236px] md:w-[255px] md:h-[272px] rounded-[28px] sm:rounded-[38px] border flex items-center justify-center overflow-hidden"
                                        >
                                            {/* AM / PM Corner Stamp */}
                                            <span
                                                style={{ color: accentSec }}
                                                className="absolute top-3.5 left-4 sm:top-5 sm:left-6 text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] opacity-85"
                                            >
                                                {isPm ? 'PM' : 'AM'}
                                            </span>

                                            <span
                                                style={{
                                                    color: isLightSurface ? '#1c241d' : '#f8fafc',
                                                }}
                                                className="text-[5.2rem] sm:text-[9rem] md:text-[10.8rem] font-black font-mono leading-none tracking-tighter tabular-nums"
                                            >
                                                {hours}
                                            </span>

                                            {/* Classic Mechanical Flip-Clock Center Split Hairline */}
                                            <div
                                                aria-hidden="true"
                                                className={cn(
                                                    "absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] pointer-events-none",
                                                    isLightSurface ? "bg-black/[0.08]" : "bg-black/65"
                                                )}
                                            />
                                        </div>

                                        {/* Sculpted Vertical Colon */}
                                        <div className="flex flex-col items-center justify-center gap-4 sm:gap-6 px-0.5">
                                            <span
                                                style={{ backgroundColor: accentMain }}
                                                className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 rounded-full"
                                            />
                                            <span
                                                style={{ backgroundColor: accentSec }}
                                                className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 rounded-full opacity-85"
                                            />
                                        </div>

                                        {/* MINUTES TILE */}
                                        <div
                                            style={flipTileStyle}
                                            className="relative w-[132px] h-[148px] sm:w-[215px] sm:h-[236px] md:w-[255px] md:h-[272px] rounded-[28px] sm:rounded-[38px] border flex items-center justify-center overflow-hidden"
                                        >
                                            {/* Crisp Seconds Corner Stamp */}
                                            <span
                                                style={{ color: accentMain }}
                                                className="absolute bottom-3.5 right-4 sm:bottom-5 sm:right-6 text-xs sm:text-base font-mono font-black tracking-wider tabular-nums opacity-85"
                                            >
                                                :{seconds}
                                            </span>

                                            <span
                                                style={{
                                                    color: accentMain,
                                                }}
                                                className="text-[5.2rem] sm:text-[9rem] md:text-[10.8rem] font-black font-mono leading-none tracking-tighter tabular-nums"
                                            >
                                                {minutes}
                                            </span>

                                            {/* Classic Mechanical Flip-Clock Center Split Hairline */}
                                            <div
                                                aria-hidden="true"
                                                className={cn(
                                                    "absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] pointer-events-none",
                                                    isLightSurface ? "bg-black/[0.08]" : "bg-black/65"
                                                )}
                                            />
                                        </div>
                                    </div>

                                    {/* Solar Date & Lunar Capsule Strip */}
                                    <div className="mt-7 sm:mt-9 flex flex-col items-center gap-3">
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
                            )}
                        </div>
                    </main>
                </m.div>
            )}
        </AnimatePresence>
        </Portal>
    );
}
