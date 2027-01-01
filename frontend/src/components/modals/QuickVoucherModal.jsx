import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    X, ReceiptIcon, Wallet, Calendar, Clock, RotateCcw,
    ArrowRight, Sparkles, CheckCircle2, Trash2, Banknote, Landmark
} from 'lucide-react';
import { cn, formatNumber, getLocalDateString } from '../../lib/utils';
import Portal from '../widgets/Portal';
import CustomSelect from '../forms/CustomSelect';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const QUICK_ADD_AMOUNTS = [
    { label: '+100k', value: 100_000 },
    { label: '+500k', value: 500_000 },
    { label: '+1tr', value: 1_000_000 },
    { label: '+5tr', value: 5_000_000 },
];

const NOTE_CHIPS = {
    Receipt: ['Thu nợ cũ', 'Trả tiền hàng', 'Thanh toán đơn', 'Đặt cọc'],
    Payment: ['Trả tiền hàng', 'Trả nợ NCC', 'Chi phí', 'Tạm ứng'],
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

const QuickVoucherModal = ({ isOpen, onClose, partner, onSave, initialData }) => {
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
            ...(modalGlassStyle.backdropFilter ? { backdropFilter: 'none' } : {}),
        }
        : { willChange: 'transform, opacity' };

    const dropdownGlassSurface = isGlassTheme
        ? {
            backgroundColor: modalGlassStyle.backgroundColor || (isDarkDoc ? 'rgba(14, 20, 17, 0.95)' : 'rgba(255, 255, 255, 0.95)'),
            ...(modalGlassStyle.backgroundImage ? { backgroundImage: modalGlassStyle.backgroundImage } : {}),
            borderColor: modalGlassStyle.borderColor || (isDarkDoc ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.1)'),
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
        }
        : undefined;

    const [amount, setAmount] = useState('');
    const [type, setType] = useState('Receipt'); // 'Receipt' or 'Payment'
    const [paymentMethod, setPaymentMethod] = useState('Cash'); // 'Cash' or 'Transfer'
    const [bankAccounts, setBankAccounts] = useState([]);
    const [selectedBankId, setSelectedBankId] = useState('');
    const [loadingBanks, setLoadingBanks] = useState(false);
    const [note, setNote] = useState('');
    const [date, setDate] = useState(() => getLocalDateString());
    const [day, setDay] = useState(() => new Date().getDate().toString().padStart(2, '0'));
    const [month, setMonth] = useState(() => (new Date().getMonth() + 1).toString().padStart(2, '0'));
    const [year, setYear] = useState(() => new Date().getFullYear().toString());
    const [hour, setHour] = useState(() => String(new Date().getHours()).padStart(2, '0'));
    const [minute, setMinute] = useState(() => String(new Date().getMinutes()).padStart(2, '0'));
    const [isTimeDropdownOpen, setIsTimeDropdownOpen] = useState(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState(null);
    const [livePartner, setLivePartner] = useState(partner);
    const [editSnapshot, setEditSnapshot] = useState(null);

    const amountRef = useRef(null);
    const dayRef = useRef(null);
    const monthRef = useRef(null);
    const yearRef = useRef(null);
    const hourRef = useRef(null);
    const minuteRef = useRef(null);
    const timeContainerRef = useRef(null);

    // Sync hours and minutes when initialData or partner changes
    useEffect(() => {
        if (isOpen) {
            setLivePartner(partner);
            let dObj = new Date();
            if (initialData) {
                setAmount(initialData.amount ? String(initialData.amount) : '');
                setType(initialData.type || 'Receipt');
                setNote(initialData.note || '');
                const dateStr = initialData.date ? getLocalDateString(initialData.date) : getLocalDateString();
                dObj = new Date(initialData.date || new Date());
                setDate(dateStr);
                if (initialData.date) {
                    const clean = String(initialData.date).replace('T', ' ');
                    const parts = clean.split(' ');
                    if (parts[1]) {
                        const tParts = parts[1].split(':');
                        setHour(tParts[0] ? tParts[0].padStart(2, '0') : '12');
                        setMinute(tParts[1] ? tParts[1].padStart(2, '0') : '00');
                    } else {
                        const now = new Date();
                        setHour(String(now.getHours()).padStart(2, '0'));
                        setMinute(String(now.getMinutes()).padStart(2, '0'));
                    }
                }
            } else {
                setAmount('');
                setType('Receipt');
                setPaymentMethod('Cash');
                setNote('');
                const d = getLocalDateString();
                dObj = new Date();
                setDate(d);
                const now = new Date();
                setHour(String(now.getHours()).padStart(2, '0'));
                setMinute(String(now.getMinutes()).padStart(2, '0'));
            }
            if (initialData) {
                setPaymentMethod('Cash');
            }
            setDay(dObj.getDate().toString().padStart(2, '0'));
            setMonth((dObj.getMonth() + 1).toString().padStart(2, '0'));
            setYear(dObj.getFullYear().toString());
            setError(null);
            setSuccessMessage(null);
            setIsTimeDropdownOpen(false);
            setEditSnapshot(null);
            requestAnimationFrame(() => amountRef.current?.focus());
        }
    }, [isOpen, initialData, partner]);

    // Load bank accounts for Transfer option when creating a new voucher
    useEffect(() => {
        if (!isOpen || initialData?.id) return;
        let cancelled = false;
        setLoadingBanks(true);
        axios.get('/api/bank-accounts')
            .then((res) => {
                if (cancelled) return;
                const list = Array.isArray(res.data) ? res.data : [];
                setBankAccounts(list);
                if (list.length > 0) {
                    const savedId = localStorage.getItem('lyang_last_voucher_bank_id');
                    const matched = list.find((b) => String(b.id) === String(savedId));
                    setSelectedBankId(matched ? matched.id : list[0].id);
                } else {
                    setSelectedBankId('');
                }
            })
            .catch(() => {
                if (!cancelled) setBankAccounts([]);
            })
            .finally(() => {
                if (!cancelled) setLoadingBanks(false);
            });
        return () => {
            cancelled = true;
        };
    }, [isOpen, initialData?.id]);

    // Fetch exact historical debt snapshot at the time of this voucher when editing
    useEffect(() => {
        if (!isOpen || !initialData?.id) {
            setEditSnapshot(null);
            return;
        }
        const partnerId = partner?.id || initialData?.partner_id;
        if (!partnerId) return;

        let cancelled = false;
        axios.get(`/api/partners/${partnerId}/ledger`)
            .then((res) => {
                if (cancelled) return;
                const data = res.data || {};
                const ledger = Array.isArray(data.ledger) ? data.ledger : [];
                const targetId = String(initialData.id).replace(/^v_/, '');
                const entry = ledger.find(
                    (item) => item.type === 'Voucher' && String(item.id) === targetId
                );
                const latestBalance = data.current_balance !== undefined && data.current_balance !== null
                    ? Number(data.current_balance)
                    : Number(data.partner?.debt_balance ?? partner?.debt_balance ?? 0);

                if (data.partner) {
                    setLivePartner((prev) => ({ ...(prev || {}), ...data.partner, debt_balance: latestBalance }));
                }

                if (entry) {
                    const afterDebt = Number(entry.running_balance) || 0;
                    const beforeDebt = afterDebt - (Number(entry.increase) || 0) + (Number(entry.decrease) || 0);
                    setEditSnapshot({ beforeDebt, afterDebt, latestBalance, loaded: true });
                } else {
                    const origAmt = parseFloat(initialData.amount) || 0;
                    const origType = initialData.type || 'Receipt';
                    const origEff = origType === 'Receipt' ? -origAmt : origAmt;
                    setEditSnapshot({
                        beforeDebt: latestBalance - origEff,
                        afterDebt: latestBalance,
                        latestBalance,
                        loaded: false
                    });
                }
            })
            .catch(() => {
                // Fallback handled synchronously during render
            });

        return () => {
            cancelled = true;
        };
    }, [isOpen, initialData?.id, initialData?.amount, initialData?.type, initialData?.partner_id, partner?.id]);

    useEffect(() => {
        if (day.length === 2 && month.length === 2 && year.length === 4) {
            setDate(`${year}-${month}-${day}`);
        }
    }, [day, month, year]);

    // Close on ESC
    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                if (isTimeDropdownOpen) {
                    setIsTimeDropdownOpen(false);
                } else {
                    onClose();
                }
            }
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, isTimeDropdownOpen, onClose]);

    // Click outside time dropdown
    useEffect(() => {
        if (!isTimeDropdownOpen) return;
        const handleClickOutside = (e) => {
            if (timeContainerRef.current && !timeContainerRef.current.contains(e.target)) {
                setIsTimeDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isTimeDropdownOpen]);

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

    const currentPartner = livePartner || partner || { id: null, name: 'Khách lẻ / Không định danh', debt_balance: 0 };
    const isEditMode = Boolean(initialData?.id);
    const isReceipt = type === 'Receipt';

    // Debt calculations
    const origAmt = parseFloat(initialData?.amount) || 0;
    const origType = initialData?.type || 'Receipt';
    const oldEffect = isEditMode ? (origType === 'Receipt' ? -origAmt : origAmt) : 0;
    const currentDebt = editSnapshot?.latestBalance ?? (currentPartner.debt_balance || 0);
    const displayBaseDebt = isEditMode
        ? (editSnapshot ? editSnapshot.beforeDebt : currentDebt - oldEffect)
        : currentDebt;

    const numericAmount = parseFloat(amount) || 0;
    const newEffect = isReceipt ? -numericAmount : numericAmount;
    const projected = displayBaseDebt + newEffect;
    const projectedLatest = isEditMode ? (currentDebt - oldEffect + newEffect) : projected;
    const hasLaterTx = isEditMode && editSnapshot?.loaded && Math.abs(projectedLatest - projected) > 0.5;

    // Can show smart "Trả hết" button when payment direction reduces existing debt
    const canSettleFull = (isReceipt && displayBaseDebt > 0) || (!isReceipt && displayBaseDebt < 0);
    const absBaseDebt = Math.abs(displayBaseDebt);
    const settlePct = canSettleFull && absBaseDebt > 0
        ? Math.min(999, Math.round((numericAmount / absBaseDebt) * 100))
        : 0;

    const handleQuickAdd = (delta) => {
        const next = Math.max(0, (parseFloat(amount) || 0) + delta);
        setAmount(String(Math.round(next)));
        amountRef.current?.focus();
    };

    const handleSetExact = (val) => {
        const clean = Math.max(0, Math.round(val));
        setAmount(clean > 0 ? String(clean) : '');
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
        setError(null);
        setSuccessMessage(null);
        if (!amount || parseFloat(amount) <= 0) {
            setError('Vui lòng nhập số tiền hợp lệ');
            return;
        }

        const isTransferNew = !initialData?.id && paymentMethod === 'Transfer';
        if (isTransferNew && !selectedBankId) {
            setError('Vui lòng chọn tài khoản ngân hàng để lập phiếu chuyển khoản');
            return;
        }

        setLoading(true);
        try {
            const parsedAmount = parseFloat(amount);
            const curH = (hour || '12').padStart(2, '0');
            const curM = (minute || '00').padStart(2, '0');
            const fullDate = `${date} ${curH}:${curM}:00`;

            let res;
            if (isTransferNew) {
                const bankPayload = {
                    account_id: Number(selectedBankId),
                    amount: parsedAmount,
                    type: type === 'Receipt' ? 'Deposit' : 'Withdrawal',
                    note: note.trim() || (type === 'Receipt' ? 'Thu tiền chuyển khoản' : 'Chi tiền chuyển khoản'),
                    partner_id: currentPartner?.id || null,
                    date: fullDate,
                };
                res = await axios.post('/api/bank-transactions', bankPayload);
                localStorage.setItem('lyang_last_voucher_bank_id', String(selectedBankId));
            } else {
                const payload = {
                    partner_id: currentPartner?.id || null,
                    amount: parsedAmount,
                    type,
                    note,
                    date: fullDate,
                    source: 'manual'
                };

                if (initialData?.id) {
                    res = await axios.put(`/api/vouchers/${initialData.id}`, payload);
                } else {
                    res = await axios.post('/api/vouchers', payload);
                }
            }

            if (currentPartner?.id || isTransferNew) {
                const syncChannel = new BroadcastChannel('pos_data_sync');
                if (currentPartner?.id) {
                    syncChannel.postMessage({ type: 'PARTNER_UPDATED', partnerId: currentPartner.id });
                    window.dispatchEvent(new CustomEvent('pos_data_sync', { detail: { type: 'PARTNER_UPDATED', partnerId: currentPartner.id } }));
                }
                if (isTransferNew) {
                    syncChannel.postMessage({ type: 'BANK_UPDATED', accountId: Number(selectedBankId) });
                    window.dispatchEvent(new CustomEvent('pos_data_sync', { detail: { type: 'BANK_UPDATED', accountId: Number(selectedBankId) } }));
                }
                syncChannel.close();

                if (currentPartner?.id) {
                    const isEditReq = Boolean(initialData?.id);
                    const newEff = type === 'Receipt' ? -parsedAmount : parsedAmount;
                    const oldEff = isEditReq
                        ? ((initialData.type || 'Receipt') === 'Receipt'
                            ? -(parseFloat(initialData.amount) || 0)
                            : (parseFloat(initialData.amount) || 0))
                        : 0;
                    const delta = newEff - oldEff;
                    setLivePartner(prev => prev ? ({ ...prev, debt_balance: (prev.debt_balance || 0) + delta }) : null);
                }
            }

            if (onSave) {
                onSave(res.data);
            }

            const isEdit = Boolean(initialData?.id);
            const selectedBank = bankAccounts.find((b) => String(b.id) === String(selectedBankId));
            const methodLabel = isTransferNew
                ? `chuyển khoản${selectedBank ? ` (${selectedBank.bank_name})` : ''}`
                : 'tiền mặt';
            setSuccessMessage(
                isEdit
                    ? 'Đã cập nhật phiếu thành công!'
                    : `Đã lập ${type === 'Receipt' ? 'phiếu thu' : 'phiếu chi'} ${methodLabel} ${formatNumber(parsedAmount)} đ!`
            );

            if (isEdit) {
                setTimeout(() => {
                    onClose();
                }, 550);
            } else {
                setAmount('');
                setNote('');
                setTimeout(() => setSuccessMessage(null), 3000);
            }
        } catch (err) {
            setError(err.response?.data?.error || err.response?.data?.message || err.message || 'Có lỗi xảy ra khi xử lý phiếu');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Portal zIndex={2000000}>
            <AnimatePresence>
                {isOpen && (
                    <div
                        className="fixed inset-0 z-[2000000] flex items-center justify-center p-3.5 sm:p-4 select-none font-sans"
                        style={{ zIndex: 2000000 }}
                    >
                        {/* Backdrop */}
                        <m.div
                            key="quick-voucher-backdrop"
                            {...SMART_BACKDROP_MOTION}
                            onClick={onClose}
                            className="fixed inset-0 bg-slate-950/45 dark:bg-black/65 -[5px] transform-gpu"
                        />

                        {/* Modal Card */}
                        <m.div
                            key="quick-voucher-card"
                            {...SMART_CARD_MOTION}
                            className={cn(
                                "w-full max-w-[424px] rounded-[24px] flex flex-col relative z-10 overflow-visible transform-gpu",
                                isGlassTheme
                                    ? "border shadow-[0_24px_60px_-14px_rgba(0,0,0,0.38)] text-slate-900 dark:text-white"
                                    : "bg-[#fcfaf5] dark:bg-[#161412] shadow-[0_24px_56px_-14px_rgba(0,0,0,0.42)] border border-[#8b6f47]/25 dark:border-[#d4a574]/25 text-foreground"
                            )}
                            style={cardGlassSurface}
                        >
                            {/* Top Accent Bar + Compact Smart Header (inherits outer card radius cleanly across all themes) */}
                            <div className="overflow-hidden rounded-t-[inherit] relative z-10">
                                <div className={cn(
                                    "quick-modal-accent-bar h-[3px] w-full transition-colors duration-300",
                                    isReceipt
                                        ? "bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600"
                                        : "bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600"
                                )} />

                                <div className={cn(
                                    "px-4 py-3 flex items-center justify-between gap-3 border-b",
                                    isGlassTheme
                                        ? "border-black/[0.06] dark:border-white/[0.08] bg-black/[0.015] dark:bg-white/[0.02]"
                                        : "border-[#8b6f47]/15 dark:border-[#d4a574]/15 bg-[#f7f3ea]/60 dark:bg-white/[0.02]"
                                )}>
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <m.div
                                            key={type}
                                            initial={{ scale: 0.85, rotate: -8 }}
                                            animate={{ scale: 1, rotate: 0 }}
                                            transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                                            className={cn(
                                                "w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0 transition-colors duration-200",
                                                isReceipt
                                                    ? "bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-600/20"
                                                    : "bg-gradient-to-br from-rose-500 to-pink-600 shadow-rose-600/20"
                                            )}
                                        >
                                            {isReceipt ? <ReceiptIcon size={17} strokeWidth={2.2} /> : <Wallet size={17} strokeWidth={2.2} />}
                                        </m.div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <h3 className={cn(
                                                    "text-[15px] font-black tracking-tight leading-tight truncate",
                                                    isGlassTheme ? "text-slate-900 dark:text-white" : "text-[#1b221c] dark:text-[#f5f0e7]"
                                                )}>
                                                    {isEditMode ? 'Cập Nhật Phiếu' : 'Lập Phiếu Nhanh'}
                                                </h3>
                                                {isEditMode && (
                                                    <span className={cn(
                                                        "text-[10px] font-mono font-black px-1.5 py-0.5 rounded-md border",
                                                        isGlassTheme
                                                            ? "bg-primary/10 text-primary border-primary/20"
                                                            : "bg-[#8b6f47]/12 text-[#2d5016] dark:text-[#34d399] border-[#8b6f47]/20"
                                                    )}>
                                                        #{initialData.id}
                                                    </span>
                                                )}
                                            </div>
                                            <p className={cn(
                                                "text-[11px] font-semibold mt-0.5 truncate",
                                                isGlassTheme ? "text-slate-500 dark:text-slate-400" : "text-[#7a6b55] dark:text-[#c4b49a]"
                                            )}>
                                                Đối tác: <span className={cn("font-black", isGlassTheme ? "text-slate-800 dark:text-slate-100" : "text-[#1b221c] dark:text-[#f5f0e7]")}>{currentPartner.name}</span>
                                            </p>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className={cn(
                                            "w-8 h-8 flex items-center justify-center rounded-full transition-all duration-200 active:scale-90 shrink-0 cursor-pointer border",
                                            isGlassTheme
                                                ? "bg-black/[0.04] dark:bg-white/[0.06] border-transparent hover:bg-rose-500/15 hover:text-rose-500 text-slate-500 dark:text-slate-400"
                                                : "bg-white/80 dark:bg-white/[0.05] border-[#8b6f47]/20 dark:border-[#d4a574]/20 hover:bg-rose-500/12 hover:text-rose-600 text-[#6e5d45] dark:text-[#c4b49a]"
                                        )}
                                        title="Đóng (Esc)"
                                    >
                                        <X size={15} strokeWidth={2.4} />
                                    </button>
                                </div>
                            </div>

                            <form onSubmit={handleSubmit} className="flex flex-col">
                                <div className="p-4 space-y-3 overflow-visible">
                                    {/* Alerts */}
                                    <AnimatePresence mode="popLayout">
                                        {error && (
                                            <m.div
                                                key="qv-err"
                                                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                                                className="bg-rose-500/10 text-rose-600 dark:text-rose-400 px-3 py-2 rounded-xl text-xs font-bold border border-rose-500/20"
                                            >
                                                {error}
                                            </m.div>
                                        )}
                                        {successMessage && (
                                            <m.div
                                                key="qv-ok"
                                                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                                                className="bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-3 py-2 rounded-xl text-xs font-bold border border-emerald-500/25 flex items-center gap-2"
                                            >
                                                <CheckCircle2 size={14} className="shrink-0 text-emerald-500" />
                                                <span>{successMessage}</span>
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
                                            { id: 'Receipt', label: 'Thu Tiền', activeClass: 'bg-gradient-to-r from-emerald-600 to-teal-600 shadow-sm shadow-emerald-600/25' },
                                            { id: 'Payment', label: 'Chi Tiền', activeClass: 'bg-gradient-to-r from-rose-600 to-pink-600 shadow-sm shadow-rose-600/25' },
                                        ].map((item) => {
                                            const active = type === item.id;
                                            return (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    onClick={() => setType(item.id)}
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
                                                            layoutId="quick-voucher-type-pill"
                                                            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                                                            className={cn("absolute inset-0 rounded-lg -z-10", item.activeClass)}
                                                        />
                                                    )}
                                                    {item.label}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {/* Payment Method Switcher: Cash vs Bank Transfer (for new vouchers) */}
                                    {!isEditMode && (
                                        <div className="space-y-2">
                                            <div className={cn(
                                                "relative grid grid-cols-2 p-1 rounded-xl border",
                                                isGlassTheme
                                                    ? "bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08]"
                                                    : "bg-[#f3eee4]/80 dark:bg-white/[0.04] border-[#8b6f47]/15 dark:border-[#d4a574]/18"
                                            )}>
                                                {[
                                                    {
                                                        id: 'Cash',
                                                        label: 'Tiền mặt',
                                                        Icon: Banknote,
                                                        activeClass: isGlassTheme
                                                            ? 'bg-white dark:bg-white/15 text-emerald-700 dark:text-emerald-300 shadow-xs border border-emerald-500/25'
                                                            : 'bg-white dark:bg-[#26231e] text-[#2d5016] dark:text-emerald-400 shadow-xs border border-[#8b6f47]/20 dark:border-emerald-500/30',
                                                    },
                                                    {
                                                        id: 'Transfer',
                                                        label: 'Chuyển khoản',
                                                        Icon: Landmark,
                                                        activeClass: 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/25',
                                                    },
                                                ].map((mItem) => {
                                                    const active = paymentMethod === mItem.id;
                                                    const MethodIcon = mItem.Icon;
                                                    return (
                                                        <button
                                                            key={mItem.id}
                                                            type="button"
                                                            onClick={() => {
                                                                setPaymentMethod(mItem.id);
                                                                setError(null);
                                                            }}
                                                            className={cn(
                                                                "relative py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-colors cursor-pointer z-10 flex items-center justify-center gap-1.5",
                                                                active
                                                                    ? (mItem.id === 'Transfer' ? 'text-white' : (isGlassTheme ? 'text-emerald-700 dark:text-emerald-300' : 'text-[#2d5016] dark:text-emerald-400'))
                                                                    : isGlassTheme
                                                                        ? "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                                                                        : "text-[#7a6b55] dark:text-[#b7a589] hover:text-[#1b221c] dark:hover:text-white"
                                                            )}
                                                        >
                                                            {active && (
                                                                <m.div
                                                                    layoutId="quick-voucher-method-pill"
                                                                    transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                                                                    className={cn("absolute inset-0 rounded-lg -z-10", mItem.activeClass)}
                                                                />
                                                            )}
                                                            <MethodIcon size={13} strokeWidth={2.3} />
                                                            <span>{mItem.label}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            <AnimatePresence initial={false}>
                                                {paymentMethod === 'Transfer' && (
                                                    <m.div
                                                        key="qv-bank-picker"
                                                        initial={{ opacity: 0, height: 0, y: -4 }}
                                                        animate={{ opacity: 1, height: 'auto', y: 0 }}
                                                        exit={{ opacity: 0, height: 0, y: -4 }}
                                                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                                        className="overflow-hidden"
                                                    >
                                                        {loadingBanks ? (
                                                            <div className="px-3 py-2 rounded-xl text-[11px] font-bold text-slate-500 bg-blue-500/8 border border-blue-500/20">
                                                                Đang tải danh sách tài khoản ngân hàng...
                                                            </div>
                                                        ) : bankAccounts.length === 0 ? (
                                                            <div className="px-3 py-2 rounded-xl text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25">
                                                                Chưa có tài khoản ngân hàng. Hãy thêm tài khoản trong mục Ngân hàng trước.
                                                            </div>
                                                        ) : (
                                                            <div className={cn(
                                                                "flex items-center gap-2 px-2.5 py-1.5 rounded-xl border",
                                                                isGlassTheme
                                                                    ? "bg-blue-500/[0.06] dark:bg-blue-500/[0.1] border-blue-500/25"
                                                                    : "bg-blue-50/75 dark:bg-blue-950/30 border-blue-500/25"
                                                            )}>
                                                                <Landmark size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                                                                <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-300 whitespace-nowrap shrink-0">
                                                                    {isReceipt ? 'TK nhận:' : 'TK chi:'}
                                                                </span>
                                                                <div className="flex-1 min-w-0">
                                                                    <CustomSelect
                                                                        className="w-full min-h-[28px] py-0.5 px-2 rounded-lg text-xs font-bold bg-white/80 dark:bg-slate-900/60 border border-blue-500/20 text-slate-800 dark:text-white"
                                                                        value={selectedBankId}
                                                                        onChange={(e) => {
                                                                            const val = e?.target ? e.target.value : e;
                                                                            setSelectedBankId(val);
                                                                        }}
                                                                        options={bankAccounts.map((acc) => ({
                                                                            value: acc.id,
                                                                            label: `${acc.bank_name} - ${acc.account_number}`,
                                                                            subLabel: acc.account_holder
                                                                                ? `${acc.account_holder} • Số dư: ${formatNumber(acc.balance || 0)} đ`
                                                                                : `Số dư: ${formatNumber(acc.balance || 0)} đ`,
                                                                        }))}
                                                                    />
                                                                </div>
                                                            </div>
                                                        )}
                                                    </m.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    )}

                                    {/* Smart Before -> After Debt Comparison Card */}
                                    <div className={cn(
                                        "rounded-xl px-3.5 py-2.5 border transition-colors",
                                        isGlassTheme
                                            ? "bg-white/55 dark:bg-white/[0.04] border-black/[0.07] dark:border-white/[0.08]"
                                            : "bg-white/85 dark:bg-white/[0.035] border-[#8b6f47]/18 dark:border-[#d4a574]/18"
                                    )}>
                                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                                            <div className="min-w-0">
                                                <div className={cn(
                                                    "text-[9.5px] font-extrabold uppercase tracking-wider",
                                                    isGlassTheme ? "text-slate-400 dark:text-slate-400" : "text-[#8b7a62] dark:text-[#b7a589]"
                                                )}>
                                                    {isEditMode ? 'Nợ trước phiếu' : 'Nợ hiện tại'}
                                                </div>
                                                <div className={cn(
                                                    "text-[14px] font-black tabular-nums truncate mt-0.5 leading-snug",
                                                    isGlassTheme ? "text-slate-800 dark:text-slate-100" : "text-[#1b221c] dark:text-[#f5f0e7]"
                                                )}>
                                                    {formatNumber(Math.abs(displayBaseDebt))} <span className="text-[11px] font-bold opacity-75">đ</span>
                                                </div>
                                                <div className={cn(
                                                    "text-[10px] font-bold truncate",
                                                    displayBaseDebt > 0 ? "text-rose-500" : displayBaseDebt < 0 ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"
                                                )}>
                                                    {displayBaseDebt > 0 ? 'Khách đang nợ' : displayBaseDebt < 0 ? 'Mình đang nợ' : 'Không có nợ'}
                                                </div>
                                            </div>

                                            <div className={cn(
                                                "w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors border",
                                                numericAmount > 0
                                                    ? isReceipt
                                                        ? "bg-emerald-500/12 border-emerald-500/25 text-emerald-600 dark:text-emerald-400"
                                                        : "bg-rose-500/12 border-rose-500/25 text-rose-600 dark:text-rose-400"
                                                    : "bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08] text-slate-400"
                                            )}>
                                                <ArrowRight size={13} strokeWidth={2.5} />
                                            </div>

                                            <div className="min-w-0 text-right">
                                                <div className={cn(
                                                    "text-[9.5px] font-extrabold uppercase tracking-wider",
                                                    isGlassTheme ? "text-slate-400 dark:text-slate-400" : "text-[#8b7a62] dark:text-[#b7a589]"
                                                )}>
                                                    {isEditMode ? 'Sau phiếu' : 'Dư nợ dự kiến'}
                                                </div>
                                                <div className={cn(
                                                    "text-[14px] font-black tabular-nums truncate mt-0.5 leading-snug transition-colors",
                                                    projected > 0
                                                        ? "text-rose-600 dark:text-rose-400"
                                                        : "text-emerald-600 dark:text-emerald-400"
                                                )}>
                                                    {formatNumber(Math.abs(projected))} <span className="text-[11px] font-bold opacity-75">đ</span>
                                                </div>
                                                <div className={cn(
                                                    "text-[10px] font-bold truncate",
                                                    projected === 0
                                                        ? "text-emerald-600 dark:text-emerald-400"
                                                        : projected > 0
                                                            ? "text-rose-500"
                                                            : "text-emerald-600 dark:text-emerald-400"
                                                )}>
                                                    {projected === 0 ? 'Hết nợ ✓' : projected > 0 ? 'Khách còn nợ' : 'Mình còn nợ'}
                                                </div>
                                            </div>
                                        </div>

                                        {hasLaterTx && (
                                            <div className={cn(
                                                "mt-2 pt-2 border-t text-[10.5px] font-bold flex items-center justify-between gap-2",
                                                isGlassTheme
                                                    ? "border-black/[0.06] dark:border-white/[0.08] text-slate-500 dark:text-slate-400"
                                                    : "border-[#8b6f47]/15 dark:border-[#d4a574]/15 text-[#7a6b55] dark:text-[#c4b49a]"
                                            )}>
                                                <span>Tổng nợ hiện tại sau sửa:</span>
                                                <span className={cn(
                                                    "font-black tabular-nums",
                                                    projectedLatest > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
                                                )}>
                                                    {formatNumber(Math.abs(projectedLatest))} đ {projectedLatest > 0 ? '(Khách nợ)' : projectedLatest < 0 ? '(Mình nợ)' : ''}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Hero Amount Input + Quick Chips */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between px-0.5">
                                            <label className={cn(
                                                "text-[10px] font-black uppercase tracking-[0.08em]",
                                                isGlassTheme ? "text-slate-500 dark:text-slate-400" : "text-[#6e5d45] dark:text-[#c4b49a]"
                                            )}>
                                                Số tiền thanh toán <span className="text-rose-500">*</span>
                                            </label>
                                            {canSettleFull && numericAmount > 0 && (
                                                <span className={cn(
                                                    "text-[10px] font-black px-2 py-0.5 rounded-full tabular-nums",
                                                    settlePct >= 100
                                                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                                        : "bg-black/[0.05] dark:bg-white/[0.08] text-slate-600 dark:text-slate-300"
                                                )}>
                                                    {settlePct >= 100 ? 'Đủ 100% nợ' : `${settlePct}% nợ`}
                                                </span>
                                            )}
                                        </div>

                                        {/* Wrapper owns the border & focus ring so global transparent-input rules never hide it */}
                                        <div className={cn(
                                            "relative flex items-center h-[54px] rounded-xl border-2 px-3 transition-all",
                                            isGlassTheme
                                                ? "bg-white/80 dark:bg-black/25"
                                                : "bg-white dark:bg-[#1e1b18]",
                                            isReceipt
                                                ? "border-emerald-500/30 focus-within:border-emerald-500 dark:focus-within:border-emerald-400 focus-within:ring-4 focus-within:ring-emerald-500/12"
                                                : "border-rose-500/30 focus-within:border-rose-500 dark:focus-within:border-rose-400 focus-within:ring-4 focus-within:ring-rose-500/12"
                                        )}>
                                            <input
                                                ref={amountRef}
                                                type="text"
                                                inputMode="numeric"
                                                required
                                                placeholder="0"
                                                className={cn(
                                                    "w-full h-full bg-transparent border-0 outline-none font-black text-[26px] leading-none text-right pr-2 tabular-nums placeholder:text-slate-300 dark:placeholder:text-slate-600",
                                                    isReceipt
                                                        ? "text-emerald-700 dark:text-emerald-400"
                                                        : "text-rose-600 dark:text-rose-400"
                                                )}
                                                value={amount ? formatNumber(parseFloat(amount)) : ''}
                                                onChange={(e) => {
                                                    const rawVal = e.target.value.replace(/\D/g, '');
                                                    setAmount(rawVal);
                                                }}
                                            />
                                            {amount ? (
                                                <button
                                                    type="button"
                                                    onClick={() => handleSetExact(0)}
                                                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-black/[0.05] dark:bg-white/[0.08] text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                                    title="Xóa số tiền"
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            ) : (
                                                <span className={cn(
                                                    "shrink-0 px-2 py-1 rounded-md text-[11px] font-black pointer-events-none select-none",
                                                    isReceipt
                                                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                                        : "bg-rose-500/10 text-rose-600 dark:text-rose-300"
                                                )}>
                                                    đ
                                                </span>
                                            )}
                                        </div>

                                        {/* Smart Quick Amount Chips */}
                                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                            {canSettleFull && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSetExact(absBaseDebt)}
                                                        className={cn(
                                                            "px-2.5 py-1 rounded-lg text-[10.5px] font-black transition-all active:scale-95 cursor-pointer flex items-center gap-1 border",
                                                            isReceipt
                                                                ? "bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                                                                : "bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/25"
                                                        )}
                                                    >
                                                        <Sparkles size={10} />
                                                        Trả hết
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSetExact(absBaseDebt / 2)}
                                                        className={cn(
                                                            "px-2 py-1 rounded-lg text-[10.5px] font-extrabold transition-all active:scale-95 cursor-pointer border",
                                                            isGlassTheme
                                                                ? "bg-white/60 dark:bg-white/[0.06] hover:bg-primary/10 text-slate-700 dark:text-slate-200 border-black/[0.07] dark:border-white/[0.09]"
                                                                : "bg-white dark:bg-white/[0.05] hover:bg-black/[0.04] text-[#2c251b] dark:text-[#e5dac8] border-[#8b6f47]/20 dark:border-[#d4a574]/20"
                                                        )}
                                                    >
                                                        50%
                                                    </button>
                                                </>
                                            )}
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

                                    {/* Compact Inline Date & Time Bar */}
                                    <div className="relative z-20">
                                        <div className="flex items-center gap-2">
                                            {/* Date Box */}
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
                                                        maxLength={2}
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
                                                        maxLength={2}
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
                                                        maxLength={4}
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

                                            {/* Custom Time Select Box */}
                                            <div ref={timeContainerRef} className="relative w-[114px] shrink-0">
                                                <div className={cn(
                                                    "flex items-center gap-1 px-2 rounded-xl border transition-all h-[38px]",
                                                    isGlassTheme
                                                        ? isTimeDropdownOpen
                                                            ? "bg-white/75 dark:bg-white/[0.08] border-primary ring-2 ring-primary/15"
                                                            : "bg-white/60 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1] hover:border-primary/50"
                                                        : isTimeDropdownOpen
                                                            ? "bg-white dark:bg-[#1e1b18] border-[#8b6f47] ring-2 ring-[#8b6f47]/15"
                                                            : "bg-white dark:bg-[#1e1b18] border-[#8b6f47]/22 dark:border-[#d4a574]/22 hover:border-[#8b6f47]/50"
                                                )}>
                                                    <div className="flex items-center flex-1 justify-center">
                                                        <input
                                                            ref={hourRef}
                                                            type="text"
                                                            placeholder="12"
                                                            maxLength={2}
                                                            value={hour}
                                                            onChange={(e) => {
                                                                const val = e.target.value.replace(/\D/g, '').slice(0, 2);
                                                                if (val === '' || (parseInt(val, 10) >= 0 && parseInt(val, 10) <= 23)) {
                                                                    setHour(val);
                                                                    if (val.length === 2) minuteRef.current?.focus();
                                                                }
                                                            }}
                                                            onBlur={() => {
                                                                if (hour) setHour(hour.padStart(2, '0'));
                                                            }}
                                                            onFocus={(e) => e.target.select()}
                                                            className={cn(
                                                                "w-5 bg-transparent border-0 outline-none font-black text-xs text-center font-mono",
                                                                isGlassTheme ? "text-slate-900 dark:text-white" : "text-[#1b221c] dark:text-[#f5f0e7]"
                                                            )}
                                                            title="Giờ (00-23)"
                                                        />
                                                        <span className="text-slate-400 text-xs font-bold px-0.5">:</span>
                                                        <input
                                                            ref={minuteRef}
                                                            type="text"
                                                            placeholder="00"
                                                            maxLength={2}
                                                            value={minute}
                                                            onChange={(e) => {
                                                                const val = e.target.value.replace(/\D/g, '').slice(0, 2);
                                                                if (val === '' || (parseInt(val, 10) >= 0 && parseInt(val, 10) <= 59)) {
                                                                    setMinute(val);
                                                                }
                                                            }}
                                                            onBlur={() => {
                                                                if (minute) setMinute(minute.padStart(2, '0'));
                                                            }}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Backspace' && !minute) hourRef.current?.focus();
                                                            }}
                                                            onFocus={(e) => e.target.select()}
                                                            className={cn(
                                                                "w-5 bg-transparent border-0 outline-none font-black text-xs text-center font-mono",
                                                                isGlassTheme ? "text-slate-900 dark:text-white" : "text-[#1b221c] dark:text-[#f5f0e7]"
                                                            )}
                                                            title="Phút (00-59)"
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setIsTimeDropdownOpen(prev => !prev)}
                                                        className={cn(
                                                            "w-6 h-6 flex items-center justify-center rounded-lg transition-all cursor-pointer shrink-0",
                                                            isTimeDropdownOpen
                                                                ? "bg-primary text-white"
                                                                : isGlassTheme
                                                                    ? "bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:text-primary"
                                                                    : "bg-[#f3eee4] dark:bg-white/[0.06] text-[#7a684a] dark:text-[#d4bf96]"
                                                        )}
                                                        title="Bật bảng chọn giờ"
                                                    >
                                                        <Clock size={13} />
                                                    </button>
                                                </div>

                                                {/* Custom Time Selector Dropdown */}
                                                <AnimatePresence>
                                                    {isTimeDropdownOpen && (
                                                        <m.div
                                                            initial={{ opacity: 0, y: -6, scale: 0.95 }}
                                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                                            exit={{ opacity: 0, y: -6, scale: 0.95 }}
                                                            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                                                            style={dropdownGlassSurface}
                                                            className={cn(
                                                                "absolute right-0 top-full mt-2 z-50 w-60 rounded-2xl shadow-2xl p-3 flex flex-col gap-2.5",
                                                                isGlassTheme
                                                                    ? "border text-slate-900 dark:text-white"
                                                                    : "bg-[#fbf9f4] dark:bg-[#1a1714] border-2 border-[#8b6f47]/30 dark:border-[#d4a574]/30 "
                                                            )}
                                                        >
                                                            <div className={cn(
                                                                "flex items-center justify-between pb-2 border-b",
                                                                isGlassTheme ? "border-black/[0.06] dark:border-white/[0.08]" : "border-[#8b6f47]/15 dark:border-[#d4a574]/15"
                                                            )}>
                                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                                    Chọn giờ
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        const now = new Date();
                                                                        setHour(String(now.getHours()).padStart(2, '0'));
                                                                        setMinute(String(now.getMinutes()).padStart(2, '0'));
                                                                        setIsTimeDropdownOpen(false);
                                                                    }}
                                                                    className="text-[10px] font-black px-2 py-1 rounded-lg bg-primary/12 text-primary hover:bg-primary/20 transition-all flex items-center gap-1 cursor-pointer"
                                                                >
                                                                    <RotateCcw size={10} /> Hiện tại
                                                                </button>
                                                            </div>

                                                            <div className="flex flex-wrap gap-1">
                                                                {['07:00', '08:00', '10:00', '11:30', '12:00', '13:30', '15:00', '17:00'].map((preset) => {
                                                                    const [pH, pM] = preset.split(':');
                                                                    const isSelected = hour.padStart(2, '0') === pH && minute.padStart(2, '0') === pM;
                                                                    return (
                                                                        <button
                                                                            key={preset}
                                                                            type="button"
                                                                            onClick={() => { setHour(pH); setMinute(pM); }}
                                                                            className={cn(
                                                                                "px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold transition-all border cursor-pointer",
                                                                                isSelected
                                                                                    ? "bg-primary text-white border-transparent shadow-xs"
                                                                                    : "bg-black/[0.03] dark:bg-white/[0.05] border-transparent hover:border-primary/30 text-muted-foreground hover:text-foreground"
                                                                            )}
                                                                        >
                                                                            {preset}
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>

                                                            <div className={cn(
                                                                "grid grid-cols-2 gap-2 text-center pt-1 border-t",
                                                                isGlassTheme ? "border-black/[0.06] dark:border-white/[0.08]" : "border-[#8b6f47]/15 dark:border-[#d4a574]/15"
                                                            )}>
                                                                <div>
                                                                    <div className="text-[9px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">Giờ (0-23)</div>
                                                                    <div className="max-h-36 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                                                                        {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((h) => (
                                                                            <button
                                                                                key={h}
                                                                                type="button"
                                                                                onClick={() => setHour(h)}
                                                                                className={cn(
                                                                                    "w-full py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer",
                                                                                    hour.padStart(2, '0') === h
                                                                                        ? "bg-primary text-white shadow-sm"
                                                                                        : "hover:bg-primary/10 dark:hover:bg-primary/15 text-foreground"
                                                                                )}
                                                                            >
                                                                                {h}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                                <div>
                                                                    <div className="text-[9px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">Phút (0-59)</div>
                                                                    <div className="max-h-36 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                                                                        {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map((mVal) => (
                                                                            <button
                                                                                key={mVal}
                                                                                type="button"
                                                                                onClick={() => { setMinute(mVal); setIsTimeDropdownOpen(false); }}
                                                                                className={cn(
                                                                                    "w-full py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer",
                                                                                    minute.padStart(2, '0') === mVal
                                                                                        ? "bg-primary text-white shadow-sm"
                                                                                        : "hover:bg-primary/10 dark:hover:bg-primary/15 text-foreground"
                                                                                )}
                                                                            >
                                                                                {mVal}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            <div className={cn(
                                                                "pt-2 border-t flex justify-end",
                                                                isGlassTheme ? "border-black/[0.06] dark:border-white/[0.08]" : "border-[#8b6f47]/15 dark:border-[#d4a574]/15"
                                                            )}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setIsTimeDropdownOpen(false)}
                                                                    className="text-[10px] font-black px-3 py-1 rounded-lg bg-primary text-white hover:opacity-90 transition-all cursor-pointer"
                                                                >
                                                                    Xong
                                                                </button>
                                                            </div>
                                                        </m.div>
                                                    )}
                                                </AnimatePresence>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Smart Note with 1-tap Chips */}
                                    <div className="space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-1">
                                            {(NOTE_CHIPS[type] || NOTE_CHIPS.Receipt).map((chip) => (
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
                                            placeholder={isReceipt ? 'Ghi chú (VD: Thu nợ cũ, chuyển khoản...)' : 'Ghi chú (VD: Trả tiền hàng, chi phí...)'}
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
                                        disabled={loading || !amount || (!isEditMode && paymentMethod === 'Transfer' && !selectedBankId)}
                                        className={cn(
                                            "w-full h-11 font-black text-[12px] rounded-xl uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]",
                                            "disabled:cursor-not-allowed disabled:bg-none disabled:bg-slate-200 disabled:dark:bg-white/[0.08] disabled:text-slate-500 disabled:dark:text-slate-400 disabled:shadow-none disabled:border disabled:border-black/[0.06] disabled:dark:border-white/[0.08]",
                                            "text-white shadow-md",
                                            !isEditMode && paymentMethod === 'Transfer'
                                                ? (isReceipt
                                                    ? "bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-105 shadow-blue-600/25"
                                                    : "bg-gradient-to-r from-rose-600 via-pink-600 to-indigo-600 hover:brightness-105 shadow-rose-600/25")
                                                : (isReceipt
                                                    ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105 shadow-emerald-600/25"
                                                    : "bg-gradient-to-r from-rose-600 to-pink-600 hover:brightness-105 shadow-rose-600/25")
                                        )}
                                    >
                                        {loading ? (
                                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        ) : isEditMode ? (
                                            <span>Lưu thay đổi {numericAmount > 0 ? `• ${formatNumber(numericAmount)} đ` : ''}</span>
                                        ) : numericAmount > 0 ? (
                                            <span>
                                                {isReceipt ? 'Thu' : 'Chi'} {paymentMethod === 'Transfer' ? 'C/K' : 'tiền mặt'} • {formatNumber(numericAmount)} đ
                                            </span>
                                        ) : (
                                            <span>
                                                {isReceipt ? 'Lập phiếu thu' : 'Lập phiếu chi'} {paymentMethod === 'Transfer' ? 'chuyển khoản' : 'tiền mặt'}
                                            </span>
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

export default QuickVoucherModal;
