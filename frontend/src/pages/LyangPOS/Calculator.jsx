import { useState, useEffect, useRef, useMemo } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import {
    Calculator as CalcIcon,
    Trash2,
    Plus,
    Minus,
    X,
    History,
    Copy,
    CheckCircle2,
    Delete
} from 'lucide-react';
import { cn } from '../../lib/utils';
import Toast from '../../components/widgets/Toast';
import ConfirmModal from '../../components/modals/ConfirmModal';

export default function Calculator() {
    const [inputValue, setInputValue] = useState('');
    const [mode, setMode] = useState('add'); // 'add' | 'sub'
    const [tape, setTape] = useState(() => {
        try {
            const saved = localStorage.getItem('debt_calculator_tape');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });
    const [note, setNote] = useState('');
    const [toast, setToast] = useState(null);
    const [showClearConfirm, setShowClearConfirm] = useState(false);
    const inputRef = useRef(null);
    const scrollRef = useRef(null);

    // F2 (focus & select input) and F4 (clear all history) shortcuts
    useEffect(() => {
        const handleGlobalKeyDown = (e) => {
            if (e.key === 'F2') {
                e.preventDefault();
                inputRef.current?.focus();
                inputRef.current?.select();
            } else if (e.key === 'F4') {
                e.preventDefault();
                setShowClearConfirm(true);
            }
        };
        window.addEventListener('keydown', handleGlobalKeyDown);
        return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    }, []);

    useEffect(() => {
        localStorage.setItem('debt_calculator_tape', JSON.stringify(tape));
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [tape]);

    const formatCurrency = (val) => new Intl.NumberFormat('vi-VN').format(val);

    const handleAdd = (e) => {
        e?.preventDefault();
        const raw = parseInt(inputValue.replace(/[^0-9]/g, ''), 10);
        if (isNaN(raw) || raw === 0) return;

        const signedValue = mode === 'sub' ? -raw : raw;
        const newItem = {
            id: Date.now(),
            value: signedValue,
            note: note.trim(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };

        setTape(prev => [...prev, newItem]);
        setInputValue('');
        setNote('');
        setMode('add');
        inputRef.current?.focus();
    };

    const removeLine = (id) => {
        setTape(prev => prev.filter(item => item.id !== id));
    };

    const confirmClearAll = () => {
        setTape([]);
        setShowClearConfirm(false);
        setToast({ message: 'Đã xóa toàn bộ lịch sử tính toán!', type: 'success' });
        inputRef.current?.focus();
    };

    const tapeWithRunning = useMemo(() => {
        let running = 0;
        return tape.map(item => {
            running += Number(item.value || 0);
            return { ...item, running };
        });
    }, [tape]);

    const total = tapeWithRunning.length > 0 ? tapeWithRunning[tapeWithRunning.length - 1].running : 0;

    const copyTotal = () => {
        navigator.clipboard.writeText(total.toString());
        setToast({ message: `Đã sao chép tổng: ${formatCurrency(total)} đ`, type: 'success' });
    };

    const handleQuickNumber = (num) => {
        setInputValue(prev => {
            const current = prev.replace(/[^0-9]/g, '');
            const combined = (current + num).slice(0, 12);
            const parsed = parseInt(combined, 10);
            return parsed ? formatCurrency(parsed) : '';
        });
        inputRef.current?.focus();
    };

    const handleBackspace = () => {
        setInputValue(prev => {
            const current = prev.replace(/[^0-9]/g, '').slice(0, -1);
            const parsed = parseInt(current, 10);
            return parsed ? formatCurrency(parsed) : '';
        });
        inputRef.current?.focus();
    };

    return (
        <div className="pt-2 px-4 pb-3 w-full h-full min-h-0 bg-transparent overflow-hidden flex flex-col gap-3 relative font-sans">
            {/* Compact Header */}
            <div className="flex flex-wrap justify-between items-center gap-3 shrink-0 pt-0.5">
                <div>
                    <h1 className="text-2xl md:text-3xl font-black text-primary dark:text-emerald-400 uppercase tracking-tight flex items-center gap-2.5 leading-snug pt-0.5">
                        <CalcIcon className="text-primary dark:text-emerald-400 shrink-0" size={26} />
                        Máy tính sổ nợ
                    </h1>
                    <div className="flex items-center gap-2 mt-0.5">
                        <span className="px-1.5 py-0.5 bg-primary/10 text-primary dark:text-emerald-300 text-[9px] font-black uppercase rounded-md tracking-tighter">
                            LyangPOS
                        </span>
                        <span className="w-1 h-1 rounded-full bg-primary/60" />
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            Cộng dồn, trừ nhanh và đối soát băng giấy lịch sử
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={copyTotal}
                        className="flex items-center gap-1.5 px-3.5 py-2 pos-card hover:bg-primary/10 rounded-xl text-primary dark:text-emerald-300 font-black transition-all text-xs uppercase tracking-wider cursor-pointer active:scale-95"
                        title="Sao chép tổng số tiền"
                    >
                        <Copy size={14} />
                        <span>Sao chép tổng</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowClearConfirm(true)}
                        disabled={tape.length === 0}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 border border-rose-500/20 font-black transition-all text-xs uppercase tracking-wider cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        <Trash2 size={14} />
                        <span>Xóa toàn bộ (F4)</span>
                    </button>
                </div>
            </div>

            {/* Main 2-Column Workspace — fits 100% height with zero clipping */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3.5 overflow-hidden">
                {/* Left Input & Keypad Card (5 cols) */}
                <div className="lg:col-span-5 pos-card rounded-2xl p-4 flex flex-col justify-between gap-3 h-full min-h-0 overflow-y-auto custom-scrollbar">
                    <form onSubmit={handleAdd} className="space-y-3">
                        {/* Mode Toggle + Label */}
                        <div className="flex items-center justify-between gap-2">
                            <label className="text-[10px] font-black text-primary/80 dark:text-emerald-300 uppercase tracking-widest ml-0.5">
                                {mode === 'add' ? 'Số tiền cần cộng (F2)' : 'Số tiền cần trừ (F2)'}
                            </label>
                            <div className="flex items-center gap-1 bg-primary/[0.06] dark:bg-slate-800/70 p-0.5 rounded-xl border border-primary/15 dark:border-slate-700">
                                <button
                                    type="button"
                                    onClick={() => { setMode('add'); inputRef.current?.focus(); }}
                                    className={cn(
                                        'px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all cursor-pointer',
                                        mode === 'add'
                                            ? 'bg-primary text-white shadow-xs'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-primary'
                                    )}
                                >
                                    <Plus size={11} strokeWidth={3} /> Cộng
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setMode('sub'); inputRef.current?.focus(); }}
                                    className={cn(
                                        'px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all cursor-pointer',
                                        mode === 'sub'
                                            ? 'bg-rose-600 text-white shadow-xs'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-rose-600'
                                    )}
                                >
                                    <Minus size={11} strokeWidth={3} /> Trừ
                                </button>
                            </div>
                        </div>

                        {/* Amount Display Input */}
                        <div className="relative">
                            <input
                                ref={inputRef}
                                autoFocus
                                type="text"
                                inputMode="numeric"
                                value={inputValue}
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    if (raw.includes('-')) {
                                        setMode('sub');
                                    } else if (raw.includes('+')) {
                                        setMode('add');
                                    }
                                    const val = raw.replace(/[^0-9]/g, '').slice(0, 12);
                                    setInputValue(val ? formatCurrency(parseInt(val, 10)) : '');
                                }}
                                placeholder="0"
                                className={cn(
                                    'w-full bg-white/80 dark:bg-slate-900/60 border rounded-2xl pl-5 pr-12 py-4 text-3xl sm:text-4xl font-black tabular-nums transition-all outline-none text-right',
                                    mode === 'sub'
                                        ? 'border-rose-500/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15 text-rose-600 dark:text-rose-400'
                                        : 'border-primary/25 focus:border-primary focus:ring-2 focus:ring-primary/15 text-primary dark:text-emerald-300'
                                )}
                            />
                            <span className={cn(
                                'absolute left-4 top-1/2 -translate-y-1/2 text-xl font-black select-none',
                                mode === 'sub' ? 'text-rose-500/70' : 'text-primary/50 dark:text-emerald-400/60'
                            )}>
                                {mode === 'sub' ? '−' : '+'}
                            </span>
                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-black text-lg select-none">
                                đ
                            </span>
                        </div>

                        {/* Quick Note */}
                        <input
                            type="text"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Ghi chú nhanh (VD: Tiền phân, Tiền thuốc, Khách trả...)"
                            className="w-full bg-white/75 dark:bg-slate-900/50 border border-primary/15 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all placeholder:text-slate-400"
                        />

                        {/* Submit Button */}
                        <button
                            type="submit"
                            className={cn(
                                'w-full py-3 rounded-xl font-black text-sm text-white shadow-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all uppercase tracking-wider cursor-pointer',
                                mode === 'sub'
                                    ? 'bg-gradient-to-r from-rose-600 to-rose-500'
                                    : 'bg-gradient-to-r from-primary via-[#3a681d] to-primary dark:from-emerald-600 dark:to-emerald-500'
                            )}
                        >
                            {mode === 'sub' ? <Minus size={18} strokeWidth={2.8} /> : <Plus size={18} strokeWidth={2.8} />}
                            <span>{mode === 'sub' ? 'Trừ khỏi sổ (Enter)' : 'Cộng vào sổ (Enter)'}</span>
                        </button>
                    </form>

                    {/* Divider */}
                    <div className="h-px bg-primary/10 dark:bg-slate-700/60 shrink-0" />

                    {/* Compact Tactile Keypad */}
                    <div className="space-y-2">
                        <div className="grid grid-cols-4 gap-2">
                            {['1', '2', '3', '0', '4', '5', '6', '00', '7', '8', '9', '000'].map(num => (
                                <button
                                    key={num}
                                    type="button"
                                    onClick={() => handleQuickNumber(num)}
                                    className="py-3 bg-white/70 dark:bg-slate-900/50 border border-primary/15 dark:border-slate-700 hover:border-primary/45 hover:bg-primary/[0.06] active:scale-95 rounded-xl font-black text-primary dark:text-emerald-300 transition-all text-lg tabular-nums cursor-pointer select-none"
                                >
                                    {num}
                                </button>
                            ))}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => { setInputValue(''); inputRef.current?.focus(); }}
                                className="py-2 bg-slate-500/8 hover:bg-rose-500/10 hover:text-rose-600 border border-primary/10 dark:border-slate-700 rounded-xl font-black text-xs uppercase tracking-wider text-slate-500 dark:text-slate-300 transition-all cursor-pointer active:scale-95"
                            >
                                Xóa ô nhập (C)
                            </button>
                            <button
                                type="button"
                                onClick={handleBackspace}
                                className="py-2 bg-slate-500/8 hover:bg-primary/10 hover:text-primary border border-primary/10 dark:border-slate-700 rounded-xl font-black text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95"
                            >
                                <Delete size={14} />
                                <span>Lùi 1 số</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Right Column: 2 Separate Bubbles (History Tape + Total Summary) */}
                <div className="lg:col-span-7 flex flex-col gap-3 h-full min-h-0 overflow-hidden">
                    {/* Bubble 1: History Tape Card */}
                    <div className="pos-card rounded-2xl flex-1 min-h-0 flex flex-col overflow-hidden">
                    {/* Tape Header */}
                    <div className="px-4 py-3 border-b border-primary/10 dark:border-slate-700/60 bg-gradient-to-r from-primary/[0.07] via-transparent to-[#d4a574]/[0.06] flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-primary/10 dark:bg-emerald-500/20 text-primary dark:text-emerald-300 flex items-center justify-center">
                                <History size={15} />
                            </div>
                            <span className="font-black text-primary dark:text-emerald-300 uppercase text-xs tracking-wider">
                                Băng giấy lịch sử
                            </span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-primary/10 dark:bg-emerald-500/15 text-primary dark:text-emerald-300 tabular-nums">
                            {tape.length} dòng đã nhập
                        </span>
                    </div>

                    {/* Tape Entries */}
                    <div
                        ref={scrollRef}
                        className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2 custom-scrollbar"
                    >
                        <AnimatePresence initial={false}>
                            {tapeWithRunning.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-3 py-16">
                                    <div className="w-16 h-16 rounded-2xl bg-primary/[0.06] text-primary/40 flex items-center justify-center">
                                        <CalcIcon size={32} strokeWidth={1.6} />
                                    </div>
                                    <div className="text-center">
                                        <p className="font-black text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                            Chưa có số nào được nhập
                                        </p>
                                        <p className="text-[11px] font-semibold text-slate-400 mt-0.5">
                                            Nhập số tiền bên trái rồi nhấn Enter để cộng dồn vào sổ
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                tapeWithRunning.map((item, index) => {
                                    const isNegative = item.value < 0;
                                    return (
                                        <m.div
                                            key={item.id}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, scale: 0.96 }}
                                            transition={{ duration: 0.16 }}
                                            className="group flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/60 dark:bg-slate-900/40 border border-primary/10 dark:border-slate-700/60 hover:border-primary/30 hover:bg-primary/[0.04] transition-colors"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-7 h-7 rounded-lg bg-primary/[0.08] dark:bg-slate-800 flex items-center justify-center text-[11px] font-black text-primary dark:text-emerald-300 tabular-nums shrink-0">
                                                    {index + 1}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className={cn(
                                                        'text-lg font-black tracking-tight tabular-nums leading-tight',
                                                        isNegative ? 'text-rose-600 dark:text-rose-400' : 'text-primary dark:text-emerald-300'
                                                    )}>
                                                        {isNegative ? '− ' : '+ '}
                                                        {formatCurrency(Math.abs(item.value))}
                                                        <span className="text-xs font-bold opacity-60 ml-1">đ</span>
                                                    </div>
                                                    {item.note && (
                                                        <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1 mt-0.5 truncate">
                                                            <CheckCircle2 size={11} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                            <span className="truncate">{item.note}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-3 shrink-0">
                                                <div className="text-right">
                                                    <div className="text-xs font-black text-slate-700 dark:text-slate-200 tabular-nums">
                                                        = {formatCurrency(item.running)} đ
                                                    </div>
                                                    <div className="text-[10px] font-semibold text-slate-400 tabular-nums">
                                                        {item.timestamp}
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => removeLine(item.id)}
                                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                                    title="Xóa dòng này"
                                                >
                                                    <X size={15} strokeWidth={2.5} />
                                                </button>
                                            </div>
                                        </m.div>
                                    );
                                })
                            )}
                        </AnimatePresence>
                    </div>

                    </div>

                    {/* Bubble 2: Floating Total Summary Card */}
                    <div className="rounded-2xl px-5 py-3.5 bg-gradient-to-r from-primary via-[#3a681d] to-primary dark:from-emerald-700 dark:via-emerald-600 dark:to-emerald-700 text-white border border-white/15 shadow-[0_12px_28px_-12px_rgba(45,80,22,0.45)] flex items-center justify-between gap-4 shrink-0">
                        <div>
                            <div className="text-[10px] font-black text-white/75 uppercase tracking-widest">
                                Tổng kết sổ nợ
                            </div>
                            <div className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums leading-tight mt-0.5">
                                {formatCurrency(total)} <span className="text-base font-bold opacity-80">đ</span>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={copyTotal}
                            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0"
                            title="Sao chép tổng số tiền"
                        >
                            <Copy size={14} />
                            <span>Copy</span>
                        </button>
                    </div>
                </div>
            </div>

            <ConfirmModal
                isOpen={showClearConfirm}
                title="Xóa toàn bộ lịch sử"
                message="Bạn có chắc chắn muốn xóa toàn bộ lịch sử tính toán sổ nợ không? Hành động này không thể hoàn tác."
                confirmText="Xóa toàn bộ"
                cancelText="Hủy bỏ"
                type="danger"
                onConfirm={confirmClearAll}
                onCancel={() => setShowClearConfirm(false)}
            />
            <AnimatePresence>
                {toast && (
                    <Toast
                        message={toast.message}
                        type={toast.type}
                        onClose={() => setToast(null)}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
