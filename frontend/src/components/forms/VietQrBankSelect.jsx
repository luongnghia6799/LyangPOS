import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, Check, X, Landmark } from 'lucide-react';
import { cn } from '../../lib/utils';
import { VIETQR_BANKS, findVietQrBank, stripVietnameseDiacritics } from '../../lib/vietqr';

export default function VietQrBankSelect({ value = '', onChange, placeholder = 'Chọn ngân hàng VietQR...' }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const containerRef = useRef(null);
    const searchRef = useRef(null);

    const matchedBank = useMemo(() => findVietQrBank(value), [value]);

    const filteredBanks = useMemo(() => {
        const q = stripVietnameseDiacritics(query).toLowerCase().trim();
        if (!q) return VIETQR_BANKS;
        const qCompact = q.replace(/[^a-z0-9]/g, '');
        return VIETQR_BANKS.filter((bank) => {
            const shortNorm = stripVietnameseDiacritics(bank.short).toLowerCase();
            const nameNorm = stripVietnameseDiacritics(bank.name).toLowerCase();
            const codeNorm = bank.code.toLowerCase();
            return (
                shortNorm.includes(q) ||
                nameNorm.includes(q) ||
                codeNorm.includes(q) ||
                bank.bin.includes(qCompact) ||
                bank.aliases.some((a) => a.includes(qCompact))
            );
        });
    }, [query]);

    useEffect(() => {
        if (!open) {
            setQuery('');
            return;
        }
        const timer = setTimeout(() => searchRef.current?.focus(), 20);
        const onClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', onClickOutside);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('mousedown', onClickOutside);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const handleSelect = (bank) => {
        onChange?.(bank.short);
        setOpen(false);
    };

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className={cn(
                    'w-full px-3.5 py-2.5 bg-white/80 dark:bg-slate-950/60 border rounded-xl font-bold text-xs text-left flex items-center justify-between gap-2 transition-all shadow-2xs cursor-pointer outline-none',
                    open
                        ? 'border-emerald-500 ring-1 ring-emerald-500/30'
                        : 'border-stone-300/80 dark:border-slate-700 hover:border-emerald-500/60'
                )}
            >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Landmark size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    {matchedBank ? (
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="text-stone-900 dark:text-emerald-50 font-black truncate">
                                {matchedBank.short}
                            </span>
                            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 shrink-0">
                                {matchedBank.code}
                            </span>
                            <span className="text-[10px] font-mono text-stone-400 dark:text-slate-500 hidden sm:inline shrink-0">
                                BIN {matchedBank.bin}
                            </span>
                        </div>
                    ) : value ? (
                        <span className="text-stone-900 dark:text-emerald-50 font-bold truncate">
                            {value}
                        </span>
                    ) : (
                        <span className="text-stone-400 font-semibold truncate">{placeholder}</span>
                    )}
                </div>

                <ChevronDown
                    size={15}
                    className={cn(
                        'text-stone-400 shrink-0 transition-transform duration-150',
                        open && 'rotate-180 text-emerald-600'
                    )}
                />
            </button>

            {open && (
                <div
                    className="absolute left-0 right-0 top-full mt-1.5 z-[120] rounded-2xl border border-stone-200 dark:border-slate-700 shadow-2xl overflow-hidden"
                    style={{
                        backgroundColor:
                            typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
                                ? 'rgba(15, 23, 20, 0.98)'
                                : 'rgba(255, 255, 255, 0.98)',
                        backdropFilter: 'blur(18px)',
                        WebkitBackdropFilter: 'blur(18px)',
                    }}
                >
                    <div className="p-2 border-b border-stone-200/80 dark:border-slate-800">
                        <div className="relative">
                            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                            <input
                                ref={searchRef}
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Tìm ngân hàng (VD: VCB, MB, LPBank, Lộc Phát, 970449)..."
                                autoComplete="off"
                                className="w-full pl-8 pr-7 py-1.5 text-xs font-bold rounded-lg bg-stone-100/80 dark:bg-slate-800/80 text-stone-900 dark:text-white placeholder:text-stone-400 outline-none focus:ring-1 focus:ring-emerald-500/40"
                            />
                            {query && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setQuery('');
                                        searchRef.current?.focus();
                                    }}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-rose-500 cursor-pointer"
                                >
                                    <X size={13} />
                                </button>
                            )}
                        </div>
                    </div>

                    <ul className="max-h-64 overflow-y-auto custom-scrollbar py-1 m-0 list-none">
                        {filteredBanks.length === 0 ? (
                            <li className="px-3.5 py-5 text-center text-xs font-semibold text-stone-400">
                                Không tìm thấy ngân hàng phù hợp trong danh sách VietQR
                            </li>
                        ) : (
                            filteredBanks.map((bank) => {
                                const isSelected = matchedBank?.bin === bank.bin;
                                return (
                                    <li key={bank.bin}>
                                        <button
                                            type="button"
                                            onClick={() => handleSelect(bank)}
                                            className={cn(
                                                'w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer',
                                                isSelected
                                                    ? 'bg-emerald-500/12 dark:bg-emerald-500/20'
                                                    : 'hover:bg-stone-100 dark:hover:bg-slate-800/80'
                                            )}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5">
                                                    <span
                                                        className={cn(
                                                            'text-xs font-black truncate',
                                                            isSelected
                                                                ? 'text-emerald-700 dark:text-emerald-300'
                                                                : 'text-stone-900 dark:text-slate-100'
                                                        )}
                                                    >
                                                        {bank.short}
                                                    </span>
                                                    <span className="text-[9.5px] font-extrabold px-1.5 py-0.5 rounded bg-stone-200/70 dark:bg-slate-800 text-stone-600 dark:text-slate-300 shrink-0">
                                                        {bank.code}
                                                    </span>
                                                    <span className="text-[9.5px] font-mono text-stone-400 shrink-0">
                                                        {bank.bin}
                                                    </span>
                                                </div>
                                                <p className="text-[10.5px] font-medium text-stone-500 dark:text-slate-400 truncate mt-0.5">
                                                    {bank.name}
                                                </p>
                                            </div>
                                            {isSelected && (
                                                <Check size={15} strokeWidth={2.8} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                            )}
                                        </button>
                                    </li>
                                );
                            })
                        )}
                    </ul>
                </div>
            )}
        </div>
    );
}
