import React, { useState, useEffect, useMemo, useRef, startTransition, memo } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    History, Clock, Search, X, SquarePen, Trash2, Eye, EyeOff, User, FileText,
    Calendar, RefreshCcw, ShoppingBag, Printer, Package,
    ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ChevronDown, ChevronUp,
    Maximize2, Minimize2, TrendingUp, Coins, Banknote, CreditCard, AlertCircle,
    Camera, Check, Loader2, Landmark, ArrowDownLeft, ArrowUpRight, Wallet, ArrowUpDown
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

const formatCompactMoney = (val) => {
    const num = Math.abs(Number(val) || 0);
    if (num >= 1_000_000) {
        const m = num / 1_000_000;
        return `${m >= 10 ? m.toFixed(1).replace(/\.0$/, '') : m.toFixed(2).replace(/\.?0+$/, '')}tr`;
    }
    if (num >= 1_000) {
        return `${Math.round(num / 1_000)}k`;
    }
    return `${Math.round(num)}đ`;
};

const DATE_SLIDE_VARIANTS = {
    enter: (dir) => ({ opacity: 0, x: dir * 28 }),
    center: { opacity: 1, x: 0 },
    exit: (dir) => ({ opacity: 0, x: -dir * 28 }),
};

const calculateOrderProfit = (order) => {
    if (!order || !order.details || !Array.isArray(order.details) || order.details.length === 0) return 0;
    const orderRevenue = Number(order.total_amount !== undefined ? order.total_amount : (order.total || 0)) || 0;
    const totalCost = order.details.reduce((sum, item) => {
        const qty = Number(item.quantity) || 0;
        const sellPrice = item.price !== undefined ? Number(item.price) : (Number(item.unit_price) || 0);
        if (!item.product_id) {
            const resolvedCost = (item.cost_price !== undefined && item.cost_price !== null && item.cost_price !== '' && Number(item.cost_price) !== 0)
                ? Number(item.cost_price)
                : sellPrice;
            return sum + (resolvedCost * qty);
        }
        const costPrice = (item.cost_price !== undefined && item.cost_price !== null && item.cost_price !== '')
            ? Number(item.cost_price)
            : (Number(item.latest_cost_price) || sellPrice);
        return sum + (costPrice * qty);
    }, 0);
    return orderRevenue - totalCost;
};

// Lightweight in-memory cache so re-opening the modal renders immediately on frame 0
const dailyOrdersCache = new Map();
const dailyBankLogsCache = new Map();

function DailyOrderHistoryModal({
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
    const [dateSlideDir, setDateSlideDir] = useState(0);
    const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'amount' | 'profit'
    const [expandedOrderIds, setExpandedOrderIds] = useState({});
    const [isMaximized, setIsMaximized] = useState(false);
    const searchInputRef = useRef(null);

    const todayStr = getLocalDateString();

    const handleStepDate = (deltaDays) => {
        const parts = String(selectedDate || todayStr).split('-').map(Number);
        const base = parts.length === 3
            ? new Date(parts[0], parts[1] - 1, parts[2])
            : new Date();
        base.setDate(base.getDate() + deltaDays);
        const y = base.getFullYear();
        const mStr = String(base.getMonth() + 1).padStart(2, '0');
        const dStr = String(base.getDate()).padStart(2, '0');
        const nextStr = `${y}-${mStr}-${dStr}`;
        if (nextStr > todayStr) return;
        setDateSlideDir(deltaDays > 0 ? 1 : -1);
        setExpandedOrderIds({});
        setSelectedDate(nextStr);
    };

    const handlePickDate = (nextStr) => {
        if (!nextStr || nextStr === selectedDate) return;
        setDateSlideDir(nextStr > selectedDate ? 1 : -1);
        setExpandedOrderIds({});
        setSelectedDate(nextStr);
    };

    const toggleExpandOrder = (orderId) => {
        setExpandedOrderIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
    };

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
            const normalized = Array.isArray(items) ? items : [];
            dailyOrdersCache.set(`${type}:${selectedDate}`, normalized);
            startTransition(() => {
                setOrders(normalized);
                setCurrentPage(1);
            });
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
                dailyOrdersCache.set(`${type}:${selectedDate}`, filtered);
                startTransition(() => {
                    setOrders(filtered);
                    setCurrentPage(1);
                });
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
            const list = Array.isArray(res.data) ? res.data : [];
            dailyBankLogsCache.set(selectedDate, list);
            startTransition(() => {
                setBankLogs(list);
            });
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
        const cacheKey = `${type}:${selectedDate}`;
        const cachedOrders = dailyOrdersCache.get(cacheKey);
        const cachedLogs = dailyBankLogsCache.get(selectedDate);
        if (cachedOrders) {
            setOrders(cachedOrders);
        }
        if (cachedLogs && type === 'Sale') {
            setBankLogs(cachedLogs);
        }
        // Always defer network fetches until after the modal open animation settles so opening is 60/120fps smooth
        const timer = setTimeout(() => {
            fetchDailyOrders();
            fetchDailyBankLogs();
        }, cachedOrders ? 220 : 160);
        return () => clearTimeout(timer);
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

    // Reset to page 1 whenever filters or sort change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedPaymentMethod, pageSize, sortBy]);

    // 1. Search-matched orders (used for KPI strip so clicking a KPI filter never zeros out sibling cards)
    const searchMatchedOrders = useMemo(() => {
        const trimmedTerm = searchTerm.trim();
        const termLower = trimmedTerm.toLowerCase();
        const termNoAccent = removeAccents(termLower);

        let amountCondition = null;
        if (trimmedTerm) {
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

                                if (isAllZeroes) return tot === 0;
                                if (cleanDigits.length === 1) return totStr === cleanDigits;
                                return totStr.includes(cleanDigits) || absTotStr.includes(cleanDigits);
                            };
                        }
                    }
                }
            }
        }

        if (!trimmedTerm) return orders;

        return orders.filter(order => {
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
    }, [orders, searchTerm, type]);

    // 2. Payment-filtered & sorted orders for the list
    const filteredOrders = useMemo(() => {
        const list = (selectedPaymentMethod === 'ALL' || selectedPaymentMethod === 'BankNotify')
            ? searchMatchedOrders
            : searchMatchedOrders.filter(order => order.payment_method === selectedPaymentMethod);

        if (sortBy === 'amount') {
            return [...list].sort((a, b) => (Number(b.total_amount) || 0) - (Number(a.total_amount) || 0));
        }
        if (sortBy === 'profit') {
            return [...list].sort((a, b) => calculateOrderProfit(b) - calculateOrderProfit(a));
        }
        return list;
    }, [searchMatchedOrders, selectedPaymentMethod, sortBy]);

    // KPI summary computed from searchMatchedOrders so cards stay informative while filtering by payment method
    const stats = useMemo(() => {
        const base = searchMatchedOrders;
        const totalAmount = base.reduce((sum, o) => sum + (o.total_amount || 0), 0);
        const cashOrders = base.filter(o => o.payment_method === 'Cash');
        const debtOrders = base.filter(o => o.payment_method === 'Debt');
        const transferOrders = base.filter(o => o.payment_method === 'Transfer');
        const cashAmount = cashOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
        const debtAmount = debtOrders.reduce((sum, o) => sum + ((o.total_amount || 0) - (o.amount_paid || 0)), 0);
        const transferAmount = transferOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
        const totalProfit = base.reduce((sum, o) => sum + calculateOrderProfit(o), 0);
        const profitMargin = totalAmount > 0 ? (totalProfit / totalAmount) * 100 : 0;
        const avgOrder = base.length > 0 ? totalAmount / base.length : 0;
        return {
            count: base.length,
            cashCount: cashOrders.length,
            debtCount: debtOrders.length,
            transferCount: transferOrders.length,
            totalAmount,
            avgOrder,
            cashAmount,
            debtAmount,
            transferAmount,
            totalProfit,
            profitMargin
        };
    }, [searchMatchedOrders]);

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
                                    {/* 1-Click Date Stepper + Picker */}
                                    <div className="flex items-center gap-1">
                                        <ActionTooltip text="Ngày trước" position="bottom">
                                            <button
                                                type="button"
                                                onClick={() => handleStepDate(-1)}
                                                className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-300 hover:text-primary transition-colors active:scale-95 cursor-pointer"
                                            >
                                                <ChevronLeft size={16} strokeWidth={2.5} />
                                            </button>
                                        </ActionTooltip>

                                        <CustomDatePicker
                                            value={selectedDate}
                                            onChange={(e) => handlePickDate(e.target.value)}
                                            className="w-auto"
                                            inputClassName="!bg-white/85 dark:!bg-white/[0.08] hover:!bg-white dark:hover:!bg-white/[0.12] border border-black/[0.08] dark:border-white/[0.1] text-slate-800 dark:text-white shadow-none h-9 px-3 rounded-xl font-bold text-xs transition-all"
                                        />

                                        <ActionTooltip text="Ngày sau" position="bottom">
                                            <button
                                                type="button"
                                                onClick={() => handleStepDate(1)}
                                                disabled={selectedDate >= todayStr}
                                                className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-300 hover:text-primary disabled:opacity-30 disabled:pointer-events-none transition-colors active:scale-95 cursor-pointer"
                                            >
                                                <ChevronRight size={16} strokeWidth={2.5} />
                                            </button>
                                        </ActionTooltip>
                                    </div>

                                    {selectedDate !== todayStr && (
                                        <button
                                            type="button"
                                            onClick={() => handlePickDate(todayStr)}
                                            className="h-9 px-2.5 rounded-xl bg-primary/12 hover:bg-primary text-primary hover:text-white text-[11px] font-extrabold transition-colors active:scale-95 cursor-pointer whitespace-nowrap"
                                        >
                                            Hôm nay
                                        </button>
                                    )}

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

                            {/* Compact Interactive KPI Strip — click any card to filter! */}
                            {selectedPaymentMethod !== 'BankNotify' && (
                            <div className="relative z-10 px-5 py-2.5 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
                                <div className={cn(
                                    "grid gap-2",
                                    type === 'Sale' && isAdmin ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" : "grid-cols-2 lg:grid-cols-4"
                                )}>
                                    {/* Metric 1: Total Revenue (click -> All) */}
                                    <button
                                        type="button"
                                        onClick={() => setSelectedPaymentMethod('ALL')}
                                        className={cn(
                                            "text-left rounded-2xl px-3 py-2 border flex flex-col justify-between min-w-0 transition-all cursor-pointer active:scale-[0.985]",
                                            selectedPaymentMethod === 'ALL'
                                                ? "bg-gradient-to-br from-primary/[0.13] via-white/85 to-white/70 dark:from-primary/[0.22] dark:via-white/[0.07] dark:to-white/[0.04] border-primary/50 ring-2 ring-primary/15 shadow-xs"
                                                : "bg-white/70 dark:bg-white/[0.045] border-black/[0.06] dark:border-white/[0.08] hover:border-primary/35"
                                        )}
                                    >
                                        <div className="flex items-center justify-between gap-1.5 w-full">
                                            <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-primary truncate">
                                                {type === 'Purchase' ? "Tổng nhập" : "Doanh thu"}
                                            </span>
                                            <Coins size={12} strokeWidth={2.4} className="text-primary shrink-0" />
                                        </div>
                                        <div className="text-[15.5px] font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5 truncate">
                                            {formatCurrency(stats.totalAmount)}
                                        </div>
                                        <div className="flex items-center justify-between gap-1 text-[9.5px] font-bold text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                            <span>{stats.count} đơn</span>
                                            {stats.count > 0 && (
                                                <span className="text-primary/85 dark:text-emerald-400/90 font-extrabold">
                                                    TB {formatCompactMoney(stats.avgOrder)}
                                                </span>
                                            )}
                                        </div>
                                    </button>

                                    {/* Metric 2: Profit (Admin Sale — click -> sort by profit) */}
                                    {type === 'Sale' && isAdmin && (
                                        <button
                                            type="button"
                                            onClick={() => setSortBy(prev => prev === 'profit' ? 'newest' : 'profit')}
                                            className={cn(
                                                "text-left rounded-2xl px-3 py-2 border flex flex-col justify-between min-w-0 transition-all cursor-pointer active:scale-[0.985]",
                                                sortBy === 'profit'
                                                    ? "bg-emerald-500/[0.1] dark:bg-emerald-500/[0.16] border-emerald-500/50 ring-2 ring-emerald-500/15 shadow-xs"
                                                    : "bg-white/70 dark:bg-white/[0.045] border-black/[0.06] dark:border-white/[0.08] hover:border-emerald-500/40"
                                            )}
                                            title="Bấm để sắp xếp theo đơn lãi cao nhất"
                                        >
                                            <div className="flex items-center justify-between gap-1.5 w-full">
                                                <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 truncate">
                                                    Lợi nhuận
                                                </span>
                                                <TrendingUp size={12} strokeWidth={2.4} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                            </div>
                                            <div className="text-[15.5px] font-black text-emerald-600 dark:text-emerald-400 tabular-nums tracking-tight mt-0.5 truncate">
                                                {formatCurrency(Math.round(stats.totalProfit))}
                                            </div>
                                            <div className="flex items-center justify-between gap-1 mt-0.5">
                                                <span className="inline-flex items-center px-1.5 py-[1px] rounded-full text-[9px] font-extrabold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 tabular-nums leading-tight">
                                                    Biên {stats.profitMargin.toFixed(1)}%
                                                </span>
                                                {sortBy === 'profit' && (
                                                    <span className="text-[8.5px] font-black text-emerald-600 uppercase">↓ Lãi cao</span>
                                                )}
                                            </div>
                                        </button>
                                    )}

                                    {/* Metric 3: Cash (click -> filter Cash) */}
                                    <button
                                        type="button"
                                        onClick={() => setSelectedPaymentMethod(prev => prev === 'Cash' ? 'ALL' : 'Cash')}
                                        className={cn(
                                            "text-left rounded-2xl px-3 py-2 border flex flex-col justify-between min-w-0 transition-all cursor-pointer active:scale-[0.985]",
                                            selectedPaymentMethod === 'Cash'
                                                ? "bg-teal-500/[0.1] dark:bg-teal-500/[0.16] border-teal-500/55 ring-2 ring-teal-500/15 shadow-xs"
                                                : "bg-white/70 dark:bg-white/[0.045] border-black/[0.06] dark:border-white/[0.08] hover:border-teal-500/40"
                                        )}
                                    >
                                        <div className="flex items-center justify-between gap-1.5 w-full">
                                            <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-400 truncate">
                                                {type === 'Purchase' ? "Tiền mặt" : "Tiền mặt"} ({stats.cashCount})
                                            </span>
                                            <Banknote size={12} strokeWidth={2.4} className="text-teal-600 dark:text-teal-400 shrink-0" />
                                        </div>
                                        <div className="text-[15.5px] font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5 truncate">
                                            {formatCurrency(stats.cashAmount)}
                                        </div>
                                        <div className="flex items-center gap-1.5 mt-1 w-full">
                                            <div className="flex-1 h-1 rounded-full bg-black/[0.06] dark:bg-white/10 overflow-hidden">
                                                <div className="h-full rounded-full bg-teal-500" style={{ width: `${Math.min(100, cashPct)}%` }} />
                                            </div>
                                            <span className="text-[9.5px] font-extrabold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">{cashPct}%</span>
                                        </div>
                                    </button>

                                    {/* Metric 4: Transfer (click -> filter Transfer) */}
                                    <button
                                        type="button"
                                        onClick={() => setSelectedPaymentMethod(prev => prev === 'Transfer' ? 'ALL' : 'Transfer')}
                                        className={cn(
                                            "text-left rounded-2xl px-3 py-2 border flex flex-col justify-between min-w-0 transition-all cursor-pointer active:scale-[0.985]",
                                            selectedPaymentMethod === 'Transfer'
                                                ? "bg-blue-500/[0.1] dark:bg-blue-500/[0.16] border-blue-500/55 ring-2 ring-blue-500/15 shadow-xs"
                                                : "bg-white/70 dark:bg-white/[0.045] border-black/[0.06] dark:border-white/[0.08] hover:border-blue-500/40"
                                        )}
                                    >
                                        <div className="flex items-center justify-between gap-1.5 w-full">
                                            <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-blue-700 dark:text-blue-400 truncate">
                                                Chuyển khoản ({stats.transferCount})
                                            </span>
                                            <CreditCard size={12} strokeWidth={2.4} className="text-blue-600 dark:text-blue-400 shrink-0" />
                                        </div>
                                        <div className="text-[15.5px] font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5 truncate">
                                            {formatCurrency(stats.transferAmount)}
                                        </div>
                                        <div className="flex items-center gap-1.5 mt-1 w-full">
                                            <div className="flex-1 h-1 rounded-full bg-black/[0.06] dark:bg-white/10 overflow-hidden">
                                                <div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.min(100, transferPct)}%` }} />
                                            </div>
                                            <span className="text-[9.5px] font-extrabold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">{transferPct}%</span>
                                        </div>
                                    </button>

                                    {/* Metric 5: Debt (click -> filter Debt) */}
                                    <button
                                        type="button"
                                        onClick={() => setSelectedPaymentMethod(prev => prev === 'Debt' ? 'ALL' : 'Debt')}
                                        className={cn(
                                            "text-left rounded-2xl px-3 py-2 border flex flex-col justify-between min-w-0 transition-all cursor-pointer active:scale-[0.985]",
                                            selectedPaymentMethod === 'Debt'
                                                ? "bg-rose-500/[0.12] dark:bg-rose-500/[0.2] border-rose-500/60 ring-2 ring-rose-500/18 shadow-xs"
                                                : stats.debtAmount > 0
                                                    ? "bg-gradient-to-br from-rose-500/[0.08] via-white/75 to-white/65 dark:from-rose-500/[0.13] dark:via-white/[0.05] dark:to-white/[0.03] border-rose-500/20 hover:border-rose-500/45"
                                                    : "bg-white/70 dark:bg-white/[0.045] border-black/[0.06] dark:border-white/[0.08] hover:border-rose-500/35"
                                        )}
                                    >
                                        <div className="flex items-center justify-between gap-1.5 w-full">
                                            <span className={cn(
                                                "text-[9.5px] font-extrabold uppercase tracking-wider truncate",
                                                stats.debtAmount > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400"
                                            )}>
                                                {type === 'Purchase' ? "Nợ NCC" : "Nợ phát sinh"} ({stats.debtCount})
                                            </span>
                                            <AlertCircle size={12} strokeWidth={2.4} className={stats.debtAmount > 0 ? "text-rose-500 shrink-0" : "text-slate-400 shrink-0"} />
                                        </div>
                                        <div className={cn(
                                            "text-[15.5px] font-black tabular-nums tracking-tight mt-0.5 truncate",
                                            stats.debtAmount > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-white"
                                        )}>
                                            {formatCurrency(stats.debtAmount)}
                                        </div>
                                        <div className="flex items-center gap-1.5 mt-1 w-full">
                                            {stats.debtAmount > 0 ? (
                                                <>
                                                    <div className="flex-1 h-1 rounded-full bg-rose-500/15 overflow-hidden">
                                                        <div className="h-full rounded-full bg-rose-500" style={{ width: `${Math.min(100, debtPct)}%` }} />
                                                    </div>
                                                    <span className="text-[9.5px] font-extrabold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">{debtPct}%</span>
                                                </>
                                            ) : (
                                                <span className="text-[9.5px] font-bold text-slate-400 dark:text-slate-500">
                                                    Không có nợ
                                                </span>
                                            )}
                                        </div>
                                    </button>
                                </div>
                            </div>
                            )}

                            {/* Streamlined Smart Toolbar: Sort + Bank Notify Tab + Search + Page Size */}
                            <div className="relative z-10 px-5 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2.5 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
                                <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto no-scrollbar">
                                    {/* View switcher: Orders vs Bank Notify */}
                                    {type === 'Sale' && (
                                        <button
                                            type="button"
                                            onClick={() => setSelectedPaymentMethod(prev => prev === 'BankNotify' ? 'ALL' : 'BankNotify')}
                                            className={cn(
                                                "h-8 px-3 rounded-xl text-[11px] font-extrabold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 border",
                                                selectedPaymentMethod === 'BankNotify'
                                                    ? "bg-primary text-white border-primary shadow-xs"
                                                    : "bg-white/75 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border-black/[0.07] dark:border-white/[0.1] hover:border-primary/40 hover:text-primary"
                                            )}
                                        >
                                            <Landmark size={12} strokeWidth={2.5} />
                                            <span>{selectedPaymentMethod === 'BankNotify' ? '← Quay lại Hóa đơn' : 'Biến động số dư'}</span>
                                            {selectedPaymentMethod !== 'BankNotify' && bankLogs.length > 0 && (
                                                <span className="px-1.5 py-[1px] rounded-full text-[10px] font-black tabular-nums bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                                    {bankLogs.length}
                                                </span>
                                            )}
                                        </button>
                                    )}

                                    {/* Smart Sort Pills (shown on Orders view) */}
                                    {selectedPaymentMethod !== 'BankNotify' && (
                                        <div className="flex items-center p-0.5 rounded-xl bg-black/[0.045] dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.08] gap-0.5 shrink-0">
                                            {[
                                                { key: 'newest', label: 'Mới nhất' },
                                                { key: 'amount', label: 'Tiền cao' },
                                                ...(type === 'Sale' && isAdmin ? [{ key: 'profit', label: 'Lãi cao' }] : []),
                                            ].map((opt) => (
                                                <button
                                                    key={opt.key}
                                                    type="button"
                                                    onClick={() => setSortBy(opt.key)}
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer whitespace-nowrap",
                                                        sortBy === opt.key
                                                            ? "bg-white dark:bg-slate-800 text-primary dark:text-emerald-400 shadow-2xs"
                                                            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                                                    )}
                                                >
                                                    {opt.label}
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {/* Active Payment Filter Chip (when filtered via KPI card) */}
                                    {selectedPaymentMethod !== 'ALL' && selectedPaymentMethod !== 'BankNotify' && (
                                        <button
                                            type="button"
                                            onClick={() => setSelectedPaymentMethod('ALL')}
                                            className="h-8 px-2.5 rounded-xl bg-primary/12 text-primary text-[11px] font-extrabold flex items-center gap-1.5 hover:bg-primary/20 transition-colors cursor-pointer shrink-0"
                                            title="Bỏ lọc phương thức"
                                        >
                                            <span>
                                                Lọc: {selectedPaymentMethod === 'Cash' ? 'Tiền mặt' : selectedPaymentMethod === 'Transfer' ? 'Chuyển khoản' : (type === 'Purchase' ? 'Nợ NCC' : 'Ghi nợ')}
                                            </span>
                                            <X size={12} strokeWidth={2.8} />
                                        </button>
                                    )}
                                </div>

                                {/* Search Input & Page Size */}
                                <div className="flex items-center gap-2 w-full sm:w-auto">
                                    <div className="relative flex-1 sm:w-64 md:w-72">
                                        <Search size={13.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                        <input
                                            ref={searchInputRef}
                                            type="text"
                                            placeholder={type === 'Purchase' ? "Tìm NCC, mã đơn, >500k, SP..." : "Tìm khách, mã đơn, >500k, SP..."}
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            onFocus={(e) => e.target.select()}
                                            className="w-full h-8 pl-8 pr-7 bg-white/80 dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] rounded-xl text-xs font-semibold outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 text-slate-800 dark:text-white placeholder:text-slate-400 transition-all"
                                        />
                                        {searchTerm && (
                                            <button
                                                type="button"
                                                onClick={() => setSearchTerm('')}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 w-4.5 h-4.5 rounded-full bg-black/[0.06] dark:bg-white/10 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
                                            >
                                                <X size={10} strokeWidth={2.5} />
                                            </button>
                                        )}
                                    </div>

                                    {selectedPaymentMethod !== 'BankNotify' && (
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap hidden md:inline">Hiển thị</span>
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
                                                className="min-w-[64px]"
                                                buttonClassName="h-8 bg-white/80 dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] rounded-xl px-2.5 text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:border-primary/40"
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Orders List Content — own GPU scroll layer + Smooth Date Slide Transition */}
                            <div
                                className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-5 py-3 custom-scrollbar"
                                style={{ willChange: 'scroll-position', transform: 'translateZ(0)', contain: 'layout paint style' }}
                            >
                                <AnimatePresence mode="wait" initial={false} custom={dateSlideDir}>
                                <m.div
                                    key={`${selectedDate}-${selectedPaymentMethod === 'BankNotify' ? 'bank' : 'orders'}`}
                                    custom={dateSlideDir}
                                    variants={DATE_SLIDE_VARIANTS}
                                    initial={dateSlideDir === 0 ? false : 'enter'}
                                    animate="center"
                                    exit="exit"
                                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                                    className="space-y-2"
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
                                        const unpaidAmount = isDebt ? Math.max(0, (Number(order.total_amount) || 0) - (Number(order.amount_paid) || 0)) : 0;
                                        const orderProfit = (type === 'Sale' && isAdmin) ? Math.round(calculateOrderProfit(order)) : 0;
                                        const orderMargin = (type === 'Sale' && isAdmin && (order.total_amount || 0) > 0)
                                            ? ((orderProfit / order.total_amount) * 100).toFixed(1)
                                            : null;
                                        const isExpanded = Boolean(expandedOrderIds[order.id]);
                                        const details = Array.isArray(order.details) ? order.details : [];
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
                                                className="px-3.5 py-2.5 bg-white/80 dark:bg-white/[0.045] hover:bg-white/95 dark:hover:bg-white/[0.08] rounded-2xl border border-black/[0.06] dark:border-white/[0.07] hover:border-primary/25 shadow-[0_1px_6px_-2px_rgba(0,0,0,0.04)] transition-[background-color,border-color,box-shadow] duration-150 flex flex-col gap-2 group"
                                            >
                                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                                                    {/* Left: Status Bar + Compact 2-Line Order Info */}
                                                    <div className="flex items-stretch gap-2.5 flex-1 min-w-0">
                                                        <div className={cn("w-1 rounded-full shrink-0 opacity-85", statusAccentBar)} />
                                                        <div className="flex-1 min-w-0">
                                                            {/* Line 1: ID + Time + Partner + Payment Pill + Unpaid Chip */}
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <span className="font-mono font-bold text-[10.5px] text-slate-600 dark:text-slate-300 bg-black/[0.045] dark:bg-white/[0.08] px-1.5 py-[1px] rounded-md">
                                                                    #{order.display_id || order.id}
                                                                </span>
                                                                <span className="flex items-center gap-0.5 text-[10.5px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                                                                    <Clock size={10} /> {orderTime}
                                                                </span>
                                                                <span className="font-black text-[13px] uppercase tracking-tight text-slate-900 dark:text-white truncate max-w-[230px]">
                                                                    {partnerName}
                                                                </span>
                                                                {partnerPhone && (
                                                                    <span className="text-[10.5px] font-medium text-slate-400 dark:text-slate-500 tabular-nums hidden sm:inline">
                                                                        {partnerPhone}
                                                                    </span>
                                                                )}
                                                                <span className={cn(
                                                                    "text-[9.5px] font-extrabold uppercase px-1.5 py-[1px] rounded-md",
                                                                    isReturn
                                                                        ? "bg-purple-500/12 text-purple-600 dark:text-purple-400"
                                                                        : isDebt
                                                                            ? "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                                                                            : isTransfer
                                                                                ? "bg-blue-500/12 text-blue-600 dark:text-blue-400"
                                                                                : "bg-primary/12 text-primary"
                                                                )}>
                                                                    {isReturn ? (type === 'Purchase' ? 'Trả NCC' : 'Trả hàng') : (isDebt ? 'Ghi nợ' : (isTransfer ? 'C/K' : 'Tiền mặt'))}
                                                                </span>
                                                                {unpaidAmount > 0 && (
                                                                    <span className="text-[9.5px] font-extrabold px-1.5 py-[1px] rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400 tabular-nums">
                                                                        Còn nợ {formatCurrency(unpaidAmount)}
                                                                    </span>
                                                                )}
                                                            </div>

                                                            {/* Line 2: Compact Product Chips + Inline Expand Button */}
                                                            {details.length > 0 && (
                                                                <div className="mt-1 flex flex-wrap items-center gap-1">
                                                                    {details.slice(0, 3).map((d, i) => (
                                                                        <span
                                                                            key={i}
                                                                            className="text-[10.5px] font-medium bg-black/[0.035] dark:bg-white/[0.06] px-1.5 py-[1px] rounded-md text-slate-700 dark:text-slate-300 truncate max-w-[180px]"
                                                                        >
                                                                            {d.product_name} <span className="font-extrabold text-primary ml-0.5">×{d.quantity}</span>
                                                                        </span>
                                                                    ))}
                                                                    {details.length > 3 && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => toggleExpandOrder(order.id)}
                                                                            className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-primary bg-primary/10 hover:bg-primary/18 px-2 py-[1px] rounded-md transition-colors cursor-pointer"
                                                                        >
                                                                            <span>{isExpanded ? 'Thu gọn' : `+${details.length - 3} món`}</span>
                                                                            {isExpanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            )}

                                                            {order.note && (
                                                                <div className="text-[10.5px] font-medium text-amber-600 dark:text-amber-400 mt-0.5 italic truncate">
                                                                    Ghi chú: {order.note}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Right: Total + Profit % + Compact Action Dock */}
                                                    <div className="flex items-center justify-between md:justify-end gap-3 shrink-0 pt-1.5 md:pt-0 border-t md:border-t-0 border-black/[0.05] dark:border-white/[0.06]">
                                                        <div className="text-right">
                                                            <div className="text-[15.5px] font-black text-slate-900 dark:text-white tabular-nums leading-tight">
                                                                {formatCurrency(order.total_amount)}
                                                            </div>
                                                            {type === 'Sale' && isAdmin && (
                                                                <div className={cn(
                                                                    "text-[10px] font-extrabold tabular-nums flex items-center justify-end gap-1 mt-0.5",
                                                                    orderProfit < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
                                                                )}>
                                                                    <span>{orderProfit >= 0 ? `+${formatCurrency(orderProfit)}` : formatCurrency(orderProfit)}</span>
                                                                    {orderMargin !== null && (
                                                                        <span className="px-1 py-[0.5px] rounded bg-emerald-500/12 text-[9px] leading-tight">
                                                                            {orderMargin}%
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>

                                                        <div className="flex items-center gap-1">
                                                            <ActionTooltip text="Xem chi tiết">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setSelectedDetailOrder(order)}
                                                                    className="w-7.5 h-7.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-sky-500/15 text-slate-500 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors active:scale-95 flex items-center justify-center shrink-0 cursor-pointer"
                                                                >
                                                                    <Eye size={14} strokeWidth={2.2} />
                                                                </button>
                                                            </ActionTooltip>

                                                            {onPrintOrder && (
                                                                <ActionTooltip text={type === 'Purchase' ? "In phiếu nhập" : "In hóa đơn"}>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => onPrintOrder(order, type === 'Purchase' ? 'Purchase' : 'Sale')}
                                                                        className="w-7.5 h-7.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/15 text-slate-500 dark:text-slate-300 hover:text-primary transition-colors active:scale-95 cursor-pointer flex items-center justify-center shrink-0"
                                                                    >
                                                                        <Printer size={14} strokeWidth={2.2} />
                                                                    </button>
                                                                </ActionTooltip>
                                                            )}

                                                            {onPrintOrder && type === 'Sale' && (
                                                                <ActionTooltip text="In phiếu xuất kho">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => onPrintOrder(order, 'Delivery')}
                                                                        className="w-7.5 h-7.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-amber-500/15 text-slate-500 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 transition-colors active:scale-95 flex items-center justify-center shrink-0 cursor-pointer"
                                                                    >
                                                                        <Package size={14} strokeWidth={2.2} />
                                                                    </button>
                                                                </ActionTooltip>
                                                            )}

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
                                                                    className="w-7.5 h-7.5 bg-primary hover:brightness-110 text-white rounded-lg shadow-xs flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer"
                                                                >
                                                                    <SquarePen size={13.5} strokeWidth={2.5} />
                                                                </button>
                                                            </ActionTooltip>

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
                                                                        className="w-7.5 h-7.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-rose-500/15 text-slate-400 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors active:scale-95 flex items-center justify-center shrink-0 cursor-pointer"
                                                                    >
                                                                        <Trash2 size={14} strokeWidth={2.2} />
                                                                    </button>
                                                                </ActionTooltip>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Inline Expanded Items Breakdown */}
                                                <AnimatePresence initial={false}>
                                                    {isExpanded && details.length > 0 && (
                                                        <m.div
                                                            key={`expand-${order.id}`}
                                                            initial={{ opacity: 0, height: 0 }}
                                                            animate={{ opacity: 1, height: 'auto' }}
                                                            exit={{ opacity: 0, height: 0 }}
                                                            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                                                            className="overflow-hidden"
                                                        >
                                                            <div className="mt-1 pt-2 border-t border-black/[0.06] dark:border-white/[0.08] pl-3.5">
                                                                <div className="rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06] divide-y divide-black/[0.04] dark:divide-white/[0.05] text-[11px]">
                                                                    {details.map((d, idx) => {
                                                                        const unitPrice = Number(d.price ?? d.unit_price ?? 0);
                                                                        const qty = Number(d.quantity) || 0;
                                                                        const lineTotal = d.total_price !== undefined && d.total_price !== null ? Number(d.total_price) : unitPrice * qty;
                                                                        return (
                                                                            <div key={d.id || idx} className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                                                                                <div className="flex items-center gap-2 min-w-0">
                                                                                    <span className="text-[10px] font-mono text-slate-400 w-4 shrink-0">{idx + 1}.</span>
                                                                                    <span className="font-bold text-slate-800 dark:text-slate-100 truncate">{d.product_name}</span>
                                                                                </div>
                                                                                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                                                                                    <span className="text-slate-500 dark:text-slate-400">
                                                                                        <strong className="text-primary">{qty}</strong> {d.unit || ''} × {formatNumber(unitPrice)}
                                                                                    </span>
                                                                                    <span className="font-extrabold text-slate-900 dark:text-white min-w-[72px] text-right">
                                                                                        {formatCurrency(lineTotal)}
                                                                                    </span>
                                                                                </div>
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </div>
                                                        </m.div>
                                                    )}
                                                </AnimatePresence>
                                            </div>
                                        );
                                    })
                                )}
                                </m.div>
                                </AnimatePresence>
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

            {/* Unified Order Detail View Modal — only mounted when viewing an order */}
            {Boolean(selectedDetailOrder) && (
                <OrderDetailViewModal
                    isOpen={true}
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
            )}
        </Portal>
    );
}

export default memo(DailyOrderHistoryModal);
