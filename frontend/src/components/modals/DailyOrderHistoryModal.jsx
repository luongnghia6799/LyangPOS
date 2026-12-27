import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    History, Clock, Search, X, SquarePen, Trash2, Eye, EyeOff, User, FileText,
    Calendar, RefreshCcw, ShoppingBag, Printer, Package,
    ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
    Maximize2, Minimize2, TrendingUp, Coins, Banknote, CreditCard, AlertCircle,
    Camera, Check, Loader2, Landmark, ArrowDownLeft, ArrowUpRight, Wallet
} from 'lucide-react';
import Portal from '../widgets/Portal';
import OrderDetailViewModal from './OrderDetailViewModal';
import CustomDatePicker from '../forms/CustomDatePicker';
import CustomSelect from '../forms/CustomSelect';
import { formatCurrency, formatNumber, formatDate, getLocalDateString, cn, removeAccents } from '../../lib/utils';
import { checkIsAdmin } from '../../lib/auth';
import { copyOrderImageToClipboard } from '../../lib/copyOrderImage';
import { BACKDROP_MOTION, MODAL_CARD_MOTION, BACKDROP_STYLE, MODAL_CARD_STYLE } from '../../lib/modalMotion';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

// Custom sleek tooltip component replacing native browser titles
const ActionTooltip = ({ text, children, position = "top", className = "" }) => (
    <div className={cn("relative group/tip flex items-center justify-center", className)}>
        {children}
        <div className={cn(
            "swiss-action-tooltip absolute pointer-events-none invisible group-hover/tip:visible px-2.5 py-1 rounded-xl text-[10px] font-extrabold tracking-wide whitespace-nowrap shadow-lg border transition-[opacity,transform,visibility] duration-150 opacity-0 group-hover/tip:opacity-100 z-[999999]",
            "bg-slate-900/95 text-white border-white/10 dark:bg-white/95 dark:text-slate-900 dark:border-black/10",
            position === "top" && "bottom-full mb-2 left-1/2 -translate-x-1/2 translate-y-1 ",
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

// Helper to calculate total gross profit for an order based on sell price and cost price
const extractBalanceAfter = (log) => {
    if (log?.balance_after !== null && log?.balance_after !== undefined) {
        return Number(log.balance_after);
    }
    const text = String(log?.raw_text || log?.content || '');
    const m = text.match(/(?:số\s*dư(?:\s*(?:khả\s*dụng|hiện\s*tại|cuối|tk))?|so\s*du(?:\s*(?:kha\s*dung|hien\s*tai|cuoi|tk))?|sd(?:\s*(?:hien\s*tai|tk))?)\s*[:=\-]?\s*([0-9][0-9.,]*)/i);
    if (!m) return null;
    const digits = m[1].replace(/[.,]/g, '');
    const num = Number(digits);
    return Number.isFinite(num) && digits.length > 0 ? num : null;
};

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

export default function DailyOrderHistoryModal({
    isOpen,
    onClose,
    onEditOrder,
    onDeleteOrder,
    onPrintOrder,
    type = 'Sale',
    settings: propSettings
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

    const [orders, setOrders] = useState([]);
    const [bankLogs, setBankLogs] = useState([]);
    const [loadingBankLogs, setLoadingBankLogs] = useState(false);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('ALL');
    const [selectedDate, setSelectedDate] = useState(() => getLocalDateString());
    const [isMaximized, setIsMaximized] = useState(false);
    const searchInputRef = useRef(null);

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [selectedDetailOrder, setSelectedDetailOrder] = useState(null);
    const [showDetailProfit, setShowDetailProfit] = useState(true);
    const [copyState, setCopyState] = useState('idle');

    const handleCopyDetailImage = async () => {
        if (!selectedDetailOrder || copyState === 'copying') return;
        setCopyState('copying');
        try {
            const res = await copyOrderImageToClipboard(selectedDetailOrder, {
                partner: selectedDetailOrder.partner,
                orderType: type
            });
            setCopyState(res?.mode === 'download' ? 'downloaded' : 'copied');
            setTimeout(() => setCopyState('idle'), 2400);
        } catch (err) {
            console.error('Copy order image failed:', err);
            setCopyState('error');
            setTimeout(() => setCopyState('idle'), 2400);
        }
    };
    const isAdmin = useMemo(() => {
        try {
            const u = JSON.parse(sessionStorage.getItem('user') || '{}');
            return checkIsAdmin(u?.role);
        } catch (e) {
            return false;
        }
    }, []);

    // Reset selectedDate to current local date and auto-focus search AFTER open animation finishes (prevents mid-animation layout jank)
    useEffect(() => {
        if (isOpen) {
            const today = getLocalDateString();
            setSelectedDate(prev => (prev !== today ? today : prev));
            const timer = setTimeout(() => {
                if (searchInputRef.current) {
                    searchInputRef.current.focus({ preventScroll: true });
                    searchInputRef.current.select();
                }
            }, 220);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    const fetchDailyOrders = async () => {
        setLoading(true);
        try {
            const parts = selectedDate.split('-');
            let year, month, day;
            if (parts.length === 3) {
                year = parseInt(parts[0], 10);
                month = parseInt(parts[1], 10);
                day = parseInt(parts[2], 10);
            } else {
                const d = new Date(selectedDate);
                year = d.getFullYear();
                month = d.getMonth() + 1;
                day = d.getDate();
            }

            // Fetch FULL list of orders for the selected day (no limit parameter returns all)
            const res = await axios.get('/api/orders', {
                params: {
                    type,
                    year,
                    month,
                    day
                }
            });
            const items = res.data.items || res.data || [];
            setOrders(Array.isArray(items) ? items : []);
            setCurrentPage(1);
        } catch (err) {
            console.error('Error fetching daily orders:', err);
            try {
                const res2 = await axios.get(`/api/orders?type=${type}&limit=500&page=1`);
                const items2 = res2.data.items || res2.data || [];
                const filtered = items2.filter(o => {
                    if (!o.date) return false;
                    const od = getLocalDateString(o.date);
                    return od === selectedDate;
                });
                setOrders(filtered);
                setCurrentPage(1);
            } catch (e2) {
                console.error(e2);
            }
        } finally {
            setLoading(false);
        }
    };

    const fetchDailyBankLogs = async () => {
        if (type !== 'Sale') return;
        setLoadingBankLogs(true);
        try {
            const res = await axios.get('/api/bank-notify/logs', {
                params: { date: selectedDate, limit: 200 }
            });
            setBankLogs(Array.isArray(res.data) ? res.data : []);
        } catch {
            setBankLogs([]);
        } finally {
            setLoadingBankLogs(false);
        }
    };

    const handleDeleteBankLog = async (id) => {
        try {
            await axios.delete(`/api/bank-notify/logs/${id}`);
            setBankLogs((prev) => prev.filter((item) => item.id !== id));
        } catch (err) {
            console.error('Delete bank log failed:', err);
        }
    };

    useEffect(() => {
        if (!isOpen) return;
        fetchDailyBankLogs();
        // Defer background refresh until open animation settles when we already have cached orders
        if (orders.length > 0) {
            const timer = setTimeout(() => {
                fetchDailyOrders();
            }, 210);
            return () => clearTimeout(timer);
        }
        fetchDailyOrders();
    }, [isOpen, selectedDate]);

    useEffect(() => {
        if (!isOpen || type !== 'Sale') return;
        const onBankNotify = () => fetchDailyBankLogs();
        window.addEventListener('pos_bank_notify', onBankNotify);
        return () => window.removeEventListener('pos_bank_notify', onBankNotify);
    }, [isOpen, selectedDate, type]);

    // Live Sync via BroadcastChannel
    useEffect(() => {
        if (!isOpen) return;
        const channel = new BroadcastChannel('pos_data_sync');
        channel.onmessage = (e) => {
            if (e.data && (e.data.type === 'ORDER_SAVED' || e.data.type === 'ORDER_DELETED' || e.data.type === 'PARTNER_UPDATED')) {
                if (e.data.type === 'ORDER_DELETED' && e.data.id) {
                    setOrders(prev => prev.filter(o => o.id !== e.data.id));
                }
                fetchDailyOrders();
            }
        };
        return () => channel.close();
    }, [isOpen, selectedDate]);

    // Keyboard ESC to close: close nested order detail view first, then daily modal
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                if (selectedDetailOrder) {
                    setSelectedDetailOrder(null);
                } else {
                    onClose();
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown, true);
        return () => window.removeEventListener('keydown', handleKeyDown, true);
    }, [isOpen, selectedDetailOrder, onClose]);

    // Reset to page 1 whenever filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedPaymentMethod, pageSize]);

    const filteredOrders = useMemo(() => {
        const trimmedTerm = searchTerm.trim();
        const termLower = trimmedTerm.toLowerCase();
        const termNoAccent = removeAccents(termLower);

        // Pre-parse total amount search query if applicable
        let amountCondition = null;
        if (trimmedTerm) {
            // 1. Comparison query: e.g. "> 500k", ">= 1tr", "< 100.000", "<= 200000", "= 75k"
            const compMatch = trimmedTerm.match(/^([><]=?|=)\s*([0-9.,]+)\s*(k|nghin|nghìn|ngan|ngàn|tr|trieu|triệu|m)?$/i);
            if (compMatch) {
                const op = compMatch[1];
                const rawNum = compMatch[2];
                const unit = (compMatch[3] || '').toLowerCase();
                let val = 0;
                if (unit) {
                    const parsed = parseFloat(rawNum.replace(',', '.'));
                    if (!isNaN(parsed)) {
                        if (unit === 'k' || unit.startsWith('ngh') || unit.startsWith('nga')) {
                            val = Math.round(parsed * 1000);
                        } else {
                            val = Math.round(parsed * 1000000);
                        }
                    }
                } else {
                    const cleaned = rawNum.replace(/[.,\s]/g, '');
                    val = parseFloat(cleaned) || 0;
                }

                amountCondition = (amount) => {
                    const absVal = Math.abs(amount);
                    if (op === '>') return amount > val || absVal > val;
                    if (op === '>=') return amount >= val || absVal >= val;
                    if (op === '<') return (amount < val && amount > 0) || (absVal < val && absVal > 0);
                    if (op === '<=') return (amount <= val && amount > 0) || (absVal <= val && absVal > 0);
                    if (op === '=') return amount === val || absVal === val;
                    return false;
                };
            } else {
                // 2. Shorthand query: e.g. "220k", "1.955tr", "50 nghin", "2tr"
                const shorthandMatch = trimmedTerm.match(/^([0-9]+(?:[.,][0-9]+)?)\s*(k|nghin|nghìn|ngan|ngàn|tr|trieu|triệu|m)$/i);
                if (shorthandMatch) {
                    const num = parseFloat(shorthandMatch[1].replace(',', '.'));
                    const unit = shorthandMatch[2].toLowerCase();
                    if (!isNaN(num)) {
                        const targetAmount = (unit === 'k' || unit.startsWith('ngh') || unit.startsWith('nga'))
                            ? Math.round(num * 1000)
                            : Math.round(num * 1000000);
                        const targetStr = String(targetAmount);

                        amountCondition = (amount) => {
                            const tot = Math.round(amount);
                            const absTot = Math.abs(tot);
                            return tot === targetAmount || absTot === targetAmount ||
                                String(tot).startsWith(targetStr) || String(absTot).startsWith(targetStr);
                        };
                    }
                } else {
                    // 3. Numeric / formatted currency: e.g. "220000", "220.000", "220,000", "220.000đ", "220 000"
                    const isNumericOrCurrency = /^[\d.,\s]+([đ₫d]|vnd)?$/i.test(trimmedTerm);
                    if (isNumericOrCurrency) {
                        const cleanDigits = trimmedTerm.replace(/[.,\sđ₫d]|vnd/gi, '');
                        if (cleanDigits.length > 0) {
                            const isAllZeroes = /^0+$/.test(cleanDigits);

                            amountCondition = (amount) => {
                                const tot = Math.round(amount);
                                const absTot = Math.abs(tot);
                                const totStr = String(tot);
                                const absTotStr = String(absTot);

                                if (isAllZeroes) {
                                    return tot === 0;
                                }

                                if (cleanDigits.length === 1) {
                                    return totStr === cleanDigits;
                                }

                                return totStr.includes(cleanDigits) || absTotStr.includes(cleanDigits);
                            };
                        }
                    }
                }
            }
        }

        return orders.filter(order => {
            if (selectedPaymentMethod !== 'ALL' && order.payment_method !== selectedPaymentMethod) {
                return false;
            }
            if (!trimmedTerm) return true;

            const idMatch = (order.id?.toString() || '').includes(termLower) || (order.display_id?.toString() || '').includes(termLower);
            const defaultPartnerName = type === 'Purchase' ? 'ncc vãng lai' : 'khách lẻ';
            const currentPartnerName = order.partner_name || order.partner?.name || defaultPartnerName;
            const partnerMatch = currentPartnerName.toLowerCase().includes(termLower) ||
                removeAccents(currentPartnerName.toLowerCase()).includes(termNoAccent);
            const phoneMatch = (order.partner_phone || order.partner?.phone || '').includes(termLower);
            const noteMatch = (order.note || '').toLowerCase().includes(termLower) ||
                removeAccents((order.note || '').toLowerCase()).includes(termNoAccent);
            const productMatch = order.details && order.details.some(d => {
                const pName = (d.product_name || '').toLowerCase();
                return pName.includes(termLower) || removeAccents(pName).includes(termNoAccent);
            });

            // Total amount match
            let totalMatch = false;
            const orderTotal = Number(order.total_amount !== undefined ? order.total_amount : (order.total || 0)) || 0;
            if (amountCondition) {
                totalMatch = amountCondition(orderTotal);
            }
            if (!totalMatch) {
                const formattedVn = orderTotal.toLocaleString('vi-VN');
                const formattedEn = orderTotal.toLocaleString('en-US');
                if (formattedVn.includes(termLower) || formattedEn.includes(termLower)) {
                    totalMatch = true;
                }
            }

            return idMatch || partnerMatch || phoneMatch || noteMatch || productMatch || totalMatch;
        });
    }, [orders, selectedPaymentMethod, searchTerm, type]);

    const stats = useMemo(() => {
        const totalAmount = filteredOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
        const cashAmount = filteredOrders.filter(o => o.payment_method === 'Cash').reduce((sum, o) => sum + (o.total_amount || 0), 0);
        const debtAmount = filteredOrders.filter(o => o.payment_method === 'Debt').reduce((sum, o) => sum + ((o.total_amount || 0) - (o.amount_paid || 0)), 0);
        const transferAmount = filteredOrders.filter(o => o.payment_method === 'Transfer').reduce((sum, o) => sum + (o.total_amount || 0), 0);
        const totalProfit = filteredOrders.reduce((sum, o) => sum + calculateOrderProfit(o), 0);
        const profitMargin = totalAmount > 0 ? (totalProfit / totalAmount) * 100 : 0;
        return {
            count: filteredOrders.length,
            totalAmount,
            cashAmount,
            debtAmount,
            transferAmount,
            totalProfit,
            profitMargin
        };
    }, [filteredOrders]);

    // Pagination computations
    const totalPages = Math.ceil(filteredOrders.length / pageSize) || 1;
    const paginatedOrders = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredOrders.slice(start, start + pageSize);
    }, [filteredOrders, currentPage, pageSize]);

    const pageNumbers = useMemo(() => {
        const pages = [];
        const maxPagesToShow = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxPagesToShow / 2));
        let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);

        if (endPage - startPage + 1 < maxPagesToShow) {
            startPage = Math.max(1, endPage - maxPagesToShow + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            pages.push(i);
        }
        return pages;
    }, [currentPage, totalPages]);

    const cashPct = stats.totalAmount > 0 ? Math.round((stats.cashAmount / stats.totalAmount) * 100) : 0;
    const transferPct = stats.totalAmount > 0 ? Math.round((stats.transferAmount / stats.totalAmount) * 100) : 0;
    const debtPct = stats.totalAmount > 0 ? Math.round((stats.debtAmount / stats.totalAmount) * 100) : 0;

    return (
        <Portal>
            <AnimatePresence>
                {isOpen && (
                    <div
                        className="fixed inset-0 z-[500000] flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-hidden font-sans no-print"
                        style={{ contain: 'layout style' }}
                    >
                        {/* Smooth Animated Backdrop (no fullscreen during opacity fade = 0% GPU drop) */}
                        <m.div
                            {...BACKDROP_MOTION}
                            className="fixed inset-0 bg-slate-950/38 dark:bg-black/62 transform-gpu"
                            style={BACKDROP_STYLE}
                            onClick={onClose}
                        />

                        {/* Modal Box with GPU-composited Open/Close Animation */}
                        <m.div
                            {...MODAL_CARD_MOTION}
                            className={cn(
                                "rounded-[30px] border flex flex-col relative z-10 overflow-hidden shadow-[0_28px_80px_-18px_rgba(0,0,0,0.34)] text-slate-900 dark:text-slate-100 transition-[width,max-width,height,max-height] duration-200 ease-out transform-gpu",
                                !isGlassTheme && "bg-[#fbf9f4] dark:bg-[#141816] border-black/10 dark:border-white/10",
                                isMaximized
                                    ? "w-[98vw] max-w-[98vw] h-[95vh] max-h-[95vh]"
                                    : "w-full max-w-[980px] h-[90vh] max-h-[92vh]"
                            )}
                            style={{ ...MODAL_CARD_STYLE, ...modalBorderStyle }}
                        >
                            {/* Isolated Static Glass Backdrop Layer — zero blur recompute on scroll */}
                            {modalBackdropLayerStyle && (
                                <div
                                    aria-hidden="true"
                                    className="absolute inset-0 pointer-events-none z-0 rounded-[inherit]"
                                    style={modalBackdropLayerStyle}
                                />
                            )}

                            {/* Header */}
                            <div className="relative z-10 px-5 py-4 flex items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 bg-primary/12 dark:bg-primary/20 rounded-2xl flex items-center justify-center text-primary shrink-0">
                                        <History size={20} strokeWidth={2.4} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h3 className="text-[15px] font-black text-slate-900 dark:text-white uppercase tracking-tight leading-tight">
                                                {type === 'Purchase' ? "Lịch sử nhập hàng trong ngày" : "Lịch sử hóa đơn trong ngày"}
                                            </h3>
                                            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-primary/12 dark:bg-primary/20 text-primary font-extrabold tabular-nums">
                                                {stats.count} đơn
                                            </span>
                                        </div>
                                        <p className="text-slate-500 dark:text-slate-400 text-[11px] font-semibold mt-0.5 truncate">
                                            {type === 'Purchase' ? "Theo dõi toàn bộ phiếu nhập & công nợ nhà cung cấp" : "Tổng quan doanh thu, lợi nhuận & danh sách hóa đơn"}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                    {/* Custom Date Picker */}
                                    <CustomDatePicker
                                        value={selectedDate}
                                        onChange={(e) => setSelectedDate(e.target.value)}
                                        className="manga-date-pill w-auto"
                                        inputClassName="!bg-white/75 dark:!bg-white/[0.06] hover:!bg-white dark:hover:!bg-white/[0.1] border border-black/[0.08] dark:border-white/[0.1] text-slate-800 dark:text-white shadow-none h-9 px-3 rounded-xl font-bold text-xs transition-all"
                                    />

                                    <ActionTooltip text={isMaximized ? "Thu nhỏ" : "Phóng to"} position="bottom">
                                        <button
                                            type="button"
                                            onClick={() => setIsMaximized(!isMaximized)}
                                            className="w-9 h-9 flex items-center justify-center rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 text-slate-600 dark:text-slate-300 hover:text-primary transition-colors active:scale-95 cursor-pointer"
                                        >
                                            {isMaximized ? <Minimize2 size={15} strokeWidth={2.3} /> : <Maximize2 size={15} strokeWidth={2.3} />}
                                        </button>
                                    </ActionTooltip>

                                    <ActionTooltip text="Tải lại" position="bottom">
                                        <button
                                            type="button"
                                            onClick={fetchDailyOrders}
                                            disabled={loading}
                                            className="w-9 h-9 flex items-center justify-center rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 text-slate-600 dark:text-slate-300 hover:text-primary transition-colors active:scale-95 cursor-pointer"
                                        >
                                            <RefreshCcw size={15} strokeWidth={2.3} className={cn(loading && "animate-spin text-primary")} />
                                        </button>
                                    </ActionTooltip>

                                    <ActionTooltip text="Đóng (ESC)" position="bottom-left">
                                        <button
                                            type="button"
                                            onClick={onClose}
                                            className="w-9 h-9 flex items-center justify-center rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-rose-500/15 text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 transition-colors active:scale-95 cursor-pointer"
                                        >
                                            <X size={16} strokeWidth={2.5} />
                                        </button>
                                    </ActionTooltip>
                                </div>
                            </div>

                            {/* Bento Executive KPI Strip (hidden on Biến động số dư tab) */}
                            {selectedPaymentMethod !== 'BankNotify' && (
                            <div className="relative z-10 px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
                                <div className={cn(
                                    "grid gap-2.5",
                                    type === 'Sale' && isAdmin ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" : "grid-cols-2 lg:grid-cols-4"
                                )}>
                                    {/* Metric 1: Total Revenue (Hero Primary Soft Gradient) */}
                                    <div className="rounded-[20px] px-3.5 py-2.5 bg-gradient-to-br from-primary/[0.11] via-white/80 to-white/65 dark:from-primary/[0.18] dark:via-white/[0.06] dark:to-white/[0.03] border border-primary/18 flex flex-col justify-between min-w-0 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.04)]">
                                        <div className="flex items-center justify-between gap-1.5">
                                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-primary truncate">
                                                {type === 'Purchase' ? "Tổng tiền nhập" : "Doanh thu"}
                                            </span>
                                            <Coins size={13} strokeWidth={2.4} className="text-primary shrink-0" />
                                        </div>
                                        <div className="text-[17px] font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-1 truncate">
                                            {formatCurrency(stats.totalAmount)}
                                        </div>
                                        <div className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                            {stats.count} đơn hàng
                                        </div>
                                    </div>

                                    {/* Metric 2: Profit (Admin Sale) */}
                                    {type === 'Sale' && isAdmin && (
                                        <div className="rounded-2xl px-3.5 py-2.5 bg-white/70 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] flex flex-col justify-between min-w-0">
                                            <div className="flex items-center justify-between gap-1.5">
                                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 truncate">
                                                    Lợi nhuận ước tính
                                                </span>
                                                <TrendingUp size={13} strokeWidth={2.4} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                            </div>
                                            <div className="text-[17px] font-black text-emerald-600 dark:text-emerald-400 tabular-nums tracking-tight mt-1 truncate">
                                                {formatCurrency(stats.totalProfit)}
                                            </div>
                                            <div className="mt-1">
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] font-extrabold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 tabular-nums">
                                                    Tỷ suất {stats.profitMargin.toFixed(1)}%
                                                </span>
                                            </div>
                                        </div>
                                    )}

                                    {/* Metric 3: Cash */}
                                    <div className="rounded-2xl px-3.5 py-2.5 bg-white/70 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] flex flex-col justify-between min-w-0">
                                        <div className="flex items-center justify-between gap-1.5">
                                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                                                {type === 'Purchase' ? "Trả tiền mặt" : "Tiền mặt"}
                                            </span>
                                            <Banknote size={13} strokeWidth={2.4} className="text-teal-600 dark:text-teal-400 shrink-0" />
                                        </div>
                                        <div className="text-[17px] font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-1 truncate">
                                            {formatCurrency(stats.cashAmount)}
                                        </div>
                                        <div className="flex items-center gap-2 mt-1.5">
                                            <div className="flex-1 h-1 rounded-full bg-black/[0.06] dark:bg-white/10 overflow-hidden">
                                                <div className="h-full rounded-full bg-teal-500" style={{ width: `${Math.min(100, cashPct)}%` }} />
                                            </div>
                                            <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">{cashPct}%</span>
                                        </div>
                                    </div>

                                    {/* Metric 4: Transfer */}
                                    <div className="rounded-2xl px-3.5 py-2.5 bg-white/70 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] flex flex-col justify-between min-w-0">
                                        <div className="flex items-center justify-between gap-1.5">
                                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                                                Chuyển khoản
                                            </span>
                                            <CreditCard size={13} strokeWidth={2.4} className="text-blue-600 dark:text-blue-400 shrink-0" />
                                        </div>
                                        <div className="text-[17px] font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-1 truncate">
                                            {formatCurrency(stats.transferAmount)}
                                        </div>
                                        <div className="flex items-center gap-2 mt-1.5">
                                            <div className="flex-1 h-1 rounded-full bg-black/[0.06] dark:bg-white/10 overflow-hidden">
                                                <div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.min(100, transferPct)}%` }} />
                                            </div>
                                            <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">{transferPct}%</span>
                                        </div>
                                    </div>

                                    {/* Metric 5: Debt */}
                                    <div className={cn(
                                        "rounded-[20px] px-3.5 py-2.5 border flex flex-col justify-between min-w-0 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.04)]",
                                        stats.debtAmount > 0
                                            ? "bg-gradient-to-br from-rose-500/[0.09] via-white/75 to-white/65 dark:from-rose-500/[0.14] dark:via-white/[0.05] dark:to-white/[0.03] border-rose-500/20"
                                            : "bg-white/75 dark:bg-white/[0.05] border-white/70 dark:border-white/[0.08]"
                                    )}>
                                        <div className="flex items-center justify-between gap-1.5">
                                            <span className={cn(
                                                "text-[10px] font-extrabold uppercase tracking-wider truncate",
                                                stats.debtAmount > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400"
                                            )}>
                                                {type === 'Purchase' ? "Nợ NCC" : "Nợ phát sinh"}
                                            </span>
                                            <AlertCircle size={13} strokeWidth={2.4} className={stats.debtAmount > 0 ? "text-rose-500 shrink-0" : "text-slate-400 shrink-0"} />
                                        </div>
                                        <div className={cn(
                                            "text-[17px] font-black tabular-nums tracking-tight mt-1 truncate",
                                            stats.debtAmount > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-white"
                                        )}>
                                            {formatCurrency(stats.debtAmount)}
                                        </div>
                                        <div className="flex items-center gap-2 mt-1.5">
                                            {stats.debtAmount > 0 ? (
                                                <>
                                                    <div className="flex-1 h-1 rounded-full bg-rose-500/15 overflow-hidden">
                                                        <div className="h-full rounded-full bg-rose-500" style={{ width: `${Math.min(100, debtPct)}%` }} />
                                                    </div>
                                                    <span className="text-[10px] font-extrabold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">{debtPct}%</span>
                                                </>
                                            ) : (
                                                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                                                    Không có nợ đọng
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            )}

                            {/* Unified Segmented Filters & Search Toolbar */}
                            <div className="relative z-10 px-5 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
                                {/* Segmented Control */}
                                <div className="flex items-center p-1 rounded-2xl bg-black/[0.045] dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.08] overflow-x-auto w-full sm:w-auto no-scrollbar gap-0.5">
                                    {[
                                        { key: 'ALL', label: 'Tất cả' },
                                        { key: 'Cash', label: 'Tiền mặt' },
                                        { key: 'Debt', label: type === 'Purchase' ? 'Nợ NCC' : 'Ghi nợ' },
                                        { key: 'Transfer', label: 'Chuyển khoản' },
                                        ...(type === 'Sale' ? [{ key: 'BankNotify', label: 'Biến động số dư', count: bankLogs.length }] : [])
                                    ].map(filter => (
                                        <button
                                            key={filter.key}
                                            type="button"
                                            onClick={() => setSelectedPaymentMethod(filter.key)}
                                            className={cn(
                                                "px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all shrink-0 cursor-pointer flex items-center gap-1.5",
                                                selectedPaymentMethod === filter.key
                                                    ? "bg-primary text-white shadow-sm"
                                                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                                            )}
                                        >
                                            {filter.key === 'BankNotify' && <Landmark size={12} strokeWidth={2.5} />}
                                            <span>{filter.label}</span>
                                            {filter.key === 'BankNotify' && filter.count > 0 && (
                                                <span className={cn(
                                                    "px-1.5 py-0.2 rounded-full text-[10px] font-black tabular-nums",
                                                    selectedPaymentMethod === 'BankNotify'
                                                        ? "bg-white/25 text-white"
                                                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                                )}>
                                                    {filter.count}
                                                </span>
                                            )}
                                        </button>
                                    ))}
                                </div>

                                {/* Search Input & Page Size */}
                                <div className="flex items-center gap-2 w-full sm:w-auto">
                                    <div className="relative flex-1 sm:w-72">
                                        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                        <input
                                            ref={searchInputRef}
                                            type="text"
                                            placeholder={type === 'Purchase' ? "Tìm NCC, mã đơn, tiền, SP..." : "Tìm khách, mã đơn, tiền, SP..."}
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            onFocus={(e) => e.target.select()}
                                            className="w-full h-9 pl-9 pr-8 bg-white/80 dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] rounded-2xl text-xs font-semibold outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 text-slate-800 dark:text-white placeholder:text-slate-400 transition-all"
                                        />
                                        {searchTerm && (
                                            <button
                                                type="button"
                                                onClick={() => setSearchTerm('')}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-black/[0.06] dark:bg-white/10 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
                                            >
                                                <X size={11} strokeWidth={2.5} />
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap hidden md:inline">Hiển thị</span>
                                        <CustomSelect
                                            value={pageSize}
                                            onChange={(val) => {
                                                setPageSize(Number(val));
                                                setCurrentPage(1);
                                            }}
                                            options={[
                                                { value: 10, label: '10' },
                                                { value: 20, label: '20' },
                                                { value: 50, label: '50' },
                                                { value: 100, label: '100' }
                                            ]}
                                            className="min-w-[68px]"
                                            buttonClassName="h-9 bg-white/80 dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] rounded-2xl px-3 text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:border-primary/40"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Orders List Content — own GPU scroll layer */}
                            <div
                                className="relative z-10 flex-1 overflow-y-auto overscroll-contain px-5 py-3.5 space-y-2.5 custom-scrollbar"
                                style={{ willChange: 'scroll-position', transform: 'translateZ(0)', contain: 'layout paint style' }}
                            >
                                {selectedPaymentMethod === 'BankNotify' ? (() => {
                                    const q = removeAccents(String(searchTerm || '').trim().toLowerCase());
                                    const filteredBankLogs = bankLogs.filter((log) => {
                                        if (!q) return true;
                                        const hay = removeAccents(
                                            `${log.bank_name || ''} ${log.content || ''} ${log.raw_text || ''} ${log.matched_order_id || ''} ${log.amount || ''}`.toLowerCase()
                                        );
                                        return hay.includes(q);
                                    });
                                    const totalBankIn = filteredBankLogs
                                        .filter((l) => l.direction !== 'OUT' && !l.is_test)
                                        .reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
                                    const totalBankOut = filteredBankLogs
                                        .filter((l) => l.direction === 'OUT' && !l.is_test)
                                        .reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
                                    const countIn = filteredBankLogs.filter((l) => l.direction !== 'OUT' && !l.is_test).length;
                                    const countOut = filteredBankLogs.filter((l) => l.direction === 'OUT' && !l.is_test).length;
                                    const latestBalanceEntry = bankLogs
                                        .map((l) => ({ log: l, bal: extractBalanceAfter(l) }))
                                        .find((x) => x.bal !== null);
                                    const latestBalanceLog = latestBalanceEntry?.log || null;
                                    const latestBalanceVal = latestBalanceEntry?.bal ?? null;

                                    return (
                                        <div className="space-y-3">
                                            {/* Bank Balance 3-Column Summary Strip */}
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                                <div className="rounded-2xl px-4 py-2.5 bg-gradient-to-br from-emerald-500/[0.10] via-white/80 to-white/65 dark:from-emerald-500/[0.16] dark:via-white/[0.05] dark:to-white/[0.03] border border-emerald-500/20 flex items-center justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block">
                                                            Tổng tiền vào (+)
                                                        </span>
                                                        <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 truncate">
                                                            +{formatCurrency(totalBankIn)}
                                                        </div>
                                                    </div>
                                                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-black tabular-nums shrink-0">
                                                        {countIn} GD
                                                    </span>
                                                </div>

                                                <div className="rounded-2xl px-4 py-2.5 bg-gradient-to-br from-rose-500/[0.09] via-white/80 to-white/65 dark:from-rose-500/[0.14] dark:via-white/[0.05] dark:to-white/[0.03] border border-rose-500/20 flex items-center justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
                                                            Tổng tiền ra (-)
                                                        </span>
                                                        <div className="text-lg font-black text-rose-600 dark:text-rose-400 tabular-nums mt-0.5 truncate">
                                                            {totalBankOut > 0 ? `-${formatCurrency(totalBankOut)}` : '0 đ'}
                                                        </div>
                                                    </div>
                                                    <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-black tabular-nums shrink-0">
                                                        {countOut} GD
                                                    </span>
                                                </div>

                                                <div className="rounded-2xl px-4 py-2.5 bg-gradient-to-br from-primary/[0.10] via-white/80 to-white/65 dark:from-primary/[0.18] dark:via-white/[0.05] dark:to-white/[0.03] border border-primary/20 flex items-center justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-primary dark:text-emerald-300 flex items-center gap-1">
                                                            <Wallet size={11} />
                                                            Số dư cuối mới nhất
                                                        </span>
                                                        <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5 truncate">
                                                            {latestBalanceVal !== null ? formatCurrency(latestBalanceVal) : 'Chưa có'}
                                                        </div>
                                                    </div>
                                                    {latestBalanceLog && (
                                                        <div className="text-right shrink-0">
                                                            <span className="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full bg-primary/12 text-primary block">
                                                                {latestBalanceLog.bank_name}
                                                            </span>
                                                            <span className="text-[10px] font-bold text-slate-400 tabular-nums block mt-0.5">
                                                                {String(latestBalanceLog.created_at || '').slice(11, 16)}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {loadingBankLogs && bankLogs.length === 0 ? (
                                                <div className="min-h-[200px] flex flex-col items-center justify-center gap-2 text-slate-400">
                                                    <RefreshCcw size={24} className="animate-spin text-primary" />
                                                    <p className="text-xs font-bold uppercase tracking-wider">Đang tải biến động số dư...</p>
                                                </div>
                                            ) : filteredBankLogs.length === 0 ? (
                                                <div className="min-h-[200px] flex flex-col items-center justify-center gap-2 text-slate-400/75">
                                                    <Landmark size={38} strokeWidth={1.5} />
                                                    <p className="text-xs font-bold uppercase tracking-widest">Chưa có biến động số dư trong ngày này</p>
                                                </div>
                                            ) : (
                                                <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.04] overflow-hidden shadow-[0_2px_10px_-4px_rgba(0,0,0,0.04)]">
                                                    <div className="overflow-x-auto">
                                                        <table className="w-full text-left border-collapse">
                                                            <thead>
                                                                <tr className="bg-black/[0.03] dark:bg-white/[0.05] border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
                                                                    <th className="py-2.5 px-3 w-[72px] whitespace-nowrap">Giờ</th>
                                                                    <th className="py-2.5 px-3 w-[120px] whitespace-nowrap">Ngân hàng</th>
                                                                    <th className="py-2.5 px-3">Nội dung giao dịch</th>
                                                                    <th className="py-2.5 px-3 text-right w-[124px] whitespace-nowrap">Tiền vào (+)</th>
                                                                    <th className="py-2.5 px-3 text-right w-[124px] whitespace-nowrap">Tiền ra (-)</th>
                                                                    <th className="py-2.5 px-3 text-right w-[138px] whitespace-nowrap">Số dư cuối</th>
                                                                    <th className="py-2.5 px-2 text-center w-[42px]"></th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06] text-xs">
                                                                {filteredBankLogs.map((log) => {
                                                                    const isIn = log.direction !== 'OUT';
                                                                    const timeText = String(log.created_at || '').slice(11, 16) || '--:--';
                                                                    const rowBalance = extractBalanceAfter(log);
                                                                    return (
                                                                        <tr
                                                                            key={log.id}
                                                                            className="hover:bg-primary/[0.035] dark:hover:bg-white/[0.03] transition-colors"
                                                                        >
                                                                            <td className="py-2.5 px-3 font-bold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap align-top">
                                                                                {timeText}
                                                                            </td>
                                                                            <td className="py-2.5 px-3 align-top whitespace-nowrap">
                                                                                <div className="flex flex-col items-start gap-1">
                                                                                    <span className={cn(
                                                                                        "px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1",
                                                                                        isIn
                                                                                            ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                                                                                            : "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                                                                                    )}>
                                                                                        {isIn ? <ArrowDownLeft size={10} /> : <ArrowUpRight size={10} />}
                                                                                        {log.bank_name || 'Ngân hàng'}
                                                                                    </span>
                                                                                    <div className="flex items-center gap-1">
                                                                                        {log.matched_order_id && (
                                                                                            <span className="px-1.5 py-0.2 rounded bg-primary/12 text-primary text-[9.5px] font-black uppercase">
                                                                                                HĐ #{log.matched_order_id}
                                                                                            </span>
                                                                                        )}
                                                                                        {log.is_test && (
                                                                                            <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9px] font-black uppercase">
                                                                                                TEST
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                </div>
                                                                            </td>
                                                                            <td className="py-2.5 px-3 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 leading-snug align-top break-words max-w-[340px]">
                                                                                {log.raw_text || log.content}
                                                                            </td>
                                                                            <td className="py-2.5 px-3 text-right font-black tabular-nums whitespace-nowrap align-top text-emerald-600 dark:text-emerald-400">
                                                                                {isIn && log.amount > 0 ? `+${formatCurrency(log.amount)}` : <span className="text-slate-300 dark:text-slate-600 font-semibold">—</span>}
                                                                            </td>
                                                                            <td className="py-2.5 px-3 text-right font-black tabular-nums whitespace-nowrap align-top text-rose-600 dark:text-rose-400">
                                                                                {!isIn && log.amount > 0 ? `-${formatCurrency(log.amount)}` : <span className="text-slate-300 dark:text-slate-600 font-semibold">—</span>}
                                                                            </td>
                                                                            <td className="py-2.5 px-3 text-right font-black tabular-nums whitespace-nowrap align-top text-slate-900 dark:text-white">
                                                                                {rowBalance !== null
                                                                                    ? formatCurrency(rowBalance)
                                                                                    : <span className="text-slate-300 dark:text-slate-600 font-semibold">—</span>}
                                                                            </td>
                                                                            <td className="py-2.5 px-2 text-center align-top">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleDeleteBankLog(log.id)}
                                                                                    className="w-7 h-7 rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 inline-flex items-center justify-center transition-colors cursor-pointer"
                                                                                    title="Xóa dòng này"
                                                                                >
                                                                                    <Trash2 size={13} />
                                                                                </button>
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })() : loading && orders.length === 0 ? (
                                    <div className="h-full min-h-[260px] flex flex-col items-center justify-center gap-3 text-slate-400">
                                        <RefreshCcw size={26} className="animate-spin text-primary" />
                                        <p className="text-xs font-bold uppercase tracking-wider">{type === 'Purchase' ? "Đang tải danh sách đơn nhập..." : "Đang tải danh sách hóa đơn..."}</p>
                                    </div>
                                ) : filteredOrders.length === 0 ? (
                                    <div className="h-full min-h-[260px] flex flex-col items-center justify-center gap-3 text-slate-400/70">
                                        <ShoppingBag size={42} strokeWidth={1.5} />
                                        <p className="text-xs font-bold uppercase tracking-widest">{type === 'Purchase' ? "Không có đơn nhập nào phù hợp" : "Không có hóa đơn nào phù hợp"}</p>
                                    </div>
                                ) : (
                                    paginatedOrders.map((order) => {
                                        const orderTime = order.date
                                            ? new Date(order.date).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                                            : '--:--';
                                        const defaultPartnerName = type === 'Purchase' ? 'NCC vãng lai' : 'Khách lẻ';
                                        const partnerName = order.partner_name || order.partner?.name || defaultPartnerName;
                                        const partnerPhone = order.partner_phone || order.partner?.phone;
                                        const isReturn = (order.total_amount || 0) < 0;
                                        const isDebt = order.payment_method === 'Debt';
                                        const isTransfer = order.payment_method === 'Transfer';
                                        const statusAccentBar = isReturn
                                            ? "bg-purple-500"
                                            : isDebt
                                                ? "bg-rose-500"
                                                : isTransfer
                                                    ? "bg-blue-500"
                                                    : "bg-primary";

                                        return (
                                            <div
                                                key={order.id}
                                                className="p-3.5 px-4 bg-white/78 dark:bg-white/[0.045] hover:bg-white/95 dark:hover:bg-white/[0.08] rounded-[20px] border border-white/70 dark:border-white/[0.07] hover:border-primary/25 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.04)] transition-[background-color,border-color,box-shadow] duration-150 flex flex-col md:flex-row md:items-center justify-between gap-3 group"
                                            >
                                                {/* Left: Status Bar + Order Info */}
                                                <div className="flex items-stretch gap-3 flex-1 min-w-0">
                                                    <div className={cn("w-1 rounded-full shrink-0 opacity-80", statusAccentBar)} />
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="font-mono font-extrabold text-[11px] text-slate-600 dark:text-slate-300 bg-black/[0.045] dark:bg-white/[0.08] px-2 py-0.5 rounded-lg">
                                                                #{order.display_id || order.id}
                                                            </span>
                                                            <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                                                                <Clock size={11} /> {orderTime}
                                                            </span>
                                                            <span className={cn(
                                                                "text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full",
                                                                isReturn
                                                                    ? "bg-purple-500/12 text-purple-600 dark:text-purple-400"
                                                                    : isDebt
                                                                        ? "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                                                                        : isTransfer
                                                                            ? "bg-blue-500/12 text-blue-600 dark:text-blue-400"
                                                                            : "bg-primary/12 text-primary"
                                                            )}>
                                                                {isReturn ? (type === 'Purchase' ? 'Trả NCC' : 'Trả hàng') : (isDebt ? 'Ghi nợ' : (isTransfer ? 'Chuyển khoản' : 'Tiền mặt'))}
                                                            </span>
                                                        </div>

                                                        <div className="flex items-center gap-2 mt-1">
                                                            <span className="font-black text-[13.5px] uppercase tracking-tight text-slate-900 dark:text-white truncate max-w-[280px]">
                                                                {partnerName}
                                                            </span>
                                                            {partnerPhone && (
                                                                <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                                                                    • {partnerPhone}
                                                                </span>
                                                            )}
                                                        </div>

                                                        {/* Products Preview Chips */}
                                                        {order.details && order.details.length > 0 && (
                                                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                                                {order.details.slice(0, 3).map((d, i) => (
                                                                    <span
                                                                        key={i}
                                                                        className="text-[10.5px] font-semibold bg-black/[0.035] dark:bg-white/[0.06] px-2 py-0.5 rounded-lg text-slate-700 dark:text-slate-300 truncate max-w-[190px]"
                                                                    >
                                                                        {d.product_name} <span className="font-black text-primary ml-0.5">×{d.quantity}</span>
                                                                    </span>
                                                                ))}
                                                                {order.details.length > 3 && (
                                                                    <span className="text-[10px] font-extrabold text-primary/80 px-1.5">
                                                                        +{order.details.length - 3} món
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}

                                                        {order.note && (
                                                            <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-1 italic truncate">
                                                                Ghi chú: {order.note}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Right: Total + Cohesive Action Dock */}
                                                <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-black/[0.05] dark:border-white/[0.06]">
                                                    <div className="text-right">
                                                        <div className="text-[17px] font-black text-slate-900 dark:text-white tabular-nums leading-tight">
                                                            {formatCurrency(order.total_amount)}
                                                        </div>
                                                        {type === 'Sale' && isAdmin && (
                                                            <div className="text-[10.5px] font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums flex items-center justify-end gap-1 mt-0.5">
                                                                <span className="text-[9px] uppercase tracking-wider opacity-75">Lãi</span>
                                                                <span>+{formatCurrency(calculateOrderProfit(order))}</span>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="flex items-center gap-1">
                                                        {/* View Detail */}
                                                        <ActionTooltip text="Xem chi tiết">
                                                            <button
                                                                type="button"
                                                                onClick={() => setSelectedDetailOrder(order)}
                                                                className="w-8 h-8 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-sky-500/15 text-slate-500 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors active:scale-95 flex items-center justify-center shrink-0 cursor-pointer"
                                                            >
                                                                <Eye size={15} strokeWidth={2.2} />
                                                            </button>
                                                        </ActionTooltip>

                                                        {/* Print Invoice */}
                                                        {onPrintOrder && (
                                                            <ActionTooltip text={type === 'Purchase' ? "In phiếu nhập" : "In hóa đơn"}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => onPrintOrder(order, type === 'Purchase' ? 'Purchase' : 'Sale')}
                                                                    className="w-8 h-8 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/15 text-slate-500 dark:text-slate-300 hover:text-primary transition-colors active:scale-95 cursor-pointer flex items-center justify-center shrink-0"
                                                                >
                                                                    <Printer size={15} strokeWidth={2.2} />
                                                                </button>
                                                            </ActionTooltip>
                                                        )}

                                                        {/* Print Delivery Slip */}
                                                        {onPrintOrder && type === 'Sale' && (
                                                            <ActionTooltip text="In phiếu xuất kho">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => onPrintOrder(order, 'Delivery')}
                                                                    className="w-8 h-8 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-amber-500/15 text-slate-500 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 transition-colors active:scale-95 flex items-center justify-center shrink-0 cursor-pointer"
                                                                >
                                                                    <Package size={15} strokeWidth={2.2} />
                                                                </button>
                                                            </ActionTooltip>
                                                        )}

                                                        {/* Primary Edit / Load Order */}
                                                        <ActionTooltip text="Sửa / Nạp ra giỏ">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const enrichedOrder = {
                                                                        ...order,
                                                                        partner: order.partner || (order.partner_id ? {
                                                                            id: order.partner_id,
                                                                            name: order.partner_name,
                                                                            phone: order.partner_phone,
                                                                            address: order.partner_address
                                                                        } : null)
                                                                    };
                                                                    onEditOrder(enrichedOrder);
                                                                    onClose();
                                                                }}
                                                                className="w-8 h-8 bg-primary hover:brightness-110 text-white rounded-xl shadow-xs flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer"
                                                            >
                                                                <SquarePen size={14} strokeWidth={2.5} />
                                                            </button>
                                                        </ActionTooltip>

                                                        {/* Delete */}
                                                        {onDeleteOrder && (
                                                            <ActionTooltip text="Hủy đơn hàng">
                                                                <button
                                                                    type="button"
                                                                    onClick={async () => {
                                                                        try {
                                                                            await onDeleteOrder(order);
                                                                        } catch (err) {
                                                                            console.error(err);
                                                                        }
                                                                    }}
                                                                    className="w-8 h-8 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-rose-500/15 text-slate-400 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors active:scale-95 flex items-center justify-center shrink-0 cursor-pointer"
                                                                >
                                                                    <Trash2 size={15} strokeWidth={2.2} />
                                                                </button>
                                                            </ActionTooltip>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            {/* Pagination Bar & Footer */}
                            <div className="relative z-10 px-5 py-3 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                                <span className="tabular-nums">
                                    Hiển thị <strong className="text-slate-900 dark:text-white">{filteredOrders.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}</strong>–<strong className="text-slate-900 dark:text-white">{Math.min(currentPage * pageSize, filteredOrders.length)}</strong> / <strong className="text-primary font-extrabold">{filteredOrders.length}</strong> đơn
                                </span>

                                {totalPages > 1 && (
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setCurrentPage(1)}
                                            disabled={currentPage === 1}
                                            className="w-8 h-8 flex items-center justify-center rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 hover:text-primary disabled:opacity-30 disabled:pointer-events-none text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                                            title="Trang đầu"
                                        >
                                            <ChevronsLeft size={14} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                            disabled={currentPage === 1}
                                            className="w-8 h-8 flex items-center justify-center rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 hover:text-primary disabled:opacity-30 disabled:pointer-events-none text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                                            title="Trang trước"
                                        >
                                            <ChevronLeft size={14} />
                                        </button>

                                        {pageNumbers.map(page => (
                                            <button
                                                key={page}
                                                type="button"
                                                onClick={() => setCurrentPage(page)}
                                                className={cn(
                                                    "min-w-[32px] h-8 px-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer tabular-nums",
                                                    currentPage === page
                                                        ? "bg-primary text-white shadow-sm"
                                                        : "bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 text-slate-600 dark:text-slate-300 hover:text-primary"
                                                )}
                                            >
                                                {page}
                                            </button>
                                        ))}

                                        <button
                                            type="button"
                                            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                                            disabled={currentPage === totalPages}
                                            className="w-8 h-8 flex items-center justify-center rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 hover:text-primary disabled:opacity-30 disabled:pointer-events-none text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                                            title="Trang sau"
                                        >
                                            <ChevronRight size={14} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setCurrentPage(totalPages)}
                                            disabled={currentPage === totalPages}
                                            className="w-8 h-8 flex items-center justify-center rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 hover:text-primary disabled:opacity-30 disabled:pointer-events-none text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                                            title="Trang cuối"
                                        >
                                            <ChevronsRight size={14} />
                                        </button>
                                    </div>
                                )}

                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="px-4 h-8 bg-black/[0.05] dark:bg-white/[0.07] hover:bg-black/[0.09] dark:hover:bg-white/[0.14] rounded-xl font-extrabold text-xs uppercase tracking-wider text-slate-600 dark:text-slate-200 transition-colors active:scale-95 cursor-pointer"
                                >
                                    Đóng
                                </button>
                            </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Unified Order Detail View Modal (synced with POSHistoryPanel, History & PartnerHistoryModal) */}
            <OrderDetailViewModal
                isOpen={Boolean(selectedDetailOrder)}
                order={selectedDetailOrder}
                partner={selectedDetailOrder?.partner}
                type={type}
                onClose={() => setSelectedDetailOrder(null)}
                onPrintOrder={onPrintOrder}
                onEditOrder={(enrichedOrder) => {
                    onEditOrder?.(enrichedOrder);
                    setSelectedDetailOrder(null);
                    onClose?.();
                }}
            />
        </Portal>
    );
}
