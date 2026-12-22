import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import { useLocation } from 'react-router-dom';
import CustomSelect from '../../components/forms/CustomSelect';
import { m, AnimatePresence } from 'framer-motion';
import { Plus, Edit2, Trash2, Search, Phone, MapPin, Tag, X, FileUp, Download, Users, ChevronUp, ChevronDown, ArrowUpDown, Droplets, Sprout, Wheat, CreditCard, FileText, ShoppingCart, Check, RotateCcw, Sparkles } from 'lucide-react';
import { formatNumber, formatDebt, removeAccents } from '../../lib/utils';
import { cn } from '../../lib/utils';
import Toast from '../../components/widgets/Toast';
import PartnerEditModal from '../../components/modals/PartnerEditModal';
import PartnerHistoryModal from '../../components/modals/PartnerHistoryModal';
import ConfirmModal from '../../components/modals/ConfirmModal';
import LoadingOverlay from '../../components/layout/LoadingOverlay';
import Portal from '../../components/widgets/Portal';
import { BACKDROP_MOTION, MODAL_CARD_MOTION, BACKDROP_STYLE, MODAL_CARD_STYLE } from '../../lib/modalMotion';
import { downloadPartnerTemplate, exportPartnerList, importPartnersFromExcel } from '../../utils/excelImportExport';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const ThemeCheckbox = ({ checked, indeterminate, onChange, title, className }) => (
    <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        title={title}
        onClick={(e) => {
            e.stopPropagation();
            onChange?.(e);
        }}
        className={cn(
            "w-4.5 h-4.5 rounded-[6px] border-2 flex items-center justify-center transition-all duration-150 cursor-pointer select-none outline-none shrink-0",
            checked
                ? "bg-primary border-primary text-white shadow-xs scale-105"
                : indeterminate
                    ? "bg-primary/15 border-primary text-primary"
                    : "bg-white dark:bg-slate-800 border-black/20 dark:border-white/20 hover:border-primary hover:scale-105",
            className
        )}
    >
        {checked && <Check size={12} strokeWidth={3.5} className="text-white" />}
        {!checked && indeterminate && <span className="w-2 h-0.5 bg-primary rounded-full" />}
    </button>
);

const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: {
            staggerChildren: 0.02,
            ease: "easeOut"
        }
    }
};

const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.4,
            ease: [0.22, 1, 0.36, 1]
        }
    }
};

export default function PartnerManager() {
    const [partners, setPartners] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingPartner, setEditingPartner] = useState(null);
    const [historyPartner, setHistoryPartner] = useState(null);

    const location = useLocation();
    // Search states
    const [searchTerm, setSearchTerm] = useState(() => location.state?.search || localStorage.getItem('partner_searchTerm') || '');
    const [searchQuery, setSearchQuery] = useState(() => location.state?.search || localStorage.getItem('partner_searchQuery') || '');

    useEffect(() => {
        if (location.state?.search) {
            setSearchTerm(location.state.search);
            setSearchQuery(location.state.search);
        }
    }, [location.state]);

    const [filterType, setFilterType] = useState(() => localStorage.getItem('partner_filterType') || 'All');
    const [priceListPartner, setPriceListPartner] = useState(null);
    const [customPrices, setCustomPrices] = useState({});
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(() => Number(localStorage.getItem('partner_page')) || 1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalItems, setTotalItems] = useState(0);
    const [limit, setLimit] = useState(() => Number(localStorage.getItem('partner_limit')) || 20);
    const [toast, setToast] = useState(null);
    const [confirm, setConfirm] = useState(null); // { title, message, onConfirm, type }

    // Sorting state
    const [sortBy, setSortBy] = useState(() => localStorage.getItem('partner_sortBy') || 'name');
    const [sortOrder, setSortOrder] = useState(() => localStorage.getItem('partner_sortOrder') || 'asc');

    const [selectedIds, setSelectedIds] = useState([]);

    useEffect(() => {
        localStorage.setItem('partner_searchTerm', searchTerm || '');
        localStorage.setItem('partner_searchQuery', searchQuery || '');
        localStorage.setItem('partner_filterType', filterType || 'All');
        localStorage.setItem('partner_page', page.toString());
        localStorage.setItem('partner_limit', limit.toString());
        localStorage.setItem('partner_sortBy', sortBy || 'name');
        localStorage.setItem('partner_sortOrder', sortOrder || 'asc');
    }, [searchTerm, searchQuery, filterType, page, limit, sortBy, sortOrder]);

    useEffect(() => {
        fetchPartners();
    }, [page, limit, searchQuery, filterType, sortBy, sortOrder]);

    useEffect(() => {
        fetchProducts();

        // Data Sync Channel
        const syncChannel = new BroadcastChannel('pos_data_sync');
        syncChannel.onmessage = (e) => {
            if (e.data.type === 'PARTNER_UPDATED') {
                fetchPartners();
            }
        };

        return () => {
            syncChannel.close();
        };
    }, []);

    const fetchProducts = async () => {
        try {
            const res = await axios.get('/api/products');
            const sorted = res.data.sort((a, b) => (a.name || "").localeCompare(b.name || "", 'vi', { sensitivity: 'base' }));
            setProducts(sorted);
        } catch (err) { console.error(err); }
    };

    const fetchPartners = async () => {
        setLoading(true);
        try {
            const res = await axios.get('/api/partners', {
                params: {
                    search: searchQuery,
                    type: filterType,
                    page,
                    limit,
                    sort_by: sortBy,
                    sort_order: sortOrder
                }
            });
            if (res.data.items) {
                setPartners(res.data.items);
                setTotalPages(res.data.pages);
                setTotalItems(res.data.total);
            } else {
                setPartners(res.data);
                setTotalPages(1);
                setTotalItems(res.data.length);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const broadcastUpdate = () => {
        const syncChannel = new BroadcastChannel('pos_data_sync');
        syncChannel.postMessage({ type: 'PARTNER_UPDATED' });
        syncChannel.close();
    };

    const handlePartnerSaved = () => {
        fetchPartners();
        broadcastUpdate();
    };

    const handleSort = (field) => {
        if (sortBy === field) {
            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
        } else {
            setSortBy(field);
            setSortOrder('desc');
        }
        setPage(1);
    };

    const SortIcon = ({ field }) => {
        if (sortBy !== field) return <ArrowUpDown size={13} className="ml-1 opacity-20" />;
        return sortOrder === 'asc' ? <ChevronUp size={13} className="ml-1 text-[#2d5016] dark:text-[#d4a574]" /> : <ChevronDown size={13} className="ml-1 text-[#2d5016] dark:text-[#d4a574]" />;
    };

    const handleSearchTrigger = () => {
        setSearchQuery(searchTerm);
        setPage(1);
    };

    const handleDelete = (id) => {
        setConfirm({
            title: "Xác nhận xóa đối tác",
            message: "Bạn có chắc chắn muốn xóa đối tác này? Toàn bộ lịch sử giao dịch sẽ bị ảnh hưởng.",
            onConfirm: async () => {
                try {
                    await axios.delete(`/api/partners/${id}`);
                    setToast({ message: "Đã xóa đối tác thành công", type: "success" });
                    fetchPartners();
                    broadcastUpdate();
                } catch (err) {
                    setToast({ message: err.response?.data?.error || "Lỗi khi xóa", type: "error" });
                }
                setConfirm(null);
            },
            type: "danger"
        });
    };

    const handleBulkDelete = () => {
        setConfirm({
            title: "Xóa đối tác hàng loạt",
            message: `Bạn có chắc chắn muốn xóa ${selectedIds.length} đối tác đã chọn?`,
            onConfirm: async () => {
                try {
                    const res = await axios.post('/api/partners/bulk-delete', { ids: selectedIds });
                    setToast({ message: res.data.message, type: "success" });
                    setSelectedIds([]);
                    fetchPartners();
                } catch (err) {
                    setToast({ message: err.response?.data?.error || "Lỗi khi xóa hàng loạt", type: "error" });
                }
                setConfirm(null);
            },
            type: "danger"
        });
    };

    const toggleSelect = (id) => {
        setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    };

    const toggleSelectAll = () => {
        const currentPageIds = partners.map(p => p.id);
        const isAllCurrentSelected = currentPageIds.length > 0 && currentPageIds.every(id => selectedIds.includes(id));
        if (isAllCurrentSelected) {
            setSelectedIds(prev => prev.filter(id => !currentPageIds.includes(id)));
        } else {
            setSelectedIds(prev => Array.from(new Set([...prev, ...currentPageIds])));
        }
    };

    const openAdd = () => {
        setEditingPartner(null);
        setIsModalOpen(true);
    }

    const openEdit = (p) => {
        setEditingPartner(p);
        setIsModalOpen(true);
    }

    const handleImport = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setLoading(true);
        try {
            const res = await importPartnersFromExcel(file);
            setToast({ message: res.message, type: "success" });
            fetchPartners();
        } catch (err) {
            console.error("Lỗi khi nhập đối tác:", err);
            setToast({ message: err.message || "Lỗi khi import danh sách đối tác", type: "error" });
        } finally {
            setLoading(false);
            e.target.value = '';
        }
    };

    const handleDownloadTemplate = async () => {
        try {
            await downloadPartnerTemplate();
            setToast({ message: "Đã tải file mẫu đối tác thành công!", type: "success" });
        } catch (err) {
            console.error("Template Download Error:", err);
            setToast({ message: "Không thể tải file mẫu nhập đối tác", type: "error" });
        }
    };

    const handleExportList = async () => {
        setLoading(true);
        try {
            await exportPartnerList();
            setToast({ message: "Đã xuất danh sách đối tác thành công!", type: "success" });
        } catch (err) {
            console.error("Export List Error:", err);
            setToast({ message: "Không thể xuất danh sách đối tác", type: "error" });
        } finally {
            setLoading(false);
        }
    };

    const [priceSearch, setPriceSearch] = useState('');
    const [priceFilterMode, setPriceFilterMode] = useState('all'); // 'all' | 'custom' | 'default'
    const [priceDisplayLimit, setPriceDisplayLimit] = useState(30);
    const [savedPriceId, setSavedPriceId] = useState(null);
    const priceInputRefs = useRef({});

    const openPriceList = async (partner) => {
        setPriceListPartner(partner);
        setPriceSearch('');
        setPriceFilterMode('all');
        setPriceDisplayLimit(30);
        setSavedPriceId(null);
        try {
            const res = await axios.get(`/api/custom-prices/${partner.id}`);
            setCustomPrices(res.data);
        } catch (err) { console.error(err); }
    }

    const handleSaveCustomPrice = async (productId, price) => {
        if (!priceListPartner) return;
        const numPrice = parseFloat(price) || 0;
        try {
            const res = await axios.post('/api/custom-prices', {
                partner_id: priceListPartner.id,
                product_id: productId,
                price: numPrice
            });

            if (res.data.synced) {
                setCustomPrices(prev => {
                    const next = { ...prev };
                    delete next[productId];
                    return next;
                });
                setToast({ message: "Đã đưa về giá mặc định", type: "success" });
            } else {
                setCustomPrices(prev => ({ ...prev, [productId]: numPrice }));
            }
            setSavedPriceId(productId);
            setTimeout(() => setSavedPriceId(prev => (prev === productId ? null : prev)), 1400);
        } catch (err) {
            setToast({ message: "Lỗi khi lưu giá", type: "error" });
        }
    }

    const priceListStats = useMemo(() => {
        let customCount = 0;
        let totalDiscountPct = 0;
        let discountCount = 0;
        products.forEach(p => {
            const cp = Number(customPrices[p.id]);
            if (cp > 0 && cp !== Number(p.sale_price)) {
                customCount++;
                if (Number(p.sale_price) > 0) {
                    totalDiscountPct += ((cp - Number(p.sale_price)) / Number(p.sale_price)) * 100;
                    discountCount++;
                }
            }
        });
        return {
            customCount,
            avgDiffPct: discountCount > 0 ? Math.round(totalDiscountPct / discountCount) : 0
        };
    }, [products, customPrices]);

    const filteredPriceProducts = useMemo(() => {
        const term = priceSearch.trim().toLowerCase();
        const termNoAccent = removeAccents(term);
        return products.filter(p => {
            const cp = Number(customPrices[p.id]);
            const hasCustom = cp > 0 && cp !== Number(p.sale_price);
            if (priceFilterMode === 'custom' && !hasCustom) return false;
            if (priceFilterMode === 'default' && hasCustom) return false;
            if (!term) return true;
            const name = (p.name || '').toLowerCase();
            const code = (p.code || '').toLowerCase();
            return name.includes(term) || removeAccents(name).includes(termNoAccent) || code.includes(term);
        });
    }, [products, customPrices, priceSearch, priceFilterMode]);

    const handleCleanupPrices = async () => {
        setConfirm({
            title: "Đồng bộ giá hệ thống",
            message: "Hệ thống sẽ xóa toàn bộ các 'giá riêng' của khách hàng nếu giá đó trùng với giá mặc định của sản phẩm. Bạn có muốn tiếp tục?",
            onConfirm: async () => {
                try {
                    const res = await axios.post('/api/custom-prices/cleanup');
                    setToast({
                        message: `Đã đồng bộ xong! Đã xóa ${res.data.deleted_count} mức giá trùng lặp.`,
                        type: "success"
                    });
                    if (priceListPartner) {
                        const resPrices = await axios.get(`/api/custom-prices/${priceListPartner.id}`);
                        setCustomPrices(resPrices.data);
                    }
                } catch (err) {
                    setToast({ message: "Lỗi khi đồng bộ giá", type: "error" });
                }
                setConfirm(null);
            },
            type: "warning"
        });
    }

    const isGlassTheme = useGlassTheme();
    const cardGlassStyle = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });
    const modalGlassStyle = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
    const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

    return (
        <m.div
            initial="hidden"
            animate="visible"
            variants={containerVariants}
            className="pt-2 px-3 md:px-6 pb-6 w-full max-w-[1680px] mx-auto h-full overflow-hidden flex flex-col gap-4 relative font-sans"
        >
            {/* Clean Command Header */}
            <m.div variants={itemVariants} className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 shrink-0 relative z-10 pt-1">
                <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                        <Users size={24} strokeWidth={2.3} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight leading-tight">
                                Danh sách đối tác
                            </h1>
                            <span className="px-2.5 py-0.5 bg-primary/12 text-primary text-[10px] font-extrabold uppercase rounded-full tracking-wider tabular-nums">
                                {totalItems.toLocaleString('vi-VN')} đối tác
                            </span>
                        </div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            Quản lý khách hàng, nhà cung cấp, bảng giá riêng và công nợ
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2 w-full xl:w-auto relative z-10 items-center justify-end">
                    <AnimatePresence>
                        {selectedIds.length > 0 && (
                            <div className="flex items-center gap-1.5">
                                <m.button
                                    key="clear-select"
                                    type="button"
                                    initial={{ opacity: 0, scale: 0.92 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.92 }}
                                    onClick={() => setSelectedIds([])}
                                    style={isGlassTheme ? cardGlassStyle : undefined}
                                    className={cn(
                                        "px-3 py-2 rounded-2xl border flex items-center gap-1.5 transition-all font-extrabold uppercase text-[11px] tracking-wider cursor-pointer text-slate-600 dark:text-slate-300 hover:text-slate-900",
                                        !isGlassTheme && "bg-white/80 dark:bg-white/[0.06] border-black/[0.08] dark:border-white/[0.1]"
                                    )}
                                    title="Bỏ chọn tất cả các trang"
                                >
                                    <X size={13} /> Bỏ chọn ({selectedIds.length})
                                </m.button>
                                <m.button
                                    key="bulk-delete"
                                    type="button"
                                    initial={{ opacity: 0, scale: 0.92 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.92 }}
                                    onClick={handleBulkDelete}
                                    className="bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 rounded-2xl flex items-center gap-1.5 transition-all shadow-sm font-extrabold uppercase text-[11px] tracking-wider cursor-pointer active:scale-95"
                                >
                                    <Trash2 size={14} strokeWidth={2.4} /> Xóa ({selectedIds.length})
                                </m.button>
                            </div>
                        )}
                    </AnimatePresence>

                    {/* Excel & Sync Utility Group */}
                    <div
                        style={isGlassTheme ? cardGlassStyle : undefined}
                        className={cn(
                            "inline-flex items-center p-1 rounded-2xl border",
                            !isGlassTheme && "bg-white/80 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1]"
                        )}
                    >
                        <button
                            type="button"
                            onClick={handleDownloadTemplate}
                            className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-primary/10 rounded-xl flex items-center gap-1.5 transition-colors font-extrabold uppercase text-[10.5px] tracking-wider cursor-pointer"
                        >
                            <Download size={14} /> Mẫu
                        </button>
                        <button
                            type="button"
                            onClick={handleCleanupPrices}
                            className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-primary/10 rounded-xl flex items-center gap-1.5 transition-colors font-extrabold uppercase text-[10.5px] tracking-wider cursor-pointer"
                        >
                            <Droplets size={14} /> Đồng bộ giá
                        </button>
                        <button
                            type="button"
                            onClick={handleExportList}
                            className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-primary/10 rounded-xl flex items-center gap-1.5 transition-colors font-extrabold uppercase text-[10.5px] tracking-wider cursor-pointer"
                        >
                            <FileText size={14} /> Xuất
                        </button>
                    </div>

                    <label
                        style={isGlassTheme ? cardGlassStyle : undefined}
                        className={cn(
                            "px-3.5 py-2 rounded-2xl border flex items-center gap-1.5 transition-all font-extrabold uppercase text-[11px] tracking-wider cursor-pointer text-slate-700 dark:text-slate-200 hover:text-primary active:scale-95",
                            !isGlassTheme && "bg-white/80 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1]"
                        )}
                    >
                        <FileUp size={14} strokeWidth={2.4} className="text-primary" /> Nhập Excel
                        <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleImport} />
                    </label>

                    <button
                        type="button"
                        onClick={openAdd}
                        className="bg-primary hover:opacity-95 text-white px-4 py-2 rounded-2xl flex items-center gap-1.5 transition-all shadow-sm font-extrabold uppercase text-[11px] tracking-wider cursor-pointer active:scale-95"
                    >
                        <Plus size={15} strokeWidth={2.8} /> Thêm Đối Tác
                    </button>
                </div>
            </m.div>

            {/* Unified Glass Table Card with Integrated Search & Filter Toolbar */}
            <m.div
                variants={itemVariants}
                style={isGlassTheme ? cardGlassStyle : undefined}
                className={cn(
                    "rounded-[24px] border shadow-[0_12px_36px_-16px_rgba(0,0,0,0.1)] overflow-hidden relative z-10 flex-1 min-h-0 flex flex-col",
                    !isGlassTheme && "bg-white/90 dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]"
                )}
            >
                {/* Integrated Search & Filter Bar */}
                <div className="px-4 md:px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2 flex-1 max-w-xl">
                        <div className="relative flex-1 group">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                            <input
                                type="text"
                                placeholder="Tìm kiếm đối tác theo tên, SĐT, CCCD..."
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleSearchTrigger()}
                                className="w-full pl-10 pr-8 py-2 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] focus:border-primary/50 focus:bg-white dark:focus:bg-white/[0.08] rounded-xl text-sm font-semibold outline-none text-slate-900 dark:text-white transition-all placeholder:text-slate-400"
                            />
                            {(searchTerm || searchQuery) && (
                                <button
                                    type="button"
                                    onClick={() => { setSearchTerm(''); setSearchQuery(''); setPage(1); }}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg hover:bg-black/[0.06] dark:hover:bg-white/[0.1] text-slate-400 hover:text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
                                    title="Xóa tìm kiếm"
                                >
                                    <X size={13} />
                                </button>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={handleSearchTrigger}
                            className="bg-primary hover:opacity-95 text-white px-4 py-2 rounded-xl font-extrabold uppercase text-[11px] tracking-wider transition-all shadow-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer active:scale-95"
                        >
                            <Search size={13} strokeWidth={2.6} /> Tìm
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 justify-between sm:justify-end">
                        {/* Quick Segmented Type Filter */}
                        <div className="inline-flex items-center p-0.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.07]">
                            {[
                                { value: 'All', label: 'Tất cả' },
                                { value: 'Customer', label: 'Khách hàng' },
                                { value: 'Supplier', label: 'NCC' },
                                { value: 'Both', label: 'Cả hai' },
                            ].map((tab) => (
                                <button
                                    key={tab.value}
                                    type="button"
                                    onClick={() => { setFilterType(tab.value); setPage(1); }}
                                    className={cn(
                                        "px-3 py-1.5 rounded-[10px] text-[11px] font-extrabold transition-all cursor-pointer whitespace-nowrap",
                                        filterType === tab.value
                                            ? "bg-primary text-white shadow-xs"
                                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                    )}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <div className="min-w-[96px]">
                            <CustomSelect
                                className="w-full border border-black/[0.08] dark:border-white/[0.1] rounded-xl px-1 py-0.5 text-xs"
                                value={limit}
                                onChange={e => { setLimit(parseInt(e.target.value)); setPage(1); }}
                                options={[
                                    { value: 10, label: "10 dòng" },
                                    { value: 20, label: "20 dòng" },
                                    { value: 50, label: "50 dòng" },
                                    { value: 100, label: "100 dòng" }
                                ]}
                            />
                        </div>
                    </div>
                </div>

                {/* Partners Table */}
                <div className="overflow-auto flex-1 min-h-0 custom-scrollbar">
                    <table className="w-full text-left border-collapse min-w-[860px]">
                        <thead className="sticky top-0 z-10 bg-black/[0.025] dark:bg-[#161b18]/95 backdrop-blur-md border-b border-black/[0.06] dark:border-white/[0.08] text-[10.5px] font-extrabold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                            <tr>
                                <th className="px-4 py-3 w-12 text-center">
                                    <div className="flex items-center justify-center">
                                        <ThemeCheckbox
                                            checked={partners.length > 0 && partners.every(p => selectedIds.includes(p.id))}
                                            indeterminate={partners.some(p => selectedIds.includes(p.id)) && !partners.every(p => selectedIds.includes(p.id))}
                                            onChange={toggleSelectAll}
                                            title={partners.length > 0 && partners.every(p => selectedIds.includes(p.id)) ? "Bỏ chọn trang này" : "Chọn tất cả trang này"}
                                        />
                                    </div>
                                </th>
                                <th onClick={() => handleSort('id')} className="px-4 py-3 cursor-pointer hover:text-primary transition-colors group w-24">
                                    <div className="flex items-center">ID <SortIcon field="id" /></div>
                                </th>
                                <th onClick={() => handleSort('type')} className="px-4 py-3 cursor-pointer hover:text-primary transition-colors group w-32">
                                    <div className="flex items-center">Phân loại <SortIcon field="type" /></div>
                                </th>
                                <th onClick={() => handleSort('name')} className="px-4 py-3 cursor-pointer hover:text-primary transition-colors group">
                                    <div className="flex items-center">Tên & CCCD <SortIcon field="name" /></div>
                                </th>
                                <th onClick={() => handleSort('phone')} className="px-4 py-3 cursor-pointer hover:text-primary transition-colors group w-40">
                                    <div className="flex items-center">Số điện thoại <SortIcon field="phone" /></div>
                                </th>
                                <th onClick={() => handleSort('debt_balance')} className="px-4 py-3 text-right cursor-pointer hover:text-primary transition-colors group w-44">
                                    <div className="flex items-center justify-end">Dư nợ chốt <SortIcon field="debt_balance" /></div>
                                </th>
                                <th className="px-4 py-3 text-right w-36">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                            {loading ? (
                                <tr><td colSpan="7" className="p-20 text-center text-slate-400 font-bold text-xs uppercase tracking-wider animate-pulse">Đang tải danh sách đối tác...</td></tr>
                            ) : partners.length > 0 ? (
                                partners.map((p) => {
                                    const isSelected = selectedIds.includes(p.id);
                                    return (
                                        <tr
                                            key={p.id}
                                            className={cn(
                                                "hover:bg-primary/[0.035] dark:hover:bg-white/[0.03] transition-colors",
                                                isSelected && "bg-primary/[0.06] dark:bg-primary/[0.12]"
                                            )}
                                        >
                                            <td
                                                className="px-4 py-3 w-12 text-center"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <div className="flex items-center justify-center">
                                                    <ThemeCheckbox
                                                        checked={isSelected}
                                                        onChange={() => toggleSelect(p.id)}
                                                    />
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <span className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary text-[11px] font-extrabold tabular-nums">
                                                    #{p.id}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 uppercase text-[9.5px] font-extrabold whitespace-nowrap">
                                                <div className="flex flex-wrap gap-1">
                                                    {p.is_customer && <span className="px-2 py-0.5 rounded-full bg-sky-500/12 text-sky-700 dark:text-sky-300">Khách</span>}
                                                    {p.is_supplier && <span className="px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300">NCC</span>}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="font-extrabold uppercase text-[13px] text-slate-900 dark:text-white leading-snug">
                                                    {p.name || '—'}
                                                </div>
                                                <div className="text-[10.5px] text-slate-400 flex items-center gap-1 font-semibold mt-0.5">
                                                    <CreditCard size={11} /> {p.cccd || 'Chưa có CCCD'}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                                                {p.phone || '—'}
                                            </td>
                                            <td className={cn(
                                                "px-4 py-3 text-right font-black text-xs tabular-nums whitespace-nowrap",
                                                p.debt_balance > 0
                                                    ? "text-sky-600 dark:text-sky-400"
                                                    : p.debt_balance < 0
                                                        ? "text-rose-600 dark:text-rose-400"
                                                        : "text-slate-400 dark:text-slate-500"
                                            )}>
                                                {formatDebt(p.debt_balance)}
                                            </td>
                                            <td className="px-4 py-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    {p.is_customer && (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => { e.stopPropagation(); openPriceList(p); }}
                                                            className="w-8 h-8 rounded-xl bg-black/[0.035] dark:bg-white/[0.06] hover:bg-primary hover:text-white text-primary flex items-center justify-center transition-colors cursor-pointer"
                                                            title="Bảng giá riêng"
                                                        >
                                                            <Tag size={15} />
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); openEdit(p); }}
                                                        className="w-8 h-8 rounded-xl bg-black/[0.035] dark:bg-white/[0.06] hover:bg-sky-600 hover:text-white text-sky-600 dark:text-sky-400 flex items-center justify-center transition-colors cursor-pointer"
                                                        title="Sửa đối tác"
                                                    >
                                                        <Edit2 size={15} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); handleDelete(p.id); }}
                                                        className="w-8 h-8 rounded-xl bg-black/[0.035] dark:bg-white/[0.06] hover:bg-rose-600 hover:text-white text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
                                                        title="Xóa đối tác"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan="7" className="p-20 text-center text-slate-400 font-extrabold uppercase tracking-wider text-xs">
                                        Không tìm thấy đối tác phù hợp
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Footer */}
                <div className="px-5 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col md:flex-row justify-between items-center gap-3 shrink-0 z-20">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        Hiển thị <strong className="text-slate-800 dark:text-slate-200">{totalItems === 0 ? 0 : (page - 1) * limit + 1}–{Math.min(page * limit, totalItems)}</strong> / {totalItems.toLocaleString('vi-VN')} đối tác
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            disabled={page === 1}
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 hover:text-primary disabled:opacity-35 transition-colors text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                            Trước
                        </button>
                        {[...Array(totalPages)].map((_, i) => {
                            const pNum = i + 1;
                            if (pNum === 1 || pNum === totalPages || (pNum >= page - 2 && pNum <= page + 2)) {
                                return (
                                    <button
                                        key={pNum}
                                        type="button"
                                        onClick={() => setPage(pNum)}
                                        className={cn(
                                            "w-8 h-8 rounded-xl text-xs font-extrabold transition-all cursor-pointer tabular-nums",
                                            page === pNum
                                                ? "bg-primary text-white shadow-xs"
                                                : "hover:bg-primary/10 text-slate-600 dark:text-slate-400"
                                        )}
                                    >
                                        {pNum}
                                    </button>
                                );
                            }
                            if (pNum === page - 3 || pNum === page + 3) return <span key={pNum} className="px-1 text-slate-400">…</span>;
                            return null;
                        })}
                        <button
                            type="button"
                            disabled={page === totalPages}
                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 hover:text-primary disabled:opacity-35 transition-colors text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                            Sau
                        </button>
                    </div>
                </div>
            </m.div>

            {/* Modals and Overlays */}
            <PartnerEditModal
                isOpen={isModalOpen}
                partner={editingPartner}
                onClose={() => setIsModalOpen(false)}
                onSave={handlePartnerSaved}
            />

            {/* Price list Modal */}
            <Portal>
                <AnimatePresence>
                    {priceListPartner && (
                        <m.div
                            key="price-list-modal-root"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.14 }}
                            className="fixed inset-0 flex items-center justify-center z-[2000] p-4"
                            style={{ contain: 'layout style' }}
                        >
                            <m.div
                                {...BACKDROP_MOTION}
                                style={BACKDROP_STYLE}
                                onClick={() => setPriceListPartner(null)}
                                className="fixed inset-0 bg-slate-950/45 dark:bg-black/65 backdrop-blur-[2px] transform-gpu"
                            />
                            <m.div
                                {...MODAL_CARD_MOTION}
                                style={isGlassTheme ? {
                                    ...MODAL_CARD_STYLE,
                                    backgroundColor: isDarkDoc ? 'rgba(14, 20, 17, 0.94)' : 'rgba(255, 255, 255, 0.94)',
                                    ...(modalGlassStyle.backgroundImage ? { backgroundImage: modalGlassStyle.backgroundImage } : {}),
                                    borderColor: modalGlassStyle.borderColor || (isDarkDoc ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'),
                                } : MODAL_CARD_STYLE}
                                className={cn(
                                    "relative z-10 rounded-[26px] border shadow-[0_24px_64px_-16px_rgba(0,0,0,0.4)] w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden text-slate-900 dark:text-slate-100 transform-gpu",
                                    !isGlassTheme && "bg-[#fbfaf7] dark:bg-[#141917] border-black/[0.08] dark:border-white/[0.1]"
                                )}
                            >
                                {/* Header */}
                                <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap justify-between items-center gap-3 shrink-0 bg-black/[0.015] dark:bg-white/[0.015]">
                                    <div className="flex items-center gap-3.5">
                                        <div className="w-11 h-11 rounded-2xl bg-primary/12 text-primary border border-primary/15 flex items-center justify-center shrink-0">
                                            <Tag size={20} strokeWidth={2.4} />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h3 className="text-base font-black uppercase tracking-tight text-slate-900 dark:text-white leading-snug">Bảng giá sỉ riêng</h3>
                                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-primary/12 text-primary border border-primary/20">
                                                    {priceListPartner.name}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                                                Tự động lưu khi rời ô hoặc nhấn Enter • Để trống để dùng giá mặc định
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] text-[11px] font-bold">
                                            <span className="text-slate-500 dark:text-slate-400">Đã cài riêng:</span>
                                            <span className="font-black text-primary tabular-nums">{priceListStats.customCount}</span>
                                            {priceListStats.customCount > 0 && priceListStats.avgDiffPct !== 0 && (
                                                <>
                                                    <span className="text-slate-300 dark:text-slate-600">•</span>
                                                    <span className={cn(
                                                        "font-black tabular-nums",
                                                        priceListStats.avgDiffPct < 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                                                    )}>
                                                        TB {priceListStats.avgDiffPct > 0 ? '+' : ''}{priceListStats.avgDiffPct}%
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setPriceListPartner(null)}
                                            className="w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center text-slate-500 hover:text-rose-500 hover:bg-rose-500/15 transition-colors cursor-pointer"
                                        >
                                            <X size={17} strokeWidth={2.5} />
                                        </button>
                                    </div>
                                </div>

                                {/* Smart Filter & Search Toolbar */}
                                <div className="px-6 py-3 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 shrink-0">
                                    <div className="relative flex-1 min-w-[220px]">
                                        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                        <input
                                            type="text"
                                            value={priceSearch}
                                            onChange={e => {
                                                setPriceSearch(e.target.value);
                                                setPriceDisplayLimit(30);
                                            }}
                                            placeholder="Tìm nhanh theo tên hoặc mã sản phẩm..."
                                            className="w-full pl-9 pr-8 py-2 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl text-xs font-bold outline-none text-slate-900 dark:text-white placeholder:text-slate-400 transition-all"
                                        />
                                        {priceSearch && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setPriceSearch('');
                                                    setPriceDisplayLimit(30);
                                                }}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500"
                                            >
                                                <X size={13} />
                                            </button>
                                        )}
                                    </div>

                                    <div className="inline-flex bg-black/[0.04] dark:bg-white/[0.06] p-1 rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                                        {[
                                            { id: 'all', label: `Tất cả (${products.length})` },
                                            { id: 'custom', label: `Có giá riêng (${priceListStats.customCount})` },
                                            { id: 'default', label: 'Chưa cài' }
                                        ].map(tab => (
                                            <button
                                                key={tab.id}
                                                type="button"
                                                onClick={() => {
                                                    setPriceFilterMode(tab.id);
                                                    setPriceDisplayLimit(30);
                                                }}
                                                className={cn(
                                                    "px-3 py-1.5 rounded-lg text-[10.5px] font-extrabold uppercase tracking-wider transition-all cursor-pointer",
                                                    priceFilterMode === tab.id
                                                        ? "bg-primary text-white shadow-xs"
                                                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                                )}
                                            >
                                                {tab.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Product Price Table (Windowed + Auto-load on scroll) */}
                                <div
                                    className="flex-1 overflow-auto custom-scrollbar"
                                    onScroll={(e) => {
                                        const el = e.currentTarget;
                                        if (el.scrollHeight - el.scrollTop - el.clientHeight < 180 && priceDisplayLimit < filteredPriceProducts.length) {
                                            setPriceDisplayLimit(prev => Math.min(prev + 30, filteredPriceProducts.length));
                                        }
                                    }}
                                >
                                    {filteredPriceProducts.length === 0 ? (
                                        <div className="py-16 text-center flex flex-col items-center text-slate-400">
                                            <Tag size={32} className="opacity-35 mb-2.5" />
                                            <span className="text-xs font-black uppercase tracking-wider">Không có sản phẩm phù hợp</span>
                                        </div>
                                    ) : (
                                        <>
                                            <table className="w-full text-left border-collapse">
                                                <thead className="sticky top-0 z-10 bg-[#f3f1eb] dark:bg-[#1a211e] text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider border-b border-black/[0.07] dark:border-white/[0.08]">
                                                    <tr>
                                                        <th className="py-2.5 pl-6 pr-3">Sản phẩm</th>
                                                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Giá mặc định</th>
                                                        <th className="py-2.5 px-3 text-center whitespace-nowrap w-36">Chênh lệch</th>
                                                        <th className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap w-64">Giá sỉ riêng (VNĐ)</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                                                    {filteredPriceProducts.slice(0, priceDisplayLimit).map((prod, idx) => {
                                                        const rawCustom = customPrices[prod.id];
                                                        const numericCustom = rawCustom !== undefined && rawCustom !== '' ? Number(rawCustom) : 0;
                                                        const defaultPrice = Number(prod.sale_price) || 0;
                                                        const hasCustom = numericCustom > 0 && numericCustom !== defaultPrice;
                                                        const diff = hasCustom ? numericCustom - defaultPrice : 0;
                                                        const diffPct = hasCustom && defaultPrice > 0 ? Math.round((diff / defaultPrice) * 100) : 0;
                                                        const isJustSaved = savedPriceId === prod.id;

                                                        return (
                                                            <tr key={prod.id} className="group hover:bg-primary/[0.035] transition-colors">
                                                                <td className="py-2.5 pl-6 pr-3">
                                                                    <div className="font-extrabold text-xs uppercase text-slate-900 dark:text-slate-100 leading-snug">{prod.name}</div>
                                                                    <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                                                                        {prod.code ? `${prod.code} • ` : ''}{prod.unit || 'Cái'}
                                                                    </div>
                                                                </td>
                                                                <td className="py-2.5 px-3 text-right font-bold text-slate-500 dark:text-slate-400 text-xs tabular-nums whitespace-nowrap">
                                                                    {formatNumber(defaultPrice)} đ
                                                                </td>
                                                                <td className="py-2.5 px-3 text-center">
                                                                    {hasCustom ? (
                                                                        <span className={cn(
                                                                            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums border whitespace-nowrap",
                                                                            diff < 0
                                                                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                                                                : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                                                                        )}>
                                                                            {diff > 0 ? '+' : ''}{formatNumber(diff)}đ ({diffPct > 0 ? '+' : ''}{diffPct}%)
                                                                        </span>
                                                                    ) : (
                                                                        <span className="text-[10px] font-semibold text-slate-400">Mặc định</span>
                                                                    )}
                                                                </td>
                                                                <td className="py-2.5 pl-3 pr-6 text-right">
                                                                    <div className="inline-flex items-center justify-end gap-1.5">
                                                                        {defaultPrice > 0 && (
                                                                            <div className="hidden md:flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                                                                {[5, 10].map(pct => (
                                                                                    <button
                                                                                        key={pct}
                                                                                        type="button"
                                                                                        onClick={() => {
                                                                                            const discounted = Math.round((defaultPrice * (100 - pct)) / 100 / 1000) * 1000 || Math.round((defaultPrice * (100 - pct)) / 100);
                                                                                            setCustomPrices(prev => ({ ...prev, [prod.id]: discounted }));
                                                                                            handleSaveCustomPrice(prod.id, discounted);
                                                                                        }}
                                                                                        className="px-1.5 py-1 rounded-lg bg-primary/10 hover:bg-primary text-primary hover:text-white text-[9.5px] font-extrabold transition-colors cursor-pointer"
                                                                                        title={`Giảm ${pct}% so với giá mặc định`}
                                                                                    >
                                                                                        -{pct}%
                                                                                    </button>
                                                                                ))}
                                                                            </div>
                                                                        )}

                                                                        <div className="relative">
                                                                            <input
                                                                                ref={el => { priceInputRefs.current[idx] = el; }}
                                                                                type="text"
                                                                                placeholder="Mặc định"
                                                                                className={cn(
                                                                                    "w-32 px-3 py-1.5 rounded-xl text-right font-black outline-none text-xs tabular-nums transition-all border",
                                                                                    hasCustom
                                                                                        ? "bg-primary/[0.08] border-primary/40 text-primary"
                                                                                        : "bg-black/[0.03] dark:bg-white/[0.06] border-black/[0.08] dark:border-white/[0.1] text-slate-800 dark:text-white focus:border-primary/60 placeholder:text-slate-400 placeholder:font-medium"
                                                                                )}
                                                                                value={numericCustom > 0 ? formatNumber(numericCustom) : (rawCustom === '' ? '' : '')}
                                                                                onFocus={e => e.target.select()}
                                                                                onBlur={(e) => {
                                                                                    const clean = e.target.value.replace(/,/g, '').trim();
                                                                                    if (clean === '') {
                                                                                        if (hasCustom) handleSaveCustomPrice(prod.id, defaultPrice);
                                                                                        return;
                                                                                    }
                                                                                    const val = parseFloat(clean);
                                                                                    if (!isNaN(val)) handleSaveCustomPrice(prod.id, val);
                                                                                }}
                                                                                onKeyDown={(e) => {
                                                                                    if (e.key === 'Enter' || e.key === 'ArrowDown') {
                                                                                        e.preventDefault();
                                                                                        e.currentTarget.blur();
                                                                                        priceInputRefs.current[idx + 1]?.focus();
                                                                                    } else if (e.key === 'ArrowUp') {
                                                                                        e.preventDefault();
                                                                                        e.currentTarget.blur();
                                                                                        priceInputRefs.current[idx - 1]?.focus();
                                                                                    }
                                                                                }}
                                                                                onChange={(e) => {
                                                                                    const val = e.target.value.replace(/,/g, '');
                                                                                    if (!isNaN(parseFloat(val)) || val === '') {
                                                                                        setCustomPrices(prev => ({ ...prev, [prod.id]: val }));
                                                                                    }
                                                                                }}
                                                                            />
                                                                            {isJustSaved && (
                                                                                <span className="absolute -left-5 top-1/2 -translate-y-1/2 text-emerald-500">
                                                                                    <Check size={14} strokeWidth={3} />
                                                                                </span>
                                                                            )}
                                                                        </div>

                                                                        {hasCustom ? (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleSaveCustomPrice(prod.id, defaultPrice)}
                                                                                className="w-7 h-7 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
                                                                                title="Đưa về giá mặc định"
                                                                            >
                                                                                <RotateCcw size={13} />
                                                                            </button>
                                                                        ) : (
                                                                            <span className="w-7 h-7 shrink-0" />
                                                                        )}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>

                                            {priceDisplayLimit < filteredPriceProducts.length && (
                                                <div className="py-4 text-center border-t border-black/[0.05] dark:border-white/[0.06]">
                                                    <button
                                                        type="button"
                                                        onClick={() => setPriceDisplayLimit(prev => Math.min(prev + 40, filteredPriceProducts.length))}
                                                        className="px-4 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 hover:text-primary text-xs font-extrabold text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                                                    >
                                                        Tải thêm sản phẩm (còn {filteredPriceProducts.length - priceDisplayLimit} SP)
                                                    </button>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>

                                {/* Footer */}
                                <div className="px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] bg-black/[0.015] dark:bg-white/[0.015] flex items-center justify-between gap-3 shrink-0">
                                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                        Đang hiện <strong className="text-slate-800 dark:text-slate-200">{Math.min(priceDisplayLimit, filteredPriceProducts.length)}</strong> / {filteredPriceProducts.length} sản phẩm
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setPriceListPartner(null)}
                                        className="px-5 py-2 bg-primary hover:opacity-95 text-white rounded-xl font-black uppercase text-xs tracking-wider shadow-sm cursor-pointer"
                                    >
                                        Hoàn tất & Đóng
                                    </button>
                                </div>
                            </m.div>
                        </m.div>
                    )}
                </AnimatePresence>
            </Portal>

            <AnimatePresence>
                {historyPartner && (
                    <PartnerHistoryModal
                        isOpen={!!historyPartner}
                        partner={historyPartner}
                        onClose={() => setHistoryPartner(null)}
                    />
                )}
            </AnimatePresence>

            <AnimatePresence>{toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}</AnimatePresence>

            {confirm && (
                <ConfirmModal
                    isOpen={!!confirm}
                    title={confirm.title}
                    message={confirm.message}
                    onConfirm={confirm.onConfirm}
                    onCancel={() => setConfirm(null)}
                    type={confirm.type}
                />
            )}

            <LoadingOverlay isVisible={loading && partners.length === 0} message="Đang nạp đối tác..." />
        </m.div >
    );
}
