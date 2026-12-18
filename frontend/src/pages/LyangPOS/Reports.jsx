import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    TrendingUp, Users, Package, Truck, Calendar, Download, RefreshCcw,
    Search, ChevronUp, ChevronDown, ArrowUpDown, Wheat, Coins, X,
    ExternalLink, PieChart, Timer, FileText, ChevronLeft, ChevronRight,
    CalendarRange, CalendarDays, BarChart3, Clock, Layers, Tag,
    RotateCcw, Printer, FileSpreadsheet, ArrowRight
} from 'lucide-react';
import { formatCurrency, formatNumber, cn } from '../../lib/utils';
import OrderEditPopup from '../../components/modals/OrderEditPopup';
import SearchableSelect from '../../components/forms/SearchableSelect';
import CustomSelect from '../../components/forms/CustomSelect';
import CustomDatePicker from '../../components/forms/CustomDatePicker';
import Portal from '../../components/widgets/Portal';

const toLocalYMD = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

const getVal = (val) => {
    if (typeof val === 'object' && val !== null) {
        if ('target' in val) return val.target?.value;
        if ('value' in val) return val.value;
    }
    return val;
};

const formatMoneyRounded = (val) => formatCurrency(Math.round(Number(val) || 0));

const TABS = [
    { id: 'products', label: 'Sản phẩm', icon: Wheat, searchPlaceholder: 'Tìm theo tên sản phẩm, mã hàng...' },
    { id: 'customers', label: 'Khách hàng', icon: Users, searchPlaceholder: 'Tìm theo tên khách hàng, SĐT...' },
    { id: 'suppliers', label: 'Nhà cung cấp', icon: Truck, searchPlaceholder: 'Tìm theo tên nhà cung cấp, SĐT...' },
    { id: 'synthesis', label: 'Tổng hợp', icon: PieChart, searchPlaceholder: 'Tìm sản phẩm hoặc đối tác...' },
    { id: 'unsold', label: 'Hàng tồn lâu', icon: Timer, searchPlaceholder: 'Tìm tên sản phẩm, mã hàng tồn lâu...' },
];

export default function Reports() {
    const [tab, setTab] = useState('products');
    const [year, setYear] = useState(new Date().getFullYear());
    const [month, setMonth] = useState(new Date().getMonth() + 1);
    const [quarter, setQuarter] = useState(String(Math.ceil((new Date().getMonth() + 1) / 3)));
    const [data, setData] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [loading, setLoading] = useState(false);
    const [showClosing, setShowClosing] = useState(false);

    // Pagination & Sorting state
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(30);
    const [totalItems, setTotalItems] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortBy, setSortBy] = useState('revenue');
    const [sortOrder, setSortOrder] = useState('desc');

    // Brand & Synthesis filters
    const [brands, setBrands] = useState([]);
    const [selectedBrand, setSelectedBrand] = useState('');
    const [synthesisType, setSynthesisType] = useState('Sale'); // 'Sale' | 'Purchase'
    const [groupByBrand, setGroupByBrand] = useState(false);
    const [synthesisBaseData, setSynthesisBaseData] = useState([]);
    const [synthesisPartnerId, setSynthesisPartnerId] = useState('');
    const [synthesisProductId, setSynthesisProductId] = useState('');

    // Unified Time Filter: 'day' | 'month' | 'quarter' | 'year' | 'range' | 'all'
    const [filterMode, setFilterMode] = useState('day');
    const [exactDate, setExactDate] = useState(() => toLocalYMD(new Date()));
    const [rangeStartDate, setRangeStartDate] = useState(() => {
        const d = new Date();
        d.setDate(1);
        return toLocalYMD(d);
    });
    const [rangeEndDate, setRangeEndDate] = useState(() => toLocalYMD(new Date()));

    // Detail drill-down modal
    const [selectedItem, setSelectedItem] = useState(null);
    const [itemOrders, setItemOrders] = useState([]);
    const [showItemOrders, setShowItemOrders] = useState(false);
    const [itemOrdersPage, setItemOrdersPage] = useState(1);
    const [itemOrdersTotalPages, setItemOrdersTotalPages] = useState(1);
    const [itemOrdersLimit] = useState(20);
    const [itemOrdersLoading, setItemOrdersLoading] = useState(false);
    const [editingOrder, setEditingOrder] = useState(null);

    const [overallTotals, setOverallTotals] = useState({
        revenue: 0,
        profit: 0,
        count: 0,
        stock: 0,
        value: 0,
        items_count: 0,
        unique_partners: 0,
        unique_products: 0,
    });

    // Debounce search input so typing feels instant
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(searchTerm), 220);
        return () => clearTimeout(t);
    }, [searchTerm]);

    const filterModeOptions = useMemo(() => [
        { value: 'day', label: 'Theo Ngày', icon: <Calendar size={13} /> },
        { value: 'month', label: 'Theo Tháng', icon: <CalendarDays size={13} /> },
        { value: 'quarter', label: 'Theo Quý', icon: <BarChart3 size={13} /> },
        { value: 'year', label: 'Theo Năm', icon: <TrendingUp size={13} /> },
        { value: 'range', label: 'Khoảng Ngày', icon: <CalendarRange size={13} /> },
        { value: 'all', label: 'Tất Cả', icon: <Clock size={13} /> },
    ], []);

    const monthListOptions = useMemo(() => {
        return Array.from({ length: 12 }, (_, i) => ({
            value: String(i + 1),
            label: `Tháng ${i + 1}`,
        }));
    }, []);

    const quarterListOptions = useMemo(() => [
        { value: '1', label: 'Quý 1 (T1 - T3)' },
        { value: '2', label: 'Quý 2 (T4 - T6)' },
        { value: '3', label: 'Quý 3 (T7 - T9)' },
        { value: '4', label: 'Quý 4 (T10 - T12)' },
    ], []);

    const yearListOptions = useMemo(() => {
        const opts = [];
        for (let i = 2023; i <= new Date().getFullYear() + 1; i++) {
            opts.push({ value: String(i), label: `Năm ${i}` });
        }
        return opts;
    }, []);

    const limitOptions = useMemo(() => [
        { value: '10', label: '10 dòng' },
        { value: '30', label: '30 dòng' },
        { value: '50', label: '50 dòng' },
        { value: '100', label: '100 dòng' },
    ], []);

    const synthesisTypeOptions = useMemo(() => [
        { value: 'Sale', label: 'Hàng Bán' },
        { value: 'Purchase', label: 'Hàng Nhập' },
    ], []);

    const partnerOptions = useMemo(() => {
        const unique = [];
        const seen = new Set();
        synthesisBaseData.forEach((item) => {
            const pid = item.partner_id !== undefined && item.partner_id !== null ? String(item.partner_id) : '0';
            if (!seen.has(pid)) {
                seen.add(pid);
                unique.push({
                    id: pid,
                    name: item.partner_name || (synthesisType === 'Sale' ? 'KHÁCH LẺ' : 'NCC VÃNG LAI'),
                });
            }
        });
        return unique.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    }, [synthesisBaseData, synthesisType]);

    const productOptions = useMemo(() => {
        const unique = [];
        const seen = new Set();
        synthesisBaseData.forEach((item) => {
            const prodId = item.product_id ? String(item.product_id) : '';
            if (prodId && !seen.has(prodId)) {
                seen.add(prodId);
                unique.push({ id: prodId, name: item.product_name });
            }
        });
        return unique.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    }, [synthesisBaseData]);

    const getFilterParams = () => {
        const p = {};
        if (filterMode === 'day') {
            if (exactDate) {
                const parts = exactDate.split('-');
                if (parts.length === 3) {
                    p.year = parts[0];
                    p.month = String(parseInt(parts[1], 10));
                    p.day = String(parseInt(parts[2], 10));
                }
            }
        } else if (filterMode === 'month') {
            p.year = String(year);
            p.month = String(month);
        } else if (filterMode === 'quarter') {
            p.year = String(year);
            p.quarter = String(quarter || '1');
        } else if (filterMode === 'year') {
            p.year = String(year);
        } else if (filterMode === 'range') {
            if (rangeStartDate) p.start_date = rangeStartDate;
            if (rangeEndDate) p.end_date = rangeEndDate;
        }
        return p;
    };

    // Quick preset helpers
    const todayStr = toLocalYMD(new Date());
    const yesterdayStr = (() => {
        const d = new Date();
        d.setDate(d.getDate() - 1);
        return toLocalYMD(d);
    })();
    const nowYear = new Date().getFullYear();
    const nowMonth = new Date().getMonth() + 1;
    const nowQuarter = String(Math.ceil(nowMonth / 3));

    const applyQuickPreset = (preset) => {
        setPage(1);
        if (preset === 'today') {
            setFilterMode('day');
            setExactDate(todayStr);
        } else if (preset === 'yesterday') {
            setFilterMode('day');
            setExactDate(yesterdayStr);
        } else if (preset === 'this_month') {
            setFilterMode('month');
            setYear(nowYear);
            setMonth(nowMonth);
        } else if (preset === 'this_quarter') {
            setFilterMode('quarter');
            setYear(nowYear);
            setQuarter(nowQuarter);
        }
    };

    // Step forward/backward by 1 day/month/quarter/year
    const stepPeriod = (delta) => {
        setPage(1);
        if (filterMode === 'day') {
            const base = exactDate ? new Date(`${exactDate}T00:00:00`) : new Date();
            base.setDate(base.getDate() + delta);
            setExactDate(toLocalYMD(base));
        } else if (filterMode === 'month') {
            const d = new Date(year, Number(month) - 1 + delta, 1);
            setYear(d.getFullYear());
            setMonth(d.getMonth() + 1);
        } else if (filterMode === 'quarter') {
            let q = parseInt(quarter || '1', 10) + delta;
            let y = year;
            if (q < 1) { q = 4; y -= 1; }
            else if (q > 4) { q = 1; y += 1; }
            setQuarter(String(q));
            setYear(y);
        } else if (filterMode === 'year') {
            setYear((y) => y + delta);
        }
    };

    const periodLabel = useMemo(() => {
        if (filterMode === 'day') {
            if (!exactDate) return 'Theo ngày';
            const [y, m, d] = exactDate.split('-');
            return `Ngày ${d}/${m}/${y}`;
        }
        if (filterMode === 'month') return `Tháng ${month}/${year}`;
        if (filterMode === 'quarter') return `Quý ${quarter}/${year}`;
        if (filterMode === 'year') return `Năm ${year}`;
        if (filterMode === 'range') {
            const fmt = (s) => (s ? s.split('-').reverse().join('/') : '...');
            return `${fmt(rangeStartDate)} → ${fmt(rangeEndDate)}`;
        }
        return 'Tất cả thời gian';
    }, [filterMode, exactDate, month, quarter, year, rangeStartDate, rangeEndDate]);

    // Fetch brands once
    useEffect(() => {
        axios.get('/api/products/brands')
            .then((res) => setBrands(Array.isArray(res.data) ? res.data : []))
            .catch((err) => console.error(err));
    }, []);

    // Escape key closes modals (without locking main-content scroll!)
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setShowClosing(false);
                setShowItemOrders(false);
                setEditingOrder(null);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    useEffect(() => {
        setPage(1);
        setSortBy(tab === 'products' || tab === 'synthesis' ? 'revenue' : 'total_amount');
        setSortOrder('desc');
    }, [tab]);

    useEffect(() => {
        if (!selectedBrand) setGroupByBrand(false);
        setSynthesisProductId('');
        setSynthesisPartnerId('');
    }, [selectedBrand]);

    // Fetch synthesis options base data
    useEffect(() => {
        if (tab !== 'synthesis') return;
        const fetchBaseData = async () => {
            try {
                const dateParams = getFilterParams();
                const params = new URLSearchParams({
                    ...dateParams,
                    search: debouncedSearch,
                    brand: selectedBrand,
                    type: synthesisType,
                    flatten: 'true',
                });
                const res = await axios.get(`/api/reports/synthesis?${params.toString()}`);
                const fullData = res.data.items || res.data || [];
                setSynthesisBaseData(Array.isArray(fullData) ? fullData : []);
            } catch (err) {
                console.error(err);
            }
        };
        fetchBaseData();
    }, [tab, filterMode, exactDate, year, month, quarter, rangeStartDate, rangeEndDate, debouncedSearch, selectedBrand, synthesisType]);

    // Fetch main table data
    const fetchData = async () => {
        setLoading(true);
        try {
            const dateParams = getFilterParams();
            const params = new URLSearchParams({
                ...dateParams,
                page,
                limit,
                sort_by: sortBy,
                sort_order: sortOrder,
                search: debouncedSearch,
                brand: selectedBrand,
            });

            let res;
            if (tab === 'products') {
                res = await axios.get(`/api/reports/products?${params.toString()}`);
            } else if (tab === 'customers') {
                params.append('type', 'Customer');
                res = await axios.get(`/api/reports/partners?${params.toString()}`);
            } else if (tab === 'suppliers') {
                params.append('type', 'Supplier');
                res = await axios.get(`/api/reports/partners?${params.toString()}`);
            } else if (tab === 'unsold') {
                res = await axios.get(`/api/reports/unsold?${params.toString()}`);
            } else if (tab === 'synthesis') {
                params.append('type', synthesisType);
                params.append('flatten', 'true');
                if (synthesisPartnerId) params.append('partner_id', synthesisPartnerId);
                if (synthesisProductId) params.append('product_id', synthesisProductId);
                if (groupByBrand) params.append('group_by_brand', 'true');
                res = await axios.get(`/api/reports/synthesis?${params.toString()}`);
            }

            if (res?.data?.items) {
                setData(res.data.items);
                setTotalItems(res.data.total ?? res.data.items.length);
                setTotalPages(res.data.pages || 1);
            } else {
                const arr = Array.isArray(res?.data) ? res.data : [];
                setData(arr);
                setTotalItems(arr.length);
                setTotalPages(1);
            }
        } catch (err) {
            console.error('Lỗi tải báo cáo:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [tab, filterMode, exactDate, year, month, quarter, rangeStartDate, rangeEndDate, page, limit, sortBy, sortOrder, debouncedSearch, selectedBrand, synthesisType, synthesisPartnerId, synthesisProductId, groupByBrand]);

    // Fetch overall KPI totals
    useEffect(() => {
        const fetchTotals = async () => {
            try {
                const dateParams = getFilterParams();
                const params = new URLSearchParams({
                    ...dateParams,
                    search: debouncedSearch,
                    brand: selectedBrand,
                });
                let res;
                if (tab === 'products') {
                    res = await axios.get(`/api/reports/products?${params.toString()}`);
                } else if (tab === 'unsold') {
                    res = await axios.get(`/api/reports/unsold?${params.toString()}`);
                } else if (tab === 'synthesis') {
                    params.append('type', synthesisType);
                    params.append('flatten', 'true');
                    if (synthesisPartnerId) params.append('partner_id', synthesisPartnerId);
                    if (synthesisProductId) params.append('product_id', synthesisProductId);
                    if (groupByBrand) params.append('group_by_brand', 'true');
                    res = await axios.get(`/api/reports/synthesis?${params.toString()}`);
                } else {
                    params.append('type', tab === 'customers' ? 'Customer' : 'Supplier');
                    res = await axios.get(`/api/reports/partners?${params.toString()}`);
                }
                const fullData = Array.isArray(res?.data?.items) ? res.data.items : (Array.isArray(res?.data) ? res.data : []);
                let rev = 0, prof = 0, cnt = 0, stock = 0, value = 0, items_count = 0, unique_partners = 0, unique_products = 0;

                if (tab === 'unsold') {
                    items_count = fullData.length;
                    stock = fullData.reduce((s, i) => s + (Number(i.stock) || 0), 0);
                    value = fullData.reduce((s, i) => s + (Number(i.total_value) || 0), 0);
                } else if (tab === 'synthesis') {
                    rev = fullData.reduce((s, i) => s + (Number(i.revenue) || 0), 0);
                    cnt = fullData.reduce((s, i) => s + (Number(i.quantity) || 0), 0);
                    items_count = fullData.length;
                    unique_partners = new Set(fullData.map((i) => i.partner_name || 'KHÁCH LẺ')).size;
                    unique_products = new Set(fullData.map((i) => i.product_name || i.product_id)).size;
                } else {
                    rev = fullData.reduce((s, i) => s + (Number(i.revenue || i.total_amount || i.total) || 0), 0);
                    prof = (tab === 'products' || tab === 'customers')
                        ? fullData.reduce((s, i) => s + (Number(i.profit) || 0), 0)
                        : 0;
                    cnt = tab === 'products'
                        ? fullData.reduce((s, i) => s + (Number(i.quantity) || 0), 0)
                        : fullData.reduce((s, i) => s + (Number(i.count) || 0), 0);
                    items_count = fullData.length;
                }
                setOverallTotals({ revenue: rev, profit: prof, count: cnt, stock, value, items_count, unique_partners, unique_products });
            } catch (e) {
                console.error(e);
            }
        };
        fetchTotals();
    }, [tab, filterMode, exactDate, year, month, quarter, rangeStartDate, rangeEndDate, debouncedSearch, selectedBrand, synthesisType, synthesisPartnerId, synthesisProductId, groupByBrand]);

    const handleSort = (field) => {
        if (sortBy === field) {
            setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortBy(field);
            setSortOrder('desc');
        }
        setPage(1);
    };

    const SortIcon = ({ field }) => {
        if (sortBy !== field) return <ArrowUpDown size={12} className="ml-1 opacity-30 group-hover:opacity-70 transition-opacity shrink-0" />;
        return sortOrder === 'asc'
            ? <ChevronUp size={13} className="ml-1 text-primary shrink-0" />
            : <ChevronDown size={13} className="ml-1 text-primary shrink-0" />;
    };

    const viewItemOrders = async (item, pageNum = 1) => {
        if (tab === 'unsold') return;
        setSelectedItem(item);
        setItemOrdersPage(pageNum);
        setItemOrdersLoading(true);
        setShowItemOrders(true);
        try {
            const dateParams = getFilterParams();
            const params = new URLSearchParams({
                ...dateParams,
                page: pageNum,
                limit: itemOrdersLimit,
            });
            if (tab === 'products') {
                params.append('product_id', item.id);
                params.append('type', 'Sale');
            } else if (tab === 'synthesis') {
                params.append('type', synthesisType);
                if (item.product_id) params.append('product_id', item.product_id);
                params.append('partner_id', item.partner_id !== undefined && item.partner_id !== null ? item.partner_id : '0');
            } else {
                params.append('partner_id', item.id);
                params.append('type', tab === 'customers' ? 'Sale' : 'Purchase');
            }
            const res = await axios.get(`/api/orders?${params.toString()}`);
            if (res.data.items) {
                setItemOrders(res.data.items);
                setItemOrdersTotalPages(res.data.pages || 1);
            } else {
                setItemOrders(Array.isArray(res.data) ? res.data : []);
                setItemOrdersTotalPages(1);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setItemOrdersLoading(false);
        }
    };

    const handlePrintSummary = () => {
        const modal = document.getElementById('summary-modal-content');
        if (!modal) return;
        const iframe = document.createElement('iframe');
        iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:none;';
        document.body.appendChild(iframe);
        const doc = iframe.contentWindow.document;
        doc.open();
        doc.write(`
            <html>
                <head>
                    <title>Báo cáo kinh doanh</title>
                    <style>
                        @page { size: auto; margin: 15mm; }
                        body { margin: 0; padding: 0; font-family: sans-serif; }
                        .no-print { display: none !important; }
                    </style>
                </head>
                <body>${modal.innerHTML}</body>
            </html>
        `);
        doc.close();
        document.querySelectorAll('style').forEach((style) => {
            const s = doc.createElement('style');
            s.textContent = style.textContent;
            doc.head.appendChild(s);
        });
        setTimeout(() => {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
            document.body.removeChild(iframe);
        }, 300);
    };

    const handleExportSynthesis = async () => {
        try {
            const dateParams = getFilterParams();
            const params = new URLSearchParams({
                ...dateParams,
                type: synthesisType,
                flatten: 'true',
            });
            if (synthesisPartnerId) params.append('partner_id', synthesisPartnerId);
            if (synthesisProductId) params.append('product_id', synthesisProductId);
            if (selectedBrand) params.append('brand', selectedBrand);
            if (groupByBrand) params.append('group_by_brand', 'true');

            const res = await axios.get(`/api/reports/synthesis?${params.toString()}`);
            const items = res.data.items || res.data || [];

            const XLSX = await import('xlsx');
            const excelRows = items.map((r) => ({
                'Đối Tác': r.partner_name || (synthesisType === 'Sale' ? 'KHÁCH LẺ' : 'NCC VÃNG LAI'),
                'Số Điện Thoại': r.partner_phone || '',
                'Sản Phẩm': r.product_name || '',
                'Hãng': r.brand || '',
                'ĐVT': r.unit || '',
                'Số Lượng': r.quantity || 0,
                'Doanh Thu': Math.round(r.revenue || 0),
                'Ghi Chú': r.is_from_combo ? `Từ Combo: ${r.original_combo}` : '',
            }));

            const ws = XLSX.utils.json_to_sheet(excelRows);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'BaoCaoTongHop');

            const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
            const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

            const { saveOrOpenFile } = await import('../../utils/downloadHelper');
            const todayTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
            await saveOrOpenFile(blob, `bao_cao_tong_hop_${synthesisType}_${todayTag}.xlsx`);
        } catch (err) {
            console.error('Export Synthesis Error:', err);
        }
    };

    const activeTabMeta = TABS.find((t) => t.id === tab) || TABS[0];
    const profitMargin = overallTotals.revenue > 0
        ? ((overallTotals.profit / overallTotals.revenue) * 100).toFixed(1)
        : '0.0';

    const maxRowRevenue = useMemo(() => {
        if (!data.length) return 1;
        return Math.max(...data.map((i) => Number(i.revenue || i.total_amount || i.total || i.total_value || 0)), 1);
    }, [data]);

    const hasSubFilters = Boolean(searchTerm || selectedBrand || synthesisPartnerId || synthesisProductId || groupByBrand);

    const resetSubFilters = () => {
        setSearchTerm('');
        setSelectedBrand('');
        setSynthesisPartnerId('');
        setSynthesisProductId('');
        setGroupByBrand(false);
        setPage(1);
    };

    return (
        <div className="pt-1.5 px-4 pb-20 w-full max-w-[1600px] mx-auto transition-colors duration-300 font-sans">
            <div className="flex flex-col gap-3">
                {/* 1. Compact Header + Actions */}
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-black text-primary uppercase tracking-tight flex items-center gap-2.5 leading-tight">
                            <FileText className="text-primary shrink-0" size={26} />
                            Báo cáo kinh doanh
                        </h1>
                        <div className="flex items-center gap-2 mt-0.5">
                            <span className="px-1.5 py-0.5 bg-primary/10 text-primary text-[9px] font-black uppercase rounded-md tracking-tighter">LyangPOS</span>
                            <span className="w-1 h-1 rounded-full bg-primary/60" />
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                Doanh thu, lợi nhuận, khách hàng & tồn kho theo kỳ • <strong className="text-primary dark:text-[#d4a574]">{periodLabel}</strong>
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            onClick={() => fetchData()}
                            className="p-2 bg-surface/80 hover:bg-primary/10 rounded-xl border border-border text-slate-600 dark:text-slate-300 hover:text-primary transition-all active:scale-95"
                            title="Làm mới dữ liệu"
                        >
                            <RefreshCcw size={16} className={loading ? 'animate-spin text-primary' : ''} />
                        </button>
                        {tab === 'synthesis' && (
                            <button
                                onClick={handleExportSynthesis}
                                className="flex items-center gap-1.5 px-3.5 py-2 bg-surface/80 hover:bg-primary/10 border border-border rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-primary transition-all"
                            >
                                <FileSpreadsheet size={15} />
                                <span>Xuất Excel</span>
                            </button>
                        )}
                        <button
                            onClick={() => setShowClosing(true)}
                            className="flex items-center gap-1.5 bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider active:scale-95 transition-all shadow-xs"
                        >
                            <Download size={15} />
                            <span>Xuất báo cáo</span>
                        </button>
                    </div>
                </div>

                {/* 2. Unified Time Filter Bar + Quick Presets + Period Stepper */}
                <div className="pos-card bg-gradient-to-r from-primary/[0.06] via-transparent to-[#d4a574]/[0.08] dark:from-primary/[0.12] dark:via-transparent dark:to-[#d4a574]/[0.08] border border-primary/20 dark:border-primary/25 rounded-2xl px-3.5 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2.5 relative z-40">
                    {/* Left: Mode + Contextual Date Picker + < > Stepper */}
                    <div className="flex flex-wrap items-center gap-2">
                        <CustomSelect
                            value={filterMode}
                            onChange={(val) => {
                                setFilterMode(getVal(val));
                                setPage(1);
                            }}
                            options={filterModeOptions}
                            className="min-w-[140px] text-xs font-extrabold border-primary/25 bg-white/70 dark:bg-slate-900/60"
                        />

                        {filterMode !== 'all' && filterMode !== 'range' && (
                            <div className="flex items-center gap-1 bg-white/75 dark:bg-slate-900/60 border border-primary/20 rounded-xl p-0.5">
                                <button
                                    type="button"
                                    onClick={() => stepPeriod(-1)}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-primary hover:bg-primary/10 transition-colors"
                                    title="Kỳ trước"
                                >
                                    <ChevronLeft size={14} />
                                </button>

                                {filterMode === 'day' && (
                                    <CustomDatePicker
                                        value={exactDate}
                                        onChange={(val) => {
                                            setExactDate(getVal(val) || '');
                                            setPage(1);
                                        }}
                                        className="w-[138px]"
                                        inputClassName="bg-transparent border-none shadow-none text-xs font-bold text-primary dark:text-white px-1.5 py-1"
                                    />
                                )}

                                {filterMode === 'month' && (
                                    <div className="flex items-center gap-1 px-1">
                                        <CustomSelect
                                            value={String(month)}
                                            onChange={(val) => { setMonth(getVal(val)); setPage(1); }}
                                            options={monthListOptions}
                                            className="min-w-[100px] border-none bg-transparent text-xs font-bold"
                                        />
                                        <span className="text-slate-300 dark:text-slate-600">/</span>
                                        <CustomSelect
                                            value={String(year)}
                                            onChange={(val) => { setYear(parseInt(getVal(val), 10) || nowYear); setPage(1); }}
                                            options={yearListOptions}
                                            className="min-w-[92px] border-none bg-transparent text-xs font-bold"
                                        />
                                    </div>
                                )}

                                {filterMode === 'quarter' && (
                                    <div className="flex items-center gap-1 px-1">
                                        <CustomSelect
                                            value={String(quarter || '1')}
                                            onChange={(val) => { setQuarter(getVal(val)); setPage(1); }}
                                            options={quarterListOptions}
                                            className="min-w-[135px] border-none bg-transparent text-xs font-bold"
                                        />
                                        <span className="text-slate-300 dark:text-slate-600">/</span>
                                        <CustomSelect
                                            value={String(year)}
                                            onChange={(val) => { setYear(parseInt(getVal(val), 10) || nowYear); setPage(1); }}
                                            options={yearListOptions}
                                            className="min-w-[92px] border-none bg-transparent text-xs font-bold"
                                        />
                                    </div>
                                )}

                                {filterMode === 'year' && (
                                    <CustomSelect
                                        value={String(year)}
                                        onChange={(val) => { setYear(parseInt(getVal(val), 10) || nowYear); setPage(1); }}
                                        options={yearListOptions}
                                        className="min-w-[100px] border-none bg-transparent text-xs font-bold"
                                    />
                                )}

                                <button
                                    type="button"
                                    onClick={() => stepPeriod(1)}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-primary hover:bg-primary/10 transition-colors"
                                    title="Kỳ sau"
                                >
                                    <ChevronRight size={14} />
                                </button>
                            </div>
                        )}

                        {filterMode === 'range' && (
                            <div className="flex items-center gap-1.5 bg-surface-2/60 border border-border rounded-xl px-2 py-0.5">
                                <CustomDatePicker
                                    value={rangeStartDate}
                                    onChange={(val) => { setRangeStartDate(getVal(val) || ''); setPage(1); }}
                                    placeholder="Từ ngày"
                                    className="w-[132px]"
                                    inputClassName="bg-transparent border-none shadow-none text-xs font-bold text-primary dark:text-white px-1 py-1"
                                />
                                <ArrowRight size={13} className="text-slate-400 shrink-0" />
                                <CustomDatePicker
                                    value={rangeEndDate}
                                    onChange={(val) => { setRangeEndDate(getVal(val) || ''); setPage(1); }}
                                    placeholder="Đến ngày"
                                    className="w-[132px]"
                                    inputClassName="bg-transparent border-none shadow-none text-xs font-bold text-primary dark:text-white px-1 py-1"
                                />
                            </div>
                        )}

                        {filterMode === 'all' && (
                            <span className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-xs font-bold">
                                Toàn bộ lịch sử
                            </span>
                        )}
                    </div>

                    {/* Right: Quick Date Presets */}
                    <div className="flex flex-wrap items-center gap-1 bg-white/70 dark:bg-slate-900/50 border border-primary/20 rounded-xl p-0.5">
                        {[
                            { id: 'today', label: 'Hôm nay', active: filterMode === 'day' && exactDate === todayStr },
                            { id: 'yesterday', label: 'Hôm qua', active: filterMode === 'day' && exactDate === yesterdayStr },
                            { id: 'this_month', label: 'Tháng này', active: filterMode === 'month' && Number(month) === nowMonth && Number(year) === nowYear },
                            { id: 'this_quarter', label: 'Quý này', active: filterMode === 'quarter' && String(quarter) === nowQuarter && Number(year) === nowYear },
                        ].map((preset) => (
                            <button
                                key={preset.id}
                                type="button"
                                onClick={() => applyQuickPreset(preset.id)}
                                className={cn(
                                    'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all',
                                    preset.active
                                        ? 'bg-primary text-white shadow-xs'
                                        : 'text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-primary/5'
                                )}
                            >
                                {preset.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* 3. Compact Unified KPI Strip (4 columns, themed tints per zone) */}
                <div className="pos-card bg-transparent border border-primary/20 dark:border-primary/25 rounded-2xl shadow-xs overflow-hidden">
                    {tab === 'unsold' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border/70">
                            <div className="px-4 py-3 bg-gradient-to-br from-amber-500/[0.09] to-transparent dark:from-amber-500/[0.12] flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-extrabold text-amber-700/80 dark:text-amber-400 uppercase tracking-wider">Số mặt hàng tồn lâu</p>
                                    <p className="text-xl font-black text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">{formatNumber(overallTotals.items_count)} <span className="text-xs font-bold opacity-70">SP</span></p>
                                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Cần đẩy bán / xả kho</p>
                                </div>
                                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                                    <Timer size={18} />
                                </div>
                            </div>
                            <div className="px-4 py-3 bg-gradient-to-br from-primary/[0.08] to-transparent dark:from-primary/[0.14] flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-extrabold text-primary/80 dark:text-emerald-400 uppercase tracking-wider">Tổng số lượng tồn</p>
                                    <p className="text-xl font-black text-primary dark:text-emerald-400 tabular-nums mt-0.5">{formatNumber(overallTotals.stock)}</p>
                                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Đơn vị còn trong kho</p>
                                </div>
                                <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary dark:text-emerald-400 flex items-center justify-center shrink-0">
                                    <Package size={18} />
                                </div>
                            </div>
                            <div className="px-4 py-3 bg-gradient-to-br from-rose-500/[0.08] to-transparent dark:from-rose-500/[0.12] flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-extrabold text-rose-600/80 dark:text-rose-400 uppercase tracking-wider">Tổng vốn tồn đọng</p>
                                    <p className="text-xl font-black text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">{formatMoneyRounded(overallTotals.value)}</p>
                                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Tính theo giá vốn tồn kho</p>
                                </div>
                                <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                                    <Coins size={18} />
                                </div>
                            </div>
                        </div>
                    ) : tab === 'synthesis' ? (
                        <div className="grid grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 xl:divide-x divide-border/70">
                            <div className="px-4 py-3 bg-gradient-to-br from-primary/[0.09] to-transparent dark:from-primary/[0.16] flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-extrabold text-primary/80 dark:text-emerald-400 uppercase tracking-wider">
                                        {synthesisType === 'Sale' ? 'Tổng tiền hàng bán' : 'Tổng tiền hàng nhập'}
                                    </p>
                                    <p className="text-xl font-black text-primary dark:text-emerald-400 tabular-nums mt-0.5">
                                        {formatMoneyRounded(overallTotals.revenue)}
                                    </p>
                                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{periodLabel}</p>
                                </div>
                                <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary dark:text-emerald-400 hidden sm:flex items-center justify-center shrink-0">
                                    <Coins size={18} />
                                </div>
                            </div>
                            <div className="px-4 py-3 bg-gradient-to-br from-[#d4a574]/[0.14] to-transparent dark:from-[#d4a574]/[0.12] flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-extrabold text-[#8b6f47] dark:text-[#d4a574] uppercase tracking-wider">Tổng số lượng hàng</p>
                                    <p className="text-xl font-black text-[#8b6f47] dark:text-[#d4a574] tabular-nums mt-0.5">{formatNumber(overallTotals.count)}</p>
                                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{overallTotals.items_count} dòng tổng hợp</p>
                                </div>
                                <div className="w-9 h-9 rounded-xl bg-[#d4a574]/20 text-[#8b6f47] dark:text-[#d4a574] hidden sm:flex items-center justify-center shrink-0">
                                    <Package size={18} />
                                </div>
                            </div>
                            <div className="px-4 py-3 bg-gradient-to-br from-teal-500/[0.08] to-transparent dark:from-teal-500/[0.12] flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-extrabold text-teal-700/80 dark:text-teal-400 uppercase tracking-wider">Số đối tác</p>
                                    <p className="text-xl font-black text-teal-700 dark:text-teal-400 tabular-nums mt-0.5">{formatNumber(overallTotals.unique_partners)}</p>
                                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{synthesisType === 'Sale' ? 'Khách mua trong kỳ' : 'NCC nhập trong kỳ'}</p>
                                </div>
                                <div className="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-700 dark:text-teal-400 hidden sm:flex items-center justify-center shrink-0">
                                    <Users size={18} />
                                </div>
                            </div>
                            <div className="px-4 py-3 bg-gradient-to-br from-amber-500/[0.08] to-transparent dark:from-amber-500/[0.12] flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-extrabold text-amber-700/80 dark:text-amber-400 uppercase tracking-wider">Số mặt hàng</p>
                                    <p className="text-xl font-black text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">{formatNumber(overallTotals.unique_products)}</p>
                                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{selectedBrand ? `Hãng: ${selectedBrand}` : 'Tất cả nhãn hàng'}</p>
                                </div>
                                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 hidden sm:flex items-center justify-center shrink-0">
                                    <Layers size={18} />
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 xl:divide-x divide-border/70">
                            <div className="px-4 py-3 bg-gradient-to-br from-primary/[0.09] to-transparent dark:from-primary/[0.16] flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-extrabold text-primary/80 dark:text-emerald-400 uppercase tracking-wider">
                                        {tab === 'suppliers' ? 'Tổng tiền nhập hàng' : 'Tổng doanh thu'}
                                    </p>
                                    <p className="text-xl font-black text-primary dark:text-emerald-400 tabular-nums mt-0.5">
                                        {formatMoneyRounded(overallTotals.revenue)}
                                    </p>
                                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{periodLabel}</p>
                                </div>
                                <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary dark:text-emerald-400 hidden sm:flex items-center justify-center shrink-0">
                                    <Coins size={18} />
                                </div>
                            </div>
                            <div className="px-4 py-3 bg-gradient-to-br from-emerald-500/[0.09] to-transparent dark:from-emerald-500/[0.14] flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-extrabold text-emerald-700/85 dark:text-emerald-400 uppercase tracking-wider">
                                        {tab === 'suppliers' ? 'Bình quân / phiếu' : 'Tổng lợi nhuận'}
                                    </p>
                                    <p className={cn(
                                        'text-xl font-black tabular-nums mt-0.5',
                                        tab === 'suppliers'
                                            ? 'text-emerald-700 dark:text-emerald-400'
                                            : overallTotals.profit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                                    )}>
                                        {tab === 'suppliers'
                                            ? formatMoneyRounded(overallTotals.count > 0 ? overallTotals.revenue / overallTotals.count : 0)
                                            : formatMoneyRounded(overallTotals.profit)}
                                    </p>
                                    <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded-md bg-emerald-500/12 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                                        {tab === 'suppliers' ? 'Trung bình mỗi phiếu nhập' : `Biên lãi: ${profitMargin}%`}
                                    </span>
                                </div>
                                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hidden sm:flex items-center justify-center shrink-0">
                                    <TrendingUp size={18} />
                                </div>
                            </div>
                            <div className="px-4 py-3 bg-gradient-to-br from-[#d4a574]/[0.15] to-transparent dark:from-[#d4a574]/[0.12] flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-extrabold text-[#8b6f47] dark:text-[#d4a574] uppercase tracking-wider">
                                        {tab === 'products' ? 'Tổng SL bán ra' : 'Tổng số đơn hàng'}
                                    </p>
                                    <p className="text-xl font-black text-[#8b6f47] dark:text-[#d4a574] tabular-nums mt-0.5">
                                        {formatNumber(overallTotals.count)}
                                    </p>
                                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                        {tab === 'products' ? 'Đơn vị sản phẩm đã xuất' : 'Giao dịch hoàn thành'}
                                    </p>
                                </div>
                                <div className="w-9 h-9 rounded-xl bg-[#d4a574]/20 text-[#8b6f47] dark:text-[#d4a574] hidden sm:flex items-center justify-center shrink-0">
                                    <Package size={18} />
                                </div>
                            </div>
                            <div className="px-4 py-3 bg-gradient-to-br from-teal-500/[0.08] to-transparent dark:from-teal-500/[0.12] flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-extrabold text-teal-700/80 dark:text-teal-400 uppercase tracking-wider">
                                        {tab === 'products' ? 'Mặt hàng phát sinh' : tab === 'customers' ? 'Khách hàng mua' : 'NCC đã nhập'}
                                    </p>
                                    <p className="text-xl font-black text-teal-700 dark:text-teal-400 tabular-nums mt-0.5">
                                        {formatNumber(overallTotals.items_count)}
                                    </p>
                                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                        {selectedBrand ? `Đang lọc hãng: ${selectedBrand}` : 'Bấm vào dòng để xem đơn'}
                                    </p>
                                </div>
                                <div className="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-700 dark:text-teal-400 hidden sm:flex items-center justify-center shrink-0">
                                    <Users size={18} />
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* 4. Main Tabs + Search/Sub-filters + Data Table Card */}
                <div className="pos-card bg-transparent border border-primary/20 dark:border-primary/25 rounded-2xl overflow-hidden shadow-xs flex flex-col">
                    {/* Tab Navigation */}
                    <div className="flex p-1.5 gap-1.5 border-b border-primary/15 bg-primary/[0.05] dark:bg-primary/[0.10] overflow-x-auto no-scrollbar">
                        {TABS.map((t) => {
                            const Icon = t.icon;
                            const isActive = tab === t.id;
                            return (
                                <button
                                    key={t.id}
                                    onClick={() => setTab(t.id)}
                                    className={cn(
                                        'relative z-10 flex-1 min-w-[120px] py-2.5 px-3 font-extrabold uppercase tracking-wider text-xs flex items-center justify-center gap-2 transition-colors rounded-xl whitespace-nowrap',
                                        isActive ? 'text-white' : 'text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-primary/5'
                                    )}
                                >
                                    <Icon size={15} />
                                    <span>{t.label}</span>
                                    {isActive && (
                                        <m.div
                                            layoutId="reportsTabIndicator"
                                            className="absolute inset-0 bg-primary rounded-xl -z-10 shadow-xs"
                                            transition={{ type: 'spring', bounce: 0.18, duration: 0.35 }}
                                        />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Search & Sub-filters Bar */}
                    <div className="px-4 py-2.5 border-b border-primary/15 bg-[#d4a574]/[0.06] dark:bg-white/[0.02] flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                            <div className="relative flex-1 min-w-[220px] max-w-sm">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                                <input
                                    type="text"
                                    placeholder={activeTabMeta.searchPlaceholder}
                                    className="w-full pl-9 pr-8 py-1.5 bg-surface-2/50 border border-border rounded-xl outline-none focus:border-primary font-semibold text-xs text-foreground transition-all"
                                    value={searchTerm}
                                    onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
                                />
                                {searchTerm && (
                                    <button
                                        type="button"
                                        onClick={() => { setSearchTerm(''); setPage(1); }}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600"
                                    >
                                        <X size={13} />
                                    </button>
                                )}
                            </div>

                            {/* Brand Filter available on Products, Unsold, and Synthesis */}
                            {(tab === 'products' || tab === 'unsold' || tab === 'synthesis') && brands.length > 0 && (
                                <div className="min-w-[170px] max-w-[220px]">
                                    <SearchableSelect
                                        placeholder="Tất cả nhãn hàng"
                                        options={brands}
                                        value={selectedBrand}
                                        onChange={(val) => { setSelectedBrand(val); setPage(1); }}
                                        displayValue={(item) => item}
                                        valueKey={null}
                                        className="w-full text-xs"
                                    />
                                </div>
                            )}

                            {tab === 'synthesis' && (
                                <>
                                    <CustomSelect
                                        value={synthesisType}
                                        onChange={(val) => { setSynthesisType(getVal(val)); setPage(1); }}
                                        options={synthesisTypeOptions}
                                        className="min-w-[118px] text-xs font-bold"
                                    />
                                    <div className="min-w-[170px] max-w-[210px]">
                                        <SearchableSelect
                                            placeholder="Tất cả đối tác"
                                            options={partnerOptions}
                                            value={synthesisPartnerId}
                                            onChange={(val) => { setSynthesisPartnerId(val); setPage(1); }}
                                            displayValue="name"
                                            valueKey="id"
                                            className="w-full text-xs"
                                        />
                                    </div>
                                    <div className="min-w-[170px] max-w-[210px]">
                                        <SearchableSelect
                                            placeholder="Tất cả hàng hóa"
                                            options={productOptions}
                                            value={synthesisProductId}
                                            onChange={(val) => { setSynthesisProductId(val); setPage(1); }}
                                            displayValue="name"
                                            valueKey="id"
                                            className="w-full text-xs"
                                        />
                                    </div>
                                    {selectedBrand && (
                                        <button
                                            type="button"
                                            onClick={() => { setGroupByBrand(!groupByBrand); setPage(1); }}
                                            className={cn(
                                                'px-3 py-1.5 rounded-xl font-bold text-xs transition-all border whitespace-nowrap',
                                                groupByBrand
                                                    ? 'bg-primary text-white border-primary'
                                                    : 'bg-surface-2/60 text-primary border-primary/30 hover:bg-primary/10'
                                            )}
                                        >
                                            {groupByBrand ? '✓ Đã gộp hãng' : 'Gộp theo hãng'}
                                        </button>
                                    )}
                                </>
                            )}

                            {hasSubFilters && (
                                <button
                                    type="button"
                                    onClick={resetSubFilters}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/20 transition-all"
                                >
                                    <RotateCcw size={12} />
                                    Xóa lọc
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            {loading && (
                                <span className="text-[11px] font-bold text-primary flex items-center gap-1.5">
                                    <RefreshCcw size={12} className="animate-spin" />
                                    Đang tải...
                                </span>
                            )}
                            <CustomSelect
                                value={String(limit)}
                                onChange={(val) => { setLimit(parseInt(getVal(val), 10) || 30); setPage(1); }}
                                options={limitOptions}
                                className="min-w-[96px] text-xs font-bold"
                            />
                        </div>
                    </div>

                    {/* Table */}
                    <div className={cn('overflow-x-auto transition-opacity duration-150', loading ? 'opacity-60' : 'opacity-100')}>
                        <table className="w-full text-left border-collapse min-w-[760px]">
                            <thead>
                                <tr className="bg-primary/[0.07] dark:bg-primary/[0.14] border-b border-primary/15 text-[10px] font-extrabold tracking-wider text-primary/80 dark:text-emerald-300/90 uppercase">
                                    <th className="w-12 px-3 py-2.5 text-center">#</th>
                                    {tab === 'synthesis' ? (
                                        <>
                                            <th onClick={() => handleSort('partner_name')} className="px-3 py-2.5 cursor-pointer hover:text-primary group"><div className="flex items-center">Đối tác <SortIcon field="partner_name" /></div></th>
                                            <th onClick={() => handleSort('product_name')} className="px-3 py-2.5 cursor-pointer hover:text-primary group"><div className="flex items-center">Sản phẩm <SortIcon field="product_name" /></div></th>
                                            <th onClick={() => handleSort('brand')} className="px-3 py-2.5 cursor-pointer hover:text-primary group"><div className="flex items-center">Hãng <SortIcon field="brand" /></div></th>
                                            <th className="w-20 px-3 py-2.5 text-center">ĐVT</th>
                                            <th onClick={() => handleSort('quantity')} className="w-28 px-3 py-2.5 text-center cursor-pointer hover:text-primary group"><div className="flex items-center justify-center">Số lượng <SortIcon field="quantity" /></div></th>
                                            <th onClick={() => handleSort('revenue')} className="w-36 px-3 py-2.5 text-right cursor-pointer hover:text-primary group"><div className="flex items-center justify-end">Thành tiền <SortIcon field="revenue" /></div></th>
                                            <th className="w-8 px-2 py-2.5"></th>
                                        </>
                                    ) : tab === 'unsold' ? (
                                        <>
                                            <th className="px-3 py-2.5">Sản phẩm</th>
                                            <th className="w-20 px-3 py-2.5 text-center">ĐVT</th>
                                            <th className="w-28 px-3 py-2.5 text-center">Tồn kho</th>
                                            <th className="w-36 px-3 py-2.5 text-right">Vốn tồn kho</th>
                                            <th className="w-32 px-3 py-2.5 text-right">Lần bán cuối</th>
                                            <th className="w-28 px-3 py-2.5 text-right">Số ngày ế</th>
                                        </>
                                    ) : (
                                        <>
                                            <th onClick={() => handleSort('name')} className="px-3 py-2.5 cursor-pointer hover:text-primary group"><div className="flex items-center">{tab === 'products' ? 'Tên sản phẩm' : 'Tên đối tác'} <SortIcon field="name" /></div></th>
                                            {tab === 'products' && <th className="w-20 px-3 py-2.5 text-center">ĐVT</th>}
                                            <th onClick={() => handleSort(tab === 'products' ? 'quantity' : 'count')} className="w-28 px-3 py-2.5 text-center cursor-pointer hover:text-primary group"><div className="flex items-center justify-center">{tab === 'products' ? 'Số lượng' : 'Số đơn'} <SortIcon field={tab === 'products' ? 'quantity' : 'count'} /></div></th>
                                            <th onClick={() => handleSort(tab === 'products' ? 'revenue' : 'total_amount')} className="w-44 px-3 py-2.5 text-right cursor-pointer hover:text-primary group"><div className="flex items-center justify-end">{tab === 'suppliers' ? 'Tiền nhập' : 'Doanh thu'} <SortIcon field={tab === 'products' ? 'revenue' : 'total_amount'} /></div></th>
                                            {tab !== 'suppliers' && <th onClick={() => handleSort('profit')} className="w-36 px-3 py-2.5 text-right cursor-pointer hover:text-primary group"><div className="flex items-center justify-end">Lợi nhuận <SortIcon field="profit" /></div></th>}
                                            <th className="w-8 px-2 py-2.5"></th>
                                        </>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                                {data.length > 0 ? (
                                    data.map((item, idx) => {
                                        const rank = (page - 1) * limit + idx + 1;
                                        const rowRev = Number(item.revenue || item.total_amount || item.total || 0);
                                        const revPct = maxRowRevenue > 0 ? Math.min(100, (rowRev / maxRowRevenue) * 100) : 0;
                                        const rowProfit = Number(item.profit) || 0;
                                        const rowMargin = rowRev > 0 ? ((rowProfit / rowRev) * 100).toFixed(1) : '0.0';
                                        const isClickable = tab !== 'unsold';

                                        return (
                                            <tr
                                                key={item.id || `${tab}-${idx}`}
                                                onClick={() => isClickable && viewItemOrders(item)}
                                                className={cn(
                                                    'transition-colors group even:bg-primary/[0.018] dark:even:bg-white/[0.015]',
                                                    isClickable && 'cursor-pointer hover:bg-primary/[0.06] dark:hover:bg-primary/[0.12]'
                                                )}
                                            >
                                                {/* Rank */}
                                                <td className="px-3 py-2.5 text-center align-middle">
                                                    <span className={cn(
                                                        'inline-flex items-center justify-center w-6 h-6 rounded-lg text-[10px] font-black tabular-nums',
                                                        rank === 1 ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30' :
                                                            rank === 2 ? 'bg-slate-400/15 text-slate-600 dark:text-slate-300 border border-slate-400/30' :
                                                                rank === 3 ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30' :
                                                                    'text-slate-400'
                                                    )}>
                                                        {rank}
                                                    </span>
                                                </td>

                                                {tab === 'synthesis' ? (
                                                    <>
                                                        <td className="px-3 py-2.5 font-bold text-foreground text-xs">{item.partner_name}</td>
                                                        <td className="px-3 py-2.5 font-bold text-foreground text-xs">{item.product_name}</td>
                                                        <td className="px-3 py-2.5">
                                                            {item.brand ? (
                                                                <span className="px-2 py-0.5 rounded-md bg-surface-2 text-[10px] font-bold text-slate-500 uppercase">{item.brand}</span>
                                                            ) : <span className="text-slate-300 text-xs">—</span>}
                                                        </td>
                                                        <td className="px-3 py-2.5 text-center font-semibold text-slate-500 text-xs">{item.unit}</td>
                                                        <td className="px-3 py-2.5 text-center">
                                                            <span className="px-2.5 py-0.5 rounded-lg bg-primary/10 font-black text-primary text-xs tabular-nums">
                                                                {formatNumber(item.quantity)}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 py-2.5 text-right font-black text-slate-900 dark:text-white text-xs tabular-nums">
                                                            {formatNumber(Math.round(rowRev))} đ
                                                        </td>
                                                        <td className="px-2 py-2.5 text-right text-slate-300 group-hover:text-primary transition-colors">
                                                            <ChevronRight size={14} className="inline" />
                                                        </td>
                                                    </>
                                                ) : tab === 'unsold' ? (
                                                    <>
                                                        <td className="px-3 py-2.5">
                                                            <div className="font-bold text-foreground text-xs">{item.name}</div>
                                                            <div className="flex items-center gap-2 mt-0.5">
                                                                {item.code && <span className="text-[10px] text-slate-400 font-mono">{item.code}</span>}
                                                                {item.brand && <span className="text-[10px] text-primary/70 font-bold uppercase">{item.brand}</span>}
                                                            </div>
                                                        </td>
                                                        <td className="px-3 py-2.5 text-center font-semibold text-slate-500 text-xs">{item.unit}</td>
                                                        <td className="px-3 py-2.5 text-center">
                                                            <span className="px-2.5 py-0.5 rounded-lg bg-primary/10 font-black text-primary text-xs tabular-nums">
                                                                {formatNumber(item.stock)}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 py-2.5 text-right font-black text-slate-900 dark:text-white text-xs tabular-nums">
                                                            {formatMoneyRounded(item.total_value)}
                                                        </td>
                                                        <td className="px-3 py-2.5 text-right font-semibold text-slate-500 text-xs">
                                                            {item.last_sold_date || 'Chưa từng bán'}
                                                        </td>
                                                        <td className="px-3 py-2.5 text-right">
                                                            <span className={cn(
                                                                'px-2 py-0.5 rounded-lg font-black text-[11px] tabular-nums',
                                                                item.days_unsold > 90 ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400' :
                                                                    item.days_unsold > 30 ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400' :
                                                                        'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                                            )}>
                                                                {item.days_unsold === 999999 ? 'Chưa bán' : `${item.days_unsold} ngày`}
                                                            </span>
                                                        </td>
                                                    </>
                                                ) : (
                                                    <>
                                                        <td className="px-3 py-2.5">
                                                            <div className="font-bold text-slate-800 dark:text-slate-100 text-xs group-hover:text-primary transition-colors">
                                                                {item.name}
                                                            </div>
                                                            {tab === 'products' && item.brand && (
                                                                <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 font-semibold mt-0.5">
                                                                    <Tag size={10} /> {item.brand}
                                                                </span>
                                                            )}
                                                        </td>
                                                        {tab === 'products' && (
                                                            <td className="px-3 py-2.5 text-center font-semibold text-slate-500 text-xs">{item.unit}</td>
                                                        )}
                                                        <td className="px-3 py-2.5 text-center">
                                                            <span className="px-2.5 py-0.5 rounded-lg bg-primary/10 font-black text-primary text-xs tabular-nums">
                                                                {formatNumber(item.quantity || item.count)}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 py-2.5 text-right">
                                                            <div className="font-black text-slate-900 dark:text-white text-xs tabular-nums">
                                                                {formatNumber(Math.round(rowRev))} đ
                                                            </div>
                                                            <div className="w-24 ml-auto h-1 rounded-full bg-slate-200/70 dark:bg-slate-800 mt-1 overflow-hidden">
                                                                <div
                                                                    className="h-full rounded-full bg-primary/70"
                                                                    style={{ width: `${Math.max(revPct, 4)}%` }}
                                                                />
                                                            </div>
                                                        </td>
                                                        {tab !== 'suppliers' && (
                                                            <td className="px-3 py-2.5 text-right">
                                                                <div className={cn('font-black text-xs tabular-nums', rowProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}>
                                                                    {formatNumber(Math.round(rowProfit))} đ
                                                                </div>
                                                                <div className="text-[10px] text-slate-400 font-semibold">
                                                                    {rowMargin}% lãi
                                                                </div>
                                                            </td>
                                                        )}
                                                        <td className="px-2 py-2.5 text-right text-slate-300 group-hover:text-primary transition-colors">
                                                            <ChevronRight size={14} className="inline" />
                                                        </td>
                                                    </>
                                                )}
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="8" className="p-14 text-center">
                                            <FileText size={28} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                                            <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                                                Không có dữ liệu trong khoảng thời gian này
                                            </p>
                                            <p className="text-xs text-slate-400 mt-0.5">
                                                Thử chuyển sang "Tháng này" hoặc xóa bộ lọc để xem thêm
                                            </p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Footer */}
                    {totalItems > 0 && (
                        <div className="px-4 py-3 border-t border-border flex flex-wrap justify-between items-center gap-3">
                            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                Hiển thị <span className="font-black text-foreground">{(page - 1) * limit + 1} – {Math.min(page * limit, totalItems)}</span> / {totalItems} kết quả
                            </div>
                            {totalPages > 1 && (
                                <div className="flex items-center gap-1">
                                    <button
                                        disabled={page === 1}
                                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                                        className="px-3 py-1.5 border border-border rounded-xl text-xs font-bold disabled:opacity-35 hover:bg-primary/10 hover:text-primary transition-all"
                                    >
                                        Trước
                                    </button>
                                    {[...Array(totalPages)].map((_, i) => {
                                        const pNum = i + 1;
                                        if (pNum === 1 || pNum === totalPages || (pNum >= page - 2 && pNum <= page + 2)) {
                                            return (
                                                <button
                                                    key={pNum}
                                                    onClick={() => setPage(pNum)}
                                                    className={cn(
                                                        'w-8 h-8 rounded-xl text-xs font-black transition-all',
                                                        page === pNum ? 'bg-primary text-white' : 'hover:bg-primary/10 text-slate-500 border border-border'
                                                    )}
                                                >
                                                    {pNum}
                                                </button>
                                            );
                                        }
                                        if (pNum === page - 3 || pNum === page + 3) return <span key={pNum} className="px-1 text-slate-400">...</span>;
                                        return null;
                                    })}
                                    <button
                                        disabled={page === totalPages}
                                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                        className="px-3 py-1.5 border border-border rounded-xl text-xs font-bold disabled:opacity-35 hover:bg-primary/10 hover:text-primary transition-all"
                                    >
                                        Sau
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Closing Summary Export / Print Modal */}
            <Portal>
                <AnimatePresence>
                    {showClosing && (
                        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 overflow-y-auto bg-slate-900/40 backdrop-blur-sm">
                            <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0" onClick={() => setShowClosing(false)} />
                            <m.div
                                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 8 }}
                                transition={{ duration: 0.18 }}
                                className="modal-premium w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden border border-border relative z-10"
                            >
                                <div id="summary-modal-content">
                                    <div className="p-5 border-b border-border flex justify-between items-center bg-primary/5">
                                        <div>
                                            <h2 className="text-lg font-black text-primary uppercase tracking-tight">Báo cáo kết sổ kinh doanh</h2>
                                            <p className="text-xs text-slate-500 font-bold mt-0.5">{periodLabel} • Tab: {activeTabMeta.label}</p>
                                        </div>
                                        <button onClick={() => setShowClosing(false)} className="p-2 hover:bg-primary/10 rounded-xl transition-all text-slate-500 hover:text-primary no-print">
                                            <X size={18} />
                                        </button>
                                    </div>
                                    <div className="p-6 space-y-5">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="p-4 rounded-2xl bg-surface-2/60 border border-border">
                                                <p className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Tổng doanh thu</p>
                                                <p className="text-2xl font-black text-primary tabular-nums mt-1">{formatMoneyRounded(overallTotals.revenue)}</p>
                                            </div>
                                            <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
                                                <p className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Tổng lợi nhuận</p>
                                                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">{formatMoneyRounded(overallTotals.profit)}</p>
                                            </div>
                                        </div>
                                        <div className="p-4 bg-primary/5 rounded-2xl border border-border space-y-2.5 text-xs">
                                            <div className="flex justify-between items-center">
                                                <span className="font-semibold text-slate-500">Số lượng kết quả:</span>
                                                <span className="font-black text-foreground">{formatNumber(totalItems)} {tab === 'products' ? 'Sản phẩm' : 'Mục'}</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="font-semibold text-slate-500">Tỷ suất lợi nhuận:</span>
                                                <span className="font-black text-emerald-600 dark:text-emerald-400">{profitMargin}% biên lãi</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="px-6 pb-6 flex gap-3">
                                    <button onClick={handlePrintSummary} className="flex-1 flex items-center justify-center gap-2 bg-primary text-white py-2.5 rounded-xl font-black uppercase tracking-wider text-xs hover:bg-primary/90 transition-all no-print">
                                        <Printer size={15} /> In báo cáo
                                    </button>
                                    <button onClick={() => setShowClosing(false)} className="px-5 bg-surface-2 border border-border text-slate-600 dark:text-slate-300 py-2.5 rounded-xl font-bold text-xs hover:bg-primary/10 transition-all no-print">
                                        Đóng
                                    </button>
                                </div>
                            </m.div>
                        </div>
                    )}
                </AnimatePresence>
            </Portal>

            {/* Item Orders Drill-Down Modal */}
            <Portal>
                <AnimatePresence>
                    {showItemOrders && (
                        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                            <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0" onClick={() => setShowItemOrders(false)} />
                            <m.div
                                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 8 }}
                                transition={{ duration: 0.18 }}
                                className="modal-premium w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden border border-border relative z-10 flex flex-col max-h-[88vh]"
                            >
                                <div className="px-5 py-4 border-b border-border flex justify-between items-center bg-primary/5 shrink-0">
                                    <div className="min-w-0">
                                        <h2 className="text-base font-black text-primary uppercase tracking-tight truncate">
                                            Đơn hàng: {tab === 'synthesis' ? `${selectedItem?.product_name} — ${selectedItem?.partner_name}` : selectedItem?.name}
                                        </h2>
                                        <p className="text-[11px] text-slate-500 font-semibold mt-0.5">{periodLabel} • Bấm mã đơn để mở sửa nhanh</p>
                                    </div>
                                    <button onClick={() => setShowItemOrders(false)} className="p-2 hover:bg-primary/10 rounded-xl transition-all text-slate-500 hover:text-primary shrink-0">
                                        <X size={18} />
                                    </button>
                                </div>
                                <div className="flex-1 min-h-0 overflow-auto p-4 custom-scrollbar">
                                    {itemOrdersLoading ? (
                                        <div className="py-16 text-center text-xs font-bold text-slate-400">Đang tải danh sách đơn hàng...</div>
                                    ) : (
                                        <table className="w-full text-left border-collapse">
                                            <thead className="sticky top-0 bg-surface z-10 border-b border-border text-[10px] font-extrabold uppercase text-slate-500">
                                                <tr>
                                                    <th className="p-2.5">Mã đơn</th>
                                                    <th className="p-2.5">Ngày giờ</th>
                                                    <th className="p-2.5 text-center">{tab === 'suppliers' ? 'SL Nhập' : 'SL Bán'}</th>
                                                    <th className="p-2.5 text-right">Tổng tiền</th>
                                                    <th className="p-2.5 text-center">Thanh toán</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border/60 text-xs">
                                                {itemOrders.map((order) => {
                                                    const itemDetail = tab === 'products' ? order.details?.find((d) => d.product_id === selectedItem?.id) : null;
                                                    const qtyVal = tab === 'products' && itemDetail
                                                        ? formatNumber(itemDetail.quantity)
                                                        : tab === 'synthesis'
                                                            ? formatNumber((order.details || []).filter((d) => d.product_id === selectedItem?.product_id).reduce((s, d) => s + d.quantity, 0))
                                                            : formatNumber((order.details || []).reduce((s, d) => s + d.quantity, 0));

                                                    return (
                                                        <tr key={order.id} className="hover:bg-primary/5 transition-colors">
                                                            <td className="p-2.5">
                                                                <button
                                                                    onClick={() => setEditingOrder(order)}
                                                                    className="inline-flex items-center gap-1 font-black text-primary hover:underline"
                                                                >
                                                                    #{order.display_id || order.id}
                                                                    <ExternalLink size={11} />
                                                                </button>
                                                            </td>
                                                            <td className="p-2.5 text-slate-500 font-semibold tabular-nums">
                                                                {new Date(order.date).toLocaleString('vi-VN')}
                                                            </td>
                                                            <td className="p-2.5 text-center font-black text-primary tabular-nums">{qtyVal}</td>
                                                            <td className="p-2.5 text-right font-black text-foreground tabular-nums">{formatNumber(Math.round(order.total_amount || 0))} đ</td>
                                                            <td className="p-2.5 text-center">
                                                                <span className={cn(
                                                                    'px-2 py-0.5 rounded-md text-[10px] font-bold',
                                                                    order.payment_method === 'Cash'
                                                                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                                                        : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                                                                )}>
                                                                    {order.payment_method === 'Cash' ? 'Tiền mặt' : 'Ghi nợ'}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                                {itemOrders.length === 0 && (
                                                    <tr>
                                                        <td colSpan="5" className="p-10 text-center text-slate-400 font-bold">Không tìm thấy đơn hàng nào.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                                {itemOrdersTotalPages > 1 && (
                                    <div className="px-5 py-3 border-t border-border flex justify-center items-center gap-3 shrink-0">
                                        <button
                                            disabled={itemOrdersPage === 1}
                                            onClick={() => viewItemOrders(selectedItem, itemOrdersPage - 1)}
                                            className="px-3 py-1.5 border border-border rounded-xl text-xs font-bold disabled:opacity-35 hover:bg-primary/10 text-primary"
                                        >
                                            Trang trước
                                        </button>
                                        <span className="text-xs font-bold text-slate-500">Trang {itemOrdersPage} / {itemOrdersTotalPages}</span>
                                        <button
                                            disabled={itemOrdersPage === itemOrdersTotalPages}
                                            onClick={() => viewItemOrders(selectedItem, itemOrdersPage + 1)}
                                            className="px-3 py-1.5 border border-border rounded-xl text-xs font-bold disabled:opacity-35 hover:bg-primary/10 text-primary"
                                        >
                                            Trang sau
                                        </button>
                                    </div>
                                )}
                            </m.div>
                        </div>
                    )}
                </AnimatePresence>
            </Portal>

            <OrderEditPopup
                isOpen={Boolean(editingOrder)}
                order={editingOrder}
                partner={(tab === 'customers' || tab === 'suppliers') ? selectedItem : null}
                onClose={() => setEditingOrder(null)}
                onSave={() => {
                    if (showItemOrders && selectedItem) {
                        viewItemOrders(selectedItem, itemOrdersPage);
                    }
                    fetchData();
                    setEditingOrder(null);
                }}
            />
        </div>
    );
}
