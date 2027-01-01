import React, { useState, useMemo, useEffect, useRef, memo, useCallback } from 'react';
import { Search, X, Check, Sparkles, Type, Star, RotateCcw, Loader2 } from 'lucide-react';
import { m, AnimatePresence } from 'framer-motion';
import {
    GOOGLE_FONTS_VIETNAMESE,
    APP_FONT_WEIGHT_PRESETS,
    getFontWeightPreset,
    loadGoogleFont,
    loadGoogleFontPreview,
    applyGlobalAppFont
} from '../../lib/googleFonts';
import Portal from '../widgets/Portal';
import { cn } from '../../lib/utils';

const CATEGORIES = [
    { key: 'Popular', label: 'Đề xuất' },
    { key: 'All', label: 'Tất cả' },
    { key: 'Sans-serif', label: 'Không chân' },
    { key: 'Serif', label: 'Có chân' },
    { key: 'Display', label: 'Tiêu đề' },
    { key: 'Handwriting', label: 'Viết tay' },
    { key: 'Monospace', label: 'Đều nét' },
];

const getFallbackFamily = (category) => {
    if (category === 'Serif') return 'serif';
    if (category === 'Monospace') return 'monospace';
    if (category === 'Handwriting') return 'cursive';
    return 'sans-serif';
};

/**
 * Lazy-loading Font Card: only fetches the Google Font preview stylesheet
 * when the card actually scrolls near the viewport.
 */
const FontCard = memo(function FontCard({
    font,
    isCurrent,
    isPreviewing,
    isApplying,
    previewText,
    onSelectPreview,
    onApply,
    scrollRootRef,
}) {
    const cardRef = useRef(null);

    useEffect(() => {
        const el = cardRef.current;
        if (!el) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    loadGoogleFontPreview(font.name);
                    observer.disconnect();
                }
            },
            {
                root: scrollRootRef?.current || null,
                rootMargin: '140px 0px',
            }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, [font.name, scrollRootRef]);

    const fontFamily = `'${font.name}', ${getFallbackFamily(font.category)}`;

    return (
        <div
            ref={cardRef}
            onClick={() => onSelectPreview(font)}
            onDoubleClick={() => onApply(font.name)}
            className={cn(
                'relative p-3.5 rounded-2xl border cursor-pointer transition-[border-color,background-color,box-shadow] duration-150 flex flex-col justify-between group select-none',
                isPreviewing
                    ? 'bg-primary/[0.08] dark:bg-emerald-500/[0.12] border-primary dark:border-emerald-400 ring-2 ring-primary/20 dark:ring-emerald-400/20 shadow-sm'
                    : isCurrent
                        ? 'bg-emerald-500/[0.05] border-emerald-600/40 dark:border-emerald-400/40'
                        : 'bg-white/70 dark:bg-white/[0.03] border-[#8b6f47]/18 dark:border-white/10 hover:border-primary/50 dark:hover:border-emerald-400/50'
            )}
        >
            {/* Header row */}
            <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                        {font.name}
                    </span>
                    {font.popular && !isCurrent && (
                        <Star size={10} className="text-amber-500 fill-amber-400 shrink-0" />
                    )}
                </div>
                {isCurrent ? (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-bold bg-primary text-white rounded-md shrink-0 leading-none">
                        <Check size={9} strokeWidth={3} /> Đang dùng
                    </span>
                ) : (
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#8b6f47] dark:text-[#d4a574] px-1.5 py-0.5 bg-[#8b6f47]/10 dark:bg-white/5 rounded-md shrink-0 leading-none">
                        {font.category}
                    </span>
                )}
            </div>

            {/* Live Preview Sample */}
            <div
                className="font-preview-sample py-2.5 my-1 text-slate-900 dark:text-slate-100 border-y border-[#8b6f47]/10 dark:border-white/[0.07] min-h-[50px] flex items-center overflow-hidden"
                style={{ fontFamily }}
            >
                <p className="font-preview-sample text-[15px] truncate leading-snug w-full font-bold">
                    {previewText || 'Hóa đơn bán hàng - 296.000đ'}
                </p>
            </div>

            {/* Action row */}
            <div className="mt-1.5 flex items-center justify-between text-[10px]">
                <span className="text-[9.5px] font-semibold text-slate-400 dark:text-slate-500">
                    {isPreviewing ? 'Đang xem trước' : 'Bấm để xem thử'}
                </span>
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onApply(font.name);
                    }}
                    disabled={isApplying}
                    className={cn(
                        'px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer active:scale-95 flex items-center gap-1',
                        isPreviewing || isCurrent
                            ? 'bg-primary text-white hover:brightness-110 shadow-xs'
                            : 'bg-primary/10 text-primary dark:text-emerald-300 hover:bg-primary hover:text-white'
                    )}
                >
                    {isApplying ? (
                        <>
                            <Loader2 size={10} className="animate-spin" />
                            <span>Đang nạp...</span>
                        </>
                    ) : (
                        <span>Áp dụng</span>
                    )}
                </button>
            </div>
        </div>
    );
});

const INITIAL_BATCH = 24;
const BATCH_STEP = 24;

export default function GoogleFontPickerModal({
    isOpen,
    onClose,
    currentFont,
    onSelectFont
}) {
    const currentCleanName = useMemo(
        () => (currentFont || 'Be Vietnam Pro').replace(/['"]/g, '').split(',')[0].trim(),
        [currentFont]
    );

    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('Popular');
    const [previewText, setPreviewText] = useState('Hóa đơn bán hàng - 296.000đ');
    const [previewFont, setPreviewFont] = useState(null);
    const [weightMode, setWeightMode] = useState(() => localStorage.getItem('app_font_weight_mode') || 'balanced');
    const [loadingFont, setLoadingFont] = useState(null);
    const [visibleCount, setVisibleCount] = useState(INITIAL_BATCH);

    const activeWeightPreset = useMemo(() => getFontWeightPreset(weightMode), [weightMode]);

    const scrollContainerRef = useRef(null);
    const loadMoreRef = useRef(null);
    const searchInputRef = useRef(null);

    // Sync initial preview font & weight mode when opening
    useEffect(() => {
        if (!isOpen) return;
        const savedWeight = localStorage.getItem('app_font_weight_mode') || 'balanced';
        setWeightMode(savedWeight);
        const found = GOOGLE_FONTS_VIETNAMESE.find(
            (f) => f.name.toLowerCase() === currentCleanName.toLowerCase()
        ) || { name: currentCleanName, category: 'Sans-serif' };
        setPreviewFont(found);
        setVisibleCount(INITIAL_BATCH);
        loadGoogleFont(found.name, getFontWeightPreset(savedWeight).maxWeight);

        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose?.();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, currentCleanName, onClose]);

    const filteredFonts = useMemo(() => {
        const q = search.trim().toLowerCase();
        return GOOGLE_FONTS_VIETNAMESE.filter((f) => {
            const matchesSearch = !q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
            if (!matchesSearch) return false;
            if (q) return true; // Search across all categories when typing
            if (selectedCategory === 'Popular') return Boolean(f.popular);
            if (selectedCategory === 'All') return true;
            return f.category === selectedCategory;
        });
    }, [search, selectedCategory]);

    // Reset visible batch when filter changes
    useEffect(() => {
        setVisibleCount(INITIAL_BATCH);
        if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTop = 0;
        }
    }, [search, selectedCategory]);

    // Infinite scroll sentinel to render more cards smoothly
    useEffect(() => {
        if (!isOpen) return;
        const sentinel = loadMoreRef.current;
        if (!sentinel) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    setVisibleCount((prev) => Math.min(prev + BATCH_STEP, filteredFonts.length));
                }
            },
            {
                root: scrollContainerRef.current,
                rootMargin: '200px 0px',
            }
        );
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [isOpen, filteredFonts.length, visibleCount]);

    const visibleFonts = useMemo(
        () => filteredFonts.slice(0, visibleCount),
        [filteredFonts, visibleCount]
    );

    const handleSelectPreview = useCallback((font) => {
        setPreviewFont(font);
        loadGoogleFont(font.name, activeWeightPreset.maxWeight);
    }, [activeWeightPreset.maxWeight]);

    const handleChangeWeightMode = useCallback((nextMode) => {
        setWeightMode(nextMode);
        const targetName = previewFont?.name || currentCleanName;
        loadGoogleFont(targetName, getFontWeightPreset(nextMode).maxWeight);
    }, [previewFont?.name, currentCleanName]);

    const handleApply = useCallback(async (fontName, explicitWeight = null) => {
        if (!fontName) return;
        const finalWeightMode = explicitWeight || weightMode;
        const preset = getFontWeightPreset(finalWeightMode);
        setLoadingFont(fontName);
        try {
            localStorage.setItem('app_font_weight_mode', finalWeightMode);
            await applyGlobalAppFont(fontName, { weightMode: finalWeightMode });
            window.dispatchEvent(new CustomEvent('app_font_changed', { detail: { font: fontName, weightMode: finalWeightMode } }));
            onSelectFont(fontName);
            onClose();
        } catch (e) {
            console.error('Error applying font:', e);
            onSelectFont(fontName);
            onClose();
        } finally {
            setLoadingFont(null);
        }
    }, [weightMode, onSelectFont, onClose]);

    const activePreviewName = previewFont?.name || currentCleanName;
    const activePreviewFamily = `'${activePreviewName}', ${getFallbackFamily(previewFont?.category || 'Sans-serif')}`;

    return (
        <Portal>
            <AnimatePresence>
                {isOpen && (
                    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 font-sans select-none">
                        <m.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.16 }}
                            onClick={onClose}
                            className="fixed inset-0 bg-black/55 transform-gpu"
                        />
                        <m.div
                            initial={{ opacity: 0, scale: 0.96, y: 12 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.97, y: 8 }}
                            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                            className="bg-[#faf8f3] dark:bg-[#0e1510] border border-[#8b6f47]/28 dark:border-white/12 w-full max-w-4xl h-[86vh] max-h-[760px] rounded-3xl shadow-2xl flex flex-col overflow-hidden text-slate-800 dark:text-slate-100 relative z-10 transform-gpu"
                        >
                            {/* Header */}
                            <div className="px-5 py-3.5 border-b border-[#8b6f47]/15 dark:border-white/10 flex items-center justify-between gap-3 bg-[#d4a574]/[0.08] dark:bg-white/[0.02] shrink-0">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#2d5016] to-[#4a7c59] text-white flex items-center justify-center shadow-sm shrink-0">
                                        <Sparkles size={18} />
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="text-sm sm:text-base font-bold uppercase tracking-tight text-[#2d5016] dark:text-[#d4a574] truncate">
                                            Kho Google Fonts Tiếng Việt
                                        </h3>
                                        <p className="text-[11px] text-[#8b6f47] dark:text-slate-400 font-medium truncate">
                                            {GOOGLE_FONTS_VIETNAMESE.length} font chuẩn dấu Tiếng Việt • Nạp lười siêu mượt
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    {(currentCleanName.toLowerCase() !== 'be vietnam pro' || weightMode !== 'balanced') && (
                                        <button
                                            type="button"
                                            onClick={() => handleApply('Be Vietnam Pro', 'balanced')}
                                            className="px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-white/[0.06] hover:bg-primary hover:text-white border border-[#8b6f47]/20 dark:border-white/10 text-[11px] font-bold text-[#6b5334] dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                                            title="Khôi phục font mặc định Be Vietnam Pro (độ dày Vừa)"
                                        >
                                            <RotateCcw size={12} />
                                            <span className="hidden sm:inline">Mặc định</span>
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="w-8 h-8 rounded-full bg-[#8b6f47]/10 hover:bg-rose-500/15 hover:text-rose-600 dark:bg-white/5 text-[#8b6f47] dark:text-[#d4a574] flex items-center justify-center transition-colors cursor-pointer"
                                    >
                                        <X size={17} />
                                    </button>
                                </div>
                            </div>

                            {/* Smart Live POS Preview Banner + Weight Selector */}
                            <div className="px-5 py-3 border-b border-[#8b6f47]/12 dark:border-white/[0.07] bg-white/65 dark:bg-white/[0.025] shrink-0 space-y-2">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                    <div
                                        className="font-preview-sample flex-1 min-w-0"
                                        style={{ fontFamily: activePreviewFamily }}
                                    >
                                        <div className="font-preview-sample flex items-center gap-2 mb-0.5">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-primary dark:text-emerald-400">
                                                Xem trực tiếp: {activePreviewName} ({activeWeightPreset.label} · {activeWeightPreset.maxWeight})
                                            </span>
                                            {activePreviewName.toLowerCase() === currentCleanName.toLowerCase() && (
                                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold leading-none">
                                                    Đang dùng
                                                </span>
                                            )}
                                        </div>
                                        <div className="font-preview-sample flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
                                            <span
                                                className="font-preview-sample text-base sm:text-lg text-slate-900 dark:text-white tracking-tight"
                                                style={{ fontWeight: activeWeightPreset.previewBoldWeight }}
                                            >
                                                CHUYÊN QUẾ • 296,000 đ
                                            </span>
                                            <span
                                                className="font-preview-sample text-xs text-slate-500 dark:text-slate-400"
                                                style={{ fontWeight: activeWeightPreset.previewNormalWeight }}
                                            >
                                                1 THG = 10 CHAI • Đơn giá: 18,000đ
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleApply(activePreviewName)}
                                        disabled={Boolean(loadingFont)}
                                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#2d5016] to-[#4a7c59] text-white text-xs font-bold uppercase tracking-wider hover:brightness-110 active:scale-95 transition-all cursor-pointer shadow-sm shrink-0 flex items-center justify-center gap-1.5 disabled:opacity-60"
                                    >
                                        {loadingFont === activePreviewName ? (
                                            <Loader2 size={13} className="animate-spin" />
                                        ) : (
                                            <Check size={13} strokeWidth={3} />
                                        )}
                                        <span>Áp dụng "{activePreviewName}"</span>
                                    </button>
                                </div>

                                {/* 4-Level Font Weight Selector */}
                                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#8b6f47]/10 dark:border-white/[0.06]">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8b6f47] dark:text-[#d4a574] shrink-0">
                                        Độ dày chữ:
                                    </span>
                                    <div className="flex items-center gap-1 bg-black/[0.04] dark:bg-white/[0.05] p-0.5 rounded-xl border border-[#8b6f47]/15 dark:border-white/10">
                                        {APP_FONT_WEIGHT_PRESETS.map((preset) => {
                                            const active = weightMode === preset.key;
                                            return (
                                                <button
                                                    key={preset.key}
                                                    type="button"
                                                    onClick={() => handleChangeWeightMode(preset.key)}
                                                    className={cn(
                                                        'px-2.5 py-1 rounded-lg text-[10.5px] transition-all cursor-pointer flex items-center gap-1 leading-none',
                                                        active
                                                            ? 'bg-primary text-white shadow-xs font-bold'
                                                            : 'text-[#6b5334] dark:text-slate-300 hover:text-primary hover:bg-white/60 dark:hover:bg-white/10 font-medium'
                                                    )}
                                                >
                                                    <span>{preset.label}</span>
                                                    <span className={cn('text-[9px] font-mono', active ? 'text-white/80' : 'text-slate-400')}>
                                                        {preset.maxWeight}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            {/* Search, Custom Sample & Category Toolbar */}
                            <div className="px-5 py-3 border-b border-[#8b6f47]/10 dark:border-white/5 flex flex-col gap-2.5 bg-black/[0.015] dark:bg-white/[0.01] shrink-0">
                                <div className="flex flex-col sm:flex-row gap-2.5">
                                    {/* Search Input */}
                                    <div className="relative flex-1 sm:max-w-[280px]">
                                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8b6f47]/60" />
                                        <input
                                            ref={searchInputRef}
                                            type="text"
                                            placeholder="Tìm tên font (Inter, Manrope, Lexend...)"
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                            className="w-full pl-9 pr-8 py-1.5 bg-white/80 dark:bg-white/[0.04] border border-[#8b6f47]/22 dark:border-white/10 rounded-xl text-xs font-bold outline-none focus:border-primary dark:focus:border-emerald-400 transition-colors"
                                        />
                                        {search && (
                                            <button
                                                type="button"
                                                onClick={() => setSearch('')}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                            >
                                                <X size={13} />
                                            </button>
                                        )}
                                    </div>

                                    {/* Custom Preview Text */}
                                    <div className="relative flex-1">
                                        <Type size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8b6f47]/50" />
                                        <input
                                            type="text"
                                            value={previewText}
                                            onChange={(e) => setPreviewText(e.target.value)}
                                            placeholder="Gõ chữ tiếng Việt để thử..."
                                            className="w-full pl-8 pr-3 py-1.5 bg-white/80 dark:bg-white/[0.04] border border-[#8b6f47]/18 dark:border-white/10 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 outline-none focus:border-primary dark:focus:border-emerald-400 transition-colors"
                                        />
                                    </div>
                                </div>

                                {/* Category Pills */}
                                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                                    {CATEGORIES.map((cat) => {
                                        const active = !search.trim() && selectedCategory === cat.key;
                                        return (
                                            <button
                                                key={cat.key}
                                                type="button"
                                                onClick={() => {
                                                    setSearch('');
                                                    setSelectedCategory(cat.key);
                                                }}
                                                className={cn(
                                                    'px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition-all whitespace-nowrap cursor-pointer border',
                                                    active
                                                        ? 'bg-primary text-white border-primary shadow-2xs'
                                                        : 'bg-white/60 dark:bg-white/[0.04] text-[#7a6345] dark:text-slate-300 border-[#8b6f47]/15 dark:border-white/10 hover:border-primary/40 hover:text-primary'
                                                )}
                                            >
                                                {cat.label}
                                            </button>
                                        );
                                    })}
                                    <span className="ml-auto text-[10px] font-bold text-slate-400 shrink-0 pl-2">
                                        {filteredFonts.length} font
                                    </span>
                                </div>
                            </div>

                            {/* Virtualized / Lazy-Loaded Font Grid */}
                            <div
                                ref={scrollContainerRef}
                                className="flex-1 overflow-y-auto p-4 sm:p-5 custom-scrollbar bg-transparent"
                                style={{ contain: 'content' }}
                            >
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                    {visibleFonts.map((font) => (
                                        <FontCard
                                            key={font.name}
                                            font={font}
                                            isCurrent={currentCleanName.toLowerCase() === font.name.toLowerCase()}
                                            isPreviewing={activePreviewName.toLowerCase() === font.name.toLowerCase()}
                                            isApplying={loadingFont === font.name}
                                            previewText={previewText}
                                            onSelectPreview={handleSelectPreview}
                                            onApply={handleApply}
                                            scrollRootRef={scrollContainerRef}
                                        />
                                    ))}
                                </div>

                                {/* Infinite scroll sentinel */}
                                {visibleCount < filteredFonts.length && (
                                    <div ref={loadMoreRef} className="py-6 flex items-center justify-center">
                                        <button
                                            type="button"
                                            onClick={() => setVisibleCount((prev) => Math.min(prev + BATCH_STEP, filteredFonts.length))}
                                            className="px-4 py-1.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary dark:text-emerald-300 text-xs font-bold transition-colors cursor-pointer"
                                        >
                                            Tải thêm ({filteredFonts.length - visibleCount} font còn lại)
                                        </button>
                                    </div>
                                )}

                                {filteredFonts.length === 0 && (
                                    <div className="py-16 text-center text-[#8b6f47] flex flex-col items-center gap-2">
                                        <Type size={30} className="opacity-40" />
                                        <p className="text-sm font-bold">Không tìm thấy font phù hợp với "{search}"</p>
                                    </div>
                                )}
                            </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>
        </Portal>
    );
}
