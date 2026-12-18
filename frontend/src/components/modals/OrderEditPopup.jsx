import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    X, Save, Trash2, Plus, Search, User, CreditCard, FileText,
    ShoppingCart, Warehouse, Clock, Maximize2, Minimize2, StickyNote, CheckCircle2, AlertCircle
} from 'lucide-react';
import { formatNumber, cn, removeAccents } from '../../lib/utils';
import ProductEditModal from './ProductEditModal';
import Toast from '../widgets/Toast';
import Portal from '../widgets/Portal';
import ResizableDropdownContainer from '../widgets/ResizableDropdownContainer';
import ProductSearchItem from '../pos/ProductSearchItem';
import { BACKDROP_MOTION, MODAL_CARD_MOTION, BACKDROP_STYLE, MODAL_CARD_STYLE } from '../../lib/modalMotion';
import CustomDatePicker from '../forms/CustomDatePicker';

const ORDER_POPUP_BACKDROP_MOTION = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
};

const ORDER_POPUP_CARD_MOTION = {
    initial: { opacity: 0, scale: 0.965, y: 12 },
    animate: {
        opacity: 1,
        scale: 1,
        y: 0,
        transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
    },
    exit: {
        opacity: 0,
        scale: 0.975,
        y: 8,
        transition: { duration: 0.13, ease: [0.4, 0, 1, 1] }
    }
};

let cachedOrderPopupProducts = null;

const roundDisplayQty = (val) => {
    if (val === '' || val === null || val === undefined) return '';
    const num = Number(val);
    if (!Number.isFinite(num)) return 0;
    return Math.round((num + Number.EPSILON) * 1000) / 1000;
};

const parseCurrencyInput = (raw) => {
    const cleaned = String(raw ?? '').replace(/[^\d]/g, '');
    return cleaned ? parseInt(cleaned, 10) : 0;
};

export default function OrderEditPopup({ isOpen, order, partner, onClose, onSave }) {
    const effectiveIsOpen = isOpen !== undefined ? isOpen : Boolean(order);
    const lastOrderRef = useRef(order);
    if (order) {
        lastOrderRef.current = order;
    }
    const activeOrder = order || lastOrderRef.current;

    const [isMaximized, setIsMaximized] = useState(false);
    const [orderDate, setOrderDate] = useState('');
    const [cart, setCart] = useState([]);
    const [note, setNote] = useState('');
    const [consignmentLogs, setConsignmentLogs] = useState([]);
    const [amountPaid, setAmountPaid] = useState(0);
    const [cashGiven, setCashGiven] = useState(0);
    const [paymentMethod, setPaymentMethod] = useState('Cash');
    const [loading, setLoading] = useState(false);
    const [isConsignment, setIsConsignment] = useState(false);

    // Special handling for Opening Debt
    const [openingAmount, setOpeningAmount] = useState(0);
    const [openingType, setOpeningType] = useState('Sale');
    const [searchTerm, setSearchTerm] = useState('');
    const [isProductDropdownOpen, setIsProductDropdownOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const [dropdownCoords, setDropdownCoords] = useState({ top: 0, left: 0, width: 640 });
    const [toast, setToast] = useState(null);
    const [products, setProducts] = useState(() => cachedOrderPopupProducts || []);

    // New product modal state
    const [isNewProductModalOpen, setIsNewProductModalOpen] = useState(false);
    const [loadedPartner, setLoadedPartner] = useState(partner || null);

    const searchInputRef = useRef(null);
    const searchWrapRef = useRef(null);
    const dropdownScrollRef = useRef(null);
    const cashGivenInputRef = useRef(null);

    // Synchronize form state when a new order is received
    useEffect(() => {
        if (order && effectiveIsOpen) {
            setOrderDate(order.date ? order.date.slice(0, 10) : new Date().toISOString().slice(0, 10));
            setCart((order.details || []).map(d => {
                const qty = Number(d.quantity) || 0;
                const price = Number(d.price !== undefined && d.price !== null ? d.price : d.unit_price) || 0;
                const multiplier = Number(d.multiplier) || 1;
                return {
                    ...d,
                    product_id: d.product_id,
                    product_name: d.product_name || d.name || 'Sản phẩm',
                    quantity: qty,
                    price: price,
                    unit: d.product_unit || d.unit || 'cái',
                    secondary_unit: d.secondary_unit || '',
                    multiplier: multiplier,
                    secondary_qty: d.secondary_qty !== undefined && d.secondary_qty !== null ? Number(d.secondary_qty) : (qty / multiplier),
                    cartId: Math.random().toString(36).substr(2, 9)
                };
            }));

            const lines = (order.note || '').split('\n');
            const logs = [];
            const cleanLines = [];
            const logPattern = /^-?\s*\[([\d/]+\s+[\d:]+)\]\s*(.*)$/;
            lines.forEach(line => {
                const match = line.match(logPattern);
                if (match) {
                    logs.push({
                        timestamp: match[1],
                        content: match[2]
                    });
                } else {
                    cleanLines.push(line);
                }
            });
            setNote(cleanLines.join('\n').trim());
            setConsignmentLogs(logs);

            setAmountPaid(order.amount_paid || 0);
            setCashGiven(order.cash_given || 0);
            setPaymentMethod(order.payment_method || (order.amount_paid >= order.total_amount ? 'Cash' : 'Debt'));
            setIsConsignment(order.is_consignment || false);
            setOpeningAmount(order.total_amount || 0);
            setOpeningType(order.type || 'Sale');
            setSearchTerm('');
            setIsProductDropdownOpen(false);
            setActiveIndex(0);
        }
    }, [order, effectiveIsOpen]);

    const isOpeningDebt = activeOrder?.display_id === '#NODAU' || activeOrder?.display_id === 'NODAU';

    useEffect(() => {
        if (!effectiveIsOpen || !activeOrder) return;
        const pId = activeOrder.partner_id || activeOrder.partner?.id;
        if (activeOrder.partner) {
            setLoadedPartner(activeOrder.partner);
        } else if (partner) {
            setLoadedPartner(partner);
        } else if (pId) {
            axios.get('/api/partners')
                .then(res => {
                    const list = res.data.items || res.data || [];
                    const p = list.find(x => x.id === pId);
                    if (p) setLoadedPartner(p);
                })
                .catch(err => console.error('Failed to load partner in OrderEditPopup', err));
        }
    }, [partner, activeOrder?.partner_id, activeOrder?.partner, effectiveIsOpen]);

    const totalAmount = useMemo(() => cart.reduce((sum, item) => sum + (item.price * item.quantity), 0), [cart]);
    const totalQty = useMemo(() => cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0), [cart]);

    useEffect(() => {
        if (paymentMethod === 'Cash') {
            setAmountPaid(totalAmount);
            setCashGiven(totalAmount);
        }
    }, [totalAmount, paymentMethod]);

    const oldDebt = useMemo(() => {
        if (!loadedPartner || !activeOrder) return 0;
        let base = loadedPartner.debt_balance || 0;
        if (activeOrder.payment_method === 'Debt') {
            if (activeOrder.type === 'Sale') base -= (activeOrder.total_amount || 0);
            else base += (activeOrder.total_amount || 0);
        }
        base += (activeOrder.amount_paid || 0);
        return base;
    }, [loadedPartner, activeOrder]);

    const fetchProducts = async () => {
        try {
            const res = await axios.get('/api/products');
            const list = Array.isArray(res.data) ? res.data : (res.data?.items || res.data?.products || []);
            cachedOrderPopupProducts = list;
            setProducts(list);
        } catch (err) { console.error(err); }
    };

    useEffect(() => {
        if (effectiveIsOpen && products.length === 0) {
            // Defer product fetch until after the open animation finishes to keep 60fps
            const timer = setTimeout(() => {
                fetchProducts();
            }, 220);
            return () => clearTimeout(timer);
        }
    }, [effectiveIsOpen, products.length]);

    // Auto-focus search input after open animation completes
    useEffect(() => {
        if (effectiveIsOpen && !isOpeningDebt) {
            const timer = setTimeout(() => {
                if (searchInputRef.current) {
                    searchInputRef.current.focus({ preventScroll: true });
                    searchInputRef.current.select();
                }
            }, 210);
            return () => clearTimeout(timer);
        }
    }, [effectiveIsOpen, isOpeningDebt]);

    // Dropdown positioning for POS-style dropdown
    const updateDropdownCoords = () => {
        if (!searchWrapRef.current) return;
        const rect = searchWrapRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.bottom > 0) {
            setDropdownCoords({
                top: Math.round(rect.bottom + 6),
                left: Math.round(rect.left),
                width: Math.round(Math.max(rect.width, 640)),
            });
        }
    };

    useEffect(() => {
        if (!isProductDropdownOpen) return;
        const raf = requestAnimationFrame(updateDropdownCoords);
        window.addEventListener('resize', updateDropdownCoords);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('resize', updateDropdownCoords);
        };
    }, [isProductDropdownOpen, isMaximized]);

    useEffect(() => {
        if (!isProductDropdownOpen) return;
        const handleClickOutside = (e) => {
            const dropEl = document.getElementById('order-edit-product-dropdown');
            if (
                searchWrapRef.current && !searchWrapRef.current.contains(e.target) &&
                (!dropEl || !dropEl.contains(e.target))
            ) {
                setIsProductDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isProductDropdownOpen]);

    useEffect(() => {
        if (!isProductDropdownOpen || !dropdownScrollRef.current) return;
        const items = dropdownScrollRef.current.querySelectorAll('.dropdown-item');
        const el = items[activeIndex];
        if (el) el.scrollIntoView({ block: 'nearest' });
    }, [activeIndex, isProductDropdownOpen]);

    const updateItem = (cartId, field, value) => {
        setCart(prevCart => prevCart.map(item => {
            if (item.cartId !== cartId) return item;

            const updatedItem = { ...item };
            if (field === 'secondary_qty') {
                updatedItem.secondary_qty = value;
                updatedItem.quantity = value * updatedItem.multiplier;
            } else if (field === 'quantity') {
                updatedItem.quantity = value;
                updatedItem.secondary_qty = value / updatedItem.multiplier;
            } else if (field === 'price') {
                updatedItem.price = value;
                updatedItem.is_manual_price = true;
            } else {
                updatedItem[field] = value;
            }

            if ((field === 'quantity' || field === 'secondary_qty') && activeOrder?.type === 'Sale') {
                const p = products.find(prod => prod.id === updatedItem.product_id);
                if (p) {
                    const isBulk = p.bulk_quantity > 0 && updatedItem.quantity >= p.bulk_quantity;
                    const expectedPrice = isBulk ? (p.bulk_price || p.sale_price) : p.sale_price;
                    const isCurrentPriceDefault = (updatedItem.price === p.sale_price) || (p.bulk_price > 0 && updatedItem.price === p.bulk_price);

                    if (!updatedItem.is_manual_price && isCurrentPriceDefault) {
                        updatedItem.price = expectedPrice;
                    }
                }
            }

            return updatedItem;
        }));
    };

    const removeItem = (cartId) => {
        setCart(prevCart => prevCart.filter(item => item.cartId !== cartId));
    };

    const handleSave = async () => {
        if (!activeOrder) return;
        if (cart.length === 0 && !isOpeningDebt) return;
        setLoading(true);
        try {
            let finalNote = note.trim();
            if (consignmentLogs.length > 0) {
                const logsText = consignmentLogs.map(l => `- [${l.timestamp}] ${l.content}`).join('\n');
                finalNote = finalNote ? `${finalNote}\n\n${logsText}` : logsText;
            }

            const data = isOpeningDebt ? {
                partner_id: activeOrder.partner_id,
                type: openingType,
                payment_method: 'Debt',
                total_amount: openingAmount,
                date: orderDate,
                note: finalNote,
                amount_paid: 0,
                details: []
            } : {
                partner_id: activeOrder.partner_id,
                type: activeOrder.type,
                payment_method: paymentMethod,
                date: orderDate,
                details: cart.map(d => ({
                    product_id: d.product_id,
                    quantity: d.quantity,
                    price: d.price,
                    product_name: d.product_name
                })),
                note: finalNote,
                amount_paid: amountPaid,
                cash_given: cashGiven,
                is_consignment: isConsignment
            };
            await axios.put(`/api/orders/${activeOrder.id}`, data);
            try {
                const bc = new BroadcastChannel('pos_data_sync');
                bc.postMessage({ type: 'ORDER_SAVED', orderId: activeOrder.id });
                if (activeOrder.partner_id) {
                    bc.postMessage({ type: 'PARTNER_UPDATED', partnerId: activeOrder.partner_id });
                }
                bc.close();
                window.dispatchEvent(new CustomEvent('pos_data_sync', { detail: { type: 'ORDER_SAVED', orderId: activeOrder.id } }));
                if (activeOrder.partner_id) {
                    window.dispatchEvent(new CustomEvent('pos_data_sync', { detail: { type: 'PARTNER_UPDATED', partnerId: activeOrder.partner_id } }));
                }
            } catch (syncErr) {
                console.error('Broadcast sync error in OrderEditPopup:', syncErr);
            }
            if (onSave) onSave();
        } catch (err) {
            setToast({ message: err.response?.data?.error || 'Lỗi khi lưu', type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const addToCart = (p) => {
        if (!p || !activeOrder) return;
        const cartId = Math.random().toString(36).substr(2, 9);
        const isBulk = p.bulk_quantity > 0 && 1 >= p.bulk_quantity;
        const initialPrice = activeOrder.type === 'Sale'
            ? (isBulk ? (p.bulk_price || p.sale_price) : p.sale_price)
            : p.cost_price;
        setCart(prev => [
            {
                product_id: p.id,
                product_name: p.name,
                unit: p.unit || 'cái',
                product_unit: p.unit,
                secondary_unit: p.secondary_unit,
                multiplier: p.multiplier || 1,
                quantity: 1,
                secondary_qty: 1 / (p.multiplier || 1),
                price: initialPrice,
                is_manual_price: false,
                cartId
            },
            ...prev
        ]);
        setSearchTerm('');
        setIsProductDropdownOpen(false);
        setActiveIndex(0);

        setTimeout(() => {
            const sec = document.getElementById(`edit-sec-qty-${cartId}`);
            if (sec && p.secondary_unit) {
                sec.focus();
                sec.select();
            } else {
                const main = document.getElementById(`edit-main-qty-${cartId}`);
                main?.focus();
                main?.select();
            }
        }, 100);
    };

    useEffect(() => {
        if (!effectiveIsOpen) return;
        const handleKeyDown = (e) => {
            if (e.keyCode === 112 || e.key === 'F1') {
                e.preventDefault();
                e.stopPropagation();
                setTimeout(() => {
                    cashGivenInputRef.current?.focus();
                    cashGivenInputRef.current?.select();
                }, 50);
                return;
            }
            if (e.key === 'Escape') {
                if (isProductDropdownOpen) {
                    setIsProductDropdownOpen(false);
                } else {
                    onClose();
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown, true);
        return () => window.removeEventListener('keydown', handleKeyDown, true);
    }, [effectiveIsOpen, isProductDropdownOpen, onClose]);

    const filteredProducts = useMemo(() => {
        const s = searchTerm.trim().toLowerCase();
        if (!s) return [];
        const sNoAccent = removeAccents(s);
        return products.filter(p => {
            const name = (p.name || '').toLowerCase();
            const code = (p.code || '').toLowerCase();
            const ing = (p.active_ingredient || '').toLowerCase();
            return (
                name.includes(s) || removeAccents(name).includes(sNoAccent) ||
                code.includes(s) || removeAccents(code).includes(sNoAccent) ||
                (ing && (ing.includes(s) || removeAccents(ing).includes(sNoAccent)))
            );
        }).slice(0, 20);
    }, [products, searchTerm]);

    const partnerDisplayName =
        activeOrder?.partner_name ||
        activeOrder?.partner?.name ||
        loadedPartner?.name ||
        partner?.name ||
        (activeOrder?.type === 'Purchase' ? 'Nhà cung cấp vãng lai' : 'Khách lẻ');

    const remainingDebt = totalAmount - amountPaid;
    const changeDue = cashGiven > totalAmount ? cashGiven - totalAmount : 0;

    return (
        <Portal zIndex={2000000}>
            <AnimatePresence>
                {effectiveIsOpen && activeOrder && (
                    <div
                        className={cn(
                            'fixed inset-0 z-[2000000] flex items-center justify-center select-none transition-[padding] duration-150',
                            isMaximized ? 'p-2' : 'p-3 sm:p-5'
                        )}
                        style={{ zIndex: 2000000, contain: 'layout style' }}
                    >
                        {/* Backdrop — pure compositor opacity (no backdrop-blur readback lag) */}
                        <m.div
                            {...ORDER_POPUP_BACKDROP_MOTION}
                            onClick={onClose}
                            className="fixed inset-0 bg-slate-950/50 transform-gpu"
                            style={BACKDROP_STYLE}
                        />

                        {/* Modal Shell — never use transition-all on Framer Motion element */}
                        <m.div
                            {...ORDER_POPUP_CARD_MOTION}
                            className={cn(
                                'manga-order-edit-modal relative z-10 bg-white dark:bg-slate-950 shadow-2xl flex flex-col overflow-hidden text-slate-800 dark:text-white transform-gpu transition-[width,height,border-radius] duration-200 border border-slate-200/80 dark:border-white/10',
                                isMaximized
                                    ? 'w-[98vw] h-[96vh] max-w-none rounded-2xl'
                                    : 'w-full max-w-[1220px] h-[90vh] max-h-[90vh] rounded-[1.75rem]'
                            )}
                            style={MODAL_CARD_STYLE}
                        >
                            {/* Compact Top Header Bar */}
                            <div className="px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-slate-900/70 shrink-0">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className={cn(
                                        'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                                        activeOrder.type === 'Sale'
                                            ? 'bg-primary text-white'
                                            : 'bg-amber-500 text-white'
                                    )}>
                                        {activeOrder.type === 'Sale'
                                            ? <ShoppingCart size={18} strokeWidth={2.4} />
                                            : <FileText size={18} strokeWidth={2.4} />}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                                                Hóa đơn <span className="font-mono text-primary dark:text-[#d4a574]">#{activeOrder.display_id}</span>
                                            </h3>
                                            <span className={cn(
                                                'px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider',
                                                activeOrder.type === 'Sale'
                                                    ? 'bg-primary/10 text-primary dark:bg-primary/25 dark:text-[#a3c293]'
                                                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                            )}>
                                                {activeOrder.type === 'Sale' ? 'Bán lẻ' : 'Nhập hàng'}
                                            </span>
                                            {!isOpeningDebt && (
                                                <span className="text-[11px] font-bold text-slate-400">
                                                    • {cart.length} món
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                            <User size={12} className="shrink-0 text-slate-400" />
                                            <span className="truncate">{partnerDisplayName}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    {/* Inline Date Picker */}
                                    <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-200/80 dark:border-white/10">
                                        <Clock size={14} className="text-primary shrink-0" />
                                        <div className="min-w-[140px]">
                                            <CustomDatePicker
                                                value={orderDate}
                                                onChange={(e) => setOrderDate(e.target.value)}
                                                className="py-0.5 px-1 text-xs"
                                                inputClassName="py-0.5 px-1.5 text-xs whitespace-nowrap bg-transparent border-none shadow-none"
                                            />
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setIsMaximized(v => !v)}
                                        className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-500 hover:text-primary hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                        title={isMaximized ? 'Thu nhỏ' : 'Phóng to'}
                                    >
                                        {isMaximized ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                        title="Đóng (Esc)"
                                    >
                                        <X size={18} strokeWidth={2.5} />
                                    </button>
                                </div>
                            </div>

                            {/* Body */}
                            <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
                                {isOpeningDebt ? (
                                    <div className="flex-1 p-8 flex flex-col items-center justify-center">
                                        <div className="max-w-md w-full space-y-6 text-center">
                                            <div>
                                                <h4 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Điều chỉnh nợ đầu kỳ</h4>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest mt-1">Nhập số tiền dư nợ tại thời điểm bắt đầu</p>
                                            </div>

                                            <div className="p-1 bg-slate-100 dark:bg-white/5 rounded-2xl flex gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => setOpeningType('Sale')}
                                                    className={cn('flex-1 py-3 rounded-xl font-black uppercase text-xs transition-all cursor-pointer', openingType === 'Sale' ? 'bg-primary text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-primary')}
                                                >Khách nợ mình</button>
                                                <button
                                                    type="button"
                                                    onClick={() => setOpeningType('Purchase')}
                                                    className={cn('flex-1 py-3 rounded-xl font-black uppercase text-xs transition-all cursor-pointer', openingType === 'Purchase' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-rose-500')}
                                                >Mình nợ khách</button>
                                            </div>

                                            <div className="relative">
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    className="w-full p-6 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-3xl outline-none focus:border-primary font-black text-4xl text-center text-primary dark:text-[#d4a574] tabular-nums transition-all"
                                                    value={openingAmount ? formatNumber(openingAmount) : ''}
                                                    placeholder="0"
                                                    onChange={e => setOpeningAmount(parseCurrencyInput(e.target.value))}
                                                    autoFocus
                                                    onFocus={e => e.target.select()}
                                                />
                                                <span className="inline-block mt-3 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                    * Thay đổi ảnh hưởng trực tiếp đến tổng công nợ đối tác
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    /* Left: Clean Invoice Ledger */
                                    <div className="flex-1 flex flex-col overflow-hidden min-w-0 bg-white dark:bg-slate-950">
                                        {/* POS-Style Quick Add Search Bar */}
                                        <div className="px-5 py-3 border-b border-slate-100 dark:border-white/5 shrink-0">
                                            <div ref={searchWrapRef} className="relative flex items-center bg-slate-100/80 dark:bg-white/5 rounded-xl px-3.5 focus-within:bg-white dark:focus-within:bg-slate-900 focus-within:ring-2 focus-within:ring-primary/20 transition-all">
                                                <Search className="text-primary/70 shrink-0" size={16} />
                                                <input
                                                    ref={searchInputRef}
                                                    type="text"
                                                    placeholder="Thêm sản phẩm vào đơn (tên, mã, hoạt chất)..."
                                                    className="w-full pl-2.5 pr-2 py-2.5 bg-transparent border-0 outline-none font-bold text-sm text-slate-800 dark:text-white placeholder:text-slate-400 placeholder:font-semibold"
                                                    value={searchTerm}
                                                    onFocus={e => {
                                                        e.target.select();
                                                        if (searchTerm.trim()) {
                                                            setIsProductDropdownOpen(true);
                                                            requestAnimationFrame(updateDropdownCoords);
                                                        }
                                                    }}
                                                    onChange={e => {
                                                        setSearchTerm(e.target.value);
                                                        setIsProductDropdownOpen(Boolean(e.target.value.trim()));
                                                        setActiveIndex(0);
                                                        requestAnimationFrame(updateDropdownCoords);
                                                    }}
                                                    onKeyDown={e => {
                                                        if (e.key === 'ArrowDown') {
                                                            e.preventDefault();
                                                            setActiveIndex(prev => Math.min(prev + 1, Math.max(filteredProducts.length - 1, 0)));
                                                        } else if (e.key === 'ArrowUp') {
                                                            e.preventDefault();
                                                            setActiveIndex(prev => Math.max(prev - 1, 0));
                                                        } else if (e.key === 'Enter') {
                                                            if (filteredProducts.length > 0 && filteredProducts[activeIndex]) {
                                                                e.preventDefault();
                                                                addToCart(filteredProducts[activeIndex]);
                                                            } else if (searchTerm.trim() !== '') {
                                                                e.preventDefault();
                                                                setIsProductDropdownOpen(false);
                                                                setIsNewProductModalOpen(true);
                                                            }
                                                        }
                                                    }}
                                                />
                                                {searchTerm ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => { setSearchTerm(''); setIsProductDropdownOpen(false); }}
                                                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                ) : (
                                                    <span className="hidden sm:inline-block shrink-0 text-[10px] font-bold text-slate-400 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-md">
                                                        Enter để thêm mới
                                                    </span>
                                                )}
                                            </div>

                                            {/* POS Frosted-Glass Resizable Dropdown */}
                                            <Portal zIndex={2000100}>
                                                <AnimatePresence>
                                                    {isProductDropdownOpen && searchTerm.trim() && dropdownCoords.top > 0 && (
                                                        <ResizableDropdownContainer
                                                            id="order-edit-product-dropdown"
                                                            dropdownKey="order-edit-product-dropdown"
                                                            storageKey="pos_product_dropdown_size"
                                                            coords={dropdownCoords}
                                                            defaultWidth={700}
                                                            defaultMaxHeight={400}
                                                            scrollRef={dropdownScrollRef}
                                                            itemCount={filteredProducts.length}
                                                            style={{ zIndex: 2000100 }}
                                                        >
                                                            {filteredProducts.map((p, pIdx) => (
                                                                <ProductSearchItem
                                                                    key={p.id}
                                                                    product={p}
                                                                    isActive={pIdx === activeIndex}
                                                                    index={pIdx}
                                                                    displayPrice={activeOrder.type === 'Sale' ? p.sale_price : p.cost_price}
                                                                    accountingEnabled={false}
                                                                    onHover={(i) => {
                                                                        if (activeIndex !== i) setActiveIndex(i);
                                                                    }}
                                                                    onSelect={(prod) => addToCart(prod)}
                                                                />
                                                            ))}
                                                            <div
                                                                onMouseDown={(e) => {
                                                                    e.preventDefault();
                                                                    setIsProductDropdownOpen(false);
                                                                    setIsNewProductModalOpen(true);
                                                                }}
                                                                className="dropdown-item flex items-center justify-between gap-3 p-3 border-t border-[#8b6f47]/15 dark:border-white/10 cursor-pointer"
                                                            >
                                                                <div className="flex items-center gap-2.5 min-w-0">
                                                                    <Plus size={16} className="text-primary shrink-0" />
                                                                    <span className="text-xs font-black uppercase text-primary dark:text-[#d4a574] truncate">
                                                                        Thêm sản phẩm mới: "{searchTerm.trim()}"
                                                                    </span>
                                                                </div>
                                                                <span className="text-[10px] font-black text-slate-400 uppercase shrink-0">Enter</span>
                                                            </div>
                                                        </ResizableDropdownContainer>
                                                    )}
                                                </AnimatePresence>
                                            </Portal>
                                        </div>

                                        {/* Flat Hairline Ledger Table */}
                                        <div className="flex-1 overflow-y-auto custom-scrollbar">
                                            <table className="w-full text-left border-collapse">
                                                <thead className="sticky top-0 z-10 bg-white dark:bg-slate-950 border-b border-slate-200/80 dark:border-white/10 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                    <tr>
                                                        <th className="py-3 pl-5 pr-2 w-10 text-center">#</th>
                                                        <th className="py-3 px-2">Sản phẩm</th>
                                                        <th className="py-3 px-2 w-32 text-center">Quy cách</th>
                                                        <th className="py-3 px-2 w-24 text-center">SL</th>
                                                        <th className="py-3 px-2 w-32 text-center">Đơn giá</th>
                                                        <th className="py-3 px-3 w-32 text-right">Thành tiền</th>
                                                        <th className="py-3 pr-4 pl-1 w-10"></th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                                                    {cart.length === 0 ? (
                                                        <tr>
                                                            <td colSpan={7} className="py-16 text-center text-xs font-bold text-slate-400">
                                                                Đơn hàng chưa có sản phẩm nào — gõ vào ô tìm kiếm phía trên để thêm
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        cart.map((item, idx) => (
                                                            <tr
                                                                key={item.cartId}
                                                                className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors group"
                                                            >
                                                                <td className="py-3 pl-5 pr-2 text-center text-[11px] font-bold text-slate-400 tabular-nums">
                                                                    {String(idx + 1).padStart(2, '0')}
                                                                </td>
                                                                <td className="py-3 px-2 min-w-0">
                                                                    <div className="font-bold text-sm text-slate-800 dark:text-slate-100 leading-snug">
                                                                        {item.product_name}
                                                                    </div>
                                                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                                                                        {item.unit}
                                                                        {item.secondary_unit && item.multiplier > 1 ? ` • 1 ${item.secondary_unit} = ${item.multiplier} ${item.unit}` : ''}
                                                                    </div>
                                                                </td>
                                                                <td className="py-3 px-2">
                                                                    {item.secondary_unit ? (
                                                                        <div className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-100/70 dark:bg-white/5 focus-within:bg-white dark:focus-within:bg-slate-900 focus-within:ring-2 focus-within:ring-primary/25 transition-all">
                                                                            <input
                                                                                type="number"
                                                                                step="any"
                                                                                className="w-full bg-transparent border-0 outline-none text-center font-black text-xs text-primary dark:text-[#a3c293] tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                                                id={`edit-sec-qty-${item.cartId}`}
                                                                                value={roundDisplayQty(item.secondary_qty)}
                                                                                onFocus={e => e.target.select()}
                                                                                onChange={e => updateItem(item.cartId, 'secondary_qty', parseFloat(e.target.value) || 0)}
                                                                            />
                                                                            <span className="text-[9.5px] font-black text-slate-400 uppercase shrink-0">{item.secondary_unit}</span>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="text-center text-xs font-bold text-slate-300 dark:text-slate-700">—</div>
                                                                    )}
                                                                </td>
                                                                <td className="py-3 px-2">
                                                                    <div className="px-2 py-1.5 rounded-lg bg-slate-100/70 dark:bg-white/5 focus-within:bg-white dark:focus-within:bg-slate-900 focus-within:ring-2 focus-within:ring-primary/25 transition-all">
                                                                        <input
                                                                            type="number"
                                                                            step="any"
                                                                            className="w-full bg-transparent border-0 outline-none text-center font-black text-xs text-slate-800 dark:text-white tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                                            id={`edit-main-qty-${item.cartId}`}
                                                                            value={roundDisplayQty(item.quantity)}
                                                                            onFocus={e => e.target.select()}
                                                                            onChange={e => updateItem(item.cartId, 'quantity', parseFloat(e.target.value) || 0)}
                                                                        />
                                                                    </div>
                                                                </td>
                                                                <td className="py-3 px-2">
                                                                    <div className="px-2.5 py-1.5 rounded-lg bg-slate-100/70 dark:bg-white/5 focus-within:bg-white dark:focus-within:bg-slate-900 focus-within:ring-2 focus-within:ring-amber-500/30 transition-all">
                                                                        <input
                                                                            type="text"
                                                                            inputMode="numeric"
                                                                            className="w-full bg-transparent border-0 outline-none text-center font-black text-xs text-amber-700 dark:text-amber-400 tabular-nums"
                                                                            id={`edit-price-${item.cartId}`}
                                                                            value={item.price ? formatNumber(Math.round(item.price)) : '0'}
                                                                            onFocus={e => e.target.select()}
                                                                            onKeyDown={e => {
                                                                                if (e.key === 'Enter') {
                                                                                    e.preventDefault();
                                                                                    searchInputRef.current?.focus();
                                                                                    searchInputRef.current?.select();
                                                                                }
                                                                            }}
                                                                            onChange={e => updateItem(item.cartId, 'price', parseCurrencyInput(e.target.value))}
                                                                        />
                                                                    </div>
                                                                </td>
                                                                <td className="py-3 px-3 text-right font-black text-sm text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                                                                    {formatNumber(Math.round(item.price * item.quantity))}₫
                                                                </td>
                                                                <td className="py-3 pr-4 pl-1 text-center">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => removeItem(item.cartId)}
                                                                        className="opacity-40 group-hover:opacity-100 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 p-1.5 rounded-lg transition-all cursor-pointer"
                                                                        title="Xóa dòng"
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>

                                        {/* Subtle Footer Summary Strip for Left Pane */}
                                        <div className="px-5 py-2.5 border-t border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-slate-900/30 flex items-center justify-between text-[11px] font-bold text-slate-500 shrink-0">
                                            <span>Tổng cộng <strong className="text-slate-800 dark:text-white">{cart.length}</strong> mặt hàng</span>
                                            <span>Tổng số lượng: <strong className="text-slate-800 dark:text-white tabular-nums">{formatNumber(roundDisplayQty(totalQty))}</strong></span>
                                        </div>
                                    </div>
                                )}

                                {/* Right: Sleek Settlement & Receipt Rail */}
                                <div className="w-full lg:w-[340px] bg-slate-50/80 dark:bg-slate-900/70 border-t lg:border-t-0 lg:border-l border-slate-200/80 dark:border-white/10 flex flex-col shrink-0 overflow-hidden">
                                    <div className="p-5 space-y-4 overflow-y-auto no-scrollbar flex-1">
                                        {/* Hero Receipt Total */}
                                        {!isOpeningDebt && (
                                            <div className="pb-4 border-b border-dashed border-slate-200 dark:border-white/10">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                        Tổng thanh toán
                                                    </span>
                                                    {remainingDebt <= 0 ? (
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                                                            <CheckCircle2 size={11} /> Đủ tiền
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-black text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full">
                                                            <AlertCircle size={11} /> Còn nợ {formatNumber(Math.round(remainingDebt))}₫
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-3xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight mt-1">
                                                    {formatNumber(Math.round(totalAmount))}<span className="text-lg text-slate-400 ml-0.5">₫</span>
                                                </div>
                                            </div>
                                        )}

                                        {/* Consignment Switch (Purchase only) */}
                                        {activeOrder.type === 'Purchase' && (
                                            <div className="flex justify-between items-center py-2 px-3 rounded-xl bg-white dark:bg-white/5">
                                                <div className="flex items-center gap-2">
                                                    <Warehouse size={15} className="text-amber-500" />
                                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Đơn hàng gửi kho</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setIsConsignment(v => !v)}
                                                    className={cn(
                                                        "w-9 h-5 rounded-full transition-all relative cursor-pointer after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all",
                                                        isConsignment ? 'bg-primary after:translate-x-4' : 'bg-slate-300 dark:bg-slate-700'
                                                    )}
                                                />
                                            </div>
                                        )}

                                        {/* Payment Method Segmented Pill */}
                                        <div className="space-y-1.5">
                                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                Hình thức thanh toán
                                            </span>
                                            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setPaymentMethod('Cash');
                                                        setAmountPaid(totalAmount);
                                                        setCashGiven(totalAmount);
                                                    }}
                                                    className={cn(
                                                        'py-2 rounded-lg font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                                                        paymentMethod === 'Cash'
                                                            ? 'bg-primary text-white shadow-sm'
                                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                                                    )}
                                                >
                                                    <CreditCard size={14} /> Tiền mặt
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setPaymentMethod('Debt');
                                                        setAmountPaid(0);
                                                        setCashGiven(0);
                                                    }}
                                                    className={cn(
                                                        'py-2 rounded-lg font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                                                        paymentMethod === 'Debt'
                                                            ? 'bg-amber-500 text-white shadow-sm'
                                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                                                    )}
                                                >
                                                    <FileText size={14} /> Công nợ
                                                </button>
                                            </div>
                                        </div>

                                        {/* Compact Payment Inputs */}
                                        <div className="space-y-2.5 bg-white dark:bg-white/[0.04] p-3.5 rounded-2xl">
                                            <div className="flex items-center justify-between gap-3">
                                                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
                                                    Khách đưa <span className="text-[10px] text-slate-400 font-mono">(F1)</span>
                                                </label>
                                                <div className="flex items-center gap-1 flex-1 justify-end">
                                                    <input
                                                        ref={cashGivenInputRef}
                                                        type="text"
                                                        inputMode="numeric"
                                                        className="w-full max-w-[150px] py-1 px-2 bg-slate-100/80 dark:bg-slate-900 rounded-lg outline-none focus:ring-2 focus:ring-primary/25 font-black text-sm text-primary dark:text-[#a3c293] text-center tabular-nums"
                                                        value={cashGiven ? formatNumber(Math.round(cashGiven)) : ''}
                                                        placeholder="0"
                                                        autoComplete="off"
                                                        onChange={e => setCashGiven(parseCurrencyInput(e.target.value))}
                                                        onFocus={e => e.target.select()}
                                                    />
                                                    <span className="text-xs font-bold text-slate-400">₫</span>
                                                </div>
                                            </div>

                                            <div className="h-px bg-slate-100 dark:bg-white/5" />

                                            <div className="space-y-1.5">
                                                <div className="flex items-center justify-between gap-3">
                                                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
                                                        Đã thanh toán
                                                    </label>
                                                    <div className="flex items-center gap-1 flex-1 justify-end">
                                                        <input
                                                            type="text"
                                                            inputMode="numeric"
                                                            className="w-full max-w-[150px] py-1 px-2 bg-slate-100/80 dark:bg-slate-900 rounded-lg outline-none focus:ring-2 focus:ring-primary/25 font-black text-sm text-slate-900 dark:text-white text-center tabular-nums"
                                                            value={amountPaid ? formatNumber(Math.round(amountPaid)) : '0'}
                                                            autoComplete="off"
                                                            onChange={e => setAmountPaid(parseCurrencyInput(e.target.value))}
                                                            onFocus={e => e.target.select()}
                                                        />
                                                        <span className="text-xs font-bold text-slate-400">₫</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => { setAmountPaid(totalAmount); setCashGiven(totalAmount); }}
                                                        className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary text-[10px] font-black text-slate-500 transition-colors cursor-pointer"
                                                    >
                                                        Trả đủ đơn
                                                    </button>
                                                    {paymentMethod === 'Debt' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setAmountPaid(totalAmount + (oldDebt > 0 ? oldDebt : 0))}
                                                            className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-amber-500/15 hover:text-amber-600 text-[10px] font-black text-slate-500 transition-colors cursor-pointer"
                                                        >
                                                            Trả tổng nợ
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            {changeDue > 0 && (
                                                <>
                                                    <div className="h-px bg-slate-100 dark:bg-white/5" />
                                                    <div className="flex items-center justify-between pt-0.5">
                                                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Tiền thối lại</span>
                                                        <span className="text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                            {formatNumber(Math.round(changeDue))}₫
                                                        </span>
                                                    </div>
                                                </>
                                            )}
                                        </div>

                                        {/* Note */}
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                                                <StickyNote size={12} /> Ghi chú
                                            </label>
                                            <textarea
                                                className="w-full p-3 bg-white dark:bg-white/[0.04] rounded-xl outline-none focus:ring-2 focus:ring-primary/20 font-medium text-xs text-slate-800 dark:text-white placeholder:text-slate-400 min-h-[76px] resize-none"
                                                placeholder="Ghi chú thêm cho hóa đơn..."
                                                value={note}
                                                onChange={e => setNote(e.target.value)}
                                            />
                                        </div>

                                        {/* Consignment Logs */}
                                        {consignmentLogs.length > 0 && (
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                                                    <Clock size={12} className="text-amber-500" /> Lịch sử gửi kho
                                                </label>
                                                <div className="bg-white dark:bg-white/[0.04] rounded-xl p-3 max-h-[150px] overflow-y-auto custom-scrollbar space-y-2.5">
                                                    {consignmentLogs.map((log, idx) => (
                                                        <div key={idx} className="flex gap-2 text-[11px] relative">
                                                            <div className="w-2 h-2 rounded-full bg-amber-500 shrink-0 mt-1.5" />
                                                            <div className="min-w-0">
                                                                <div className="font-bold text-slate-700 dark:text-slate-300 leading-snug break-words">{log.content}</div>
                                                                <div className="text-[9.5px] font-semibold text-slate-400 mt-0.5">{log.timestamp}</div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Sticky Save Action Bar */}
                                    <div className="p-4 border-t border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-950/60 flex items-center gap-2 shrink-0">
                                        <button
                                            type="button"
                                            onClick={onClose}
                                            className="px-4 py-3 rounded-xl text-xs font-black text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                        >
                                            Hủy
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleSave}
                                            disabled={loading}
                                            className="flex-1 py-3 bg-primary hover:bg-primary/90 disabled:opacity-50 text-white rounded-xl font-black text-xs uppercase tracking-wider transition-all active:scale-[0.98] flex items-center justify-center gap-2 shadow-md shadow-primary/15 cursor-pointer"
                                        >
                                            <Save size={15} /> {loading ? 'Đang lưu...' : 'Lưu cập nhật'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </m.div>

                        <AnimatePresence>
                            {toast && (
                                <Toast
                                    message={toast.message}
                                    type={toast.type}
                                    onClose={() => setToast(null)}
                                />
                            )}
                        </AnimatePresence>

                        {/* Dynamic Product Creation Modal */}
                        {isNewProductModalOpen && (
                            <ProductEditModal
                                isOpen={isNewProductModalOpen}
                                product={{ name: searchTerm }}
                                onClose={() => setIsNewProductModalOpen(false)}
                                onSave={async () => {
                                    try {
                                        const res = await axios.get('/api/products');
                                        setProducts(res.data);
                                        if (res.data && res.data.length > 0) {
                                            const sorted = [...res.data].sort((a, b) => b.id - a.id);
                                            const newestProduct = sorted[0];
                                            if (newestProduct) {
                                                addToCart(newestProduct);
                                            }
                                        }
                                    } catch (err) {
                                        console.error(err);
                                    }
                                    setIsNewProductModalOpen(false);
                                }}
                            />
                        )}
                    </div>
                )}
            </AnimatePresence>
        </Portal>
    );
}
