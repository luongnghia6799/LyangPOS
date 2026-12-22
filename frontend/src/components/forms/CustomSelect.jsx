import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { m, AnimatePresence } from 'framer-motion';
import { ChevronDown, Check, Search, X } from 'lucide-react';
import { cn, removeAccents } from '../../lib/utils';

export default function CustomSelect({
    value,
    onChange,
    options = [],
    className,
    buttonClassName,
    dropdownClassName,
    placeholder = "Chọn...",
    icon = null,
    disabled = false,
    searchable,
    searchPlaceholder = "Tìm kiếm...",
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [dropUp, setDropUp] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const [coords, setCoords] = useState(null);
    const containerRef = useRef(null);
    const searchInputRef = useRef(null);
    const listRef = useRef(null);
    const itemRefs = useRef([]);
    const isUsingKeyboardRef = useRef(false);

    // Normalize options if they are simple values
    const normalizedOptions = useMemo(() => {
        return (options || []).map(opt => {
            if (opt === null || opt === undefined) return { value: '', label: '' };
            if (typeof opt === 'object') {
                const val = opt.value !== undefined ? opt.value : (opt.id !== undefined ? opt.id : opt.key);
                const lab = opt.label !== undefined ? opt.label : (opt.name !== undefined ? opt.name : String(val));
                return { ...opt, value: val, label: String(lab) };
            }
            return { value: opt, label: String(opt) };
        });
    }, [options]);

    // Extract raw value if an event-like object was passed as value prop
    const rawValue = useMemo(() => {
        if (value !== null && typeof value === 'object') {
            if ('target' in value && value.target && 'value' in value.target) {
                return value.target.value;
            }
            if ('value' in value) {
                return value.value;
            }
        }
        return value;
    }, [value]);

    const selectedOption = normalizedOptions.find(opt => opt.value === rawValue) ||
        normalizedOptions.find(opt => String(opt.value) === String(rawValue));

    // Enable search if searchable is true or if more than 6 options
    const shouldShowSearch = searchable !== undefined ? searchable : normalizedOptions.length > 6;

    const filteredOptions = useMemo(() => {
        if (!searchTerm.trim()) return normalizedOptions;
        const term = searchTerm.toLowerCase();
        const termNoAccent = removeAccents(term);
        return normalizedOptions.filter(opt => {
            const lab = (opt.label || '').toLowerCase();
            return lab.includes(term) || removeAccents(lab).includes(termNoAccent);
        });
    }, [normalizedOptions, searchTerm]);

    // Measure and store coordinates BEFORE paint to prevent 1-frame top-left flicker
    const measureCoords = () => {
        if (!containerRef.current) return null;
        const rect = containerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const shouldDropUp = spaceBelow < 220 && rect.top > 220;
        setDropUp(shouldDropUp);

        const targetWidth = Math.max(rect.width, 160);
        let left = rect.left;
        if (left + targetWidth > window.innerWidth - 8) {
            left = Math.max(8, window.innerWidth - targetWidth - 8);
        }

        const nextCoords = {
            top: rect.bottom,
            bottom: window.innerHeight - rect.top,
            left: Math.max(8, left),
            width: Math.min(targetWidth, window.innerWidth - 16)
        };
        setCoords(nextCoords);
        return nextCoords;
    };

    // Synchronously update coords before browser paint when opening
    useLayoutEffect(() => {
        if (isOpen) {
            measureCoords();
        }
    }, [isOpen]);

    // Initialize highlight and focus when opening
    useEffect(() => {
        if (isOpen) {
            setSearchTerm('');
            isUsingKeyboardRef.current = false;
            const selectedIdx = normalizedOptions.findIndex(opt =>
                opt.value === rawValue || String(opt.value) === String(rawValue)
            );
            const initialIdx = selectedIdx >= 0 ? selectedIdx : (normalizedOptions.length > 0 ? 0 : -1);
            setHighlightedIndex(initialIdx);

            if (shouldShowSearch) {
                requestAnimationFrame(() => {
                    searchInputRef.current?.focus();
                });
            }

            // Scroll to initial selected item
            requestAnimationFrame(() => {
                if (listRef.current && initialIdx >= 0) {
                    const el = itemRefs.current[initialIdx];
                    if (el) {
                        const itemRect = el.getBoundingClientRect();
                        const listRect = listRef.current.getBoundingClientRect();
                        if (itemRect.top < listRect.top) {
                            listRef.current.scrollTop -= (listRect.top - itemRect.top + 4);
                        } else if (itemRect.bottom > listRect.bottom) {
                            listRef.current.scrollTop += (itemRect.bottom - listRect.bottom + 4);
                        }
                    }
                }
            });
        }
    }, [isOpen]);

    // Reset highlightedIndex when search term changes
    useEffect(() => {
        if (isOpen && searchTerm.trim()) {
            setHighlightedIndex(0);
        }
    }, [searchTerm]);

    // Scroll highlighted item into view
    useEffect(() => {
        if (!isOpen || !listRef.current || highlightedIndex < 0) return;
        const el = itemRefs.current[highlightedIndex];
        if (el) {
            const itemRect = el.getBoundingClientRect();
            const listRect = listRef.current.getBoundingClientRect();
            if (itemRect.top < listRect.top) {
                listRef.current.scrollTop -= (listRect.top - itemRect.top + 4);
            } else if (itemRect.bottom > listRect.bottom) {
                listRef.current.scrollTop += (itemRect.bottom - listRect.bottom + 4);
            }
        }
    }, [highlightedIndex, isOpen]);

    // Handle scroll/resize to close dropdown so it doesn't float away
    useEffect(() => {
        if (!isOpen) return;
        const handleScrollOrResize = (e) => {
            if (e && e.target && (e.target.closest?.('.custom-select-dropdown') || listRef.current?.contains(e.target))) {
                return;
            }
            setIsOpen(false);
        };
        window.addEventListener('scroll', handleScrollOrResize, true);
        window.addEventListener('resize', handleScrollOrResize);
        return () => {
            window.removeEventListener('scroll', handleScrollOrResize, true);
            window.removeEventListener('resize', handleScrollOrResize);
        };
    }, [isOpen]);

    // Handle click outside to close
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target) &&
                !event.target.closest?.('.custom-select-dropdown')
            ) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleToggle = () => {
        if (disabled) return;
        if (!isOpen) measureCoords();
        setIsOpen(!isOpen);
    };

    const handleSelect = (optionValue) => {
        if (disabled) return;
        if (typeof onChange === 'function') {
            const simulatedEvent = {
                target: { value: optionValue, name: '' },
                currentTarget: { value: optionValue },
                value: optionValue
            };

            let prefersEvent = false;
            try {
                const fnStr = Function.prototype.toString.call(onChange);
                if (fnStr.includes('.target') || fnStr.includes("['target']") || fnStr.includes('["target"]')) {
                    prefersEvent = true;
                }
            } catch (e) {
                // Ignore inspection error
            }

            if (prefersEvent) {
                try {
                    onChange(simulatedEvent);
                } catch (err) {
                    try {
                        onChange(optionValue, simulatedEvent);
                    } catch (e2) {
                        console.error("Error in CustomSelect onChange (fallback):", e2);
                    }
                }
            } else {
                try {
                    onChange(optionValue, simulatedEvent);
                } catch (err) {
                    try {
                        onChange(simulatedEvent);
                    } catch (e2) {
                        console.error("Error in CustomSelect onChange (simulated):", e2);
                    }
                }
            }
        }
        setIsOpen(false);
    };

    const handleKeyDown = (e) => {
        if (disabled) return;

        if (!isOpen) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                setIsOpen(true);
            }
            return;
        }

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                e.stopPropagation();
                isUsingKeyboardRef.current = true;
                if (filteredOptions.length > 0) {
                    setHighlightedIndex(prev =>
                        (prev < filteredOptions.length - 1 ? prev + 1 : 0)
                    );
                }
                break;
            case 'ArrowUp':
                e.preventDefault();
                e.stopPropagation();
                isUsingKeyboardRef.current = true;
                if (filteredOptions.length > 0) {
                    setHighlightedIndex(prev =>
                        (prev > 0 ? prev - 1 : filteredOptions.length - 1)
                    );
                }
                break;
            case 'Enter':
                e.preventDefault();
                e.stopPropagation();
                if (filteredOptions.length > 0 && highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
                    handleSelect(filteredOptions[highlightedIndex].value);
                }
                break;
            case 'Escape':
                e.preventDefault();
                e.stopPropagation();
                setIsOpen(false);
                break;
            case 'Tab':
                setIsOpen(false);
                break;
            default:
                break;
        }
    };

    return (
        <div
            ref={containerRef}
            className={cn(
                "relative inline-block text-left min-w-[80px]",
                className
            )}
        >
            <button
                type="button"
                onClick={handleToggle}
                onKeyDown={handleKeyDown}
                disabled={disabled}
                className={cn(
                    "w-full flex items-center justify-between gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all focus:outline-none cursor-pointer select-none",
                    "text-slate-800 dark:text-slate-100",
                    isOpen && "ring-2 ring-primary/20 border-primary/60",
                    disabled && "opacity-50 cursor-not-allowed",
                    buttonClassName
                )}
            >
                <span
                    className={cn(
                        "truncate font-preview-sample flex items-center gap-1.5 min-w-0",
                        !selectedOption && "text-slate-400 dark:text-slate-500 font-normal italic"
                    )}
                    style={selectedOption?.fontFamily ? { fontFamily: selectedOption.fontFamily } : undefined}
                >
                    {(selectedOption?.icon || icon) && (
                        <span className="shrink-0 inline-flex items-center opacity-80">
                            {selectedOption?.icon || icon}
                        </span>
                    )}
                    <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
                </span>
                <ChevronDown
                    size={13}
                    className={cn(
                        "text-slate-400 dark:text-slate-500 transition-transform duration-200 shrink-0",
                        isOpen && "rotate-180 text-primary"
                    )}
                />
            </button>

            {createPortal(
                <AnimatePresence>
                    {isOpen && coords && (
                        <m.div
                            initial={{ opacity: 0, y: dropUp ? 4 : -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: dropUp ? 3 : -3 }}
                            transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
                            tabIndex={-1}
                            onKeyDown={(e) => {
                                if (e.target === searchInputRef.current) return;
                                handleKeyDown(e);
                            }}
                            className={cn(
                                "fixed max-h-64 overflow-hidden rounded-2xl border border-black/[0.08] dark:border-white/[0.1] frosted-glass dropdown-frosted-glass shadow-2xl p-1.5 outline-none z-[99999999] custom-select-dropdown flex flex-col",
                                dropdownClassName
                            )}
                            style={{
                                left: coords.left,
                                width: coords.width,
                                minWidth: '160px',
                                top: dropUp ? 'auto' : coords.top + 6,
                                bottom: dropUp ? coords.bottom + 6 : 'auto',
                            }}
                        >
                            {/* SEARCH BOX IF OPTIONS > 6 */}
                            {shouldShowSearch && (
                                <div className="p-1 mb-1 border-b border-black/[0.06] dark:border-white/[0.08]">
                                    <div className="relative flex items-center">
                                        <Search size={12} className="absolute left-2.5 text-slate-400 pointer-events-none" />
                                        <input
                                            ref={searchInputRef}
                                            type="text"
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            onKeyDown={handleKeyDown}
                                            placeholder={searchPlaceholder}
                                            className="w-full pl-7 pr-7 py-1.5 text-xs font-semibold rounded-lg bg-black/[0.04] dark:bg-white/[0.08] border-none outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                                        />
                                        {searchTerm && (
                                            <button
                                                type="button"
                                                onClick={() => setSearchTerm('')}
                                                className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                            >
                                                <X size={12} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* SCROLLABLE LIST */}
                            <div
                                ref={listRef}
                                onMouseMove={() => { isUsingKeyboardRef.current = false; }}
                                className="max-h-52 overflow-y-auto no-scrollbar space-y-0.5"
                            >
                                {filteredOptions.length > 0 ? (
                                    filteredOptions.map((option, idx) => {
                                        const isSelected = String(option.value) === String(rawValue);
                                        const isClearOption = !option.value && option.value !== 0;
                                        const isHighlighted = highlightedIndex === idx;
                                        return (
                                            <button
                                                key={String(option.value)}
                                                ref={el => (itemRefs.current[idx] = el)}
                                                type="button"
                                                role="option"
                                                aria-selected={isSelected}
                                                onClick={() => handleSelect(option.value)}
                                                onMouseMove={(e) => {
                                                    if (!isUsingKeyboardRef.current && highlightedIndex !== idx && (e.movementX !== 0 || e.movementY !== 0)) {
                                                        setHighlightedIndex(idx);
                                                    }
                                                }}
                                                style={option.fontFamily ? { fontFamily: option.fontFamily, contain: 'layout style' } : { contain: 'layout style' }}
                                                className={cn(
                                                    "pos-search-row relative w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-left cursor-pointer font-preview-sample select-none border",
                                                    isClearOption && !isSelected && "text-slate-400 dark:text-slate-400 italic",
                                                    isSelected
                                                        ? "is-selected bg-primary text-white font-black border-primary shadow-xs"
                                                        : isHighlighted
                                                            ? "is-active"
                                                            : "border-transparent text-slate-700 dark:text-slate-200 font-semibold"
                                                )}
                                            >
                                                {!isSelected && (
                                                    <span
                                                        className={cn(
                                                            "pos-search-accent absolute left-1 top-1.5 bottom-1.5 w-[3px] rounded-full",
                                                            isHighlighted ? "opacity-100" : "opacity-0"
                                                        )}
                                                    />
                                                )}
                                                <span className={cn("pos-search-title truncate flex items-center gap-2 min-w-0", !isSelected && "pl-1")}>
                                                    {option.icon && (
                                                        <span className={cn("shrink-0 inline-flex items-center", isSelected ? "text-current" : "text-primary/80")}>
                                                            {option.icon}
                                                        </span>
                                                    )}
                                                    <span className="truncate">{option.label}</span>
                                                </span>
                                                {isSelected && (
                                                    <Check
                                                        size={14}
                                                        className="shrink-0 text-current"
                                                        strokeWidth={2.5}
                                                    />
                                                )}
                                            </button>
                                        );
                                    })
                                ) : (
                                    <div className="py-3 px-2 text-center text-xs text-slate-400 italic">
                                        Không tìm thấy lựa chọn
                                    </div>
                                )}
                            </div>
                        </m.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </div>
    );
}
