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
            backdropFilter: rawGlass.backdropFilter || 'blur(20px) saturate(160%)',
            WebkitBackdropFilter: rawGlass.WebkitBackdropFilter || 'blur(20px) saturate(160%)',
        }
        : undefined;

    const show = Boolean(isVisible && p);

    const isCustomer = p?.is_customer !== false;
    const isSupplier = Boolean(p?.is_supplier);
    const debt = Number(p?.debt_balance || 0);

    let partnerTypeLabel = 'Khách hàng';
    let partnerTypeClass = 'bg-emerald-500/12 border-emerald-500/25 text-emerald-700 dark:text-emerald-300';
    let avatarGradient = 'from-emerald-500 to-teal-600';
    if (isCustomer && isSupplier) {
        partnerTypeLabel = 'KH & NCC';
        partnerTypeClass = 'bg-blue-500/12 border-blue-500/25 text-blue-700 dark:text-blue-300';
        avatarGradient = 'from-blue-500 to-indigo-600';
    } else if (!isCustomer && isSupplier) {
        partnerTypeLabel = 'Nhà cung cấp';
        partnerTypeClass = 'bg-amber-500/12 border-amber-500/25 text-amber-700 dark:text-amber-300';
        avatarGradient = 'from-amber-500 to-orange-600';
    }

    const hasContactInfo = Boolean(p?.phone || p?.cccd || p?.address || p?.tax_code || p?.note);

    return (
        <AnimatePresence>
            {show && (
                <m.div
                    key="partner-hover-card"
                    initial={{ opacity: 0, y: position === 'top' ? 8 : -8, scale: 0.95 }}
                    animate={{
                        opacity: 1,
                        y: 0,
                        scale: 1,
                        transition: { type: 'spring', stiffness: 480, damping: 32, mass: 0.75 },
                    }}
                    exit={{
                        opacity: 0,
                        y: position === 'top' ? 5 : -5,
                        scale: 0.96,
                        transition: { duration: 0.13, ease: [0.4, 0, 1, 1] },
                    }}
                    style={{ willChange: 'transform, opacity' }}
                    className={cn(
                        "absolute left-0 w-[280px] sm:w-[296px] z-[4500] pointer-events-none select-none font-sans transform-gpu",
                        position === 'top' ? "bottom-full mb-2" : "top-full mt-2"
                    )}
                >
                    <div
                        style={glassCardStyle}
                        className={cn(
                            "rounded-2xl border p-3 flex flex-col gap-2 overflow-hidden",
                            isGlassTheme
                                ? "text-slate-900 dark:text-white"
                                : "dropdown-premium border-[#8b6f47]/30 dark:border-white/10 text-foreground shadow-xl"
                        )}
                    >
                        {/* Compact Single-Row Header */}
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <div className={cn(
                                    "w-7 h-7 rounded-lg bg-gradient-to-br text-white font-black text-[10.5px] flex items-center justify-center shadow-xs shrink-0",
                                    avatarGradient
                                )}>
                                    {getInitials(p.name)}
                                </div>
                                <div className="flex items-baseline gap-1.5 min-w-0">
                                    <h4 className={cn(
                                        "text-[13px] font-black uppercase tracking-tight truncate leading-none",
                                        isGlassTheme ? "text-slate-900 dark:text-white" : "text-foreground"
                                    )}>
                                        {p.name}
                                    </h4>
                                    {p.code && (
                                        <span className="text-[9.5px] font-mono font-bold text-slate-400 shrink-0">
                                            #{p.code}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <span className={cn(
                                "px-1.5 py-0.5 rounded-md text-[8.5px] font-black uppercase tracking-wider border shrink-0",
                                partnerTypeClass
                            )}>
                                {partnerTypeLabel}
                            </span>
                        </div>

                        {/* Compact Debt Strip */}
                        <div className={cn(
                            "rounded-xl px-2.5 py-1.5 border flex items-center justify-between gap-2",
                            debt > 0
                                ? "bg-rose-500/[0.08] dark:bg-rose-500/[0.12] border-rose-500/20"
                                : debt < 0
                                    ? "bg-emerald-500/[0.08] dark:bg-emerald-500/[0.12] border-emerald-500/20"
                                    : "bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08]"
                        )}>
                            <div className="flex items-center gap-1.5 min-w-0">
                                {debt > 0 ? (
                                    <AlertCircle size={13} strokeWidth={2.5} className="text-rose-500 shrink-0" />
                                ) : debt < 0 ? (
                                    <Wallet size={13} strokeWidth={2.5} className="text-emerald-500 shrink-0" />
                                ) : (
                                    <CheckCircle2 size={13} strokeWidth={2.5} className="text-emerald-500 shrink-0" />
                                )}
                                <span className={cn(
                                    "text-[10px] font-extrabold uppercase tracking-wider truncate",
                                    debt > 0
                                        ? "text-rose-600 dark:text-rose-400"
                                        : debt < 0
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : "text-slate-500 dark:text-slate-400"
                                )}>
                                    {debt > 0 ? 'Đang nợ' : debt < 0 ? 'Còn dư' : 'Sạch nợ'}
                                </span>
                            </div>
                            <div className={cn(
                                "text-[13.5px] font-black tabular-nums tracking-tight leading-none shrink-0",
                                debt > 0
                                    ? "text-rose-600 dark:text-rose-400"
                                    : debt < 0
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : isGlassTheme ? "text-slate-700 dark:text-slate-200" : "text-foreground"
                            )}>
                                {formatNumber(Math.abs(debt))}<span className="text-[10.5px] font-bold ml-0.5">đ</span>
                            </div>
                        </div>

                        {/* Clean Borderless Contact Details */}
                        {hasContactInfo && (
                            <div className="space-y-1 px-0.5 text-[11px]">
                                {p.phone && (
                                    <div className="flex items-center gap-2">
                                        <Phone size={11.5} strokeWidth={2.4} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                        <span className="font-bold tabular-nums tracking-wide">
                                            {formatPhoneReadable(p.phone)}
                                        </span>
                                    </div>
                                )}
                                {p.cccd && (
                                    <div className="flex items-center gap-2">
                                        <CreditCard size={11.5} strokeWidth={2.4} className="text-indigo-500 dark:text-indigo-400 shrink-0" />
                                        <span className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                                            CCCD: <strong className={cn("font-black tracking-wider", isGlassTheme ? "text-slate-800 dark:text-slate-100" : "text-foreground")}>{p.cccd}</strong>
                                        </span>
                                    </div>
                                )}
                                {p.address && (
                                    <div className="flex items-start gap-2">
                                        <MapPin size={11.5} strokeWidth={2.4} className="text-blue-500 dark:text-blue-400 shrink-0 mt-0.5" />
                                        <span className="font-semibold leading-snug line-clamp-2">
                                            {p.address}
                                        </span>
                                    </div>
                                )}
                                {p.tax_code && (
                                    <div className="flex items-center gap-2">
                                        <Receipt size={11.5} strokeWidth={2.4} className="text-purple-500 dark:text-purple-400 shrink-0" />
                                        <span className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                                            MST: <strong className={cn("font-black", isGlassTheme ? "text-slate-800 dark:text-slate-100" : "text-foreground")}>{p.tax_code}</strong>
                                        </span>
                                    </div>
                                )}
                                {p.note && (
                                    <div className="flex items-start gap-2">
                                        <FileText size={11} strokeWidth={2.3} className="text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
                                        <span className="italic text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2">
                                            "{p.note}"
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Minimal Shortcut Footer */}
                        <div className={cn(
                            "pt-1.5 border-t flex items-center justify-between text-[9px] font-bold",
                            isGlassTheme
                                ? "border-black/[0.06] dark:border-white/[0.08] text-slate-400 dark:text-slate-400"
                                : "border-slate-200/60 dark:border-slate-800/60 text-muted-foreground"
                        )}>
                            <span className="flex items-center gap-1">
                                <Edit3 size={9} /> Nhấp đúp để sửa
                            </span>
                            <span className="font-mono">F3 Tìm khách</span>
                        </div>
                    </div>
                </m.div>
            )}
        </AnimatePresence>
    );
});

export default PartnerInfoHoverCard;
