import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    Search, Plus, Warehouse, Minus, X, ClipboardList, Trash2,
    Save, History, Package, ArrowRight, RotateCcw,
    CheckCircle2, AlertTriangle, Info, ArrowLeftRight,
    Calendar, Filter
} from 'lucide-react';
import { formatNumber, cn } from '../../lib/utils';
import ProductEditModal from '../../components/modals/ProductEditModal';
import Toast from '../../components/widgets/Toast';
import { useQueryClient } from '@tanstack/react-query';
import CategoryIcon from '../../components/widgets/CategoryIcon';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

export default function InventoryAudit() {
    const isGlassTheme = useGlassTheme();
    const cardGlassStyle = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });
    const queryClient = useQueryClient();
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [isProductModalOpen, setIsProductModalOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [isSearching, setIsSearching] = useState(false);
    const [toast, setToast] = useState(null);
    const [activeIndex, setActiveIndex] = useState(0);

    const [mode, setMode] = useState('audit'); // 'audit' or 'history'
    const [historyItems, setHistoryItems] = useState([]);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const [selectedAudit, setSelectedAudit] = useState(null);
    const [filterStartDate, setFilterStartDate] = useState('');
    const [filterEndDate, setFilterEndDate] = useState('');
    const [filterSearch, setFilterSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
    const [categories, setCategories] = useState([]);
    const [selectedCategoryId, setSelectedCategoryId] = useState(null);

    const [auditItems, setAuditItems] = useState(() => {
        const saved = localStorage.getItem('web_inventory_audit');
        return saved ? JSON.parse(saved) : [];
    });

    const [note, setNote] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [allProducts, setAllProducts] = useState([]);
    const [auditFilter, setAuditFilter] = useState('audited'); // 'audited' or 'remaining'
    const [isLoadingRemaining, setIsLoadingRemaining] = useState(false);
    const [displayLimit, setDisplayLimit] = useState(100);
    const [auditedTodayIds, setAuditedTodayIds] = useState(new Set());
    const [audited7DaysIds, setAudited7DaysIds] = useState(new Set());
    const [recentFilter, setRecentFilter] = useState('all'); // 'all', 'audited', 'pending', 'never'

    const remainingProducts = React.useMemo(() => {
        return allProducts.filter(p => !auditItems.find(ai => ai.product_id === p.id));
    }, [allProducts, auditItems]);

    const recentStats = React.useMemo(() => {
        const audited = remainingProducts.filter(p => p.latest_audit).length;
        const pending = remainingProducts.filter(p => !p.latest_audit).length;
        return { audited, pending };
    }, [remainingProducts]);

    const fetchRecentAudits = async () => {
        const today = new Date();
        const start = new Date();
        start.setDate(today.getDate() - 7);

        const startStr = start.toISOString().split('T')[0];
        const endStr = today.toISOString().split('T')[0];

        try {
            const res = await axios.get(`/api/inventory/audits?start_date=${startStr}&end_date=${endStr}&limit=500`);
            const ids7d = new Set();
            const idsToday = new Set();
            const todayStr = today.toISOString().split('T')[0];

            (res.data.items || []).forEach(audit => {
                const isToday = audit.date && audit.date.startsWith(todayStr);
                (audit.details || []).forEach(detail => {
                    ids7d.add(detail.product_id);
                    if (isToday) idsToday.add(detail.product_id);
                });
            });
            setAudited7DaysIds(ids7d);
            setAuditedTodayIds(idsToday);
        } catch (err) {
            console.error('Error fetching recent audits:', err);
        }
    };

    const fetchAllProducts = async () => {
        setIsLoadingRemaining(true);
        try {
            const res = await axios.get('/api/products?limit=5000');
            setAllProducts(res.data.items || res.data);
        } catch (err) {
            console.error('Error fetching products:', err);
        } finally {
            setIsLoadingRemaining(false);
        }
    };

    const fetchCategories = async () => {
        try {
            const res = await axios.get('/api/categories');
            setCategories(res.data);
        } catch (err) {
            console.error('Error fetching categories:', err);
        }
    };

    useEffect(() => {
        if (mode === 'audit') {
            fetchAllProducts();
            fetchRecentAudits();
            fetchCategories();
        }
    }, [mode]);

    const searchInputRef = useRef(null);
    const firstInputRef = useRef(null);
    const activeItemRef = useRef(null);

    const { totalThung, totalLe } = React.useMemo(() => {
        return auditItems.reduce((acc, item) => {
            const m = item.multiplier || 1;
            if (m > 1) {
                acc.totalThung += Math.floor(item.actual_stock / m);
                acc.totalLe += item.actual_stock % m;
            } else {
                acc.totalLe += item.actual_stock;
            }
            return acc;
        }, { totalThung: 0, totalLe: 0 });
    }, [auditItems]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'F2') {
                e.preventDefault();
                searchInputRef.current?.focus();
            } else if (e.key === 'F12') {
                e.preventDefault();
                if (auditItems.length > 0) handleSubmitAudit();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [auditItems]);

    // Focus only once on mount
    useEffect(() => {
        setTimeout(() => searchInputRef.current?.focus(), 300);
    }, []);

    useEffect(() => {
        localStorage.setItem('web_inventory_audit', JSON.stringify(auditItems));
    }, [auditItems]);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 1024);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        if (mode === 'history') {
            if (currentPage === 1 || isSearching) {
                fetchHistory(1);
            } else {
                fetchHistory(currentPage);
            }
        }
    }, [mode, filterStartDate, filterEndDate, filterSearch, currentPage]);

    const fetchHistory = async (page = 1) => {
        setIsLoadingHistory(true);
        try {
            const limit = 20;
            let url = `/api/inventory/audits?page=${page}&limit=${limit}`;
            if (filterStartDate) url += `&start_date=${filterStartDate}`;
            if (filterEndDate) url += `&end_date=${filterEndDate}`;
            if (filterSearch) url += `&search=${filterSearch}`;

            const res = await axios.get(url);

            if (isMobile && page > 1) {
                setHistoryItems(prev => [...prev, ...res.data.items]);
            } else {
                setHistoryItems(res.data.items);
            }
            setTotalPages(res.data.pages);
        } catch (err) {
            console.error(err);
            showToast('Lỗi khi tải lịch sử', 'error');
        } finally {
            setIsLoadingHistory(false);
        }
    };

    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    const clearFilters = () => {
        setFilterStartDate('');
        setFilterEndDate('');
        setFilterSearch('');
        setCurrentPage(1);
    };

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            if (searchTerm.trim().length >= 2) {
                performSearch(searchTerm);
                setActiveIndex(0);
            } else {
                setSearchResults([]);
                setActiveIndex(0);
            }
        }, 300);
        return () => clearTimeout(delayDebounceFn);
    }, [searchTerm]);

    useEffect(() => {
        if (activeItemRef.current) {
            activeItemRef.current.scrollIntoView({
                block: 'nearest',
                behavior: 'smooth'
            });
        }
    }, [activeIndex]);

    const performSearch = async (term) => {
        setIsSearching(true);
        try {
            const res = await axios.get(`/api/inventory/products/search?search=${term}`);
            setSearchResults(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setIsSearching(false);
        }
    };

    const addToAudit = (product) => {
        const existingIdx = auditItems.findIndex(i => i.product_id === product.id);
        if (existingIdx > -1) {
            showToast(`${product.name} đã có trong danh sách`, 'info');
        } else {
            const newItem = {
                product_id: product.id,
                name: product.name,
                code: product.code,
                unit: product.unit,
                secondary_unit: product.secondary_unit,
                multiplier: product.multiplier || 1,
                system_stock: product.stock,
                actual_stock: product.stock
            };
            setAuditItems(prev => [newItem, ...prev]);
            setSearchTerm('');
            setSearchResults([]);
            setActiveIndex(0);
            // Wait for render then focus
            setTimeout(() => {
                firstInputRef.current?.focus();
                firstInputRef.current?.select();
            }, 100);
        }
    };

    const updateActualStock = (product_id, value) => {
        setAuditItems(prev => prev.map(item =>
            item.product_id === product_id ? { ...item, actual_stock: parseFloat(value) || 0 } : item
        ));
    };

    const removeItem = (product_id) => {
        setAuditItems(prev => prev.filter(item => item.product_id !== product_id));
    };

    const handleSubmitAudit = async () => {
        if (auditItems.length === 0) return;
        setIsSubmitting(true);
        try {
            const payload = {
                note: note || 'Kiểm kê kho từ giao diện Web',
                status: 'Completed',
                items: auditItems.map(i => ({
                    product_id: i.product_id,
                    actual_stock: i.actual_stock,
                    system_stock: i.system_stock
                }))
            };
            await axios.post('/api/inventory/audit', payload);
            queryClient.invalidateQueries(['products']);
            setAuditItems([]);
            setNote('');
            localStorage.removeItem('web_inventory_audit');
            showToast('Đã lưu phiếu kiểm kê thành công!');
            setMode('history');
        } catch (err) {
            showToast('Lỗi khi lưu phiếu kiểm kê', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const lossCount = auditItems.filter(i => (i.actual_stock - i.system_stock) < 0).length;

    return (
        <div className="pt-2 px-4 pb-3 w-full transition-colors duration-300 h-[calc(100vh-24px)] overflow-hidden flex flex-col font-sans relative">
            <div className="flex-1 flex flex-col overflow-hidden gap-3.5">
            {/* Compact Command Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 relative z-10 shrink-0 pt-1">
                <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0 border border-primary/15">
                        <Warehouse size={22} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight leading-snug pt-0.5">
                                KIỂM KÊ KHO HÀNG
                            </h1>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-primary/12 text-primary border border-primary/20">
                                {mode === 'audit' ? `${auditItems.length} đã chọn` : `${historyItems.length} phiếu`}
                            </span>
                        </div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                            {mode === 'audit' ? 'Đối chiếu tồn kho thực tế và tạo phiếu điều chỉnh' : 'Tra cứu lịch sử các đợt kiểm kê kho hàng'}
                        </p>
                    </div>
                </div>

                <div
                    style={isGlassTheme ? cardGlassStyle : undefined}
                    className={cn(
                        "inline-flex p-1 rounded-2xl border relative",
                        !isGlassTheme && "bg-white/90 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.08]"
                    )}
                >
                    <button
                        onClick={() => setMode('audit')}
                        className={cn(
                            "relative z-10 px-6 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-2",
                            mode === 'audit'
                                ? "text-white"
                                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                        )}
                    >
                        <ClipboardList size={14} />
                        KIỂM MỚI
                        {mode === 'audit' && (
                            <m.div
                                layoutId="auditModeIndicator"
                                className="absolute inset-0 bg-primary rounded-xl -z-10 shadow-xs"
                                transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                            />
                        )}
                    </button>
                    <button
                        onClick={() => setMode('history')}
                        className={cn(
                            "relative z-10 px-6 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-2",
                            mode === 'history'
                                ? "text-white"
                                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                        )}
                    >
                        <History size={14} />
                        LỊCH SỬ
                        {mode === 'history' && (
                            <m.div
                                layoutId="auditModeIndicator"
                                className="absolute inset-0 bg-primary rounded-xl -z-10 shadow-xs"
                                transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                            />
                        )}
                    </button>
                </div>
            </div>

            <div
                style={isGlassTheme ? cardGlassStyle : undefined}
                className={cn(
                    "flex-1 rounded-[24px] border overflow-hidden flex shadow-[0_12px_36px_-16px_rgba(0,0,0,0.1)] min-h-0",
                    !isGlassTheme && "bg-white/90 dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]"
                )}
            >
                {mode === 'audit' ? (
                    <>
                        {/* Sidebar: Search & Pending */}
                        <div className="w-[340px] xl:w-[380px] shrink-0 bg-black/[0.015] dark:bg-white/[0.015] border-r border-black/[0.06] dark:border-white/[0.08] flex flex-col p-4">
                            {/* Category Filter Bar */}
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-2">
                                <button
                                    onClick={() => setSelectedCategoryId(null)}
                                    className={cn(
                                        "px-2.5 py-1.5 rounded-xl text-[10px] font-extrabold uppercase transition-all flex items-center gap-1.5 whitespace-nowrap border",
                                        selectedCategoryId === null
                                            ? "bg-primary text-white border-primary shadow-xs"
                                            : "bg-black/[0.03] dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 border-black/[0.06] dark:border-white/[0.08] hover:border-primary/40"
                                    )}
                                >
                                    <Package size={12} />
                                    <span>Tất cả</span>
                                </button>
                                {categories.map((cat) => (
                                    <button
                                        key={cat.id}
                                        onClick={() => setSelectedCategoryId(cat.id === selectedCategoryId ? null : cat.id)}
                                        className={cn(
                                            "px-2.5 py-1.5 rounded-xl text-[10px] font-extrabold uppercase transition-all flex items-center gap-1.5 whitespace-nowrap border",
                                            selectedCategoryId === cat.id
                                                ? "bg-primary text-white border-primary shadow-xs"
                                                : "bg-black/[0.03] dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 border-black/[0.06] dark:border-white/[0.08] hover:border-primary/40"
                                        )}
                                    >
                                        <CategoryIcon name={cat.icon} size={12} />
                                        <span>{cat.name}</span>
                                    </button>
                                ))}
                            </div>

                            <div className="relative group mb-4">
                                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                                <input
                                    ref={searchInputRef}
                                    className="w-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl py-2.5 pl-10 pr-4 outline-none font-bold text-xs transition-all text-slate-900 dark:text-white placeholder:text-slate-400"
                                    placeholder="Tìm tên / mã sản phẩm..."
                                    value={searchTerm}
                                    onChange={e => setSearchTerm(e.target.value)}
                                    onKeyDown={e => {
                                        if (e.key === 'ArrowDown') {
                                            e.preventDefault();
                                            setActiveIndex(prev => Math.min(prev + 1, searchResults.length - 1));
                                        } else if (e.key === 'ArrowUp') {
                                            e.preventDefault();
                                            setActiveIndex(prev => Math.max(prev - 1, 0));
                                        } else if (e.key === 'Enter') {
                                            if (searchResults.length > 0) {
                                                addToAudit(searchResults[activeIndex]);
                                            }
                                        }
                                    }}
                                />
                                {isSearching && (
                                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                                        <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                                    </div>
                                )}

                                <AnimatePresence>
                                    {searchTerm.length >= 2 && (
                                        <m.div
                                            initial={{ opacity: 0, y: 6 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: 4 }}
                                            transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
                                            className="absolute top-full left-0 right-0 mt-2 frosted-glass dropdown-frosted-glass rounded-2xl shadow-2xl border border-black/[0.08] dark:border-white/[0.1] z-50 max-h-[320px] overflow-y-auto no-scrollbar p-1.5 space-y-0.5"
                                        >
                                            {searchResults.length === 0 && !isSearching ? (
                                                <div className="p-6 text-center text-slate-400 text-xs font-bold uppercase tracking-wider">Không tìm thấy sản phẩm</div>
                                            ) : (
                                                searchResults.map((p, index) => {
                                                    const isAdded = auditItems.find(ai => ai.product_id === p.id);
                                                    const isAuditedToday = auditedTodayIds.has(p.id);
                                                    const isActive = !isAdded && activeIndex === index;
                                                    return (
                                                        <button
                                                            key={p.id}
                                                            ref={activeIndex === index ? activeItemRef : null}
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                if (!isAdded) addToAudit(p);
                                                            }}
                                                            onMouseMove={(e) => {
                                                                if (!isAdded && activeIndex !== index && (e.movementX !== 0 || e.movementY !== 0)) {
                                                                    setActiveIndex(index);
                                                                }
                                                            }}
                                                            style={{ contain: 'layout style' }}
                                                            className={cn(
                                                                "pos-search-row relative w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left border select-none",
                                                                isAdded
                                                                    ? "opacity-45 cursor-default border-transparent bg-black/[0.02] dark:bg-white/[0.03]"
                                                                    : isActive
                                                                        ? "is-active cursor-pointer"
                                                                        : "border-transparent cursor-pointer"
                                                            )}
                                                        >
                                                            {!isAdded && (
                                                                <span
                                                                    className={cn(
                                                                        "pos-search-accent absolute left-1 top-2 bottom-2 w-[3px] rounded-full",
                                                                        isActive ? "opacity-100" : "opacity-0"
                                                                    )}
                                                                />
                                                            )}
                                                            <div className="flex-1 pl-1 min-w-0">
                                                                <div
                                                                    className="pos-search-title font-black text-xs text-slate-900 dark:text-slate-100 uppercase flex items-center gap-1.5 truncate"
                                                                    onDoubleClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setEditingProduct(p);
                                                                        setIsProductModalOpen(true);
                                                                    }}
                                                                >
                                                                    <span className="truncate">{p.name}</span>
                                                                    {isAdded && <span className="text-[8.5px] bg-emerald-500 text-white px-1.5 py-0.5 rounded-full whitespace-nowrap shrink-0">Đang chọn</span>}
                                                                    {isAuditedToday && !isAdded && <span className="text-[8.5px] bg-amber-500 text-white px-1.5 py-0.5 rounded-full whitespace-nowrap shrink-0">Đã kiểm</span>}
                                                                </div>
                                                                <div className="pos-search-sub text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                                                                    <span className="pos-search-code px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.08] text-[9.5px] font-bold">{p.code || '---'}</span>
                                                                    <span>•</span>
                                                                    <span className={cn("tabular-nums font-bold", p.stock <= 0 ? "text-rose-500" : "")}>Tồn: {p.stock} {p.unit}</span>
                                                                </div>
                                                            </div>
                                                            {!isAdded && (
                                                                <div className="pos-search-avatar w-6 h-6 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                                                                    <Plus size={13} strokeWidth={2.8} />
                                                                </div>
                                                            )}
                                                        </button>
                                                    );
                                                })
                                            )}
                                        </m.div>
                                    )}
                                </AnimatePresence>
                            </div>

                            <div className="flex-1 overflow-y-auto space-y-2 no-scrollbar min-h-0">
                                <div className="flex items-center justify-between px-1 mb-1">
                                    <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Sản phẩm đang chọn ({auditItems.length})</span>
                                    {auditItems.length > 0 && (
                                        <button onClick={() => setAuditItems([])} className="text-[10px] font-extrabold text-rose-500 uppercase hover:underline underline-offset-4">Xóa hết</button>
                                    )}
                                </div>

                                {auditItems.length === 0 ? (
                                    <div className="h-56 flex flex-col items-center justify-center text-slate-400 dark:text-slate-600">
                                        <div className="w-14 h-14 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] flex items-center justify-center mb-3">
                                            <Package size={28} strokeWidth={1.5} className="opacity-50" />
                                        </div>
                                        <p className="font-bold text-[11px] uppercase tracking-wider text-center px-6 leading-relaxed opacity-70">Chưa có sản phẩm nào trong danh sách</p>
                                    </div>
                                ) : (
                                    auditItems.map((item) => (
                                        <m.div
                                            key={item.product_id}
                                            layout
                                            className="p-3 rounded-xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] hover:border-primary/40 transition-all group"
                                        >
                                            <div className="flex justify-between items-start gap-2 mb-1.5">
                                                <div 
                                                    className="font-black text-xs text-slate-800 dark:text-slate-100 uppercase truncate cursor-pointer hover:text-primary transition-colors"
                                                    onDoubleClick={() => {
                                                        const p = allProducts.find(x => x.id === item.product_id);
                                                        if (p) {
                                                            setEditingProduct(p);
                                                            setIsProductModalOpen(true);
                                                        }
                                                    }}
                                                >
                                                    {item.name}
                                                </div>
                                                <button onClick={() => removeItem(item.product_id)} className="text-slate-400 hover:text-rose-500 transition-colors shrink-0">
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                            <div className="flex items-center justify-between text-[10px] font-semibold">
                                                <div className="text-slate-500 dark:text-slate-400">Mã: {item.code || '---'}</div>
                                                <div className="text-primary font-bold">Hệ thống: {item.system_stock} {item.unit}</div>
                                            </div>
                                        </m.div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Main Table Content */}
                        <div className="flex-1 flex flex-col min-h-0 bg-transparent overflow-hidden">
                            {/* Sticky Header Container */}
                            <div className="shrink-0 border-b border-black/[0.06] dark:border-white/[0.08] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <div className="inline-flex bg-black/[0.04] dark:bg-white/[0.06] p-1 rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                                        <button
                                            onClick={() => setAuditFilter('audited')}
                                            className={cn(
                                                "px-4 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider transition-all",
                                                auditFilter === 'audited' ? "bg-primary text-white shadow-xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                            )}
                                        >
                                            Đã kiểm ({auditItems.length})
                                        </button>
                                        <button
                                            onClick={() => setAuditFilter('remaining')}
                                            className={cn(
                                                "px-4 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider transition-all",
                                                auditFilter === 'remaining' ? "bg-primary text-white shadow-xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                            )}
                                        >
                                            Chưa kiểm ({allProducts.length - auditItems.length})
                                        </button>
                                    </div>

                                    {auditFilter === 'remaining' && (
                                        <div className="inline-flex bg-black/[0.03] dark:bg-white/[0.04] p-1 rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                                            <button
                                                onClick={() => setRecentFilter('all')}
                                                className={cn(
                                                    "px-3 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all",
                                                    recentFilter === 'all' ? "bg-primary/15 text-primary" : "text-slate-500 dark:text-slate-400"
                                                )}
                                            >
                                                Tất cả
                                            </button>
                                            <button
                                                onClick={() => setRecentFilter('audited')}
                                                className={cn(
                                                    "px-3 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all",
                                                    recentFilter === 'audited' ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : "text-slate-500 dark:text-slate-400"
                                                )}
                                            >
                                                Đã kiểm ({recentStats.audited})
                                            </button>
                                            <button
                                                onClick={() => setRecentFilter('never')}
                                                className={cn(
                                                    "px-3 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all",
                                                    recentFilter === 'never' ? "bg-rose-500/15 text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400"
                                                )}
                                            >
                                                Chưa bao giờ kiểm ({recentStats.pending})
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <m.button
                                    whileHover={{ y: -1 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => {
                                        setEditingProduct(null);
                                        setIsProductModalOpen(true);
                                    }}
                                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/10 hover:bg-primary text-primary hover:text-white border border-primary/20 font-black text-[10.5px] uppercase tracking-wider transition-all"
                                >
                                    <Plus size={14} />
                                    Thêm hàng mới
                                </m.button>
                            </div>

                            <div className="flex-1 overflow-y-auto no-scrollbar min-h-0">
                                <table className="w-full text-left border-separate border-spacing-0">
                                    <thead className="sticky top-0 z-20 bg-black/[0.025] dark:bg-white/[0.03] backdrop-blur-md">
                                        <tr>
                                            <th className="py-3 px-5 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-black/[0.06] dark:border-white/[0.08]">Sản phẩm</th>
                                            <th className="py-3 px-5 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-black/[0.06] dark:border-white/[0.08] text-center">Tồn hệ thống</th>
                                            <th className="py-3 px-5 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-black/[0.06] dark:border-white/[0.08] text-center w-72">
                                                {auditFilter === 'audited' ? 'Thực tế' : 'Thao tác'}
                                            </th>
                                            {auditFilter === 'audited' && (
                                                <th className="py-3 px-5 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-black/[0.06] dark:border-white/[0.08] text-center">Chênh lệch</th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                                        {auditFilter === 'remaining' ? (
                                            <>
                                                {allProducts
                                                    .filter(p => !auditItems.find(ai => ai.product_id === p.id))
                                                    .filter(p => !searchTerm || p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.code?.toLowerCase().includes(searchTerm.toLowerCase()))
                                                    .filter(p => !selectedCategoryId || p.category_id === selectedCategoryId)
                                                    .filter(p => {
                                                        if (recentFilter === 'audited') return !!p.latest_audit;
                                                        if (recentFilter === 'never') return !p.latest_audit;
                                                        return true;
                                                    })
                                                    .sort((a, b) => {
                                                        if (!a.latest_audit) return -1;
                                                        if (!b.latest_audit) return 1;
                                                        return new Date(a.latest_audit) - new Date(b.latest_audit);
                                                    })
                                                    .slice(0, displayLimit)
                                                    .map(product => {
                                                        const isAuditedToday = auditedTodayIds.has(product.id);
                                                        const lastAudit = product.latest_audit ? new Date(product.latest_audit) : null;
                                                        const daysSinceAudit = lastAudit ? Math.floor((new Date() - lastAudit) / (1000 * 60 * 60 * 24)) : null;

                                                        let statusColor = "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20";
                                                        let statusText = "CHƯA KIỂM";

                                                        if (isAuditedToday) {
                                                            statusColor = "bg-emerald-500 text-white border-emerald-500";
                                                            statusText = "HÔM NAY";
                                                        } else if (lastAudit) {
                                                            if (daysSinceAudit < 7) {
                                                                statusColor = "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20";
                                                                statusText = `< 7 NGÀY`;
                                                            } else if (daysSinceAudit < 30) {
                                                                statusColor = "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20";
                                                                statusText = `${daysSinceAudit} NGÀY QUA`;
                                                            } else {
                                                                statusColor = "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30";
                                                                statusText = `> 30 NGÀY`;
                                                            }
                                                        }
                                                        return (
                                                            <tr key={product.id} className="group hover:bg-primary/[0.04] transition-colors">
                                                                <td className="py-3.5 px-5">
                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                        <div 
                                                                            className="font-black text-xs text-slate-900 dark:text-white uppercase cursor-pointer hover:text-primary transition-colors"
                                                                            onDoubleClick={() => {
                                                                                setEditingProduct(product);
                                                                                setIsProductModalOpen(true);
                                                                            }}
                                                                        >
                                                                            {product.name}
                                                                        </div>
                                                                        <span className={cn("text-[9px] px-2 py-0.5 rounded-full font-extrabold uppercase tracking-wider border", statusColor)}>
                                                                            {statusText}
                                                                            {lastAudit && !isAuditedToday && (
                                                                                <span className="ml-1.5 opacity-70 font-bold border-l pl-1.5 border-current">
                                                                                    {lastAudit.toLocaleDateString('vi-VN')}
                                                                                </span>
                                                                            )}
                                                                        </span>
                                                                    </div>
                                                                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">Mã: {product.code || '---'} • Đơn vị: {product.unit}</div>
                                                                </td>
                                                                <td className="py-3.5 px-5 text-center">
                                                                    <span className="font-black text-sm text-slate-700 dark:text-slate-200 tabular-nums">{product.stock} <span className="text-[10px] font-bold text-slate-400 uppercase">{product.unit}</span></span>
                                                                </td>
                                                                <td className="py-3.5 px-5 text-center">
                                                                    <m.button
                                                                        whileHover={{ y: -1 }}
                                                                        whileTap={{ scale: 0.98 }}
                                                                        onClick={() => addToAudit(product)}
                                                                        className="px-4 py-1.5 bg-primary/10 text-primary border border-primary/20 rounded-xl font-black text-[10px] uppercase tracking-wider hover:bg-primary hover:text-white transition-all"
                                                                    >
                                                                        + Thêm vào phiếu
                                                                    </m.button>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })
                                                }
                                                {allProducts.filter(p => !auditItems.find(ai => ai.product_id === p.id)).length > displayLimit && (
                                                    <tr>
                                                        <td colSpan="3" className="p-6 text-center">
                                                            <button
                                                                onClick={() => setDisplayLimit(prev => prev + 200)}
                                                                className="px-6 py-2.5 bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/10 hover:text-primary rounded-xl font-extrabold text-[11px] uppercase tracking-wider text-slate-600 dark:text-slate-300 transition-all"
                                                            >
                                                                Xem thêm {allProducts.filter(p => !auditItems.find(ai => ai.product_id === p.id)).length - displayLimit} sản phẩm...
                                                            </button>
                                                        </td>
                                                    </tr>
                                                )}
                                            </>
                                        ) : auditItems.length === 0 ? (
                                            <tr>
                                                <td colSpan="4" className="py-28 text-center">
                                                    <div className="flex flex-col items-center text-slate-400 dark:text-slate-600">
                                                        <div className="w-16 h-16 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] flex items-center justify-center mb-3">
                                                            <ClipboardList size={32} strokeWidth={1.5} className="opacity-50" />
                                                        </div>
                                                        <span className="font-black text-xs uppercase tracking-[0.25em] opacity-70">Danh sách trống</span>
                                                        <span className="text-xs font-medium text-slate-400 mt-1">Tìm sản phẩm ở cột trái hoặc chọn từ tab Chưa kiểm</span>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : (
                                            auditItems.map((item, index) => {
                                                const diff = item.actual_stock - item.system_stock;
                                                return (
                                                    <tr key={item.product_id} className="group hover:bg-primary/[0.04] transition-colors">
                                                        <td className="py-4 px-5">
                                                            <div 
                                                                className="font-black text-xs text-slate-900 dark:text-white uppercase cursor-pointer hover:text-primary transition-colors"
                                                                onDoubleClick={() => {
                                                                    const p = allProducts.find(x => x.id === item.product_id);
                                                                    if (p) {
                                                                        setEditingProduct(p);
                                                                        setIsProductModalOpen(true);
                                                                    }
                                                                }}
                                                            >
                                                                {item.name}
                                                            </div>
                                                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">Đơn vị tính: {item.unit}</div>
                                                        </td>
                                                        <td className="py-4 px-5 text-center">
                                                            <div className="inline-flex flex-col items-center px-3.5 py-1.5 bg-black/[0.03] dark:bg-white/[0.05] rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                                                                <span className="text-lg font-black tabular-nums text-slate-900 dark:text-white">{item.system_stock}</span>
                                                                <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider">{item.unit}</span>
                                                            </div>
                                                        </td>
                                                        <td className="py-4 px-5">
                                                            <div className="flex flex-col gap-2">
                                                                {item.multiplier > 1 ? (
                                                                    <div className="flex flex-col gap-1.5">
                                                                        <div className="flex items-center gap-2">
                                                                            <div className="flex-1">
                                                                                <span className="block text-[9px] font-extrabold text-primary uppercase mb-1 px-1">{item.secondary_unit}</span>
                                                                                <input
                                                                                    type="number"
                                                                                    ref={index === 0 ? firstInputRef : null}
                                                                                    className="w-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 py-2 rounded-xl text-center font-black text-base outline-none tabular-nums text-slate-900 dark:text-white transition-all"
                                                                                    value={Math.trunc(item.actual_stock / item.multiplier) || ''}
                                                                                    onFocus={e => e.target.select()}
                                                                                    onChange={e => {
                                                                                        const secVal = parseInt(e.target.value) || 0;
                                                                                        const priVal = item.actual_stock % item.multiplier;
                                                                                        updateActualStock(item.product_id, secVal * item.multiplier + priVal);
                                                                                    }}
                                                                                    onKeyDown={e => {
                                                                                        if (e.key === 'Enter') {
                                                                                            e.preventDefault();
                                                                                            searchInputRef.current?.focus();
                                                                                            searchInputRef.current?.select();
                                                                                        }
                                                                                    }}
                                                                                />
                                                                            </div>
                                                                            <Plus size={14} className="text-slate-400 mt-4 shrink-0" />
                                                                            <div className="flex-1">
                                                                                <span className="block text-[9px] font-extrabold text-slate-500 dark:text-slate-400 uppercase mb-1 px-1">Lẻ ({item.unit})</span>
                                                                                <input
                                                                                    type="number"
                                                                                    className="w-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 py-2 rounded-xl text-center font-black text-base outline-none tabular-nums text-slate-900 dark:text-white transition-all"
                                                                                    value={(item.actual_stock % item.multiplier) || ''}
                                                                                    onFocus={e => e.target.select()}
                                                                                    onChange={e => {
                                                                                        const priVal = parseFloat(e.target.value) || 0;
                                                                                        const secVal = Math.trunc(item.actual_stock / item.multiplier);
                                                                                        updateActualStock(item.product_id, secVal * item.multiplier + priVal);
                                                                                    }}
                                                                                    onKeyDown={e => {
                                                                                        if (e.key === 'Enter') {
                                                                                            e.preventDefault();
                                                                                            searchInputRef.current?.focus();
                                                                                            searchInputRef.current?.select();
                                                                                        }
                                                                                    }}
                                                                                />
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center justify-center gap-2">
                                                                            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                                                                Tổng quy lẻ: <span className="text-primary font-black tabular-nums">{item.actual_stock}</span> {item.unit}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <div className="relative">
                                                                        <input
                                                                            type="number"
                                                                            ref={index === 0 ? firstInputRef : null}
                                                                            className="w-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 py-2.5 rounded-xl text-center font-black text-lg outline-none tabular-nums text-slate-900 dark:text-white transition-all"
                                                                            value={item.actual_stock || ''}
                                                                            onFocus={e => e.target.select()}
                                                                            onChange={e => updateActualStock(item.product_id, e.target.value)}
                                                                            onKeyDown={e => {
                                                                                if (e.key === 'Enter') {
                                                                                    e.preventDefault();
                                                                                    searchInputRef.current?.focus();
                                                                                    searchInputRef.current?.select();
                                                                                }
                                                                            }}
                                                                        />
                                                                        <span className="absolute top-1/2 -translate-y-1/2 right-3.5 text-[10px] font-extrabold text-slate-400 uppercase">{item.unit}</span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="py-4 px-5 text-center">
                                                            <div className={cn(
                                                                "inline-flex flex-col items-center px-4 py-1.5 rounded-xl border transition-all",
                                                                diff === 0
                                                                    ? "bg-black/[0.025] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] text-slate-500 dark:text-slate-400"
                                                                    : diff > 0
                                                                        ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                                                        : "bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400"
                                                            )}>
                                                                <span className="text-lg font-black tabular-nums">{diff > 0 ? '+' : ''}{formatNumber(diff)}</span>
                                                                <div className="flex items-center gap-1 mt-0.5">
                                                                    {diff === 0 ? <CheckCircle2 size={11} /> : diff > 0 ? <Plus size={11} /> : <Minus size={11} />}
                                                                    <span className="text-[9.5px] font-extrabold uppercase tracking-tight">{diff === 0 ? 'Khớp tồn' : diff > 0 ? 'Dư thừa' : 'Hao hụt'}</span>
                                                                </div>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <div className="px-5 py-4 bg-black/[0.02] dark:bg-white/[0.02] border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4 shrink-0">
                                <div className="flex-1 max-w-xl">
                                    <label className="block text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                                        Ghi chú đợt kiểm kê
                                    </label>
                                    <textarea
                                        className="w-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl px-3.5 py-2.5 outline-none font-medium text-xs min-h-[72px] resize-none text-slate-900 dark:text-white placeholder:text-slate-400 transition-all"
                                        placeholder="Nhập ghi chú quan trọng cho lần kiểm kê này..."
                                        value={note}
                                        onChange={e => setNote(e.target.value)}
                                    />
                                </div>

                                <div className="flex flex-col sm:flex-row xl:flex-col items-stretch sm:items-center xl:items-end gap-3 shrink-0">
                                    <div className="flex items-center gap-5 px-4 py-2.5 bg-black/[0.03] dark:bg-white/[0.04] rounded-2xl border border-black/[0.06] dark:border-white/[0.08]">
                                        <div className="flex flex-col">
                                            <span className="text-[9.5px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Tổng mặt hàng</span>
                                            <span className="text-xl font-black text-primary tracking-tight tabular-nums">{auditItems.length}</span>
                                        </div>
                                        <div className="w-px h-8 bg-black/[0.08] dark:bg-white/[0.1]" />
                                        <div className="flex flex-col">
                                            <span className="text-[9.5px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Hao hụt</span>
                                            <span className={cn(
                                                "text-xl font-black tracking-tight tabular-nums",
                                                lossCount > 0 ? "text-rose-500" : "text-slate-400 dark:text-slate-500"
                                            )}>
                                                {lossCount > 0 ? `-${lossCount}` : '0'}
                                            </span>
                                        </div>
                                        <div className="w-px h-8 bg-black/[0.08] dark:bg-white/[0.1]" />
                                        <div className="flex flex-col">
                                            <span className="text-[9.5px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Tổng thùng + lẻ</span>
                                            <div className="flex items-baseline gap-1">
                                                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight tabular-nums">{formatNumber(totalThung)}</span>
                                                <span className="text-[9px] font-bold text-slate-400 uppercase">Thùng</span>
                                                <span className="text-lg font-black text-amber-500 tracking-tight tabular-nums ml-1">{formatNumber(totalLe)}</span>
                                                <span className="text-[9px] font-bold text-slate-400 uppercase">Lẻ</span>
                                            </div>
                                        </div>
                                    </div>

                                    <m.button
                                        whileHover={{ scale: auditItems.length === 0 ? 1 : 1.01 }}
                                        whileTap={{ scale: auditItems.length === 0 ? 1 : 0.99 }}
                                        disabled={auditItems.length === 0 || isSubmitting}
                                        onClick={handleSubmitAudit}
                                        className={cn(
                                            "w-full sm:w-auto xl:w-full px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2.5 transition-all group",
                                            isSubmitting || auditItems.length === 0
                                                ? "bg-black/[0.06] dark:bg-white/[0.06] text-slate-400 dark:text-slate-500 cursor-not-allowed"
                                                : "bg-primary text-white hover:opacity-95 shadow-sm"
                                        )}
                                    >
                                        {isSubmitting ? (
                                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        ) : (
                                            <>
                                                <Save size={16} />
                                                LƯU PHIẾU KIỂM
                                            </>
                                        )}
                                    </m.button>
                                </div>
                            </div>
                        </div>
                    </>
                ) : (
                    /* History Mode Page Component */
                    <div className="flex-1 flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
                            <div className="flex items-center gap-3">
                                <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    Tìm thấy {historyItems.length} phiếu kiểm kê
                                </span>
                                {(filterStartDate || filterEndDate || filterSearch) && (
                                    <button
                                        onClick={clearFilters}
                                        className="px-3 py-1 bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-full text-[10px] font-extrabold uppercase hover:bg-rose-500/15 transition-colors border border-rose-500/20"
                                    >
                                        Xóa bộ lọc
                                    </button>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                                <div className="relative">
                                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                    <input
                                        value={filterSearch}
                                        onChange={e => setFilterSearch(e.target.value)}
                                        placeholder="Tìm theo ghi chú..."
                                        className="bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl py-2 pl-9 pr-3.5 outline-none font-bold text-xs w-60 text-slate-900 dark:text-white placeholder:text-slate-400"
                                    />
                                </div>
                                <div className="flex items-center bg-black/[0.03] dark:bg-white/[0.05] rounded-xl border border-black/[0.08] dark:border-white/[0.1] px-3 py-1.5 gap-2.5">
                                    <Calendar size={14} className="text-primary shrink-0" />
                                    <input
                                        type="date"
                                        value={filterStartDate}
                                        onChange={e => setFilterStartDate(e.target.value)}
                                        className="bg-transparent text-xs font-bold text-slate-800 dark:text-white outline-none cursor-pointer"
                                    />
                                    <ArrowRight size={13} className="text-slate-400 shrink-0" />
                                    <input
                                        type="date"
                                        value={filterEndDate}
                                        onChange={e => setFilterEndDate(e.target.value)}
                                        className="bg-transparent text-xs font-bold text-slate-800 dark:text-white outline-none cursor-pointer"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-2.5 no-scrollbar">
                            {isLoadingHistory ? (
                                <div className="py-28 flex flex-col items-center justify-center text-slate-400">
                                    <RotateCcw size={40} className="animate-spin mb-4 text-primary" />
                                    <span className="font-black text-xs uppercase tracking-[0.25em]">Đang tải dữ liệu...</span>
                                </div>
                            ) : historyItems.length === 0 ? (
                                <div className="py-28 flex flex-col items-center justify-center text-slate-400">
                                    <Info size={40} className="mb-4 opacity-50" />
                                    <span className="font-black text-xs uppercase tracking-[0.25em]">Không tìm thấy phiếu kiểm kê</span>
                                </div>
                            ) : (
                                historyItems.map((audit) => (
                                    <m.div
                                        key={audit.id}
                                        initial={{ opacity: 0, y: 8 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        onClick={() => setSelectedAudit(audit)}
                                        className="bg-black/[0.02] dark:bg-white/[0.03] p-4 rounded-2xl border border-black/[0.06] dark:border-white/[0.08] cursor-pointer transition-all hover:border-primary/40 hover:bg-primary/[0.04] relative group flex items-center gap-4"
                                    >
                                        <div className="w-11 h-11 bg-primary/12 text-primary rounded-xl flex items-center justify-center shrink-0">
                                            <ClipboardList size={20} />
                                        </div>

                                        <div className="w-40 shrink-0">
                                            <div className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">PHIẾU #{audit.id}</div>
                                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">{new Date(audit.date).toLocaleString('vi-VN')}</div>
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <div className="text-xs font-medium text-slate-600 dark:text-slate-300 italic line-clamp-1">
                                                {audit.note ? `"${audit.note}"` : 'Kiểm kê định kỳ không có ghi chú'}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4 shrink-0">
                                            <span className="px-2.5 py-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] text-[10.5px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                                                {audit.details.length} mặt hàng
                                            </span>

                                            <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg text-[10px] font-extrabold uppercase border border-emerald-500/20">
                                                Hoàn tất
                                            </span>

                                            <div className="w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center text-slate-500 group-hover:bg-primary group-hover:text-white transition-all">
                                                <ArrowRight size={16} />
                                            </div>
                                        </div>
                                    </m.div>
                                ))
                            )}

                            {/* Pagination Logic */}
                            {!isLoadingHistory && historyItems.length > 0 && (
                                <div className="mt-4 mb-4 flex justify-center">
                                    {isMobile ? (
                                        currentPage < totalPages && (
                                            <m.button
                                                whileTap={{ scale: 0.97 }}
                                                onClick={() => setCurrentPage(prev => prev + 1)}
                                                className="w-full max-w-sm py-3 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] rounded-2xl font-black text-xs uppercase tracking-widest text-primary transition-all flex items-center justify-center gap-2.5"
                                            >
                                                Tải thêm dữ liệu
                                                <RotateCcw size={15} />
                                            </m.button>
                                        )
                                    ) : (
                                        <div className="flex items-center gap-1.5 p-1.5 bg-black/[0.03] dark:bg-white/[0.05] rounded-2xl border border-black/[0.06] dark:border-white/[0.08]">
                                            <button
                                                disabled={currentPage === 1}
                                                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                                className="p-2 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] disabled:opacity-30 disabled:cursor-not-allowed rounded-xl transition-all text-slate-600 dark:text-slate-300"
                                            >
                                                <ArrowLeftRight size={16} className="rotate-180" />
                                            </button>

                                            {[...Array(totalPages)].map((_, i) => {
                                                const pageNum = i + 1;
                                                if (
                                                    pageNum === 1 ||
                                                    pageNum === totalPages ||
                                                    (pageNum >= currentPage - 1 && pageNum <= currentPage + 1)
                                                ) {
                                                    return (
                                                        <button
                                                            key={pageNum}
                                                            onClick={() => setCurrentPage(pageNum)}
                                                            className={cn(
                                                                "min-w-[34px] h-8.5 rounded-xl font-black text-xs transition-all",
                                                                currentPage === pageNum
                                                                    ? "bg-primary text-white shadow-xs"
                                                                    : "hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-slate-500 dark:text-slate-400"
                                                            )}
                                                        >
                                                            {pageNum}
                                                        </button>
                                                    );
                                                } else if (
                                                    pageNum === currentPage - 2 ||
                                                    pageNum === currentPage + 2
                                                ) {
                                                    return <span key={pageNum} className="text-slate-400 px-1">...</span>;
                                                }
                                                return null;
                                            })}

                                            <button
                                                disabled={currentPage === totalPages}
                                                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                                                className="p-2 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] disabled:opacity-30 disabled:cursor-not-allowed rounded-xl transition-all text-slate-600 dark:text-slate-300"
                                            >
                                                <ArrowLeftRight size={16} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Audit Details Modal */}
            <AnimatePresence>
                {selectedAudit && (
                    <div className="fixed inset-0 z-[5000] flex items-center justify-center p-4 md:p-6">
                        <m.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setSelectedAudit(null)}
                            className="absolute inset-0 bg-slate-950/60 backdrop-blur-md"
                        />
                        <m.div
                            initial={{ scale: 0.95, opacity: 0, y: 16 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.95, opacity: 0, y: 16 }}
                            className="relative w-full max-w-4xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-[24px] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
                        >
                            <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex justify-between items-center">
                                <div className="flex items-center gap-3.5">
                                    <div className="w-11 h-11 bg-primary/12 text-primary rounded-2xl flex items-center justify-center">
                                        <Package size={22} />
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Chi tiết phiếu kiểm kê #{selectedAudit.id}</h2>
                                        <div className="flex items-center gap-2.5 mt-0.5">
                                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{new Date(selectedAudit.date).toLocaleString('vi-VN')}</span>
                                            <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                                            <span className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 uppercase">Hoàn tất</span>
                                        </div>
                                    </div>
                                </div>
                                <button onClick={() => setSelectedAudit(null)} className="w-9 h-9 flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.08] rounded-xl transition-all text-slate-500">
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="p-6 pt-2 overflow-y-auto space-y-5 no-scrollbar">
                                <table className="w-full text-left">
                                    <thead className="sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md z-10 border-b border-black/[0.08] dark:border-white/[0.08]">
                                        <tr>
                                            <th className="py-3.5 text-[10.5px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider w-1/2">Mặt hàng</th>
                                            <th className="py-3.5 text-[10.5px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider text-center">Hệ thống</th>
                                            <th className="py-3.5 text-[10.5px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider text-center">Thực tế</th>
                                            <th className="py-3.5 text-[10.5px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider text-center">Chênh lệch</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                                        {selectedAudit.details.map((detail, idx) => {
                                            const diff = detail.discrepancy;
                                            return (
                                                <tr key={idx} className="hover:bg-primary/[0.03] transition-colors">
                                                    <td className="py-4">
                                                        <div className="font-black text-xs text-slate-900 dark:text-slate-100 uppercase">{detail.product_name}</div>
                                                        <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                                                            Mã: {detail.product_code || '---'} • Đơn vị: {detail.unit}
                                                        </div>
                                                    </td>
                                                    <td className="py-4 text-center tabular-nums font-bold text-slate-600 dark:text-slate-300 text-sm">{detail.system_stock}</td>
                                                    <td className="py-4 text-center">
                                                        <div className="inline-flex flex-col items-center">
                                                            <span className="text-base font-black text-primary tabular-nums">{detail.actual_stock}</span>
                                                            {detail.multiplier > 1 && (
                                                                <span className="text-[10px] font-bold text-slate-400 uppercase">
                                                                    ≈ {Math.trunc(detail.actual_stock / detail.multiplier)} {detail.secondary_unit}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="py-4 text-center">
                                                        <div className={cn(
                                                            "inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-black tabular-nums border",
                                                            diff === 0
                                                                ? "text-slate-500 border-black/[0.08] bg-black/[0.025] dark:border-white/[0.08] dark:bg-white/[0.04]"
                                                                : diff > 0
                                                                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                                                    : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                                                        )}>
                                                            {diff > 0 ? <Plus size={12} strokeWidth={3} /> : diff < 0 ? <Minus size={12} strokeWidth={3} /> : <CheckCircle2 size={12} strokeWidth={2.5} />}
                                                            {Math.abs(diff)}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>

                                {selectedAudit.note && (
                                    <div className="p-4 bg-amber-500/10 rounded-2xl border border-amber-500/20 flex items-start gap-3.5">
                                        <div className="p-2 bg-amber-500 text-white rounded-xl shrink-0">
                                            <Info size={18} />
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-extrabold text-amber-700 dark:text-amber-400 uppercase tracking-wider">Ghi chú đợt kiểm kê</span>
                                            <p className="text-xs font-semibold text-amber-900 dark:text-amber-100 mt-1 leading-relaxed italic">"{selectedAudit.note}"</p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="px-6 py-4 border-t border-black/[0.06] dark:border-white/[0.08] flex gap-3">
                                <button
                                    onClick={() => setSelectedAudit(null)}
                                    className="flex-1 py-3 bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.07] dark:hover:bg-white/[0.1] text-slate-700 dark:text-slate-200 rounded-xl font-black uppercase tracking-wider text-xs transition-all"
                                >
                                    Đóng chi tiết
                                </button>
                                <button
                                    onClick={() => {
                                        const itemsToImport = selectedAudit.details.map(d => ({
                                            product_id: d.product_id,
                                            name: d.product_name,
                                            code: d.product_code,
                                            unit: d.unit,
                                            secondary_unit: d.secondary_unit,
                                            multiplier: d.multiplier,
                                            system_stock: d.system_stock,
                                            actual_stock: d.actual_stock
                                        }));
                                        setAuditItems(itemsToImport);
                                        setMode('audit');
                                        setSelectedAudit(null);
                                        showToast('Đã khôi phục danh sách mặt hàng để kiểm lại!');
                                    }}
                                    className="flex-1 py-3 bg-primary text-white rounded-xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 hover:opacity-95 transition-all"
                                >
                                    <ArrowLeftRight size={16} />
                                    Kiểm lại danh sách này
                                </button>
                            </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>

            <ProductEditModal
                isOpen={isProductModalOpen}
                product={editingProduct}
                existingProducts={allProducts}
                onClose={() => {
                    setIsProductModalOpen(false);
                    setEditingProduct(null);
                }}
                onSave={() => {
                    fetchAllProducts();
                    setToast({ message: editingProduct ? "Đã cập nhật sản phẩm thành công!" : "Đã thêm sản phẩm mới thành công!", type: 'success' });
                    setSearchTerm('');
                    setIsProductModalOpen(false);
                }}
            />

            <AnimatePresence>
                {toast && (
                    <Toast
                        message={toast.message}
                        type={toast.type}
                        onClose={() => setToast(null)}
                    />
                )}
            </AnimatePresence>
            </div>
        </div>
    );
}
