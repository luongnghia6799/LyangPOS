import React, { useState, useEffect, useRef, useMemo } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import { Search, Plus, Minus, Package, X, Menu, ChevronRight, User, ShoppingCart, Trash2, ChevronDown, FileDown, Edit3 } from '../../components/mobile/SolarIcons';
import { formatNumber, normalizeUOM, removeAccents } from '../../lib/utils';
import { cn } from '../../lib/utils';
import { useNavigate, useLocation } from 'react-router-dom';
import { useProductData, usePartnerData } from '../../queries/useProductData';
import MobileMenu from '../../components/mobile/MobileMenu';
import SwipeToDeleteRow from '../../components/mobile/SwipeToDeleteRow';

let _purchaseCartUidSeq = 0;
const nextPurchaseUid = () => `pur_${Date.now()}_${++_purchaseCartUidSeq}`;
import MobilePartnerSelector from '../../components/mobile/MobilePartnerSelector';
import ConfirmModal from '../../components/modals/ConfirmModal';
import Portal from '../../components/widgets/Portal';
import PurchaseOrderExportModal from '../../components/modals/PurchaseOrderExportModal';
import MarqueeText from '../../components/widgets/MarqueeText';

export default function MobilePurchase() {
    const triggerHaptic = (style = 'medium') => {
        if (window.navigator?.vibrate) {
            if (style === 'light') window.navigator.vibrate(10);
            else if (style === 'medium') window.navigator.vibrate(20);
            else if (style === 'heavy') window.navigator.vibrate([30, 50, 30]);
            else if (style === 'success') window.navigator.vibrate([10, 30, 10]);
        }
    };

    const navigate = useNavigate();
    const location = useLocation();
    const [editingOrder, setEditingOrder] = useState(null);
    const { data: productsData } = useProductData();
    const { data: partnersData } = usePartnerData();

    const products = productsData || [];
    const partners = partnersData || [];

    const [isCartExpanded, setIsCartExpanded] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);
    const [paymentMethod, setPaymentMethod] = useState('Cash');
    const [bankAccounts, setBankAccounts] = useState([]);
    const [selectedBankAccountId, setSelectedBankAccountId] = useState('');
    const [qtyModalProduct, setQtyModalProduct] = useState(null);
    const [inputQty, setInputQty] = useState('1');
    const [inlineQtys, setInlineQtys] = useState({});
    const inlineQtyRefs = useRef({});
    const [cart, setCart] = useState(() => {
        const saved = localStorage.getItem('mobile_purchase_cart');
        return saved ? JSON.parse(saved) : [];
    });
    const [searchTerm, setSearchTerm] = useState(() => localStorage.getItem('mobile_purchase_search') || '');
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [toast, setToast] = useState(null);
    const [selectedPartner, setSelectedPartner] = useState(() => {
        const saved = localStorage.getItem('mobile_purchase_partner');
        return saved ? JSON.parse(saved) : null;
    });

    const [isPOExportModalOpen, setIsPOExportModalOpen] = useState(false);
    const [settings, setSettings] = useState(null);

    useEffect(() => {
        axios.get('/api/settings').then(res => {
            if (res.data) setSettings(res.data);
        }).catch(() => {});
    }, []);

    useEffect(() => {
        if (paymentMethod === 'Bank') {
            axios.get('/api/bank-accounts').then(res => {
                setBankAccounts(res.data);
                if (res.data.length > 0) setSelectedBankAccountId(res.data[0].id);
            });
        }
    }, [paymentMethod]);

    useEffect(() => {
        localStorage.setItem('mobile_purchase_cart', JSON.stringify(cart));
    }, [cart]);

    useEffect(() => {
        localStorage.setItem('mobile_purchase_search', searchTerm);
    }, [searchTerm]);

    useEffect(() => {
        localStorage.setItem('mobile_purchase_partner', JSON.stringify(selectedPartner));
    }, [selectedPartner]);
    const [showPartnerSelector, setShowPartnerSelector] = useState(false);

    const searchInputRef = useRef(null);
    const cartItemRefs = useRef({});

    const filteredProducts = useMemo(() => {
        let res = products;
        if (searchTerm.trim()) {
            const s = searchTerm.trim().toLowerCase();
            const sNoAccent = removeAccents(s);
            const tokens = sNoAccent.split(/\s+/).filter(Boolean);
            res = res.filter(p => {
                const name = (p.name || '').toLowerCase();
                const code = (p.code || '').toLowerCase();
                const sku = (p.sku || '').toLowerCase();
                const ingredient = (p.active_ingredient || '').toLowerCase();
                const brand = (p.brand || '').toLowerCase();
                const combinedNoAccent = removeAccents(`${name} ${code} ${sku} ${ingredient} ${brand}`);
                if (
                    name.includes(s) ||
                    code.includes(s) ||
                    sku.includes(s) ||
                    ingredient.includes(s) ||
                    brand.includes(s) ||
                    combinedNoAccent.includes(sNoAccent)
                ) {
                    return true;
                }
                return tokens.length > 1 && tokens.every(t => combinedNoAccent.includes(t));
            });
        }
        return res;
    }, [products, searchTerm]);

    const [displayLimit, setDisplayLimit] = useState(25);

    useEffect(() => {
        setDisplayLimit(25);
    }, [searchTerm]);

    const paginatedProducts = useMemo(() => {
        return filteredProducts.slice(0, displayLimit);
    }, [filteredProducts, displayLimit]);

    const addToCart = (product, qty = 1) => {
        const addQty = Math.max(1, parseInt(qty) || 1);
        triggerHaptic('light');
        const appliedPrice = product.cost_price;
        const existingIdx = cart.findIndex(i => i.product_id === product.id && i.price === appliedPrice);
        if (existingIdx > -1) {
            setCart(prev => prev.map((item, idx) =>
                idx === existingIdx ? { ...item, quantity: item.quantity + addQty } : item
            ));
        } else {
            const newItem = {
                _uid: nextPurchaseUid(),
                product_id: product.id,
                product_name: product.name,
                price: appliedPrice,
                quantity: addQty,
                unit: product.unit
            };
            setCart(prev => [...prev, newItem]);
        }
        setIsCartExpanded(true); // Auto expand when adding
        setToast({ message: `Đã thêm (${addQty}) ${product.name}`, type: 'success' });
        setTimeout(() => setToast(null), 1500);
    };

    const updateQuantity = (idx, delta) => {
        triggerHaptic('light');
        const newCart = [...cart];
        newCart[idx].quantity += delta;
        if (newCart[idx].quantity <= 0) {
            setCart(cart.filter((_, i) => i !== idx));
        } else {
            setCart(newCart);
        }
    };

    const totalAmount = useMemo(() => cart.reduce((sum, i) => sum + (i.price * i.quantity), 0), [cart]);

    // Auto-load Purchase order when navigated from MobileHistory with state.editOrder
    useEffect(() => {
        const orderInput = location.state?.editOrder;
        if (!orderInput?.id) return;
        navigate(location.pathname, { replace: true, state: {} });
        const loadOrder = async () => {
            try {
                let fullOrder = orderInput;
                if (!Array.isArray(orderInput.details) || orderInput.details.length === 0) {
                    const res = await axios.get(`/api/orders/${orderInput.id}`);
                    fullOrder = res.data || orderInput;
                }
                const mappedCart = (fullOrder.details || []).map(d => ({
                    _uid: nextPurchaseUid(),
                    product_id: d.product_id ?? null,
                    product_name: d.product_name || d.product_name_override || 'Sản phẩm',
                    price: Number(d.price) || 0,
                    quantity: Number(d.quantity) || 1,
                    unit: d.product_unit || d.unit || ''
                }));
                setCart(mappedCart);
                if (fullOrder.partner) {
                    setSelectedPartner(fullOrder.partner);
                } else if (fullOrder.partner_id) {
                    setSelectedPartner({ id: fullOrder.partner_id, name: fullOrder.partner_name || 'Nhà cung cấp' });
                } else {
                    setSelectedPartner(null);
                }
                setPaymentMethod(fullOrder.payment_method || 'Cash');
                if (fullOrder.bank_account_id) setSelectedBankAccountId(fullOrder.bank_account_id);
                setEditingOrder({
                    id: fullOrder.id,
                    display_id: fullOrder.display_id || fullOrder.id,
                    note: fullOrder.note || ''
                });
                setIsCartExpanded(true);
                setToast({ message: `Đã nạp đơn nhập #${fullOrder.display_id || fullOrder.id} để sửa`, type: 'success' });
                setTimeout(() => setToast(null), 1800);
            } catch (err) {
                console.error('Failed to load purchase order for edit:', err);
                setToast({ message: 'Không thể nạp đơn nhập', type: 'error' });
                setTimeout(() => setToast(null), 1800);
            }
        };
        loadOrder();
    }, [location.state, location.pathname, navigate]);

    const handleCheckout = async () => {
        if (cart.length === 0) return;
        triggerHaptic('medium');
        try {
            const orderData = {
                partner_id: selectedPartner ? selectedPartner.id : null,
                type: 'Purchase',
                payment_method: paymentMethod,
                bank_account_id: paymentMethod === 'Bank' ? selectedBankAccountId : null,
                details: cart.map(item => ({
                    product_id: item.product_id,
                    product_name: item.product_name,
                    quantity: item.quantity,
                    price: item.price
                })),
                note: editingOrder ? (editingOrder.note || 'Mobile Purchase Order') : 'Mobile Purchase Order',
                amount_paid: paymentMethod === 'Debt' ? 0 : totalAmount
            };
            const isEditing = Boolean(editingOrder?.id);
            if (isEditing) {
                await axios.put(`/api/orders/${editingOrder.id}`, orderData);
            } else {
                await axios.post('/api/orders', orderData);
            }
            setCart([]);
            setEditingOrder(null);
            setToast({ message: isEditing ? 'Cập nhật đơn nhập thành công!' : 'Nhập hàng thành công!', type: 'success' });
            setTimeout(() => setToast(null), 2000);
            setSelectedPartner(null);
        } catch (err) {
            setToast({ message: editingOrder ? 'Lỗi cập nhật đơn nhập' : 'Lỗi nhập hàng', type: 'error' });
        }
    };

    return (
        <div className="h-full flex flex-col bg-[#f6f7f5] dark:bg-black text-slate-800 dark:text-slate-100 overflow-hidden relative">
            <div className="flex-1 flex flex-col overflow-hidden no-print">

            {/* Supplier Selector Bar & Search Input */}
            <div className="bg-transparent p-3 space-y-2 shrink-0">
                {editingOrder && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 bg-amber-50 dark:bg-amber-950/50 border border-amber-300/80 dark:border-amber-700/60 rounded-xl">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <Edit3 size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                            <span className="text-xs font-extrabold text-amber-800 dark:text-amber-300 truncate">
                                Đang sửa đơn nhập #{editingOrder.display_id}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setEditingOrder(null);
                                setCart([]);
                                setSelectedPartner(null);
                            }}
                            className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold uppercase shrink-0"
                        >
                            Hủy sửa
                        </button>
                    </div>
                )}
                <div className="flex items-center justify-between gap-2">
                    <button
                        onClick={() => setShowPartnerSelector(true)}
                        className="flex-1 flex items-center justify-between p-2.5 px-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 active:scale-98 transition-all"
                    >
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-7 h-7 rounded-xl bg-primary/10 text-primary dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
                                <User size={16} />
                            </div>
                            <div className="flex flex-col text-left truncate">
                                <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">Nhà cung cấp</span>
                                <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                                    {selectedPartner ? selectedPartner.name : 'NCC Vãng Lai'}
                                </span>
                            </div>
                        </div>
                        <ChevronDown size={16} className="text-slate-400 shrink-0" />
                    </button>
                </div>

                {/* Search Bar */}
                <div className="relative">
                    <Search className="absolute left-3.5 top-2.5 text-slate-400" size={17} />
                    <input
                        ref={searchInputRef}
                        className="w-full bg-slate-100 dark:bg-slate-900 rounded-2xl py-2 pl-10 pr-4 outline-none font-semibold text-xs text-slate-900 dark:text-white border border-transparent focus:border-primary/40 dark:focus:border-emerald-500/40 transition-all placeholder:text-slate-400"
                        placeholder="Nhập tên sản phẩm hoặc mã để nhập kho..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* Product List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 pb-64">
                {paginatedProducts.map(p => {
                    const cartItem = cart.find(item => item.product_id === p.id);
                    const quantityInCart = cartItem ? cartItem.quantity : 0;
                    const rowQtyVal = inlineQtys[p.id] ?? '';

                    const handleInlineAdd = (e) => {
                        if (e) {
                            e.preventDefault();
                            e.stopPropagation();
                        }
                        const val = Math.max(1, parseInt(rowQtyVal, 10) || 1);
                        addToCart(p, val);
                        setInlineQtys(prev => ({ ...prev, [p.id]: '' }));
                        setSearchTerm('');
                        searchInputRef.current?.focus();
                        setTimeout(() => searchInputRef.current?.focus(), 60);
                    };

                    return (
                        <m.div
                            key={p.id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            onClick={() => {
                                const el = inlineQtyRefs.current[p.id];
                                if (el) {
                                    el.focus();
                                    el.select();
                                }
                            }}
                            className={cn(
                                "bg-white dark:bg-slate-900 rounded-2xl p-3 border shadow-xs flex items-center justify-between gap-2 relative overflow-hidden transition-colors cursor-pointer",
                                quantityInCart > 0
                                    ? "border-primary dark:border-emerald-500 bg-primary/5 dark:bg-emerald-950/20"
                                    : "border-slate-200/80 dark:border-slate-800/80"
                            )}
                        >
                            <div className="flex-1 min-w-0 pr-1">
                                <div className="flex items-center gap-2 mb-1 min-w-0">
                                    <div className="w-1 h-3.5 bg-primary dark:bg-emerald-500 rounded-full shrink-0" />
                                    <MarqueeText
                                        text={p.name}
                                        active={true}
                                        className="font-extrabold text-xs text-slate-900 dark:text-slate-100 uppercase tracking-tight flex-1 min-w-0"
                                    />
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                    <span className="font-extrabold text-primary dark:text-emerald-400 text-xs">
                                        {formatNumber(p.cost_price)}đ/{normalizeUOM(p.unit)}
                                    </span>
                                    <span className={cn(
                                        "text-[10px] font-extrabold tracking-tight px-1.5 py-0.5 rounded-md",
                                        (p.current_stock || 0) <= 0
                                            ? "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                    )}>
                                        Tồn: {p.current_stock || 0}
                                    </span>
                                    {quantityInCart > 0 && (
                                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-primary text-white dark:bg-emerald-600">
                                            Giỏ: {quantityInCart}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Inline Quantity Input + Add Button */}
                            <form
                                onSubmit={handleInlineAdd}
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-1.5 shrink-0"
                            >
                                <input
                                    ref={(el) => { inlineQtyRefs.current[p.id] = el; }}
                                    type="number"
                                    inputMode="numeric"
                                    min="1"
                                    placeholder="1"
                                    value={rowQtyVal}
                                    onFocus={(e) => e.target.select()}
                                    onChange={(e) => setInlineQtys(prev => ({ ...prev, [p.id]: e.target.value }))}
                                    className="w-14 h-9 text-center text-base font-black bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-primary dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 rounded-xl outline-none text-slate-900 dark:text-white placeholder:text-slate-400 transition-colors"
                                />
                                <button
                                    type="submit"
                                    aria-label="Thêm nhập kho"
                                    className="w-9 h-9 bg-primary dark:bg-emerald-600 text-white rounded-xl flex items-center justify-center shadow-sm active:scale-90 transition-transform shrink-0"
                                >
                                    <Plus size={18} strokeWidth={2.75} />
                                </button>
                            </form>
                        </m.div>
                    );
                })}

                {/* Load More Button */}
                {filteredProducts.length > paginatedProducts.length && (
                    <button
                        onClick={() => setDisplayLimit(prev => prev + 25)}
                        className="w-full py-3 my-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-extrabold text-primary dark:text-emerald-400 shadow-xs active:scale-98 transition-all flex items-center justify-center gap-2"
                    >
                        <span>Tải thêm ({paginatedProducts.length}/{filteredProducts.length} sản phẩm)</span>
                        <ChevronDown size={16} />
                    </button>
                )}
            </div>

            {/* Bottom Cart Action (High Visibility Floating Panel) */}
            <AnimatePresence>
                {cart.length > 0 && (
                    <m.div
                        key="purchase-floating-cart"
                        initial={{ y: '100%', opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: '100%', opacity: 0 }}
                        className="fixed bottom-0 left-0 right-0 z-40 pb-4 px-3 pointer-events-none flex flex-col justify-end will-change-transform"
                        style={{ transform: 'translateZ(0)' }}
                        transition={{ ease: [0.32, 0.72, 0, 1], duration: 0.28 }}
                    >
                        {/* Premium Gradient Container */}
                        <div
                            className={cn(
                                "bg-white dark:bg-slate-900 rounded-[2rem] shadow-[0_-16px_40px_-12px_rgba(0,0,0,0.28)] border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col pointer-events-auto relative",
                                "max-h-[70dvh]"
                            )}>
                            {/* Decorative Background Glow */}
                            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#4a7c59] to-transparent opacity-50"></div>

                            {/* Pro Header / Summary Bar */}
                            <div
                                onClick={() => {
                                    setIsCartExpanded(!isCartExpanded);
                                    triggerHaptic('medium');
                                }}
                                className={cn(
                                    "p-5 flex justify-between items-center cursor-pointer transition-all",
                                    isCartExpanded
                                        ? "bg-gradient-to-b from-[#4a7c59]/5 to-transparent border-b border-gray-100 dark:border-slate-800"
                                        : "bg-gradient-to-r from-[#4a7c59] to-[#4a7c59]/80 text-white shadow-xl"
                                )}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={cn(
                                        "p-2.5 rounded-2xl transition-all shadow-lg cursor-pointer",
                                        isCartExpanded ? "bg-[#4a7c59] text-white animate-pulse" : "bg-white text-[#4a7c59]"
                                    )}>
                                        <ShoppingCart size={20} strokeWidth={2.5} />
                                    </div>
                                    <div className="flex flex-col">
                                        <span className={cn("font-black text-xs uppercase tracking-[0.15em]", isCartExpanded ? "text-gray-900 dark:text-white" : "text-white")}>
                                            ({cart.length})
                                        </span>
                                        {!isCartExpanded && (
                                            <span className="text-[10px] font-bold text-white/60 uppercase tracking-tighter">Bấm để hoàn tất</span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-4 flex-1 justify-end">
                                    <div className="text-right flex flex-col items-end">
                                        <div className={cn("font-black text-xl leading-none tracking-tighter", isCartExpanded ? "text-[#4a7c59]" : "text-white")}>
                                            {formatNumber(totalAmount)}
                                        </div>
                                        {!isCartExpanded && <div className="text-[8px] font-bold uppercase tracking-widest opacity-60 text-right">Tổng tiền</div>}
                                    </div>
                                    {isCartExpanded && (
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setItemToDelete('all'); }}
                                            className="w-10 h-10 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all active:scale-90 border border-red-100"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Cart Items (Expanded) */}
                            <AnimatePresence initial={false}>
                            {isCartExpanded && (
                                <m.div
                                    key="purchase-cart-list"
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
                                    className="max-h-[180px] overflow-y-auto no-scrollbar px-3 py-2 space-y-1.5"
                                >
                                    <AnimatePresence initial={false}>
                                    {[...cart].reverse().map((item, revIdx) => {
                                        const idx = cart.length - 1 - revIdx;
                                        const rowKey = item._uid || `${item.product_id || item.id}_${item.price}_${idx}`;
                                        return (
                                            <SwipeToDeleteRow
                                                key={rowKey}
                                                onDelete={() => {
                                                    triggerHaptic('medium');
                                                    setCart(prev => prev.filter(it => (it._uid ? it._uid !== item._uid : it !== item)));
                                                    setToast({ message: 'Đã xóa khỏi phiếu nhập', type: 'info' });
                                                    setTimeout(() => setToast(null), 1200);
                                                }}
                                                cardClassName="flex items-center justify-between py-2.5 px-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/90 border border-slate-200/60 dark:border-slate-700/60 gap-3"
                                            >
                                                    <div className="flex-1 min-w-0">
                                                        <div className="font-extrabold text-[12px] text-gray-800 dark:text-gray-200 leading-tight uppercase truncate">
                                                            {item.product_name || item.name}
                                                        </div>
                                                        <div className="text-[9px] font-black text-[#4a7c59] mt-1 flex items-center gap-2">
                                                            {item.price === 0 ? (
                                                                <span className="bg-rose-500/10 text-rose-600 px-1.5 py-0.5 rounded border border-rose-500/20 uppercase tracking-tighter text-[8px]">HÀNG TẶNG</span>
                                                            ) : (
                                                                <span>Giá nhập: {formatNumber(item.price)}đ</span>
                                                            )}
                                                            <span className="w-1 h-1 rounded-full bg-[#4a7c59]/30"></span>
                                                            <span className="text-gray-400">T.Tiền: {formatNumber(item.price * item.quantity)}đ</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center bg-transparent rounded-xl p-0.5 border border-gray-200 dark:border-white/5 shrink-0">
                                                        <button onClick={() => updateQuantity(idx, -1)} className="w-8 h-8 flex items-center justify-center text-[#4a7c59] active:scale-90 transition-transform"><Minus size={14} strokeWidth={3} /></button>
                                                        <input
                                                            ref={el => cartItemRefs.current[idx] = el}
                                                            type="number"
                                                            inputMode="numeric"
                                                            value={item.quantity}
                                                            onFocus={(e) => e.target.select()}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    setSearchTerm('');
                                                                    searchInputRef.current?.focus();
                                                                }
                                                            }}
                                                            onChange={(e) => {
                                                                const val = parseInt(e.target.value) || 0;
                                                                const newCart = [...cart];
                                                                newCart[idx].quantity = val;
                                                                if (val <= 0) {
                                                                    setItemToDelete(idx);
                                                                } else {
                                                                    setCart(newCart);
                                                                }
                                                            }}
                                                            className="text-xs font-black w-7 text-center bg-transparent outline-none dark:text-white"
                                                        />
                                                        <button onClick={() => updateQuantity(idx, 1)} className="w-8 h-8 flex items-center justify-center text-[#4a7c59] active:scale-90 transition-transform"><Plus size={14} strokeWidth={3} /></button>
                                                    </div>
                                            </SwipeToDeleteRow>
                                        );
                                    })}
                                    </AnimatePresence>
                                </m.div>
                            )}
                            </AnimatePresence>

                            {/* Compact Payment Method Selector */}
                            {isCartExpanded && (
                                <div className="px-5 py-2 border-t border-gray-100 dark:border-slate-800/50">
                                    <div className="flex p-1 bg-transparent rounded-[1.25rem] relative">
                                        {[
                                            { id: 'Cash', label: 'Tiền mặt' },
                                            { id: 'Bank', label: 'Chuyển khoản' },
                                            { id: 'Debt', label: 'Ghi nợ' }
                                        ].map(method => (
                                            <button
                                                key={method.id}
                                                onClick={() => { setPaymentMethod(method.id); triggerHaptic('light'); }}
                                                className={cn(
                                                    "flex-1 py-2 rounded-xl text-[10px] font-black transition-all relative z-10",
                                                    paymentMethod === method.id
                                                        ? "text-white"
                                                        : "text-gray-500 dark:text-gray-400"
                                                )}
                                            >
                                                {method.label}
                                                {paymentMethod === method.id && (
                                                    <m.div
                                                        layoutId="active-method-purchase"
                                                        className="absolute inset-0 bg-[#4a7c59] rounded-xl -z-10 shadow-sm"
                                                    />
                                                )}
                                            </button>
                                        ))}
                                    </div>

                                    {/* Bank Selector - Slim version */}
                                    {paymentMethod === 'Bank' && bankAccounts.length > 0 && (
                                        <m.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: 'auto', opacity: 1 }}
                                            className="mt-2 overflow-hidden"
                                        >
                                            <select
                                                value={selectedBankAccountId}
                                                onChange={(e) => setSelectedBankAccountId(e.target.value)}
                                                className="w-full bg-transparent border border-gray-100 dark:border-slate-700 rounded-xl px-3 py-2 text-[10px] font-bold outline-none text-gray-700 dark:text-gray-200"
                                            >
                                                {bankAccounts.map(bank => (
                                                    <option key={bank.id} value={bank.id}>{bank.bank_name} - {bank.account_number}</option>
                                                ))}
                                            </select>
                                        </m.div>
                                    )}
                                </div>
                            )}

                            {/* Checkout Final Action */}
                            <div className={cn(
                                "p-5 pt-2 space-y-2 transition-all shrink-0",
                                isCartExpanded ? "bg-transparent border-t border-gray-100 dark:border-slate-800" : "hidden"
                            )}>
                                <button
                                    onClick={() => {
                                        if (cart.length === 0) {
                                            setToast({ message: "Giỏ hàng đang trống!", type: "error" });
                                            setTimeout(() => setToast(null), 1500);
                                            return;
                                        }
                                        setIsPOExportModalOpen(true);
                                    }}
                                    className="w-full bg-slate-800 hover:bg-slate-900 text-emerald-400 py-3 rounded-2xl font-black uppercase text-xs tracking-wider border border-emerald-500/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm"
                                >
                                    <FileDown size={16} />
                                    <span>Xuất phiếu đặt NCC (Ảnh/PDF)</span>
                                </button>

                                <button
                                    onClick={handleCheckout}
                                    className={cn(
                                        "w-full text-white py-4 rounded-3xl font-black uppercase tracking-[0.2em] shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-3",
                                        editingOrder
                                            ? "bg-amber-500 shadow-amber-500/30"
                                            : "bg-[#4a7c59] shadow-[#4a7c59]/30"
                                    )}
                                >
                                    <span>{editingOrder ? `Cập nhật đơn #${editingOrder.display_id}` : 'Lưu hóa đơn'}</span>
                                    <div className="w-6 h-6 bg-white/20 rounded-lg flex items-center justify-center">
                                        <ChevronRight size={18} />
                                    </div>
                                </button>
                            </div>
                        </div>
                    </m.div>
                )}
            </AnimatePresence>

            <MobileMenu isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

            <AnimatePresence>
                {toast && (
                    <m.div
                        initial={{ opacity: 0, scale: 0.8, y: -20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.8, y: -20 }}
                        className={cn(
                            "fixed top-24 left-1/2 -translate-x-1/2 px-6 py-2.5 rounded-full shadow-2xl z-[70] font-bold text-xs flex items-center gap-2",
                            toast.type === 'success' ? "bg-transparent text-[#4a7c59] border border-[#4a7c59]/20" : "bg-red-500 text-white"
                        )}
                    >
                        <div className={cn("w-2 h-2 rounded-full", toast.type === 'success' ? "bg-[#4a7c59]" : "bg-white")}></div>
                        <span>{toast.message}</span>
                    </m.div>
                )}
            </AnimatePresence>
            <ConfirmModal
                isOpen={itemToDelete !== null}
                title={itemToDelete === 'all' ? "Xóa giỏ hàng?" : "Xóa sản phẩm?"}
                message={itemToDelete === 'all'
                    ? "Bạn có chắc chắn muốn xóa toàn bộ sản phẩm trong giỏ hàng không?"
                    : `Bạn có chắc chắn muốn xóa "${cart[itemToDelete]?.product_name}" khỏi giỏ hàng?`}
                type="danger"
                onConfirm={() => {
                    if (itemToDelete === 'all') {
                        setCart([]);
                    } else {
                        setCart(cart.filter((_, i) => i !== itemToDelete));
                    }
                    setItemToDelete(null);
                }}
                onCancel={() => setItemToDelete(null)}
            />
            <MobilePartnerSelector
                isOpen={showPartnerSelector}
                onClose={() => setShowPartnerSelector(false)}
                onSelect={setSelectedPartner}
                selectedPartner={selectedPartner}
                type="Supplier"
            />

            {/* Quantity Input Modal */}
            <Portal>
                <AnimatePresence>
                    {qtyModalProduct && (
                        <m.div
                            key="purchase-qty-modal"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.18 }}
                            onClick={() => setQtyModalProduct(null)}
                            className="fixed inset-0 z-[500000] flex items-center justify-center p-4 bg-slate-950/55 android-webview"
                        >
                            <m.div
                                initial={{ opacity: 0, scale: 0.93, y: 12 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.93, y: 12 }}
                                transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
                                onClick={(e) => e.stopPropagation()}
                                style={{ transform: 'translateZ(0)' }}
                                className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 text-slate-900 dark:text-white will-change-transform"
                            >
                                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
                                    <div className="flex flex-col min-w-0 pr-2">
                                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Nhập số lượng nhập kho</span>
                                        <h3 className="font-extrabold text-sm text-slate-900 dark:text-slate-100 truncate">
                                            {qtyModalProduct.name}
                                        </h3>
                                    </div>
                                    <button
                                        onClick={() => setQtyModalProduct(null)}
                                        className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                <form onSubmit={(e) => {
                                    e.preventDefault();
                                    const val = parseInt(inputQty) || 1;
                                    addToCart(qtyModalProduct, val);
                                    setQtyModalProduct(null);
                                    setSearchTerm('');
                                    searchInputRef.current?.focus();
                                    setTimeout(() => searchInputRef.current?.focus(), 60);
                                }} className="space-y-4">
                                    <div className="flex items-center justify-center gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setInputQty(prev => String(Math.max(1, (parseInt(prev) || 1) - 1)))}
                                            className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-lg text-slate-700 dark:text-slate-200 active:scale-95 transition-transform"
                                        >
                                            -
                                        </button>

                                        <input
                                            autoFocus
                                            type="number"
                                            inputMode="numeric"
                                            value={inputQty}
                                            onFocus={(e) => e.target.select()}
                                            onChange={(e) => setInputQty(e.target.value)}
                                            className="w-28 h-12 text-center text-2xl font-black bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl outline-none text-primary dark:text-emerald-400"
                                        />

                                        <button
                                            type="button"
                                            onClick={() => setInputQty(prev => String((parseInt(prev) || 0) + 1))}
                                            className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-lg text-slate-700 dark:text-slate-200 active:scale-95 transition-transform"
                                        >
                                            +
                                        </button>
                                    </div>

                                    {/* Quick Presets */}
                                    <div className="flex gap-1.5 justify-center flex-wrap">
                                        {[1, 2, 5, 10, 20, 50, 100].map(n => (
                                            <button
                                                key={n}
                                                type="button"
                                                onClick={() => setInputQty(String(n))}
                                                className={cn(
                                                    "py-1.5 px-3 rounded-xl font-bold text-xs border transition-all active:scale-95",
                                                    String(n) === inputQty
                                                        ? "bg-primary dark:bg-emerald-600 text-white border-primary"
                                                        : "bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-transparent"
                                                )}
                                            >
                                                {n}
                                            </button>
                                        ))}
                                    </div>

                                    <button
                                        type="submit"
                                        className="w-full py-3.5 bg-primary dark:bg-emerald-600 text-white font-extrabold text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-primary/25 active:scale-98 transition-transform flex items-center justify-center gap-2"
                                    >
                                        <span>Thêm Nhập Kho (Enter)</span>
                                    </button>
                                </form>
                            </m.div>
                        </m.div>
                    )}
                </AnimatePresence>
            </Portal>

            {/* Supplier PO Export Modal (Name/Qty/Spec only, no save) */}
            <PurchaseOrderExportModal
                isOpen={isPOExportModalOpen}
                onClose={() => setIsPOExportModalOpen(false)}
                cart={cart}
                partner={selectedPartner}
                note="Mobile Purchase Order"
                settings={settings}
            />
            </div>
        </div>
    );
}
