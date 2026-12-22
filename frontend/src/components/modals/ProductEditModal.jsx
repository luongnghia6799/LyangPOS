import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import { Trash2, X, Plus, Save, Package, Layers, CircleDollarSign, Boxes, ShieldAlert, AlertTriangle, FileText, ReceiptText, TrendingUp, Volume2 } from 'lucide-react';
import { formatNumber, normalizeUOM, cn } from '../../lib/utils';
import Toast from '../widgets/Toast';
import Portal from '../widgets/Portal';
import { BACKDROP_MOTION, MODAL_CARD_MOTION, BACKDROP_STYLE, MODAL_CARD_STYLE } from '../../lib/modalMotion';
import { useQueryClient } from '@tanstack/react-query';
import ActiveIngredientInput from '../forms/ActiveIngredientInput';
import CustomSelect from '../forms/CustomSelect';
import UnitSelect from '../forms/UnitSelect';
import BrandSelect from '../forms/BrandSelect';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const PRIMARY_UNITS_SUGGESTIONS = ['Chai', 'Hộp', 'Viên', 'Gói', 'Tuýp', 'Lọ', 'Bịch', 'Can', 'Ký', 'Cái'];
const SECONDARY_UNITS_SUGGESTIONS = ['Thùng', 'Lốc', 'Két', 'Kiện', 'Bao', 'Hộp', 'Lít'];
const COMMON_UNITS = [...new Set([...PRIMARY_UNITS_SUGGESTIONS, ...SECONDARY_UNITS_SUGGESTIONS])];

const NumberInput = ({ value, onChange, placeholder, className, ...props }) => {
    const [displayVal, setDisplayVal] = useState('');
    useEffect(() => {
        if (value !== undefined && value !== null) {
            setDisplayVal(formatNumber(value));
        }
    }, [value]);
    const handleChange = (e) => {
        const val = e.target.value.replace(/,/g, '');
        if (!isNaN(val)) {
            onChange(val === '' ? 0 : parseFloat(val));
            setDisplayVal(val === '' ? '' : formatNumber(val));
        }
    };
    return (
        <input
            type="text"
            value={displayVal}
            onChange={handleChange}
            placeholder={placeholder}
            className={`input-premium ${className}`}
            autoComplete="off"
            {...props}
        />
    )
}

export default function ProductEditModal({ product, isOpen, onClose, onSave, existingProducts }) {
    const isGlassTheme = useGlassTheme();
    const modalGlassStyle = useCardGlassStyle({ opacityScale: 1.45, includeGlow: false });
    const queryClient = useQueryClient();
    const DEFAULT_PRODUCT = {
        name: '', code: '', unit: 'Cái', secondary_unit: '', multiplier: 1,
        cost_price: 0, sale_price: 0, stock: 0, min_stock: 0, expiry_date: '',
        active_ingredient: '',
        brand: '',
        is_combo: false, is_active: true, combo_items: [],
        category_id: null,
        accounting_price: 0,
        accounting_stock: 0,
        bulk_quantity: '',
        bulk_price: '',
        alias: ''
    };

    const [formData, setFormData] = useState(DEFAULT_PRODUCT);
    const [toast, setToast] = useState(null);
    const [allProducts, setAllProducts] = useState(existingProducts || []);

    useEffect(() => {
        if (existingProducts && existingProducts.length > 0) {
            setAllProducts(existingProducts);
        }
    }, [existingProducts]);

    const [categories, setCategories] = useState([]);
    const [brandsList, setBrandsList] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [accountingEnabled, setAccountingEnabled] = useState(localStorage.getItem('feature_accounting_enabled') !== 'false');
    const [activeTab, setActiveTab] = useState('basic');

    const [dropdownActiveIndex, setDropdownActiveIndex] = useState(-1);
    const dropdownListRef = useRef(null);

    const filteredDropdownProducts = allProducts.filter(p => 
        !p.is_combo && (
            p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
            (p.code && p.code.toLowerCase().includes(searchQuery.toLowerCase()))
        )
    );

    useEffect(() => {
        setDropdownActiveIndex(-1);
    }, [searchQuery]);

    useEffect(() => {
        if (dropdownActiveIndex >= 0 && dropdownListRef.current) {
            const container = dropdownListRef.current;
            const children = container.children;
            if (children && children[dropdownActiveIndex]) {
                const activeChild = children[dropdownActiveIndex];
                const containerTop = container.scrollTop;
                const containerBottom = containerTop + container.clientHeight;
                const elemTop = activeChild.offsetTop;
                const elemBottom = elemTop + activeChild.offsetHeight;
                
                if (elemTop < containerTop) {
                    container.scrollTop = elemTop;
                } else if (elemBottom > containerBottom) {
                    container.scrollTop = elemBottom - container.clientHeight;
                }
            }
        }
    }, [dropdownActiveIndex]);

    const handleSearchInputKeyDown = (e) => {
        if (filteredDropdownProducts.length === 0) return;
        
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setDropdownActiveIndex(prev => (prev < filteredDropdownProducts.length - 1 ? prev + 1 : prev));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setDropdownActiveIndex(prev => (prev > 0 ? prev - 1 : 0));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const activeItem = filteredDropdownProducts[dropdownActiveIndex >= 0 ? dropdownActiveIndex : 0];
            if (activeItem) {
                if (!formData.combo_items.some(i => i.product_id === activeItem.id)) {
                    setFormData(prev => ({
                        ...prev,
                        combo_items: [...prev.combo_items, { product_id: activeItem.id, quantity: 1, unit: activeItem.unit }]
                    }));
                }
                setSearchQuery('');
                setDropdownActiveIndex(-1);
            }
        } else if (e.key === 'Escape') {
            setSearchQuery('');
            setDropdownActiveIndex(-1);
        }
    };

    // Reset form data when the modal opens or when the product changes
    useEffect(() => {
        if (isOpen) {
            if (product) {
                setFormData({
                    ...DEFAULT_PRODUCT,
                    ...product,
                    combo_items: product.combo_items || []
                });
            } else {
                setFormData(DEFAULT_PRODUCT);
            }
        }
    }, [isOpen, product?.id, product?.code, product?.name]);

    const fetchBrandsDirectory = async () => {
        try {
            const res = await axios.get('/api/settings');
            if (res.data.brands_directory) {
                const brands = res.data.brands_directory.split(',').map(b => b.trim()).filter(b => b);
                setBrandsList(brands);
            } else {
                setBrandsList([]);
            }
        } catch (err) {
            console.error("Lỗi khi tải danh mục hãng:", err);
            setBrandsList([]);
        }
    };

    useEffect(() => {
        if (isOpen) {
            fetchCategories();
            fetchBrandsDirectory();
            fetchProducts();
        }
    }, [isOpen]);

    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape' && isOpen) {
                onClose();
            }
        };
        const handleStorage = () => {
            setAccountingEnabled(localStorage.getItem('feature_accounting_enabled') !== 'false');
        };
        window.addEventListener('keydown', handleEsc);
        window.addEventListener('storage', handleStorage);
        return () => {
            window.removeEventListener('keydown', handleEsc);
            window.removeEventListener('storage', handleStorage);
        };
    }, [isOpen, onClose]);

    useEffect(() => {
        if (formData.is_combo && formData.combo_items.length > 0 && allProducts.length > 0) {
            let totalCost = 0;
            let stocks = [];
            formData.combo_items.forEach(item => {
                const p = allProducts.find(prod => prod.id === item.product_id);
                if (p) {
                    totalCost += (p.cost_price || 0) * (item.quantity || 0);
                    stocks.push(Math.floor((p.stock || 0) / (item.quantity || 1)));
                }
            });
            setFormData(prev => ({
                ...prev,
                cost_price: totalCost,
                stock: stocks.length > 0 ? Math.min(...stocks) : 0
            }));
        }
    }, [formData.combo_items, formData.is_combo, allProducts]);

    const fetchCategories = async () => {
        try {
            const res = await axios.get('/api/categories');
            setCategories(res.data);
        } catch (err) { console.error(err); }
    };

    const fetchProducts = async () => {
        try {
            const res = await axios.get('/api/products?limit=5000');
            // Handle both array and paginated object response
            let data = res.data;
            if (data.items && Array.isArray(data.items)) {
                data = data.items;
            } else if (data.data && Array.isArray(data.data)) {
                data = data.data;
            }

            if (Array.isArray(data)) {
                const sorted = data.sort((a, b) => (a.name || "").localeCompare(b.name || "", 'vi', { sensitivity: 'base' }));
                setAllProducts(sorted);
            } else {
                console.error("Invalid products data format", data);
                if (!existingProducts || existingProducts.length === 0) {
                    setAllProducts([]);
                }
            }
        } catch (err) { console.error(err); }
    };

    const saveProduct = async (data) => {
        const payload = {
            ...data,
            category_id: data.category_id ? Number(data.category_id) : null,
            multiplier: data.multiplier !== '' && data.multiplier !== null && data.multiplier !== undefined ? Number(data.multiplier) : 1,
            cost_price: data.cost_price !== '' && data.cost_price !== null && data.cost_price !== undefined ? Number(data.cost_price) : 0,
            sale_price: data.sale_price !== '' && data.sale_price !== null && data.sale_price !== undefined ? Number(data.sale_price) : 0,
            stock: data.stock !== '' && data.stock !== null && data.stock !== undefined ? Number(data.stock) : 0,
            min_stock: data.min_stock !== '' && data.min_stock !== null && data.min_stock !== undefined ? Number(data.min_stock) : 0,
            accounting_price: data.accounting_price !== '' && data.accounting_price !== null && data.accounting_price !== undefined ? Number(data.accounting_price) : 0,
            accounting_stock: data.accounting_stock !== '' && data.accounting_stock !== null && data.accounting_stock !== undefined ? Number(data.accounting_stock) : 0,
            bulk_quantity: (data.bulk_quantity === '' || data.bulk_quantity === null || data.bulk_quantity === undefined) ? null : Number(data.bulk_quantity),
            bulk_price: (data.bulk_price === '' || data.bulk_price === null || data.bulk_price === undefined) ? null : Number(data.bulk_price),
        };
        if (product?.id) {
            const res = await axios.put(`/api/products/${product.id}`, payload);
            return res.data;
        } else {
            const res = await axios.post('/api/products', payload);
            return res.data;
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const savedProduct = await saveProduct(formData);
            queryClient.invalidateQueries({ queryKey: ['products'] });
            try {
                const syncChan = new BroadcastChannel('pos_data_sync');
                syncChan.postMessage({ type: 'PRODUCT_UPDATED' });
                syncChan.close();
            } catch (e) {}
            window.dispatchEvent(new CustomEvent('pos_data_sync', { detail: { type: 'PRODUCT_UPDATED' } }));
            onSave(savedProduct);
            onClose();
        } catch (err) {
            console.error(err);
            setToast({ message: err.response?.data?.error || "Lỗi khi lưu sản phẩm.", type: "error" });
        }
    };

    const handleSaveAndContinue = async (e) => {
        e.preventDefault();
        if (!formData.name) {
            setToast({ message: "Vui lòng nhập tên sản phẩm", type: "error" });
            return;
        }

        try {
            const savedProduct = await saveProduct(formData);
            queryClient.invalidateQueries({ queryKey: ['products'] });
            onSave(savedProduct);
            setFormData({
                name: '', code: '', unit: 'Cái', secondary_unit: '', multiplier: 1,
                cost_price: 0, sale_price: 0, stock: 0, min_stock: 0, expiry_date: '',
                active_ingredient: '',
                brand: '',
                is_combo: false, is_active: true, combo_items: [],
                category_id: null,
                accounting_price: 0,
                accounting_stock: 0,
                bulk_quantity: '',
                bulk_price: '',
                alias: ''
            });
            setTimeout(() => document.getElementById('prod-name-input')?.focus(), 100);
            setToast({ message: "Đã lưu sản phẩm!", type: "success" });
        } catch (err) {
            console.error(err);
            setToast({ message: err.response?.data?.error || "Lỗi khi lưu sản phẩm.", type: "error" });
        }
    };

    const costNum = Number(formData.cost_price) || 0;
    const saleNum = Number(formData.sale_price) || 0;
    const bulkNum = Number(formData.bulk_price) || 0;
    const profitAmount = saleNum - costNum;
    const profitPct = costNum > 0 && saleNum > 0 ? Math.round(((saleNum - costNum) / costNum) * 100) : null;
    const bulkDiscountPct = saleNum > 0 && bulkNum > 0 ? Math.round(((bulkNum - saleNum) / saleNum) * 100) : null;

    const applyMarkup = (pct) => {
        if (costNum <= 0) return;
        const raw = costNum * (1 + pct / 100);
        const rounded = raw >= 10000 ? Math.round(raw / 1000) * 1000 : Math.round(raw / 500) * 500;
        setFormData(prev => ({ ...prev, sale_price: rounded || Math.round(raw) }));
    };

    const applyBulkDiscount = (pct) => {
        if (saleNum <= 0) return;
        const raw = saleNum * (1 - pct / 100);
        const rounded = raw >= 10000 ? Math.round(raw / 1000) * 1000 : Math.round(raw / 500) * 500;
        setFormData(prev => ({ ...prev, bulk_price: rounded || Math.round(raw) }));
    };

    const previewTTS = () => {
        const text = (formData.alias || formData.name || '').trim();
        if (!text || typeof window === 'undefined' || !window.speechSynthesis) return;
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'vi-VN';
        utter.rate = 1.05;
        window.speechSynthesis.speak(utter);
    };

    return (
        <Portal zIndex={2000000}>
            <AnimatePresence>
                {isOpen && (
                    <m.div
                        key="product-edit-modal-root"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.18, ease: "easeOut" }}
                        className="fixed inset-0 z-[2000000] flex items-center justify-center p-4 overflow-y-auto android-webview"
                        style={{ zIndex: 2000000, contain: 'layout style' }}
                    >
                        <m.div
                            key="product-edit-backdrop"
                            {...BACKDROP_MOTION}
                            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] transform-gpu"
                            style={BACKDROP_STYLE}
                            onClick={onClose}
                        />
                        <m.div
                            key="product-edit-dialog"
                            {...MODAL_CARD_MOTION}
                            onClick={e => e.stopPropagation()}
                            style={isGlassTheme ? {
                                ...MODAL_CARD_STYLE,
                                backgroundColor: modalGlassStyle.backgroundColor || 'rgba(255, 255, 255, 0.92)',
                                ...(modalGlassStyle.backgroundImage ? { backgroundImage: modalGlassStyle.backgroundImage } : {}),
                                borderColor: modalGlassStyle.borderColor || 'rgba(0,0,0,0.08)',
                            } : MODAL_CARD_STYLE}
                            className={cn(
                                "w-full max-w-4xl rounded-[26px] border shadow-[0_24px_64px_-16px_rgba(0,0,0,0.4)] flex flex-col relative z-10 overflow-hidden max-h-[92vh] transform-gpu text-slate-900 dark:text-white",
                                !isGlassTheme && "bg-[#fbfaf7] dark:bg-[#141917] border-black/[0.08] dark:border-white/[0.1]"
                            )}
                        >
                            {/* Header */}
                            <div className="py-4 px-6 flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] shrink-0">
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <div className="w-11 h-11 bg-primary/12 dark:bg-primary/20 text-primary rounded-2xl flex items-center justify-center border border-primary/15 shrink-0">
                                        <Package size={21} strokeWidth={2.3} />
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                        <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight leading-snug truncate max-w-[380px]" title={product?.id ? `Chỉnh Sửa: ${product.name}` : 'Thêm Sản Phẩm Mới'}>
                                            {product?.id ? `Chỉnh sửa: ${product.name || ''}` : 'Thêm sản phẩm mới'}
                                        </h3>
                                        <p className="text-slate-500 dark:text-slate-400 text-xs font-medium mt-0.5">
                                            Thiết lập giá bán, lợi nhuận, đơn vị quy đổi và tồn kho
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                    <div className="inline-flex items-center p-1 bg-black/[0.04] dark:bg-white/[0.06] rounded-xl border border-black/[0.06] dark:border-white/[0.08] gap-0.5">
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, is_active: true })}
                                            className={cn(
                                                "px-3.5 py-1.5 rounded-lg text-[10.5px] font-black uppercase transition-all tracking-wider cursor-pointer",
                                                formData.is_active
                                                    ? "bg-primary text-white shadow-xs"
                                                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                            )}
                                        >
                                            Đang bán
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, is_active: false })}
                                            className={cn(
                                                "px-3.5 py-1.5 rounded-lg text-[10.5px] font-black uppercase transition-all tracking-wider cursor-pointer",
                                                !formData.is_active
                                                    ? "bg-rose-600 text-white shadow-xs"
                                                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                            )}
                                        >
                                            Ngừng bán
                                        </button>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="w-9 h-9 flex items-center justify-center rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-rose-500/15 hover:text-rose-500 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                                    >
                                        <X size={17} strokeWidth={2.5} />
                                    </button>
                                </div>
                            </div>

                            {/* Segmented Glass Tabs */}
                            <div className="px-6 pt-3.5 pb-2 flex items-center justify-between gap-3 shrink-0">
                                <div className="inline-flex p-1 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08]">
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('basic')}
                                        className={cn(
                                            "px-4 py-1.5 rounded-xl font-black text-[11px] uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer",
                                            activeTab === 'basic'
                                                ? "bg-primary text-white shadow-xs"
                                                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                        )}
                                    >
                                        <Package size={14} /> Cơ bản
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('stock')}
                                        className={cn(
                                            "px-4 py-1.5 rounded-xl font-black text-[11px] uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer",
                                            activeTab === 'stock'
                                                ? "bg-primary text-white shadow-xs"
                                                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                        )}
                                    >
                                        <Layers size={14} /> Kho & Đơn vị
                                    </button>
                                    {formData.is_combo && (
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab('combo')}
                                            className={cn(
                                                "px-4 py-1.5 rounded-xl font-black text-[11px] uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer",
                                                activeTab === 'combo'
                                                    ? "bg-primary text-white shadow-xs"
                                                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                            )}
                                        >
                                            <Boxes size={14} /> Combo ({formData.combo_items?.length || 0})
                                        </button>
                                    )}
                                </div>

                                {costNum > 0 && saleNum > 0 && (
                                    <div className={cn(
                                        "hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-extrabold tabular-nums",
                                        profitAmount >= 0
                                            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
                                            : "bg-rose-500/10 border-rose-500/25 text-rose-600 dark:text-rose-400"
                                    )}>
                                        <TrendingUp size={13} />
                                        <span>
                                            {profitAmount >= 0 ? 'Lãi:' : 'Lỗ:'} {profitAmount >= 0 ? '+' : ''}{formatNumber(profitAmount)}đ ({profitPct >= 0 ? '+' : ''}{profitPct}%)
                                        </span>
                                    </div>
                                )}
                            </div>

                            <form onSubmit={handleSubmit} className="flex-1 overflow-hidden flex flex-col" id="product-edit-form">
                                <div className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-3 custom-scrollbar min-h-[420px]">
                                    <AnimatePresence mode="wait">
                                        {activeTab === 'basic' && (
                                            <m.div key="basic" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.14 }} className="space-y-4">
                                                {/* Identity Card */}
                                                <div className="grid grid-cols-12 gap-4 bg-black/[0.02] dark:bg-white/[0.03] p-4 rounded-2xl border border-black/[0.06] dark:border-white/[0.08]">
                                                    <div className="col-span-12 sm:col-span-8">
                                                        <label className="block text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                                                            Tên sản phẩm <span className="text-rose-500">*</span>
                                                        </label>
                                                        <input
                                                            required
                                                            id="prod-name-input"
                                                            type="text"
                                                            placeholder="Nhập tên sản phẩm..."
                                                            className="w-full px-3.5 py-2.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl font-black text-sm text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:font-medium outline-none transition-all"
                                                            value={formData.name}
                                                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                                                            onKeyDown={e => e.key === 'Enter' && handleSubmit(e)}
                                                            autoComplete="off"
                                                        />
                                                    </div>
                                                    <div className="col-span-12 sm:col-span-4">
                                                        <label className="block text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Mã SP</label>
                                                        <input
                                                            type="text"
                                                            className="w-full px-3.5 py-2.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl font-bold text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none transition-all font-mono"
                                                            value={formData.code || ''}
                                                            onChange={e => setFormData({ ...formData, code: e.target.value })}
                                                            onKeyDown={e => e.key === 'Enter' && handleSubmit(e)}
                                                            autoComplete="off"
                                                            placeholder="Tự động..."
                                                        />
                                                    </div>

                                                    <div className="col-span-12">
                                                        <div className="flex items-center justify-between mb-1.5">
                                                            <label className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Alias đọc âm thanh (TTS)</label>
                                                            {(formData.alias || formData.name) && (
                                                                <button
                                                                    type="button"
                                                                    onClick={previewTTS}
                                                                    className="inline-flex items-center gap-1 text-[10px] font-extrabold text-primary hover:underline cursor-pointer"
                                                                >
                                                                    <Volume2 size={12} /> Nghe thử
                                                                </button>
                                                            )}
                                                        </div>
                                                        <input
                                                            type="text"
                                                            className="w-full px-3.5 py-2 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl font-semibold text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none transition-all"
                                                            value={formData.alias || ''}
                                                            onChange={e => setFormData({ ...formData, alias: e.target.value })}
                                                            onKeyDown={e => e.key === 'Enter' && handleSubmit(e)}
                                                            autoComplete="off"
                                                            placeholder="Tên đọc tắt phát âm thanh... VD: diệt côn trùng"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Smart Pricing Card */}
                                                <div className="grid grid-cols-12 gap-4 bg-black/[0.02] dark:bg-white/[0.03] p-4 rounded-2xl border border-black/[0.06] dark:border-white/[0.08]">
                                                    <div className="col-span-12 sm:col-span-6">
                                                        <div className="flex items-center justify-between mb-1.5">
                                                            <label className="text-[10px] font-extrabold text-amber-600 dark:text-amber-400 uppercase tracking-wider">Giá nhập (Vốn)</label>
                                                            {formData.is_combo && <span className="text-[9.5px] font-bold text-slate-400">Tự tính theo Combo</span>}
                                                        </div>
                                                        <div className="relative">
                                                            <NumberInput
                                                                disabled={formData.is_combo}
                                                                className="!w-full !px-3.5 !py-2.5 !pr-12 !font-black !text-base !text-amber-700 dark:!text-amber-300 !bg-amber-500/[0.07] !border !border-amber-500/25 focus:!border-amber-500 disabled:opacity-50 !rounded-xl tabular-nums"
                                                                value={formData.cost_price}
                                                                onChange={val => setFormData({ ...formData, cost_price: val })}
                                                                onKeyDown={(e) => e.key === 'Enter' && handleSubmit(e)}
                                                            />
                                                            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-extrabold text-amber-600/60 dark:text-amber-400/60">VNĐ</span>
                                                        </div>
                                                    </div>

                                                    <div className="col-span-12 sm:col-span-6">
                                                        <div className="flex items-center justify-between mb-1.5 gap-2">
                                                            <label className="text-[10px] font-extrabold text-primary uppercase tracking-wider">Giá bán hiện tại</label>
                                                            {costNum > 0 && (
                                                                <div className="flex items-center gap-1">
                                                                    {[10, 15, 20, 30].map(pct => (
                                                                        <button
                                                                            key={pct}
                                                                            type="button"
                                                                            onClick={() => applyMarkup(pct)}
                                                                            className="px-1.5 py-0.5 rounded-md bg-primary/10 hover:bg-primary text-primary hover:text-white text-[9.5px] font-extrabold transition-colors cursor-pointer"
                                                                            title={`Đặt giá bán = Giá vốn + ${pct}%`}
                                                                        >
                                                                            +{pct}%
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="relative">
                                                            <NumberInput
                                                                className="!w-full !px-3.5 !py-2.5 !pr-12 !font-black !text-base !text-primary !bg-primary/[0.08] !border !border-primary/30 focus:!border-primary !rounded-xl tabular-nums"
                                                                value={formData.sale_price}
                                                                onChange={val => setFormData({ ...formData, sale_price: val })}
                                                                onKeyDown={(e) => e.key === 'Enter' && handleSubmit(e)}
                                                            />
                                                            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-extrabold text-primary/60">VNĐ</span>
                                                        </div>
                                                    </div>

                                                    {costNum > saleNum && saleNum > 0 && (
                                                        <div className="col-span-12 p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl flex items-center gap-2 text-rose-600 dark:text-rose-400 text-xs font-bold">
                                                            <AlertTriangle size={16} className="shrink-0" />
                                                            <span>Cảnh báo: Giá nhập ({formatNumber(costNum)}đ) đang cao hơn giá bán ({formatNumber(saleNum)}đ)!</span>
                                                        </div>
                                                    )}
                                                    
                                                    <div className="col-span-12 sm:col-span-6">
                                                        <label className="block text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">SL đạt giá sỉ</label>
                                                        <NumberInput
                                                            className="!w-full !px-3.5 !py-2.5 !font-bold !text-sm !bg-black/[0.03] dark:!bg-white/[0.05] !border !border-black/[0.08] dark:!border-white/[0.1] focus:!border-primary/60 !rounded-xl tabular-nums"
                                                            value={formData.bulk_quantity}
                                                            onChange={val => setFormData({ ...formData, bulk_quantity: val })}
                                                            placeholder="VD: 5"
                                                        />
                                                    </div>

                                                    <div className="col-span-12 sm:col-span-6">
                                                        <div className="flex items-center justify-between mb-1.5 gap-2">
                                                            <label className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                                                                Giá sỉ {bulkDiscountPct !== null && bulkDiscountPct !== 0 && (
                                                                    <span className="ml-1 text-[9.5px] opacity-80">({bulkDiscountPct > 0 ? '+' : ''}{bulkDiscountPct}%)</span>
                                                                )}
                                                            </label>
                                                            {saleNum > 0 && (
                                                                <div className="flex items-center gap-1">
                                                                    {[5, 10].map(pct => (
                                                                        <button
                                                                            key={pct}
                                                                            type="button"
                                                                            onClick={() => applyBulkDiscount(pct)}
                                                                            className="px-1.5 py-0.5 rounded-md bg-emerald-500/12 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-400 hover:text-white text-[9.5px] font-extrabold transition-colors cursor-pointer"
                                                                            title={`Đặt giá sỉ giảm ${pct}% so với giá bán`}
                                                                        >
                                                                            -{pct}%
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="relative">
                                                            <NumberInput
                                                                className="!w-full !px-3.5 !py-2.5 !pr-12 !font-black !text-sm !text-emerald-700 dark:!text-emerald-400 !bg-emerald-500/[0.07] !border !border-emerald-500/25 focus:!border-emerald-500 !rounded-xl tabular-nums"
                                                                value={formData.bulk_price}
                                                                onChange={val => setFormData({ ...formData, bulk_price: val })}
                                                                placeholder="VD: 100,000"
                                                            />
                                                            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-extrabold text-emerald-600/60 dark:text-emerald-400/60">VNĐ</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Classification Card */}
                                                <div className="grid grid-cols-12 gap-4 bg-black/[0.02] dark:bg-white/[0.03] p-4 rounded-2xl border border-black/[0.06] dark:border-white/[0.08]">
                                                    <div className="col-span-12 sm:col-span-6">
                                                        <label className="block text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Phân loại</label>
                                                        <CustomSelect
                                                            className="w-full"
                                                            buttonClassName="w-full px-3.5 py-2.5 font-bold text-xs bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl"
                                                            placeholder="-- Chưa phân loại --"
                                                            value={formData.category_id || ''}
                                                            onChange={e => setFormData({ ...formData, category_id: e.target.value || null })}
                                                            options={[
                                                                { value: '', label: '-- Chưa phân loại --' },
                                                                ...categories.map(cat => ({ value: cat.id, label: cat.name }))
                                                            ]}
                                                        />
                                                    </div>
                                                    <div className="col-span-12 sm:col-span-6">
                                                        <label className="block text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Hãng sản xuất</label>
                                                        <BrandSelect
                                                            size="md"
                                                            className="w-full"
                                                            buttonClassName="w-full px-3.5 py-2.5 font-bold text-xs bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl"
                                                            placeholder="-- Chưa chọn hãng --"
                                                            value={formData.brand || ''}
                                                            onChange={val => setFormData({ ...formData, brand: val })}
                                                            existingProducts={allProducts}
                                                            brandsList={brandsList}
                                                        />
                                                    </div>
                                                    <div className="col-span-12">
                                                        <ActiveIngredientInput
                                                            value={formData.active_ingredient || ''}
                                                            onChange={val => setFormData({ ...formData, active_ingredient: val })}
                                                            existingProducts={allProducts}
                                                            direction="auto"
                                                        />
                                                    </div>
                                                </div>
                                            </m.div>
                                        )}

                                        {activeTab === 'stock' && (
                                            <m.div key="stock" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.14 }} className="space-y-4">
                                                <div className="grid grid-cols-12 gap-4 bg-black/[0.02] dark:bg-white/[0.03] p-4 rounded-2xl border border-black/[0.06] dark:border-white/[0.08]">
                                                    <div className="col-span-6 sm:col-span-3">
                                                        <label className="block text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">ĐVT Cơ Bản</label>
                                                        <UnitSelect
                                                            size="md"
                                                            value={formData.unit || ''}
                                                            onChange={val => setFormData({ ...formData, unit: val })}
                                                            existingProducts={allProducts}
                                                            placeholder="ĐVT..."
                                                            buttonClassName="w-full px-3 py-2.5 font-black text-xs bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl"
                                                        />
                                                    </div>
                                                    <div className="col-span-6 sm:col-span-3">
                                                        <label className="block text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Tồn kho</label>
                                                        <input
                                                            required
                                                            type="number"
                                                            disabled={formData.is_combo}
                                                            className="w-full px-3.5 py-2.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl font-black text-sm text-slate-900 dark:text-white outline-none disabled:opacity-50 tabular-nums"
                                                            value={formData.stock}
                                                            onChange={e => setFormData({ ...formData, stock: parseInt(e.target.value) || 0 })}
                                                            onKeyDown={e => e.key === 'Enter' && handleSubmit(e)}
                                                            autoComplete="off"
                                                        />
                                                    </div>
                                                    <div className="col-span-6 sm:col-span-3">
                                                        <label className="block text-[10px] font-extrabold text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                                            <AlertTriangle size={11} />
                                                            Tồn cảnh báo
                                                        </label>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            className="w-full px-3.5 py-2.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl font-black text-sm text-slate-900 dark:text-white outline-none tabular-nums"
                                                            value={formData.min_stock !== undefined ? formData.min_stock : 0}
                                                            onChange={e => setFormData({ ...formData, min_stock: parseFloat(e.target.value) || 0 })}
                                                            onKeyDown={e => e.key === 'Enter' && handleSubmit(e)}
                                                            autoComplete="off"
                                                            placeholder="0"
                                                            title="Tồn kho nhỏ hơn hoặc bằng mức này sẽ hiển thị cảnh báo cần nhập hàng"
                                                        />
                                                    </div>
                                                    <div className="col-span-6 sm:col-span-3">
                                                        <label className="block text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Hạn sử dụng</label>
                                                        <input
                                                            type="date"
                                                            className="w-full px-3 py-2.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl font-bold text-xs text-slate-900 dark:text-white outline-none"
                                                            value={formData.expiry_date || ''}
                                                            onChange={e => setFormData({ ...formData, expiry_date: e.target.value })}
                                                            onKeyDown={e => e.key === 'Enter' && handleSubmit(e)}
                                                            autoComplete="off"
                                                        />
                                                    </div>
                                                </div>

                                                {!formData.is_combo && (
                                                    <div className="grid grid-cols-12 gap-4 bg-black/[0.02] dark:bg-white/[0.03] p-4 rounded-2xl border border-black/[0.06] dark:border-white/[0.08]">
                                                        <div className="col-span-12 sm:col-span-6">
                                                            <label className="block text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Quy đổi (ĐVT Lớn)</label>
                                                            <UnitSelect
                                                                size="md"
                                                                value={formData.secondary_unit || ''}
                                                                onChange={val => setFormData({ ...formData, secondary_unit: val })}
                                                                existingProducts={allProducts}
                                                                placeholder="Ví dụ: Thùng, Lốc..."
                                                                buttonClassName="w-full px-3.5 py-2.5 font-bold text-xs bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl"
                                                            />
                                                        </div>
                                                        <div className="col-span-12 sm:col-span-6">
                                                            <label className="block text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                                                                Tỷ lệ (1 {formData.secondary_unit || 'ĐVT lớn'} = ? {formData.unit || 'ĐVT nhỏ'})
                                                            </label>
                                                            <input
                                                                type="number"
                                                                className="w-full px-3.5 py-2.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl font-black text-sm text-slate-900 dark:text-white outline-none tabular-nums"
                                                                value={formData.multiplier || 1}
                                                                onChange={e => setFormData({ ...formData, multiplier: parseFloat(e.target.value) || 1 })}
                                                                autoComplete="off"
                                                            />
                                                        </div>
                                                        {formData.secondary_unit && Number(formData.multiplier) > 1 && (
                                                            <div className="col-span-12 px-3.5 py-2 rounded-xl bg-primary/10 border border-primary/20 text-xs font-bold text-primary flex items-center justify-between">
                                                                <span>
                                                                    1 {formData.secondary_unit} = {formData.multiplier} {formData.unit || 'ĐVT nhỏ'}
                                                                </span>
                                                                <span className="tabular-nums">
                                                                    Tồn quy đổi: {Math.floor((Number(formData.stock) || 0) / Number(formData.multiplier))} {formData.secondary_unit} + {(Number(formData.stock) || 0) % Number(formData.multiplier)} {formData.unit}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {accountingEnabled && (
                                                    <div className="grid grid-cols-12 gap-4 bg-sky-500/[0.05] p-4 rounded-2xl border border-sky-500/20">
                                                        <div className="col-span-12 sm:col-span-6">
                                                            <label className="block text-[10px] font-extrabold text-sky-600 dark:text-sky-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                                                                <FileText size={12} className="shrink-0" />
                                                                Giá Kế Toán
                                                            </label>
                                                            <div className="relative">
                                                                <NumberInput
                                                                    className="!w-full !px-3.5 !py-2.5 !pr-12 !font-black !text-sm !text-sky-700 dark:!text-sky-300 !bg-sky-500/10 !border !border-sky-500/25 focus:!border-sky-500 !rounded-xl tabular-nums"
                                                                    value={formData.accounting_price}
                                                                    onChange={val => setFormData({ ...formData, accounting_price: val })}
                                                                    placeholder="0"
                                                                />
                                                                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-extrabold text-sky-600/60 dark:text-sky-400/60">VNĐ</span>
                                                            </div>
                                                        </div>
                                                        <div className="col-span-12 sm:col-span-6">
                                                            <label className="block text-[10px] font-extrabold text-sky-600 dark:text-sky-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                                                                <FileText size={12} className="shrink-0" />
                                                                Tồn Kế Toán
                                                            </label>
                                                            <input
                                                                type="number"
                                                                className="w-full px-3.5 py-2.5 font-black text-sm text-sky-700 dark:text-sky-300 bg-sky-500/10 border border-sky-500/25 focus:border-sky-500 rounded-xl outline-none tabular-nums"
                                                                value={formData.accounting_stock}
                                                                onChange={e => setFormData({ ...formData, accounting_stock: parseFloat(e.target.value) || 0 })}
                                                                autoComplete="off"
                                                                placeholder="0"
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </m.div>
                                        )}



                                        {activeTab === 'combo' && formData.is_combo && (() => {
                                            const itemsWithStock = (formData.combo_items || []).map((item, idx) => {
                                                const p = allProducts.find(prod => prod.id === item.product_id);
                                                const stock = p?.stock !== undefined ? p.stock : 0;
                                                const minStock = p?.min_stock || 0;
                                                const qty = item.quantity > 0 ? item.quantity : 1;
                                                const maxCombos = Math.floor(stock / qty);
                                                const isOutOfStock = stock <= 0;
                                                const isLowStock = stock > 0 && (stock <= minStock || stock < 10);
                                                return {
                                                    idx,
                                                    item,
                                                    product: p,
                                                    stock,
                                                    minStock,
                                                    qty,
                                                    unit: p?.unit || item.unit || 'Cái',
                                                    maxCombos,
                                                    isOutOfStock,
                                                    isLowStock
                                                };
                                            });

                                            const outOfStockCount = itemsWithStock.filter(i => i.isOutOfStock).length;
                                            const lowStockCount = itemsWithStock.filter(i => i.isLowStock).length;

                                            let minCombos = Infinity;
                                            let bottleneckItem = null;
                                            itemsWithStock.forEach(i => {
                                                if (i.maxCombos < minCombos) {
                                                    minCombos = i.maxCombos;
                                                    bottleneckItem = i;
                                                }
                                            });
                                            const totalComboStock = itemsWithStock.length > 0 ? (minCombos === Infinity ? 0 : Math.max(0, minCombos)) : 0;

                                            return (
                                                <m.div key="combo" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} className="h-full flex flex-col space-y-4">
                                                    {/* Combo Inventory Overview Banner */}
                                                    {formData.combo_items.length > 0 && (
                                                        <div className="grid grid-cols-12 gap-3 p-4 bg-card/60 dark:bg-card/40 rounded-2xl border border-border shrink-0">
                                                            <div className="col-span-3 flex items-center gap-3 p-3 bg-primary/10 border border-primary/20 rounded-xl">
                                                                <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
                                                                    <Boxes className="text-primary" size={22} />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground truncate">Tồn Làm Được</p>
                                                                    <p className={cn(
                                                                        "text-xl font-black tabular-nums truncate",
                                                                        totalComboStock <= 0 ? "text-rose-600 dark:text-rose-400" : totalComboStock < 10 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"
                                                                    )}>
                                                                        {totalComboStock} <span className="text-xs font-bold text-muted-foreground uppercase">{formData.unit || 'Bộ'}</span>
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            <div className="col-span-3 flex items-center gap-3 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                                                                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center shrink-0">
                                                                    <ReceiptText className="text-emerald-600 dark:text-emerald-400" size={20} />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 truncate">Tổng Vốn Combo</p>
                                                                    <p className="text-xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 truncate">
                                                                        {formatNumber(formData.cost_price || 0)} <span className="text-xs font-bold uppercase">đ</span>
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            <div className="col-span-6 flex items-center justify-between p-3 bg-black/[0.03] dark:bg-white/[0.04] border border-border rounded-xl">
                                                                <div className="min-w-0 flex-1 pr-2">
                                                                    <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                                                                        <AlertTriangle size={12} className={bottleneckItem?.isOutOfStock ? "text-rose-500" : "text-amber-500"} />
                                                                        Món Giới Hạn Tồn (Nút Thắt)
                                                                    </p>
                                                                    {bottleneckItem ? (
                                                                        <p className="text-sm font-black text-foreground truncate mt-0.5">
                                                                            {bottleneckItem.product?.name || 'Chưa xác định'}{" "}
                                                                            <span className={cn(
                                                                                "text-xs px-2 py-0.5 rounded-md font-bold ml-1 inline-block",
                                                                                bottleneckItem.isOutOfStock ? "bg-rose-500/20 text-rose-600 dark:text-rose-300" : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                                                            )}>
                                                                                Tồn: {bottleneckItem.stock} {bottleneckItem.unit} ({bottleneckItem.maxCombos} bộ)
                                                                            </span>
                                                                        </p>
                                                                    ) : (
                                                                        <p className="text-xs font-bold text-muted-foreground mt-0.5">Chưa có món thành phần</p>
                                                                    )}
                                                                </div>
                                                                <div className="shrink-0 flex items-center gap-1.5 flex-wrap justify-end">
                                                                    {outOfStockCount > 0 && (
                                                                        <span className="px-2 py-1 bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-[10px] font-black rounded-lg uppercase tracking-wider">
                                                                            {outOfStockCount} hết hàng
                                                                        </span>
                                                                    )}
                                                                    {lowStockCount > 0 && (
                                                                        <span className="px-2 py-1 bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-[10px] font-black rounded-lg uppercase tracking-wider">
                                                                            {lowStockCount} sắp hết
                                                                        </span>
                                                                    )}
                                                                    {outOfStockCount === 0 && lowStockCount === 0 && itemsWithStock.length > 0 && (
                                                                        <span className="px-2 py-1 bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[10px] font-black rounded-lg uppercase tracking-wider">
                                                                            Đủ hàng ({itemsWithStock.length} món)
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div className="bg-card/40 p-5 rounded-3xl border border-border flex-1 flex flex-col min-h-0">
                                                        {/* Component Search Dropdown */}
                                                        <div className="relative mb-4">
                                                            <input type="text" className="input-premium w-full p-3 text-sm font-bold border border-border focus:border-primary rounded-2xl shadow-sm" style={{ paddingLeft: '2.75rem' }} placeholder="Tìm kiếm và thêm sản phẩm thành phần..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} onKeyDown={handleSearchInputKeyDown} autoComplete="off" />
                                                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-primary/60"><Plus size={18} /></div>
                                                            <AnimatePresence>
                                                                {searchQuery && (
                                                                    <m.div ref={dropdownListRef} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="absolute w-full mt-2 bg-card rounded-2xl shadow-2xl border border-border max-h-56 overflow-y-auto z-[9999] p-2 custom-scrollbar">
                                                                        {filteredDropdownProducts.map((p, idx) => (
                                                                            <button key={p.id} type="button" onClick={() => { if (!formData.combo_items.some(i => i.product_id === p.id)) setFormData({ ...formData, combo_items: [...formData.combo_items, { product_id: p.id, quantity: 1, unit: p.unit }] }); setSearchQuery(''); setDropdownActiveIndex(-1); }} className={cn("w-full text-left p-3 flex justify-between items-center text-sm rounded-xl transition-all", idx === dropdownActiveIndex ? "bg-primary/10 text-primary" : "hover:bg-muted/50 text-foreground")}>
                                                                                <div className="flex flex-col min-w-0 pr-2">
                                                                                    <span className="font-bold truncate">{p.name}</span>
                                                                                    {p.code && <span className="text-[10px] text-muted-foreground font-mono">{p.code}</span>}
                                                                                </div>
                                                                                <div className="flex items-center gap-2 shrink-0">
                                                                                    <span className={cn(
                                                                                        "px-2 py-0.5 rounded text-[11px] font-black",
                                                                                        (p.stock || 0) <= 0 ? "bg-rose-500/15 text-rose-600 dark:text-rose-400" : (p.stock || 0) < 10 ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                                                                    )}>
                                                                                        Tồn: {p.stock || 0}
                                                                                    </span>
                                                                                    <span className="bg-muted/40 px-2 py-1 rounded text-xs text-muted-foreground font-bold">{p.unit}</span>
                                                                                </div>
                                                                            </button>
                                                                        ))}
                                                                    </m.div>
                                                                )}
                                                            </AnimatePresence>
                                                        </div>

                                                        {/* Components List */}
                                                        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 custom-scrollbar">
                                                            {itemsWithStock.map((comp) => {
                                                                const { idx, item, product: p, stock, unit, maxCombos, isOutOfStock, isLowStock, qty } = comp;
                                                                const isBottleneck = bottleneckItem && bottleneckItem.idx === idx && itemsWithStock.length > 1;
                                                                const costPrice = p?.cost_price || 0;
                                                                const itemCost = costPrice * qty;

                                                                return (
                                                                    <div key={idx} className={cn(
                                                                        "flex items-center justify-between gap-3 p-3 rounded-2xl transition-all border",
                                                                        isBottleneck
                                                                            ? "bg-amber-500/[0.06] dark:bg-amber-500/[0.08] border-amber-500/40 shadow-sm"
                                                                            : isOutOfStock
                                                                                ? "bg-rose-500/[0.04] dark:bg-rose-500/[0.06] border-rose-500/30"
                                                                                : "bg-black/[0.02] dark:bg-white/[0.03] border-border/80 hover:border-primary/40"
                                                                    )}>
                                                                        {/* Left: Name & Status */}
                                                                        <div className="flex-1 min-w-0">
                                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                                <span className="text-sm font-black uppercase text-foreground truncate max-w-[380px]" title={p?.name}>
                                                                                    {p?.name || 'Sản phẩm không tồn tại'}
                                                                                </span>
                                                                                {isBottleneck && (
                                                                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center gap-1">
                                                                                        <AlertTriangle size={10} /> Giới hạn combo
                                                                                    </span>
                                                                                )}
                                                                                {isOutOfStock && (
                                                                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/30">
                                                                                        Hết hàng
                                                                                    </span>
                                                                                )}
                                                                            </div>

                                                                            {/* Stock Status Details & Cost Price */}
                                                                            <div className="flex items-center gap-2 mt-1 text-[11px] font-bold flex-wrap">
                                                                                <span className={cn(
                                                                                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-black tabular-nums",
                                                                                    isOutOfStock
                                                                                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                                                                        : isLowStock
                                                                                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                                                                            : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                                                                )}>
                                                                                    Tồn kho: {stock} {unit}
                                                                                </span>
                                                                                <span className="text-muted-foreground">|</span>
                                                                                <span className="text-muted-foreground">
                                                                                    Làm được: <b className={cn(maxCombos <= 0 ? "text-rose-600 dark:text-rose-400" : "text-foreground")}>{maxCombos}</b> bộ
                                                                                </span>
                                                                                <span className="text-muted-foreground">|</span>
                                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-black tabular-nums bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                                                                                    Giá vốn: {formatNumber(costPrice)}đ/{unit}
                                                                                    {qty > 1 && ` (x${qty} = ${formatNumber(itemCost)}đ)`}
                                                                                </span>
                                                                            </div>
                                                                        </div>

                                                                        {/* Right: Quantity Input & Delete */}
                                                                        <div className="flex items-center gap-3 shrink-0">
                                                                            <div className="flex items-center gap-1.5 bg-black/5 dark:bg-white/5 px-3 py-1.5 rounded-xl border border-border/80">
                                                                                <span className="text-[10px] font-black text-muted-foreground uppercase">SL:</span>
                                                                                <input 
                                                                                    type="number" 
                                                                                    min="0.1" 
                                                                                    step="any" 
                                                                                    className="w-14 py-0.5 bg-transparent border-none text-center font-black text-foreground outline-none text-sm" 
                                                                                    value={item.quantity} 
                                                                                    onChange={e => { 
                                                                                        const newItems = [...formData.combo_items]; 
                                                                                        newItems[idx].quantity = parseFloat(e.target.value) || 1; 
                                                                                        setFormData({ ...formData, combo_items: newItems }); 
                                                                                    }} 
                                                                                />
                                                                                <span className="text-[11px] font-black text-primary dark:text-[#d4a574] uppercase">{unit}</span>
                                                                            </div>
                                                                            <button type="button" onClick={() => setFormData({ ...formData, combo_items: formData.combo_items.filter((_, i) => i !== idx) })} className="p-2.5 text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition-all" title="Xóa món này khỏi combo">
                                                                                <Trash2 size={16} />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}

                                                            {formData.combo_items.length === 0 && (
                                                                <div className="h-full min-h-[160px] flex items-center justify-center text-muted-foreground text-sm font-bold opacity-60 flex-col gap-2">
                                                                    <Boxes size={36} />
                                                                    <p>Chưa có sản phẩm thành phần nào trong Combo</p>
                                                                    <span className="text-xs text-muted-foreground font-normal">Gõ tên sản phẩm vào ô tìm kiếm ở trên để thêm vào Combo</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </m.div>
                                            );
                                        })()}
                                    </AnimatePresence>
                                </div>


                                {/* Footer */}
                                <div className="py-4 px-6 bg-black/[0.02] dark:bg-white/[0.02] border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap justify-between items-center gap-3 shrink-0">
                                    <label className="flex items-center gap-2.5 cursor-pointer group select-none">
                                        <div className={cn(
                                            "relative w-10 h-5 rounded-full transition-colors",
                                            formData.is_combo ? "bg-primary" : "bg-black/[0.12] dark:bg-white/[0.15]"
                                        )}>
                                            <input
                                                type="checkbox"
                                                className="hidden"
                                                checked={formData.is_combo}
                                                onChange={e => {
                                                    const checked = e.target.checked;
                                                    setFormData({ ...formData, is_combo: checked, combo_items: checked ? (formData.combo_items || []) : [] });
                                                    if (checked) setActiveTab('combo');
                                                    else if (activeTab === 'combo') setActiveTab('basic');
                                                }}
                                            />
                                            <div className={cn(
                                                "absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform duration-200",
                                                formData.is_combo ? "translate-x-5" : "translate-x-0"
                                            )} />
                                        </div>
                                        <span className="text-[11px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider">Sản phẩm Combo</span>
                                    </label>

                                    <div className="flex items-center gap-2.5">
                                        <button
                                            type="button"
                                            onClick={onClose}
                                            className="px-5 py-2.5 rounded-xl bg-black/[0.05] dark:bg-white/[0.07] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] font-black text-xs uppercase tracking-wider text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                                        >
                                            Hủy bỏ
                                        </button>
                                        {!product?.id && (
                                            <button
                                                type="button"
                                                onClick={handleSaveAndContinue}
                                                className="px-4 py-2.5 rounded-xl bg-primary/12 hover:bg-primary/20 text-primary border border-primary/20 font-black text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <Plus size={14} strokeWidth={2.8} />
                                                Lưu & Thêm tiếp
                                            </button>
                                        )}
                                        <button
                                            type="submit"
                                            className="px-6 py-2.5 bg-primary hover:opacity-95 text-white rounded-xl font-black text-xs uppercase tracking-wider transition-all active:scale-[0.98] flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                                        >
                                            <Save size={15} />
                                            Lưu sản phẩm
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </m.div>
                    </m.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {toast && (
                    <Toast
                        message={toast.message}
                        type={toast.type}
                        onClose={() => setToast(null)}
                    />
                )}
            </AnimatePresence>
        </Portal>
    );
}
