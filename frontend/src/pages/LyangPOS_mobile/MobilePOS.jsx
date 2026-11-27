import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import { Search, Plus, Minus, User, X, ChevronRight, ShoppingCart, Trash2, ChevronDown, Printer, Check, PauseCircle, Clock, Gift, Barcode, Edit3, SlidersHorizontal } from '../../components/mobile/SolarIcons';
import { formatNumber, normalizeUOM, removeAccents, formatRelativePurchaseDate } from '../../lib/utils';
import { cn } from '../../lib/utils';
import { useNavigate, useLocation } from 'react-router-dom';
import { useProductData } from '../../queries/useProductData';
import { checkIsAdmin } from '../../lib/auth';
import MobileMenu from '../../components/mobile/MobileMenu';
import MobilePartnerSelector from '../../components/mobile/MobilePartnerSelector';
import MobileBarcodeScannerModal from '../../components/mobile/MobileBarcodeScannerModal';
import ConfirmModal from '../../components/modals/ConfirmModal';
import Portal from '../../components/widgets/Portal';
import { DEFAULT_SETTINGS } from '../../lib/settings';
import { ensureFontLoaded } from '../../lib/googleFonts';
import PrintTemplate from '../../components/panels/PrintTemplate';
import useMobileNative from '../../hooks/useMobileNative';
import MarqueeText from '../../components/widgets/MarqueeText';

export default function MobilePOS() {
    const { triggerHaptic } = useMobileNative();
    const navigate = useNavigate();
    const location = useLocation();
    const isAdmin = useMemo(() => {
        try {
            const u = JSON.parse(sessionStorage.getItem('user') || '{}');
            return checkIsAdmin(u?.role);
        } catch {
            return false;
        }
    }, []);
    const DEFAULT_POS_DISPLAY_PREFS = useMemo(() => ({
        showLastPurchase: true,
        showUnit: true,
        showCostPrice: true,
        showStock: true,
        showIngredient: false,
        showCode: false,
        showMarquee: true,
    }), []);

    const [posDisplayPrefs, setPosDisplayPrefs] = useState(() => {
        try {
            const saved = localStorage.getItem('mobile_pos_display_prefs');
            if (saved) return { ...{
                showLastPurchase: true,
                showUnit: true,
                showCostPrice: true,
                showStock: true,
                showIngredient: false,
                showCode: false,
                showMarquee: true,
            }, ...JSON.parse(saved) };
        } catch {}
        return {
            showLastPurchase: true,
            showUnit: true,
            showCostPrice: true,
            showStock: true,
            showIngredient: false,
            showCode: false,
            showMarquee: true,
        };
    });
    const [isDisplaySettingsOpen, setIsDisplaySettingsOpen] = useState(false);

    useEffect(() => {
        const handleOpenSettings = () => setIsDisplaySettingsOpen(true);
        window.addEventListener('mobile_pos_open_settings', handleOpenSettings);
        return () => window.removeEventListener('mobile_pos_open_settings', handleOpenSettings);
    }, []);

    const toggleDisplayPref = (key) => {
        triggerHaptic('light');
        setPosDisplayPrefs(prev => {
            const next = { ...prev, [key]: !prev[key] };
            try {
                localStorage.setItem('mobile_pos_display_prefs', JSON.stringify(next));
            } catch {}
            return next;
        });
    };
    const [editingOrder, setEditingOrder] = useState(null);
    const [isRecentOrdersOpen, setIsRecentOrdersOpen] = useState(false);
    const [recentOrders, setRecentOrders] = useState([]);
    const [loadingRecentOrders, setLoadingRecentOrders] = useState(false);
    const { data: productsData } = useProductData();
    const [products, setProducts] = useState([]);
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [printData, setPrintData] = useState(null);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [settings, setSettings] = useState(DEFAULT_SETTINGS);
    const [printOptions] = useState(() => {
        const saved = localStorage.getItem("pos_print_options");
        return saved ? JSON.parse(saved) : {
            showOldDebt: false,
            showPayment: false,
            showRemaining: false,
            showCashGiven: true,
            showChange: true
        };
    });

    useEffect(() => {
        const fetchPrintSettings = async () => {
            try {
                const [templatesRes, settingsRes] = await Promise.all([
                    axios.get("/api/print-templates"),
                    axios.get("/api/settings"),
                ]);
                let combinedSettings = { ...DEFAULT_SETTINGS };
                if (settingsRes.data) {
                    combinedSettings = { ...combinedSettings, ...settingsRes.data };
                }
                if (templatesRes.data && templatesRes.data.length > 0) {
                    const activeTemplate = templatesRes.data.find(t => t.is_default) || templatesRes.data[0];
                    if (activeTemplate && activeTemplate.config) {
                        try {
                            const config = typeof activeTemplate.config === 'string'
                                ? JSON.parse(activeTemplate.config)
                                : activeTemplate.config;
                            combinedSettings = { ...combinedSettings, ...config };
                        } catch (e) {
                            console.error("Failed to parse template config", e);
                        }
                    }
                }
                setSettings(combinedSettings);
            } catch (err) {
                console.error("Failed to load mobile print settings", err);
            }
        };
        fetchPrintSettings();
    }, []);

    const [qtyModalProduct, setQtyModalProduct] = useState(null);
    const [inputQty, setInputQty] = useState('1');
    const [inlineQtys, setInlineQtys] = useState({});
    const inlineQtyRefs = useRef({});
    const [editingPriceIdx, setEditingPriceIdx] = useState(null);
    const [editingPriceVal, setEditingPriceVal] = useState('');

    const commitPriceEdit = (idx) => {
        const parsed = Math.max(0, Math.round(Number(String(editingPriceVal).replace(/[^\d.-]/g, '')) || 0));
        setCart(prev => prev.map((it, i) => (i === idx ? { ...it, price: parsed } : it)));
        setEditingPriceIdx(null);
        setEditingPriceVal('');
    };
    const [cart, setCart] = useState(() => {
        const saved = localStorage.getItem('mobile_pos_cart');
        return saved ? JSON.parse(saved) : [];
    });
    const [searchTerm, setSearchTerm] = useState(() => localStorage.getItem('mobile_pos_search') || '');
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [toast, setToast] = useState(null);
    const [selectedCategory, setSelectedCategory] = useState(() => localStorage.getItem('mobile_pos_category') || 'Tất cả');
    const [selectedPartner, setSelectedPartner] = useState(() => {
        const saved = localStorage.getItem('mobile_pos_partner');
        return saved ? JSON.parse(saved) : null;
    });

    // Held Orders State (Matching Android Native HeldOrder feature)
    const [heldOrders, setHeldOrders] = useState(() => {
        const saved = localStorage.getItem('mobile_pos_held_orders');
        return saved ? JSON.parse(saved) : [];
    });
    const [isHoldSheetOpen, setIsHoldSheetOpen] = useState(false);

    useEffect(() => {
        localStorage.setItem('mobile_pos_held_orders', JSON.stringify(heldOrders));
    }, [heldOrders]);

    useEffect(() => {
        localStorage.setItem('mobile_pos_cart', JSON.stringify(cart));
        localStorage.setItem('pos_cart', JSON.stringify(cart));
        if (selectedPartner) {
            localStorage.setItem('pos_partner_name', selectedPartner.name || 'Khách lẻ');
        }
        window.dispatchEvent(new CustomEvent('pos_cart_updated', {
            detail: { cart: cart, partner_name: selectedPartner?.name || 'Khách lẻ' }
        }));
    }, [cart, selectedPartner]);

    // Live POS Terminal Mirror Heartbeat Broadcasting
    useEffect(() => {
        let terminalId = localStorage.getItem('mobile_pos_terminal_id');
        if (!terminalId) {
            terminalId = `MobilePOS-${Math.floor(100 + Math.random() * 900)}`;
            localStorage.setItem('mobile_pos_terminal_id', terminalId);
        }

        const user = JSON.parse(sessionStorage.getItem('user') || '{}');

        const broadcastMobileState = async () => {
            try {
                const totalItems = cart.reduce((acc, i) => acc + (Number(i.quantity) || 1), 0);
                const totalAmt = cart.reduce((acc, i) => acc + (Number(i.quantity) || 1) * Number(i.sale_price || i.price || 0), 0);

                await axios.post('/api/pos/terminal-state', {
                    terminal_id: terminalId,
                    terminal_name: `Máy POS Di Động (${user.full_name || user.username || terminalId})`,
                    user_name: user.full_name || user.username || 'Thu ngân mobile',
                    cart: cart,
                    partner_name: selectedPartner?.name || 'Khách lẻ',
                    total_items: totalItems,
                    total_amount: totalAmt,
                    status: 'active',
                    current_page: 'MobilePOS'
                });
            } catch (e) {
                // silent
            }
        };

        broadcastMobileState();
        const interval = setInterval(broadcastMobileState, 2500);
        return () => clearInterval(interval);
    }, [cart, selectedPartner]);

    const packingChannelRef = useRef(null);
    useEffect(() => {
        packingChannelRef.current = new BroadcastChannel('packing_channel');
        return () => packingChannelRef.current?.close();
    }, []);

    useEffect(() => {
        localStorage.setItem('mobile_pos_search', searchTerm);
    }, [searchTerm]);

    useEffect(() => {
        localStorage.setItem('mobile_pos_category', selectedCategory);
    }, [selectedCategory]);

    useEffect(() => {
        localStorage.setItem('mobile_pos_partner', JSON.stringify(selectedPartner));
    }, [selectedPartner]);
    const [showPartnerSelector, setShowPartnerSelector] = useState(false);

    const searchInputRef = useRef(null);

    useEffect(() => {
        if (productsData) setProducts(productsData);
    }, [productsData]);

    const [isCartExpanded, setIsCartExpanded] = useState(false);
    const [todaySalesMap, setTodaySalesMap] = useState({});

    const fetchTodaySales = useCallback(async () => {
        try {
            const todayStr = new Date().toISOString().split('T')[0];
            const res = await axios.get(`/api/reports/product-sales?start_date=${todayStr}&limit=500`);
            if (res.data && Array.isArray(res.data)) {
                const salesMap = {};
                res.data.forEach(item => {
                    if (item.product_id) salesMap[item.product_id] = item.qty || 0;
                });
                setTodaySalesMap(salesMap);
            }
        } catch (err) {
            console.error("Failed to fetch today sales", err);
        }
    }, []);

    useEffect(() => {
        fetchTodaySales();
    }, [fetchTodaySales]);

    const [paymentMethod, setPaymentMethod] = useState('Cash');
    const [bankAccounts, setBankAccounts] = useState([]);
    const [selectedBankAccountId, setSelectedBankAccountId] = useState('');
    const [customPrices, setCustomPrices] = useState({});
    const [partnerPurchases, setPartnerPurchases] = useState({});

    useEffect(() => {
        if (selectedPartner?.id) {
            axios.get(`/api/custom-prices/${selectedPartner.id}`)
                .then(res => setCustomPrices(res.data))
                .catch(err => console.error(err));
            axios.get(`/api/partners/${selectedPartner.id}/last-purchases`)
                .then(res => setPartnerPurchases(res.data || {}))
                .catch(err => console.error(err));
        } else {
            setCustomPrices({});
            setPartnerPurchases({});
        }
    }, [selectedPartner]);

    useEffect(() => {
        if (paymentMethod === 'Bank') {
            axios.get('/api/bank-accounts').then(res => {
                setBankAccounts(res.data);
                if (res.data.length > 0) setSelectedBankAccountId(res.data[0].id);
            });
        }
    }, [paymentMethod]);

    const getProductCategory = useCallback((p) => {
        const raw = (p?.category_name || p?.category || '').trim();
        return raw || 'Khác';
    }, []);

    const categories = useMemo(() => {
        if (!products) return ['Tất cả'];
        const cats = new Set(products.map(getProductCategory).filter(Boolean));
        const sorted = Array.from(cats).sort((a, b) => {
            if (a === 'Khác') return 1;
            if (b === 'Khác') return -1;
            return a.localeCompare(b, 'vi', { sensitivity: 'base' });
        });
        return ['Tất cả', ...sorted];
    }, [products, getProductCategory]);

    const filteredProducts = useMemo(() => {
        let res = products;
        if (!searchTerm) {
            if (selectedCategory && selectedCategory !== 'Tất cả') {
                res = res.filter(p => getProductCategory(p) === selectedCategory);
            }
            return [...res].sort((a, b) => {
                const qtyA = todaySalesMap[a.id] || 0;
                const qtyB = todaySalesMap[b.id] || 0;
                if (qtyB !== qtyA) return qtyB - qtyA;
                const aName = (a.name || "").toLowerCase();
                const bName = (b.name || "").toLowerCase();
                return aName.localeCompare(bName, "vi", { sensitivity: "base" });
            }).slice(0, 15);
        }
        
        if (selectedCategory && selectedCategory !== 'Tất cả') {
            res = res.filter(p => getProductCategory(p) === selectedCategory);
        }
        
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
        return res;
    }, [products, searchTerm, selectedCategory, todaySalesMap, getProductCategory]);

    const [displayLimit, setDisplayLimit] = useState(25);

    useEffect(() => {
        setDisplayLimit(25);
    }, [searchTerm, selectedCategory]);

    const paginatedProducts = useMemo(() => {
        return filteredProducts.slice(0, displayLimit);
    }, [filteredProducts, displayLimit]);

    const addToCart = (product, qty = 1) => {
        const addQty = Math.max(1, parseInt(qty) || 1);
        triggerHaptic('light');
        const appliedPrice = customPrices[product.id] !== undefined ? customPrices[product.id] : product.sale_price;
        const existingIdx = cart.findIndex(i => i.product_id === product.id && i.price === appliedPrice);
        if (existingIdx > -1) {
            setCart(prev => prev.map((item, idx) =>
                idx === existingIdx ? { ...item, quantity: item.quantity + addQty } : item
            ));
        } else {
            const newItem = {
                product_id: product.id,
                product_name: product.name,
                price: appliedPrice,
                quantity: addQty,
                unit: product.unit
            };
            setCart(prev => [...prev, newItem]);
        }
        setToast({ message: `Đã thêm (${addQty}) ${product.name}`, type: 'success' });
        setTimeout(() => setToast(null), 1200);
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

    const toggleGiftItem = (idx) => {
        triggerHaptic('medium');
        const newCart = [...cart];
        if (newCart[idx].price === 0) {
            const prod = products.find(p => p.id === newCart[idx].product_id);
            newCart[idx].price = prod ? prod.sale_price : 0;
        } else {
            newCart[idx].price = 0;
        }
        setCart(newCart);
    };

    const handleHoldOrder = () => {
        if (cart.length === 0) return;
        triggerHaptic('medium');
        const newHold = {
            id: Date.now().toString(),
            date: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
            cart: [...cart],
            partner: selectedPartner,
            paymentMethod,
            totalAmount: cart.reduce((sum, i) => sum + (i.price * i.quantity), 0)
        };
        setHeldOrders(prev => [newHold, ...prev]);
        setCart([]);
        setSelectedPartner(null);
        setIsCartExpanded(false);
        setToast({ message: 'Đã hoãn đơn thành công!', type: 'success' });
        setTimeout(() => setToast(null), 1500);
    };

    const handleRestoreHold = (hold) => {
        triggerHaptic('light');
        setCart(hold.cart);
        setSelectedPartner(hold.partner);
        setPaymentMethod(hold.paymentMethod || 'Cash');
        setHeldOrders(prev => prev.filter(h => h.id !== hold.id));
        setIsHoldSheetOpen(false);
        setIsCartExpanded(true);
    };

    const totalAmount = useMemo(() => cart.reduce((sum, i) => sum + (i.price * i.quantity), 0), [cart]);

    // Load a historical Sale order into the cart for editing
    const loadOrderForEdit = useCallback(async (orderInput) => {
        if (!orderInput?.id) return;
        triggerHaptic('medium');
        try {
            let fullOrder = orderInput;
            if (!Array.isArray(orderInput.details) || orderInput.details.length === 0) {
                const res = await axios.get(`/api/orders/${orderInput.id}`);
                fullOrder = res.data || orderInput;
            }
            const mappedCart = (fullOrder.details || []).map(d => ({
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
                setSelectedPartner({ id: fullOrder.partner_id, name: fullOrder.partner_name || 'Khách hàng' });
            } else {
                setSelectedPartner(null);
            }
            setPaymentMethod(fullOrder.payment_method || 'Cash');
            if (fullOrder.bank_account_id) {
                setSelectedBankAccountId(fullOrder.bank_account_id);
            }
            setEditingOrder({
                id: fullOrder.id,
                display_id: fullOrder.display_id || fullOrder.id,
                note: fullOrder.note || ''
            });
            setIsRecentOrdersOpen(false);
            setIsCartExpanded(true);
            setToast({ message: `Đã nạp đơn #${fullOrder.display_id || fullOrder.id} để sửa`, type: 'success' });
            setTimeout(() => setToast(null), 1800);
        } catch (err) {
            console.error('Failed to load order for edit:', err);
            setToast({ message: 'Không thể nạp đơn lịch sử', type: 'error' });
            setTimeout(() => setToast(null), 1800);
        }
    }, [triggerHaptic]);

    // Auto-load order when navigated from MobileHistory with state.editOrder
    useEffect(() => {
        if (location.state?.editOrder) {
            const target = location.state.editOrder;
            navigate(location.pathname, { replace: true, state: {} });
            loadOrderForEdit(target);
        }
    }, [location.state, location.pathname, navigate, loadOrderForEdit]);

    const openRecentOrdersSheet = async () => {
        triggerHaptic('light');
        setIsRecentOrdersOpen(true);
        setLoadingRecentOrders(true);
        try {
            const res = await axios.get('/api/orders?type=Sale&limit=25&page=1');
            const list = (res.data.items || res.data || []).filter(
                o => o.display_id !== 'NODAU' && o.display_id !== '#NODAU'
            );
            setRecentOrders(list);
        } catch (err) {
            console.error('Failed to fetch recent orders:', err);
        } finally {
            setLoadingRecentOrders(false);
        }
    };

    const handleCancelEdit = () => {
        triggerHaptic('light');
        setEditingOrder(null);
        setCart([]);
        setSelectedPartner(null);
        setPaymentMethod('Cash');
        setToast({ message: 'Đã hủy chế độ sửa đơn', type: 'info' });
        setTimeout(() => setToast(null), 1500);
    };

    const handleCheckout = async () => {
        if (cart.length === 0) return;
        triggerHaptic('success');
        try {
            const orderData = {
                partner_id: selectedPartner ? selectedPartner.id : null,
                type: 'Sale',
                payment_method: paymentMethod,
                bank_account_id: paymentMethod === 'Bank' ? selectedBankAccountId : null,
                details: cart.map(item => ({
                    product_id: item.product_id,
                    product_name: item.product_name,
                    quantity: item.quantity,
                    price: item.price
                })),
                note: editingOrder ? (editingOrder.note || 'Mobile POS Order') : 'Mobile POS Order',
                amount_paid: paymentMethod === 'Debt' ? 0 : totalAmount,
                created_by: JSON.parse(sessionStorage.getItem('user') || '{}').name || JSON.parse(sessionStorage.getItem('user') || '{}').username || 'Unknown'
            };
            const isEditing = Boolean(editingOrder?.id);
            const res = isEditing
                ? await axios.put(`/api/orders/${editingOrder.id}`, orderData)
                : await axios.post('/api/orders', orderData);
            
            if (packingChannelRef.current) {
                const payload = {
                    type: 'NEW_ORDER',
                    orders: [{
                        id: res.data.display_id || res.data.id || 'MOBILE',
                        customer_name: selectedPartner?.name || 'Khách lẻ',
                        timestamp: new Date().toLocaleTimeString(),
                        items: cart.map(i => ({ name: i.product_name, quantity: i.quantity })),
                        note: orderData.note
                    }]
                };
                packingChannelRef.current.postMessage(payload);
                axios.post('/api/packing/sync', payload).catch(console.error);
            }

            if (selectedPartner?.id) {
                const customPriceItems = cart.filter(i => i.product_id).map(i => ({
                    product_id: i.product_id,
                    price: i.price
                }));
                if (customPriceItems.length > 0) {
                    axios.post("/api/custom-prices/bulk", {
                        partner_id: selectedPartner.id,
                        prices: customPriceItems
                    }).catch(console.error);
                }
            }

            try {
                const bc = new BroadcastChannel('pos_data_sync');
                bc.postMessage({ type: 'ORDER_CREATED' });
                bc.close();
            } catch (e) {}

            setPrintData(res.data);
            setCart([]);
            setSelectedPartner(null);
            setEditingOrder(null);
            setIsCartExpanded(false);
            setShowSuccessModal(true);
            if (isEditing) {
                setToast({ message: `Đã cập nhật đơn #${res.data.display_id || editingOrder.display_id}`, type: 'success' });
                setTimeout(() => setToast(null), 2000);
            }
        } catch (err) {
            setToast({ message: editingOrder ? 'Lỗi cập nhật đơn hàng' : 'Lỗi thanh toán đơn', type: 'error' });
        } finally {
            fetchTodaySales();
        }
    };

    const handleBarcodeScanResult = useCallback((code) => {
        if (!code) return;
        triggerHaptic('success');
        const cleanCode = code.trim();
        const exactMatch = products.find(p => 
            (p.code && p.code.toLowerCase() === cleanCode.toLowerCase()) || 
            (p.sku && p.sku.toLowerCase() === cleanCode.toLowerCase())
        );
        if (exactMatch) {
            addToCart(exactMatch);
            setToast({ message: `Đã thêm: ${exactMatch.name}`, type: 'success' });
            setTimeout(() => setToast(null), 2000);
        } else {
            setSearchTerm(cleanCode);
            setToast({ message: `Mã vạch: ${cleanCode}`, type: 'info' });
            setTimeout(() => setToast(null), 2000);
        }
    }, [products, triggerHaptic, addToCart]);

    return (
        <div className="flex flex-col space-y-2.5 px-3.5 pt-1 pb-24 no-print font-sans">
            <MobileMenu isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />
            <MobileBarcodeScannerModal 
                isOpen={isScannerOpen} 
                onClose={() => setIsScannerOpen(false)} 
                onScan={handleBarcodeScanResult} 
            />

            {/* Editing Order Banner */}
            {editingOrder && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-300/80 dark:border-amber-700/60 rounded-2xl shadow-xs">
                    <div className="flex items-center gap-2 min-w-0">
                        <Edit3 size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="text-xs font-extrabold text-amber-800 dark:text-amber-300 truncate">
                            Đang sửa đơn #{editingOrder.display_id}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-extrabold uppercase tracking-wider shrink-0 active:scale-95 transition-transform"
                    >
                        Hủy sửa
                    </button>
                </div>
            )}

            {/* Android POS Top Partner Selection Card (distinct warm-botanical tint) */}
            <div 
                onClick={() => {
                    triggerHaptic('light');
                    setShowPartnerSelector(true);
                }}
                className="flex items-center justify-between px-3.5 py-2.5 bg-emerald-50/80 dark:bg-emerald-950/35 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 cursor-pointer android-touchable"
            >
                <div className="flex items-center gap-2.5 truncate">
                    <div className="p-2 rounded-xl bg-primary dark:bg-emerald-600 text-white shrink-0">
                        <User size={18} />
                    </div>
                    <div className="flex flex-col truncate">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-700/75 dark:text-emerald-300/75">Khách hàng</span>
                        <span className="text-sm font-extrabold text-emerald-950 dark:text-emerald-50 truncate">
                            {selectedPartner ? selectedPartner.name : 'Khách lẻ'}
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            openRecentOrdersSheet();
                        }}
                        title="Nạp đơn cũ vào giỏ để sửa"
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 font-bold text-xs border border-amber-200/80 dark:border-amber-800/60 active:scale-95 transition-transform"
                    >
                        <Clock size={14} />
                        <span>Sửa đơn</span>
                    </button>
                    {heldOrders.length > 0 && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                triggerHaptic('medium');
                                setIsHoldSheetOpen(true);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/80 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 font-bold text-xs border border-amber-200/60 dark:border-amber-900/40"
                        >
                            <PauseCircle size={14} />
                            <span>({heldOrders.length})</span>
                        </button>
                    )}
                    <ChevronRight size={18} className="text-emerald-600/60 dark:text-emerald-400/60" />
                </div>
            </div>

            {/* Sticky Search Input Bar & Categories (stays pinned when scrolling) */}
            <div className="sticky top-0 z-30 -mx-3.5 px-3.5 pt-1 pb-1.5 bg-[#f6f7f5]/95 dark:bg-black/95 backdrop-blur-md">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-2">
                <div className="relative flex items-center">
                    <Search className="absolute left-3.5 text-slate-400" size={18} />
                    <input
                        ref={searchInputRef}
                        className="w-full bg-[#f6f7f5] dark:bg-slate-800/80 rounded-xl py-2.5 pl-10 pr-24 outline-none font-semibold text-sm text-slate-900 dark:text-white placeholder:text-slate-400 transition-all"
                        placeholder="Tìm tên, hoạt chất hoặc mã SP..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                    <div className="absolute right-2 flex items-center gap-1">
                        {searchTerm ? (
                            <button 
                                className="text-slate-400 p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700" 
                                onClick={() => setSearchTerm('')}
                            >
                                <X size={16} />
                            </button>
                        ) : null}
                        <button
                            onClick={() => {
                                triggerHaptic('medium');
                                if (window.AndroidBridge?.scanBarcode) {
                                    window.AndroidBridge.scanBarcode();
                                } else {
                                    setIsScannerOpen(true);
                                }
                            }}
                            className="flex items-center gap-1 px-2.5 py-1.5 bg-primary/10 text-primary dark:bg-emerald-500/20 dark:text-emerald-400 rounded-lg hover:bg-primary/20 active:scale-95 transition-all font-bold text-xs android-touchable shrink-0"
                            title="Quét mã vạch"
                        >
                            <Barcode size={16} />
                            <span>Quét</span>
                        </button>
                    </div>
                </div>

                {/* Categories Tab Bar Slider */}
                <div className="flex overflow-x-auto no-scrollbar gap-2 pt-2.5 pb-1 px-1">
                    {categories.map(cat => (
                        <button
                            key={cat}
                            onClick={() => {
                                triggerHaptic('light');
                                setSelectedCategory(cat);
                            }}
                            className={cn(
                                "whitespace-nowrap px-4 py-2 rounded-xl text-xs font-bold transition-all android-touchable",
                                selectedCategory === cat || (!selectedCategory && cat === 'Tất cả')
                                    ? "bg-primary text-white shadow-md shadow-primary/20 dark:bg-emerald-600 dark:shadow-emerald-900/30"
                                    : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                            )}
                        >
                            {cat}
                        </button>
                    ))}
                </div>
                </div>
            </div>

            {/* Product Cards List */}
            <div className="flex flex-col gap-2.5">
                {paginatedProducts.map(p => {
                    const cartItem = cart.find(item => item.product_id === p.id);
                    const quantityInCart = cartItem ? cartItem.quantity : 0;
                    const rowQtyVal = inlineQtys[p.id] ?? '';
                    const lastPurchase = partnerPurchases[p.id];
                    const lastPurchaseLabel = lastPurchase?.last_date
                        ? formatRelativePurchaseDate(lastPurchase.last_date)
                        : '';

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
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            onClick={() => {
                                const el = inlineQtyRefs.current[p.id];
                                if (el) {
                                    el.focus();
                                    el.select();
                                }
                            }}
                            className={cn(
                                "bg-white dark:bg-slate-900 rounded-2xl p-3 shadow-sm border transition-all cursor-pointer flex items-center justify-between gap-2 min-h-[80px] relative overflow-hidden",
                                quantityInCart > 0
                                    ? "border-primary dark:border-emerald-500 bg-primary/5 dark:bg-emerald-950/20"
                                    : "border-slate-200/90 dark:border-slate-800 hover:border-primary/50"
                            )}
                        >
                            <div className="flex-1 min-w-0 pr-1">
                                {posDisplayPrefs.showMarquee ? (
                                    <MarqueeText
                                        text={p.name}
                                        active={true}
                                        className="font-bold text-sm text-slate-900 dark:text-slate-100 leading-snug mb-0.5"
                                    />
                                ) : (
                                    <div className="font-bold text-sm text-slate-900 dark:text-slate-100 leading-snug mb-0.5 truncate">
                                        {p.name}
                                    </div>
                                )}
                                {p.active_ingredient && (posDisplayPrefs.showIngredient || searchTerm.trim()) && (
                                    <div className="text-[10.5px] font-semibold text-teal-700 dark:text-teal-300 truncate mb-1">
                                        HC: {p.active_ingredient}
                                    </div>
                                )}
                                <div className="flex items-center gap-1.5 flex-wrap text-xs">
                                    <span className="font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                        {formatNumber(Math.round(Number(customPrices[p.id] ?? p.sale_price) || 0))}đ
                                        {posDisplayPrefs.showUnit ? `/${normalizeUOM(p.unit)}` : ''}
                                    </span>
                                    {isAdmin && posDisplayPrefs.showCostPrice && (
                                        <span className="font-bold px-1.5 py-0.5 rounded-md text-[10.5px] bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 tabular-nums">
                                            Vốn: {formatNumber(Math.round(Number(p.cost_price) || 0))}đ
                                        </span>
                                    )}
                                    {posDisplayPrefs.showStock && (
                                        <span className={cn(
                                            "font-semibold px-1.5 py-0.5 rounded-md text-[10.5px] tabular-nums",
                                            (p.current_stock || 0) <= 0
                                                ? "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400"
                                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                        )}>
                                            Tồn: {p.current_stock || 0}
                                        </span>
                                    )}
                                    {posDisplayPrefs.showCode && (p.code || p.sku) && (
                                        <span className="font-semibold px-1.5 py-0.5 rounded-md text-[10.5px] bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                                            Mã: {p.code || p.sku}
                                        </span>
                                    )}
                                    {posDisplayPrefs.showLastPurchase && lastPurchaseLabel && (
                                        <span className="font-bold px-1.5 py-0.5 rounded-md text-[10.5px] bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                                            Mua: {lastPurchaseLabel}
                                        </span>
                                    )}
                                    {quantityInCart > 0 && (
                                        <span className="font-extrabold px-1.5 py-0.5 rounded-md text-[10.5px] bg-primary text-white dark:bg-emerald-600">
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
                                    className="w-14 h-10 text-center text-base font-black bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-primary dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 rounded-xl outline-none text-slate-900 dark:text-white placeholder:text-slate-400 transition-colors"
                                />
                                <button
                                    type="submit"
                                    aria-label="Thêm vào giỏ"
                                    className="w-10 h-10 bg-primary dark:bg-emerald-600 text-white rounded-xl flex items-center justify-center shadow-sm shadow-primary/25 active:scale-90 transition-transform shrink-0"
                                >
                                    <Plus size={18} strokeWidth={2.75} />
                                </button>
                            </form>
                        </m.div>
                    );
                })}

                {/* Progressive Pagination Load More Button */}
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

            {/* Floating Cart Pill at the bottom edge of viewport */}
            <AnimatePresence>
                {cart.length > 0 && (
                    <m.div
                        initial={{ y: 80, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 80, opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        className="fixed bottom-4 left-3 right-3 max-w-md mx-auto z-40"
                    >
                        <div
                            onClick={() => {
                                triggerHaptic('medium');
                                setIsCartExpanded(true);
                            }}
                            className={cn(
                                "rounded-[22px] p-2.5 pl-3 flex items-center justify-between cursor-pointer relative overflow-hidden active:scale-[0.985] transition-transform android-touchable text-white ring-1 ring-white/15",
                                editingOrder
                                    ? "bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 shadow-[0_14px_32px_-8px_rgba(217,119,6,0.55)]"
                                    : "bg-gradient-to-r from-[#1f3b11] via-[#2b4f18] to-[#3a6823] dark:from-[#0f291a] dark:via-[#163a25] dark:to-[#1d4c31] shadow-[0_14px_34px_-8px_rgba(45,80,22,0.55)]"
                            )}
                        >
                            {/* Subtle glass sheen */}
                            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent pointer-events-none" />

                            <div className="flex items-center gap-3 min-w-0">
                                <div className="relative w-11 h-11 rounded-2xl bg-white/14 backdrop-blur-md border border-white/15 flex items-center justify-center shrink-0">
                                    <ShoppingCart size={20} className="text-white" strokeWidth={2.2} />
                                    <span className="absolute -top-1.5 -right-1.5 bg-[#f0c27b] text-[#1f3b11] font-black text-[10px] min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center shadow-sm ring-2 ring-[#234212]">
                                        {cart.reduce((sum, item) => sum + item.quantity, 0)}
                                    </span>
                                </div>
                                <div className="flex flex-col min-w-0">
                                    <span className="text-[11px] text-white/75 font-semibold truncate">
                                        {editingOrder ? `Đang sửa #${editingOrder.display_id}` : `Giỏ hàng • ${cart.length} món`}
                                    </span>
                                    <span className="font-black text-lg leading-tight text-white tabular-nums tracking-tight">
                                        {formatNumber(Math.round(totalAmount))}đ
                                    </span>
                                </div>
                            </div>

                            <button
                                type="button"
                                className={cn(
                                    "flex items-center gap-1 bg-white px-4 py-2.5 rounded-2xl font-black text-xs shadow-sm shrink-0",
                                    editingOrder ? "text-amber-700" : "text-[#234212]"
                                )}
                            >
                                <span>{editingOrder ? 'Cập nhật' : 'Thanh toán'}</span>
                                <ChevronRight size={15} strokeWidth={2.75} />
                            </button>
                        </div>
                    </m.div>
                )}
            </AnimatePresence>

            {/* Expanded Full Cart Sheet Drawer */}
            <AnimatePresence>
                {isCartExpanded && (
                    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/70 backdrop-blur-sm android-webview">
                        <m.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 350 }}
                            className="bg-white dark:bg-slate-900 rounded-t-[28px] max-h-[88dvh] flex flex-col overflow-hidden border-t border-slate-200 dark:border-slate-800 shadow-2xl safe-area-pb"
                        >
                            {/* Drawer Header */}
                            <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary dark:text-emerald-400 flex items-center justify-center font-bold">
                                        {cart.length}
                                    </div>
                                    <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">Chi tiết giỏ hàng</h3>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={handleHoldOrder}
                                        className="text-xs font-semibold text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400 px-3 py-1.5 rounded-xl flex items-center gap-1 border border-amber-200/60 dark:border-amber-900/40"
                                    >
                                        <PauseCircle size={14} />
                                        Hoãn đơn
                                    </button>
                                    <button
                                        onClick={() => setIsCartExpanded(false)}
                                        className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
                                    >
                                        <X size={20} />
                                    </button>
                                </div>
                            </div>

                            {/* Cart Items Scroll List */}
                            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                                {cart.map((item, idx) => (
                                    <div key={idx} className="relative overflow-hidden rounded-2xl group">
                                        {/* Swipe Left Delete Background Action */}
                                        <div className="absolute inset-y-0 right-0 w-28 bg-rose-600 rounded-2xl flex items-center justify-end pr-4 text-white font-extrabold text-xs gap-1 shadow-inner">
                                            <Trash2 size={18} />
                                            <span>XÓA</span>
                                        </div>

                                        {/* Touch Draggable Cart Item Card */}
                                        <m.div
                                            drag="x"
                                            dragConstraints={{ left: -85, right: 0 }}
                                            dragElastic={0.1}
                                            onDragEnd={(e, info) => {
                                                if (info.offset.x < -60 || info.velocity.x < -250) {
                                                    triggerHaptic('medium');
                                                    setCart(prev => prev.filter((_, i) => i !== idx));
                                                    setToast({ message: 'Đã xóa sản phẩm khỏi giỏ', type: 'info' });
                                                    setTimeout(() => setToast(null), 1200);
                                                }
                                            }}
                                            className="bg-slate-50 dark:bg-slate-800/90 p-3.5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between gap-3 relative z-10 touch-pan-y"
                                        >
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                                                        {item.product_name || item.name}
                                                    </h4>
                                                    {item.price === 0 && (
                                                        <span className="text-[10px] font-bold text-rose-500 bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded">Tặng</span>
                                                    )}
                                                    {posDisplayPrefs.showLastPurchase && partnerPurchases && partnerPurchases[item.product_id || item.id] && (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-600 dark:bg-indigo-600 text-white border border-indigo-700 dark:border-indigo-500 text-[10.5px] font-black shadow-xs animate-in fade-in zoom-in-90 duration-200 transition-all hover:scale-105" title={`Giá mua gần nhất: ${formatNumber(partnerPurchases[item.product_id || item.id].last_price)}đ`}>
                                                            <Clock size={10} className="shrink-0 text-white" />
                                                            Đã mua: {formatRelativePurchaseDate(partnerPurchases[item.product_id || item.id].last_date)}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-1.5 flex-wrap mt-1" onClick={(e) => e.stopPropagation()}>
                                                    {editingPriceIdx === idx ? (
                                                        <form
                                                            onSubmit={(e) => {
                                                                e.preventDefault();
                                                                commitPriceEdit(idx);
                                                            }}
                                                            className="inline-flex items-center gap-1"
                                                        >
                                                            <input
                                                                autoFocus
                                                                type="number"
                                                                inputMode="numeric"
                                                                min="0"
                                                                value={editingPriceVal}
                                                                onFocus={(e) => e.target.select()}
                                                                onChange={(e) => setEditingPriceVal(e.target.value)}
                                                                onBlur={() => commitPriceEdit(idx)}
                                                                className="w-24 h-7 px-2 rounded-lg bg-white dark:bg-slate-900 border border-primary dark:border-emerald-500 text-base font-black text-slate-900 dark:text-white outline-none tabular-nums"
                                                            />
                                                            <button
                                                                type="submit"
                                                                onMouseDown={(e) => e.preventDefault()}
                                                                className="w-7 h-7 rounded-lg bg-primary dark:bg-emerald-600 text-white flex items-center justify-center shrink-0"
                                                                aria-label="Lưu giá"
                                                            >
                                                                <Check size={14} strokeWidth={3} />
                                                            </button>
                                                        </form>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                triggerHaptic('light');
                                                                setEditingPriceIdx(idx);
                                                                setEditingPriceVal(String(Math.round(Number(item.price) || 0)));
                                                            }}
                                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 text-xs font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums active:scale-95 transition-transform"
                                                            title="Chạm để sửa đơn giá"
                                                        >
                                                            <span>{formatNumber(Math.round(Number(item.price) || 0))}đ</span>
                                                            <Edit3 size={11} className="opacity-70" />
                                                        </button>
                                                    )}
                                                    <span className="text-xs font-semibold text-slate-400 tabular-nums">
                                                        × {item.quantity} = <strong className="text-slate-800 dark:text-slate-100">{formatNumber(Math.round((Number(item.price) || 0) * (Number(item.quantity) || 0)))}đ</strong>
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 shrink-0">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        toggleGiftItem(idx);
                                                    }}
                                                    className={cn(
                                                        "p-1.5 rounded-lg text-xs font-semibold border transition-colors",
                                                        item.price === 0
                                                            ? "bg-rose-500 text-white border-rose-500"
                                                            : "bg-slate-200/60 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border-transparent"
                                                    )}
                                                    title="Đổi thành hàng tặng 0đ"
                                                >
                                                    <Gift size={15} />
                                                </button>

                                                {/* Stepper Buttons */}
                                                <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-1" onClick={e => e.stopPropagation()}>
                                                    <button
                                                        onClick={() => updateQuantity(idx, -1)}
                                                        className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-transform"
                                                    >
                                                        <Minus size={15} />
                                                    </button>
                                                    <span className="w-7 text-center font-bold text-xs text-slate-900 dark:text-white">
                                                        {item.quantity}
                                                    </span>
                                                    <button
                                                        onClick={() => updateQuantity(idx, 1)}
                                                        className="w-7 h-7 rounded-lg flex items-center justify-center text-primary dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-transform"
                                                    >
                                                        <Plus size={15} />
                                                    </button>
                                                </div>

                                                {/* Delete Button */}
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        triggerHaptic('medium');
                                                        setCart(prev => prev.filter((_, i) => i !== idx));
                                                        setToast({ message: 'Đã xóa sản phẩm', type: 'info' });
                                                        setTimeout(() => setToast(null), 1200);
                                                    }}
                                                    className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors ml-0.5"
                                                    title="Xóa khỏi giỏ"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </m.div>
                                    </div>
                                ))}
                            </div>

                            {/* Payment Method Selector & Checkout Summary */}
                            <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 space-y-3 bg-slate-50/50 dark:bg-slate-900/50">
                                <div className="flex gap-2">
                                    {[
                                        { id: 'Cash', label: 'Tiền mặt' },
                                        { id: 'Bank', label: 'Chuyển khoản' },
                                        { id: 'Debt', label: 'Ghi nợ' }
                                    ].map(m => (
                                        <button
                                            key={m.id}
                                            onClick={() => {
                                                triggerHaptic('light');
                                                setPaymentMethod(m.id);
                                            }}
                                            className={cn(
                                                "flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition-all border android-touchable",
                                                paymentMethod === m.id
                                                    ? "bg-primary text-white border-primary shadow-sm dark:bg-emerald-600 dark:border-emerald-500"
                                                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                            )}
                                        >
                                            {m.label}
                                        </button>
                                    ))}
                                </div>

                                {paymentMethod === 'Bank' && bankAccounts.length > 0 && (
                                    <select
                                        value={selectedBankAccountId}
                                        onChange={(e) => setSelectedBankAccountId(e.target.value)}
                                        className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold outline-none text-slate-800 dark:text-slate-100"
                                    >
                                        {bankAccounts.map(b => (
                                            <option key={b.id} value={b.id}>{b.bank_name} - {b.account_number}</option>
                                        ))}
                                    </select>
                                )}

                                <div className="flex items-center justify-between pt-1">
                                    <span className="text-sm font-semibold text-slate-500">Tổng thanh toán:</span>
                                    <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                                        {formatNumber(totalAmount)}đ
                                    </span>
                                </div>

                                <button
                                    onClick={handleCheckout}
                                    className={cn(
                                        "w-full py-3.5 text-white rounded-xl font-bold text-sm uppercase tracking-wider shadow-lg active:scale-98 transition-transform",
                                        editingOrder
                                            ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/25"
                                            : "bg-primary dark:bg-emerald-600 shadow-primary/25"
                                    )}
                                >
                                    {editingOrder
                                        ? `Lưu Cập Nhật Đơn #${editingOrder.display_id}`
                                        : 'Xác Nhận Thanh Toán (Lưu Đơn)'}
                                </button>
                            </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>

            {/* POS Display Settings Bottom Sheet */}
            <AnimatePresence>
                {isDisplaySettingsOpen && (
                    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 backdrop-blur-sm android-webview" onClick={() => setIsDisplaySettingsOpen(false)}>
                        <m.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 350 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-[#f6f7f5] dark:bg-black rounded-t-[28px] max-h-[82dvh] flex flex-col overflow-hidden border-t border-slate-200 dark:border-slate-800 shadow-2xl safe-area-pb"
                        >
                            <div className="w-full flex justify-center pt-2.5 pb-1 shrink-0">
                                <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full" />
                            </div>
                            <div className="px-4 py-2.5 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <SlidersHorizontal size={17} className="text-primary dark:text-emerald-400" />
                                    <h3 className="font-extrabold text-sm text-slate-900 dark:text-slate-100">Cài đặt hiển thị POS</h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsDisplaySettingsOpen(false)}
                                    className="p-1.5 rounded-full text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto px-3.5 pb-5 space-y-3">
                                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
                                    {[
                                        { key: 'showLastPurchase', label: 'Ngày đã mua gần nhất', desc: 'Hiện khách đã mua món này ngày nào' },
                                        { key: 'showUnit', label: 'Đơn vị tính (ĐVT)', desc: 'Hiện /Chai, /Gói, /Bao cạnh giá bán' },
                                        ...(isAdmin ? [{ key: 'showCostPrice', label: 'Giá vốn sản phẩm', desc: 'Chỉ hiển thị với tài khoản Admin' }] : []),
                                        { key: 'showStock', label: 'Số lượng tồn kho', desc: 'Hiện nhãn Tồn: ... trên dòng sản phẩm' },
                                        { key: 'showIngredient', label: 'Hoạt chất (luôn hiện)', desc: 'Luôn hiện dòng hoạt chất dưới tên SP' },
                                        { key: 'showCode', label: 'Mã sản phẩm / SKU', desc: 'Hiện mã nội bộ trên dòng sản phẩm' },
                                        { key: 'showMarquee', label: 'Chữ chạy tên dài (Marquee)', desc: 'Tự động lướt tên sản phẩm quá dài' },
                                    ].map(opt => {
                                        const active = Boolean(posDisplayPrefs[opt.key]);
                                        return (
                                            <button
                                                key={opt.key}
                                                type="button"
                                                onClick={() => toggleDisplayPref(opt.key)}
                                                className="w-full flex items-center justify-between gap-3 px-3.5 py-3 text-left active:bg-slate-50 dark:active:bg-slate-800/60 transition-colors"
                                            >
                                                <div className="min-w-0">
                                                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{opt.label}</div>
                                                    <div className="text-[10.5px] text-slate-400 mt-0.5">{opt.desc}</div>
                                                </div>
                                                <div
                                                    className={cn(
                                                        "w-11 h-6 rounded-full p-0.5 transition-colors shrink-0",
                                                        active ? "bg-primary dark:bg-emerald-600" : "bg-slate-200 dark:bg-slate-700"
                                                    )}
                                                >
                                                    <div
                                                        className={cn(
                                                            "w-5 h-5 rounded-full bg-white shadow-xs transition-transform",
                                                            active ? "translate-x-5" : "translate-x-0"
                                                        )}
                                                    />
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        triggerHaptic('light');
                                        setPosDisplayPrefs(DEFAULT_POS_DISPLAY_PREFS);
                                        try { localStorage.setItem('mobile_pos_display_prefs', JSON.stringify(DEFAULT_POS_DISPLAY_PREFS)); } catch {}
                                    }}
                                    className="w-full py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-400 active:scale-98 transition-transform"
                                >
                                    Khôi phục mặc định
                                </button>
                            </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Recent Orders Sheet (Quick Load Historical Order to Edit) */}
            <AnimatePresence>
                {isRecentOrdersOpen && (
                    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/70 backdrop-blur-sm android-webview">
                        <m.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 350 }}
                            className="bg-white dark:bg-slate-900 rounded-t-[28px] max-h-[82dvh] flex flex-col overflow-hidden border-t border-slate-200 dark:border-slate-800 shadow-2xl safe-area-pb"
                        >
                            <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Clock size={18} className="text-amber-500" />
                                    <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">Nạp đơn gần đây để sửa</h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsRecentOrdersOpen(false)}
                                    className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-3 space-y-2">
                                {loadingRecentOrders && (
                                    <div className="text-center py-8 text-xs font-bold text-slate-400 uppercase animate-pulse">
                                        Đang tải đơn gần đây...
                                    </div>
                                )}
                                {!loadingRecentOrders && recentOrders.length === 0 && (
                                    <div className="text-center py-10 text-xs font-semibold text-slate-400">
                                        Chưa có đơn bán hàng nào
                                    </div>
                                )}
                                {!loadingRecentOrders && recentOrders.map(order => (
                                    <button
                                        key={order.id}
                                        type="button"
                                        onClick={() => loadOrderForEdit(order)}
                                        className="w-full text-left p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-3 active:scale-[0.98] transition-transform"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                                                {order.partner_name || 'Khách lẻ'}
                                            </div>
                                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                                                <span className="font-bold text-primary dark:text-emerald-400">#{order.display_id || order.id}</span>
                                                <span>•</span>
                                                <span>{new Date(order.date).toLocaleDateString('vi-VN')} {new Date(order.date).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <div className="font-extrabold text-sm text-emerald-600 dark:text-emerald-400">
                                                {formatNumber(order.total_amount)}đ
                                            </div>
                                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-amber-600 dark:text-amber-400 mt-0.5">
                                                <Edit3 size={11} /> Nạp sửa
                                            </span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Held Orders Bottom Sheet Modal */}
            <AnimatePresence>
                {isHoldSheetOpen && (
                    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/70 backdrop-blur-sm android-webview">
                        <m.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 350 }}
                            className="bg-white dark:bg-slate-900 rounded-t-[28px] max-h-[80dvh] flex flex-col overflow-hidden border-t border-slate-200 dark:border-slate-800 shadow-2xl safe-area-pb"
                        >
                            <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <PauseCircle size={20} className="text-amber-500" />
                                    <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">Danh sách đơn tạm hoãn</h3>
                                </div>
                                <button
                                    onClick={() => setIsHoldSheetOpen(false)}
                                    className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                                {heldOrders.length === 0 ? (
                                    <div className="text-center py-8 text-slate-400 text-sm">Không có đơn hàng hoãn nào</div>
                                ) : (
                                    heldOrders.map((hold) => (
                                        <div
                                            key={hold.id}
                                            className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                                        >
                                            <div>
                                                <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                                                    {hold.partner?.name || 'Khách lẻ'} ({hold.cart.length} món)
                                                </div>
                                                <div className="text-xs text-slate-500 mt-0.5">
                                                    Thời gian: {hold.date} • Tổng: <span className="font-bold text-emerald-600">{formatNumber(hold.totalAmount)}đ</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={() => handleRestoreHold(hold)}
                                                    className="px-3.5 py-2 bg-primary text-white rounded-xl text-xs font-bold shadow-xs"
                                                >
                                                    Mở lại
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        triggerHaptic('warning');
                                                        setHeldOrders(prev => prev.filter(h => h.id !== hold.id));
                                                    }}
                                                    className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Partner Selector Modal */}
            <MobilePartnerSelector
                isOpen={showPartnerSelector}
                onClose={() => setShowPartnerSelector(false)}
                onSelect={setSelectedPartner}
                selectedPartner={selectedPartner}
            />

            {/* Success checkout and Print popup */}
            <AnimatePresence>
                {showSuccessModal && printData && (
                    <m.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 no-print android-webview"
                    >
                        <m.div
                            initial={{ scale: 0.9, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.9, y: 20 }}
                            className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-[24px] p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-center text-center"
                        >
                            <div className="w-16 h-16 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mb-4">
                                <Check size={36} strokeWidth={3} />
                            </div>
                            <h3 className="font-extrabold text-xl text-slate-900 dark:text-slate-100">Thanh toán thành công!</h3>
                            <p className="text-xs font-semibold text-slate-400 mt-1 uppercase tracking-wider">Mã đơn #{printData.display_id || printData.id}</p>

                            <div className="w-full my-5 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-2 text-left text-xs font-medium">
                                <div className="flex justify-between">
                                    <span className="text-slate-400 font-semibold">Khách hàng:</span>
                                    <span className="text-slate-900 dark:text-slate-100 font-bold">{printData.partner_name || 'Khách lẻ'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-400 font-semibold">Phương thức:</span>
                                    <span className="text-slate-900 dark:text-slate-100 font-bold">{printData.payment_method}</span>
                                </div>
                                <div className="flex justify-between text-sm pt-2 border-t border-slate-200 dark:border-slate-700">
                                    <span className="text-slate-500 font-bold">Tổng tiền:</span>
                                    <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">{formatNumber(printData.total_amount)}đ</span>
                                </div>
                            </div>

                            <div className="w-full space-y-2.5">
                                <button
                                    onClick={() => {
                                        triggerHaptic('medium');
                                        setTimeout(async () => {
                                            try {
                                                await ensureFontLoaded(settings?.invoice_font_family, settings?.invoice_custom_font_name);
                                                if (document.fonts && document.fonts.ready) {
                                                    await document.fonts.ready;
                                                }
                                            } catch (e) {}
                                            window.print();
                                        }, 200);
                                    }}
                                    className="w-full bg-primary dark:bg-emerald-600 text-white py-3.5 rounded-xl font-bold uppercase tracking-wider text-xs shadow-md active:scale-98 transition-transform flex items-center justify-center gap-2"
                                >
                                    <Printer size={18} />
                                    <span>In Hóa Đơn</span>
                                </button>
                                <button
                                    onClick={() => {
                                        triggerHaptic('light');
                                        setShowSuccessModal(false);
                                        setPrintData(null);
                                    }}
                                    className="w-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 py-3.5 rounded-xl font-bold uppercase tracking-wider text-xs active:scale-98 transition-transform"
                                >
                                    Tạo Đơn Hàng Mới
                                </button>
                            </div>
                        </m.div>
                    </m.div>
                )}
            </AnimatePresence>

            {/* Quantity Input Modal */}
            <AnimatePresence>
                {qtyModalProduct && (
                    <Portal>
                        <div className="fixed inset-0 z-[500000] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm android-webview">
                            <m.div
                                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                                className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 text-slate-900 dark:text-white"
                            >
                                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
                                    <div className="flex flex-col min-w-0 pr-2">
                                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Nhập số lượng bán</span>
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
                                        {[1, 2, 5, 10, 20, 50].map(n => (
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
                                        <span>Thêm Vào Giỏ (Enter)</span>
                                    </button>
                                </form>
                            </m.div>
                        </div>
                    </Portal>
                )}
            </AnimatePresence>

            {/* Hidden Print Template */}
            {printData && printData.details && printData.details.length > 0 && (
                <div className="only-print">
                    <PrintTemplate
                        data={printData}
                        settings={settings}
                        type="Sale"
                        showOldDebt={printOptions.showOldDebt}
                        showPayment={printOptions.showPayment}
                        showRemaining={printOptions.showRemaining}
                        showCashGiven={printOptions.showCashGiven}
                        showChange={printOptions.showChange}
                    />
                </div>
            )}
        </div>
    );
}
