import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, X, Check, Sparkles, RotateCcw, Sliders, Minus, Plus, Layers, Palette, Globe, Loader2 } from 'lucide-react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { getAllLucideIcons, POPULAR_ICONS, getLucideIconComponent } from '../../lib/iconConfig';
import { getAllDuoIcons } from '../../lib/duoIconsConfig';
import { FEATURED_ICONIFY_LIST, searchIconifyApi, cacheIconPermanently, isIconifyName } from '../../lib/iconifyConfig';
import { ICON_PACKS, SOLAR_DUOTONE_LIBRARY_ICONS, getStoredGlobalIconPack, setStoredGlobalIconPack } from '../../lib/iconPacks';
import { getMangaTheme } from '../../lib/sakugaVfx';
import { Icon as IconifyIcon } from '@iconify/react';
import Portal from '../widgets/Portal';
import { cn } from '../../lib/utils';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const INITIAL_DISPLAY_LIMIT = 80;
const LOAD_MORE_STEP = 60;

const STROKE_PRESETS = [
    { value: 1, label: '1.0' },
    { value: 1.5, label: '1.5' },
    { value: 2, label: '2.0' },
    { value: 2.5, label: '2.5' },
    { value: 3, label: '3.0' }
];

export default function IconPickerModal({
    isOpen,
    onClose,
    target, // { id: string, label: string, currentIconName?: string, currentStrokeWidth?: number, anchorRect?: { top, bottom, left, right, width, height } }
    onSelectIcon,
    onResetIcon,
    onResetAllIcons
}) {
    const [pickerMode, setPickerMode] = useState('single'); // 'single' | 'pack'
    const [activeGlobalPack, setActiveGlobalPack] = useState(() => getStoredGlobalIconPack());
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [activeLibrary, setActiveLibrary] = useState('all'); // 'all' | 'iconify' | 'duo' | 'lucide'
    const [displayLimit, setDisplayLimit] = useState(INITIAL_DISPLAY_LIMIT);
    const [strokeWidth, setStrokeWidth] = useState(2);
    const [selectedIconName, setSelectedIconName] = useState('');
    const [iconifyResults, setIconifyResults] = useState([]);
    const [isSearchingIconify, setIsSearchingIconify] = useState(false);
    const popoutRef = useRef(null);
    const scrollContainerRef = useRef(null);

    // Giữ lại target cuối cùng để animation đóng (exit) có đủ thông tin render mượt mà
    const lastTargetRef = useRef(target);
    if (target) {
        lastTargetRef.current = target;
    }
    const currentTarget = target || lastTargetRef.current;

    // Đồng bộ strokeWidth và selectedIconName khi mở modal
    useEffect(() => {
        if (isOpen && currentTarget) {
            setActiveGlobalPack(getStoredGlobalIconPack());
            setStrokeWidth(currentTarget.currentStrokeWidth || 2);
            setSelectedIconName(currentTarget.currentIconName || '');
            setSearch('');
            setSelectedCategory('All');
            if (currentTarget.currentIconName && isIconifyName(currentTarget.currentIconName)) {
                setActiveLibrary('iconify');
            } else if (currentTarget.currentIconName && (currentTarget.currentIconName.startsWith('duo:') || currentTarget.currentIconName.startsWith('duo-'))) {
                setActiveLibrary('duo');
            } else {
                setActiveLibrary('all');
            }
        }
    }, [isOpen, currentTarget?.id]);

    const duoIcons = useMemo(() => getAllDuoIcons(), []);

    const lucideIcons = useMemo(() => {
        if (!isOpen && !currentTarget) return POPULAR_ICONS;
        return getAllLucideIcons();
    }, [isOpen, currentTarget]);

    // Tìm kiếm và hiển thị Iconify
    useEffect(() => {
        if (activeLibrary !== 'iconify') return;
        if (!search.trim()) {
            setIconifyResults(FEATURED_ICONIFY_LIST.map(item => ({
                id: item.id,
                name: item.id,
                rawName: item.id.split(':').pop(),
                label: item.label,
                category: item.category,
                library: 'iconify'
            })));
            setIsSearchingIconify(false);
            return;
        }

        setIsSearchingIconify(true);
        const timer = setTimeout(() => {
            searchIconifyApi(search.trim(), 80).then((results) => {
                const mapped = results.map(iconId => {
                    const [collection, rawName] = iconId.includes(':') ? iconId.split(':') : ['', iconId];
                    const friendly = rawName.replace(/[-_]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                    return {
                        id: iconId,
                        name: iconId,
                        rawName: rawName,
                        label: friendly,
                        category: collection ? collection.toUpperCase() : 'Iconify',
                        library: 'iconify'
                    };
                });
                setIconifyResults(mapped);
                setIsSearchingIconify(false);
            }).catch(() => {
                setIsSearchingIconify(false);
            });
        }, 300);

        return () => clearTimeout(timer);
    }, [search, activeLibrary]);

    // Lấy danh sách toàn bộ icon an toàn theo thư viện
    const allIcons = useMemo(() => {
        if (activeLibrary === 'solar-duotone') return SOLAR_DUOTONE_LIBRARY_ICONS;
        if (activeLibrary === 'iconify') return iconifyResults;
        if (activeLibrary === 'duo') return duoIcons;
        if (activeLibrary === 'lucide') return lucideIcons;
        return [
            ...SOLAR_DUOTONE_LIBRARY_ICONS,
            ...duoIcons,
            ...FEATURED_ICONIFY_LIST.map(item => ({
                id: item.id,
                name: item.id,
                rawName: item.id.split(':').pop(),
                label: item.label,
                category: item.category,
                library: 'iconify'
            })),
            ...lucideIcons
        ];
    }, [activeLibrary, duoIcons, lucideIcons, iconifyResults]);

    // Reset pagination khi search hoặc đổi category hoặc đổi thư viện
    useEffect(() => {
        setDisplayLimit(INITIAL_DISPLAY_LIMIT);
        if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTop = 0;
        }
    }, [search, selectedCategory, activeLibrary]);

    // Tính toán vị trí Popout tương đối với anchorRect
    const popoutPosition = useMemo(() => {
        const POPOUT_WIDTH = 430;
        const POPOUT_HEIGHT = 530;
        const PADDING = 12;

        if (!currentTarget?.anchorRect) {
            const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
            const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
            return {
                top: `${Math.max(16, (vh - POPOUT_HEIGHT) / 2)}px`,
                left: `${Math.max(16, (vw - POPOUT_WIDTH) / 2)}px`,
                placement: 'center'
            };
        }

        const { top, bottom, left, right, width, height } = currentTarget.anchorRect;
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

        let calculatedLeft = left;
        if (calculatedLeft + POPOUT_WIDTH > vw - PADDING) {
            calculatedLeft = vw - POPOUT_WIDTH - PADDING;
        }
        if (calculatedLeft < PADDING) {
            calculatedLeft = PADDING;
        }

        let calculatedTop = bottom + 8;
        let placement = 'bottom';

        if (calculatedTop + POPOUT_HEIGHT > vh - PADDING) {
            if (top - POPOUT_HEIGHT - 8 >= PADDING) {
                calculatedTop = top - POPOUT_HEIGHT - 8;
                placement = 'top';
            } else {
                calculatedTop = Math.max(PADDING, Math.min(vh - POPOUT_HEIGHT - PADDING, bottom + 8));
                placement = 'middle';
            }
        }

        return {
            top: `${calculatedTop}px`,
            left: `${calculatedLeft}px`,
            placement
        };
    }, [currentTarget]);

    const categories = useMemo(() => {
        if (activeLibrary === 'iconify') {
            const set = new Set(iconifyResults.map(i => i.category));
            return ['All', ...Array.from(set)];
        }
        const ordered = [
            'All',
            '🎨 Duo Icons',
            'Phổ biến',
            'Điều hướng',
            'Bán hàng',
            'Kho vận',
            'Giao dịch',
            'Báo cáo',
            'Tài chính',
            'Thiết bị & Công nghệ',
            'Đối tác',
            'Hệ thống',
            'Tiện ích',
            'Nâng cao',
            'Nông nghiệp',
            'Kho Icon Khác'
        ];
        const existing = new Set(allIcons.map(i => i.category));
        return ordered.filter(cat => 
            cat === 'All' || 
            (cat === '🎨 Duo Icons' && activeLibrary !== 'duo') || 
            (cat === 'Phổ biến' && activeLibrary !== 'duo') || 
            existing.has(cat)
        );
    }, [allIcons, activeLibrary, iconifyResults]);

    const filteredIcons = useMemo(() => {
        if (activeLibrary === 'iconify') {
            if (selectedCategory === 'All') return iconifyResults;
            return iconifyResults.filter(item => item.category === selectedCategory);
        }

        const query = search.trim().toLowerCase();
        let baseList = allIcons;

        if (selectedCategory === '🎨 Duo Icons') {
            baseList = duoIcons;
        } else if (selectedCategory === 'Phổ biến') {
            baseList = POPULAR_ICONS;
        } else if (selectedCategory !== 'All') {
            baseList = allIcons.filter(item => item.category === selectedCategory);
        }

        if (!query) return baseList;

        return baseList.filter(item => {
            return (
                item.name.toLowerCase().includes(query) ||
                (item.rawName && item.rawName.toLowerCase().includes(query)) ||
                (item.label && item.label.toLowerCase().includes(query)) ||
                (item.category && item.category.toLowerCase().includes(query))
            );
        });
    }, [search, selectedCategory, allIcons, duoIcons, activeLibrary, iconifyResults]);

    const visibleIcons = useMemo(() => {
        return filteredIcons.slice(0, displayLimit);
    }, [filteredIcons, displayLimit]);

    const handleScroll = (e) => {
        const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
        if (scrollHeight - scrollTop - clientHeight < 150) {
            if (displayLimit < filteredIcons.length) {
                setDisplayLimit(prev => Math.min(prev + LOAD_MORE_STEP, filteredIcons.length));
            }
        }
    };

    // Khi thay đổi strokeWidth (áp dụng ngay và giữ state)
    const handleStrokeChange = (newStroke) => {
        const clamped = Math.max(0.75, Math.min(3.5, Math.round(newStroke * 4) / 4));
        setStrokeWidth(clamped);
        if (currentTarget?.id) {
            const activeName = selectedIconName || currentTarget.currentIconName;
            onSelectIcon(currentTarget.id, {
                name: activeName,
                strokeWidth: clamped
            });
        }
    };

    // Đóng khi nhấn phím Escape
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    const currentName = selectedIconName || currentTarget?.currentIconName;
    const isGlassTheme = useGlassTheme();
    const rawPopoverGlass = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
    const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const popoverBackdropLayerStyle = isGlassTheme
        ? {
            backgroundColor: rawPopoverGlass.backdropFilter
                ? rawPopoverGlass.backgroundColor
                : (isDarkDoc ? 'rgba(14, 20, 17, 0.90)' : 'rgba(255, 255, 255, 0.90)'),
            ...(rawPopoverGlass.backgroundImage ? { backgroundImage: rawPopoverGlass.backgroundImage } : {}),
            backdropFilter: rawPopoverGlass.backdropFilter || 'blur(20px)',
            WebkitBackdropFilter: rawPopoverGlass.WebkitBackdropFilter || 'blur(20px)',
            transform: 'translateZ(0)',
            contain: 'strict',
        }
        : null;
    const popoverBorderStyle = isGlassTheme
        ? {
            borderColor: rawPopoverGlass.borderColor || (isDarkDoc ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'),
        }
        : {};

    return (
        <Portal>
            <AnimatePresence>
                {isOpen && currentTarget && (
                    <div id="icon-popout-picker" className="fixed inset-0 z-[999999] pointer-events-auto select-none font-sans">
                        {/* Transparent click-outside catcher (true floating Popover, no dark dim) */}
                        <div
                            onClick={onClose}
                            className="fixed inset-0 bg-transparent"
                        />

                        {/* Anchored Theme Glass Popover */}
                        <m.div
                            ref={popoutRef}
                            initial={{
                                opacity: 0,
                                scale: 0.94,
                                y: popoutPosition.placement === 'top' ? 10 : -10,
                            }}
                            animate={{
                                opacity: 1,
                                scale: 1,
                                y: 0,
                            }}
                            exit={{
                                opacity: 0,
                                scale: 0.94,
                                y: popoutPosition.placement === 'top' ? 8 : -8,
                                transition: { duration: 0.14, ease: 'easeOut' }
                            }}
                            transition={{
                                type: "spring",
                                stiffness: 450,
                                damping: 32,
                                mass: 0.72
                            }}
                            style={{
                                position: 'fixed',
                                top: popoutPosition.top,
                                left: popoutPosition.left,
                                width: '440px',
                                maxWidth: 'calc(100vw - 24px)',
                                maxHeight: '560px',
                                willChange: 'transform, opacity',
                                ...popoverBorderStyle,
                            }}
                            className={cn(
                                "rounded-[26px] border shadow-[0_24px_64px_-16px_rgba(0,0,0,0.28)] flex flex-col overflow-hidden z-20 origin-center transform-gpu text-slate-800 dark:text-slate-100",
                                !isGlassTheme && "bg-[#fbf9f4] dark:bg-[#141816] border-black/10 dark:border-white/10"
                            )}
                        >
                            {/* Isolated Static Theme Glass Gradient Backdrop Layer */}
                            {popoverBackdropLayerStyle && (
                                <div
                                    aria-hidden="true"
                                    className="absolute inset-0 pointer-events-none z-0 rounded-[inherit]"
                                    style={popoverBackdropLayerStyle}
                                />
                            )}

                            {/* Header Popover */}
                            <div className="relative z-10 px-4 py-3 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 rounded-xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                                        <Sparkles size={15} strokeWidth={2.4} />
                                    </div>
                                    <div className="min-w-0 truncate">
                                        <h3 className="text-[12.5px] font-black uppercase tracking-tight text-slate-900 dark:text-white leading-tight flex items-center gap-1.5">
                                            <span>Tùy chỉnh icon</span>
                                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/12 dark:bg-primary/20 text-primary font-extrabold tabular-nums">
                                                {pickerMode === 'pack' ? `${ICON_PACKS.length} bộ` : `${allIcons.length}+`}
                                            </span>
                                        </h3>
                                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-semibold truncate mt-0.5">
                                            {pickerMode === 'pack'
                                                ? 'Áp dụng đồng bộ toàn bộ icon trong ứng dụng'
                                                : <>Đổi cho: <strong className="text-primary font-extrabold">{currentTarget.label || currentTarget.id}</strong></>}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    {pickerMode === 'single' && onResetIcon && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                onResetIcon(currentTarget.id);
                                                onClose();
                                            }}
                                            className="px-2.5 py-1 rounded-full bg-rose-500/10 hover:bg-rose-500/18 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-[10px] font-extrabold transition-colors flex items-center gap-1 cursor-pointer"
                                            title="Khôi phục lại icon và độ dày nét mặc định"
                                        >
                                            <RotateCcw size={11} strokeWidth={2.4} />
                                            <span>Mặc định</span>
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="w-7 h-7 rounded-full bg-black/[0.045] hover:bg-black/[0.09] dark:bg-white/[0.06] dark:hover:bg-white/[0.14] flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-rose-500 transition-colors cursor-pointer"
                                        title="Đóng (ESC)"
                                    >
                                        <X size={14} strokeWidth={2.5} />
                                    </button>
                                </div>
                            </div>

                            {/* Top Mode Switcher: Đổi 1 icon vs Đổi theo bộ (Toàn app) */}
                            <div className="relative z-10 px-3.5 pt-2.5 pb-2 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
                                <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-black/[0.045] dark:bg-white/[0.06]">
                                    <button
                                        type="button"
                                        onClick={() => setPickerMode('single')}
                                        className={cn(
                                            "py-1.5 px-2.5 rounded-xl text-[11px] font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                                            pickerMode === 'single'
                                                ? "bg-primary text-white shadow-xs"
                                                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                        )}
                                    >
                                        <Sparkles size={12} />
                                        <span>Đổi 1 icon này</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPickerMode('pack')}
                                        className={cn(
                                            "py-1.5 px-2.5 rounded-xl text-[11px] font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                                            pickerMode === 'pack'
                                                ? "bg-primary text-white shadow-xs"
                                                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                        )}
                                    >
                                        <Palette size={12} />
                                        <span>Đổi theo bộ (Toàn app)</span>
                                    </button>
                                </div>
                            </div>

                            {pickerMode === 'pack' ? (
                                <div
                                    className="relative z-10 flex-1 overflow-y-auto overscroll-contain p-3.5 space-y-2 max-h-[400px] custom-scrollbar"
                                    style={{ willChange: 'scroll-position', transform: 'translateZ(0)' }}
                                >
                                    {ICON_PACKS.map((pack) => {
                                        const isActive = activeGlobalPack === pack.id;
                                        return (
                                            <button
                                                key={pack.id}
                                                type="button"
                                                onClick={() => {
                                                    setStoredGlobalIconPack(pack.id);
                                                    setActiveGlobalPack(pack.id);
                                                }}
                                                className={cn(
                                                    "w-full text-left p-3 rounded-2xl border transition-all cursor-pointer flex flex-col gap-2 active:scale-[0.99]",
                                                    isActive
                                                        ? "bg-primary/[0.1] dark:bg-primary/[0.16] border-primary/40 shadow-xs"
                                                        : "bg-white/75 dark:bg-white/[0.05] border-white/70 dark:border-white/[0.08] hover:border-primary/35 hover:bg-white/95 dark:hover:bg-white/[0.08]"
                                                )}
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                                                {pack.name}
                                                            </span>
                                                            <span className={cn(
                                                                "text-[9px] font-extrabold px-2 py-0.5 rounded-full shrink-0",
                                                                isActive
                                                                    ? "bg-primary text-white"
                                                                    : "bg-black/[0.05] dark:bg-white/10 text-slate-500 dark:text-slate-300"
                                                            )}>
                                                                {pack.badge}
                                                            </span>
                                                        </div>
                                                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                            {pack.desc}
                                                        </p>
                                                    </div>
                                                    {isActive && (
                                                        <div className="w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center shrink-0">
                                                            <Check size={12} strokeWidth={3} />
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Live 5-icon preview strip */}
                                                <div className="flex items-center gap-2 pt-0.5">
                                                    {pack.previewIcons.map((ic) => (
                                                        <div
                                                            key={ic}
                                                            className="w-8 h-8 rounded-xl bg-black/[0.035] dark:bg-white/[0.06] flex items-center justify-center text-primary"
                                                        >
                                                            <IconifyIcon icon={ic} width={18} height={18} />
                                                        </div>
                                                    ))}
                                                </div>
                                            </button>
                                        );
                                    })}

                                    {/* Quick Reset Controls */}
                                    <div className="pt-1 flex items-center gap-2">
                                        {onResetAllIcons && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    onResetAllIcons();
                                                }}
                                                className="flex-1 py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/18 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-[10.5px] font-extrabold transition-colors cursor-pointer"
                                                title="Xóa các icon đã chỉnh sửa lẻ để 100% ăn theo bộ icon"
                                            >
                                                Xóa tùy chỉnh lẻ
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setStoredGlobalIconPack('lucide');
                                                setActiveGlobalPack('lucide');
                                                onResetAllIcons?.();
                                            }}
                                            className="flex-1 py-2 px-3 rounded-xl bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-600 dark:text-slate-300 text-[10.5px] font-extrabold transition-colors cursor-pointer"
                                        >
                                            Khôi phục gốc 100%
                                        </button>
                                    </div>
                                </div>
                            ) : (
                            <>
                            {/* Library Switcher Tabs */}
                            <div className="relative z-10 px-3.5 pt-2 pb-1.5 border-b border-black/[0.05] dark:border-white/[0.07] flex items-center gap-1 shrink-0">
                                {[
                                    { id: 'all', label: 'Tất cả', icon: Sparkles },
                                    { id: 'solar-duotone', label: 'Solar', icon: Palette, title: 'Bộ sẵn 64+ Solar Bold Duotone tuyển chọn cho POS' },
                                    { id: 'iconify', label: 'Iconify', badge: '200K+', icon: Globe, title: 'Kho hơn 200,000+ icons' },
                                    { id: 'duo', label: 'Duo', badge: '91', icon: Layers },
                                    { id: 'lucide', label: 'Lucide', badge: '1.9k', icon: Sliders },
                                ].map((lib) => {
                                    const LibIcon = lib.icon;
                                    const isActive = activeLibrary === lib.id;
                                    return (
                                        <button
                                            key={lib.id}
                                            type="button"
                                            title={lib.title}
                                            onClick={() => { setActiveLibrary(lib.id); setSelectedCategory('All'); }}
                                            className={cn(
                                                "flex-1 py-1.5 px-1.5 rounded-xl text-[10px] font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer",
                                                isActive
                                                    ? "bg-primary text-white shadow-xs"
                                                    : "bg-black/[0.04] dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 hover:bg-primary/12 hover:text-primary"
                                            )}
                                        >
                                            <LibIcon size={11} className="shrink-0" />
                                            <span>{lib.label}</span>
                                            {lib.badge && (
                                                <span className={cn(
                                                    "text-[8px] px-1 rounded-full font-mono font-black hidden sm:inline",
                                                    isActive ? "bg-white/20 text-white" : "bg-black/[0.06] dark:bg-white/10 text-slate-500 dark:text-slate-400"
                                                )}>
                                                    {lib.badge}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Control Stroke Width */}
                            {(activeLibrary === 'all' || activeLibrary === 'lucide') && (
                                <div className="relative z-10 px-3.5 py-2 border-b border-black/[0.05] dark:border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
                                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700 dark:text-slate-200 shrink-0">
                                        <Sliders size={12} className="text-primary" />
                                        <span>Độ dày nét</span>
                                        <span className="px-1.5 py-0.5 rounded-lg bg-primary/12 text-primary font-mono text-[10px]">
                                            {strokeWidth.toFixed(2)}px
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => handleStrokeChange(strokeWidth - 0.25)}
                                            className="w-6 h-6 rounded-full bg-black/[0.05] dark:bg-white/[0.07] hover:bg-primary/15 hover:text-primary flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
                                            title="Giảm độ dày nét"
                                        >
                                            <Minus size={10} />
                                        </button>

                                        <div className="flex items-center gap-1 mx-0.5">
                                            {STROKE_PRESETS.map((p) => {
                                                const isSelected = Math.abs(strokeWidth - p.value) < 0.1;
                                                return (
                                                    <button
                                                        key={p.value}
                                                        type="button"
                                                        onClick={() => handleStrokeChange(p.value)}
                                                        className={cn(
                                                            "px-2 py-0.5 rounded-lg text-[10px] font-extrabold cursor-pointer transition-all tabular-nums",
                                                            isSelected
                                                                ? "bg-primary text-white shadow-xs"
                                                                : "bg-white/75 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-primary/12 hover:text-primary"
                                                        )}
                                                    >
                                                        {p.label}
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => handleStrokeChange(strokeWidth + 0.25)}
                                            className="w-6 h-6 rounded-full bg-black/[0.05] dark:bg-white/[0.07] hover:bg-primary/15 hover:text-primary flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
                                            title="Tăng độ dày nét"
                                        >
                                            <Plus size={10} />
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Search and Category Filter */}
                            <div className="relative z-10 px-3.5 py-2.5 border-b border-black/[0.05] dark:border-white/[0.07] space-y-2 shrink-0">
                                <div className="relative">
                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder={
                                            activeLibrary === 'iconify'
                                                ? "Tìm 200k+ icon toàn cầu (cart, shop, food, bill, car...)"
                                                : activeLibrary === 'duo'
                                                ? "Tìm trong 91 DuoIcons (Bank, Box, User, Car...)"
                                                : "Tìm hơn 1500+ icon (Home, Cart, Bell, User...)"
                                        }
                                        className="w-full h-9 pl-9 pr-8 rounded-2xl bg-white/80 dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-xs font-semibold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition-all"
                                        autoFocus
                                    />
                                    {isSearchingIconify ? (
                                        <Loader2 size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-primary animate-spin" />
                                    ) : search ? (
                                        <button
                                            type="button"
                                            onClick={() => setSearch('')}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-black/[0.06] dark:bg-white/10 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
                                        >
                                            <X size={11} strokeWidth={2.5} />
                                        </button>
                                    ) : null}
                                </div>

                                {/* Category pills */}
                                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                                    {categories.map((cat) => {
                                        const isSelected = selectedCategory === cat;
                                        return (
                                            <button
                                                key={cat}
                                                type="button"
                                                onClick={() => setSelectedCategory(cat)}
                                                className={cn(
                                                    "px-2.5 py-1 rounded-full text-[10px] font-extrabold whitespace-nowrap transition-all shrink-0 cursor-pointer",
                                                    isSelected
                                                        ? "bg-primary text-white shadow-xs"
                                                        : "bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-primary/12 hover:text-primary"
                                                )}
                                            >
                                                {cat === 'All' ? `Tất cả (${filteredIcons.length})` : cat}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Icon Grid (5-column compact, isolated GPU scroll layer) */}
                            <div
                                ref={scrollContainerRef}
                                onScroll={handleScroll}
                                className="relative z-10 flex-1 overflow-y-auto overscroll-contain p-2.5 min-h-[240px] max-h-[290px] custom-scrollbar"
                                style={{ willChange: 'scroll-position', transform: 'translateZ(0)', contain: 'layout paint style' }}
                            >
                                {isSearchingIconify && filteredIcons.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-12 text-slate-400 gap-2">
                                        <Loader2 size={24} className="animate-spin text-primary" />
                                        <p className="text-xs font-bold text-primary">Đang tìm trong 200,000+ Iconify icons...</p>
                                    </div>
                                ) : filteredIcons.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                                        <Search size={28} className="opacity-30 mb-2" />
                                        <p className="text-xs font-bold text-slate-600 dark:text-slate-300">Không tìm thấy icon "{search}"</p>
                                        <p className="text-[10px] opacity-75 mt-0.5">
                                            {activeLibrary === 'iconify'
                                                ? 'Thử gõ từ khóa tiếng Anh ngắn như: cart, money, shop, car, star...'
                                                : 'Thử gõ tên tiếng Anh như: Bank, Box, Store, Star, Key...'}
                                        </p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-5 gap-1.5">
                                        {visibleIcons.map((item) => {
                                            const isIconify = item.library === 'iconify' || isIconifyName(item.name);
                                            const isDuo = !isIconify && (item.library === 'duo' || (item.name && item.name.startsWith('duo:')));
                                            const IconComp = item.component || getLucideIconComponent(item.name);
                                            const isCurrent = currentName === item.name || currentName === item.rawName ||
                                                (item.name && item.name.startsWith('duo:') && currentName === `duo:${item.rawName}`) ||
                                                (currentName && item.name === `duo:${currentName}`) ||
                                                (isIconify && currentName === (item.id || item.name));

                                            return (
                                                <button
                                                    key={item.id || item.name}
                                                    type="button"
                                                    title={`${item.label} (${item.rawName || item.name}) - ${isIconify ? 'Iconify' : isDuo ? 'DuoIcons' : 'Lucide'}`}
                                                    onClick={() => {
                                                        const finalName = item.id || item.name;
                                                        setSelectedIconName(finalName);
                                                        if (isIconify) {
                                                            cacheIconPermanently(finalName);
                                                        }
                                                        onSelectIcon(currentTarget.id, {
                                                            name: finalName,
                                                            library: isIconify ? 'iconify' : (isDuo ? 'duo' : 'lucide'),
                                                            strokeWidth
                                                        });
                                                        onClose();
                                                    }}
                                                    className={cn(
                                                        "group relative flex flex-col items-center justify-center p-2 rounded-2xl border transition-all duration-150 cursor-pointer text-center",
                                                        isCurrent
                                                            ? "bg-primary/12 dark:bg-primary/20 border-primary text-primary shadow-xs ring-1 ring-primary/35"
                                                            : "bg-white/75 dark:bg-white/[0.045] border-white/70 dark:border-white/[0.07] hover:bg-white dark:hover:bg-white/[0.09] hover:border-primary/35 hover:scale-[1.03]"
                                                    )}
                                                >
                                                    {isCurrent && (
                                                        <div className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full text-white flex items-center justify-center shadow-xs z-10 bg-primary">
                                                            <Check size={8} strokeWidth={3} />
                                                        </div>
                                                    )}

                                                    <div className="w-6 h-6 rounded-lg flex items-center justify-center transition-colors text-primary">
                                                        {isIconify ? (
                                                            <IconifyIcon icon={item.id || item.name} width={19} height={19} />
                                                        ) : isDuo ? (
                                                            <IconComp size={18} />
                                                        ) : (
                                                            <IconComp size={17} strokeWidth={strokeWidth} />
                                                        )}
                                                    </div>
                                                    <span className="text-[9.5px] font-bold text-slate-800 dark:text-slate-100 truncate w-full mt-1 leading-tight">
                                                        {item.label}
                                                    </span>
                                                    <span className="text-[7.5px] font-mono text-slate-400 dark:text-slate-500 truncate w-full leading-none mt-0.5">
                                                        {item.rawName || item.name}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                {displayLimit < filteredIcons.length && (
                                    <div className="py-2 text-center">
                                        <button
                                            type="button"
                                            onClick={() => setDisplayLimit(prev => Math.min(prev + LOAD_MORE_STEP * 2, filteredIcons.length))}
                                            className="px-3.5 py-1.5 rounded-full bg-primary/10 hover:bg-primary/18 text-primary text-[10px] font-extrabold cursor-pointer transition-colors"
                                        >
                                            Đang hiện {displayLimit}/{filteredIcons.length} icon — Cuộn hoặc bấm tải thêm
                                        </button>
                                    </div>
                                )}
                            </div>
                            </>
                            )}

                            {/* Footer */}
                            <div className="relative z-10 px-4 py-2.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400 shrink-0">
                                <span className="font-semibold flex items-center gap-1.5">
                                    <Layers size={11} className="text-primary" />
                                    {pickerMode === 'pack' ? (
                                        <span>
                                            Đang dùng: <strong className="text-primary font-extrabold">{ICON_PACKS.find(p => p.id === activeGlobalPack)?.name || 'Lucide'}</strong>
                                        </span>
                                    ) : (
                                        <span className="tabular-nums">
                                            Hiển thị <strong className="text-primary font-extrabold">{filteredIcons.length}</strong> / {allIcons.length} icon
                                        </span>
                                    )}
                                </span>
                                <span className="font-medium">
                                    {pickerMode === 'pack' ? 'Chạm vào bộ để đổi toàn app' : 'Bấm icon bất kỳ để áp dụng'}
                                </span>
                            </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>
        </Portal>
    );
}
