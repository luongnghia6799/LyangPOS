import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    X, SquarePen, Eye, EyeOff, User, FileText,
    Printer, Package, TrendingUp, Camera, Check, Loader2, Coins, QrCode, FileDown, ScanQrCode
} from 'lucide-react';
import Portal from '../widgets/Portal';
import InvoiceQrModal from './InvoiceQrModal';
import { formatCurrency, formatDate, cn } from '../../lib/utils';
import { checkIsAdmin } from '../../lib/auth';
import { copyOrderImageToClipboard, exportOrderPdf } from '../../lib/copyOrderImage';
import {
    fetchBankSettings,
    hasConfiguredBankInfo,
    getIncludeBankQrPreference,
    setIncludeBankQrPreference,
} from '../../lib/vietqr';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const ActionTooltip = ({ text, children, position = "top", className = "" }) => (
    <div className={cn("relative group/tip flex items-center justify-center", className)}>
        {children}
        <div className={cn(
            "absolute pointer-events-none invisible group-hover/tip:visible px-2.5 py-1 rounded-xl text-[10px] font-extrabold tracking-wide whitespace-nowrap shadow-lg border transition-[opacity,transform,visibility] duration-150 opacity-0 group-hover/tip:opacity-100 z-[999999]",
            "bg-slate-900/95 text-white border-white/10 dark:bg-white/95 dark:text-slate-900 dark:border-black/10",
            position === "top" && "bottom-full mb-2 left-1/2 -translate-x-1/2 translate-y-1 ",
            position === "top-right" && "bottom-full mb-2 left-0 translate-y-1 ",
            position === "top-left" && "bottom-full mb-2 right-0 translate-y-1 ",
            position === "bottom" && "top-full mt-2 left-1/2 -translate-x-1/2 -translate-y-1 ",
            position === "bottom-left" && "top-full mt-2 right-0 -translate-y-1 ",
            position === "bottom-right" && "top-full mt-2 left-0 -translate-y-1 ",
            position === "left" && "right-full mr-2 top-1/2 -translate-y-1/2 translate-x-1 ",
            position === "right" && "left-full ml-2 top-1/2 -translate-y-1/2 -translate-x-1 "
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
    const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const modalBackdropLayerStyle = isGlassTheme
        ? {
            backgroundColor: isDarkDoc ? 'rgba(14, 20, 17, 0.96)' : 'rgba(255, 255, 255, 0.96)',
            ...(rawModalGlassStyle.backgroundImage ? { backgroundImage: rawModalGlassStyle.backgroundImage } : {}),
            contain: 'strict',
        }
        : null;
    const modalBorderStyle = isGlassTheme
        ? {
            borderColor: rawModalGlassStyle.borderColor || (isDarkDoc ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'),
        }
        : {};

    const [detailOrder, setDetailOrder] = useState(order);
    const [showDetailProfit, setShowDetailProfit] = useState(true);
    const [copyState, setCopyState] = useState('idle'); // 'idle' | 'copying' | 'copied' | 'downloaded' | 'error'
    const [pdfState, setPdfState] = useState('idle'); // 'idle' | 'exporting' | 'done' | 'error'
    const [includeBankQr, setIncludeBankQr] = useState(() => getIncludeBankQrPreference());
    const [bankSettings, setBankSettings] = useState(null);
    const [showQrModal, setShowQrModal] = useState(false);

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
    const hasBankConfigured = hasConfiguredBankInfo(bankSettings);

    useEffect(() => {
        if (!isOpen || orderType === 'Purchase') return;
        let cancelled = false;
        setIncludeBankQr(getIncludeBankQrPreference());
        fetchBankSettings()
            .then((bs) => {
                if (!cancelled) setBankSettings(bs);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [isOpen, orderType]);

    const handleToggleBankQr = () => {
        setIncludeBankQr((prev) => {
            const next = !prev;
            setIncludeBankQrPreference(next);
            return next;
        });
    };

    const handleCopyOrderImage = async () => {
        if (!activeOrder || copyState === 'copying') return;
        setCopyState('copying');
        try {
            const res = await copyOrderImageToClipboard(activeOrder, {
                partner: activeOrder.partner || partner,
                orderType,
                includeBankQr: orderType !== 'Purchase' ? includeBankQr : false,
                bankSettings,
            });
            setCopyState(res?.mode === 'download' ? 'downloaded' : 'copied');
            setTimeout(() => setCopyState('idle'), 2400);
        } catch (err) {
            console.error('Copy order image failed:', err);
            setCopyState('error');
            setTimeout(() => setCopyState('idle'), 2400);
        }
    };

    const handleExportOrderPdf = async () => {
        if (!activeOrder || pdfState === 'exporting') return;
        setPdfState('exporting');
        try {
            await exportOrderPdf(activeOrder, {
                partner: activeOrder.partner || partner,
                orderType,
                includeBankQr: orderType !== 'Purchase' ? includeBankQr : false,
                bankSettings,
            });
            setPdfState('done');
            setTimeout(() => setPdfState('idle'), 2400);
        } catch (err) {
            console.error('Export order PDF failed:', err);
            setPdfState('error');
            setTimeout(() => setPdfState('idle'), 2400);
        }
    };

    return (
        <Portal zIndex={1200000}>
            <AnimatePresence mode="wait">
                {isOpen && activeOrder && (
                    <m.div
                        key="order-detail-modal-root"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.14 }}
                        className="fixed inset-0 z-[1200000] flex items-center justify-center p-3 md:p-6 overflow-y-auto no-print"
                        style={{ contain: 'layout style' }}
                    >
                        {/* Separate GPU-composited Backdrop */}
                        <m.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                            onClick={() => onClose?.()}
                            className="fixed inset-0 bg-slate-950/40 dark:bg-black/62 transform-gpu"
                            style={{ willChange: 'opacity' }}
                        />

                        {/* Modal Card — GPU-composited transform + opacity only */}
                        <m.div
                            initial={{ opacity: 0, scale: 0.965, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.97, y: 6, transition: { duration: 0.13, ease: [0.4, 0, 1, 1] } }}
                            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                            className={cn(
                                "w-full max-w-3xl rounded-[28px] border flex flex-col relative z-10 overflow-hidden shadow-[0_28px_80px_-18px_rgba(0,0,0,0.45)] text-slate-900 dark:text-slate-100 my-auto transform-gpu",
                                !isGlassTheme && "bg-[#fbf9f4] dark:bg-[#141816] border-black/10 dark:border-white/10"
                            )}
                            style={{ willChange: 'transform, opacity', contain: 'layout paint style', ...modalBorderStyle }}
                        >
                            {modalBackdropLayerStyle && (
                                <div
                                    aria-hidden="true"
                                    className="absolute inset-0 pointer-events-none z-0 rounded-[inherit]"
                                    style={modalBackdropLayerStyle}
                                />
                            )}

                            {/* Modal Header */}
                            <div className="relative z-10 px-6 py-4 flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-primary/12 dark:bg-primary/20 rounded-2xl flex items-center justify-center text-primary shrink-0">
                                        <FileText size={20} strokeWidth={2.4} />
                                    </div>
                                    <div>
                                        <h3 className="text-[15px] font-black text-slate-900 dark:text-white uppercase tracking-tight leading-tight flex items-center gap-2">
                                            {orderType === 'Purchase' ? 'Chi tiết đơn nhập hàng' : 'Chi tiết hóa đơn'} #{activeOrder.display_id || activeOrder.id}
                                            <span className="text-[10px] font-extrabold px-2 py-0.5 bg-primary/12 text-primary rounded-full uppercase tracking-wider">
                                                Đang xem
                                            </span>
                                        </h3>
                                        <p className="text-slate-500 dark:text-slate-400 text-[11px] font-semibold mt-0.5">
                                            {activeOrder.date ? formatDate(activeOrder.date) : 'Hôm nay'}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    {orderType === 'Sale' && (
                                        <ActionTooltip text="Hiện mã VietQR to cho khách quét" position="bottom-left">
                                            <button
                                                type="button"
                                                onClick={() => setShowQrModal(true)}
                                                className="h-8 px-3 flex items-center gap-1.5 rounded-xl bg-primary/10 dark:bg-primary/20 hover:bg-primary text-primary dark:text-emerald-300 hover:text-white border border-primary/20 transition-all active:scale-95 cursor-pointer text-[11px] font-black uppercase tracking-wider whitespace-nowrap"
                                            >
                                                <ScanQrCode size={14} strokeWidth={2.4} className="shrink-0" />
                                                <span>Quét QR</span>
                                            </button>
                                        </ActionTooltip>
                                    )}

                                    <ActionTooltip text="Đóng (ESC)" position="bottom-left">
                                        <button
                                            type="button"
                                            onClick={() => onClose?.()}
                                            className="w-8 h-8 flex items-center justify-center rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-rose-500/15 text-slate-500 dark:text-slate-300 hover:text-rose-500 transition-colors active:scale-95 cursor-pointer"
                                        >
                                            <X size={16} strokeWidth={2.5} />
                                        </button>
                                    </ActionTooltip>
                                </div>
                            </div>

                            {/* Modal Body */}
                            <div
                                className="relative z-10 p-5 overflow-y-auto overscroll-contain max-h-[75vh] space-y-3.5 custom-scrollbar"
                                style={{ willChange: 'scroll-position', transform: 'translateZ(0)' }}
                            >
                                {/* Compact Unified Metadata Strip */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 rounded-2xl bg-white/75 dark:bg-white/[0.05] border border-white/70 dark:border-white/[0.08] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.04)] sm:divide-x divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
                                    <div className="px-3.5 py-2.5 min-w-0">
                                        <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider block leading-none">
                                            {orderType === 'Purchase' ? 'Nhà cung cấp' : 'Khách hàng'}
                                        </span>
                                        <span className="text-xs font-black text-slate-900 dark:text-white uppercase truncate block mt-1 leading-tight">
                                            {resolvedPartnerName}
                                        </span>
                                        {resolvedPartnerPhone && (
                                            <span className="text-[10px] font-semibold text-slate-400 block mt-0.5 tabular-nums leading-none">
                                                {resolvedPartnerPhone}
                                            </span>
                                        )}
                                    </div>

                                    <div className="px-3.5 py-2.5 min-w-0">
                                        <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider block leading-none">
                                            Thời gian lập
                                        </span>
                                        <div className="flex items-baseline gap-1.5 mt-1 leading-tight">
                                            <span className="text-xs font-black text-slate-900 dark:text-white tabular-nums">
                                                {activeOrder.date ? new Date(activeOrder.date).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                                            </span>
                                            <span className="text-[10.5px] font-semibold text-slate-400 tabular-nums">
                                                {activeOrder.date ? new Date(activeOrder.date).toLocaleDateString('vi-VN') : ''}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="px-3.5 py-2.5 min-w-0 border-t sm:border-t-0 border-black/[0.05] dark:border-white/[0.06]">
                                        <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider block leading-none">
                                            Phương thức
                                        </span>
                                        <span className={cn(
                                            "inline-flex items-center mt-1 px-2 py-0.5 text-[10px] font-extrabold uppercase rounded-full leading-none",
                                            activeOrder.payment_method === 'Debt'
                                                ? "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                                                : activeOrder.payment_method === 'Transfer'
                                                    ? "bg-blue-500/12 text-blue-600 dark:text-blue-400"
                                                    : "bg-primary/12 text-primary"
                                        )}>
                                            {activeOrder.payment_method === 'Debt' ? 'Ghi nợ' : (activeOrder.payment_method === 'Transfer' ? 'Chuyển khoản' : 'Tiền mặt')}
                                        </span>
                                    </div>

                                    <div className="px-3.5 py-2.5 min-w-0 border-t sm:border-t-0 border-black/[0.05] dark:border-white/[0.06]">
                                        <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider block leading-none">
                                            Người tạo
                                        </span>
                                        <span className="text-xs font-black text-primary uppercase truncate mt-1 flex items-center gap-1 leading-tight">
                                            <User size={11} strokeWidth={2.5} className="shrink-0" />
                                            <span className="truncate">{activeOrder.created_by || 'Admin'}</span>
                                        </span>
                                    </div>
                                </div>

                                {/* Items Table */}
                                <div className="rounded-2xl border border-white/70 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.04] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.04)] overflow-hidden">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-black/[0.025] dark:bg-white/[0.04] border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
                                                <th className="py-2.5 px-3.5 w-10">#</th>
                                                <th className="py-2.5 px-3.5">Sản phẩm</th>
                                                <th className="py-2.5 px-2.5 text-center">ĐVT</th>
                                                <th className="py-2.5 px-3 text-right">SL</th>
                                                <th className="py-2.5 px-3 text-right">Đơn giá</th>
                                                <th className="py-2.5 px-3.5 text-right">Thành tiền</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06] text-xs">
                                            {(activeOrder.details || []).map((item, idx) => {
                                                const qty = item.quantity || 1;
                                                const unitPrice = item.price !== undefined ? item.price : (item.unit_price || 0);
                                                const lineTotal = qty * unitPrice;
                                                return (
                                                    <tr key={idx} className="hover:bg-primary/[0.03] dark:hover:bg-white/[0.03] transition-colors">
                                                        <td className="py-2.5 px-3.5 font-bold text-slate-400 text-[10.5px] tabular-nums">
                                                            {idx + 1}
                                                        </td>
                                                        <td className="py-2.5 px-3.5 font-extrabold text-slate-900 dark:text-white">
                                                            {item.product_name || item.product?.name || 'Sản phẩm'}
                                                        </td>
                                                        <td className="py-2.5 px-2.5 text-center font-semibold text-slate-500 dark:text-slate-400 text-[11px]">
                                                            {item.unit || item.product_unit || item.product?.unit || 'Cái'}
                                                        </td>
                                                        <td className="py-2.5 px-3 text-right tabular-nums">
                                                            <span className="inline-flex items-center justify-center min-w-[26px] px-1.5 py-0.5 rounded-lg bg-primary/10 text-primary font-black text-[11.5px]">
                                                                {qty}
                                                            </span>
                                                        </td>
                                                        <td className="py-2.5 px-3 text-right font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                                                            {formatCurrency(unitPrice)}
                                                        </td>
                                                        <td className="py-2.5 px-3.5 text-right font-black text-slate-900 dark:text-white tabular-nums">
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
                                    <div className="px-3.5 py-2.5 bg-amber-500/10 rounded-2xl border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs font-semibold italic">
                                        <strong className="font-black not-italic uppercase tracking-wide mr-1.5">Ghi chú:</strong>
                                        {activeOrder.note}
                                    </div>
                                )}

                                {/* Executive Grand Total Hero Card */}
                                <div className="relative overflow-hidden p-4 px-5 rounded-[22px] bg-gradient-to-br from-primary/[0.12] via-white/90 to-white/75 dark:from-primary/[0.22] dark:via-white/[0.06] dark:to-white/[0.03] border border-primary/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_28px_-14px_rgba(var(--primary-rgb,45,80,22),0.25)] flex items-center justify-between gap-4">
                                    <div className="flex items-center gap-3.5 min-w-0">
                                        <div className="w-11 h-11 rounded-2xl bg-primary text-white flex items-center justify-center shadow-sm shrink-0">
                                            <Coins size={20} strokeWidth={2.3} />
                                        </div>
                                        <div className="min-w-0">
                                            <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-primary block leading-none">
                                                {orderType === 'Purchase' ? 'Tổng tiền nhập hàng' : 'Tổng tiền thanh toán'}
                                            </span>
                                            <span className="text-2xl sm:text-[28px] font-black text-slate-900 dark:text-white tabular-nums tracking-tight leading-none mt-1.5 block">
                                                {formatCurrency(activeOrder.total_amount)}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                                        <div className="flex items-center gap-1.5">
                                            <span className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.08] text-[11px] font-extrabold text-slate-700 dark:text-slate-200 tabular-nums">
                                                {(activeOrder.details || []).length} mặt hàng
                                            </span>
                                            <span className="px-2.5 py-1 rounded-full bg-primary/12 dark:bg-primary/20 text-[11px] font-black text-primary tabular-nums">
                                                {(activeOrder.details || []).reduce((sum, item) => sum + (Number(item.quantity) || 1), 0)} món
                                            </span>
                                        </div>
                                        {activeOrder.payment_method === 'Debt' && (Number(activeOrder.amount_paid) || 0) > 0 && (
                                            <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                                                Đã trả <strong className="text-slate-800 dark:text-white">{formatCurrency(activeOrder.amount_paid)}</strong> • Còn nợ <strong className="text-rose-600 dark:text-rose-400">{formatCurrency((activeOrder.total_amount || 0) - (activeOrder.amount_paid || 0))}</strong>
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Modal Footer Actions */}
                            <div className="relative z-10 px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                                <div className="flex items-center gap-1.5">
                                    {onPrintOrder && (
                                        <ActionTooltip text={orderType === 'Purchase' ? 'In phiếu nhập' : 'In hóa đơn'}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    onPrintOrder(activeOrder, orderType === 'Purchase' ? 'Purchase' : 'Sale');
                                                }}
                                                className="w-9 h-9 bg-black/[0.045] dark:bg-white/[0.06] hover:bg-primary/15 text-slate-600 dark:text-slate-300 hover:text-primary rounded-xl transition-colors active:scale-95 flex items-center justify-center cursor-pointer"
                                            >
                                                <Printer size={16} strokeWidth={2.2} />
                                            </button>
                                        </ActionTooltip>
                                    )}

                                    {onPrintOrder && orderType === 'Sale' && (
                                        <ActionTooltip text="In phiếu xuất">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    onPrintOrder(activeOrder, 'Delivery');
                                                }}
                                                className="w-9 h-9 bg-black/[0.045] dark:bg-white/[0.06] hover:bg-amber-500/15 text-slate-600 dark:text-slate-300 hover:text-amber-600 rounded-xl transition-colors active:scale-95 flex items-center justify-center cursor-pointer"
                                            >
                                                <Package size={16} strokeWidth={2.2} />
                                            </button>
                                        </ActionTooltip>
                                    )}

                                    {orderType === 'Sale' && (
                                        <ActionTooltip
                                            position="top-right"
                                            text={
                                                !hasBankConfigured
                                                    ? 'Chưa cài STK (vào Cài đặt → QR Pay)'
                                                    : includeBankQr
                                                        ? `Kèm QR: ${bankSettings?.shop_bank ? `${bankSettings.shop_bank} - ` : ''}${bankSettings?.shop_bank_account} (Bấm tắt)`
                                                        : 'Bật kèm STK & mã QR khi xuất ảnh/PDF'
                                            }
                                        >
                                            <button
                                                type="button"
                                                onClick={handleToggleBankQr}
                                                className={cn(
                                                    "w-9 h-9 rounded-xl transition-all active:scale-95 flex items-center justify-center cursor-pointer border relative",
                                                    includeBankQr && hasBankConfigured
                                                        ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/22"
                                                        : includeBankQr && !hasBankConfigured
                                                            ? "bg-amber-500/12 border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20"
                                                            : "bg-black/[0.045] dark:bg-white/[0.06] border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
                                                )}
                                            >
                                                <QrCode size={16} strokeWidth={2.3} />
                                                {includeBankQr && hasBankConfigured && (
                                                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#141816]" />
                                                )}
                                            </button>
                                        </ActionTooltip>
                                    )}

                                    <ActionTooltip
                                        position="top-right"
                                        text={
                                            copyState === 'copied'
                                                ? 'Đã copy ảnh! Dán (Ctrl+V) gửi khách'
                                                : copyState === 'downloaded'
                                                    ? 'Đã tải ảnh toa hàng'
                                                    : copyState === 'error'
                                                        ? 'Lỗi chụp ảnh toa'
                                                        : (orderType === 'Sale' && includeBankQr && hasBankConfigured
                                                            ? 'Copy ảnh hóa đơn kèm QR gửi Zalo'
                                                            : 'Copy ảnh toa hàng')
                                        }
                                    >
                                        <button
                                            type="button"
                                            onClick={handleCopyOrderImage}
                                            disabled={copyState === 'copying'}
                                            className={cn(
                                                "w-9 h-9 rounded-xl transition-all active:scale-95 flex items-center justify-center cursor-pointer",
                                                copyState === 'copied' || copyState === 'downloaded'
                                                    ? "bg-emerald-600 text-white shadow-sm"
                                                    : "bg-black/[0.045] dark:bg-white/[0.06] hover:bg-sky-500/15 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400"
                                            )}
                                        >
                                            {copyState === 'copying' ? (
                                                <Loader2 size={16} className="animate-spin" />
                                            ) : copyState === 'copied' || copyState === 'downloaded' ? (
                                                <Check size={16} strokeWidth={2.8} />
                                            ) : (
                                                <Camera size={16} strokeWidth={2.2} />
                                            )}
                                        </button>
                                    </ActionTooltip>

                                    <ActionTooltip
                                        position="top-right"
                                        text={
                                            pdfState === 'done'
                                                ? 'Đã xuất file PDF hóa đơn'
                                                : pdfState === 'error'
                                                    ? 'Lỗi xuất file PDF'
                                                    : (orderType === 'Sale' && includeBankQr && hasBankConfigured
                                                        ? 'Xuất PDF hóa đơn kèm QR & STK'
                                                        : 'Xuất file PDF hóa đơn (A4)')
                                        }
                                    >
                                        <button
                                            type="button"
                                            onClick={handleExportOrderPdf}
                                            disabled={pdfState === 'exporting'}
                                            className={cn(
                                                "w-9 h-9 rounded-xl transition-all active:scale-95 flex items-center justify-center cursor-pointer",
                                                pdfState === 'done'
                                                    ? "bg-emerald-600 text-white shadow-sm"
                                                    : "bg-black/[0.045] dark:bg-white/[0.06] hover:bg-blue-500/15 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
                                            )}
                                        >
                                            {pdfState === 'exporting' ? (
                                                <Loader2 size={16} className="animate-spin" />
                                            ) : pdfState === 'done' ? (
                                                <Check size={16} strokeWidth={2.8} />
                                            ) : (
                                                <FileDown size={16} strokeWidth={2.2} />
                                            )}
                                        </button>
                                    </ActionTooltip>

                                    {onEditOrder && (
                                        <ActionTooltip text="Nạp ra giỏ (Sửa đơn)">
                                            <button
                                                type="button"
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
                                                className="h-9 px-3.5 bg-primary hover:opacity-95 text-white rounded-xl shadow-sm transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer font-extrabold text-[11px] uppercase tracking-wider whitespace-nowrap"
                                            >
                                                <SquarePen size={14} strokeWidth={2.5} className="shrink-0" />
                                                <span className="hidden sm:inline">Sửa đơn</span>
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
                                                className="h-9 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 transition-all flex items-center gap-2 cursor-pointer select-none active:scale-95 whitespace-nowrap"
                                                title="Bấm để ẩn/hiện số tiền lợi nhuận"
                                            >
                                                <TrendingUp size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={2.5} />
                                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
                                                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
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
                                        type="button"
                                        onClick={() => onClose?.()}
                                        className="h-9 px-4 bg-black/[0.05] dark:bg-white/[0.07] hover:bg-black/[0.1] dark:hover:bg-white/[0.12] rounded-xl font-extrabold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-200 transition-all active:scale-95 whitespace-nowrap cursor-pointer"
                                    >
                                        Đóng
                                    </button>
                                </div>
                            </div>
                        </m.div>
                    </m.div>
                )}
            </AnimatePresence>
            {orderType === 'Sale' && activeOrder && (
                <InvoiceQrModal
                    isOpen={showQrModal}
                    onClose={() => setShowQrModal(false)}
                    amount={
                        activeOrder.payment_method === 'Debt' && (Number(activeOrder.amount_paid) || 0) > 0
                            ? Math.max(0, (Number(activeOrder.total_amount) || 0) - (Number(activeOrder.amount_paid) || 0))
                            : (Number(activeOrder.total_amount) || 0)
                    }
                    orderId={activeOrder.display_id || activeOrder.id}
                    partnerName={resolvedPartnerName}
                    order={activeOrder}
                    partner={activeOrder.partner || partner}
                />
            )}
        </Portal>
    );
}
