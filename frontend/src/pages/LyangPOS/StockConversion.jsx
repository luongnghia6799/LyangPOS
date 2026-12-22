import React, { useState, useEffect, useRef, useMemo } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    Search, Plus, Minus, X, ClipboardList, Trash2,
    Save, History, Package, ArrowRight, RotateCcw,
    CheckCircle2, AlertTriangle, Info, ArrowLeftRight,
    Calendar, Filter, RefreshCw, Layers, TrendingUp,
    ListChecks, Edit3, RotateCw, ChevronLeft, ChevronRight,
    Bot, Sparkles, Link as LinkIcon, BookmarkPlus
} from 'lucide-react';

import { formatNumber, cn } from '../../lib/utils';
import Toast from '../../components/widgets/Toast';
import { useQueryClient } from '@tanstack/react-query';
import ProductAutocomplete from '../../components/forms/ProductAutocomplete';
import { useProductData } from '../../queries/useProductData';
import StockConversionMappingModal from '../../components/modals/StockConversionMappingModal';
import AIScanStockConversionModal from '../../components/modals/AIScanStockConversionModal';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

export default function StockConversion() {
    const isGlassTheme = useGlassTheme();
    const cardGlassStyle = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });
    const queryClient = useQueryClient();
    const { data: productsData } = useProductData();
    const allProducts = productsData || [];
    const [toast, setToast] = useState(null);
    const [mode, setMode] = useState('convert'); // 'convert' or 'history'
    const [isSubmitting, setIsSubmitting] = useState(false);

    // AI Scan & Mapping Modals state
    const [isMappingModalOpen, setIsMappingModalOpen] = useState(false);
    const [isAiScanModalOpen, setIsAiScanModalOpen] = useState(false);
    const [settings, setSettings] = useState({});
    const [mappings, setMappings] = useState(() => {
        try {
            const saved = localStorage.getItem('stock_conversion_mappings');
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            return [];
        }
    });

    // refs for focus management
    const sourceSearchRef = useRef(null);
    const sourceQtyRef = useRef(null);
    const multiplierRef = useRef(null);
    const destSearchRef = useRef(null);
    const destQtyRef = useRef(null);
    const noteRef = useRef(null);

    // Form Stats
    const [sourceProduct, setSourceProduct] = useState(null);
    const [destProduct, setDestProduct] = useState(null);
    const [sourceQty, setSourceQty] = useState(1);
    const [multiplier, setMultiplier] = useState(50);
    const [destQtyActual, setDestQtyActual] = useState(0);
    const [note, setNote] = useState('');

    // Bulk Conversion Queue
    const [pendingItems, setPendingItems] = useState([]);

    // Editing State
    const [editingHistoryItem, setEditingHistoryItem] = useState(null);

    // History
    const [history, setHistory] = useState([]);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const [selectedDate, setSelectedDate] = useState(null); // null means 'All'
    const [showCalendar, setShowCalendar] = useState(false);
    const calendarRef = useRef(null);

    const [currentMonth, setCurrentMonth] = useState(new Date());

    const handlePrevMonth = () => {
        setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    };

    const handleNextMonth = () => {
        setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    };

    const calendarDays = useMemo(() => {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        
        let startOffset = firstDay.getDay() - 1;
        if (startOffset < 0) startOffset = 6;
        
        const days = [];
        const prevMonthLastDay = new Date(year, month, 0).getDate();
        for (let i = startOffset; i > 0; i--) {
            days.push({
                date: new Date(year, month - 1, prevMonthLastDay - i + 1),
                isCurrentMonth: false
            });
        }
        
        for (let i = 1; i <= lastDay.getDate(); i++) {
            days.push({
                date: new Date(year, month, i),
                isCurrentMonth: true
            });
        }
        
        const totalCells = Math.ceil(days.length / 7) * 7;
        const nextDaysCount = totalCells - days.length;
        for (let i = 1; i <= nextDaysCount; i++) {
            days.push({
                date: new Date(year, month + 1, i),
                isCurrentMonth: false
            });
        }
        
        return days;
    }, [currentMonth]);


    const datesWithConversions = useMemo(() => {
        const set = new Set();
        history.forEach(item => {
            if (item.date) {
                const dStr = new Date(item.date).toISOString().split('T')[0];
                set.add(dStr);
            }
        });
        return set;
    }, [history]);

    const groupedHistory = useMemo(() => {
        const groups = {};
        const filtered = selectedDate
            ? history.filter(item => item.date && new Date(item.date).toISOString().split('T')[0] === selectedDate)
            : history;

        filtered.forEach(item => {
            if (item.date) {
                const dateKey = new Date(item.date).toLocaleDateString('vi-VN');
                if (!groups[dateKey]) groups[dateKey] = [];
                groups[dateKey].push(item);
            }
        });
        return groups;
    }, [history, selectedDate]);

    const user = JSON.parse(sessionStorage.getItem('user') || '{}');


    // Auto calculate expected when inputs change
    useEffect(() => {
        if (sourceProduct && multiplier) {
            setDestQtyActual(Number(sourceQty) * Number(multiplier));
        }
    }, [sourceQty, multiplier, sourceProduct]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (calendarRef.current && !calendarRef.current.contains(event.target)) {
                setShowCalendar(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Load settings & conversion mappings from backend
    useEffect(() => {
        axios.get('/api/settings').then(res => {
            const data = res.data || {};
            setSettings(data);
            if (data.stock_conversion_mappings) {
                try {
                    const parsed = typeof data.stock_conversion_mappings === 'string'
                        ? JSON.parse(data.stock_conversion_mappings)
                        : data.stock_conversion_mappings;
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        setMappings(parsed);
                        localStorage.setItem('stock_conversion_mappings', JSON.stringify(parsed));
                    }
                } catch (e) {}
            }
        }).catch(err => console.error('Failed to load settings', err));

        // Listen for BroadcastChannel updates from other tabs
        let bc;
        try {
            bc = new BroadcastChannel('pos_data_sync');
            bc.onmessage = (e) => {
                if (e.data?.type === 'UI_SETTING_UPDATED' && e.data?.key === 'stock_conversion_mappings') {
                    try {
                        const parsed = typeof e.data.value === 'string' ? JSON.parse(e.data.value) : e.data.value;
                        if (Array.isArray(parsed)) setMappings(parsed);
                    } catch (err) {}
                }
            };
        } catch (e) {}

        return () => {
            if (bc) bc.close();
        };
    }, []);

    const handleSaveMappings = (newMappings) => {
        setMappings(newMappings);
        try {
            localStorage.setItem('stock_conversion_mappings', JSON.stringify(newMappings));
            axios.post('/api/settings', { stock_conversion_mappings: JSON.stringify(newMappings) }).catch(() => {});
            const bc = new BroadcastChannel('pos_data_sync');
            bc.postMessage({ type: 'UI_SETTING_UPDATED', key: 'stock_conversion_mappings', value: JSON.stringify(newMappings) });
            bc.close();
        } catch (e) {}
    };

    const handleSaveMappingQuick = (sourceId, destId, mult) => {
        const existingIdx = mappings.findIndex(m => m.source_product_id === sourceId);
        let updated;
        const newEntry = {
            source_product_id: sourceId,
            dest_product_id: destId,
            multiplier: Number(mult),
            note: 'Cấu hình liên kết xé lẻ',
            updated_at: new Date().toISOString()
        };
        if (existingIdx > -1) {
            updated = [...mappings];
            updated[existingIdx] = newEntry;
        } else {
            updated = [newEntry, ...mappings];
        }
        handleSaveMappings(updated);
        showToast('Đã lưu cấu hình liên kết xé lẻ!', 'success');
    };

    const handleQuickSaveCurrentMapping = () => {
        if (!sourceProduct || !destProduct || Number(multiplier) <= 0) return;
        handleSaveMappingQuick(sourceProduct.id, destProduct.id, multiplier);
    };

    const isCurrentPairMapped = useMemo(() => {
        if (!sourceProduct || !destProduct) return false;
        return mappings.some(m => m.source_product_id === sourceProduct.id && m.dest_product_id === destProduct.id);
    }, [mappings, sourceProduct, destProduct]);

    const currentSourceMapping = useMemo(() => {
        if (!sourceProduct) return null;
        return mappings.find(m => m.source_product_id === sourceProduct.id) || null;
    }, [mappings, sourceProduct]);


    const addToQueue = () => {
        if (!sourceProduct || !destProduct || destQtyActual <= 0) return;
        
        const newItem = {
            id: Date.now(),
            source_product: sourceProduct,
            dest_product: destProduct,
            source_qty: Number(sourceQty),
            multiplier: Number(multiplier),
            dest_qty_actual: Number(destQtyActual),
            note: note || `Xẻ lẻ từ ${sourceProduct.name} sang ${destProduct.name}`,
            cost_price_source: sourceProduct.cost_price,
            cost_price_dest: (sourceProduct.cost_price * sourceQty) / destQtyActual
        };
        
        setPendingItems(prev => [newItem, ...prev]);
        
        // Reset and Focus back to search
        setSourceProduct(null);
        setDestProduct(null);
        setSourceQty(1);
        setMultiplier(50);
        setDestQtyActual(0);
        setNote('');
        setTimeout(() => sourceSearchRef.current?.focus(), 50);
        showToast(`Đã thêm ${sourceProduct.name} vào hàng đợi`);
    };

    const removeFromQueue = (id) => {
        setPendingItems(prev => prev.filter(item => item.id !== id));
    };

    const handleBulkSubmit = async () => {
        if (pendingItems.length === 0) return;
        
        setIsSubmitting(true);
        let successCount = 0;
        let errors = [];

        try {
            // Process one by one for reliability (or we could make a bulk endpoint)
            for (const item of pendingItems) {
                try {
                    const payload = {
                        source_product_id: item.source_product.id,
                        dest_product_id: item.dest_product.id,
                        source_qty: item.source_qty,
                        multiplier: item.multiplier,
                        dest_qty_actual: item.dest_qty_actual,
                        note: item.note,
                        user_id: user.id,
                        cost_price_at_conversion: item.cost_price_source
                    };
                    await axios.post('/api/inventory/convert', payload);
                    successCount++;
                } catch (err) {
                    errors.push(`${item.source_product.name}: ${err.response?.data?.error || err.message}`);
                }
            }

            if (successCount > 0) {
                showToast(`Đã xẻ lẻ thành công ${successCount} mặt hàng!`);
                queryClient.invalidateQueries({ queryKey: ['products'] });
                setPendingItems([]);
                fetchHistory();
            }
            
            if (errors.length > 0) {
                errors.forEach(err => showToast(err, 'error'));
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const startEditingHistory = (item) => {
        // Switch to conversion mode and pre-fill form
        setMode('convert');
        setEditingHistoryItem(item);
        
        // Find source and dest products (assuming items have enough data or search them)
        // For simplicity, we use the IDs from the item
        setSourceProduct({ id: item.source_product_id, name: item.source_product_name, unit: 'Bao', cost_price: item.cost_price_at_conversion });
        setDestProduct({ id: item.dest_product_id, name: item.dest_product_name, unit: 'Kg' });
        
        setSourceQty(item.source_qty);
        setMultiplier(item.multiplier);
        setDestQtyActual(item.dest_qty_actual);
        setNote(item.note);
        
        // Focus first logical field
        setTimeout(() => sourceQtyRef.current?.focus(), 50);
    };

    const handleUpdateHistory = async () => {
        if (!editingHistoryItem) return;
        
        setIsSubmitting(true);
        try {
            const payload = {
                source_qty: Number(sourceQty),
                multiplier: Number(multiplier),
                dest_qty_actual: Number(destQtyActual),
                note: note,
                cost_price_at_conversion: sourceProduct?.cost_price
            };
            await axios.put(`/api/inventory/conversions/${editingHistoryItem.id}`, payload);
            showToast('Đã cập nhật và tái cân bằng kho hàng thành công!');
            queryClient.invalidateQueries({ queryKey: ['products'] });
            
            // Clean up
            setEditingHistoryItem(null);
            setSourceProduct(null);
            setDestProduct(null);
            setSourceQty(1);
            setNote('');
            setMode('history');
            fetchHistory();
        } catch (err) {
            showToast(err.response?.data?.error || 'Lỗi khi cập nhật', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const fetchHistory = async () => {
        setIsLoadingHistory(true);
        try {
            const res = await axios.get('/api/inventory/conversions');
            setHistory(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setIsLoadingHistory(false);
        }
    };

    useEffect(() => {
        if (mode === 'history') fetchHistory();
    }, [mode]);

    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    const handleDeleteHistory = async (id) => {
        const msg = "Bạn có chắc chắn muốn XÓA bản ghi này?\n\nHệ thống sẽ ĐẢO NGƯỢC kho hàng:\n- Trả lại số bao đã xẻ cho kho nguồn.\n- Trừ bớt số kg đã nhận ở kho đích.\n\nThao tác này đảm bảo tồn kho luôn chính xác.";
        if (!window.confirm(msg)) return;
        try {
            await axios.delete(`/api/inventory/conversions/${id}`);
            queryClient.invalidateQueries({ queryKey: ['products'] });
            setHistory(prev => prev.filter(h => h.id !== id));
            showToast('Đã xóa và hoàn lại tồn kho thành công');
        } catch (err) {
            showToast(err.response?.data?.error || 'Lỗi khi xóa', 'error');
        }
    };

    return (
        <div className="pt-2 px-4 pb-3 w-full transition-colors duration-300 h-[calc(100vh-24px)] overflow-hidden flex flex-col font-sans relative">
            <div className="flex-1 flex flex-col overflow-hidden gap-3.5">
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
            
            {/* Compact Command Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 relative z-10 shrink-0 pt-1">
                <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0 border border-primary/15">
                        <ArrowLeftRight size={22} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight leading-snug pt-0.5">
                                QUY ĐỔI KHO HÀNG
                            </h1>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-primary/12 text-primary border border-primary/20">
                                {mode === 'convert' ? `${pendingItems.length} chờ lưu` : `${history.length} bản ghi`}
                            </span>
                        </div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                            {mode === 'convert' ? 'Tạo lệnh xé bao quy đổi sang đơn vị lẻ' : 'Tra cứu lịch sử các lệnh quy đổi kho'}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <m.button
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setIsAiScanModalOpen(true)}
                        className="px-4 py-2 rounded-xl bg-primary hover:opacity-95 text-white font-black text-[11px] uppercase tracking-wider flex items-center gap-2 shadow-xs transition-all"
                    >
                        <Sparkles size={15} />
                        <span>AI Scan Ảnh</span>
                    </m.button>

                    <m.button
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setIsMappingModalOpen(true)}
                        style={isGlassTheme ? cardGlassStyle : undefined}
                        className={cn(
                            "px-3.5 py-2 rounded-xl border hover:border-primary/50 text-slate-700 dark:text-slate-200 font-extrabold text-[11px] uppercase tracking-wider flex items-center gap-2 transition-all",
                            !isGlassTheme && "bg-white/90 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1]"
                        )}
                    >
                        <LinkIcon size={14} className="text-primary" />
                        <span>Liên Kết</span>
                        <span className="px-1.5 py-0.5 rounded-md bg-primary/12 text-primary text-[10px] font-black tabular-nums">{mappings.length}</span>
                    </m.button>

                    <div
                        style={isGlassTheme ? cardGlassStyle : undefined}
                        className={cn(
                            "inline-flex p-1 rounded-2xl border relative",
                            !isGlassTheme && "bg-white/90 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.08]"
                        )}
                    >
                        <button
                            onClick={() => setMode('convert')}
                            className={cn(
                                "relative z-10 px-5 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5",
                                mode === 'convert'
                                    ? "text-white"
                                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                            )}
                        >
                            <ArrowLeftRight size={13} />
                            QUY ĐỔI
                            {mode === 'convert' && (
                                <m.div
                                    layoutId="stockConversionModeIndicator"
                                    className="absolute inset-0 bg-primary rounded-xl -z-10 shadow-xs"
                                    transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                                />
                            )}
                        </button>
                        <button
                            onClick={() => setMode('history')}
                            className={cn(
                                "relative z-10 px-5 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5",
                                mode === 'history'
                                    ? "text-white"
                                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                            )}
                        >
                            <History size={13} />
                            LỊCH SỬ
                            {mode === 'history' && (
                                <m.div
                                    layoutId="stockConversionModeIndicator"
                                    className="absolute inset-0 bg-primary rounded-xl -z-10 shadow-xs"
                                    transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                                />
                            )}
                        </button>
                    </div>
                </div>
            </div>

            <div
                style={isGlassTheme ? cardGlassStyle : undefined}
                className={cn(
                    "flex-1 rounded-[24px] border overflow-hidden flex flex-col shadow-[0_12px_36px_-16px_rgba(0,0,0,0.1)] min-h-0",
                    !isGlassTheme && "bg-white/90 dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]"
                )}
            >
                <AnimatePresence mode="wait">
                    {mode === 'convert' ? (
                        <m.div
                            key="convert"
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12 }}
                            className="flex-1 overflow-hidden p-4 md:p-5 flex flex-col min-h-0"
                        >
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 overflow-hidden min-h-0">
                                {/* LEFT COLUMN: INPUTS & PINNED ACTION */}
                                <div className="lg:col-span-5 flex flex-col min-h-0 overflow-hidden">
                                    <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 no-scrollbar pb-2">
                                        {/* SOURCE PRODUCT CARD */}
                                        <div
                                            className={cn(
                                                "rounded-2xl p-4 border transition-all flex flex-col gap-3.5 relative focus-within:z-50 bg-black/[0.02] dark:bg-white/[0.03]",
                                                sourceProduct ? "border-primary/45" : "border-black/[0.07] dark:border-white/[0.08]"
                                            )}
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-7 h-7 rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                                                        <Layers size={15} />
                                                    </div>
                                                    <h3 className="font-black text-xs uppercase tracking-wider text-slate-800 dark:text-slate-100">Sản phẩm Nguồn (Bao)</h3>
                                                </div>
                                                {sourceProduct && (
                                                    <button
                                                        onClick={() => setSourceProduct(null)}
                                                        className="p-1.5 hover:bg-rose-500/10 text-rose-500 rounded-lg transition-colors"
                                                        title="Chọn lại sản phẩm nguồn"
                                                    >
                                                        <RotateCcw size={14} />
                                                    </button>
                                                )}
                                            </div>

                                            {!sourceProduct ? (
                                                <ProductAutocomplete
                                                    ref={sourceSearchRef}
                                                    allProducts={allProducts}
                                                    value={sourceProduct?.id || null}
                                                    onChange={(productId) => {
                                                        const p = allProducts.find(prod => prod.id === productId);
                                                        if (p) {
                                                            setSourceProduct(p);
                                                            const map = mappings.find(m => m.source_product_id === p.id);
                                                            if (map) {
                                                                const mappedDest = allProducts.find(prod => prod.id === map.dest_product_id);
                                                                if (mappedDest) {
                                                                    setDestProduct(mappedDest);
                                                                    setMultiplier(map.multiplier || (p.multiplier > 1 ? p.multiplier : 50));
                                                                    showToast(`⚡ Đã tự động chọn "${mappedDest.name}" theo liên kết xé lẻ!`);
                                                                    setTimeout(() => sourceQtyRef.current?.focus(), 50);
                                                                    return;
                                                                }
                                                            }
                                                            if (p.multiplier > 1) setMultiplier(p.multiplier);
                                                            setTimeout(() => sourceQtyRef.current?.focus(), 50);
                                                        }
                                                    }}
                                                    placeholder="Tìm sản phẩm nguyên bao..."
                                                    className="w-full"
                                                />
                                            ) : (
                                                <m.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="bg-primary/[0.06] p-3.5 rounded-xl border border-primary/15 w-full space-y-2">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="text-sm font-black text-primary uppercase leading-tight truncate">{sourceProduct.name}</div>
                                                        {currentSourceMapping && (
                                                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[9px] font-black uppercase flex items-center gap-1 shrink-0 border border-emerald-500/20">
                                                                <CheckCircle2 size={10} /> Đã liên kết
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-5">
                                                        <div>
                                                            <div className="text-[9.5px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Tồn hiện tại</div>
                                                            <div className="text-base font-black text-slate-900 dark:text-white tabular-nums">{sourceProduct.stock} <span className="text-[10px] font-bold text-slate-400">{sourceProduct.unit}</span></div>
                                                        </div>
                                                        <div className="w-px h-7 bg-primary/15" />
                                                        <div>
                                                            <div className="text-[9.5px] font-extrabold text-amber-600 dark:text-amber-400 uppercase tracking-wider">Giá vốn (Bao)</div>
                                                            <div className="text-base font-black text-amber-600 dark:text-amber-400 tabular-nums">{formatNumber(sourceProduct.cost_price)} <span className="text-[10px]">đ</span></div>
                                                        </div>
                                                    </div>
                                                </m.div>
                                            )}

                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-[9.5px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Mất đi (Số bao xuất)</label>
                                                    <div className="relative">
                                                        <input
                                                            ref={sourceQtyRef}
                                                            type="number"
                                                            className="w-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl py-2.5 pl-3.5 pr-12 font-black text-lg text-amber-600 dark:text-amber-400 outline-none tabular-nums transition-all"
                                                            value={sourceQty}
                                                            onChange={e => setSourceQty(e.target.value)}
                                                            onKeyDown={e => e.key === 'Enter' && multiplierRef.current?.focus()}
                                                            onFocus={e => e.target.select()}
                                                        />
                                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-extrabold text-slate-400 uppercase">{sourceProduct?.unit || 'Bao'}</span>
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-[9.5px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Dự kiến (Kg lẻ/bao)</label>
                                                    <div className="relative">
                                                        <input
                                                            ref={multiplierRef}
                                                            type="number"
                                                            className="w-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl py-2.5 pl-3.5 pr-16 font-black text-lg text-primary outline-none tabular-nums transition-all"
                                                            value={multiplier}
                                                            onChange={e => setMultiplier(e.target.value)}
                                                            onKeyDown={e => e.key === 'Enter' && destSearchRef.current?.focus()}
                                                            onFocus={e => e.target.select()}
                                                        />
                                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-extrabold text-slate-400 uppercase">Ký/Bao</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* DESTINATION PRODUCT CARD */}
                                        <div
                                            className={cn(
                                                "rounded-2xl p-4 border transition-all flex flex-col gap-3.5 relative focus-within:z-50 bg-black/[0.02] dark:bg-white/[0.03]",
                                                destProduct ? "border-primary/45" : "border-black/[0.07] dark:border-white/[0.08]"
                                            )}
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-7 h-7 rounded-lg bg-primary/12 text-primary flex items-center justify-center">
                                                        <ArrowRight size={15} />
                                                    </div>
                                                    <h3 className="font-black text-xs uppercase tracking-wider text-slate-800 dark:text-slate-100">Sản phẩm Đích (Lẻ)</h3>
                                                </div>
                                                {destProduct && (
                                                    <button
                                                        onClick={() => setDestProduct(null)}
                                                        className="p-1.5 hover:bg-rose-500/10 text-rose-500 rounded-lg transition-colors"
                                                        title="Chọn lại sản phẩm đích"
                                                    >
                                                        <RotateCcw size={14} />
                                                    </button>
                                                )}
                                            </div>

                                            {!destProduct ? (
                                                <ProductAutocomplete
                                                    ref={destSearchRef}
                                                    allProducts={allProducts}
                                                    value={destProduct?.id || null}
                                                    onChange={(productId) => {
                                                        const p = allProducts.find(prod => prod.id === productId);
                                                        if (p) {
                                                            setDestProduct(p);
                                                            setTimeout(() => destQtyRef.current?.focus(), 50);
                                                        }
                                                    }}
                                                    placeholder="Tìm sản phẩm ký lẻ..."
                                                    className="w-full"
                                                />
                                            ) : (
                                                <m.div initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} className="bg-primary/[0.06] p-3.5 rounded-xl border border-primary/15 w-full space-y-2">
                                                    <div className="text-sm font-black text-primary uppercase leading-tight truncate">{destProduct.name}</div>
                                                    <div className="flex items-center gap-5">
                                                        <div>
                                                            <div className="text-[9.5px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Tồn hiện tại</div>
                                                            <div className="text-base font-black text-slate-900 dark:text-white tabular-nums">{destProduct.stock} <span className="text-[10px] font-bold text-slate-400">{destProduct.unit}</span></div>
                                                        </div>
                                                        <div className="w-px h-7 bg-primary/15" />
                                                        <div>
                                                            <div className="text-[9.5px] font-extrabold text-sky-600 dark:text-sky-400 uppercase tracking-wider">Giá vốn lẻ (Dự tính)</div>
                                                            <div className="text-base font-black text-sky-600 dark:text-sky-400 tabular-nums">
                                                                {sourceProduct && destQtyActual > 0
                                                                    ? formatNumber((sourceProduct.cost_price * sourceQty) / destQtyActual)
                                                                    : 0
                                                                } <span className="text-[10px]">đ/kg</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </m.div>
                                            )}

                                            {/* Mapping Quick Save / Status */}
                                            {sourceProduct && destProduct && (
                                                <div className="flex items-center justify-between text-[11px] px-0.5">
                                                    {isCurrentPairMapped ? (
                                                        <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1.5">
                                                            <CheckCircle2 size={13} /> Đã lưu mặc định ({multiplier} {destProduct.unit}/{sourceProduct.unit})
                                                        </span>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={handleQuickSaveCurrentMapping}
                                                            className="text-primary hover:underline font-extrabold flex items-center gap-1.5 transition-all text-[11px]"
                                                        >
                                                            <BookmarkPlus size={13} /> Lưu cặp liên kết mặc định
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => setIsMappingModalOpen(true)}
                                                        className="text-slate-500 hover:text-slate-900 dark:hover:text-white text-[10px] font-bold flex items-center gap-1 ml-auto"
                                                    >
                                                        <LinkIcon size={11} /> Cài đặt
                                                    </button>
                                                </div>
                                            )}

                                            <div>
                                                <div className="flex items-center justify-between mb-1">
                                                    <label className="text-[9.5px] font-extrabold text-primary uppercase tracking-wider">Nhận được (Thực tế sau hao hụt)</label>
                                                    {sourceProduct && destQtyActual > 0 && (
                                                        <span className="text-[9.5px] font-extrabold uppercase">
                                                            {destQtyActual === sourceQty * multiplier ? (
                                                                <span className="text-emerald-600 dark:text-emerald-400">Đủ 100%</span>
                                                            ) : destQtyActual < sourceQty * multiplier ? (
                                                                <span className="text-rose-500">Hao hụt: {(sourceQty * multiplier - destQtyActual).toFixed(2)} {destProduct?.unit}</span>
                                                            ) : (
                                                                <span className="text-sky-500">Dôi dư: {(destQtyActual - sourceQty * multiplier).toFixed(2)} {destProduct?.unit}</span>
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="relative">
                                                    <input
                                                        ref={destQtyRef}
                                                        type="number"
                                                        className="w-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl py-2.5 pl-3.5 pr-12 font-black text-lg text-primary outline-none tabular-nums transition-all"
                                                        value={destQtyActual}
                                                        onChange={e => setDestQtyActual(e.target.value)}
                                                        onKeyDown={e => e.key === 'Enter' && noteRef.current?.focus()}
                                                        onFocus={e => e.target.select()}
                                                    />
                                                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-extrabold text-primary uppercase">{destProduct?.unit || 'Kg'}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* NOTE */}
                                        <div>
                                            <label className="block text-[9.5px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 px-0.5">Ghi chú quan trọng</label>
                                            <textarea
                                                ref={noteRef}
                                                className="w-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl px-3.5 py-2.5 outline-none font-medium text-xs min-h-[58px] resize-none text-slate-900 dark:text-white placeholder:text-slate-400 transition-all"
                                                placeholder="Ví dụ: Xẻ đợt hàng nhập ngày 20/10, hao hụt do rơi vãi..."
                                                value={note}
                                                onChange={e => setNote(e.target.value)}
                                                onKeyDown={e => e.key === 'Enter' && e.ctrlKey && (editingHistoryItem ? handleUpdateHistory() : addToQueue())}
                                            />
                                        </div>
                                    </div>

                                    {/* PINNED SUBMIT BAR — NEVER CLIPPED */}
                                    <div className="shrink-0 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center gap-2.5">
                                        {editingHistoryItem && (
                                            <m.button
                                                whileTap={{ scale: 0.98 }}
                                                onClick={() => {
                                                    setEditingHistoryItem(null);
                                                    setSourceProduct(null);
                                                    setNote('');
                                                    setMode('history');
                                                }}
                                                className="px-4 py-3 rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-black uppercase text-[11px] tracking-wider hover:bg-rose-500/15 transition-all"
                                            >
                                                Hủy Sửa
                                            </m.button>
                                        )}
                                        <m.button
                                            whileHover={{ scale: (!sourceProduct || !destProduct || destQtyActual <= 0) ? 1 : 1.01 }}
                                            whileTap={{ scale: (!sourceProduct || !destProduct || destQtyActual <= 0) ? 1 : 0.99 }}
                                            onClick={editingHistoryItem ? handleUpdateHistory : addToQueue}
                                            disabled={!sourceProduct || !destProduct || destQtyActual <= 0}
                                            className="flex-1 bg-primary hover:opacity-95 text-white rounded-xl py-3 px-5 transition-all flex items-center justify-center gap-2.5 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                                        >
                                            {editingHistoryItem ? <Save size={17} /> : <Plus size={17} />}
                                            <span className="text-xs font-black uppercase tracking-wider">
                                                {editingHistoryItem ? 'Cập nhật & Cân Bằng Kho' : 'Thêm vào danh sách chờ'}
                                            </span>
                                        </m.button>
                                    </div>
                                </div>

                                {/* RIGHT COLUMN: PENDING QUEUE */}
                                <div className="lg:col-span-7 flex flex-col border border-black/[0.07] dark:border-white/[0.08] rounded-2xl p-4 md:p-5 overflow-hidden bg-black/[0.015] dark:bg-white/[0.015] min-h-0">
                                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 rounded-xl bg-primary/12 text-primary flex items-center justify-center">
                                                <ListChecks size={18} />
                                            </div>
                                            <div>
                                                <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">Danh sách chờ quy đổi</h2>
                                                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                                    {pendingItems.length > 0 ? `Đang có ${pendingItems.length} mặt hàng trong hàng đợi` : 'Chưa có mặt hàng nào'}
                                                </p>
                                            </div>
                                        </div>
                                        {pendingItems.length > 0 && (
                                            <m.button
                                                whileHover={{ y: -1 }}
                                                whileTap={{ scale: 0.98 }}
                                                onClick={handleBulkSubmit}
                                                disabled={isSubmitting}
                                                className="bg-primary hover:opacity-95 text-white rounded-xl py-2.5 px-5 font-black uppercase tracking-wider text-xs transition-all flex items-center gap-2 disabled:opacity-50 shadow-sm"
                                            >
                                                {isSubmitting ? <RefreshCw size={15} className="animate-spin" /> : <Save size={15} />}
                                                Xác nhận Lưu ({pendingItems.length})
                                            </m.button>
                                        )}
                                    </div>

                                    {pendingItems.length === 0 ? (
                                        <div className="flex-1 flex flex-col items-center justify-center text-center py-12 space-y-3">
                                            <div className="w-14 h-14 rounded-2xl bg-primary/12 text-primary flex items-center justify-center">
                                                <ListChecks size={28} />
                                            </div>
                                            <div>
                                                <span className="font-black text-xs uppercase tracking-[0.2em] text-slate-800 dark:text-slate-100 block">Trống danh sách chờ</span>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                                                    Chọn sản phẩm bên trái hoặc sử dụng AI Scan để tự động thêm các mặt hàng xé lẻ
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setIsAiScanModalOpen(true)}
                                                className="px-4 py-2.5 rounded-xl bg-primary hover:opacity-95 text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm active:scale-95 transition-all mt-1"
                                            >
                                                <Sparkles size={14} /> Quét Ảnh Bằng AI Ngay
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="flex-1 overflow-y-auto no-scrollbar pt-2">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="text-[10.5px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-black/[0.06] dark:border-white/[0.08]">
                                                        <th className="px-4 py-2.5">Mặt hàng quy đổi</th>
                                                        <th className="px-4 py-2.5">S.Lượng Xuất</th>
                                                        <th className="px-4 py-2.5">Kết Quả Nhận</th>
                                                        <th className="px-4 py-2.5">Giá Vốn Dự Tính</th>
                                                        <th className="px-4 py-2.5 text-center">Xóa</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                                                    {pendingItems.map((item) => (
                                                        <tr key={item.id} className="group hover:bg-primary/[0.04] transition-colors">
                                                            <td className="px-4 py-3">
                                                                <div className="flex flex-col">
                                                                    <span className="font-black text-xs text-slate-900 dark:text-white uppercase">{item.source_product.name}</span>
                                                                    <div className="flex items-center gap-1 mt-0.5">
                                                                        <ArrowRight size={10} className="text-primary" />
                                                                        <span className="font-bold text-[10.5px] text-primary uppercase">{item.dest_product.name}</span>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <span className="font-black text-sm text-amber-600 dark:text-amber-400 tabular-nums">{item.source_qty}</span>
                                                                <span className="text-[10px] font-bold text-slate-400 uppercase ml-1">{item.source_product.unit}</span>
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <span className="font-black text-sm text-primary tabular-nums">{item.dest_qty_actual}</span>
                                                                <span className="text-[10px] font-bold text-slate-400 uppercase ml-1">{item.dest_product.unit}</span>
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <div className="flex flex-col">
                                                                    <span className="font-black text-sm text-sky-600 dark:text-sky-400 tabular-nums">{formatNumber(item.cost_price_dest)} đ</span>
                                                                    <span className="text-[9.5px] font-semibold text-slate-400 uppercase">Mỗi {item.dest_product.unit}</span>
                                                                </div>
                                                            </td>
                                                            <td className="px-4 py-3 text-center">
                                                                <button
                                                                    onClick={() => removeFromQueue(item.id)}
                                                                    className="p-1.5 hover:bg-rose-500/10 text-rose-500 rounded-lg transition-all"
                                                                >
                                                                    <Trash2 size={15} />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </m.div>
                    ) : (
                        <m.div
                            key="history"
                            initial={{ opacity: 0, scale: 0.99 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.99 }}
                            className="flex-1 flex flex-col overflow-hidden"
                        >
                            <div className="px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between shrink-0">
                                <div className="flex items-center gap-3">
                                    <h3 className="font-black text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300">Nhật ký quy đổi</h3>
                                    
                                    {/* Dropdown Calendar Trigger */}
                                    <div className="relative" ref={calendarRef}>
                                        <button
                                            onClick={() => setShowCalendar(!showCalendar)}
                                            className="px-3.5 py-1.5 bg-primary/10 border border-primary/20 hover:bg-primary/15 text-primary rounded-xl text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 transition-all"
                                        >
                                            <Calendar size={14} />
                                            {selectedDate
                                                ? `Ngày: ${new Date(selectedDate).toLocaleDateString('vi-VN')}`
                                                : 'Tất cả các ngày'}
                                        </button>

                                        <AnimatePresence>
                                            {showCalendar && (
                                                <m.div
                                                    initial={{ opacity: 0, y: 8 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, y: 8 }}
                                                    className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl border border-black/[0.08] dark:border-white/[0.1] shadow-2xl absolute left-0 mt-2 w-[330px] p-4 z-50 flex flex-col gap-3.5"
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <h4 className="font-black text-xs uppercase tracking-wider text-primary">Bộ lọc ngày</h4>
                                                        <button
                                                            onClick={() => {
                                                                setSelectedDate(null);
                                                                setShowCalendar(false);
                                                            }}
                                                            className={cn(
                                                                "px-3 py-1 rounded-xl text-[10.5px] font-extrabold uppercase tracking-wider transition-all border",
                                                                selectedDate === null
                                                                    ? "bg-primary text-white border-primary"
                                                                    : "bg-black/[0.03] dark:bg-white/[0.05] hover:bg-primary/10 text-slate-600 dark:text-slate-300 border-black/[0.06] dark:border-white/[0.08]"
                                                            )}
                                                        >
                                                            Xem tất cả
                                                        </button>
                                                    </div>

                                                    {/* Month Selector */}
                                                    <div className="flex items-center justify-between px-1 py-2 border-y border-black/[0.06] dark:border-white/[0.08]">
                                                        <button onClick={handlePrevMonth} className="p-1.5 hover:bg-primary/10 rounded-lg text-primary transition-all">
                                                            <ChevronLeft size={17} />
                                                        </button>
                                                        <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                                                            Tháng {currentMonth.getMonth() + 1}, {currentMonth.getFullYear()}
                                                        </span>
                                                        <button onClick={handleNextMonth} className="p-1.5 hover:bg-primary/10 rounded-lg text-primary transition-all">
                                                            <ChevronRight size={17} />
                                                        </button>
                                                    </div>

                                                    {/* Days of Week Header */}
                                                    <div className="grid grid-cols-7 text-center gap-1">
                                                        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => (
                                                            <span key={d} className="text-[10px] font-extrabold text-slate-400 uppercase py-1">{d}</span>
                                                        ))}
                                                    </div>

                                                    {/* Calendar Grid Cells */}
                                                    <div className="grid grid-cols-7 gap-1 text-center">
                                                        {calendarDays.map((cell, idx) => {
                                                            const dStr = cell.date.toISOString().split('T')[0];
                                                            const hasConversions = datesWithConversions.has(dStr);
                                                            const isSelected = selectedDate === dStr;
                                                            const isToday = new Date().toISOString().split('T')[0] === dStr;
                                                            
                                                            return (
                                                                <button
                                                                    key={idx}
                                                                    onClick={() => {
                                                                        setSelectedDate(dStr);
                                                                        setShowCalendar(false);
                                                                    }}
                                                                    className={cn(
                                                                        "aspect-square rounded-xl text-xs font-black flex flex-col items-center justify-center relative transition-all border border-transparent py-2",
                                                                        !cell.isCurrentMonth && "opacity-30",
                                                                        isSelected
                                                                            ? "bg-primary text-white shadow-sm"
                                                                            : isToday
                                                                                ? "bg-primary/12 text-primary border-primary/25"
                                                                                : "hover:bg-primary/10 text-slate-700 dark:text-slate-300",
                                                                    )}
                                                                >
                                                                    <span>{cell.date.getDate()}</span>
                                                                    {hasConversions && (
                                                                        <span className={cn(
                                                                            "w-1.5 h-1.5 rounded-full absolute bottom-1",
                                                                            isSelected ? "bg-white" : "bg-emerald-500"
                                                                        )} />
                                                                    )}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </m.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                </div>

                                <button
                                    onClick={fetchHistory}
                                    className="p-2 text-primary hover:bg-primary/10 rounded-xl transition-all"
                                    title="Làm mới"
                                >
                                    <RotateCw size={16} />
                                </button>
                            </div>
                            
                            <div className="flex-1 flex flex-col overflow-hidden p-4 md:p-5">
                                <div className="w-full flex-1 flex flex-col overflow-hidden border border-black/[0.06] dark:border-white/[0.08] rounded-2xl bg-black/[0.015] dark:bg-white/[0.015]">
                                    <div className="flex-1 overflow-y-auto no-scrollbar">
                                        {isLoadingHistory ? (
                                            <div className="h-full flex items-center justify-center py-20">
                                                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                                            </div>
                                        ) : history.length === 0 ? (
                                            <div className="h-full flex flex-col items-center justify-center text-slate-400 py-20">
                                                <History size={40} strokeWidth={1.5} className="mb-3 opacity-50" />
                                                <span className="font-black text-xs uppercase tracking-[0.25em]">Trống nhật ký</span>
                                            </div>
                                        ) : (
                                            <table className="w-full text-left border-collapse">
                                                <thead className="sticky top-0 bg-black/[0.025] dark:bg-white/[0.03] backdrop-blur-md z-10 border-b border-black/[0.06] dark:border-white/[0.08]">
                                                    <tr>
                                                        <th className="px-4 py-3 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Thời gian</th>
                                                        <th className="px-4 py-3 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Nội dung quy đổi</th>
                                                        <th className="px-4 py-3 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">Tỷ lệ & Hiệu quả</th>
                                                        <th className="px-4 py-3 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">Giá vốn lẻ</th>
                                                        <th className="px-4 py-3 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">Ghi chú</th>
                                                        <th className="px-4 py-3 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">Thao tác</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                                                    {Object.keys(groupedHistory).length === 0 ? (
                                                        <tr>
                                                            <td colSpan={6} className="px-6 py-12 text-center text-xs text-slate-500 italic">
                                                                Không có lịch sử quy đổi trong ngày đã chọn
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        Object.entries(groupedHistory).map(([dateLabel, items]) => (
                                                            <React.Fragment key={dateLabel}>
                                                                <tr className="bg-black/[0.02] dark:bg-white/[0.025]">
                                                                    <td colSpan={6} className="px-4 py-2 border-y border-black/[0.05] dark:border-white/[0.06]">
                                                                        <div className="flex items-center gap-2">
                                                                            <Calendar size={12} className="text-primary" />
                                                                            <span className="font-black text-[11px] text-primary uppercase">{dateLabel}</span>
                                                                            <span className="px-2 py-0.5 rounded-full bg-primary/12 text-primary text-[9.5px] font-extrabold">{items.length} quy đổi</span>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                                {items.map(item => {
                                                                    const loss = (item.source_qty * item.multiplier) - item.dest_qty_actual;
                                                                    return (
                                                                        <tr key={item.id} className="group hover:bg-primary/[0.04] transition-colors">
                                                                            <td className="px-4 py-3">
                                                                                <div className="font-black text-xs text-slate-900 dark:text-white tabular-nums">
                                                                                    {new Date(item.date).toLocaleDateString('vi-VN')}
                                                                                </div>
                                                                                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                                                                                    {new Date(item.date).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                                                                                </div>
                                                                            </td>
                                                                            <td className="px-4 py-3">
                                                                                <div className="flex items-center gap-2.5">
                                                                                    <div className="flex flex-col">
                                                                                        <span className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase">{item.source_product_name}</span>
                                                                                        <span className="text-[10.5px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">-{item.source_qty} bao</span>
                                                                                    </div>
                                                                                    <ArrowRight size={12} className="text-slate-400 shrink-0" />
                                                                                    <div className="flex flex-col">
                                                                                        <span className="text-xs font-black text-primary uppercase">{item.dest_product_name}</span>
                                                                                        <span className="text-[10.5px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">+{item.dest_qty_actual} kg</span>
                                                                                    </div>
                                                                                </div>
                                                                            </td>
                                                                            <td className="px-4 py-3 text-right">
                                                                                <div className="text-xs font-black text-slate-900 dark:text-white tabular-nums">1 Bao = {item.multiplier} Kg</div>
                                                                                <div className={cn(
                                                                                    "text-[10px] font-extrabold uppercase mt-0.5",
                                                                                    loss <= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"
                                                                                )}>
                                                                                    {loss > 0 ? `Hao hụt ${loss.toFixed(2)}kg` : `Đủ số lượng`}
                                                                                </div>
                                                                            </td>
                                                                            <td className="px-4 py-3 text-right">
                                                                                <div className="text-xs font-black text-sky-600 dark:text-sky-400 tabular-nums">
                                                                                    {formatNumber(item.dest_qty_actual > 0 ? (item.cost_price_at_conversion * item.source_qty / item.dest_qty_actual) : 0)} đ
                                                                                </div>
                                                                                <div className="text-[9.5px] font-semibold text-slate-400 uppercase mt-0.5">Giá vốn lẻ</div>
                                                                            </td>
                                                                            <td className="px-4 py-3 text-center">
                                                                                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 max-w-[150px] truncate mx-auto italic">
                                                                                    {item.note || '---'}
                                                                                </p>
                                                                            </td>
                                                                            <td className="px-4 py-3 text-center">
                                                                                <div className="flex items-center justify-center gap-1 opacity-70 group-hover:opacity-100 transition-all">
                                                                                    <button
                                                                                        onClick={() => startEditingHistory(item)}
                                                                                        className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-primary hover:bg-primary/10 transition-all"
                                                                                        title="Sửa bản ghi này"
                                                                                    >
                                                                                        <Edit3 size={14} />
                                                                                    </button>
                                                                                    <button
                                                                                        onClick={() => handleDeleteHistory(item.id)}
                                                                                        className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-500 hover:bg-rose-500/10 transition-all"
                                                                                        title="Xóa và hoàn kho"
                                                                                    >
                                                                                        <Trash2 size={14} />
                                                                                    </button>
                                                                                </div>
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })}
                                                            </React.Fragment>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </m.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Cài đặt liên kết xé lẻ modal */}
            <StockConversionMappingModal
                isOpen={isMappingModalOpen}
                onClose={() => setIsMappingModalOpen(false)}
                mappings={mappings}
                onSaveMappings={handleSaveMappings}
                allProducts={allProducts}
                showToast={showToast}
            />

            {/* AI Scan xé lẻ modal */}
            <AIScanStockConversionModal
                isOpen={isAiScanModalOpen}
                onClose={() => setIsAiScanModalOpen(false)}
                allProducts={allProducts}
                mappings={mappings}
                onAddBatchToQueue={(newItems) => {
                    setPendingItems(prev => [...newItems, ...prev]);
                }}
                onSaveMappingQuick={handleSaveMappingQuick}
                showToast={showToast}
                settings={settings}
            />
        </div>
    </div>
    );
}
