import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import { X, CreditCard, Calendar, ArrowRight, Trash2 } from 'lucide-react';
import { cn, formatNumber, getLocalDateString } from '../../lib/utils';
import Portal from '../widgets/Portal';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const QUICK_ADD_AMOUNTS = [
    { label: '+100k', value: 100_000 },
    { label: '+500k', value: 500_000 },
    { label: '+1tr', value: 1_000_000 },
    { label: '+2tr', value: 2_000_000 },
    { label: '+5tr', value: 5_000_000 },
];

const DEBT_NOTE_CHIPS = {
    plus: ['Nợ tiền hàng', 'Nợ tiền phân', 'Mượn tiền mặt', 'Ghi sổ tay'],
    minus: ['Trả bớt nợ', 'Cấn trừ hàng', 'Mình nợ NCC', 'Ghi sổ tay'],
};

const SMART_BACKDROP_MOTION = {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } },
    exit: { opacity: 0, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } },
};

const SMART_CARD_MOTION = {
    initial: { opacity: 0, scale: 0.9, y: 26 },
    animate: {
        opacity: 1,
        scale: 1,
        y: 0,
        transition: { type: 'spring', stiffness: 430, damping: 30, mass: 0.85 },
    },
    exit: {
        opacity: 0,
        scale: 0.93,
        y: 18,
        transition: { duration: 0.17, ease: [0.4, 0, 1, 1] },
    },
};

const QuickDebtModal = ({ isOpen, onClose, partner, onSave, initialData = null }) => {
    const isGlassTheme = useGlassTheme();
    const modalGlassStyle = useCardGlassStyle({ opacityScale: 1.45, includeGlow: false });
    const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

    const cardGlassSurface = isGlassTheme
        ? {
            willChange: 'transform, opacity',
            backgroundColor: modalGlassStyle.backgroundColor || (isDarkDoc ? 'rgba(14, 20, 17, 0.88)' : 'rgba(255, 255, 255, 0.88)'),
            ...(modalGlassStyle.backgroundImage ? { backgroundImage: modalGlassStyle.backgroundImage } : {}),
            borderColor: modalGlassStyle.borderColor || (isDarkDoc ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'),
            ...(modalGlassStyle.boxShadow ? { boxShadow: modalGlassStyle.boxShadow } : {}),
            ...(modalGlassStyle.backdropFilter ? { backdropFilter: modalGlassStyle.backdropFilter, WebkitBackdropFilter: modalGlassStyle.WebkitBackdropFilter } : {}),
        }
        : { willChange: 'transform, opacity' };

    const [amount, setAmount] = useState('');
    const [date, setDate] = useState(() => getLocalDateString());
    const [day, setDay] = useState(new Date().getDate().toString().padStart(2, '0'));
    const [month, setMonth] = useState((new Date().getMonth() + 1).toString().padStart(2, '0'));
    const [year, setYear] = useState(new Date().getFullYear().toString());
    const [note, setNote] = useState('');
    const [debtType, setDebtType] = useState('plus'); // 'plus' = Họ nợ mình, 'minus' = Mình nợ họ
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Keep last valid partner during exit animation
    const lastPartnerRef = useRef(partner);
    if (partner) lastPartnerRef.current = partner;
    const activePartner = partner || lastPartnerRef.current;

    const amountRef = useRef(null);
    const dayRef = useRef(null);
    const monthRef = useRef(null);
    const yearRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            let dObj = new Date();
            if (initialData) {
                const val = initialData.amount;
                setAmount(Math.abs(val).toString());
                setDebtType(val >= 0 ? 'plus' : 'minus');
                const d = getLocalDateString(initialData.date);
                dObj = new Date(initialData.date);
                setDate(d);
                setNote(initialData.note || '');
            } else {
                setAmount('');
                setDebtType('plus');
                const d = getLocalDateString();
                dObj = new Date();
                setDate(d);
                setNote('');
            }
            setDay(dObj.getDate().toString().padStart(2, '0'));
            setMonth((dObj.getMonth() + 1).toString().padStart(2, '0'));
            setYear(dObj.getFullYear().toString());
            setError(null);
            requestAnimationFrame(() => amountRef.current?.focus());
        }
    }, [isOpen, initialData]);

    useEffect(() => {
        if (day.length === 2 && month.length === 2 && year.length === 4) {
            setDate(`${year}-${month}-${day}`);
        }
    }, [day, month, year]);

    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    const handleDayChange = (e) => {
        const val = e.target.value.replace(/\D/g, '').slice(0, 2);
        setDay(val);
        if (val.length === 2) monthRef.current?.focus();
    };

    const handleMonthChange = (e) => {
        const val = e.target.value.replace(/\D/g, '').slice(0, 2);
        setMonth(val);
        if (val.length === 2) yearRef.current?.focus();
    };

    const handleYearChange = (e) => {
        const val = e.target.value.replace(/\D/g, '').slice(0, 4);
        setYear(val);
    };

    const handleKeyDown = (e, field) => {
        if (e.key === 'Backspace') {
            if (field === 'month' && !month) dayRef.current?.focus();
            if (field === 'year' && !year) monthRef.current?.focus();
        }
    };

    const applyDateOffset = (daysOffset) => {
        const dObj = new Date();
        dObj.setDate(dObj.getDate() + daysOffset);
        const y = dObj.getFullYear().toString();
        const mStr = (dObj.getMonth() + 1).toString().padStart(2, '0');
        const dStr = dObj.getDate().toString().padStart(2, '0');
        setYear(y);
        setMonth(mStr);
        setDay(dStr);
        setDate(`${y}-${mStr}-${dStr}`);
    };

    const handleQuickAdd = (delta) => {
        const next = Math.max(0, (parseFloat(amount) || 0) + delta);
        setAmount(String(Math.round(next)));
        amountRef.current?.focus();
    };

    const handleAppendNoteChip = (chip) => {
        setNote((prev) => {
            const trimmed = prev.trim();
            if (!trimmed) return chip;
            if (trimmed.toLowerCase().includes(chip.toLowerCase())) return prev;
            return `${trimmed} • ${chip}`;
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!activePartner) return;
        setError(null);
        const floatAmount = parseFloat(amount);
        if (!amount || floatAmount <= 0) {
            setError('Vui lòng nhập số tiền hợp lệ');
            return;
        }

        const finalAmount = debtType === 'plus' ? floatAmount : -floatAmount;

        setLoading(true);
        try {
            let res;
            if (initialData) {
                res = await axios.put(`/api/vouchers/${initialData.id}`, {
                    amount: finalAmount,
                    date,
                    note
                });
            } else {
                res = await axios.post(`/api/partners/${activePartner.id}/quick-debt`, {
                    amount: finalAmount,
                    date,
                    note
                });
            }
            const syncChannel = new BroadcastChannel('pos_data_sync');
            syncChannel.postMessage({ type: 'PARTNER_UPDATED', partnerId: activePartner.id });
            syncChannel.close();

            onSave(res.data);
            onClose();
        } catch (err) {
            setError(err.response?.data?.error || 'Có lỗi xảy ra khi ghi nợ');
        } finally {
            setLoading(false);
        }
    };

    const isPlus = debtType === 'plus';
    const numericAmount = parseFloat(amount) || 0;
    const currentDebt = Number(activePartner?.debt_balance || 0);
    const oldEditVal = initialData ? Number(initialData.amount || 0) : 0;
    const baseDebt = initialData ? (currentDebt - oldEditVal) : currentDebt;
    const projectedDebt = baseDebt + (isPlus ? numericAmount : -numericAmount);
    const todayStr = getLocalDateString();
    const isToday = date === todayStr;

    return (
        <Portal zIndex={2000000}>
            <AnimatePresence>
                {isOpen && activePartner && (
                    <div
                        className="fixed inset-0 z-[2000000] flex items-center justify-center p-3.5 sm:p-4 select-none font-sans"
                        style={{ zIndex: 2000000 }}
                    >
                        {/* Backdrop */}
                        <m.div
                            key="quick-debt-backdrop"
                            {...SMART_BACKDROP_MOTION}
                            onClick={onClose}
                            className="fixed inset-0 bg-slate-950/45 dark:bg-black/65 backdrop-blur-[5px] transform-gpu"
                        />

                        {/* Modal Card */}
                        <m.div
                            key="quick-debt-card"
                            {...SMART_CARD_MOTION}
                            className={cn(
                                "w-full max-w-[424px] rounded-[24px] flex flex-col relative z-10 overflow-hidden transform-gpu",
                                isGlassTheme
                                    ? "border shadow-[0_24px_60px_-14px_rgba(0,0,0,0.38)] text-slate-900 dark:text-white"
                                    : "bg-[#fcfaf5] dark:bg-[#161412] shadow-[0_24px_56px_-14px_rgba(0,0,0,0.42)] border border-[#8b6f47]/25 dark:border-[#d4a574]/25 text-foreground"
                            )}
                            style={cardGlassSurface}
                        >
                            {/* Dynamic Top Accent Bar */}
                            <div className="quick-modal-accent-bar h-[3px] w-full shrink-0">
                                <div className={cn(
                                    "h-full w-full transition-colors duration-300",
                                    isPlus
                                        ? "bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600"
                                        : "bg-gradient-to-r from-amber-500 via-orange-400 to-amber-600"
                                )} />
                            </div>

                            {/* Compact Header */}
                            <div className={cn(
                                "px-4 py-3 flex items-center justify-between gap-3 border-b relative z-10",
                                isGlassTheme
                                    ? "border-black/[0.06] dark:border-white/[0.08] bg-black/[0.015] dark:bg-white/[0.02]"
                                    : "border-[#8b6f47]/15 dark:border-[#d4a574]/15 bg-[#f7f3ea]/60 dark:bg-white/[0.02]"
                            )}>
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <m.div
                                        key={debtType}
                                        initial={{ scale: 0.85, rotate: -8 }}
                                        animate={{ scale: 1, rotate: 0 }}
                                        transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                                        className={cn(
                                            "w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0",
                                            isPlus
                                                ? "bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-600/20"
                                                : "bg-gradient-to-br from-amber-500 to-orange-600 shadow-amber-600/20"
                                        )}
                                    >
                                        <CreditCard size={17} strokeWidth={2.2} />
                                    </m.div>
                                    <div className="min-w-0">
                                        <h3 className={cn(
                                            "text-[15px] font-black tracking-tight leading-tight truncate",
                                            isGlassTheme ? "text-slate-900 dark:text-white" : "text-[#1b221c] dark:text-[#f5f0e7]"
                                        )}>
                                            {initialData ? 'Sửa Nợ Sổ Tay' : 'Ghi Nợ Nhanh'}
                                        </h3>
                                        <p className={cn(
                                            "text-[11px] font-semibold mt-0.5 truncate",
                                            isGlassTheme ? "text-slate-500 dark:text-slate-400" : "text-[#7a6b55] dark:text-[#c4b49a]"
                                        )}>
                                            Khách: <span className={cn("font-black", isGlassTheme ? "text-slate-800 dark:text-slate-100" : "text-[#1b221c] dark:text-[#f5f0e7]")}>{activePartner.name}</span>
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className={cn(
                                        "w-8 h-8 flex items-center justify-center rounded-full transition-all duration-200 hover:rotate-90 active:scale-90 shrink-0 cursor-pointer border",
                                        isGlassTheme
                                            ? "bg-black/[0.04] dark:bg-white/[0.06] border-transparent hover:bg-rose-500/15 hover:text-rose-500 text-slate-500 dark:text-slate-400"
                                            : "bg-white/80 dark:bg-white/[0.05] border-[#8b6f47]/20 dark:border-[#d4a574]/20 hover:bg-rose-500/12 hover:text-rose-600 text-[#6e5d45] dark:text-[#c4b49a]"
                                    )}
                                    title="Đóng (Esc)"
                                >
                                    <X size={15} strokeWidth={2.4} />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="flex flex-col">
                                <div className="p-4 space-y-3">
                                    <AnimatePresence mode="popLayout">
                                        {error && (
                                            <m.div
                                                key="qd-err"
                                                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                                                className="bg-rose-500/10 text-rose-600 dark:text-rose-400 px-3 py-2 rounded-xl text-xs font-bold border border-rose-500/20"
                                            >
                                                {error}
                                            </m.div>
                                        )}
                                    </AnimatePresence>

                                    {/* Animated Sliding Segmented Control */}
                                    <div className={cn(
                                        "relative grid grid-cols-2 p-1 rounded-xl border",
                                        isGlassTheme
                                            ? "bg-black/[0.04] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08]"
                                            : "bg-[#f3eee4] dark:bg-white/[0.05] border-[#8b6f47]/15 dark:border-[#d4a574]/18"
                                    )}>
                                        {[
                                            { id: 'plus', label: 'Họ nợ mình (+)', activeClass: 'bg-gradient-to-r from-emerald-600 to-teal-600 shadow-sm shadow-emerald-600/25' },
                                            { id: 'minus', label: 'Mình nợ họ (-)', activeClass: 'bg-gradient-to-r from-amber-600 to-orange-600 shadow-sm shadow-amber-600/25' },
                                        ].map((item) => {
                                            const active = debtType === item.id;
                                            return (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    onClick={() => setDebtType(item.id)}
                                                    className={cn(
                                                        "relative py-1.5 rounded-lg text-[11.5px] font-black uppercase tracking-wider transition-colors cursor-pointer z-10",
                                                        active
                                                            ? "text-white"
                                                            : isGlassTheme
                                                                ? "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                                                : "text-[#6e5d45] dark:text-[#c4b49a] hover:text-[#1b221c] dark:hover:text-white"
                                                    )}
                                                >
                                                    {active && (
                                                        <m.div
                                                            layoutId="quick-debt-type-pill"
                                                            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                                                            className={cn("absolute inset-0 rounded-lg -z-10", item.activeClass)}
                                                        />
                                                    )}
                                                    {item.label}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {/* Live Before -> After Debt Preview Card */}
                                    <div className={cn(
                                        "rounded-xl px-3.5 py-2.5 border",
                                        isGlassTheme
                                            ? "bg-white/55 dark:bg-white/[0.04] border-black/[0.07] dark:border-white/[0.08]"
                                            : "bg-white/85 dark:bg-white/[0.035] border-[#8b6f47]/18 dark:border-[#d4a574]/18"
                                    )}>
                                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                                            <div className="min-w-0">
                                                <div className={cn(
                                                    "text-[9.5px] font-extrabold uppercase tracking-wider",
                                                    isGlassTheme ? "text-slate-400" : "text-[#8b7a62] dark:text-[#b7a589]"
                                                )}>
                                                    Dư nợ hiện tại
                                                </div>
                                                <div className={cn(
                                                    "text-[14px] font-black tabular-nums truncate mt-0.5 leading-snug",
                                                    baseDebt > 0 ? "text-rose-600 dark:text-rose-400" : isGlassTheme ? "text-slate-800 dark:text-slate-100" : "text-[#1b221c] dark:text-[#f5f0e7]"
                                                )}>
                                                    {formatNumber(Math.abs(baseDebt))} <span className="text-[11px] font-bold opacity-75">đ</span>
                                                </div>
                                                <div className={cn(
                                                    "text-[10px] font-bold truncate",
                                                    baseDebt > 0 ? "text-rose-500" : baseDebt < 0 ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"
                                                )}>
                                                    {baseDebt > 0 ? 'Khách nợ' : baseDebt < 0 ? 'Mình nợ (Dư)' : 'Không có nợ'}
                                                </div>
                                            </div>

                                            <div className={cn(
                                                "w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors border",
                                                numericAmount > 0
                                                    ? isPlus
                                                        ? "bg-emerald-500/12 border-emerald-500/25 text-emerald-600 dark:text-emerald-400"
                                                        : "bg-amber-500/12 border-amber-500/25 text-amber-600 dark:text-amber-400"
                                                    : "bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08] text-slate-400"
                                            )}>
                                                <ArrowRight size={13} strokeWidth={2.5} />
                                            </div>

                                            <div className="min-w-0 text-right">
                                                <div className={cn(
                                                    "text-[9.5px] font-extrabold uppercase tracking-wider",
                                                    isGlassTheme ? "text-slate-400" : "text-[#8b7a62] dark:text-[#b7a589]"
                                                )}>
                                                    Sau ghi nợ
                                                </div>
                                                <div className={cn(
                                                    "text-[14px] font-black tabular-nums truncate mt-0.5 leading-snug transition-colors",
                                                    projectedDebt > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
                                                )}>
                                                    {formatNumber(Math.abs(projectedDebt))} <span className="text-[11px] font-bold opacity-75">đ</span>
                                                </div>
                                                <div className={cn(
                                                    "text-[10px] font-bold truncate",
                                                    projectedDebt === 0
                                                        ? "text-emerald-600 dark:text-emerald-400"
                                                        : projectedDebt > 0
                                                            ? "text-rose-500"
                                                            : "text-amber-600 dark:text-amber-400"
                                                )}>
                                                    {projectedDebt === 0 ? 'Hết nợ ✓' : projectedDebt > 0 ? 'Khách nợ' : 'Mình nợ'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Hero Amount Input + Quick Chips */}
                                    <div className="space-y-1.5">
                                        <label className={cn(
                                            "block text-[10px] font-black uppercase tracking-[0.08em] px-0.5 leading-none",
                                            isGlassTheme ? "text-slate-500 dark:text-slate-400" : "text-[#6e5d45] dark:text-[#c4b49a]"
                                        )}>
                                            Số tiền ({isPlus ? 'Họ nợ thêm' : 'Mình nợ / Trả bớt'}) <span className="text-rose-500">*</span>
                                        </label>

                                        {/* Wrapper owns border & focus ring so global transparent-input rules never hide it */}
                                        <div className={cn(
                                            "relative flex items-center h-[54px] rounded-xl border-2 px-3 transition-all",
                                            isGlassTheme
                                                ? "bg-white/80 dark:bg-black/25"
                                                : "bg-white dark:bg-[#1e1b18]",
                                            isPlus
                                                ? "border-emerald-500/30 focus-within:border-emerald-500 dark:focus-within:border-emerald-400 focus-within:ring-4 focus-within:ring-emerald-500/12"
                                                : "border-amber-500/30 focus-within:border-amber-500 dark:focus-within:border-amber-400 focus-within:ring-4 focus-within:ring-amber-500/12"
                                        )}>
                                            <input
                                                ref={amountRef}
                                                type="text"
                                                inputMode="numeric"
                                                required
                                                className={cn(
                                                    "w-full h-full bg-transparent border-0 outline-none text-right pr-2 text-[26px] leading-none font-black tabular-nums placeholder:text-slate-300 dark:placeholder:text-slate-600",
                                                    isPlus
                                                        ? "text-emerald-700 dark:text-emerald-400"
                                                        : "text-amber-600 dark:text-amber-400"
                                                )}
                                                placeholder="0"
                                                value={amount ? formatNumber(parseFloat(amount)) : ''}
                                                onChange={(e) => {
                                                    const rawVal = e.target.value.replace(/\D/g, '');
                                                    setAmount(rawVal);
                                                }}
                                            />
                                            {amount ? (
                                                <button
                                                    type="button"
                                                    onClick={() => { setAmount(''); amountRef.current?.focus(); }}
                                                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-black/[0.05] dark:bg-white/[0.08] text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                                    title="Xóa số tiền"
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            ) : (
                                                <span className={cn(
                                                    "shrink-0 px-2 py-1 rounded-md text-[11px] font-black pointer-events-none select-none",
                                                    isPlus
                                                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                                        : "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                                )}>
                                                    đ
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                            {QUICK_ADD_AMOUNTS.map((chip) => (
                                                <button
                                                    key={chip.label}
                                                    type="button"
                                                    onClick={() => handleQuickAdd(chip.value)}
                                                    className={cn(
                                                        "px-2 py-1 rounded-lg text-[10.5px] font-extrabold tabular-nums transition-all active:scale-95 cursor-pointer border",
                                                        isGlassTheme
                                                            ? "bg-white/60 dark:bg-white/[0.06] hover:bg-primary/10 hover:border-primary/30 text-slate-700 dark:text-slate-200 border-black/[0.07] dark:border-white/[0.09]"
                                                            : "bg-white dark:bg-white/[0.05] hover:bg-black/[0.04] text-[#2c251b] dark:text-[#e5dac8] border-[#8b6f47]/20 dark:border-[#d4a574]/20"
                                                    )}
                                                >
                                                    {chip.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Compact Date Row with Today / Yesterday shortcuts */}
                                    <div className="flex items-center gap-2">
                                        <div className={cn(
                                            "flex items-center gap-1 relative px-2.5 rounded-xl border transition-all flex-1 h-[38px]",
                                            isGlassTheme
                                                ? "bg-white/60 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1] focus-within:border-primary"
                                                : "bg-white dark:bg-[#1e1b18] border-[#8b6f47]/22 dark:border-[#d4a574]/22 focus-within:border-[#8b6f47]"
                                        )}>
                                            <div className="flex items-center gap-0.5 flex-1">
                                                <input
                                                    ref={dayRef}
                                                    type="text"
                                                    placeholder="DD"
                                                    className={cn(
                                                        "w-6 bg-transparent border-0 outline-none font-black text-xs text-center font-mono",
                                                        isGlassTheme ? "text-slate-900 dark:text-white" : "text-[#1b221c] dark:text-[#f5f0e7]"
                                                    )}
                                                    value={day}
                                                    onChange={handleDayChange}
                                                    onFocus={e => e.target.select()}
                                                />
                                                <span className="text-slate-400 text-xs font-bold">/</span>
                                                <input
                                                    ref={monthRef}
                                                    type="text"
                                                    placeholder="MM"
                                                    className={cn(
                                                        "w-6 bg-transparent border-0 outline-none font-black text-xs text-center font-mono",
                                                        isGlassTheme ? "text-slate-900 dark:text-white" : "text-[#1b221c] dark:text-[#f5f0e7]"
                                                    )}
                                                    value={month}
                                                    onChange={handleMonthChange}
                                                    onKeyDown={e => handleKeyDown(e, 'month')}
                                                    onFocus={e => e.target.select()}
                                                />
                                                <span className="text-slate-400 text-xs font-bold">/</span>
                                                <input
                                                    ref={yearRef}
                                                    type="text"
                                                    placeholder="YYYY"
                                                    className={cn(
                                                        "w-11 bg-transparent border-0 outline-none font-black text-xs text-center font-mono",
                                                        isGlassTheme ? "text-slate-900 dark:text-white" : "text-[#1b221c] dark:text-[#f5f0e7]"
                                                    )}
                                                    value={year}
                                                    onChange={handleYearChange}
                                                    onKeyDown={e => handleKeyDown(e, 'year')}
                                                    onFocus={e => e.target.select()}
                                                />
                                            </div>

                                            <div className="relative shrink-0">
                                                <input
                                                    type="date"
                                                    className="absolute inset-0 opacity-0 cursor-pointer z-10"
                                                    value={date}
                                                    onChange={(e) => {
                                                        const newDate = e.target.value;
                                                        if (!newDate) return;
                                                        setDate(newDate);
                                                        const parts = newDate.split('-');
                                                        setYear(parts[0]);
                                                        setMonth(parts[1]);
                                                        setDay(parts[2]);
                                                    }}
                                                />
                                                <div className={cn(
                                                    "w-6 h-6 flex items-center justify-center rounded-lg transition-colors cursor-pointer",
                                                    isGlassTheme
                                                        ? "bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:text-primary"
                                                        : "bg-[#f3eee4] dark:bg-white/[0.06] text-[#7a684a] dark:text-[#d4bf96]"
                                                )}>
                                                    <Calendar size={13} />
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => applyDateOffset(0)}
                                            className={cn(
                                                "h-[38px] px-2.5 rounded-xl text-[10.5px] font-black uppercase tracking-wider border transition-all cursor-pointer active:scale-95 shrink-0",
                                                isToday
                                                    ? isPlus
                                                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                                                        : "bg-amber-600 text-white border-amber-600 shadow-xs"
                                                    : isGlassTheme
                                                        ? "bg-white/60 dark:bg-white/[0.05] text-slate-500 dark:text-slate-300 border-black/[0.08] dark:border-white/[0.1] hover:text-primary"
                                                        : "bg-white dark:bg-white/[0.05] text-[#6e5d45] dark:text-[#c4b49a] border-[#8b6f47]/22 dark:border-[#d4a574]/22 hover:bg-black/[0.03]"
                                            )}
                                        >
                                            Hôm nay
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => applyDateOffset(-1)}
                                            className={cn(
                                                "h-[38px] px-2.5 rounded-xl text-[10.5px] font-black uppercase tracking-wider border transition-all cursor-pointer active:scale-95 shrink-0",
                                                isGlassTheme
                                                    ? "bg-white/60 dark:bg-white/[0.05] text-slate-500 dark:text-slate-300 border-black/[0.08] dark:border-white/[0.1] hover:text-primary"
                                                    : "bg-white dark:bg-white/[0.05] text-[#6e5d45] dark:text-[#c4b49a] border-[#8b6f47]/22 dark:border-[#d4a574]/22 hover:bg-black/[0.03]"
                                            )}
                                        >
                                            Hôm qua
                                        </button>
                                    </div>

                                    {/* Smart Note with 1-tap Chips */}
                                    <div className="space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-1">
                                            {(DEBT_NOTE_CHIPS[debtType] || DEBT_NOTE_CHIPS.plus).map((chip) => (
                                                <button
                                                    key={chip}
                                                    type="button"
                                                    onClick={() => handleAppendNoteChip(chip)}
                                                    className={cn(
                                                        "px-2 py-0.5 rounded-md text-[10px] font-bold transition-all active:scale-95 cursor-pointer border",
                                                        isGlassTheme
                                                            ? "bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08] hover:bg-primary/12 hover:text-primary text-slate-600 dark:text-slate-300"
                                                            : "bg-[#f3eee4] dark:bg-white/[0.05] border-[#8b6f47]/15 dark:border-[#d4a574]/15 hover:bg-[#e8e0cf] dark:hover:bg-white/[0.1] text-[#6e5d45] dark:text-[#c4b49a]"
                                                    )}
                                                >
                                                    + {chip}
                                                </button>
                                            ))}
                                        </div>
                                        <textarea
                                            rows="2"
                                            placeholder="Ghi chú chi tiết..."
                                            className={cn(
                                                "w-full border rounded-xl px-3.5 py-2 outline-none focus:ring-3 font-semibold text-xs transition-all resize-none leading-relaxed",
                                                isGlassTheme
                                                    ? "bg-white/60 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1] focus:ring-primary/15 focus:border-primary text-slate-900 dark:text-white placeholder:text-slate-400"
                                                    : "bg-white dark:bg-[#1e1b18] border-[#8b6f47]/22 dark:border-[#d4a574]/22 focus:ring-[#8b6f47]/12 focus:border-[#8b6f47] text-[#1b221c] dark:text-[#f5f0e7] placeholder:text-[#9c8c75]"
                                            )}
                                            value={note}
                                            onChange={(e) => setNote(e.target.value)}
                                        />
                                    </div>
                                </div>

                                {/* Smart Action Footer */}
                                <div className={cn(
                                    "px-4 py-3 border-t rounded-b-[inherit]",
                                    isGlassTheme
                                        ? "border-black/[0.06] dark:border-white/[0.08] bg-black/[0.015] dark:bg-white/[0.02]"
                                        : "border-[#8b6f47]/15 dark:border-[#d4a574]/15 bg-[#f7f3ea]/60 dark:bg-white/[0.02]"
                                )}>
                                    <button
                                        type="submit"
                                        disabled={loading || !amount}
                                        className={cn(
                                            "w-full h-11 font-black text-[12px] rounded-xl uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]",
                                            "disabled:cursor-not-allowed disabled:bg-none disabled:bg-slate-200 disabled:dark:bg-white/[0.08] disabled:text-slate-500 disabled:dark:text-slate-400 disabled:shadow-none disabled:border disabled:border-black/[0.06] disabled:dark:border-white/[0.08]",
                                            "text-white shadow-md",
                                            isPlus
                                                ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105 shadow-emerald-600/25"
                                                : "bg-gradient-to-r from-amber-600 to-orange-600 hover:brightness-105 shadow-amber-600/25"
                                        )}
                                    >
                                        {loading ? (
                                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        ) : numericAmount > 0 ? (
                                            <span>{initialData ? 'Cập nhật' : 'Lưu nợ'} • {isPlus ? '+' : '-'}{formatNumber(numericAmount)} đ</span>
                                        ) : (
                                            <span>{initialData ? 'Lưu thay đổi' : 'Lưu nợ nhanh'}</span>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>
        </Portal>
    );
};

export default QuickDebtModal;
