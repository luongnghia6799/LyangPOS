import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import { History, ShoppingBag, Clock, X, ChevronRight, Package, Calendar, Eye, EyeOff, BookOpen, Edit, Trash2, ReceiptText, Wallet, RotateCcw, Search } from 'lucide-react';
import { formatCurrency, formatDate, formatNumber, removeAccents, cn } from '../../lib/utils';
import Portal from '../widgets/Portal';
import OrderEditPopup from '../modals/OrderEditPopup';
import OrderDetailViewModal from '../modals/OrderDetailViewModal';
import QuickVoucherModal from '../modals/QuickVoucherModal';
import QuickDebtModal from '../modals/QuickDebtModal';
import { useDrawerMotion } from '../../lib/modalMotion';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

export default function POSHistoryPanel({ partner, isOpen, onClose, onAddToCart, onViewOrder, onEditOrder, onDeleteOrder, onPrintOrder, onEditVoucher, onDeleteVoucher, context = 'POS', defaultType = 'Sale' }) {
    const { isFlatTheme, backdropMotion, drawerMotion, backdropStyle, drawerStyle } = useDrawerMotion();
    const isGlassTheme = useGlassTheme();
    const rawGlassStyle = useCardGlassStyle({ opacityScale: 1.5, includeGlow: false });
    const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const drawerGlassStyle = isGlassTheme
        ? {
            ...drawerStyle,
            backgroundColor: rawGlassStyle.backgroundColor || (isDarkDoc ? 'rgba(14, 20, 17, 0.92)' : 'rgba(255, 255, 255, 0.92)'),
            ...(rawGlassStyle.backgroundImage ? { backgroundImage: rawGlassStyle.backgroundImage } : {}),
            borderColor: rawGlassStyle.borderColor || (isDarkDoc ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'),
        }
        : drawerStyle;
    const [orders, setOrders] = useState([]);
    const [boughtProducts, setBoughtProducts] = useState([]);
    const [productSearch, setProductSearch] = useState('');
    const [loading, setLoading] = useState(false);
    const [activeTab, setActiveTab] = useState('invoices'); // invoices, products
    const [filterType, setFilterType] = useState('all'); // all, cash, debt
    const [editingOrder, setEditingOrder] = useState(null);
    const [viewingOrder, setViewingOrder] = useState(null);
    const [editingVoucher, setEditingVoucher] = useState(null);
    const [editingDebtVoucher, setEditingDebtVoucher] = useState(null);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [showInfo, setShowInfo] = useState(true);
    const [rangeMode, setRangeMode] = useState('all'); // all, latest, custom
    const isPurchaseContext = context === 'Purchase' || defaultType === 'Purchase';
    const [startReceiptId, setStartReceiptId] = useState('');
    const [endReceiptId, setEndReceiptId] = useState('');
    const [includeOtherOrders, setIncludeOtherOrders] = useState(false);
    const [orderSearch, setOrderSearch] = useState('');

    const receiptVouchers = orders.filter(o => o.is_voucher && o.type === 'Receipt');

    useEffect(() => {
        if (isOpen && partner) {
            setOrders([]);
            setPage(1);
            setHasMore(true);
            setRangeMode('all');
            setStartReceiptId('');
            setEndReceiptId('');
            setOrderSearch('');
            setProductSearch('');
            fetchHistory(1, includeOtherOrders);
        }
    }, [isOpen, partner]);

    // Live Sync for History Panel
    useEffect(() => {
        const syncChannel = new BroadcastChannel("pos_data_sync");
        syncChannel.onmessage = (e) => {
            if (isOpen && partner && (e.data.type === "ORDER_SAVED" || e.data.type === "PARTNER_UPDATED")) {
                console.log("History Panel Sync Refreshing...");
                setOrders([]);
                setPage(1);
                setHasMore(true);
                fetchHistory(1, includeOtherOrders);
            }
        };
        return () => syncChannel.close();
    }, [isOpen, partner, includeOtherOrders]);

    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape') onClose();
        };
        if (isOpen) {
            window.addEventListener('keydown', handleEsc);
        }
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    useEffect(() => {
        if (rangeMode === 'custom' && receiptVouchers.length >= 2) {
            if (!startReceiptId) setStartReceiptId(receiptVouchers[0].id);
            if (!endReceiptId) setEndReceiptId(receiptVouchers[1].id);
        } else if (rangeMode === 'custom' && receiptVouchers.length === 1) {
            if (!startReceiptId) setStartReceiptId(receiptVouchers[0].id);
            if (!endReceiptId) setEndReceiptId(receiptVouchers[0].id);
        }
    }, [rangeMode, receiptVouchers, startReceiptId, endReceiptId]);

    const fetchHistory = async (pageToFetch = 1, incOther = includeOtherOrders) => {
        setLoading(true);
        try {
            const limit = 20;
            let orderEndpoint = '';
            if (isPurchaseContext) {
                orderEndpoint = incOther
                    ? `/api/orders?partner_id=${partner.id}&limit=${limit}&page=${pageToFetch}`
                    : `/api/orders?partner_id=${partner.id}&limit=${limit}&page=${pageToFetch}&type=Purchase`;
            } else {
                orderEndpoint = incOther
                    ? `/api/orders?partner_id=${partner.id}&limit=${limit}&page=${pageToFetch}`
                    : `/api/orders?partner_id=${partner.id}&limit=${limit}&page=${pageToFetch}&type=Sale`;
            }
            const [ordersRes, vouchersRes] = await Promise.all([
                axios.get(orderEndpoint),
                axios.get(`/api/vouchers?partner_id=${partner.id}`)
            ]);

            const newOrders = ordersRes.data.items || ordersRes.data || [];
            const vouchers = vouchersRes.data || [];

            const mappedVouchers = vouchers
                .filter(v => v.source !== 'auto')
                .map(v => ({
                    ...v,
                    id: `v_${v.id}`,
                    raw_id: v.id,
                    is_voucher: true,
                    display_id: v.type === 'DebtIncrease' ? `GN-${v.id}` : (v.type === 'Receipt' ? `PT-${v.id}` : `PC-${v.id}`),
                    date: v.date,
                    time: formatDate(v.date, 'HH:mm'),
                    total_amount: v.amount,
                    payment_method: v.type === 'DebtIncrease' ? 'Debt' : (v.type === 'Receipt' ? 'PT' : 'PC'),
                    type: v.type,
                    note: v.note,
                    details: []
                }));

            setOrders(prev => {
                const combined = pageToFetch === 1
                    ? [...newOrders.map(o => ({...o, time: formatDate(o.date, 'HH:mm')})), ...mappedVouchers]
                    : [...prev, ...newOrders.map(o => ({...o, time: formatDate(o.date, 'HH:mm')}))];
                return combined.sort((a, b) => new Date(b.date) - new Date(a.date));
            });

            if (newOrders.length < limit) setHasMore(false);

            if (pageToFetch === 1) {
                const productMap = {};
                newOrders.forEach(order => {
                    order.details && order.details.forEach(detail => {
                        if (!productMap[detail.product_id]) {
                            productMap[detail.product_id] = {
                                id: detail.product_id,
                                name: detail.product_name,
                                unit: detail.product_unit,
                                price: detail.price,
                                total_qty: 0,
                                last_price: detail.price,
                                last_date: order.date
                            };
                        }
                        productMap[detail.product_id].total_qty += detail.quantity;
                        if (new Date(order.date) > new Date(productMap[detail.product_id].last_date)) {
                            productMap[detail.product_id].last_date = order.date;
                            productMap[detail.product_id].last_price = detail.price;
                        }
                    });
                });
                setBoughtProducts(Object.values(productMap).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi')));
            }
        } catch (err) {
            console.error("Error fetching POS history:", err);
        } finally {
            setLoading(false);
        }
    };

    const filteredProducts = useMemo(() => {
        let list = [...boughtProducts].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi'));
        if (!productSearch.trim()) return list;
        const q = removeAccents(productSearch.toLowerCase().trim());
        return list.filter(p => removeAccents((p.name || '').toLowerCase()).includes(q));
    }, [boughtProducts, productSearch]);

    const notifyPartnerUpdated = () => {
        try {
            const syncChannel = new BroadcastChannel('pos_data_sync');
            syncChannel.postMessage({ type: 'PARTNER_UPDATED', partnerId: partner?.id });
            syncChannel.close();
            window.dispatchEvent(new CustomEvent('pos_data_sync', { detail: { type: 'PARTNER_UPDATED', partnerId: partner?.id } }));
        } catch (e) {
            console.error("Error broadcasting sync:", e);
        }
    };

    const handleDeleteVoucher = async (item) => {
        if (onDeleteVoucher) {
            onDeleteVoucher(item);
            return;
        }
        const vId = item.raw_id || String(item.id).replace(/^v_/, '');
        const label = item.display_id || item.id;
        if (!window.confirm(`Bạn có chắc chắn muốn xóa phiếu "${label}" không? Số dư công nợ của khách sẽ được cập nhật lại.`)) {
            return;
        }
        try {
            setLoading(true);
            await axios.delete(`/api/vouchers/${vId}`);
            notifyPartnerUpdated();
            await fetchHistory(1);
        } catch (err) {
            console.error("Lỗi khi xóa phiếu thu/chi:", err);
            alert("Lỗi khi xóa phiếu: " + (err.response?.data?.message || err.message || "Vui lòng thử lại"));
        } finally {
            setLoading(false);
        }
    };

    const handleEditVoucher = (item) => {
        if (onEditVoucher) {
            onEditVoucher(item);
            return;
        }
        const vId = item.raw_id || String(item.id).replace(/^v_/, '');
        const voucherData = {
            ...item,
            id: vId,
            amount: item.total_amount !== undefined ? item.total_amount : item.amount,
            date: item.date,
            type: item.type,
            note: item.note || ''
        };
        if (item.type === 'DebtIncrease') {
            setEditingDebtVoucher(voucherData);
        } else {
            setEditingVoucher(voucherData);
        }
    };

    const loadMore = () => {
        const nextPage = page + 1;
        setPage(nextPage);
        fetchHistory(nextPage);
    };

    const matchesOrderSearch = (order, query) => {
        if (!query) return true;
        const cleanQ = query.toLowerCase().trim();
        if (!cleanQ) return true;

        // 1. Tìm kiếm theo ngày
        if (order.date) {
            const dObj = new Date(order.date);
            if (!isNaN(dObj.getTime())) {
                const day = String(dObj.getDate()).padStart(2, '0');
                const month = String(dObj.getMonth() + 1).padStart(2, '0');
                const year = String(dObj.getFullYear());
                const shortYear = year.slice(-2);

                const qSlash = cleanQ.replace(/[\.\-]/g, '/');
                const dateVariants = [
                    `${day}/${month}/${year}`,
                    `${day}/${month}/${shortYear}`,
                    `${day}/${month}`,
                    `${day}-${month}-${year}`,
                    `${day}-${month}-${shortYear}`,
                    `${day}-${month}`,
                    `${day}.${month}.${year}`,
                    `${day}.${month}.${shortYear}`,
                    `${day}.${month}`,
                    day,
                    order.date.toLowerCase()
                ];

                if (dateVariants.some(d => d.includes(qSlash) || d.includes(cleanQ))) {
                    return true;
                }
            }
        }

        if (order.time && order.time.toLowerCase().includes(cleanQ)) {
            return true;
        }

        // 2. Tìm kiếm theo số tiền
        const amount = Math.abs(order.total_amount !== undefined ? order.total_amount : (order.total || 0));
        const amountStr = Math.round(amount).toString();
        const formattedVn = Number(amount).toLocaleString('vi-VN');
        const formattedEn = Number(amount).toLocaleString('en-US');

        const numOnly = cleanQ.replace(/[^0-9]/g, '');
        if (numOnly && amountStr.includes(numOnly)) {
            return true;
        }
        if (formattedVn.includes(cleanQ) || formattedEn.includes(cleanQ)) {
            return true;
        }

        // Hỗ trợ gõ tắt tiền (VD: 430k, 17tr, 17m, 1.5tr)
        if (/^[0-9]+([.,][0-9]+)?(k|tr|m|c)$/i.test(cleanQ)) {
            let mult = 1000;
            let numPart = cleanQ;
            if (cleanQ.endsWith('k')) {
                mult = 1000;
                numPart = cleanQ.slice(0, -1);
            } else if (cleanQ.endsWith('tr') || cleanQ.endsWith('m')) {
                mult = 1000000;
                numPart = cleanQ.endsWith('tr') ? cleanQ.slice(0, -2) : cleanQ.slice(0, -1);
            } else if (cleanQ.endsWith('c')) {
                mult = 100000;
                numPart = cleanQ.slice(0, -1);
            }
            const val = parseFloat(numPart.replace(',', '.'));
            if (!isNaN(val)) {
                const target = Math.round(val * mult);
                if (amount === target || amountStr.startsWith(target.toString())) {
                    return true;
                }
            }
        }

        // 3. Tìm theo mã đơn hoặc ghi chú
        const displayId = (order.display_id || '').toLowerCase();
        const rawId = String(order.raw_id || order.id || '').toLowerCase();
        const note = (order.note || '').toLowerCase();
        if (displayId.includes(cleanQ) || rawId.includes(cleanQ) || note.includes(cleanQ)) {
            return true;
        }

        // 4. Tìm theo tên sản phẩm có trong đơn
        if (order.details && Array.isArray(order.details)) {
            const normQ = removeAccents(cleanQ);
            if (order.details.some(d => removeAccents((d.product_name || '').toLowerCase()).includes(normQ))) {
                return true;
            }
        }

        return false;
    };

    return (
        <>
            <Portal zIndex={99999}>
                <AnimatePresence>
                {isOpen && (
                    <m.div
                        key="pos-history-drawer-root"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: isFlatTheme ? 0.12 : 0.16 }}
                        className="fixed inset-0 z-[99999] flex justify-end items-stretch p-2.5 sm:p-3.5 font-sans"
                        style={{ contain: 'layout style' }}
                    >
                        <m.div
                            {...backdropMotion}
                            onClick={onClose}
                            className="fixed inset-0 bg-slate-950/45 dark:bg-black/65 backdrop-blur-[2px] transform-gpu"
                            style={backdropStyle}
                        />
                        <m.div
                            {...drawerMotion}
                            className={cn(
                                "manga-drawer relative w-full max-w-[460px] h-full rounded-[26px] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.35)] dark:shadow-[0_24px_64px_-16px_rgba(0,0,0,0.75)] flex flex-col border overflow-hidden text-slate-900 dark:text-white transform-gpu",
                                !isGlassTheme && "bg-[#fbfaf7] dark:bg-[#141917] border-black/[0.08] dark:border-white/[0.1]"
                            )}
                            style={drawerGlassStyle}
                        >
                        {/* Header */}
                        <div className="px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08] relative overflow-hidden group bg-black/[0.015] dark:bg-white/[0.02] shrink-0">
                            <div className="flex justify-between items-center relative z-10">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 bg-primary/12 dark:bg-primary/20 rounded-2xl flex items-center justify-center text-primary border border-primary/15 shrink-0">
                                        <History size={18} strokeWidth={2.4} />
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="font-black text-sm text-slate-900 dark:text-white uppercase tracking-tight leading-snug">Lịch sử GD</h3>
                                        <p className="text-[10.5px] font-extrabold text-primary uppercase tracking-wider flex items-center gap-1.5 truncate">
                                            <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                                            <span className="truncate">{partner?.name || '---'}</span>
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setShowInfo(!showInfo)}
                                        className="w-9 h-9 flex items-center justify-center bg-black/[0.04] hover:bg-primary/12 text-slate-500 hover:text-primary dark:bg-white/[0.06] dark:hover:bg-primary/20 dark:text-slate-300 rounded-xl transition-colors cursor-pointer"
                                        title={showInfo ? "Chế độ riêng tư" : "Hiện thông tin chi tiết"}
                                    >
                                        {showInfo ? <Eye size={16} strokeWidth={2.3} /> : <EyeOff size={16} strokeWidth={2.3} />}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="w-9 h-9 flex items-center justify-center bg-black/[0.04] hover:bg-rose-500/15 text-slate-500 hover:text-rose-500 dark:bg-white/[0.06] dark:hover:bg-rose-500/20 dark:text-slate-300 rounded-xl transition-colors cursor-pointer"
                                    >
                                        <X size={16} strokeWidth={2.5} />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="px-4 py-3 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
                            <div className="grid grid-cols-2 p-1 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.07] gap-1">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('invoices')}
                                    className={cn(
                                        "py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer",
                                        activeTab === 'invoices'
                                            ? "bg-primary text-white shadow-xs"
                                            : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                    )}
                                >
                                    <Clock size={14} strokeWidth={2.5} /> Hóa đơn
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('products')}
                                    className={cn(
                                        "py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer",
                                        activeTab === 'products'
                                            ? "bg-primary text-white shadow-xs"
                                            : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                    )}
                                >
                                    <ShoppingBag size={14} strokeWidth={2.5} /> Sản phẩm
                                </button>
                            </div>
                        </div>

                        {/* Filters */}
                        <AnimatePresence>
                            {activeTab === 'invoices' && (
                                <m.div
                                    initial={{ opacity: 0, y: -6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -6 }}
                                    transition={{ duration: 0.14 }}
                                    className="px-4 py-3 flex flex-col gap-2.5 border-b border-black/[0.06] dark:border-white/[0.08] bg-black/[0.015] dark:bg-white/[0.015] shrink-0"
                                >
                                    {/* Filters Row */}
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex gap-1">
                                            {[
                                                { id: 'all', label: 'Tất cả' },
                                                { id: 'cash', label: 'Tiền mặt' },
                                                { id: 'debt', label: 'Công nợ' }
                                            ].map((f) => (
                                                <button
                                                    key={f.id}
                                                    type="button"
                                                    onClick={() => setFilterType(f.id)}
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all border cursor-pointer",
                                                        filterType === f.id
                                                            ? "bg-primary text-white border-primary shadow-xs"
                                                            : "bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:border-primary/40"
                                                    )}
                                                >
                                                    {f.label}
                                                </button>
                                            ))}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                const next = !includeOtherOrders;
                                                setIncludeOtherOrders(next);
                                                setOrders([]);
                                                setPage(1);
                                                setHasMore(true);
                                                fetchHistory(1, next);
                                            }}
                                            className={cn(
                                                "px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all border flex items-center gap-1.5 cursor-pointer",
                                                includeOtherOrders
                                                    ? "bg-primary/12 border-primary/30 text-primary"
                                                    : "bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                            )}
                                            title={isPurchaseContext ? "Bật/Tắt hiển thị các đơn bán hàng cho đối tác này" : "Bật/Tắt hiển thị các đơn nhập hàng từ đối tác này"}
                                        >
                                            <span className={cn("w-1.5 h-1.5 rounded-full", includeOtherOrders ? "bg-primary animate-pulse" : "bg-slate-300 dark:bg-white/25")} />
                                            {isPurchaseContext
                                                ? (includeOtherOrders ? "Kèm Đơn Bán" : "+ Đơn Bán")
                                                : (includeOtherOrders ? "Kèm Đơn Nhập" : "+ Đơn Nhập")}
                                        </button>
                                    </div>

                                    {/* Payment Range Mode */}
                                    <div className="flex gap-1 bg-black/[0.04] dark:bg-white/[0.05] p-1 rounded-xl border border-black/[0.05] dark:border-white/[0.07]">
                                        {[
                                            { id: 'all', label: 'Hiện Full' },
                                            { id: 'latest', label: 'Trả gần nhất → Nay' },
                                            { id: 'custom', label: 'Tùy chọn' }
                                        ].map((m) => (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => setRangeMode(m.id)}
                                                className={cn(
                                                    "flex-1 py-1 rounded-lg text-[9.5px] font-extrabold uppercase tracking-wider transition-all cursor-pointer",
                                                    rangeMode === m.id
                                                        ? "bg-white dark:bg-white/[0.12] text-primary shadow-xs"
                                                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                                )}
                                            >
                                                {m.label}
                                            </button>
                                        ))}
                                    </div>

                                    {/* Search Input for Invoices */}
                                    <div className="relative">
                                        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                        <input
                                            type="text"
                                            placeholder="Tìm ngày (21/09), số tiền (430k, 17tr), mã đơn..."
                                            value={orderSearch}
                                            onChange={(e) => setOrderSearch(e.target.value)}
                                            className="w-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] rounded-xl pl-8 pr-7 py-1.5 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:font-medium outline-none focus:border-primary/60 transition-all"
                                        />
                                        {orderSearch && (
                                            <button
                                                type="button"
                                                onClick={() => setOrderSearch('')}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 p-0.5 rounded-full transition-colors"
                                                title="Xóa tìm kiếm"
                                            >
                                                <X size={12} />
                                            </button>
                                        )}
                                    </div>

                                    {/* Custom Dropdowns */}
                                    {rangeMode === 'custom' && (
                                        <div className="flex gap-2 items-center bg-black/[0.03] dark:bg-white/[0.05] p-2 rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                                            <div className="flex-1 flex flex-col gap-0.5">
                                                <span className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-extrabold">Từ lần trả</span>
                                                <select
                                                    value={startReceiptId}
                                                    onChange={(e) => setStartReceiptId(e.target.value)}
                                                    className="w-full bg-white dark:bg-slate-900 border border-black/[0.08] dark:border-white/[0.1] text-slate-800 dark:text-white text-[10px] rounded-lg p-1.5 font-bold outline-none focus:border-primary"
                                                >
                                                    <option value="">-- Chọn --</option>
                                                    {receiptVouchers.map(v => (
                                                        <option key={v.id} value={v.id}>
                                                            {v.display_id} ({formatDate(v.date, 'DD/MM HH:mm')})
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <span className="text-xs text-slate-400 font-bold self-end mb-1.5">→</span>
                                            <div className="flex-1 flex flex-col gap-0.5">
                                                <span className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-extrabold">Đến lần trả</span>
                                                <select
                                                    value={endReceiptId}
                                                    onChange={(e) => setEndReceiptId(e.target.value)}
                                                    className="w-full bg-white dark:bg-slate-900 border border-black/[0.08] dark:border-white/[0.1] text-slate-800 dark:text-white text-[10px] rounded-lg p-1.5 font-bold outline-none focus:border-primary"
                                                >
                                                    <option value="">-- Chọn --</option>
                                                    {receiptVouchers.map(v => (
                                                        <option key={v.id} value={v.id}>
                                                            {v.display_id} ({formatDate(v.date, 'DD/MM HH:mm')})
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    )}
                                </m.div>
                            )}
                        </AnimatePresence>

                        {/* Main Content */}
                        <div className="flex-1 overflow-y-auto no-scrollbar px-4 pb-6 space-y-2.5">
                            {loading && page === 1 ? (
                                <div className="flex flex-col items-center justify-center py-28">
                                    <div className="w-9 h-9 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
                                    <span className="font-black text-[10.5px] text-primary uppercase tracking-[0.25em]">Đang nạp dữ liệu...</span>
                                </div>
                            ) : activeTab === 'invoices' ? (
                                orders.length === 0 ? (
                                    <div className="text-center py-28 text-slate-400">
                                        <History size={48} strokeWidth={1.3} className="mx-auto mb-4 opacity-40" />
                                        <p className="font-black uppercase text-[11px] tracking-[0.25em]">Chưa có giao dịch</p>
                                    </div>
                                ) : (() => {
                                    let displayOrders = [...orders];

                                    if (rangeMode === 'latest') {
                                        const latestReceiptIdx = displayOrders.findIndex(o => o.is_voucher && o.type === 'Receipt');
                                        if (latestReceiptIdx !== -1) {
                                            displayOrders = displayOrders.slice(0, latestReceiptIdx + 1);
                                        }
                                    } else if (rangeMode === 'custom' && startReceiptId && endReceiptId) {
                                        const idxA = displayOrders.findIndex(o => o.id === startReceiptId);
                                        const idxB = displayOrders.findIndex(o => o.id === endReceiptId);
                                        if (idxA !== -1 && idxB !== -1) {
                                            const minIdx = Math.min(idxA, idxB);
                                            const maxIdx = Math.max(idxA, idxB);
                                            displayOrders = displayOrders.slice(minIdx, maxIdx + 1);
                                        }
                                    }

                                    const filteredOrders = displayOrders.filter(o => {
                                        if (filterType === 'cash' && (o.is_voucher || o.payment_method === 'Debt')) return false;
                                        if (filterType === 'debt' && !(o.payment_method === 'Debt' || (o.is_voucher && o.type === 'DebtIncrease'))) return false;
                                        if (orderSearch.trim() && !matchesOrderSearch(o, orderSearch)) return false;
                                        return true;
                                    });

                                    if (filteredOrders.length === 0) {
                                        return (
                                            <div className="text-center py-24 text-slate-400 space-y-2">
                                                <Search size={32} className="mx-auto opacity-35" />
                                                <p className="text-xs font-bold uppercase tracking-wider">
                                                    Không tìm thấy đơn nào khớp "{orderSearch}"
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => setOrderSearch('')}
                                                    className="text-xs font-extrabold text-primary hover:underline cursor-pointer"
                                                >
                                                    Xóa tìm kiếm
                                                </button>
                                            </div>
                                        );
                                    }

                                    return (
                                        <div className="relative pl-6 space-y-2.5 pt-3.5">
                                            <div className="absolute left-[10px] top-4 bottom-4 w-px bg-black/[0.08] dark:bg-white/[0.1]" />
                                            {filteredOrders.map((order, idx) => {
                                                const isPurchase = order.type === 'Purchase';
                                                const isDebtInc = order.type === 'DebtIncrease';
                                                const isReceipt = order.type === 'Receipt';
                                                const isPayment = order.type === 'Payment';
                                                return (
                                                    <div key={order.id || idx} className="relative">
                                                        <div className={cn(
                                                            "absolute left-[-19px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2 border-[#fbfaf7] dark:border-[#141917] z-10",
                                                            isPurchase ? "bg-indigo-500"
                                                                : isDebtInc ? "bg-amber-500"
                                                                    : isReceipt ? "bg-sky-500"
                                                                        : isPayment ? "bg-rose-500"
                                                                            : "bg-primary"
                                                        )} />
                                                        <div
                                                            className={cn(
                                                                "p-3 rounded-2xl border transition-all group flex flex-col cursor-pointer relative overflow-hidden bg-white/80 dark:bg-white/[0.04] hover:bg-primary/[0.04] dark:hover:bg-white/[0.07]",
                                                                isPurchase
                                                                    ? "border-indigo-500/20 hover:border-indigo-500/45"
                                                                    : isDebtInc
                                                                        ? "border-amber-500/20 hover:border-amber-500/45"
                                                                        : isReceipt
                                                                            ? "border-sky-500/20 hover:border-sky-500/45"
                                                                            : isPayment
                                                                                ? "border-rose-500/20 hover:border-rose-500/45"
                                                                                : "border-black/[0.07] dark:border-white/[0.08] hover:border-primary/45"
                                                            )}
                                                            onClick={() => {
                                                                if (!order.is_voucher) {
                                                                    setViewingOrder(order);
                                                                }
                                                            }}
                                                        >
                                                            <div className="flex items-center justify-between w-full gap-2">
                                                                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            if (!order.is_voucher) {
                                                                                e.stopPropagation();
                                                                                setViewingOrder(order);
                                                                            }
                                                                        }}
                                                                        title={!order.is_voucher ? "Xem chi tiết hóa đơn" : undefined}
                                                                        className={cn(
                                                                            "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border transition-all",
                                                                            !order.is_voucher && "cursor-pointer hover:scale-105 active:scale-95",
                                                                            isPurchase
                                                                                ? "bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border-indigo-500/20"
                                                                                : isDebtInc
                                                                                    ? "bg-amber-500/12 text-amber-600 dark:text-amber-300 border-amber-500/20"
                                                                                    : isReceipt
                                                                                        ? "bg-sky-500/12 text-sky-600 dark:text-sky-300 border-sky-500/20"
                                                                                        : isPayment
                                                                                            ? "bg-rose-500/12 text-rose-600 dark:text-rose-300 border-rose-500/20"
                                                                                            : "bg-primary/12 text-primary border-primary/20"
                                                                        )}
                                                                    >
                                                                        {isPurchase ? <Package size={14} strokeWidth={2.4} /> : (isDebtInc ? <BookOpen size={14} strokeWidth={2.4} /> : (order.is_voucher ? <ReceiptText size={14} strokeWidth={2.4} /> : (showInfo ? <Eye size={14} strokeWidth={2.4} /> : <EyeOff size={14} strokeWidth={2.4} />)))}
                                                                    </button>
                                                                    <div className="min-w-0">
                                                                        <div className="text-xs font-black uppercase tracking-tight leading-snug truncate flex items-center gap-1 text-slate-900 dark:text-white">
                                                                            {isReceipt && <Wallet size={12} className="shrink-0 text-sky-500" />}
                                                                            {showInfo ? (order.is_voucher ? (isDebtInc ? 'Ghi nợ' : (isReceipt ? `Thu tiền #${order.id.split('_')[1]}` : `Chi tiền #${order.id.split('_')[1]}`)) : (order.display_id ? `#${order.display_id}` : `#${order.id}`)) : '********'}
                                                                        </div>
                                                                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                                                            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">{showInfo ? order.time : '--:--'}</span>
                                                                            {isPurchase ? (
                                                                                <span className={cn(
                                                                                    "text-[8.5px] font-extrabold px-1.5 py-0.5 rounded-md uppercase border",
                                                                                    (order.total_amount || 0) < 0 ? "bg-purple-500/10 text-purple-600 dark:text-purple-300 border-purple-500/20" : "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border-indigo-500/20"
                                                                                )}>
                                                                                    {(order.total_amount || 0) < 0 ? 'TRẢ NCC' : 'NHẬP'}
                                                                                </span>
                                                                            ) : (!order.is_voucher && (
                                                                                <span className={cn(
                                                                                    "text-[8.5px] font-extrabold px-1.5 py-0.5 rounded-md uppercase border",
                                                                                    (order.total_amount || 0) < 0 ? "bg-purple-500/10 text-purple-600 dark:text-purple-300 border-purple-500/20" : "bg-primary/10 text-primary border-primary/20"
                                                                                )}>
                                                                                    {(order.total_amount || 0) < 0 ? 'TRẢ HÀNG' : 'BÁN'}
                                                                                </span>
                                                                            ))}
                                                                            <span className={cn(
                                                                                "text-[8.5px] font-extrabold px-1.5 py-0.5 rounded-md uppercase border",
                                                                                order.payment_method === 'Debt'
                                                                                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20"
                                                                                    : "bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 border-black/[0.06] dark:border-white/[0.08]"
                                                                            )}>
                                                                                {order.payment_method === 'Debt' ? 'NỢ' : 'T.MẶT'}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-2 shrink-0">
                                                                    <div className={cn(
                                                                        "text-[15px] font-black tracking-tight tabular-nums text-right leading-none",
                                                                        isPurchase ? "text-indigo-600 dark:text-indigo-300"
                                                                            : isDebtInc ? "text-amber-600 dark:text-amber-300"
                                                                                : isReceipt ? "text-sky-600 dark:text-sky-300"
                                                                                    : isPayment ? "text-rose-600 dark:text-rose-300"
                                                                                        : "text-primary"
                                                                    )}>
                                                                        {formatNumber(order.total_amount || order.total)}
                                                                    </div>
                                                                    <div className="flex items-center gap-1">
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                if (order.is_voucher) {
                                                                                    handleEditVoucher(order);
                                                                                } else {
                                                                                    onEditOrder && onEditOrder(order);
                                                                                }
                                                                            }}
                                                                            className="w-7 h-7 flex items-center justify-center bg-black/[0.04] hover:bg-primary/15 text-slate-500 hover:text-primary dark:bg-white/[0.06] dark:hover:bg-primary/25 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
                                                                            title={order.is_voucher ? "Sửa phiếu thu/chi" : "Nạp đơn ra giỏ hàng để sửa"}
                                                                        >
                                                                            <Edit size={12} strokeWidth={2.4} />
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                if (order.is_voucher) {
                                                                                    handleDeleteVoucher(order);
                                                                                } else {
                                                                                    onDeleteOrder && onDeleteOrder(order.id);
                                                                                }
                                                                            }}
                                                                            className="w-7 h-7 flex items-center justify-center bg-black/[0.04] hover:bg-rose-500/15 text-slate-500 hover:text-rose-500 dark:bg-white/[0.06] dark:hover:bg-rose-500/25 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
                                                                            title={order.is_voucher ? "Xóa phiếu thu/chi" : "Xóa đơn hàng"}
                                                                        >
                                                                            <Trash2 size={12} strokeWidth={2.4} />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* MINI CHIPS PREVIEW */}
                                                            {showInfo && order.details && order.details.length > 0 && (
                                                                <div className="border-t border-black/[0.05] dark:border-white/[0.07] mt-2.5 pt-2 flex flex-wrap gap-1">
                                                                    {order.details.slice(0, 3).map((d, dIdx) => (
                                                                        <div
                                                                            key={dIdx}
                                                                            className="px-2 py-0.5 border border-black/[0.07] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] rounded-md text-[9px] font-extrabold text-slate-700 dark:text-slate-200 uppercase flex items-center gap-1"
                                                                        >
                                                                            <span className="truncate max-w-[95px]">{d.product_name}</span>
                                                                            <span className="text-primary font-black tabular-nums">×{formatNumber(d.quantity)}</span>
                                                                        </div>
                                                                    ))}
                                                                    {order.details.length > 3 && (
                                                                        <div className="px-1.5 py-0.5 bg-primary/10 text-primary rounded-md text-[9px] font-black uppercase">
                                                                            +{order.details.length - 3} món
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                            {hasMore && (
                                                <button
                                                    type="button"
                                                    onClick={loadMore}
                                                    disabled={loading}
                                                    className="w-full py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] text-slate-500 dark:text-slate-400 text-[10px] font-black uppercase tracking-widest hover:bg-primary/10 hover:text-primary transition-all cursor-pointer"
                                                >
                                                    {loading ? "Đang tải..." : "Tải thêm giao dịch"}
                                                </button>
                                            )}
                                        </div>
                                    );
                                })()
                            ) : (
                                <div className="space-y-2.5 pt-3">
                                    {boughtProducts.length > 0 && (
                                        <div className="relative">
                                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                            <input
                                                type="text"
                                                placeholder="Tìm kiếm sản phẩm (A - Z)..."
                                                value={productSearch}
                                                onChange={(e) => setProductSearch(e.target.value)}
                                                className="w-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] rounded-xl pl-9 pr-8 py-2 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-primary/60 transition-all"
                                            />
                                            {productSearch && (
                                                <button
                                                    type="button"
                                                    onClick={() => setProductSearch('')}
                                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 p-1 rounded-full transition-colors"
                                                    title="Xóa tìm kiếm"
                                                >
                                                    <X size={13} />
                                                </button>
                                            )}
                                        </div>
                                    )}

                                    {boughtProducts.length === 0 ? (
                                        <div className="text-center py-28 text-slate-400">
                                            <Package size={48} strokeWidth={1.3} className="mx-auto mb-4 opacity-40" />
                                            <p className="font-black uppercase text-[11px] tracking-[0.25em]">Chưa có sản phẩm</p>
                                        </div>
                                    ) : filteredProducts.length === 0 ? (
                                        <div className="text-center py-20 text-slate-400 space-y-2">
                                            <Search size={32} className="mx-auto opacity-35" />
                                            <p className="text-xs font-bold uppercase tracking-wider">
                                                Không tìm thấy sản phẩm nào khớp "{productSearch}"
                                            </p>
                                        </div>
                                    ) : (
                                        filteredProducts.map((p) => (
                                            <div key={p.id} className="bg-white/80 dark:bg-white/[0.04] p-3 rounded-xl border border-black/[0.07] dark:border-white/[0.08] hover:border-primary/45 transition-colors flex items-center justify-between hover:bg-primary/[0.035]">
                                                <div className="flex-1 min-w-0 pr-3">
                                                    <div className="font-black text-xs text-slate-900 dark:text-white uppercase truncate mb-1" title={p.name}>{p.name}</div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[10px] font-extrabold text-primary bg-primary/10 px-1.5 py-0.5 rounded-md border border-primary/20 tabular-nums">Tổng {formatNumber(p.total_qty)} {p.unit}</span>
                                                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">Giá cuối: {formatNumber(p.last_price)}đ</span>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => onAddToCart(p)}
                                                    className="w-8 h-8 bg-primary/12 text-primary hover:bg-primary hover:text-white rounded-xl flex items-center justify-center transition-all border border-primary/20 active:scale-95 cursor-pointer shrink-0"
                                                    title="Thêm vào giỏ hàng"
                                                >
                                                    <PlusIcon size={14} strokeWidth={2.6} />
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>
                    </m.div>
                </m.div>
            )}
        </AnimatePresence>
        </Portal>
        <OrderDetailViewModal
            isOpen={Boolean(viewingOrder)}
            order={viewingOrder}
            partner={partner || viewingOrder?.partner}
            type={viewingOrder?.type || defaultType}
            onClose={() => setViewingOrder(null)}
            onPrintOrder={onPrintOrder}
            onEditOrder={(ord) => {
                setViewingOrder(null);
                if (onEditOrder) {
                    onEditOrder(ord);
                } else {
                    setEditingOrder(ord);
                }
            }}
        />
        <OrderEditPopup
            isOpen={Boolean(editingOrder)}
            order={editingOrder}
            partner={partner || editingOrder?.partner}
            onClose={() => setEditingOrder(null)}
            onSave={() => {
                setEditingOrder(null);
                notifyPartnerUpdated();
                fetchHistory(1);
            }}
        />
        <AnimatePresence>
            {editingVoucher && (
                <QuickVoucherModal
                    isOpen={!!editingVoucher}
                    initialData={editingVoucher}
                    partner={partner}
                    onClose={() => setEditingVoucher(null)}
                    onSave={() => {
                        setEditingVoucher(null);
                        notifyPartnerUpdated();
                        fetchHistory(1);
                    }}
                />
            )}
        </AnimatePresence>
        <AnimatePresence>
            {editingDebtVoucher && (
                <QuickDebtModal
                    isOpen={!!editingDebtVoucher}
                    initialData={editingDebtVoucher}
                    partner={partner}
                    onClose={() => setEditingDebtVoucher(null)}
                    onSave={() => {
                        setEditingDebtVoucher(null);
                        notifyPartnerUpdated();
                        fetchHistory(1);
                    }}
                />
            )}
        </AnimatePresence>
        </>
    );
}

const PlusIcon = ({ size, strokeWidth }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
);
