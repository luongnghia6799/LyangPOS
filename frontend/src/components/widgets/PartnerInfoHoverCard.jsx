import React, { useRef } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import {
    Phone, MapPin, Receipt, FileText, Edit3, CreditCard,
    CheckCircle2, AlertCircle, Wallet
} from 'lucide-react';
import { cn, formatNumber } from '../../lib/utils';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const formatPhoneReadable = (raw) => {
    if (!raw) return '';
    const digits = String(raw).replace(/\D/g, '');
    if (digits.length === 10 || digits.length === 11) {
        return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
    }
    return raw;
};

const getInitials = (name) => {
    if (!name) return '?';
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export const PartnerInfoHoverCard = React.memo(({ partner, isVisible, position = 'bottom' }) => {
    const isGlassTheme = useGlassTheme();
    const rawGlass = useCardGlassStyle({ opacityScale: 1.5, includeGlow: false });
    const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

    // Keep last valid partner so AnimatePresence plays full exit animation
    const lastPartnerRef = useRef(partner);
    if (partner) lastPartnerRef.current = partner;
    const p = partner || lastPartnerRef.current;

    const glassCardStyle = isGlassTheme
        ? {
            backgroundColor: rawGlass.backgroundColor || (isDarkDoc ? 'rgba(14, 20, 17, 0.90)' : 'rgba(255, 255, 255, 0.90)'),
            ...(rawGlass.backgroundImage ? { backgroundImage: rawGlass.backgroundImage } : {}),
            borderColor: rawGlass.borderColor || (isDarkDoc ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.09)'),
            boxShadow: rawGlass.boxShadow || (isDarkDoc
                ? '0 20px 48px -14px rgba(0,0,0,0.75), inset 0 1px 0 rgba(255,255,255,0.1)'
                : '0 18px 44px -14px rgba(15,23,42,0.16), 0 4px 14px -4px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,0.95)'),
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
        }
        : undefined;

    const show = Boolean(isVisible && p);

    const isCustomer = p?.is_customer !== false;
    const isSupplier = Boolean(p?.is_supplier);
    const debt = Number(p?.debt_balance || 0);

    let partnerTypeLabel = 'Khách hàng';
    let partnerTypeDot = 'bg-emerald-500';
    let partnerTypeClass = 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300';
    let avatarGradient = 'from-emerald-600 via-emerald-600 to-teal-700';
    let accentBarGradient = 'from-emerald-500 via-teal-500 to-emerald-400';

    if (isCustomer && isSupplier) {
        partnerTypeLabel = 'KH & NCC';
        partnerTypeDot = 'bg-blue-500';
        partnerTypeClass = 'bg-blue-500/10 border-blue-500/25 text-blue-700 dark:text-blue-300';
        avatarGradient = 'from-blue-600 via-blue-600 to-indigo-700';
        accentBarGradient = 'from-blue-500 via-indigo-500 to-sky-400';
    } else if (!isCustomer && isSupplier) {
        partnerTypeLabel = 'Nhà cung cấp';
        partnerTypeDot = 'bg-amber-500';
        partnerTypeClass = 'bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300';
        avatarGradient = 'from-amber-500 via-amber-600 to-orange-600';
        accentBarGradient = 'from-amber-500 via-orange-500 to-amber-400';
    }

    if (debt > 0) {
        accentBarGradient = 'from-rose-500 via-rose-500 to-pink-500';
    }

    const hasContactInfo = Boolean(p?.phone || p?.cccd || p?.address || p?.tax_code || p?.note);

    return (
        <AnimatePresence>
            {show && (
                <m.div
                    key="partner-hover-card"
                    initial={{ opacity: 0, y: position === 'top' ? 8 : -8, scale: 0.96 }}
                    animate={{
                        opacity: 1,
                        y: 0,
                        scale: 1,
                        transition: { type: 'spring', stiffness: 480, damping: 32, mass: 0.75 },
                    }}
                    exit={{
                        opacity: 0,
                        y: position === 'top' ? 5 : -5,
                        scale: 0.97,
                        transition: { duration: 0.13, ease: [0.4, 0, 1, 1] },
                    }}
                    style={{ willChange: 'transform, opacity' }}
                    className={cn(
                        "absolute left-0 w-[290px] sm:w-[306px] z-[4500] pointer-events-none select-none font-sans transform-gpu",
                        position === 'top' ? "bottom-full mb-2.5" : "top-full mt-2.5"
                    )}
                >
                    <div
                        style={glassCardStyle}
                        className={cn(
                            "rounded-2xl border overflow-hidden flex flex-col",
                            isGlassTheme
                                ? "text-slate-900 dark:text-white"
                                : "bg-[#fdfbf7] dark:bg-[#181c17] border-[#8b6f47]/25 dark:border-white/12 text-foreground shadow-[0_18px_42px_-12px_rgba(92,70,40,0.28)] dark:shadow-[0_20px_48px_-12px_rgba(0,0,0,0.75)]"
                        )}
                    >
                        {/* Subtle top semantic accent line */}
                        <div className={cn("h-[3px] w-full bg-gradient-to-r opacity-90", accentBarGradient)} />

                        {/* Main body */}
                        <div className="p-3.5 flex flex-col gap-2.5">
                            {/* Header: Avatar + Name + Role Pill */}
                            <div className="flex items-center gap-2.5">
                                <div className={cn(
                                    "w-9 h-9 rounded-xl bg-gradient-to-br text-white font-black text-xs flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_10px_-2px_rgba(0,0,0,0.18)]",
                                    avatarGradient
                                )}>
                                    {getInitials(p.name)}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <h4 className={cn(
                                            "text-[13.5px] font-black uppercase tracking-tight truncate leading-normal py-0.5 -my-0.5",
                                            isGlassTheme ? "text-slate-900 dark:text-white" : "text-slate-900 dark:text-white"
                                        )}>
                                            {p.name}
                                        </h4>
                                        {p.code && (
                                            <span className="px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.08] text-[9px] font-mono font-bold text-slate-500 dark:text-slate-400 shrink-0 leading-none">
                                                #{p.code}
                                            </span>
                                        )}
                                    </div>
                                    <div className="mt-1 flex items-center gap-1.5">
                                        <span className={cn(
                                            "inline-flex items-center gap-1 px-1.5 py-[3px] rounded-md text-[9px] font-extrabold uppercase tracking-wider border leading-snug",
                                            partnerTypeClass
                                        )}>
                                            <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", partnerTypeDot)} />
                                            {partnerTypeLabel}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Balance / Debt Summary Tile */}
                            <div className={cn(
                                "rounded-xl px-3 py-2 border flex items-center justify-between gap-2",
                                debt > 0
                                    ? "bg-gradient-to-r from-rose-500/[0.09] to-pink-500/[0.04] dark:from-rose-500/[0.16] dark:to-rose-500/[0.06] border-rose-500/25"
                                    : debt < 0
                                        ? "bg-gradient-to-r from-emerald-500/[0.09] to-teal-500/[0.04] dark:from-emerald-500/[0.16] dark:to-emerald-500/[0.06] border-emerald-500/25"
                                        : "bg-gradient-to-r from-emerald-500/[0.06] to-transparent dark:from-emerald-500/[0.1] dark:to-transparent border-emerald-500/20"
                            )}>
                                <div className="flex items-center gap-2 min-w-0">
                                    <span className={cn(
                                        "w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
                                        debt > 0
                                            ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                            : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                    )}>
                                        {debt > 0 ? (
                                            <AlertCircle size={14} strokeWidth={2.5} />
                                        ) : debt < 0 ? (
                                            <Wallet size={14} strokeWidth={2.5} />
                                        ) : (
                                            <CheckCircle2 size={14} strokeWidth={2.5} />
                                        )}
                                    </span>
                                    <div className="flex flex-col min-w-0">
                                        <span className="text-[8.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 leading-snug">
                                            Công nợ
                                        </span>
                                        <span className={cn(
                                            "text-[10.5px] font-black uppercase tracking-wide leading-snug truncate",
                                            debt > 0
                                                ? "text-rose-600 dark:text-rose-400"
                                                : "text-emerald-700 dark:text-emerald-400"
                                        )}>
                                            {debt > 0 ? 'Đang nợ' : debt < 0 ? 'Còn dư' : 'Sạch nợ'}
                                        </span>
                                    </div>
                                </div>
                                <div className={cn(
                                    "text-[16px] font-black tabular-nums tracking-tight leading-none shrink-0",
                                    debt > 0
                                        ? "text-rose-600 dark:text-rose-400"
                                        : "text-emerald-700 dark:text-emerald-400"
                                )}>
                                    {formatNumber(Math.abs(debt))}
                                    <span className="text-[11px] font-bold opacity-80 ml-0.5">đ</span>
                                </div>
                            </div>

                            {/* Contact & Metadata Rows */}
                            {hasContactInfo && (
                                <div className="flex flex-col gap-1.5 text-[11.5px]">
                                    {p.phone && (
                                        <div className="flex items-center gap-2">
                                            <span className="w-5 h-5 rounded-md bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                <Phone size={11} strokeWidth={2.4} />
                                            </span>
                                            <span className="font-extrabold tabular-nums tracking-wide text-slate-800 dark:text-slate-100">
                                                {formatPhoneReadable(p.phone)}
                                            </span>
                                        </div>
                                    )}
                                    {p.address && (
                                        <div className="flex items-start gap-2">
                                            <span className="w-5 h-5 rounded-md bg-blue-500/12 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                                                <MapPin size={11} strokeWidth={2.4} />
                                            </span>
                                            <span className="font-semibold leading-snug text-slate-700 dark:text-slate-200 line-clamp-2">
                                                {p.address}
                                            </span>
                                        </div>
                                    )}
                                    {p.cccd && (
                                        <div className="flex items-center gap-2">
                                            <span className="w-5 h-5 rounded-md bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                                                <CreditCard size={11} strokeWidth={2.4} />
                                            </span>
                                            <span className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                                                CCCD: <strong className="font-extrabold tracking-wider text-slate-800 dark:text-slate-100">{p.cccd}</strong>
                                            </span>
                                        </div>
                                    )}
                                    {p.tax_code && (
                                        <div className="flex items-center gap-2">
                                            <span className="w-5 h-5 rounded-md bg-purple-500/12 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                                                <Receipt size={11} strokeWidth={2.4} />
                                            </span>
                                            <span className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                                                MST: <strong className="font-extrabold text-slate-800 dark:text-slate-100">{p.tax_code}</strong>
                                            </span>
                                        </div>
                                    )}
                                    {p.note && (
                                        <div className="mt-0.5 flex items-start gap-2 px-2.5 py-1.5 rounded-lg bg-amber-500/[0.08] dark:bg-amber-500/[0.12] border border-amber-500/20">
                                            <FileText size={11} strokeWidth={2.3} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                            <span className="italic text-[10.5px] leading-snug text-amber-900/80 dark:text-amber-200/90 line-clamp-2">
                                                {p.note}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Polished Keyboard-Hint Footer */}
                        <div className={cn(
                            "px-3.5 py-2 border-t flex items-center justify-between text-[9.5px] font-bold",
                            isGlassTheme
                                ? "bg-black/[0.025] dark:bg-white/[0.035] border-black/[0.06] dark:border-white/[0.08] text-slate-500 dark:text-slate-400"
                                : "bg-[#f5efe4]/70 dark:bg-white/[0.03] border-[#8b6f47]/15 dark:border-white/[0.08] text-[#7a6850] dark:text-slate-400"
                        )}>
                            <span className="flex items-center gap-1.5">
                                <Edit3 size={10} strokeWidth={2.4} className="opacity-75" />
                                <span>Nhấp đúp để sửa</span>
                            </span>
                            <span className="flex items-center gap-1">
                                <kbd className="px-1.5 py-[1px] rounded bg-white/80 dark:bg-white/10 border border-black/10 dark:border-white/15 font-mono text-[9px] font-black text-slate-700 dark:text-slate-200 shadow-[0_1px_0_rgba(0,0,0,0.06)]">
                                    F3
                                </kbd>
                                <span>Tìm khách</span>
                            </span>
                        </div>
                    </div>
                </m.div>
            )}
        </AnimatePresence>
    );
});

export default PartnerInfoHoverCard;
