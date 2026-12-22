import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { m, AnimatePresence } from 'framer-motion';
import { Search, X, ChevronDown } from 'lucide-react';
import { cn, removeAccents } from '../../lib/utils';

export default function ComboSearch({
    value,
    onChange,
    onSelect,
    onSearch, // Triggered on Enter or click search
    options = [],
    placeholder = "Tìm kiếm...",
    icon: Icon = Search,
    displayKey = "name",
    valueKey = "name",
    className
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const [dropUp, setDropUp] = useState(false);
    const containerRef = useRef(null);
    const inputRef = useRef(null);
    const listRef = useRef(null);
    const [coords, setCoords] = useState(null);

    const filteredOptions = options.filter(opt => {
        const label = typeof opt === 'string' ? opt : opt[displayKey];
        const sub = typeof opt === 'object' ? `${opt.code || ''} ${opt.phone || ''} ${opt.address || ''}` : '';
        const searchTarget = `${label || ''} ${sub}`.toLowerCase();
        const term = String(value || "").trim().toLowerCase();
        if (!term) return true;
        return searchTarget.includes(term) || removeAccents(searchTarget).includes(removeAccents(term));
    }).slice(0, 50);

    const updateCoords = () => {
        if (containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const shouldDropUp = spaceBelow < 240 && rect.top > 240;
            setDropUp(shouldDropUp);
            const width = Math.max(rect.width, 280);
            let left = rect.left;
            if (left + width > window.innerWidth - 8) {
                left = Math.max(8, window.innerWidth - width - 8);
            }
            setCoords({
                top: rect.bottom,
                bottom: window.innerHeight - rect.top,
                left,
                width: Math.min(width, window.innerWidth - 16)
            });
        }
    };

    useLayoutEffect(() => {
        if (isOpen) updateCoords();
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const handleScrollOrResize = (e) => {
            if (e && e.target && e.target.closest && e.target.closest('.combo-search-dropdown')) {
                return;
            }
            updateCoords();
        };
        window.addEventListener('scroll', handleScrollOrResize, true);
        window.addEventListener('resize', handleScrollOrResize);
        return () => {
            window.removeEventListener('scroll', handleScrollOrResize, true);
            window.removeEventListener('resize', handleScrollOrResize);
        };
    }, [isOpen]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (activeIndex >= 0 && listRef.current) {
            const container = listRef.current;
            const children = container.children;
            if (children && children[activeIndex]) {
                const activeChild = children[activeIndex];
                const containerTop = container.scrollTop;
                const containerBottom = containerTop + container.clientHeight;
                const elemTop = activeChild.offsetTop;
                const elemBottom = elemTop + activeChild.offsetHeight;

                if (elemTop < containerTop) {
                    container.scrollTop = elemTop;
                } else if (elemBottom > containerBottom) {
                    container.scrollTop = elemBottom - container.clientHeight;
                }
            }
        }
    }, [activeIndex]);

    const handleKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!isOpen) {
                updateCoords();
                setIsOpen(true);
            }
            setActiveIndex(prev => (prev < filteredOptions.length - 1 ? prev + 1 : prev));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex(prev => (prev > 0 ? prev - 1 : 0));
        } else if (e.key === 'Enter') {
            if (isOpen && activeIndex >= 0 && filteredOptions[activeIndex]) {
                e.preventDefault();
                handleSelect(filteredOptions[activeIndex]);
            } else {
                onSearch?.();
                setIsOpen(false);
            }
        } else if (e.key === 'Escape') {
            setIsOpen(false);
        }
    };

    const handleSelect = (opt) => {
        const val = typeof opt === 'string' ? opt : opt[valueKey];
        onChange(val);
        setIsOpen(false);
        setActiveIndex(-1);
        if (onSelect) {
            onSelect(val, opt);
        } else if (onSearch) {
            onSearch();
        }
    };

    return (
        <div className={cn("relative flex-1 min-w-[180px]", className)} ref={containerRef}>
            <Icon className="absolute left-3 top-1/2 -translate-y-1/2 text-primary/70 z-10 pointer-events-none" size={14} />
            <input
                ref={inputRef}
                type="text"
                placeholder={placeholder}
                value={value}
                onChange={(e) => {
                    onChange(e.target.value);
                    updateCoords();
                    setIsOpen(true);
                    setActiveIndex(0);
                }}
                onFocus={() => {
                    updateCoords();
                    setIsOpen(true);
                }}
                onKeyDown={handleKeyDown}
                className="w-full pl-8 pr-14 py-1.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl focus:outline-none font-bold transition-all text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
            />
            {value && (
                <button
                    type="button"
                    onClick={() => { onChange(''); inputRef.current?.focus(); }}
                    className="absolute right-7 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 transition-colors z-10"
                >
                    <X size={13} />
                </button>
            )}
            <button
                type="button"
                onClick={() => {
                    if (!isOpen) updateCoords();
                    setIsOpen(!isOpen);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-primary transition-colors z-10"
            >
                <ChevronDown size={14} className={cn("transition-transform duration-200", isOpen && "rotate-180 text-primary")} />
            </button>

            {createPortal(
                <AnimatePresence>
                    {isOpen && coords && filteredOptions.length > 0 && (
                        <m.div
                            initial={{ opacity: 0, y: dropUp ? -4 : 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: dropUp ? -3 : 3 }}
                            transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
                            className="combo-search-dropdown fixed max-h-64 overflow-y-auto no-scrollbar rounded-2xl border border-black/[0.08] dark:border-white/[0.1] frosted-glass dropdown-frosted-glass shadow-2xl p-1.5 outline-none z-[99999999]"
                            style={{
                                left: coords.left,
                                width: coords.width,
                                minWidth: '240px',
                                top: dropUp ? 'auto' : coords.top + 6,
                                bottom: dropUp ? coords.bottom + 6 : 'auto',
                            }}
                        >
                            <div ref={listRef} className="py-0.5 space-y-0.5">
                                {filteredOptions.map((opt, idx) => {
                                    const label = typeof opt === 'string' ? opt : opt[displayKey];
                                    const subLabel = typeof opt === 'object' ? (opt.code || opt.phone || opt.unit || null) : null;
                                    const isSelected = String(label).toLowerCase() === String(value || "").toLowerCase();
                                    const isActive = idx === activeIndex;

                                    return (
                                        <div
                                            key={idx}
                                            onMouseDown={(e) => {
                                                e.preventDefault();
                                                handleSelect(opt);
                                            }}
                                            onMouseMove={(e) => {
                                                if (!isActive && (e.movementX !== 0 || e.movementY !== 0)) {
                                                    setActiveIndex(idx);
                                                }
                                            }}
                                            style={{ contain: 'layout style' }}
                                            className={cn(
                                                "pos-search-row relative px-3 py-2 rounded-xl cursor-pointer flex items-center justify-between gap-2 text-xs font-bold select-none border",
                                                isActive
                                                    ? "is-active"
                                                    : isSelected
                                                        ? "bg-primary/10 border-primary/20 text-primary font-black"
                                                        : "border-transparent text-slate-800 dark:text-slate-100"
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    "pos-search-accent absolute left-1 top-1.5 bottom-1.5 w-[3px] rounded-full",
                                                    isActive ? "opacity-100" : "opacity-0"
                                                )}
                                            />
                                            <span className="pos-search-title truncate pl-1 font-extrabold">{label}</span>
                                            {subLabel && (
                                                <span className="pos-search-code text-[10px] font-bold uppercase shrink-0 px-1.5 py-0.5 bg-black/[0.05] dark:bg-white/[0.08] text-slate-500 dark:text-slate-400 rounded-md tabular-nums">
                                                    {subLabel}
                                                </span>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </m.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </div>
    );
}
