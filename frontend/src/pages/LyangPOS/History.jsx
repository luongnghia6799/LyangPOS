import React, { useState, useEffect } from 'react';
import axios from 'axios';
import CustomSelect from '../../components/forms/CustomSelect';
import CustomDatePicker from '../../components/forms/CustomDatePicker';
import { m, AnimatePresence } from 'framer-motion';
import { Search, Eye, TrendingUp, TrendingDown, Calendar, X, FileText, Trash2, Edit, ChevronUp, ChevronDown, ArrowUpDown, Wheat, Droplets, Leaf, Sprout, Coins, User, Clock, Package, History as HistoryIcon, AlertTriangle, CheckCircle, Warehouse } from 'lucide-react';
import { formatCurrency, formatNumber, formatDate } from '../../lib/utils';
import { cn } from '../../lib/utils';
import { useNavigate, useLocation } from 'react-router-dom';
import { DEFAULT_SETTINGS } from '../../lib/settings';
import Toast from '../../components/widgets/Toast';
import ConfirmModal from '../../components/modals/ConfirmModal';
import OrderDetailViewModal from '../../components/modals/OrderDetailViewModal';
import ComboSearch from '../../components/forms/ComboSearch';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

export default function History() {
    const isGlassTheme = useGlassTheme();
    const cardGlassStyle = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });
    const navigate = useNavigate();
    const location = useLocation();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState(() => localStorage.getItem('history_activeTab') || 'Sale');
    const getTodayStr = () => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    };

    const [startDate, setStartDate] = useState(() => {
        const saved = localStorage.getItem('history_startDate');
        if (saved !== null) return saved;
        // Migration from old year/month/day
        const y = localStorage.getItem('history_year');
        const m = localStorage.getItem('history_month');
        const d = localStorage.getItem('history_day');
        if (y && m && d) {
            return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
        return getTodayStr();
    });

    const [endDate, setEndDate] = useState(() => {
        const saved = localStorage.getItem('history_endDate');
        if (saved !== null) return saved;
        const y = localStorage.getItem('history_year');
        const m = localStorage.getItem('history_month');
        const d = localStorage.getItem('history_day');
        if (y && m && d) {
            return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
        return getTodayStr();
    });

    // Input states
    const [searchPartner, setSearchPartner] = useState(() => location.state?.searchPartner || localStorage.getItem('history_searchPartner') || '');
    const [searchId, setSearchId] = useState(() => location.state?.searchId || localStorage.getItem('history_searchId') || '');
    const [minPrice, setMinPrice] = useState(() => localStorage.getItem('history_minPrice') || "");
    const [maxPrice, setMaxPrice] = useState(() => localStorage.getItem('history_maxPrice') || "");
    const [exactPrice, setExactPrice] = useState(() => localStorage.getItem('history_exactPrice') || "");
    const [searchProduct, setSearchProduct] = useState(() => location.state?.searchProduct || localStorage.getItem('history_searchProduct') || '');

    // Query states
    const [searchPartnerQuery, setSearchPartnerQuery] = useState(() => location.state?.searchPartner || localStorage.getItem('history_searchPartnerQuery') || '');
    const [searchIdQuery, setSearchIdQuery] = useState(() => location.state?.searchId || localStorage.getItem('history_searchIdQuery') || '');
    const [minPriceQuery, setMinPriceQuery] = useState(() => localStorage.getItem('history_minPriceQuery') || "");
    const [maxPriceQuery, setMaxPriceQuery] = useState(() => localStorage.getItem('history_maxPriceQuery') || "");
    const [exactPriceQuery, setExactPriceQuery] = useState(() => localStorage.getItem('history_exactPriceQuery') || "");
    const [searchProductQuery, setSearchProductQuery] = useState(() => location.state?.searchProduct || localStorage.getItem('history_searchProductQuery') || '');
    const [paymentMethod, setPaymentMethod] = useState(() => localStorage.getItem('history_paymentMethod') || "");

    const [selectedOrder, setSelectedOrder] = useState(null);
    const [settings, setSettings] = useState(DEFAULT_SETTINGS);
    const [page, setPage] = useState(() => Number(localStorage.getItem('history_page')) || 1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalItems, setTotalItems] = useState(0);
    const [limit, setLimit] = useState(() => Number(localStorage.getItem('history_limit')) || 30);
    const [toast, setToast] = useState(null);
    const [confirm, setConfirm] = useState(null);

    useEffect(() => {
        if (location.state?.searchId) {
            setSearchId(location.state.searchId);
            setSearchIdQuery(location.state.searchId);
        }
        if (location.state?.searchPartner) {
            setSearchPartner(location.state.searchPartner);
            setSearchPartnerQuery(location.state.searchPartner);
        }
        if (location.state?.searchProduct) {
            setSearchProduct(location.state.searchProduct);
            setSearchProductQuery(location.state.searchProduct);
        }
    }, [location.state]);
    const [allPartners, setAllPartners] = useState([]);
    const [allProducts, setAllProducts] = useState([]);

    // Sorting state
    const [sortBy, setSortBy] = useState(() => localStorage.getItem('history_sortBy') || 'date');
    const [sortOrder, setSortOrder] = useState(() => localStorage.getItem('history_sortOrder') || 'desc');
    const [duplicates, setDuplicates] = useState([]);
    const [showOnlyDuplicates, setShowOnlyDuplicates] = useState(false);
    const [confirmingId, setConfirmingId] = useState(null);
    const [confirmedIds, setConfirmedIds] = useState([]);

    useEffect(() => {
        localStorage.setItem('history_activeTab', activeTab);
        localStorage.setItem('history_startDate', startDate || '');
        localStorage.setItem('history_endDate', endDate || '');
        localStorage.setItem('history_searchPartner', searchPartner || '');
        localStorage.setItem('history_searchId', searchId || '');
        localStorage.setItem('history_minPrice', minPrice || '');
        localStorage.setItem('history_maxPrice', maxPrice || '');
        localStorage.setItem('history_exactPrice', exactPrice || '');
        localStorage.setItem('history_searchProduct', searchProduct || '');
        localStorage.setItem('history_searchPartnerQuery', searchPartnerQuery || '');
        localStorage.setItem('history_searchIdQuery', searchIdQuery || '');
        localStorage.setItem('history_minPriceQuery', minPriceQuery || '');
        localStorage.setItem('history_maxPriceQuery', maxPriceQuery || '');
        localStorage.setItem('history_exactPriceQuery', exactPriceQuery || '');
        localStorage.setItem('history_searchProductQuery', searchProductQuery || '');
        localStorage.setItem('history_paymentMethod', paymentMethod || '');
        localStorage.setItem('history_page', page.toString());
        localStorage.setItem('history_limit', limit.toString());
        localStorage.setItem('history_sortBy', sortBy || '');
        localStorage.setItem('history_sortOrder', sortOrder || '');
    }, [activeTab, startDate, endDate, searchPartner, searchId, minPrice, maxPrice, exactPrice, searchPartnerQuery, searchIdQuery, minPriceQuery, maxPriceQuery, exactPriceQuery, searchProduct, searchProductQuery, paymentMethod, page, limit, sortBy, sortOrder]);

    useEffect(() => {
        fetchOrders();
    }, [page, activeTab, startDate, endDate, limit, searchPartnerQuery, searchIdQuery, minPriceQuery, maxPriceQuery, exactPriceQuery, searchProductQuery, sortBy, sortOrder, paymentMethod]);

    useEffect(() => {
        fetchSettings();
        fetchActiveFilters();
    }, [activeTab, startDate, endDate]);

    const fetchActiveFilters = async () => {
        try {
            const res = await axios.get('/api/history/active-filters', {
                params: {
                    type: activeTab,
                    start_date: startDate || undefined,
                    end_date: endDate || undefined
                }
            });
            setAllPartners(res.data.partners);
            setAllProducts(res.data.products);
        } catch (err) { console.error(err); }
    };

    const fetchSettings = async () => {
        try {
            const res = await axios.get(`/api/print-templates?module=${activeTab}`);
            const data = res.data;
            if (data && data.length > 0) {
                const defaultTemplate = data.find(t => t.is_default) || data[0];
                if (defaultTemplate) {
                    try {
                        const config = JSON.parse(defaultTemplate.config);
                        setSettings(prev => ({ ...prev, ...config }));
                    } catch (e) { console.error(e); }
                }
            } else {
                const oldRes = await axios.get('/api/settings');
                if (Object.keys(oldRes.data).length > 0) setSettings(prev => ({ ...prev, ...oldRes.data }));
            }
        } catch (err) { console.error(err); }
    };

    const fetchOrders = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`/api/orders`, {
                params: {
                    type: activeTab,
                    start_date: startDate || undefined,
                    end_date: endDate || undefined,
                    search_partner: searchPartnerQuery,
                    search_id: searchIdQuery,
                    minPrice: minPriceQuery,
                    maxPrice: maxPriceQuery,
                    page, limit,
                    sort_by: sortBy,
                    sort_order: sortOrder,
                    payment_method: paymentMethod || undefined,
                    search_product: searchProductQuery
                }
            });
            if (res.data.items) {
                setOrders(res.data.items);
                setTotalPages(res.data.pages);
                setTotalItems(res.data.total);
            } else {
                setOrders(res.data);
                setTotalPages(1);
                setTotalItems(res.data.length);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const fetchDuplicates = async () => {
        try {
            const res = await axios.get('/api/orders/duplicates');
            setDuplicates(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error("Error fetching duplicates", err);
            setDuplicates([]);
        }
    };


    const handleCheckDuplicate = async (orderId) => {
        setConfirmingId(orderId);
        try {
            await axios.post(`/api/orders/${orderId}/check-duplicate`);
            setConfirmedIds(prev => [...prev, orderId]);
            await new Promise(resolve => setTimeout(resolve, 850));
            fetchDuplicates();
            setConfirmedIds(prev => prev.filter(id => id !== orderId));
        } catch (err) {
            console.error("Error checking duplicate", err);
            alert("Không thể xác nhận đơn. Vui lòng thử lại.");
        } finally {
            setConfirmingId(null);
        }
    };

    useEffect(() => {
        if (activeTab === 'Sale') {
            fetchDuplicates();
        } else {
            setDuplicates([]);
            setShowOnlyDuplicates(false);
        }

        const syncChannel = new BroadcastChannel('pos_data_sync');
        syncChannel.onmessage = (event) => {
            if (event.data?.type === 'SETTINGS_UPDATED') {
                fetchSettings();
            }
        };
        return () => {
            syncChannel.close();
        };
    }, [activeTab]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setSelectedOrder(null);
                setConfirm(null);
            }
        };
        window.addEventListener('keydown', handleKeyDown);

        if (selectedOrder) {
            document.body.style.overflow = 'hidden';
            const mainContent = document.getElementById('main-content');
            if (mainContent) mainContent.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
            const mainContent = document.getElementById('main-content');
            if (mainContent) mainContent.style.overflow = 'auto';
        }

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = '';
            const mainContent = document.getElementById('main-content');
            if (mainContent) mainContent.style.overflow = 'auto';
        };
    }, [selectedOrder]);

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
        if (sortBy !== field) return <ArrowUpDown size={14} className="ml-1 opacity-20" />;
        return sortOrder === 'asc' ? <ChevronUp size={14} className="ml-1 text-[#4a7c59]" /> : <ChevronDown size={14} className="ml-1 text-[#4a7c59]" />;
    };

    const handleSearchTrigger = () => {
        setSearchPartnerQuery(searchPartner);
        setSearchIdQuery(searchId);
        setSearchProductQuery(searchProduct);
        if (exactPrice) {
            setMinPriceQuery(exactPrice);
            setMaxPriceQuery(exactPrice);
            setExactPriceQuery(exactPrice);
        } else {
            setMinPriceQuery(minPrice);
            setMaxPriceQuery(maxPrice);
            setExactPriceQuery("");
        }
        setPage(1);
    };

    const handleClearSearch = () => {
        setSearchPartner('');
        setSearchId('');
        setMinPrice('');
        setMaxPrice('');
        setExactPrice('');
        setSearchPartnerQuery('');
        setSearchIdQuery('');
        setMinPriceQuery('');
        setMaxPriceQuery('');
        setExactPriceQuery('');
        setSearchProduct('');
        setSearchProductQuery('');
        setPaymentMethod('');
        setPage(1);
    };

    const handleDelete = (id) => {
        setConfirm({
            title: "Xác nhận xóa",
            message: "Bạn có chắc chắn muốn XÓA đơn hàng này? Thao tác này sẽ cập nhật lại kho và công nợ.",
            onConfirm: async () => {
                try {
                    await axios.delete(`/api/orders/${id}`);
                    setToast({ message: "Đã xóa đơn hàng thành công", type: "success" });
                    fetchOrders();
                    fetchActiveFilters();
                    if (activeTab === 'Sale') {
                        fetchDuplicates();
                    }
                } catch (err) {
                    setToast({ message: err.response?.data?.error || "Lỗi khi xóa đơn hàng", type: "error" });
                }
                setConfirm(null);
            },
            type: "danger"
        });
    };

    return (
        <div className="pt-2 px-3 md:px-6 pb-20 w-full max-w-[1800px] mx-auto transition-colors">
            <div className="flex-1 flex flex-col overflow-hidden">
                <div className="no-print space-y-4">
                    {/* Clean Command Header */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pt-1">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 rounded-2xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                                <HistoryIcon size={24} strokeWidth={2.3} />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight leading-tight">
                                        Nhật Ký Vụ Mùa
                                    </h1>
                                    <span className="px-2.5 py-0.5 bg-primary/12 text-primary text-[10px] font-extrabold uppercase rounded-full tracking-wider tabular-nums">
                                        {totalItems.toLocaleString('vi-VN')} đơn
                                    </span>
                                </div>
                                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                    Tra cứu lịch sử hóa đơn bán hàng & phiếu nhập hàng theo ngày, đối tác và sản phẩm
                                </p>
                            </div>
                        </div>

                        {/* Segmented Sale / Purchase Switcher */}
                        <div
                            style={isGlassTheme ? cardGlassStyle : undefined}
                            className={cn(
                                "inline-flex p-1 rounded-2xl border relative shrink-0",
                                !isGlassTheme && "bg-black/[0.04] dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1]"
                            )}
                        >
                            <button
                                type="button"
                                onClick={() => { setActiveTab('Sale'); setPage(1); }}
                                className={cn(
                                    "relative z-10 px-6 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer",
                                    activeTab === 'Sale' ? "text-white" : "text-slate-600 dark:text-slate-400 hover:text-primary"
                                )}
                            >
                                <Wheat size={15} /> BÁN HÀNG
                                {activeTab === 'Sale' && (
                                    <m.div
                                        layoutId="activeTabIndicator"
                                        className="absolute inset-0 bg-primary rounded-xl -z-10 shadow-xs"
                                        transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                                    />
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={() => { setActiveTab('Purchase'); setPage(1); }}
                                className={cn(
                                    "relative z-10 px-6 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer",
                                    activeTab === 'Purchase' ? "text-white" : "text-slate-600 dark:text-slate-400 hover:text-primary"
                                )}
                            >
                                <Sprout size={15} /> NHẬP HÀNG
                                {activeTab === 'Purchase' && (
                                    <m.div
                                        layoutId="activeTabIndicator"
                                        className="absolute inset-0 bg-primary rounded-xl -z-10 shadow-xs"
                                        transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                                    />
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Unified Glass Filter Card */}
                    <div
                        style={isGlassTheme ? cardGlassStyle : undefined}
                        className={cn(
                            "relative p-4 rounded-[24px] border shadow-[0_8px_30px_-14px_rgba(0,0,0,0.08)] space-y-3",
                            !isGlassTheme && "bg-white/90 dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]"
                        )}
                    >
                        <div className="flex flex-wrap items-center gap-2 relative z-10">
                            <div className="w-[145px] sm:w-[155px]">
                                <CustomDatePicker
                                    value={startDate}
                                    placeholder="Từ ngày..."
                                    inputClassName="bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1] hover:border-primary/60 py-1.5 px-2.5 rounded-xl text-xs"
                                    onChange={(val) => {
                                        setStartDate(val || '');
                                        setPage(1);
                                    }}
                                />
                            </div>

                            <span className="text-slate-400 font-bold text-xs px-0.5 select-none">→</span>

                            <div className="w-[145px] sm:w-[155px]">
                                <CustomDatePicker
                                    value={endDate}
                                    placeholder="Đến ngày..."
                                    inputClassName="bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1] hover:border-primary/60 py-1.5 px-2.5 rounded-xl text-xs"
                                    onChange={(val) => {
                                        setEndDate(val || '');
                                        setPage(1);
                                    }}
                                />
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    const today = getTodayStr();
                                    setStartDate(today);
                                    setEndDate(today);
                                    setPage(1);
                                }}
                                className="px-3 py-1.5 bg-primary/12 hover:bg-primary text-primary hover:text-white rounded-xl text-[10.5px] font-extrabold uppercase tracking-wider transition-all flex items-center gap-1.5 whitespace-nowrap active:scale-95 shrink-0 cursor-pointer"
                            >
                                <Clock size={13} /> Hôm nay
                            </button>

                            {(startDate || endDate) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setStartDate('');
                                        setEndDate('');
                                        setPage(1);
                                    }}
                                    className="px-2.5 py-1.5 hover:bg-rose-500/12 text-rose-500 rounded-xl text-[10.5px] font-extrabold uppercase transition-all flex items-center gap-1 whitespace-nowrap active:scale-95 shrink-0 cursor-pointer"
                                    title="Xem tất cả ngày"
                                >
                                    <X size={13} /> Xóa ngày
                                </button>
                            )}

                            <div className="ml-auto">
                                <button
                                    type="button"
                                    onClick={handleSearchTrigger}
                                    className="bg-primary hover:opacity-95 text-white px-4 py-2 rounded-xl font-extrabold uppercase text-[11px] tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap cursor-pointer active:scale-95"
                                >
                                    <Search size={14} /> Lọc kết quả
                                </button>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] relative z-10">
                            <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Số tiền:</span>
                                <input
                                    type="number"
                                    placeholder="Chính xác"
                                    value={exactPrice}
                                    onChange={e => {
                                        setExactPrice(e.target.value);
                                        if (e.target.value) {
                                            setMinPrice('');
                                            setMaxPrice('');
                                        }
                                    }}
                                    onKeyDown={e => e.key === 'Enter' && handleSearchTrigger()}
                                    className="w-24 px-2.5 py-1.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl outline-none font-bold text-xs text-slate-900 dark:text-white transition-all"
                                />
                                <span className="text-[10px] text-slate-400 font-bold">hoặc</span>
                                <input
                                    type="number"
                                    placeholder="Từ"
                                    value={minPrice}
                                    onChange={e => {
                                        setMinPrice(e.target.value);
                                        if (e.target.value) setExactPrice('');
                                    }}
                                    onKeyDown={e => e.key === 'Enter' && handleSearchTrigger()}
                                    className="w-20 px-2.5 py-1.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl outline-none font-bold text-xs text-slate-900 dark:text-white transition-all"
                                />
                                <span className="text-slate-400 text-xs">→</span>
                                <input
                                    type="number"
                                    placeholder="Đến"
                                    value={maxPrice}
                                    onChange={e => {
                                        setMaxPrice(e.target.value);
                                        if (e.target.value) setExactPrice('');
                                    }}
                                    onKeyDown={e => e.key === 'Enter' && handleSearchTrigger()}
                                    className="w-20 px-2.5 py-1.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl outline-none font-bold text-xs text-slate-900 dark:text-white transition-all"
                                />
                            </div>

                            <ComboSearch
                                value={searchPartner}
                                onChange={setSearchPartner}
                                onSelect={(val) => {
                                    setSearchPartner(val);
                                    setSearchPartnerQuery(val);
                                    setPage(1);
                                }}
                                onSearch={handleSearchTrigger}
                                options={allPartners}
                                placeholder="Tất cả đối tác..."
                                icon={User}
                            />

                            <div className="relative flex-1 min-w-[130px]">
                                <FileText className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                <input
                                    type="text"
                                    placeholder="Mã đơn..."
                                    value={searchId}
                                    onChange={e => setSearchId(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleSearchTrigger()}
                                    className="w-full pl-8 pr-3 py-1.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl focus:outline-none font-bold transition-all text-xs text-slate-900 dark:text-white"
                                />
                            </div>

                            <ComboSearch
                                value={searchProduct}
                                onChange={setSearchProduct}
                                onSelect={(val) => {
                                    setSearchProduct(val);
                                    setSearchProductQuery(val);
                                    setPage(1);
                                }}
                                onSearch={handleSearchTrigger}
                                options={allProducts}
                                placeholder="Tất cả sản phẩm..."
                                icon={Package}
                            />

                            <div className="inline-flex bg-black/[0.04] dark:bg-white/[0.06] p-0.5 rounded-xl border border-black/[0.05] dark:border-white/[0.07]">
                                {['', 'Cash', 'Debt'].map(pm => (
                                    <button
                                        key={pm}
                                        type="button"
                                        onClick={() => { setPaymentMethod(pm); setPage(1); }}
                                        className={cn(
                                            "px-2.5 py-1.5 rounded-[10px] text-[10px] font-extrabold transition-all whitespace-nowrap cursor-pointer uppercase",
                                            paymentMethod === pm ? "bg-primary text-white shadow-xs" : "text-slate-600 dark:text-slate-400 hover:text-primary"
                                        )}
                                    >
                                        {pm === '' ? 'Tất cả' : pm === 'Cash' ? 'Tiền mặt' : 'Công nợ'}
                                    </button>
                                ))}
                            </div>

                            {(searchPartnerQuery || searchIdQuery || minPriceQuery || maxPriceQuery || exactPriceQuery || searchProductQuery) && (
                                <button
                                    type="button"
                                    onClick={handleClearSearch}
                                    className="px-2.5 py-1.5 text-rose-500 hover:bg-rose-500/10 rounded-xl font-extrabold text-[10.5px] uppercase transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                    <X size={13} />
                                    <span>Xóa lọc</span>
                                </button>
                            )}

                            <div className="flex items-center gap-2 ml-auto">
                                <span className="text-[10px] font-extrabold uppercase text-slate-400">Dòng:</span>
                                <CustomSelect
                                    className="border border-black/[0.08] dark:border-white/[0.1] rounded-xl px-1 py-0.5 min-w-[96px] text-xs"
                                    value={limit}
                                    onChange={e => { setLimit(parseInt(e.target.value)); setPage(1); }}
                                    options={[
                                        { value: 10, label: "10 dòng" },
                                        { value: 20, label: "20 dòng" },
                                        { value: 30, label: "30 dòng" },
                                        { value: 50, label: "50 dòng" },
                                        { value: 100, label: "100 dòng" }
                                    ]}
                                />
                            </div>
                        </div>
                    </div>

                    <AnimatePresence>
                        {activeTab === 'Sale' && duplicates.length > 0 && (
                            <m.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden"
                            >
                                <div
                                    style={isGlassTheme ? cardGlassStyle : undefined}
                                    className="border border-amber-500/30 bg-amber-500/[0.07] rounded-2xl p-4 flex items-center justify-between gap-4"
                                >
                                    <div className="flex items-center gap-3.5">
                                        <div className="w-10 h-10 bg-amber-500/15 rounded-2xl flex items-center justify-center text-amber-600 shrink-0">
                                            <AlertTriangle size={22} />
                                        </div>
                                        <div>
                                            <h3 className="font-black text-amber-700 dark:text-amber-400 uppercase text-xs tracking-wider">Cảnh báo trùng đơn</h3>
                                            <p className="text-amber-700/80 dark:text-amber-300/80 text-xs font-semibold mt-0.5">Phát hiện {duplicates.length} cặp đơn hàng có nội dung giống hệt nhau nhưng người nhập khác nhau.</p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setShowOnlyDuplicates(!showOnlyDuplicates)}
                                        className={cn(
                                            "px-4 py-2 rounded-xl font-extrabold text-[11px] uppercase transition-all cursor-pointer shrink-0",
                                            showOnlyDuplicates
                                                ? "bg-amber-600 text-white shadow-xs"
                                                : "bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25"
                                        )}
                                    >
                                        {showOnlyDuplicates ? 'Hiện tất cả' : 'Xem đơn trùng'}
                                    </button>
                                </div>
                            </m.div>
                        )}
                    </AnimatePresence>

                    {/* Unified Glass Table Card */}
                    <div
                        style={isGlassTheme ? cardGlassStyle : undefined}
                        className={cn(
                            "rounded-[24px] border shadow-[0_12px_36px_-16px_rgba(0,0,0,0.1)] overflow-hidden min-h-[420px]",
                            !isGlassTheme && "bg-white/90 dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]"
                        )}
                    >
                        <AnimatePresence mode="wait">
                            {loading ? (
                                <m.div
                                    key="loading"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="p-20 text-center flex flex-col items-center gap-3"
                                >
                                    <div className="w-10 h-10 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin" />
                                    <div className="text-slate-400 font-extrabold uppercase text-xs tracking-wider">Đang tải dữ liệu...</div>
                                </m.div>
                            ) : (
                                <m.div
                                    key={activeTab + page}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.18 }}
                                    className="w-full overflow-x-auto"
                                >
                                    <table className="w-full text-left border-collapse">
                                        <thead className="bg-black/[0.025] dark:bg-white/[0.03] border-b border-black/[0.06] dark:border-white/[0.08] sticky top-0 z-10 print:hidden text-[10.5px] font-extrabold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                                            <tr>
                                                <th onClick={() => handleSort('display_id')} className="py-3 px-4 cursor-pointer hover:text-primary transition-colors whitespace-nowrap">
                                                    <div className="flex items-center gap-1">Mã đơn <SortIcon field="display_id" /></div>
                                                </th>
                                                <th onClick={() => handleSort('date')} className="py-3 px-4 cursor-pointer hover:text-primary transition-colors whitespace-nowrap">
                                                    <div className="flex items-center gap-1">Ngày giờ <SortIcon field="date" /></div>
                                                </th>
                                                <th className="py-3 px-4 min-w-[240px]">Đối tác & Sản phẩm</th>
                                                <th onClick={() => handleSort('total_amount')} className="py-3 px-4 text-right cursor-pointer hover:text-primary transition-colors whitespace-nowrap">
                                                    <div className="flex items-center justify-end gap-1">Tổng tiền <SortIcon field="total_amount" /></div>
                                                </th>
                                                <th className="py-3 px-3 text-center whitespace-nowrap">SL</th>
                                                <th className="py-3 px-4 text-center whitespace-nowrap">PTTT</th>
                                                <th className="py-3 px-4 text-right whitespace-nowrap">Thao tác</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                                            {orders
                                                .filter(o => !showOnlyDuplicates || (Array.isArray(duplicates) && duplicates.some(group => Array.isArray(group) && group.some(do_item => do_item.id === o.id))))
                                                .map((o) => {
                                                    const isDuplicate = Array.isArray(duplicates) && duplicates.some(group => Array.isArray(group) && group.some(do_item => do_item.id === o.id));
                                                    return (
                                                        <tr
                                                            key={o.id}
                                                            className={cn(
                                                                "hover:bg-primary/[0.035] dark:hover:bg-white/[0.03] group transition-colors cursor-pointer",
                                                                isDuplicate && "bg-amber-500/[0.06] hover:bg-amber-500/[0.1]"
                                                            )}
                                                            onClick={() => setSelectedOrder(o)}
                                                        >
                                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                                <span className="font-mono font-extrabold text-xs px-2 py-0.5 rounded-lg bg-primary/10 text-primary">
                                                                    #{o.display_id || o.id}
                                                                </span>
                                                                {(() => {
                                                                    const group = Array.isArray(duplicates) ? duplicates.find(g => Array.isArray(g) && g.some(do_item => do_item.id === o.id)) : null;
                                                                    if (group) {
                                                                        const other = group.find(do_item => do_item.id !== o.id);
                                                                        if (!other) return null;
                                                                        return (
                                                                            <div className="flex flex-col gap-1 mt-1.5">
                                                                                <div className="text-[9px] font-extrabold text-amber-700 dark:text-amber-300 bg-amber-500/12 px-1.5 py-0.5 rounded-md inline-block uppercase w-fit">
                                                                                    Trùng #{other.display_id || other.id} ({other.created_by || 'Chưa rõ'})
                                                                                </div>
                                                                                {confirmedIds.includes(o.id) ? (
                                                                                    <div className="flex items-center gap-1 text-[9px] font-black text-white bg-emerald-600 px-2 py-0.5 rounded-md w-fit">
                                                                                        <CheckCircle size={9} /> ĐÃ XÁC NHẬN
                                                                                    </div>
                                                                                ) : confirmingId === o.id ? (
                                                                                    <div className="flex items-center gap-1 text-[9px] font-bold text-slate-500 px-1.5 py-0.5 w-fit">
                                                                                        <div className="w-2.5 h-2.5 border-2 border-primary border-t-transparent rounded-full animate-spin" /> Đang lưu...
                                                                                    </div>
                                                                                ) : (
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={(e) => { e.stopPropagation(); handleCheckDuplicate(o.id); }}
                                                                                        className="flex items-center gap-1 text-[9px] font-extrabold text-emerald-700 dark:text-emerald-400 bg-emerald-500/12 hover:bg-emerald-500/20 px-1.5 py-0.5 rounded-md transition-colors w-fit cursor-pointer"
                                                                                    >
                                                                                        <CheckCircle size={9} /> XÁC NHẬN OK
                                                                                    </button>
                                                                                )}
                                                                            </div>
                                                                        );
                                                                    }
                                                                    return null;
                                                                })()}
                                                            </td>
                                                            <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300 text-[11.5px] font-bold whitespace-nowrap tabular-nums">
                                                                {formatDate(o.date)}
                                                                <div className="text-[10.5px] text-primary mt-0.5 flex items-center gap-1 font-semibold">
                                                                    <User size={10} /> {o.created_by || 'Admin'}
                                                                </div>
                                                            </td>
                                                            <td className="px-4 py-3.5 min-w-[240px]">
                                                                <div className="flex items-center gap-2 mb-1.5">
                                                                    <span className="font-black text-slate-900 dark:text-white uppercase text-xs tracking-tight truncate max-w-[220px]">
                                                                        {o.partner_name}
                                                                    </span>
                                                                    {o.is_consignment && (
                                                                        <span className="px-1.5 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-400 text-[9px] font-extrabold uppercase flex items-center gap-0.5 shrink-0">
                                                                            <Warehouse size={9} /> Gửi kho
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                {o.details && o.details.length > 0 && (
                                                                    <div className="flex flex-wrap gap-1 cursor-default" onClick={e => e.stopPropagation()}>
                                                                        {o.details.slice(0, 5).map((d, dIdx) => (
                                                                            <div
                                                                                key={dIdx}
                                                                                className="px-2 py-0.5 bg-black/[0.04] dark:bg-white/[0.06] rounded-lg text-[9.5px] font-bold uppercase flex items-center gap-1 text-slate-700 dark:text-slate-200"
                                                                            >
                                                                                <span className="truncate max-w-[95px]">{d.product_name}</span>
                                                                                <span className="text-[8.5px] opacity-40">×</span>
                                                                                <span className="text-primary font-black">{d.quantity}</span>
                                                                            </div>
                                                                        ))}
                                                                        {o.details.length > 5 && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={(e) => { e.stopPropagation(); setSelectedOrder(o); }}
                                                                                className="px-2 py-0.5 bg-primary/10 hover:bg-primary/20 rounded-lg text-[9px] font-extrabold text-primary uppercase transition-colors cursor-pointer"
                                                                                title="Bấm để xem tất cả món"
                                                                            >
                                                                                +{o.details.length - 5} món
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td className={cn("px-4 py-3.5 text-right font-black text-[15px] whitespace-nowrap tabular-nums", o.total_amount < 0 ? "text-amber-600 dark:text-amber-400" : "text-primary")}>
                                                                {formatNumber(o.total_amount)}
                                                                {o.total_amount < 0 && <div className="text-[9px] uppercase font-bold text-amber-500 mt-0.5">Trả hàng</div>}
                                                            </td>
                                                            <td className="px-3 py-3.5 text-center whitespace-nowrap">
                                                                <span className="inline-flex items-center justify-center min-w-[24px] px-1.5 py-0.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 font-extrabold text-[11px] tabular-nums">
                                                                    {o.details?.length || 0}
                                                                </span>
                                                            </td>
                                                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                                {o.total_amount < 0 ? (
                                                                    <span className={cn("px-2.5 py-1 rounded-full text-[9.5px] font-extrabold uppercase",
                                                                        o.payment_method === 'Debt' ? "bg-amber-500/12 text-amber-700 dark:text-amber-300" :
                                                                            o.payment_method === 'Cash' ? "bg-purple-500/12 text-purple-700 dark:text-purple-300" :
                                                                                "bg-black/[0.05] text-slate-500"
                                                                    )}>
                                                                        {o.payment_method === 'Debt' ? 'Trừ nợ' : o.payment_method === 'Cash' ? 'Hoàn tiền' : 'Chờ xử lý'}
                                                                    </span>
                                                                ) : (
                                                                    <span className={cn("px-2.5 py-1 rounded-full text-[9.5px] font-extrabold uppercase",
                                                                        o.payment_method === 'Cash' ? "bg-primary/12 text-primary" :
                                                                            (o.amount_paid >= o.total_amount ? "bg-sky-500/12 text-sky-700 dark:text-sky-300" : "bg-rose-500/12 text-rose-600 dark:text-rose-400")
                                                                    )}>
                                                                        {o.payment_method === 'Cash' ? 'Tiền mặt' : (o.amount_paid >= o.total_amount ? 'Tất toán' : 'Công nợ')}
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                                <div className="inline-flex items-center gap-1">
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => { e.stopPropagation(); setSelectedOrder(o); }}
                                                                        className="w-8 h-8 rounded-xl bg-black/[0.035] dark:bg-white/[0.06] hover:bg-primary hover:text-white text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                                                                        title="Xem chi tiết"
                                                                    >
                                                                        <Eye size={15} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => { e.stopPropagation(); navigate(activeTab === 'Sale' ? '/pos' : '/purchase', { state: { editOrder: o } }); }}
                                                                        className="w-8 h-8 rounded-xl bg-black/[0.035] dark:bg-white/[0.06] hover:bg-amber-500 hover:text-white text-amber-600 dark:text-amber-400 flex items-center justify-center transition-colors cursor-pointer"
                                                                        title="Chỉnh sửa"
                                                                    >
                                                                        <Edit size={15} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => { e.stopPropagation(); handleDelete(o.id); }}
                                                                        className="w-8 h-8 rounded-xl bg-black/[0.035] dark:bg-white/[0.06] hover:bg-rose-600 hover:text-white text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
                                                                        title="Xóa"
                                                                    >
                                                                        <Trash2 size={15} />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                        </tbody>
                                    </table>
                                    {orders.length === 0 && (
                                        <div className="p-20 text-center text-slate-400 font-extrabold uppercase tracking-wider text-xs">
                                            Không tìm thấy giao dịch nào.
                                        </div>
                                    )}

                                    <div className="px-5 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col md:flex-row justify-between items-center gap-3">
                                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                                            Hiển thị <strong className="text-slate-800 dark:text-white">{totalItems === 0 ? 0 : (page - 1) * limit + 1}–{Math.min(page * limit, totalItems)}</strong> / {totalItems.toLocaleString('vi-VN')} đơn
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
                                                disabled={page === totalPages || totalPages === 0}
                                                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 hover:text-primary disabled:opacity-35 transition-colors text-slate-700 dark:text-slate-300 cursor-pointer"
                                            >
                                                Sau
                                            </button>
                                        </div>
                                    </div>
                                </m.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>

                {/* Modal Chi tiết đơn hàng */}
                <OrderDetailViewModal
                    isOpen={Boolean(selectedOrder)}
                    order={selectedOrder}
                    type={selectedOrder?.type || activeTab}
                    onClose={() => setSelectedOrder(null)}
                    onEditOrder={(ord) => {
                        const targetOrder = ord || selectedOrder;
                        setSelectedOrder(null);
                        navigate((targetOrder?.type || activeTab) === 'Sale' ? '/pos' : '/purchase', { state: { editOrder: targetOrder } });
                    }}
                />



                <AnimatePresence>
                    {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
                    {confirm && (
                        <ConfirmModal
                            isOpen={!!confirm}
                            title={confirm.title}
                            message={confirm.message}
                            confirmText="XÓA"
                            cancelText="HỦY"
                            type={confirm.type}
                            onConfirm={confirm.onConfirm}
                            onCancel={() => setConfirm(null)}
                        />
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}
