import React, { useState, useEffect, useMemo } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { 
    Search, 
    RotateCcw, 
    Check, 
    Eye, 
    EyeOff, 
    Layers, 
    SlidersHorizontal, 
    Sparkles, 
    CheckCheck,
    XSquare,
    Info,
    Palette,
    Sun,
    Moon,
    Compass,
    RefreshCw,
    Edit3
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useIconContext } from '../../context/IconContext';
import DynamicIcon from '../widgets/DynamicIcon';
import { 
    DEFAULT_NAV_SECTIONS, 
    NAV_PRESETS, 
    getStoredHiddenPaths, 
    setStoredHiddenPaths,
    SIDEBAR_GRADIENT_PRESETS,
    DEFAULT_SIDEBAR_STYLE,
    getStoredSidebarStyle,
    setStoredSidebarStyle
} from '../../lib/navConfig';

export default function SidebarManager({ onToast, onUpdateSetting }) {
    const { openPicker, customIcons, editMode, toggleEditMode } = useIconContext();
    const [hiddenPaths, setHiddenPaths] = useState(() => getStoredHiddenPaths());
    const [sidebarStyle, setSidebarStyle] = useState(() => getStoredSidebarStyle());
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('all');

    useEffect(() => {
        const handleSync = () => {
            setHiddenPaths(getStoredHiddenPaths());
        };
        const handleStyleSync = () => {
            setSidebarStyle(getStoredSidebarStyle());
        };
        window.addEventListener('sidebar_visibility_changed', handleSync);
        window.addEventListener('sidebar_style_changed', handleStyleSync);
        window.addEventListener('storage', handleSync);
        window.addEventListener('storage', handleStyleSync);
        return () => {
            window.removeEventListener('sidebar_visibility_changed', handleSync);
            window.removeEventListener('sidebar_style_changed', handleStyleSync);
            window.removeEventListener('storage', handleSync);
            window.removeEventListener('storage', handleStyleSync);
        };
    }, []);

    const allItems = useMemo(() => {
        const list = [];
        DEFAULT_NAV_SECTIONS.forEach(sec => {
            sec.items.forEach(item => {
                list.push({ ...item, sectionId: sec.id, sectionLabel: sec.label });
            });
        });
        return list;
    }, []);

    const totalCount = allItems.length;
    const hiddenCount = hiddenPaths.length;
    const visibleCount = totalCount - hiddenCount;

    const updateSidebarStyle = (updates, toastMsg) => {
        const next = { ...sidebarStyle, ...updates };
        setSidebarStyle(next);
        setStoredSidebarStyle(next);
        if (onUpdateSetting) {
            onUpdateSetting('sidebar_custom_style', JSON.stringify(next));
        }
        if (onToast && toastMsg) {
            onToast({ message: toastMsg, type: 'success' });
        }
    };

    const handleToggleSidebarColor = (enabled) => {
        updateSidebarStyle({ enabled }, enabled ? 'Đã bật màu sắc tùy chỉnh cho Sidebar' : 'Đã tắt màu tùy chỉnh (dùng nền trong suốt mặc định)');
    };

    const handleApplyGradientPreset = (preset) => {
        updateSidebarStyle({
            enabled: true,
            color1: preset.color1,
            color2: preset.color2,
            angle: preset.angle,
            isLightText: preset.isLightText
        }, `Đã áp dụng dải màu: ${preset.label}`);
    };

    const handleResetSidebarStyle = () => {
        updateSidebarStyle(DEFAULT_SIDEBAR_STYLE, 'Đã khôi phục cài đặt màu sắc Sidebar ban đầu');
    };

    const applyPaths = (nextPaths, toastMsg) => {
        setHiddenPaths(nextPaths);
        setStoredHiddenPaths(nextPaths);
        if (onUpdateSetting) {
            onUpdateSetting('sidebar_hidden_items', JSON.stringify(nextPaths));
        }
        if (onToast && toastMsg) {
            onToast({ message: toastMsg, type: 'success' });
        }
    };

    const toggleItem = (path) => {
        const isHidden = hiddenPaths.includes(path);
        let next;
        if (isHidden) {
            next = hiddenPaths.filter(p => p !== path);
        } else {
            next = [...hiddenPaths, path];
        }
        applyPaths(next, isHidden ? `Đã hiển thị trang trên Sidebar` : `Đã ẩn trang khỏi Sidebar`);
    };

    const toggleSection = (section) => {
        const sectionPaths = section.items.map(i => i.path);
        const allSectionHidden = sectionPaths.every(p => hiddenPaths.includes(p));

        let next;
        if (allSectionHidden) {
            // Unhide all in this section
            next = hiddenPaths.filter(p => !sectionPaths.includes(p));
            applyPaths(next, `Đã hiển thị toàn bộ mục thuộc nhóm ${section.label}`);
        } else {
            // Hide all in this section
            const combined = new Set([...hiddenPaths, ...sectionPaths]);
            next = Array.from(combined);
            applyPaths(next, `Đã ẩn toàn bộ mục thuộc nhóm ${section.label}`);
        }
    };

    const applyPreset = (preset) => {
        applyPaths(preset.hiddenPaths, `Đã áp dụng mẫu: ${preset.label}`);
    };

    const filteredSections = useMemo(() => {
        return DEFAULT_NAV_SECTIONS.map(section => {
            if (selectedCategory !== 'all' && section.id !== selectedCategory) {
                return null;
            }

            const items = section.items.filter(item => {
                if (!searchQuery.trim()) return true;
                const q = searchQuery.toLowerCase().trim();
                return (
                    item.label.toLowerCase().includes(q) ||
                    item.path.toLowerCase().includes(q) ||
                    (item.desc && item.desc.toLowerCase().includes(q))
                );
            });

            if (items.length === 0) return null;

            return {
                ...section,
                items
            };
        }).filter(Boolean);
    }, [searchQuery, selectedCategory]);

    return (
        <div className="space-y-4">
            {/* Sidebar Color & Gradient Customizer Card (Theme Glass) */}
            <div className="pos-card p-4 sm:p-5 rounded-2xl space-y-4 relative overflow-hidden">
                {/* Subtle ambient tint glow */}
                <div
                    className="absolute -right-12 -top-12 w-48 h-48 rounded-full blur-3xl opacity-15 pointer-events-none transition-opacity duration-500"
                    style={{
                        background: sidebarStyle.enabled
                            ? `linear-gradient(${sidebarStyle.angle}deg, ${sidebarStyle.color1}, ${sidebarStyle.color2})`
                            : 'linear-gradient(135deg, #2d5016, #10b981)'
                    }}
                />

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 relative z-10">
                    <div className="flex items-center gap-3">
                        <div
                            className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-all duration-300 shadow-xs"
                            style={sidebarStyle.enabled ? {
                                background: `linear-gradient(${sidebarStyle.angle}deg, ${sidebarStyle.color1}, ${sidebarStyle.color2})`,
                                borderColor: 'rgba(255, 255, 255, 0.35)'
                            } : undefined}
                        >
                            <Palette
                                size={19}
                                className={sidebarStyle.enabled ? 'text-white drop-shadow-xs' : 'text-primary dark:text-emerald-400'}
                            />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-black uppercase tracking-tight text-slate-800 dark:text-white">
                                    Màu sắc & Dải màu Gradient Sidebar
                                </h3>
                                <span className={cn(
                                    "px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide border transition-colors",
                                    sidebarStyle.enabled
                                        ? "bg-primary/12 text-primary dark:bg-emerald-500/20 dark:text-emerald-300 border-primary/25 dark:border-emerald-400/35"
                                        : "bg-slate-200/60 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-300/40 dark:border-slate-700"
                                )}>
                                    {sidebarStyle.enabled ? 'Đang bật màu riêng' : 'Mặc định (Trong suốt)'}
                                </span>
                            </div>
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                                Tùy chỉnh màu nền cho thanh menu bên trái với dải màu Gradient chuyển sắc
                            </p>
                        </div>
                    </div>

                    {/* Master Switch */}
                    <div className="flex items-center gap-2.5 bg-primary/[0.05] dark:bg-slate-900/60 py-1.5 pl-3 pr-2 rounded-xl border border-primary/15 dark:border-slate-700/70 shrink-0">
                        <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                            {sidebarStyle.enabled ? 'Bật màu Sidebar' : 'Nền gốc trong suốt'}
                        </span>
                        <button
                            type="button"
                            onClick={() => handleToggleSidebarColor(!sidebarStyle.enabled)}
                            className={cn(
                                "h-6 rounded-full p-0.5 transition-colors duration-200 relative focus:outline-none cursor-pointer",
                                sidebarStyle.enabled ? "bg-primary dark:bg-emerald-500" : "bg-slate-300 dark:bg-slate-700"
                            )}
                            style={{ width: '2.75rem' }}
                        >
                            <m.div
                                layout
                                transition={{ type: "spring", stiffness: 500, damping: 32 }}
                                className={cn(
                                    "w-5 h-5 rounded-full bg-white shadow-sm flex items-center justify-center",
                                    sidebarStyle.enabled ? "ml-auto" : "ml-0"
                                )}
                            >
                                {sidebarStyle.enabled && <Check size={11} className="text-primary dark:text-emerald-700 stroke-[3]" />}
                            </m.div>
                        </button>
                    </div>
                </div>

                {/* Settings Panel (Visible only when enabled) */}
                <AnimatePresence>
                    {sidebarStyle.enabled && (
                        <m.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.22 }}
                            className="space-y-4 pt-3.5 border-t border-primary/10 dark:border-slate-700/60 relative z-10 overflow-hidden"
                        >
                            {/* Live mini preview bar */}
                            <div className="p-3 rounded-xl bg-white/65 dark:bg-slate-900/55 border border-primary/12 dark:border-slate-700/70 flex flex-col sm:flex-row items-center justify-between gap-3">
                                <div className="flex items-center gap-3 w-full sm:w-auto">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 shrink-0">
                                        Xem trước:
                                    </span>
                                    <div
                                        className="h-9 flex-1 sm:w-64 rounded-xl border border-black/10 dark:border-white/20 shadow-xs flex items-center justify-center px-4 transition-all duration-300"
                                        style={{
                                            background: `linear-gradient(${sidebarStyle.angle}deg, ${sidebarStyle.color1}, ${sidebarStyle.color2})`,
                                            color: sidebarStyle.isLightText ? '#ffffff' : '#0f172a'
                                        }}
                                    >
                                        <span className="text-[11px] font-black uppercase tracking-wider drop-shadow-xs flex items-center gap-1.5">
                                            <Sparkles size={13} /> LyangPOS Menu
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                                    {/* Text lightness toggle */}
                                    <div className="flex items-center bg-primary/[0.06] dark:bg-slate-800/80 p-1 rounded-xl border border-primary/12 dark:border-slate-700 text-[10px] font-black uppercase">
                                        <button
                                            type="button"
                                            onClick={() => updateSidebarStyle({ isLightText: true })}
                                            className={cn(
                                                "px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all cursor-pointer",
                                                sidebarStyle.isLightText ? "bg-white dark:bg-slate-700 text-primary dark:text-white shadow-xs" : "text-slate-500 dark:text-slate-400 hover:text-primary"
                                            )}
                                            title="Chữ sáng (dùng cho màu nền tối)"
                                        >
                                            <Sun size={12} /> Chữ sáng
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => updateSidebarStyle({ isLightText: false })}
                                            className={cn(
                                                "px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all cursor-pointer",
                                                !sidebarStyle.isLightText ? "bg-slate-800 text-white shadow-xs" : "text-slate-500 dark:text-slate-400 hover:text-primary"
                                            )}
                                            title="Chữ tối (dùng cho màu nền sáng)"
                                        >
                                            <Moon size={12} /> Chữ tối
                                        </button>
                                    </div>

                                    {/* Reset button */}
                                    <button
                                        type="button"
                                        onClick={handleResetSidebarStyle}
                                        className="p-2 bg-white/80 dark:bg-slate-800 hover:bg-primary/10 text-slate-600 dark:text-slate-300 hover:text-primary rounded-xl border border-primary/15 dark:border-slate-700 transition-all cursor-pointer"
                                        title="Khôi phục mặc định"
                                    >
                                        <RefreshCw size={14} />
                                    </button>
                                </div>
                            </div>

                            {/* Preset Gradients Grid */}
                            <div>
                                <div className="text-[10px] font-black text-primary dark:text-emerald-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                    <Sparkles size={12} /> Chọn nhanh bộ phối màu Gradient:
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                                    {SIDEBAR_GRADIENT_PRESETS.map((preset) => {
                                        const isSelected =
                                            sidebarStyle.color1.toLowerCase() === preset.color1.toLowerCase() &&
                                            sidebarStyle.color2.toLowerCase() === preset.color2.toLowerCase();
                                        return (
                                            <button
                                                key={preset.id}
                                                type="button"
                                                onClick={() => handleApplyGradientPreset(preset)}
                                                className={cn(
                                                    "p-2.5 rounded-xl border text-left transition-all relative overflow-hidden flex flex-col justify-between h-18 shadow-xs cursor-pointer active:scale-95",
                                                    isSelected ? "border-primary ring-2 ring-primary/40 dark:ring-emerald-400/60" : "border-black/10 dark:border-white/15 hover:brightness-105"
                                                )}
                                                style={{
                                                    background: `linear-gradient(${preset.angle}deg, ${preset.color1}, ${preset.color2})`,
                                                    color: preset.isLightText ? '#ffffff' : '#0f172a'
                                                }}
                                            >
                                                <div className="flex items-center justify-between w-full">
                                                    <span className="text-[11px] font-black uppercase tracking-wider drop-shadow-xs line-clamp-1">
                                                        {preset.label}
                                                    </span>
                                                    {isSelected && (
                                                        <span className="p-0.5 bg-white text-slate-900 rounded-full shadow-xs shrink-0">
                                                            <Check size={10} className="stroke-[3]" />
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[8.5px] font-bold opacity-85 uppercase tracking-tight flex items-center gap-1 mt-auto">
                                                    <span className="w-2 h-2 rounded-full border border-black/20 shrink-0" style={{ backgroundColor: preset.color1 }} />
                                                    <span className="w-2 h-2 rounded-full border border-black/20 shrink-0" style={{ backgroundColor: preset.color2 }} />
                                                    <span>{preset.angle}°</span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Custom Color Pickers & Angle Slider */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-white/60 dark:bg-slate-900/50 rounded-xl border border-primary/12 dark:border-slate-700/70">
                                {/* Color 1 Picker */}
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                                        1. Màu bắt đầu:
                                    </label>
                                    <div className="flex items-center gap-2 bg-white/85 dark:bg-slate-800/80 p-1.5 rounded-xl border border-primary/15 dark:border-slate-700">
                                        <input
                                            type="color"
                                            value={sidebarStyle.color1}
                                            onChange={(e) => updateSidebarStyle({ color1: e.target.value })}
                                            className="w-7 h-7 rounded-lg cursor-pointer bg-transparent border-0 p-0"
                                        />
                                        <input
                                            type="text"
                                            value={sidebarStyle.color1}
                                            onChange={(e) => updateSidebarStyle({ color1: e.target.value })}
                                            className="bg-transparent font-mono text-xs font-black text-slate-800 dark:text-white uppercase outline-none w-24"
                                            placeholder="#000000"
                                        />
                                    </div>
                                </div>

                                {/* Color 2 Picker */}
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                                        2. Màu kết thúc:
                                    </label>
                                    <div className="flex items-center gap-2 bg-white/85 dark:bg-slate-800/80 p-1.5 rounded-xl border border-primary/15 dark:border-slate-700">
                                        <input
                                            type="color"
                                            value={sidebarStyle.color2}
                                            onChange={(e) => updateSidebarStyle({ color2: e.target.value })}
                                            className="w-7 h-7 rounded-lg cursor-pointer bg-transparent border-0 p-0"
                                        />
                                        <input
                                            type="text"
                                            value={sidebarStyle.color2}
                                            onChange={(e) => updateSidebarStyle({ color2: e.target.value })}
                                            className="bg-transparent font-mono text-xs font-black text-slate-800 dark:text-white uppercase outline-none w-24"
                                            placeholder="#000000"
                                        />
                                    </div>
                                </div>

                                {/* Angle Adjuster */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        <span className="flex items-center gap-1"><Compass size={12} /> Góc xoay:</span>
                                        <span className="font-mono text-primary dark:text-emerald-400">{sidebarStyle.angle}°</span>
                                    </div>
                                    <div className="space-y-1.5">
                                        <input
                                            type="range"
                                            min="0"
                                            max="360"
                                            step="5"
                                            value={sidebarStyle.angle}
                                            onChange={(e) => updateSidebarStyle({ angle: parseInt(e.target.value, 10) || 0 })}
                                            className="w-full accent-primary dark:accent-emerald-400 cursor-pointer h-1.5 bg-primary/15 dark:bg-slate-700 rounded-lg appearance-none"
                                        />
                                        <div className="flex items-center justify-between gap-1">
                                            {[90, 135, 180, 225, 270].map((deg) => (
                                                <button
                                                    key={deg}
                                                    type="button"
                                                    onClick={() => updateSidebarStyle({ angle: deg })}
                                                    className={cn(
                                                        "px-2 py-0.5 rounded-md text-[9px] font-mono font-bold transition-all cursor-pointer",
                                                        sidebarStyle.angle === deg
                                                            ? "bg-primary text-white dark:bg-emerald-500 dark:text-slate-950 font-black"
                                                            : "bg-primary/[0.07] dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-primary"
                                                    )}
                                                >
                                                    {deg}°
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </m.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Header with Stats & Presets (Theme Glass) */}
            <div className="pos-card p-4 sm:p-5 rounded-2xl space-y-3.5">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary/10 dark:bg-emerald-500/20 rounded-xl flex items-center justify-center text-primary dark:text-emerald-300 border border-primary/15 shrink-0">
                            <Layers size={19} />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight">
                                    Tùy biến Ẩn / Hiện Menu Sidebar
                                </h3>
                                <span className="px-2 py-0.5 rounded-full bg-primary/10 dark:bg-emerald-500/20 text-primary dark:text-emerald-300 text-[10px] font-black tabular-nums border border-primary/20">
                                    {visibleCount}/{totalCount} Đang hiện
                                </span>
                            </div>
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                                Tắt các mục không dùng tới để thanh menu bên trái gọn gàng và dễ thao tác nhất
                            </p>
                        </div>
                    </div>

                    {/* Compact Stat Pill */}
                    <div className="flex items-center gap-1.5 bg-primary/[0.05] dark:bg-slate-900/60 p-1 rounded-xl border border-primary/12 dark:border-slate-700/70 shrink-0">
                        <div className="px-2.5 py-1 bg-white/85 dark:bg-emerald-500/15 text-primary dark:text-emerald-300 rounded-lg text-[10px] font-black flex items-center gap-1.5 shadow-2xs tabular-nums">
                            <Eye size={12} />
                            <span>{visibleCount} hiện</span>
                        </div>
                        <div className="px-2.5 py-1 text-slate-500 dark:text-slate-400 rounded-lg text-[10px] font-bold flex items-center gap-1.5 tabular-nums">
                            <EyeOff size={12} />
                            <span>{hiddenCount} ẩn</span>
                        </div>
                    </div>
                </div>

                {/* Presets Row */}
                <div className="pt-3 border-t border-primary/10 dark:border-slate-700/60">
                    <div className="text-[10px] font-black text-slate-500 dark:text-emerald-400/70 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                        <Sparkles size={12} className="text-primary dark:text-emerald-400" /> Cấu hình mẫu nhanh (Presets):
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {NAV_PRESETS.map((preset) => {
                            const isCurrent = (
                                preset.hiddenPaths.length === hiddenPaths.length &&
                                preset.hiddenPaths.every(p => hiddenPaths.includes(p))
                            );
                            const PresetIcon = preset.icon;
                            return (
                                <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => applyPreset(preset)}
                                    className={cn(
                                        "p-3 rounded-xl border text-left transition-all relative overflow-hidden flex flex-col justify-between cursor-pointer active:scale-[0.99]",
                                        isCurrent
                                            ? "bg-primary/[0.11] dark:bg-emerald-500/15 text-primary dark:text-emerald-200 border-primary/35 dark:border-emerald-400/40 shadow-xs"
                                            : "bg-white/65 dark:bg-slate-900/50 hover:bg-white/90 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-primary/12 dark:border-slate-700/70"
                                    )}
                                >
                                    <div className="flex items-center justify-between mb-1">
                                        <div className="flex items-center gap-2">
                                            {PresetIcon && (
                                                <div className={cn(
                                                    "w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
                                                    isCurrent
                                                        ? "bg-primary text-white dark:bg-emerald-500 dark:text-slate-950"
                                                        : "bg-primary/[0.08] dark:bg-emerald-500/15 text-primary dark:text-emerald-400"
                                                )}>
                                                    {typeof PresetIcon === 'string' ? (
                                                        <span className="text-sm leading-none">{PresetIcon}</span>
                                                    ) : (
                                                        <PresetIcon size={14} />
                                                    )}
                                                </div>
                                            )}
                                            <span className="text-xs font-black tracking-tight">{preset.label}</span>
                                        </div>
                                        {isCurrent && (
                                            <span className="w-5 h-5 bg-primary dark:bg-emerald-500 text-white dark:text-slate-950 rounded-full flex items-center justify-center shrink-0">
                                                <Check size={11} className="stroke-[3]" />
                                            </span>
                                        )}
                                    </div>
                                    <p className={cn(
                                        "text-[10px] font-semibold line-clamp-2 mt-0.5 leading-snug",
                                        isCurrent ? "text-primary/80 dark:text-emerald-300/80" : "text-slate-500 dark:text-slate-400"
                                    )}>
                                        {preset.desc}
                                    </p>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Unified Theme Glass Filter & Search Bar (flex-wrap so zero clipping!) */}
            <div className="pos-card px-3.5 py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-2.5">
                <div className="relative w-full sm:w-72">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-primary/55 dark:text-slate-400" />
                    <input
                        type="text"
                        placeholder="Tìm kiếm trang theo tên hoặc đường dẫn..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-7 py-1.5 bg-white/80 dark:bg-slate-900/55 border border-primary/15 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white text-xs font-bold cursor-pointer"
                        >
                            ✕
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => setSelectedCategory('all')}
                        className={cn(
                            "px-3 py-1.5 rounded-xl text-[11px] font-extrabold whitespace-nowrap transition-all border cursor-pointer",
                            selectedCategory === 'all'
                                ? "bg-primary/12 dark:bg-emerald-500/20 text-primary dark:text-emerald-300 border-primary/30 dark:border-emerald-400/35 shadow-2xs"
                                : "bg-white/65 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 border-primary/10 dark:border-slate-700/70 hover:text-primary hover:bg-white/90"
                        )}
                    >
                        Tất cả ({totalCount})
                    </button>
                    {DEFAULT_NAV_SECTIONS.map(sec => {
                        const secItemCount = sec.items.length;
                        const secHiddenCount = sec.items.filter(i => hiddenPaths.includes(i.path)).length;
                        const isSelected = selectedCategory === sec.id;
                        return (
                            <button
                                key={sec.id}
                                type="button"
                                onClick={() => setSelectedCategory(sec.id)}
                                className={cn(
                                    "px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold whitespace-nowrap transition-all border flex items-center gap-1.5 cursor-pointer",
                                    isSelected
                                        ? "bg-primary/12 dark:bg-emerald-500/20 text-primary dark:text-emerald-300 border-primary/30 dark:border-emerald-400/35 shadow-2xs"
                                        : "bg-white/65 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 border-primary/10 dark:border-slate-700/70 hover:text-primary hover:bg-white/90"
                                )}
                            >
                                <span>{sec.label}</span>
                                <span className={cn(
                                    "text-[9.5px] px-1.5 py-0.2 rounded-md tabular-nums font-black",
                                    isSelected ? "bg-white/80 dark:bg-slate-900/70 text-primary dark:text-emerald-300" : "bg-primary/[0.06] dark:bg-slate-800 text-slate-500"
                                )}>
                                    {secItemCount - secHiddenCount}/{secItemCount}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Sections & Items Grid (Theme Glass) */}
            <div className="space-y-3.5">
                {filteredSections.map((section) => {
                    const sectionPaths = section.items.map(i => i.path);
                    const allSectionHidden = sectionPaths.every(p => hiddenPaths.includes(p));
                    const sectionHiddenCount = section.items.filter(i => hiddenPaths.includes(i.path)).length;
                    const sectionVisibleCount = section.items.length - sectionHiddenCount;

                    return (
                        <div
                            key={section.id}
                            className="pos-card rounded-2xl overflow-hidden"
                        >
                            {/* Section Header */}
                            <div className="px-4 py-2.5 bg-primary/[0.05] dark:bg-slate-800/50 border-b border-primary/10 dark:border-slate-700/60 flex items-center justify-between gap-3 flex-wrap">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-primary dark:bg-emerald-400" />
                                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                                        {section.label}
                                    </h4>
                                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                                        ({sectionVisibleCount}/{section.items.length} hiển thị)
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            const rect = e.currentTarget ? e.currentTarget.getBoundingClientRect() : null;
                                            const rawGroup = customIcons[`nav.group.${section.label}`];
                                            const groupName = typeof rawGroup === 'object' && rawGroup !== null ? rawGroup.name : rawGroup;
                                            const groupStroke = typeof rawGroup === 'object' && rawGroup !== null && rawGroup.strokeWidth != null ? parseFloat(rawGroup.strokeWidth) : 2;
                                            openPicker({
                                                id: `nav.group.${section.label}`,
                                                label: `Nhóm: ${section.label}`,
                                                currentIconName: groupName || section.icon?.displayName || section.icon?.name,
                                                currentStrokeWidth: groupStroke || 2,
                                                anchorRect: rect ? {
                                                    top: rect.top,
                                                    bottom: rect.bottom,
                                                    left: rect.left,
                                                    right: rect.right,
                                                    width: rect.width,
                                                    height: rect.height
                                                } : null
                                            });
                                        }}
                                        className={cn(
                                            "px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition-all flex items-center gap-1 border cursor-pointer",
                                            customIcons[`nav.group.${section.label}`]
                                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
                                                : "bg-white/75 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-primary/15 dark:border-slate-700 hover:text-primary hover:border-primary/30"
                                        )}
                                        title={`Bấm để đổi Icon cho Nhóm ${section.label}`}
                                    >
                                        <Edit3 size={11} />
                                        <span>Đổi icon nhóm</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => toggleSection(section)}
                                        className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold text-primary dark:text-emerald-300 bg-primary/[0.08] hover:bg-primary/15 border border-primary/15 transition-all flex items-center gap-1 cursor-pointer"
                                    >
                                        {allSectionHidden ? (
                                            <>
                                                <Eye size={12} /> Hiện cả nhóm
                                            </>
                                        ) : (
                                            <>
                                                <EyeOff size={12} /> Ẩn cả nhóm
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* Items Grid */}
                            <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                                {section.items.map((item) => {
                                    const isHidden = hiddenPaths.includes(item.path);
                                    const ItemIcon = item.icon;

                                    return (
                                        <div
                                            key={item.path}
                                            className={cn(
                                                "p-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2.5 select-none",
                                                isHidden
                                                    ? "bg-slate-100/50 dark:bg-slate-900/35 border-slate-200/50 dark:border-slate-800/50 opacity-55"
                                                    : "bg-white/75 dark:bg-slate-900/65 border-primary/12 dark:border-slate-700/70 hover:border-primary/35"
                                            )}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className={cn(
                                                    "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors",
                                                    isHidden
                                                        ? "bg-slate-200/60 dark:bg-slate-800 text-slate-400 dark:text-slate-600"
                                                        : "bg-primary/10 dark:bg-emerald-500/20 text-primary dark:text-emerald-400"
                                                )}>
                                                    <DynamicIcon
                                                        id={`nav.${item.path}`}
                                                        defaultIcon={ItemIcon}
                                                        label={item.label}
                                                        size={15}
                                                    />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className={cn(
                                                            "text-xs font-extrabold tracking-tight truncate",
                                                            isHidden ? "text-slate-400 dark:text-slate-500 line-through" : "text-slate-800 dark:text-slate-100"
                                                        )}>
                                                            {item.label}
                                                        </span>
                                                        {item.badge && (
                                                            <span className="px-1.5 py-0.2 rounded text-[8px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                                                                {item.badge}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-[10px] font-mono text-slate-400 dark:text-slate-500 truncate">
                                                        {item.path}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1 shrink-0">
                                                {/* Nút bấm đổi icon */}
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        const rect = e.currentTarget ? e.currentTarget.getBoundingClientRect() : null;
                                                        const rawItem = customIcons[`nav.${item.path}`];
                                                        const itemName = typeof rawItem === 'object' && rawItem !== null ? rawItem.name : rawItem;
                                                        const itemStroke = typeof rawItem === 'object' && rawItem !== null && rawItem.strokeWidth != null ? parseFloat(rawItem.strokeWidth) : 2;
                                                        openPicker({
                                                            id: `nav.${item.path}`,
                                                            label: item.label,
                                                            currentIconName: itemName || item.icon?.displayName || item.icon?.name,
                                                            currentStrokeWidth: itemStroke || 2,
                                                            anchorRect: rect ? {
                                                                top: rect.top,
                                                                bottom: rect.bottom,
                                                                left: rect.left,
                                                                right: rect.right,
                                                                width: rect.width,
                                                                height: rect.height
                                                            } : null
                                                        });
                                                    }}
                                                    className={cn(
                                                        "p-1.5 rounded-lg transition-colors flex items-center justify-center border cursor-pointer",
                                                        customIcons[`nav.${item.path}`]
                                                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/35 hover:bg-amber-500/25"
                                                            : "bg-primary/[0.05] dark:bg-slate-800 text-slate-500 hover:text-primary hover:border-primary/30 border-primary/10 dark:border-slate-700"
                                                    )}
                                                    title="Bấm để đổi Icon trang này"
                                                >
                                                    <Edit3 size={13} />
                                                </button>

                                                {/* Action Toggle Button */}
                                                <button
                                                    type="button"
                                                    onClick={() => toggleItem(item.path)}
                                                    className={cn(
                                                        "p-1.5 rounded-lg transition-colors flex items-center justify-center border cursor-pointer",
                                                        isHidden
                                                            ? "bg-slate-200/60 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-primary/15 hover:text-primary border-transparent"
                                                            : "bg-primary/10 dark:bg-emerald-500/15 text-primary dark:text-emerald-400 border-primary/20 hover:bg-rose-500/15 hover:text-rose-600 hover:border-rose-500/30"
                                                    )}
                                                    title={isHidden ? "Bấm để HIỆN trang này" : "Bấm để ẨN trang này"}
                                                >
                                                    {isHidden ? <EyeOff size={14} /> : <Eye size={14} />}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}

                {filteredSections.length === 0 && (
                    <div className="pos-card p-8 text-center rounded-2xl">
                        <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                            Không tìm thấy trang nào khớp với từ khóa "{searchQuery}"
                        </p>
                        <button
                            type="button"
                            onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}
                            className="mt-2.5 text-xs font-extrabold text-primary dark:text-emerald-400 underline cursor-pointer"
                        >
                            Xóa bộ lọc tìm kiếm
                        </button>
                    </div>
                )}
            </div>

            {/* Bottom Tip */}
            <div className="pos-card flex items-center gap-2.5 px-4 py-3 rounded-2xl text-slate-600 dark:text-slate-300">
                <Info size={15} className="text-primary dark:text-emerald-400 shrink-0" />
                <p className="text-[11px] font-semibold leading-relaxed">
                    Ghi chú: Ẩn trang chỉ làm gọn thanh Sidebar bên trái. Bạn vẫn có thể bấm <kbd className="px-1.5 py-0.5 rounded bg-primary/10 text-primary dark:text-emerald-300 font-mono font-black text-[10px]">Ctrl + G</kbd> để tìm và mở nhanh bất kỳ trang nào.
                </p>
            </div>
        </div>
    );
}
