import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    X, SquarePen, Eye, EyeOff, User, FileText,
    Printer, Package, TrendingUp, Camera, Check, Loader2
} from 'lucide-react';
import Portal from '../widgets/Portal';
import { formatCurrency, formatDate, cn } from '../../lib/utils';
import { checkIsAdmin } from '../../lib/auth';
import { copyOrderImageToClipboard } from '../../lib/copyOrderImage';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const ActionTooltip = ({ text, children, position = "top", className = "" }) => (
    <div className={cn("relative group/tip flex items-center justify-center", className)}>
        {children}
        <div className={cn(
            "absolute pointer-events-none px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider whitespace-nowrap shadow-xl border transition-all duration-150 opacity-0 group-hover/tip:opacity-100 z-[999999] backdrop-blur-xl",
            "bg-[#fbf9f4]/95 text-[#2d5016] border-[#8b6f47]/30 shadow-[#8b6f47]/10 dark:bg-[#1c1916]/95 dark:text-[#d4a574] dark:border-white/20 dark:shadow-black/60 ring-1 ring-black/5 dark:ring-white/5",
            position === "top" && "bottom-full mb-2 left-1/2 -translate-x-1/2 translate-y-1 group-hover/tip:translate-y-0",
            position === "bottom" && "top-full mt-2 left-1/2 -translate-x-1/2 -translate-y-1 group-hover/tip:translate-y-0",
            position === "bottom-left" && "top-full mt-2 right-0 -translate-y-1 group-hover/tip:translate-y-0",
            position === "bottom-right" && "top-full mt-2 left-0 -translate-y-1 group-hover/tip:translate-y-0",
            position === "left" && "right-full mr-2 top-1/2 -translate-y-1/2 translate-x-1 group-hover/tip:translate-x-0",
            position === "right" && "left-full ml-2 top-1/2 -translate-y-1/2 -translate-x-1 group-hover/tip:translate-x-0"
        )}>
            {text}
        </div>
    </div>
);

const calculateOrderProfit = (order) => {
    if (!order || !order.details || !Array.isArray(order.details) || order.details.length === 0) return 0;
    return order.details.reduce((sum, item) => {
        if (!item.product_id) return sum; // Sản phẩm thêm ngoài không tính lợi nhuận
        const qty = Number(item.quantity) || 0;
        const sellPrice = item.price !== undefined ? Number(item.price) : (Number(item.unit_price) || 0);
        const costPrice = (item.cost_price !== undefined && item.cost_price !== null && item.cost_price !== '')
            ? Number(item.cost_price)
            : (Number(item.latest_cost_price) || 0);
        const lineRevenue = item.total_price !== undefined && item.total_price !== null ? Number(item.total_price) : (sellPrice * qty);
        const lineCost = costPrice * qty;
        return sum + (lineRevenue - lineCost);
    }, 0);
};

export default function OrderDetailViewModal({
    isOpen,
    order,
    partner,
    type: propType,
    onClose,
    onEditOrder,
    onPrintOrder,
}) {
    const isGlassTheme = useGlassTheme();
    const rawModalGlassStyle = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
    const modalGlassStyle = isGlassTheme
        ? {
            ...rawModalGlassStyle,
            backgroundColor: rawModalGlassStyle.backdropFilter
                ? rawModalGlassStyle.backgroundColor
                : (document.documentElement.classList.contains('dark')
                    ? 'rgba(14, 22, 16, 0.80)'
                    : 'rgba(255, 255, 255, 0.78)'),
            backdropFilter: rawModalGlassStyle.backdropFilter || 'blur(20px)',
            WebkitBackdropFilter: rawModalGlassStyle.WebkitBackdropFilter || 'blur(20px)',
        }
        : {};

    const [detailOrder, setDetailOrder] = useState(order);
    const [showDetailProfit, setShowDetailProfit] = useState(true);
    const [copyState, setCopyState] = useState('idle'); // 'idle' | 'copying' | 'copied' | 'downloaded' | 'error'

    const isAdmin = useMemo(() => {
        try {
            const u = JSON.parse(sessionStorage.getItem('user') || '{}');
            return checkIsAdmin(u?.role);
        } catch (e) {
            return false;
        }
    }, []);

    useEffect(() => {
        if (!isOpen || !order) {
            setDetailOrder(null);
            return;
        }
        setDetailOrder(order);

        let cancelled = false;
        if (order.id && (!order.details || order.details.length === 0)) {
            axios.get(`/api/orders/${order.id}`)
                .then((res) => {
                    if (!cancelled && res.data) {
                        setDetailOrder({
                            ...order,
                            ...res.data,
                            partner: res.data.partner || order.partner || partner || null,
                            partner_name: res.data.partner_name || order.partner_name || partner?.name,
                            partner_phone: res.data.partner_phone || order.partner_phone || partner?.phone,
                            partner_address: res.data.partner_address || order.partner_address || partner?.address,
                        });
                    }
                })
                .catch(() => {});
        }
        return () => {
            cancelled = true;
        };
    }, [isOpen, order, partner]);

    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onClose?.();
            }
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    const activeOrder = detailOrder || order;
    const orderType = propType || activeOrder?.type || 'Sale';
    const resolvedPartnerName = activeOrder?.partner_name || activeOrder?.partner?.name || partner?.name || (orderType === 'Purchase' ? 'NCC vãng lai' : 'Khách lẻ');
    const resolvedPartnerPhone = activeOrder?.partner_phone || activeOrder?.partner?.phone || partner?.phone;

    const handleCopyOrderImage = async () => {
        if (!activeOrder || copyState === 'copying') return;
        setCopyState('copying');
        try {
            const res = await copyOrderImageToClipboard(activeOrder, {
                partner: activeOrder.partner || partner,
                orderType
            });
            setCopyState(res?.mode === 'download' ? 'downloaded' : 'copied');
            setTimeout(() => setCopyState('idle'), 2400);
        } catch (err) {
            console.error('Copy order image failed:', err);
            setCopyState('error');
            setTimeout(() => setCopyState('idle'), 2400);
        }
    };

    return (
        <Portal zIndex={600000}>
            <AnimatePresence mode="wait">
                {isOpen && activeOrder && (
                    <div
                        className="fixed inset-0 z-[600000] flex items-center justify-center p-3 md:p-6 overflow-y-auto no-print"
                        style={{ contain: 'layout style' }}
                    >
                        {/* Separate GPU-composited Backdrop */}
                        <m.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                            onClick={() => onClose?.()}
                            className="fixed inset-0 bg-black/50 backdrop-blur-[3px] transform-gpu"
                            style={{ willChange: 'opacity' }}
                        />

                        {/* Modal Card — GPU-composited transform + opacity only */}
                        <m.div
                            initial={{ opacity: 0, scale: 0.94, y: 18 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96, y: 10, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
                            transition={{
                                type: 'spring',
                                stiffness: 460,
                                damping: 34,
                                mass: 0.72,
                                opacity: { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
                            }}
                            className={cn(
                                "manga-modal w-full max-w-3xl rounded-[2rem] border flex flex-col relative z-10 overflow-hidden shadow-[0_24px_70px_-16px_rgba(0,0,0,0.45)] text-slate-900 dark:text-slate-100 my-auto transform-gpu",
                                !isGlassTheme && "bg-[#fbf9f4] dark:bg-[#1a1c1e] border-[#8b6f47]/30 dark:border-white/10"
                            )}
                            style={{ willChange: 'transform, opacity', contain: 'layout paint style', ...modalGlassStyle }}
                        >
                            {/* Modal Header */}
                            <div className="p-4 px-6 flex items-center justify-between border-b border-[#8b6f47]/15 dark:border-white/10 bg-transparent shrink-0">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-[#8b6f47]/10 dark:bg-[#d4a574]/15 rounded-2xl flex items-center justify-center border border-[#8b6f47]/20 dark:border-white/10 text-[#8b6f47] dark:text-[#d4a574] shrink-0">
                                        <FileText size={20} strokeWidth={2.5} />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-black text-[#2d5016] dark:text-[#d4a574] uppercase tracking-wide leading-tight flex items-center gap-2">
                                            {orderType === 'Purchase' ? 'Chi tiết đơn nhập hàng' : 'Chi tiết hóa đơn'} #{activeOrder.display_id || activeOrder.id}
                                            <span className="text-[9px] font-black px-2 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full border border-emerald-500/20 uppercase tracking-wider">
                                                ĐANG XEM
                                            </span>
                                        </h3>
                                        <p className="text-[#8b6f47]/70 dark:text-[#d4a574]/60 text-[10px] font-bold uppercase tracking-widest mt-0.5">
                                            {activeOrder.date ? formatDate(activeOrder.date) : 'Hôm nay'}
                                        </p>
                                    </div>
                                </div>

                                <ActionTooltip text="Đóng (ESC)" position="bottom-left">
                                    <button
                                        onClick={() => onClose?.()}
                                        className="w-8 h-8 flex items-center justify-center rounded-xl bg-black/[0.04] dark:bg-white/[0.05] hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 border border-[#8b6f47]/20 dark:border-white/10 transition-colors active:scale-95 cursor-pointer"
                                    >
                                        <X size={16} strokeWidth={2.5} />
                                    </button>
                                </ActionTooltip>
                            </div>

                            {/* Modal Body */}
                            <m.div
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.22, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
                                className="p-5 md:p-6 overflow-y-auto max-h-[75vh] space-y-4 custom-scrollbar transform-gpu"
                                style={{ willChange: 'transform, opacity' }}
                            >
                                {/* Info Cards Grid */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                    <div className="p-3 bg-black/[0.02] dark:bg-white/[0.03] rounded-2xl border border-[#8b6f47]/15 dark:border-white/10">
                                        <span className="text-[9px] font-black text-[#8b6f47]/70 dark:text-[#d4a574]/70 uppercase tracking-widest block">
                                            {orderType === 'Purchase' ? 'Nhà cung cấp' : 'Khách hàng'}
                                        </span>
                                        <span className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase truncate block mt-1">
                                            {resolvedPartnerName}
                                        </span>
                                        {resolvedPartnerPhone && (
                                            <span className="text-[10px] font-bold text-slate-400 block mt-0.5">
                                                {resolvedPartnerPhone}
                                            </span>
                                        )}
                                    </div>

                                    <div className="p-3 bg-black/[0.02] dark:bg-white/[0.03] rounded-2xl border border-[#8b6f47]/15 dark:border-white/10">
                                        <span className="text-[9px] font-black text-[#8b6f47]/70 dark:text-[#d4a574]/70 uppercase tracking-widest block">
                                            Thời gian lập
                                        </span>
                                        <span className="text-xs font-black text-slate-900 dark:text-slate-100 tabular-nums block mt-1">
                                            {activeOrder.date ? new Date(activeOrder.date).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                                        </span>
                                        <span className="text-[10px] font-bold text-slate-400 block mt-0.5">
                                            {activeOrder.date ? new Date(activeOrder.date).toLocaleDateString('vi-VN') : ''}
                                        </span>
                                    </div>

                                    <div className="p-3 bg-black/[0.02] dark:bg-white/[0.03] rounded-2xl border border-[#8b6f47]/15 dark:border-white/10">
                                        <span className="text-[9px] font-black text-[#8b6f47]/70 dark:text-[#d4a574]/70 uppercase tracking-widest block">
                                            Phương thức
                                        </span>
                                        <span className={cn(
                                            "inline-block mt-1 px-2 py-0.5 text-[10px] font-black uppercase rounded-lg border",
                                            activeOrder.payment_method === 'Debt'
                                                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25"
                                                : activeOrder.payment_method === 'Transfer'
                                                    ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25"
                                                    : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                                        )}>
                                            {activeOrder.payment_method === 'Debt' ? 'Ghi nợ' : (activeOrder.payment_method === 'Transfer' ? 'Chuyển khoản' : 'Tiền mặt')}
                                        </span>
                                    </div>

                                    <div className="p-3 bg-black/[0.02] dark:bg-white/[0.03] rounded-2xl border border-[#8b6f47]/15 dark:border-white/10">
                                        <span className="text-[9px] font-black text-[#8b6f47]/70 dark:text-[#d4a574]/70 uppercase tracking-widest block">
                                            Người tạo
                                        </span>
                                        <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 uppercase truncate block mt-1 flex items-center gap-1">
                                            <User size={12} />
                                            {activeOrder.created_by || 'Admin'}
                                        </span>
                                    </div>
                                </div>

                                {/* Items Table */}
                                <div className="rounded-2xl border border-[#8b6f47]/20 dark:border-white/10 overflow-hidden shadow-xs">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-black/[0.03] dark:bg-white/[0.04] border-b border-[#8b6f47]/15 dark:border-white/10 text-[9px] font-black uppercase text-[#8b6f47] dark:text-[#d4a574] tracking-wider">
                                                <th className="py-2.5 px-3.5">#</th>
                                                <th className="py-2.5 px-3.5">Sản phẩm</th>
                                                <th className="py-2.5 px-2.5 text-center">ĐVT</th>
                                                <th className="py-2.5 px-3 text-right">SL</th>
                                                <th className="py-2.5 px-3 text-right">Đơn giá</th>
                                                <th className="py-2.5 px-3.5 text-right">Thành tiền</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[#8b6f47]/10 dark:divide-white/5 text-xs">
                                            {(activeOrder.details || []).map((item, idx) => {
                                                const qty = item.quantity || 1;
                                                const unitPrice = item.price !== undefined ? item.price : (item.unit_price || 0);
                                                const lineTotal = qty * unitPrice;
                                                return (
                                                    <tr key={idx} className="hover:bg-black/[0.01] dark:hover:bg-white/[0.02] transition-colors">
                                                        <td className="py-2.5 px-3.5 font-bold text-slate-400 text-[10px] tabular-nums">
                                                            {idx + 1}
                                                        </td>
                                                        <td className="py-2.5 px-3.5 font-black text-slate-900 dark:text-slate-100">
                                                            {item.product_name || item.product?.name || 'Sản phẩm'}
                                                        </td>
                                                        <td className="py-2.5 px-2.5 text-center font-bold text-slate-600 dark:text-slate-400 text-[11px]">
                                                            {item.unit || item.product_unit || item.product?.unit || 'Cái'}
                                                        </td>
                                                        <td className="py-2.5 px-3 text-right font-black text-[#2d5016] dark:text-emerald-400 tabular-nums">
                                                            {qty}
                                                        </td>
                                                        <td className="py-2.5 px-3 text-right font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                                                            {formatCurrency(unitPrice)}
                                                        </td>
                                                        <td className="py-2.5 px-3.5 text-right font-black text-slate-900 dark:text-slate-100 tabular-nums">
                                                            {formatCurrency(lineTotal)}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Order Note if available */}
                                {activeOrder.note && (
                                    <div className="p-3 bg-amber-500/10 rounded-2xl border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold italic">
                                        <strong className="font-black not-italic uppercase tracking-wide mr-1.5">Ghi chú:</strong>
                                        {activeOrder.note}
                                    </div>
                                )}

                                {/* Total Summary */}
                                <div className="p-4 bg-black/[0.02] dark:bg-white/[0.03] rounded-2xl border border-[#8b6f47]/20 dark:border-white/10 flex items-center justify-between gap-3">
                                    <div>
                                        <span className="text-[10px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-[#d4a574] block">
                                            {orderType === 'Purchase' ? 'Tổng tiền nhập hàng' : 'Tổng tiền thanh toán'}
                                        </span>
                                        <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 tabular-nums">
                                            {formatCurrency(activeOrder.total_amount)}
                                        </span>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-[#8b6f47]/70 dark:text-[#d4a574]/70 block">
                                            Tổng số lượng
                                        </span>
                                        <div className="text-xs sm:text-sm font-black text-slate-700 dark:text-slate-300 mt-0.5">
                                            <span>{(activeOrder.details || []).length} mặt hàng</span>
                                            <span className="text-slate-400 dark:text-slate-500 font-bold ml-1.5">
                                                ({(activeOrder.details || []).reduce((sum, item) => sum + (Number(item.quantity) || 1), 0)} món)
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </m.div>

                            {/* Modal Footer Actions */}
                            <div className="p-4 px-6 border-t border-[#8b6f47]/15 dark:border-white/10 bg-transparent flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                                <div className="flex items-center gap-2">
                                    {onPrintOrder && (
                                        <ActionTooltip text={orderType === 'Purchase' ? 'In phiếu nhập' : 'In hóa đơn'}>
                                            <button
                                                onClick={() => {
                                                    onPrintOrder(activeOrder, orderType === 'Purchase' ? 'Purchase' : 'Sale');
                                                }}
                                                className="w-9 h-9 bg-emerald-500/10 hover:bg-emerald-600 text-emerald-600 hover:text-white rounded-xl border border-emerald-500/25 transition-all active:scale-95 flex items-center justify-center cursor-pointer"
                                            >
                                                <Printer size={16} strokeWidth={2.2} />
                                            </button>
                                        </ActionTooltip>
                                    )}

                                    {onPrintOrder && orderType === 'Sale' && (
                                        <ActionTooltip text="In phiếu xuất">
                                            <button
                                                onClick={() => {
                                                    onPrintOrder(activeOrder, 'Delivery');
                                                }}
                                                className="w-9 h-9 bg-amber-500/10 hover:bg-amber-600 text-amber-600 hover:text-white rounded-xl border border-amber-500/25 transition-all active:scale-95 flex items-center justify-center cursor-pointer"
                                            >
                                                <Package size={16} strokeWidth={2.2} />
                                            </button>
                                        </ActionTooltip>
                                    )}

                                    <ActionTooltip text={
                                        copyState === 'copied'
                                            ? 'Đã copy ảnh! Dán (Ctrl+V) gửi khách'
                                            : copyState === 'downloaded'
                                                ? 'Đã tải ảnh toa hàng'
                                                : copyState === 'error'
                                                    ? 'Lỗi chụp ảnh toa'
                                                    : 'Copy ảnh toa hàng'
                                    }>
                                        <button
                                            type="button"
                                            onClick={handleCopyOrderImage}
                                            disabled={copyState === 'copying'}
                                            className={cn(
                                                "h-9 px-3 rounded-xl border transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer font-black text-[11px] uppercase tracking-wider whitespace-nowrap",
                                                copyState === 'copied' || copyState === 'downloaded'
                                                    ? "bg-emerald-600 text-white border-emerald-500 shadow-sm shadow-emerald-600/25"
                                                    : "bg-sky-500/10 hover:bg-sky-600 text-sky-700 dark:text-sky-300 hover:text-white border-sky-500/25"
                                            )}
                                        >
                                            {copyState === 'copying' ? (
                                                <Loader2 size={15} className="animate-spin shrink-0" />
                                            ) : copyState === 'copied' || copyState === 'downloaded' ? (
                                                <Check size={15} strokeWidth={2.8} className="shrink-0" />
                                            ) : (
                                                <Camera size={15} strokeWidth={2.2} className="shrink-0" />
                                            )}
                                            <span className="hidden sm:inline">
                                                {copyState === 'copied' ? 'Đã copy' : copyState === 'downloaded' ? 'Đã tải' : 'Copy ảnh'}
                                            </span>
                                        </button>
                                    </ActionTooltip>

                                    {onEditOrder && (
                                        <ActionTooltip text="Nạp ra giỏ (Sửa đơn)">
                                            <button
                                                onClick={() => {
                                                    const enrichedOrder = {
                                                        ...activeOrder,
                                                        partner: activeOrder.partner || partner || (activeOrder.partner_id ? {
                                                            id: activeOrder.partner_id,
                                                            name: activeOrder.partner_name,
                                                            phone: activeOrder.partner_phone,
                                                            address: activeOrder.partner_address
                                                        } : null)
                                                    };
                                                    onEditOrder(enrichedOrder);
                                                    onClose?.();
                                                }}
                                                className="w-9 h-9 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white rounded-xl shadow-sm shadow-emerald-700/20 transition-all active:scale-95 flex items-center justify-center cursor-pointer"
                                            >
                                                <SquarePen size={16} strokeWidth={2.4} />
                                            </button>
                                        </ActionTooltip>
                                    )}
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    {orderType === 'Sale' && isAdmin && (() => {
                                        const detailProfit = calculateOrderProfit(activeOrder);
                                        const margin = activeOrder.total_amount > 0 ? (detailProfit / activeOrder.total_amount) * 100 : 0;
                                        return (
                                            <button
                                                type="button"
                                                onClick={() => setShowDetailProfit(prev => !prev)}
                                                className="h-9 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 transition-all flex items-center gap-2 cursor-pointer select-none active:scale-95 whitespace-nowrap"
                                                title="Bấm để ẩn/hiện số tiền lợi nhuận"
                                            >
                                                <TrendingUp size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={2.5} />
                                                <span className="text-[10px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-[#d4a574]">
                                                    Lãi:
                                                </span>
                                                {showDetailProfit ? (
                                                    <div className="flex items-center gap-1.5">
                                                        <span className={cn(
                                                            "text-xs font-black tabular-nums",
                                                            detailProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                                                        )}>
                                                            {detailProfit >= 0 ? '+' : ''}{formatCurrency(detailProfit)}
                                                        </span>
                                                        <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                                                            {margin.toFixed(1)}%
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs font-black text-slate-400 tracking-wider">
                                                        ••••••••
                                                    </span>
                                                )}
                                                {showDetailProfit ? (
                                                    <Eye size={13} className="text-emerald-600/70 ml-0.5 shrink-0" />
                                                ) : (
                                                    <EyeOff size={13} className="text-slate-400 ml-0.5 shrink-0" />
                                                )}
                                            </button>
                                        );
                                    })()}

                                    <button
                                        onClick={() => onClose?.()}
                                        className="h-9 px-4 bg-black/[0.04] dark:bg-white/[0.06] hover:bg-[#8b6f47]/15 rounded-xl border border-[#8b6f47]/25 dark:border-white/10 font-black text-xs uppercase tracking-wider text-[#8b6f47] dark:text-[#d4a574] transition-all active:scale-95 whitespace-nowrap cursor-pointer"
                                    >
                                        Đóng
                                    </button>
                                </div>
                            </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>
        </Portal>
    );
}
