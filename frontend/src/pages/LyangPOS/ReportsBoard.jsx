import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    BarChart3, Calendar, Filter, Download, FileSpreadsheet, ChevronDown,
    TrendingUp, TrendingDown, DollarSign, Package, Users,
    CreditCard, ArrowRight, ArrowLeft, Search, RefreshCw, RefreshCcw,
    Layers, PieChart, Activity, Truck, Coins, Leaf, SprayCan,
    Sprout, Wheat, X, ExternalLink, ArrowUp, ArrowDown
} from 'lucide-react';
import Portal from '../../components/widgets/Portal';
import OrderEditPopup from '../../components/modals/OrderEditPopup';
import InventoryTrendModal from '../../components/modals/InventoryTrendModal';
import CustomDatePicker from '../../components/forms/CustomDatePicker';
import CustomSelect from '../../components/forms/CustomSelect';
import { formatCurrency, formatNumber, cn, removeAccents } from '../../lib/utils';
import { createGlassTooltip } from '../../utils/chartGlassTooltip';
import {
    useChartTheme,
    colorToRgba,
    createVerticalGradient,
} from '../../utils/chartTheme';
import * as XLSX from 'xlsx';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
    PointElement,
    LineElement,
    Filler
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
    PointElement,
    LineElement,
    Filler
);

const getAppFontFamily = () => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('app_font_family') : null;
    return saved ? `"${saved}", "Be Vietnam Pro", sans-serif` : '"Be Vietnam Pro", sans-serif';
};

ChartJS.defaults.font.family = getAppFontFamily();
if (ChartJS.defaults.animation && typeof ChartJS.defaults.animation === 'object') {
    ChartJS.defaults.animation.duration = 220;
}

// Helper to format YYYY-MM-DD in local time
const formatLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function ReportsBoard() {
    const savedState = JSON.parse(sessionStorage.getItem('reports_board_state') || '{}');
    const [activeTab, setActiveTab] = useState(savedState.activeTab || 'sales'); // sales, customers, purchases, inventory, brands

    // Filter Mode: 'month' | 'day' | 'quarter' | 'year' | 'range' | 'all'
    const now = new Date();
    const rawSavedFilter = savedState.filterMode;
    const parsedSavedFilter = typeof rawSavedFilter === 'object' && rawSavedFilter !== null
        ? (rawSavedFilter.value || rawSavedFilter.target?.value || 'month')
        : (rawSavedFilter || 'month');
    const [filterMode, setFilterMode] = useState(parsedSavedFilter);
    const [exactDate, setExactDate] = useState(() => formatLocal(now));
    const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1));
    const [selectedQuarter, setSelectedQuarter] = useState(String(Math.ceil((now.getMonth() + 1) / 3)));
    const [selectedYear, setSelectedYear] = useState(now.getFullYear());
    const [customRange, setCustomRange] = useState(savedState.customRange || {
        startDate: formatLocal(new Date(now.getFullYear(), now.getMonth(), 1)),
        endDate: formatLocal(new Date(now.getFullYear(), now.getMonth() + 1, 0))
    });

    const filterModeOptions = [
        { value: 'day', label: 'Theo Ngày' },
        { value: 'month', label: 'Theo Tháng' },
        { value: 'quarter', label: 'Theo Quý' },
        { value: 'year', label: 'Theo Năm' },
        { value: 'range', label: 'Khoảng Ngày' },
        { value: 'all', label: 'Tất Cả Thời Gian' },
    ];

    const monthListOptions = useMemo(() => {
        const opts = [];
        for (let i = 1; i <= 12; i++) opts.push({ value: String(i), label: `Tháng ${i}` });
        return opts;
    }, []);

    const quarterListOptions = [
        { value: "1", label: "Quý 1 (Tháng 1 - 3)" },
        { value: "2", label: "Quý 2 (Tháng 4 - 6)" },
        { value: "3", label: "Quý 3 (Tháng 7 - 9)" },
        { value: "4", label: "Quý 4 (Tháng 10 - 12)" },
    ];

    const yearListOptions = useMemo(() => {
        const opts = [];
        for (let i = 2023; i <= new Date().getFullYear() + 1; i++) {
            opts.push({ value: String(i), label: `Năm ${i}` });
        }
        return opts;
    }, []);

    // Compute effective dateRange from filterMode
    const dateRange = useMemo(() => {
        if (filterMode === 'day') {
            const d = exactDate || formatLocal(new Date());
            return { startDate: d, endDate: d };
        }
        if (filterMode === 'month') {
            const m = parseInt(selectedMonth, 10) - 1;
            const y = selectedYear;
            const firstDay = new Date(y, m, 1);
            const lastDay = new Date(y, m + 1, 0);
            return { startDate: formatLocal(firstDay), endDate: formatLocal(lastDay) };
        }
        if (filterMode === 'quarter') {
            const q = parseInt(selectedQuarter, 10);
            const startMonth = (q - 1) * 3;
            const endMonth = startMonth + 2;
            const firstDay = new Date(selectedYear, startMonth, 1);
            const lastDay = new Date(selectedYear, endMonth + 1, 0);
            return { startDate: formatLocal(firstDay), endDate: formatLocal(lastDay) };
        }
        if (filterMode === 'year') {
            const firstDay = new Date(selectedYear, 0, 1);
            const lastDay = new Date(selectedYear, 11, 31);
            return { startDate: formatLocal(firstDay), endDate: formatLocal(lastDay) };
        }
        if (filterMode === 'all') {
            return { startDate: '', endDate: '' };
        }
        return customRange;
    }, [filterMode, exactDate, selectedMonth, selectedQuarter, selectedYear, customRange]);

    // Persist state
    useEffect(() => {
        const cleanFilter = typeof filterMode === 'object' && filterMode !== null
            ? (filterMode.value || filterMode.target?.value || 'month')
            : filterMode;
        sessionStorage.setItem('reports_board_state', JSON.stringify({ filterMode: cleanFilter, customRange, activeTab }));
    }, [filterMode, customRange, activeTab]);
    const [loading, setLoading] = useState(false);
    const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
    const [tabDir, setTabDir] = useState(1);

    const TAB_ORDER = ['sales', 'customers', 'inventory', 'purchases', 'brands'];
    const getDefaultSortForTab = (tab) => {
        if (tab === 'customers') return { key: 'totalRevenue', order: 'desc' };
        if (tab === 'inventory') return { key: 'exportQty', order: 'desc' };
        if (tab === 'purchases') return { key: 'totalImport', order: 'desc' };
        return { key: 'revenue', order: 'desc' };
    };

    const handleTabChange = (nextTab) => {
        if (nextTab === activeTab) return;
        const prevIdx = TAB_ORDER.indexOf(activeTab);
        const nextIdx = TAB_ORDER.indexOf(nextTab);
        setTabDir(nextIdx >= prevIdx ? 1 : -1);
        setActiveTab(nextTab);
        setSortConfig(getDefaultSortForTab(nextTab));
        setPage(1);
    };

    const tabSlideVariants = {
        enter: { opacity: 0, y: 8 },
        center: {
            opacity: 1,
            y: 0,
            transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
        },
        exit: {
            opacity: 0,
            y: -4,
            transition: { duration: 0.09, ease: [0.4, 0, 1, 1] }
        },
    };

    // Data States
    const [products, setProducts] = useState([]);
    const [partners, setPartners] = useState([]);
    const [brands, setBrands] = useState([]);

    const chartTheme = useChartTheme();

    // Aggregated Report States
    const [reportKpis, setReportKpis] = useState(null);
    const [salesChartRaw, setSalesChartRaw] = useState(null);
    const [productReport, setProductReport] = useState([]);
    const [partnerReportData, setPartnerReportData] = useState([]);
    const [purchaseReportData, setPurchaseReportData] = useState([]);
    const [inventoryReportData, setInventoryReportData] = useState([]);
    const [brandReportData, setBrandReportData] = useState([]);
    const [purchaseChartData, setPurchaseChartData] = useState(null);

    // Inventory Trend Chart Modal States
    const [showInventoryChart, setShowInventoryChart] = useState(false);
    const [selectedInvProducts, setSelectedInvProducts] = useState([]); // [{ id, name, code, unit, currentStock }]
    const [purchaseChartMode, setPurchaseChartMode] = useState('bar'); // 'bar' | 'line'
    const [customerChartMetric, setCustomerChartMetric] = useState('debt'); // 'debt' | 'revenue'

    // Filter States
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const [selectedBrand, setSelectedBrand] = useState('All');

    // Pagination (for main report tables)
    const [page, setPage] = useState(1);
    const itemsPerPage = 15;

    // Detail View States
    const [detailOrders, setDetailOrders] = useState([]);
    const [detailConfig, setDetailConfig] = useState(null); // { type, id, name }
    const [detailPage, setDetailPage] = useState(1);
    const [detailTotal, setDetailTotal] = useState(0);
    const [detailLoading, setDetailLoading] = useState(false);

    // Order Viewing State
    const [viewingOrder, setViewingOrder] = useState(null);

    // Sorting State
    const [sortConfig, setSortConfig] = useState(() => getDefaultSortForTab(savedState.activeTab || 'sales'));
    const [detailSearch, setDetailSearch] = useState('');
    const [debouncedDetailSearch, setDebouncedDetailSearch] = useState('');

    // 1. Fetch Basic Data
    useEffect(() => {
        fetchInitialData();
    }, []);

    // 2. Debounce Search
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 500); // Wait 500ms after user stops typing
        return () => clearTimeout(timer);
    }, [searchTerm]);

    // 3. Fetch Report Data ONLY when date/search/brand filters change (tab switch & sorting are instant client-side!)
    useEffect(() => {
        fetchReportData();
        setPage(1);
    }, [dateRange, debouncedSearchTerm, selectedBrand]);

    // 5. Debounce Detail Search
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedDetailSearch(detailSearch);
        }, 500);
        return () => clearTimeout(timer);
    }, [detailSearch]);

    // 6. Refetch Detail when debounced search changes
    useEffect(() => {
        if (detailConfig) {
            fetchDetailOrders(detailConfig.type, detailConfig.id, detailConfig.name, 1);
        }
    }, [debouncedDetailSearch]);

    const handleOpenProductTrend = (row) => {
        setSelectedInvProducts([{
            id: row.id,
            name: row.name,
            code: row.code || '',
            unit: row.unit || '',
            currentStock: row.currentStock ?? row.stock ?? 0,
        }]);
        setShowInventoryChart(true);
    };

    const fetchInitialData = async () => {
        try {
            const [prodRes, partRes] = await Promise.all([
                axios.get('/api/products'),
                axios.get('/api/partners')
            ]);
            setProducts(prodRes.data);
            setPartners(partRes.data);

            // Extract brands unique
            const uniqueBrands = [...new Set(prodRes.data.map(p => p.brand).filter(Boolean))].sort();
            setBrands(uniqueBrands);

        } catch (err) {
            console.error("Error fetching init data", err);
        }
    };

    const fetchReportData = async () => {
        setLoading(true);
        try {
            const commonParams = {
                start_date: dateRange.startDate,
                end_date: dateRange.endDate,
                brand: selectedBrand,
                search: debouncedSearchTerm,
                sort_by: sortConfig.key,
                sort_order: sortConfig.order
            };

            // Fetch summary stats and specific reports in parallel
            const [kpiRes, chartRes, prodRes, partnerRes, invRes, brandRes, purchaseRes, purchaseChartRes] = await Promise.all([
                axios.get('/api/reports/kpis', { params: commonParams }),
                axios.get('/api/reports/sales-chart', { params: commonParams }),
                axios.get('/api/reports/product-sales', { params: { ...commonParams, limit: 100 } }),
                axios.get('/api/reports/partner-sales', { params: commonParams }),
                axios.get('/api/reports/inventory-flow', { params: commonParams }),
                axios.get('/api/reports/brands', { params: commonParams }),
                axios.get('/api/reports/purchase-sales', { params: commonParams }),
                axios.get('/api/reports/purchase-chart', { params: commonParams })
            ]);

            setReportKpis(kpiRes.data);
            setProductReport(prodRes.data);
            setPartnerReportData(partnerRes.data);
            setInventoryReportData(invRes.data);
            setBrandReportData(brandRes.data);
            setPurchaseReportData(purchaseRes.data);
            setPurchaseChartData(purchaseChartRes.data);

            // Store raw sales chart series so colors react live to theme changes
            if (chartRes.data && chartRes.data.length > 0) {
                setSalesChartRaw(chartRes.data);
            } else {
                setSalesChartRaw(null);
            }
        } catch (err) {
            console.error("Error fetching optimized reports", err);
        } finally {
            setLoading(false);
            setHasLoadedOnce(true);
        }
    };

    const fetchDetailOrders = async (type, id, name, targetPage = 1) => {
        setDetailLoading(true);
        if (targetPage === 1) {
            setDetailOrders([]);
            setDetailConfig({ type, id, name });
        }
        setDetailPage(targetPage);

        try {
            const params = {
                start_date: dateRange.startDate,
                end_date: dateRange.endDate,
                page: targetPage,
                limit: 15,
                search: debouncedDetailSearch
            };

            if (type === 'partner') params.partner_id = id;
            if (type === 'product') params.product_id = id;
            if (type === 'brand') params.brand = id;

            const res = await axios.get('/api/orders', { params });
            setDetailOrders(res.data.items || []);
            setDetailTotal(res.data.total || 0);
        } catch (err) {
            console.error("Error fetching detail orders", err);
        } finally {
            setDetailLoading(false);
        }
    };

    // Derived reports (instant client-side sorting — zero redundant refetch / double-reload on tab switch or column sort)
    const sortRows = (rows, cfg) => {
        if (!Array.isArray(rows) || !cfg?.key) return rows || [];
        const { key, order } = cfg;
        const dir = order === 'asc' ? 1 : -1;
        return [...rows].sort((a, b) => {
            if (key === 'name') {
                return String(a.name || '').localeCompare(String(b.name || ''), 'vi') * dir;
            }
            const getVal = (row) => {
                if (key === 'profitMargin') {
                    return row.profitMargin !== undefined
                        ? Number(row.profitMargin)
                        : (row.totalRevenue > 0 ? ((row.totalProfit || 0) / row.totalRevenue) * 100 : 0);
                }
                return Number(row[key] ?? 0);
            };
            return (getVal(a) - getVal(b)) * dir;
        });
    };

    const salesReport = useMemo(() => sortRows(productReport, activeTab === 'sales' ? sortConfig : { key: 'revenue', order: 'desc' }), [productReport, activeTab, sortConfig]);
    const partnerReport = useMemo(() => sortRows(partnerReportData, activeTab === 'customers' ? sortConfig : { key: 'totalRevenue', order: 'desc' }), [partnerReportData, activeTab, sortConfig]);
    const purchaseReport = useMemo(() => sortRows(purchaseReportData, activeTab === 'purchases' ? sortConfig : { key: 'totalImport', order: 'desc' }), [purchaseReportData, activeTab, sortConfig]);
    const inventoryReport = useMemo(() => sortRows(inventoryReportData, activeTab === 'inventory' ? sortConfig : { key: 'exportQty', order: 'desc' }), [inventoryReportData, activeTab, sortConfig]);
    const brandReport = useMemo(() => {
        const filtered = !searchTerm ? brandReportData : brandReportData.filter(b => {
            const term = searchTerm.toLowerCase();
            const termNorm = removeAccents(term);
            const name = (b.name || '').toLowerCase();
            return name.includes(term) || removeAccents(name).includes(termNorm);
        });
        return sortRows(filtered, activeTab === 'brands' ? sortConfig : { key: 'revenue', order: 'desc' });
    }, [brandReportData, searchTerm, activeTab, sortConfig]);

    const slowMovingReport = useMemo(() => {
        if (activeTab !== 'inventory') return [];
        const soldProductIds = new Set(productReport.map(p => p.id));
        return products.filter(p => {
            if (selectedBrand !== 'All' && p.brand !== selectedBrand) return false;
            if (searchTerm && !p.name.toLowerCase().includes(searchTerm.toLowerCase())) return false;
            return p.stock > 0 && !soldProductIds.has(p.id);
        }).map(p => ({
            ...p,
            value: p.stock * p.cost_price
        })).sort((a, b) => b.value - a.value);
    }, [products, productReport, activeTab, selectedBrand, searchTerm]);

    const salesChart = useMemo(() => {
        if (!salesChartRaw || salesChartRaw.length === 0) return null;
        return {
            labels: salesChartRaw.map(d => d.date.split('-').slice(1).join('/')),
            datasets: [
                {
                    label: 'Doanh Thu',
                    data: salesChartRaw.map(d => d.revenue),
                    borderColor: chartTheme.revenueColor,
                    backgroundColor: (ctx) =>
                        createVerticalGradient(ctx, chartTheme.revenueColor, chartTheme.isDark ? 0.22 : 0.16, 0.01),
                    fill: true,
                    tension: 0.38,
                    borderWidth: 2.2,
                    pointRadius: (ctx) => (ctx?.parsed?.y === 0 ? 1.5 : 2.6),
                    pointHoverRadius: 5,
                    pointHitRadius: 12,
                    pointBackgroundColor: chartTheme.revenueColor,
                    pointBorderColor: chartTheme.pointBorder,
                    pointBorderWidth: 1.5,
                },
                {
                    label: 'Lợi Nhuận',
                    data: salesChartRaw.map(d => d.profit),
                    borderColor: chartTheme.profitColor,
                    backgroundColor: (ctx) =>
                        createVerticalGradient(ctx, chartTheme.profitColor, chartTheme.isDark ? 0.20 : 0.14, 0.01),
                    fill: true,
                    tension: 0.38,
                    borderWidth: 2.2,
                    pointRadius: (ctx) => (ctx?.parsed?.y === 0 ? 1.5 : 2.6),
                    pointHoverRadius: 5,
                    pointHitRadius: 12,
                    pointBackgroundColor: chartTheme.profitColor,
                    pointBorderColor: chartTheme.pointBorder,
                    pointBorderWidth: 1.5,
                }
            ]
        };
    }, [salesChartRaw, chartTheme]);

    const brandChartData = useMemo(() => {
        if (activeTab !== 'brands' || !brandReport.length) return null;
        const topBrands = brandReport.slice(0, 6);
        const otherRevenue = brandReport.slice(6).reduce((sum, i) => sum + i.revenue, 0);
        const labels = topBrands.map(b => b.name);
        if (otherRevenue > 0) labels.push('Các hãng khác');
        const data = topBrands.map(b => b.revenue);
        if (otherRevenue > 0) data.push(otherRevenue);
        return {
            labels,
            datasets: [{
                data,
                backgroundColor: chartTheme.brandPalette,
                borderWidth: 0
            }]
        };
    }, [brandReport, activeTab, chartTheme]);

    const handleExport = async () => {
        let title = "";
        let data = [];
        if (activeTab === 'sales') {
            title = "BaoCao_BanHang";
            data = salesReport.map(i => ({ "Mã SP": i.code, "Tên SP": i.name, "ĐVT": i.unit, "Số lượng": i.qty, "Doanh thu": i.revenue, "Lợi nhuận": i.profit }));
        } else if (activeTab === 'customers') {
            title = "BaoCao_KhachHang";
            data = partnerReport.map(i => {
                const margin = i.profitMargin !== undefined
                    ? Number(i.profitMargin)
                    : (i.totalRevenue > 0 ? ((i.totalProfit || 0) / i.totalRevenue) * 100 : 0);
                return {
                    "Tên KH": i.name,
                    "SĐT": i.phone,
                    "Số đơn": i.orderCount,
                    "Doanh số": Math.round(i.totalRevenue || 0),
                    "Lợi nhuận": Math.round(i.totalProfit || 0),
                    "% Lợi nhuận": `${margin.toFixed(1)}%`,
                    "Nợ tăng": Math.round(i.debtIncrease || 0),
                    "Tổng nợ": Math.round(i.totalDebt || 0),
                };
            });
        } else if (activeTab === 'purchases') {
            title = "BaoCao_NhapHang";
            data = purchaseReport.map(i => ({ "Nhà CC": i.name, "Số phiếu": i.importCount, "Tổng tiền": i.totalImport }));
        } else if (activeTab === 'inventory') {
            title = "BaoCao_XuatNhapTon";
            data = inventoryReport.map(i => ({ "Sản SP": i.name, "Tồn đầu": i.openingStock, "Nhập": i.importQty, "Xuất": i.exportQty, "Tồn cuối": i.currentStock }));
        } else if (activeTab === 'brands') {
            title = "BaoCao_NhanHang";
            data = brandReport.map(i => ({ "Nhãn hàng": i.name, "Doanh số": i.revenue, "Số lượng": i.qty }));
        }
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
        
        const filename = `${title}_${dateRange.startDate}_${dateRange.endDate}.xlsx`;
        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
        
        try {
            const { saveOrOpenFile } = await import('../../utils/downloadHelper');
            await saveOrOpenFile(wbout, filename, true);
        } catch (err) {
            console.error("Export Error:", err);
        }
    };

    const REPORT_TABS = [
        { id: 'sales', label: 'Bán Hàng', desc: 'Doanh thu & Lợi nhuận', icon: TrendingUp },
        { id: 'customers', label: 'Khách Hàng', desc: 'Top mua & Công nợ', icon: Users },
        { id: 'inventory', label: 'Kho Hàng', desc: 'Xuất - Nhập - Tồn', icon: Package },
        { id: 'purchases', label: 'Nhập Hàng', desc: 'Chi tiêu & NCC', icon: Truck },
        { id: 'brands', label: 'Nhãn Hàng', desc: 'Thị phần hãng', icon: PieChart },
    ];

    const salesMarginPct = (reportKpis?.total_revenue || 0) > 0
        ? (((reportKpis?.total_profit || 0) / reportKpis.total_revenue) * 100).toFixed(1)
        : '0.0';

    return (
        <div className="pt-2 px-4 pb-2 w-full h-full min-h-0 flex flex-col overflow-hidden transition-colors duration-300 relative font-sans">
            <style>{`
                @keyframes rbWaterfallIn {
                    0% { opacity: 0; transform: translate3d(0, 7px, 0); }
                    100% { opacity: 1; transform: translate3d(0, 0, 0); }
                }
                @keyframes rbRowCascade {
                    0% { opacity: 0; transform: translate3d(0, 6px, 0); }
                    100% { opacity: 1; transform: translate3d(0, 0, 0); }
                }
                .rb-waterfall {
                    animation: rbWaterfallIn 170ms cubic-bezier(0.22, 1, 0.36, 1) both;
                }
                .rb-row-cascade {
                    animation: rbRowCascade 150ms cubic-bezier(0.22, 1, 0.36, 1) both;
                }
            `}</style>
            <div className="flex-1 min-h-0 flex flex-col gap-3">

                {/* Top Header Row: Title + Theme Glass Tab Switcher + Glass Action Pill */}
                <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 shrink-0 relative z-40 pt-0.5">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-black text-primary dark:text-emerald-400 uppercase flex items-center gap-2.5 leading-snug pt-0.5 tracking-tight">
                            <BarChart3 className="text-primary dark:text-emerald-400 shrink-0" size={26} />
                            Trung tâm báo cáo
                        </h1>
                        <div className="flex items-center gap-2 mt-0.5">
                            <span className="px-1.5 py-0.5 bg-primary/10 text-primary dark:text-emerald-300 text-[9px] font-black uppercase rounded-md tracking-tighter">
                                LyangPOS
                            </span>
                            <span className="w-1 h-1 rounded-full bg-primary/60" />
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                Phân tích doanh thu, lợi nhuận, dư nợ đối tác và hiệu suất nhãn hàng
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {/* Theme Glass Segmented Tab Bar */}
                        <div className="pos-card flex items-center p-1 rounded-2xl gap-0.5 overflow-x-auto no-scrollbar">
                            {REPORT_TABS.map(tab => {
                                const TabIcon = tab.icon;
                                const isActive = activeTab === tab.id;
                                return (
                                    <button
                                        type="button"
                                        key={tab.id}
                                        onClick={() => handleTabChange(tab.id)}
                                        className={cn(
                                            "relative px-3.5 py-2 rounded-xl text-xs font-extrabold tracking-wide transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap select-none",
                                            isActive
                                                ? "text-primary dark:text-emerald-300"
                                                : "text-slate-600/85 dark:text-slate-300/80 hover:text-primary dark:hover:text-emerald-300"
                                        )}
                                        title={tab.desc}
                                    >
                                        {isActive && (
                                            <m.div
                                                layoutId="reportsBoardTabIndicator"
                                                className="absolute inset-0 rounded-xl bg-white/85 dark:bg-white/12 border border-primary/20 dark:border-emerald-400/30 shadow-[0_2px_10px_-2px_rgba(45,80,22,0.16),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_2px_10px_-2px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.14)]"
                                                transition={{ type: "spring", stiffness: 460, damping: 34, mass: 0.7 }}
                                            />
                                        )}
                                        <TabIcon
                                            size={14}
                                            className={cn(
                                                "relative z-10 shrink-0 transition-opacity",
                                                isActive ? "opacity-100" : "opacity-70"
                                            )}
                                        />
                                        <span className="relative z-10">{tab.label}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Theme Glass Action Cluster (Refresh + Export Excel) */}
                        <div className="pos-card flex items-center p-1 rounded-2xl gap-0.5 shrink-0">
                            <button
                                type="button"
                                onClick={fetchReportData}
                                disabled={loading}
                                title="Làm mới dữ liệu báo cáo"
                                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-emerald-300 hover:bg-primary/[0.08] dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                            >
                                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                            </button>
                            <div className="w-px h-4 bg-primary/15 dark:bg-white/15 mx-0.5" />
                            <button
                                type="button"
                                onClick={handleExport}
                                className="px-3 py-2 rounded-xl bg-primary/[0.09] hover:bg-primary/15 dark:bg-emerald-400/15 dark:hover:bg-emerald-400/25 text-primary dark:text-emerald-300 font-extrabold flex items-center gap-1.5 text-xs tracking-wide active:scale-95 transition-all whitespace-nowrap cursor-pointer"
                            >
                                <FileSpreadsheet size={14} />
                                <span>Xuất Excel</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Unified Filter & Search Bar (no overflow-hidden so dropdowns float cleanly) */}
                <div className="pos-card rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0 relative z-30">
                    {/* Time Mode Filter */}
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5 bg-white/75 dark:bg-slate-900/55 px-2.5 py-1 rounded-xl border border-primary/15 dark:border-slate-700">
                            <Calendar size={14} className="text-primary dark:text-emerald-400 shrink-0" />
                            <CustomSelect
                                value={filterMode}
                                onChange={(val) => {
                                    const mode = typeof val === 'object' && val !== null && 'target' in val ? val.target.value : (typeof val === 'object' && val !== null && 'value' in val ? val.value : val);
                                    setFilterMode(mode);
                                }}
                                options={filterModeOptions}
                                className="min-w-[125px] bg-transparent border-none text-xs font-black text-primary dark:text-emerald-300"
                            />
                        </div>

                        {filterMode === 'day' && (
                            <CustomDatePicker
                                value={exactDate}
                                onChange={(val) => {
                                    const d = typeof val === 'object' && val?.target ? val.target.value : val;
                                    setExactDate(d || '');
                                }}
                                className="w-[140px]"
                                inputClassName="bg-white/75 dark:bg-slate-900/55 border border-primary/15 dark:border-slate-700 rounded-xl text-xs font-bold text-primary dark:text-white px-2.5 py-1.5"
                            />
                        )}

                        {filterMode === 'month' && (
                            <div className="flex items-center gap-1.5">
                                <CustomSelect
                                    value={String(selectedMonth)}
                                    onChange={(val) => {
                                        const m = typeof val === 'object' && val !== null && 'target' in val ? val.target.value : (typeof val === 'object' && val !== null && 'value' in val ? val.value : val);
                                        setSelectedMonth(String(m));
                                    }}
                                    options={monthListOptions}
                                    placeholder="Chọn tháng..."
                                    className="min-w-[108px] bg-white/75 dark:bg-slate-900/55 border border-primary/15 dark:border-slate-700 rounded-xl text-xs font-bold"
                                />
                                <CustomSelect
                                    value={String(selectedYear)}
                                    onChange={(val) => {
                                        const y = typeof val === 'object' && val !== null && 'target' in val ? val.target.value : (typeof val === 'object' && val !== null && 'value' in val ? val.value : val);
                                        setSelectedYear(parseInt(y) || new Date().getFullYear());
                                    }}
                                    options={yearListOptions}
                                    placeholder="Năm..."
                                    className="min-w-[92px] bg-white/75 dark:bg-slate-900/55 border border-primary/15 dark:border-slate-700 rounded-xl text-xs font-bold"
                                />
                            </div>
                        )}

                        {filterMode === 'quarter' && (
                            <div className="flex items-center gap-1.5">
                                <CustomSelect
                                    value={String(selectedQuarter)}
                                    onChange={(val) => {
                                        const q = typeof val === 'object' && val !== null && 'target' in val ? val.target.value : (typeof val === 'object' && val !== null && 'value' in val ? val.value : val);
                                        setSelectedQuarter(String(q));
                                    }}
                                    options={quarterListOptions}
                                    placeholder="Chọn quý..."
                                    className="min-w-[140px] bg-white/75 dark:bg-slate-900/55 border border-primary/15 dark:border-slate-700 rounded-xl text-xs font-bold"
                                />
                                <CustomSelect
                                    value={String(selectedYear)}
                                    onChange={(val) => {
                                        const y = typeof val === 'object' && val !== null && 'target' in val ? val.target.value : (typeof val === 'object' && val !== null && 'value' in val ? val.value : val);
                                        setSelectedYear(parseInt(y) || new Date().getFullYear());
                                    }}
                                    options={yearListOptions}
                                    placeholder="Năm..."
                                    className="min-w-[92px] bg-white/75 dark:bg-slate-900/55 border border-primary/15 dark:border-slate-700 rounded-xl text-xs font-bold"
                                />
                            </div>
                        )}

                        {filterMode === 'year' && (
                            <CustomSelect
                                value={String(selectedYear)}
                                onChange={(val) => {
                                    const y = typeof val === 'object' && val !== null && 'target' in val ? val.target.value : (typeof val === 'object' && val !== null && 'value' in val ? val.value : val);
                                    setSelectedYear(parseInt(y) || new Date().getFullYear());
                                }}
                                options={yearListOptions}
                                placeholder="Năm..."
                                className="min-w-[100px] bg-white/75 dark:bg-slate-900/55 border border-primary/15 dark:border-slate-700 rounded-xl text-xs font-bold"
                            />
                        )}

                        {filterMode === 'range' && (
                            <div className="flex items-center gap-1.5">
                                <CustomDatePicker
                                    value={customRange.startDate}
                                    onChange={(val) => {
                                        const d = typeof val === 'object' && val?.target ? val.target.value : val;
                                        setCustomRange(prev => ({ ...prev, startDate: d || '' }));
                                    }}
                                    className="w-[140px]"
                                    inputClassName="bg-white/75 dark:bg-slate-900/55 border border-primary/15 dark:border-slate-700 rounded-xl text-xs font-bold text-primary dark:text-white px-2.5 py-1.5"
                                />
                                <span className="text-slate-400 font-bold text-xs">→</span>
                                <CustomDatePicker
                                    value={customRange.endDate}
                                    onChange={(val) => {
                                        const d = typeof val === 'object' && val?.target ? val.target.value : val;
                                        setCustomRange(prev => ({ ...prev, endDate: d || '' }));
                                    }}
                                    className="w-[140px]"
                                    inputClassName="bg-white/75 dark:bg-slate-900/55 border border-primary/15 dark:border-slate-700 rounded-xl text-xs font-bold text-primary dark:text-white px-2.5 py-1.5"
                                />
                            </div>
                        )}

                        {filterMode === 'all' && (
                            <span className="px-3 py-1.5 rounded-xl bg-primary/[0.07] text-xs font-black text-primary dark:text-emerald-300">
                                Toàn bộ lịch sử
                            </span>
                        )}
                    </div>

                    {/* Search Input */}
                    <div className="relative w-full sm:w-64">
                        {searchTerm !== debouncedSearchTerm ? (
                            <RefreshCw className="absolute left-3 top-1/2 -translate-y-1/2 text-primary animate-spin" size={14} />
                        ) : (
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-primary/55 dark:text-slate-400" size={14} />
                        )}
                        <input
                            type="text"
                            placeholder="Tìm kiếm trong báo cáo..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-8 pr-7 py-1.5 bg-white/80 dark:bg-slate-900/55 border border-primary/15 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Full-Width Scrollable Main Content */}
                <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pb-16 custom-scrollbar relative z-20">
                    {loading && !hasLoadedOnce ? (
                        <div className="pos-card rounded-2xl flex flex-col items-center justify-center py-28 gap-3">
                            <RefreshCw className="animate-spin text-primary" size={28} />
                            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Đang tổng hợp dữ liệu báo cáo...</p>
                        </div>
                    ) : (
                        <div key={activeTab} className="w-full space-y-4">

                            {/* Sales Unified KPI Strip & Chart */}
                            {activeTab === 'sales' && (
                                <>
                                    <div className="pos-card rounded-2xl overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-primary/10 dark:divide-slate-700/60">
                                        <div className="rb-waterfall px-4 py-3 flex items-center justify-between gap-3 bg-gradient-to-br from-primary/[0.08] via-transparent to-transparent" style={{ animationDelay: '0ms' }}>
                                            <div className="min-w-0">
                                                <div className="text-[10px] font-black uppercase tracking-widest text-primary/80 dark:text-emerald-400">Doanh thu</div>
                                                <div className="text-lg sm:text-xl font-black text-primary dark:text-emerald-300 tabular-nums mt-0.5 truncate">
                                                    {formatCurrency(reportKpis?.total_revenue || 0)}
                                                </div>
                                                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Tổng giá trị bán ra</div>
                                            </div>
                                            <div className="w-9 h-9 rounded-xl bg-primary/10 dark:bg-emerald-500/20 text-primary dark:text-emerald-300 flex items-center justify-center shrink-0">
                                                <Coins size={17} strokeWidth={2.4} />
                                            </div>
                                        </div>

                                        <div className="rb-waterfall px-4 py-3 flex items-center justify-between gap-3 bg-gradient-to-br from-emerald-500/[0.08] via-transparent to-transparent" style={{ animationDelay: '28ms' }}>
                                            <div className="min-w-0">
                                                <div className="text-[10px] font-black uppercase tracking-widest text-emerald-700/80 dark:text-emerald-400">Lợi nhuận</div>
                                                <div className="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5 truncate">
                                                    {formatCurrency(reportKpis?.total_profit || 0)}
                                                </div>
                                                <div className="text-[10px] font-bold text-emerald-600/80 dark:text-emerald-400/80">Biên lãi: {salesMarginPct}%</div>
                                            </div>
                                            <div className="w-9 h-9 rounded-xl bg-emerald-500/12 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                <TrendingUp size={17} strokeWidth={2.4} />
                                            </div>
                                        </div>

                                        <div className="rb-waterfall px-4 py-3 flex items-center justify-between gap-3 bg-gradient-to-br from-blue-500/[0.07] via-transparent to-transparent" style={{ animationDelay: '56ms' }}>
                                            <div className="min-w-0">
                                                <div className="text-[10px] font-black uppercase tracking-widest text-blue-700/80 dark:text-blue-400">SL Bán ra</div>
                                                <div className="text-lg sm:text-xl font-black text-blue-700 dark:text-blue-300 tabular-nums mt-0.5 truncate">
                                                    {formatNumber(reportKpis?.total_qty || 0)}
                                                </div>
                                                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Đơn vị sản phẩm</div>
                                            </div>
                                            <div className="w-9 h-9 rounded-xl bg-blue-500/12 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                                                <Wheat size={17} strokeWidth={2.4} />
                                            </div>
                                        </div>

                                        <div className="rb-waterfall px-4 py-3 flex items-center justify-between gap-3 bg-gradient-to-br from-amber-500/[0.08] via-transparent to-transparent" style={{ animationDelay: '84ms' }}>
                                            <div className="min-w-0">
                                                <div className="text-[10px] font-black uppercase tracking-widest text-amber-800/80 dark:text-amber-400">Số mặt hàng</div>
                                                <div className="text-lg sm:text-xl font-black text-amber-700 dark:text-amber-300 tabular-nums mt-0.5 truncate">
                                                    {formatNumber(reportKpis?.product_count || 0)}
                                                </div>
                                                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Phát sinh trong kỳ</div>
                                            </div>
                                            <div className="w-9 h-9 rounded-xl bg-amber-500/12 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                                                <Leaf size={17} strokeWidth={2.4} />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="pos-card p-5 rounded-2xl">
                                        <div className="flex items-center justify-between mb-3">
                                            <h3 className="font-black text-xs text-primary dark:text-emerald-300 flex items-center gap-2 uppercase tracking-wider">
                                                <BarChart3 size={16} /> Biểu đồ Doanh Thu & Lợi Nhuận
                                            </h3>
                                        </div>
                                        <div className="h-72 w-full">
                                            {salesChart && <Line data={salesChart} options={{
                                                responsive: true,
                                                maintainAspectRatio: false,
                                                interaction: { mode: 'index', intersect: false },
                                                plugins: {
                                                    legend: {
                                                        display: true,
                                                        labels: {
                                                            font: { family: chartTheme.fontFamily, size: 11, weight: 'bold' },
                                                            color: chartTheme.legendColor,
                                                            usePointStyle: true,
                                                            pointStyle: 'circle',
                                                            boxWidth: 6,
                                                            boxHeight: 6,
                                                            padding: 16
                                                        }
                                                    },
                                                    tooltip: {
                                                        enabled: false,
                                                        external: createGlassTooltip({
                                                            id: 'reports-sales-tooltip',
                                                            getHeader: ({ tooltip }) => ({
                                                                badge: 'BÁO CÁO BÁN HÀNG',
                                                                title: `Ngày ${tooltip.dataPoints[0]?.label || ''}`,
                                                            }),
                                                            getRows: ({ tooltip }) =>
                                                                tooltip.dataPoints.map((dp) => ({
                                                                    label: dp.dataset.label,
                                                                    value: `${formatNumber(Math.round(dp.raw || 0))} ₫`,
                                                                    color: dp.dataset.borderColor,
                                                                    highlight: dp.datasetIndex === 0,
                                                                })),
                                                        }),
                                                    }
                                                },
                                                scales: {
                                                    y: {
                                                        beginAtZero: true,
                                                        border: { display: false },
                                                        grid: { color: chartTheme.gridColor, borderDash: [4, 4] },
                                                        ticks: {
                                                            font: { family: chartTheme.fontFamily, size: 10.5, weight: 'bold' },
                                                            color: chartTheme.tickColor,
                                                            padding: 6,
                                                            callback: (val) => {
                                                                if (val >= 1e9) return `${(val / 1e9).toFixed(1)}B`;
                                                                if (val >= 1e6) return `${(val / 1e6).toFixed(1)}M`;
                                                                if (val >= 1e3) return `${(val / 1e3).toFixed(0)}K`;
                                                                return formatNumber(val);
                                                            }
                                                        }
                                                    },
                                                    x: {
                                                        border: { display: false },
                                                        grid: { display: false },
                                                        ticks: {
                                                            font: { family: chartTheme.fontFamily, size: 10.5, weight: 'bold' },
                                                            color: chartTheme.tickColor,
                                                            padding: 4
                                                        }
                                                    }
                                                }
                                            }} />}
                                        </div>
                                    </div>
                                </>
                            )}

                            {/* Purchases Charts - Redesigned */}
                            {activeTab === 'purchases' && purchaseChartData && (() => {
                                const totalSpend = purchaseChartData.reduce((s, d) => s + (d.spending || 0), 0);
                                const totalImports = purchaseReportData.reduce((s, p) => s + (p.importCount || 0), 0);
                                const avgPerDay = purchaseChartData.length > 0 ? totalSpend / purchaseChartData.length : 0;
                                const sortedSuppliers = [...purchaseReportData].sort((a, b) => (b.totalImport || 0) - (a.totalImport || 0));
                                const topSuppliers = sortedSuppliers.slice(0, 5);
                                const totalSupplierSpend = sortedSuppliers.reduce((s, p) => s + (p.totalImport || 0), 0);
                                const otherSupplierSpend = sortedSuppliers.slice(5).reduce((s, p) => s + (p.totalImport || 0), 0);
                                const palette = chartTheme.rankPalette;

                                const formatCompactVnd = (val) => {
                                    if (val >= 1e9) return `${(val / 1e9).toFixed(1)}B`;
                                    if (val >= 1e6) return `${(val / 1e6).toFixed(0)}M`;
                                    if (val >= 1e3) return `${(val / 1e3).toFixed(0)}K`;
                                    return formatNumber(val);
                                };

                                const purchaseLabels = purchaseChartData.map(d => {
                                    const parts = String(d.date || '').split('-');
                                    return parts.length === 3 ? `${parts[2]}/${parts[1]}` : d.date;
                                });

                                const purchaseSeriesOptions = {
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    interaction: { mode: 'index', intersect: false },
                                    plugins: {
                                        legend: { display: false },
                                        tooltip: {
                                            enabled: false,
                                            external: createGlassTooltip({
                                                id: 'reports-purchase-tooltip',
                                                getHeader: ({ tooltip }) => ({
                                                    badge: 'BIẾN ĐỘNG NHẬP HÀNG',
                                                    title: `Ngày ${tooltip.dataPoints[0]?.label || ''}`,
                                                }),
                                                getRows: ({ tooltip }) => {
                                                    const val = tooltip.dataPoints[0]?.raw || 0;
                                                    const pct = totalSpend > 0 ? ((val / totalSpend) * 100).toFixed(1) : '0.0';
                                                    return [
                                                        {
                                                            label: 'Chi nhập hàng',
                                                            value: `${formatNumber(Math.round(val))} ₫`,
                                                            color: chartTheme.primary,
                                                            highlight: true,
                                                        },
                                                        {
                                                            label: 'Tỷ trọng kỳ lọc',
                                                            value: `${pct}%`,
                                                            color: chartTheme.gold,
                                                        },
                                                    ];
                                                },
                                            }),
                                        },
                                    },
                                    scales: {
                                        y: {
                                            beginAtZero: true,
                                            border: { display: false },
                                            grid: { color: chartTheme.gridColor, borderDash: [4, 4] },
                                            ticks: {
                                                font: { family: chartTheme.fontFamily, size: 10.5, weight: 'bold' },
                                                color: chartTheme.tickColor,
                                                maxTicksLimit: 6,
                                                padding: 6,
                                                callback: (val) => formatCompactVnd(val),
                                            },
                                        },
                                        x: {
                                            border: { display: false },
                                            grid: { display: false },
                                            ticks: {
                                                font: { family: chartTheme.fontFamily, size: 10.5, weight: 'bold' },
                                                color: chartTheme.tickColor,
                                                maxRotation: 0,
                                                autoSkip: true,
                                                maxTicksLimit: 10,
                                                padding: 4,
                                            },
                                        },
                                    },
                                };

                                return (
                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                                        {/* Left (7 cols): Spending Trend */}
                                        <div className="lg:col-span-7 pos-card bg-transparent p-5 sm:p-6 rounded-2xl border border-border shadow-none flex flex-col gap-5">
                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                <div>
                                                    <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-400">
                                                        <Activity size={14} className="text-primary" />
                                                        Biến động chi nhập hàng
                                                    </div>
                                                    <div className="flex flex-wrap items-baseline gap-3 mt-1.5">
                                                        <span className="text-2xl sm:text-3xl font-black text-primary tabular-nums tracking-tight">
                                                            {formatNumber(Math.round(totalSpend))}
                                                            <span className="text-sm font-bold text-slate-400 ml-1">₫</span>
                                                        </span>
                                                        <span className="text-[11px] font-bold text-slate-400">
                                                            {totalImports} phiếu • TB {formatNumber(Math.round(avgPerDay))}₫/ngày
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="inline-flex rounded-full p-0.5 text-[11px] font-black bg-primary/10">
                                                    <button
                                                        type="button"
                                                        onClick={() => setPurchaseChartMode('bar')}
                                                        className={cn('px-3 py-1 rounded-full transition-all flex items-center gap-1', purchaseChartMode === 'bar' ? 'bg-primary text-white shadow-xs' : 'text-primary/70 hover:text-primary')}
                                                    >
                                                        <BarChart3 size={12} /> Cột
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setPurchaseChartMode('line')}
                                                        className={cn('px-3 py-1 rounded-full transition-all flex items-center gap-1', purchaseChartMode === 'line' ? 'bg-primary text-white shadow-xs' : 'text-primary/70 hover:text-primary')}
                                                    >
                                                        <TrendingUp size={12} /> Đường
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="h-64 w-full">
                                                {purchaseChartData.length > 0 ? (
                                                    purchaseChartMode === 'bar' ? (
                                                        <Bar
                                                            data={{
                                                                labels: purchaseLabels,
                                                                datasets: [{
                                                                    label: 'Tiền nhập',
                                                                    data: purchaseChartData.map(d => d.spending),
                                                                    backgroundColor: (ctx) =>
                                                                        createVerticalGradient(ctx, chartTheme.primary, 0.90, 0.42),
                                                                    hoverBackgroundColor: chartTheme.primary,
                                                                    borderRadius: 8,
                                                                    borderSkipped: false,
                                                                    maxBarThickness: 28,
                                                                }],
                                                            }}
                                                            options={purchaseSeriesOptions}
                                                        />
                                                    ) : (
                                                        <Line
                                                            data={{
                                                                labels: purchaseLabels,
                                                                datasets: [{
                                                                    label: 'Tiền nhập',
                                                                    data: purchaseChartData.map(d => d.spending),
                                                                    borderColor: chartTheme.primary,
                                                                    backgroundColor: (ctx) =>
                                                                        createVerticalGradient(ctx, chartTheme.primary, chartTheme.isDark ? 0.22 : 0.16, 0.01),
                                                                    fill: true,
                                                                    tension: 0.36,
                                                                    borderWidth: 2.2,
                                                                    pointRadius: (ctx) => (ctx?.parsed?.y === 0 ? 1.5 : 2.6),
                                                                    pointHoverRadius: 5,
                                                                    pointHitRadius: 12,
                                                                    pointBackgroundColor: chartTheme.primary,
                                                                    pointBorderColor: chartTheme.pointBorder,
                                                                    pointBorderWidth: 1.5,
                                                                }],
                                                            }}
                                                            options={purchaseSeriesOptions}
                                                        />
                                                    )
                                                ) : (
                                                    <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400 uppercase">
                                                        Chưa có dữ liệu nhập hàng
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Right (5 cols): Ranked Top Suppliers Breakdown */}
                                        <div className="lg:col-span-5 pos-card bg-transparent p-5 sm:p-6 rounded-2xl border border-border shadow-none flex flex-col">
                                            <div className="flex items-center justify-between gap-2 mb-4">
                                                <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-400">
                                                    <Truck size={14} className="text-primary" />
                                                    Top Nhà cung cấp (Chi)
                                                </div>
                                                <span className="text-[11px] font-black text-primary/70">
                                                    {sortedSuppliers.length} NCC
                                                </span>
                                            </div>

                                            {topSuppliers.length > 0 ? (
                                                <div className="flex-1 flex flex-col justify-between gap-3">
                                                    {/* Proportional Stacked Share Strip */}
                                                    <div className="h-2.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-slate-200/60 dark:bg-slate-800">
                                                        {topSuppliers.map((sup, i) => {
                                                            const pct = totalSupplierSpend > 0 ? (sup.totalImport / totalSupplierSpend) * 100 : 0;
                                                            if (pct <= 0) return null;
                                                            return (
                                                                <div
                                                                    key={sup.id || sup.name}
                                                                    style={{ width: `${pct}%`, backgroundColor: palette[i % palette.length] }}
                                                                    className="h-full transition-all duration-300"
                                                                    title={`${sup.name}: ${pct.toFixed(1)}%`}
                                                                />
                                                            );
                                                        })}
                                                        {otherSupplierSpend > 0 && totalSupplierSpend > 0 && (
                                                            <div
                                                                style={{ width: `${(otherSupplierSpend / totalSupplierSpend) * 100}%` }}
                                                                className="h-full bg-slate-300 dark:bg-slate-600"
                                                                title={`Các NCC khác: ${((otherSupplierSpend / totalSupplierSpend) * 100).toFixed(1)}%`}
                                                            />
                                                        )}
                                                    </div>

                                                    {/* Ranked Rows */}
                                                    <div className="space-y-2.5 flex-1">
                                                        {topSuppliers.map((sup, i) => {
                                                            const pct = totalSupplierSpend > 0 ? (sup.totalImport / totalSupplierSpend) * 100 : 0;
                                                            const color = palette[i % palette.length];
                                                            return (
                                                                <button
                                                                    key={sup.id || sup.name}
                                                                    type="button"
                                                                    onClick={() => sup.id && fetchDetailOrders('partner', sup.id, sup.name)}
                                                                    className="w-full text-left group/sup space-y-1 py-1 rounded-xl hover:bg-primary/5 px-2 -mx-2 transition-colors cursor-pointer"
                                                                >
                                                                    <div className="flex items-center justify-between gap-2 text-xs">
                                                                        <div className="flex items-center gap-2 min-w-0">
                                                                            <span
                                                                                className="w-2 h-2 rounded-full shrink-0"
                                                                                style={{ backgroundColor: color }}
                                                                            />
                                                                            <span className="font-bold text-slate-700 dark:text-slate-200 group-hover/sup:text-primary truncate" title={sup.name}>
                                                                                {sup.name}
                                                                            </span>
                                                                            <span className="text-[10px] font-bold text-slate-400 shrink-0">
                                                                                ({sup.importCount || 0} phiếu)
                                                                            </span>
                                                                        </div>
                                                                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                                                                            <span className="font-black text-slate-800 dark:text-white">
                                                                                {formatNumber(Math.round(sup.totalImport || 0))}₫
                                                                            </span>
                                                                            <span className="text-[10px] font-black text-slate-400 w-10 text-right">
                                                                                {pct.toFixed(0)}%
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800/80 overflow-hidden">
                                                                        <div
                                                                            className="h-full rounded-full transition-all duration-300"
                                                                            style={{ width: `${Math.max(pct, 2)}%`, backgroundColor: color }}
                                                                        />
                                                                    </div>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>

                                                    {otherSupplierSpend > 0 && (
                                                        <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[11px] font-bold text-slate-400">
                                                            <span>+{sortedSuppliers.length - 5} nhà cung cấp khác</span>
                                                            <span className="tabular-nums text-slate-600 dark:text-slate-300">
                                                                {formatNumber(Math.round(otherSupplierSpend))}₫
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="flex-1 flex items-center justify-center text-slate-400 text-xs font-bold uppercase">
                                                    Chưa có dữ liệu nhập hàng
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* Customer KPIs & Charts - Redesigned */}
                            {activeTab === 'customers' && partnerReportData && (() => {
                                const debtors = [...partnerReportData]
                                    .filter(p => (p.totalDebt || 0) > 0)
                                    .sort((a, b) => (b.totalDebt || 0) - (a.totalDebt || 0));
                                const totalSystemDebt = debtors.reduce((sum, p) => sum + (p.totalDebt || 0), 0);
                                const top5Debtors = debtors.slice(0, 5);
                                const otherDebt = debtors.slice(5).reduce((sum, p) => sum + (p.totalDebt || 0), 0);
                                const palette = chartTheme.rankPalette;

                                const rankingSource = customerChartMetric === 'debt'
                                    ? debtors.slice(0, 10)
                                    : [...partnerReportData]
                                        .filter(p => (p.totalRevenue || 0) > 0)
                                        .sort((a, b) => (b.totalRevenue || 0) - (a.totalRevenue || 0))
                                        .slice(0, 10);

                                const formatCompactVnd = (val) => {
                                    if (val >= 1e9) return `${(val / 1e9).toFixed(1)}B`;
                                    if (val >= 1e6) return `${(val / 1e6).toFixed(0)}M`;
                                    if (val >= 1e3) return `${(val / 1e3).toFixed(0)}K`;
                                    return formatNumber(val);
                                };

                                return (
                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-6">
                                        {/* Left (5 cols): System Debt Summary + Share Breakdown */}
                                        <div className="lg:col-span-5 pos-card bg-transparent p-5 sm:p-6 rounded-2xl border border-border shadow-none flex flex-col gap-4">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-400">
                                                        <Activity size={14} className="text-primary" />
                                                        Tổng nợ toàn hệ thống
                                                    </div>
                                                    <div className="text-2xl sm:text-3xl font-black text-primary tabular-nums tracking-tight mt-1.5">
                                                        {formatNumber(Math.round(totalSystemDebt))}
                                                        <span className="text-sm font-bold text-slate-400 ml-1">₫</span>
                                                    </div>
                                                </div>
                                                <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[10px] font-black whitespace-nowrap">
                                                    {debtors.length} khách nợ
                                                </span>
                                            </div>

                                            {/* Stacked Proportional Bar */}
                                            {totalSystemDebt > 0 && (
                                                <div className="h-2.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-slate-200/60 dark:bg-slate-800">
                                                    {top5Debtors.map((p, i) => {
                                                        const pct = (p.totalDebt / totalSystemDebt) * 100;
                                                        return (
                                                            <div
                                                                key={p.id || p.name}
                                                                style={{ width: `${pct}%`, backgroundColor: palette[i % palette.length] }}
                                                                className="h-full"
                                                                title={`${p.name}: ${pct.toFixed(1)}%`}
                                                            />
                                                        );
                                                    })}
                                                    {otherDebt > 0 && (
                                                        <div
                                                            style={{ width: `${(otherDebt / totalSystemDebt) * 100}%` }}
                                                            className="h-full bg-slate-300 dark:bg-slate-600"
                                                            title={`Khách khác: ${((otherDebt / totalSystemDebt) * 100).toFixed(1)}%`}
                                                        />
                                                    )}
                                                </div>
                                            )}

                                            {/* Top 5 Debtors List (clickable) */}
                                            <div className="space-y-2 flex-1">
                                                {top5Debtors.length > 0 ? (
                                                    top5Debtors.map((p, i) => {
                                                        const pct = totalSystemDebt > 0 ? (p.totalDebt / totalSystemDebt) * 100 : 0;
                                                        const color = palette[i % palette.length];
                                                        return (
                                                            <button
                                                                key={p.id || p.name}
                                                                type="button"
                                                                onClick={() => p.id && fetchDetailOrders('partner', p.id, p.name)}
                                                                className="w-full flex items-center justify-between gap-2 py-1.5 px-2 -mx-2 rounded-xl hover:bg-primary/5 transition-colors text-left group/debt cursor-pointer"
                                                            >
                                                                <div className="flex items-center gap-2 min-w-0">
                                                                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                                                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 group-hover/debt:text-primary truncate" title={p.name}>
                                                                        {p.name}
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                                                                    <span className="text-xs font-black text-slate-800 dark:text-white">
                                                                        {formatNumber(Math.round(p.totalDebt))}₫
                                                                    </span>
                                                                    <span className="text-[10px] font-black text-slate-400 w-9 text-right">
                                                                        {pct.toFixed(1)}%
                                                                    </span>
                                                                </div>
                                                            </button>
                                                        );
                                                    })
                                                ) : (
                                                    <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
                                                        Không có công nợ
                                                    </div>
                                                )}
                                            </div>

                                            {otherDebt > 0 && (
                                                <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[11px] font-bold text-slate-400">
                                                    <span>+{debtors.length - 5} khách hàng khác</span>
                                                    <span className="tabular-nums text-slate-600 dark:text-slate-300">
                                                        {formatNumber(Math.round(otherDebt))}₫ ({((otherDebt / totalSystemDebt) * 100).toFixed(0)}%)
                                                    </span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Right (7 cols): Top 10 Horizontal Bar Chart with Working Toggle */}
                                        <div className="lg:col-span-7 pos-card bg-transparent p-5 sm:p-6 rounded-2xl border border-border shadow-none flex flex-col gap-4">
                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <div>
                                                    <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-400">
                                                        <TrendingDown size={14} className="text-primary" />
                                                        {customerChartMetric === 'debt' ? 'Top 10 khách dư nợ cao nhất' : 'Top 10 khách mua nhiều nhất'}
                                                    </div>
                                                    <p className="text-[11px] text-slate-400 font-semibold mt-0.5">
                                                        {customerChartMetric === 'debt'
                                                            ? 'Dựa trên tổng công nợ hiện tại • Bấm vào cột để xem chi tiết'
                                                            : 'Dựa trên doanh số trong kỳ lọc • Bấm vào cột để xem chi tiết'}
                                                    </p>
                                                </div>

                                                <div className="inline-flex rounded-full p-0.5 text-[11px] font-black bg-primary/10">
                                                    <button
                                                        type="button"
                                                        onClick={() => setCustomerChartMetric('debt')}
                                                        className={cn('px-3 py-1 rounded-full transition-all', customerChartMetric === 'debt' ? 'bg-primary text-white shadow-xs' : 'text-primary/70 hover:text-primary')}
                                                    >
                                                        Nợ nhiều nhất
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setCustomerChartMetric('revenue')}
                                                        className={cn('px-3 py-1 rounded-full transition-all', customerChartMetric === 'revenue' ? 'bg-primary text-white shadow-xs' : 'text-primary/70 hover:text-primary')}
                                                    >
                                                        Mua nhiều nhất
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="h-[260px] w-full">
                                                {rankingSource.length > 0 ? (
                                                    <Bar
                                                        data={{
                                                            labels: rankingSource.map(p => (p.name?.length > 18 ? `${p.name.slice(0, 18)}…` : p.name)),
                                                            datasets: [{
                                                                label: customerChartMetric === 'debt' ? 'Tổng nợ' : 'Doanh số',
                                                                data: rankingSource.map(p => customerChartMetric === 'debt' ? (p.totalDebt || 0) : (p.totalRevenue || 0)),
                                                                backgroundColor: rankingSource.map((_, idx) =>
                                                                    idx === 0
                                                                        ? chartTheme.primary
                                                                        : idx < 3
                                                                            ? colorToRgba(chartTheme.primary, chartTheme.isDark ? 0.72 : 0.78)
                                                                            : colorToRgba(chartTheme.earth, chartTheme.isDark ? 0.42 : 0.45)
                                                                ),
                                                                hoverBackgroundColor: chartTheme.primary,
                                                                borderRadius: 6,
                                                                borderSkipped: false,
                                                                maxBarThickness: 18,
                                                            }],
                                                        }}
                                                        options={{
                                                            indexAxis: 'y',
                                                            responsive: true,
                                                            maintainAspectRatio: false,
                                                            onClick: (_evt, elements) => {
                                                                if (elements && elements.length > 0) {
                                                                    const idx = elements[0].index;
                                                                    const target = rankingSource[idx];
                                                                    if (target?.id) fetchDetailOrders('partner', target.id, target.name);
                                                                }
                                                            },
                                                            onHover: (event, chartElement) => {
                                                                if (event?.native?.target) {
                                                                    event.native.target.style.cursor = chartElement.length ? 'pointer' : 'default';
                                                                }
                                                            },
                                                            plugins: {
                                                                legend: { display: false },
                                                                tooltip: {
                                                                    enabled: false,
                                                                    external: createGlassTooltip({
                                                                        id: 'reports-customer-tooltip',
                                                                        getHeader: ({ tooltip }) => {
                                                                            const idx = tooltip.dataPoints[0]?.dataIndex ?? 0;
                                                                            const p = rankingSource[idx];
                                                                            return {
                                                                                badge: `HẠNG #${idx + 1} • ${customerChartMetric === 'debt' ? 'CÔNG NỢ' : 'DOANH SỐ'}`,
                                                                                title: p?.name || '',
                                                                                subtitle: p?.phone ? `SĐT: ${p.phone}` : undefined,
                                                                            };
                                                                        },
                                                                        getRows: ({ tooltip }) => {
                                                                            const idx = tooltip.dataPoints[0]?.dataIndex ?? 0;
                                                                            const p = rankingSource[idx];
                                                                            if (!p) return [];
                                                                            const debtPct = totalSystemDebt > 0 ? ((p.totalDebt || 0) / totalSystemDebt) * 100 : 0;
                                                                            if (customerChartMetric === 'debt') {
                                                                                return [
                                                                                    {
                                                                                        label: 'Tổng nợ hiện tại',
                                                                                        value: `${formatNumber(Math.round(p.totalDebt || 0))} ₫`,
                                                                                        color: chartTheme.primary,
                                                                                        highlight: true,
                                                                                    },
                                                                                    {
                                                                                        label: 'Tỷ trọng hệ thống',
                                                                                        value: `${debtPct.toFixed(1)}%`,
                                                                                        color: chartTheme.gold,
                                                                                    },
                                                                                    {
                                                                                        label: 'Doanh số trong kỳ',
                                                                                        value: `${formatNumber(Math.round(p.totalRevenue || 0))} ₫ (${p.orderCount || 0} đơn)`,
                                                                                        color: chartTheme.leafGreen,
                                                                                    },
                                                                                    {
                                                                                        label: 'Lợi nhuận (% LN)',
                                                                                        value: `${formatNumber(Math.round(p.totalProfit || 0))} ₫ (${(p.profitMargin !== undefined ? Number(p.profitMargin) : (p.totalRevenue > 0 ? ((p.totalProfit || 0) / p.totalRevenue) * 100 : 0)).toFixed(1)}%)`,
                                                                                        color: chartTheme.leafGreen,
                                                                                    },
                                                                                ];
                                                                            }
                                                                            const revMargin = p.profitMargin !== undefined
                                                                                ? Number(p.profitMargin)
                                                                                : (p.totalRevenue > 0 ? ((p.totalProfit || 0) / p.totalRevenue) * 100 : 0);
                                                                            return [
                                                                                {
                                                                                    label: 'Doanh số trong kỳ',
                                                                                    value: `${formatNumber(Math.round(p.totalRevenue || 0))} ₫`,
                                                                                    color: chartTheme.primary,
                                                                                    highlight: true,
                                                                                },
                                                                                {
                                                                                    label: 'Lợi nhuận (% LN)',
                                                                                    value: `${formatNumber(Math.round(p.totalProfit || 0))} ₫ (${revMargin.toFixed(1)}%)`,
                                                                                    color: revMargin >= 15 ? chartTheme.leafGreen : revMargin >= 5 ? chartTheme.gold : chartTheme.danger,
                                                                                },
                                                                                {
                                                                                    label: 'Số đơn hàng',
                                                                                    value: `${p.orderCount || 0} đơn`,
                                                                                    color: chartTheme.leafGreen,
                                                                                },
                                                                                {
                                                                                    label: 'Tổng nợ hiện tại',
                                                                                    value: `${formatNumber(Math.round(p.totalDebt || 0))} ₫`,
                                                                                    color: (p.totalDebt || 0) > 0 ? chartTheme.danger : chartTheme.leafGreen,
                                                                                },
                                                                            ];
                                                                        },
                                                                        getFooter: () => 'Bấm vào cột để xem chi tiết đơn hàng →',
                                                                    }),
                                                                },
                                                            },
                                                            scales: {
                                                                x: {
                                                                    beginAtZero: true,
                                                                    border: { display: false },
                                                                    grid: { color: chartTheme.gridColor, borderDash: [4, 4] },
                                                                    ticks: {
                                                                        font: { family: chartTheme.fontFamily, size: 10.5, weight: 'bold' },
                                                                        color: chartTheme.tickColor,
                                                                        maxTicksLimit: 6,
                                                                        callback: (val) => formatCompactVnd(val),
                                                                    },
                                                                },
                                                                y: {
                                                                    border: { display: false },
                                                                    grid: { display: false },
                                                                    ticks: {
                                                                        font: { family: chartTheme.fontFamily, size: 11, weight: 'bold' },
                                                                        color: chartTheme.tickStrongColor,
                                                                    },
                                                                },
                                                            },
                                                        }}
                                                    />
                                                ) : (
                                                    <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400 uppercase">
                                                        Chưa có dữ liệu khách hàng
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}

                                {/* Generic Data Table */}
                                <div className="pos-card rounded-2xl overflow-hidden flex flex-col">
                                    <div className="px-4 py-3 border-b border-primary/10 dark:border-slate-700/60 bg-gradient-to-r from-primary/[0.07] via-transparent to-[#d4a574]/[0.06] flex flex-wrap items-center justify-between gap-3">
                                        <span className="text-primary dark:text-emerald-300 font-black uppercase tracking-wider text-xs">
                                            Chi tiết báo cáo
                                        </span>
                                        {activeTab === 'inventory' && (
                                            <button
                                                type="button"
                                                onClick={() => setShowInventoryChart(true)}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all active:scale-95 bg-primary/10 text-primary dark:text-emerald-300 border border-primary/20 hover:bg-primary hover:text-white cursor-pointer"
                                            >
                                                <Activity size={14} />
                                                Biểu đồ Nhập / Xuất
                                            </button>
                                        )}
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-sm border-collapse">
                                            <thead className="bg-primary/[0.08] dark:bg-slate-800/90 border-b border-primary/15 dark:border-slate-700 sticky top-0 z-10 text-[10px] font-black tracking-wider text-primary/80 dark:text-emerald-300 uppercase">
                                                <tr className="border-none">
                                                    {activeTab === 'sales' && (
                                                        <>
                                                            <ThSort label="Sản Phẩm" sortKey="name" current={sortConfig} onSort={setSortConfig} className="text-left" />
                                                            <th className="py-2.5 px-4 text-center whitespace-nowrap font-black">ĐVT</th>
                                                            <ThSort label="Số Lượng" sortKey="qty" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                            <ThSort label="Doanh Thu" sortKey="revenue" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                            <ThSort label="Lợi Nhuận" sortKey="profit" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                        </>
                                                    )}
                                                    {activeTab === 'customers' && (
                                                        <>
                                                            <ThSort label="Khách Hàng" sortKey="name" current={sortConfig} onSort={setSortConfig} className="text-left" />
                                                            <ThSort label="Số Đơn" sortKey="orderCount" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                            <ThSort label="Doanh Số" sortKey="totalRevenue" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                            <ThSort label="Lợi Nhuận" sortKey="totalProfit" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                            <ThSort label="% LN" sortKey="profitMargin" current={sortConfig} onSort={setSortConfig} className="text-center" />
                                                            <ThSort label="Nợ Tăng" sortKey="debtIncrease" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                            <ThSort label="Tổng Nợ" sortKey="totalDebt" current={sortConfig} onSort={setSortConfig} className="text-right text-rose-600 dark:text-rose-400" />
                                                        </>
                                                    )}
                                                    {activeTab === 'inventory' && (
                                                        <>
                                                            <ThSort label="Sản Phẩm" sortKey="name" current={sortConfig} onSort={setSortConfig} className="text-left" />
                                                            <ThSort label="Tồn Đầu" sortKey="openingStock" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                            <ThSort label="+ Nhập" sortKey="importQty" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                            <ThSort label="- Xuất" sortKey="exportQty" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                            <ThSort label="Tồn Cuối" sortKey="currentStock" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                        </>
                                                    )}
                                                    {activeTab === 'purchases' && (
                                                        <>
                                                            <ThSort label="Nhà Cung Cấp" sortKey="name" current={sortConfig} onSort={setSortConfig} className="text-left" />
                                                            <ThSort label="Số Phiếu" sortKey="importCount" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                            <ThSort label="Tổng Tiền" sortKey="totalImport" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                        </>
                                                    )}
                                                    {activeTab === 'brands' && (
                                                        <>
                                                            <ThSort label="Nhãn Hàng" sortKey="name" current={sortConfig} onSort={setSortConfig} className="text-left" />
                                                            <ThSort label="Số Lượng" sortKey="qty" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                            <ThSort label="Doanh Số" sortKey="revenue" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                            <ThSort label="Lợi Nhuận" sortKey="profit" current={sortConfig} onSort={setSortConfig} className="text-right" />
                                                        </>
                                                    )}
                                                </tr>
                                            </thead>
                                            <tbody
                                                key={`${activeTab}-${page}-${sortConfig.key}-${sortConfig.order}-${debouncedSearchTerm}`}
                                                className="divide-y divide-primary/[0.07] dark:divide-slate-800"
                                            >
                                                {activeTab === 'sales' && salesReport.slice((page - 1) * itemsPerPage, page * itemsPerPage).map((row, idx) => (
                                                    <tr key={row.id} style={{ animationDelay: `${Math.min(idx, 10) * 12}ms` }} onClick={() => fetchDetailOrders('product', row.id, row.name)} className="rb-row-cascade even:bg-primary/[0.018] dark:even:bg-slate-800/20 hover:bg-primary/[0.06] dark:hover:bg-emerald-500/[0.08] transition-colors cursor-pointer group">
                                                        <td className="px-4 py-2.5"><div className="flex justify-between items-center"><div><div className="font-bold text-xs sm:text-sm text-slate-800 dark:text-white group-hover:text-primary dark:group-hover:text-emerald-300 transition-colors">{row.name}</div><div className="text-[11px] text-slate-400 font-semibold">{row.code}</div></div><button type="button" onClick={(e) => { e.stopPropagation(); fetchDetailOrders('product', row.id, row.name); }} className="p-1.5 opacity-0 group-hover:opacity-100 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-all"><Search size={13} /></button></div></td>
                                                        <td className="px-4 py-2.5 text-center text-xs font-bold text-slate-500 dark:text-slate-400">{row.unit}</td>
                                                        <td className="px-4 py-2.5 text-right text-xs font-black text-slate-700 dark:text-slate-200 tabular-nums">{formatNumber(row.qty)}</td>
                                                        <td className="px-4 py-2.5 text-right text-xs font-black text-slate-800 dark:text-white tabular-nums">{formatNumber(Math.round(row.revenue))} ₫</td>
                                                        <td className="px-4 py-2.5 text-right text-xs font-black text-emerald-600 dark:text-emerald-400 tabular-nums">{formatNumber(Math.round(row.profit))} ₫</td>
                                                    </tr>
                                                ))}
                                                {activeTab === 'customers' && partnerReport.slice((page - 1) * itemsPerPage, page * itemsPerPage).map((row, idx) => {
                                                    const margin = row.profitMargin !== undefined
                                                        ? Number(row.profitMargin)
                                                        : (row.totalRevenue > 0 ? ((row.totalProfit || 0) / row.totalRevenue) * 100 : 0);
                                                    const marginCls = margin >= 15
                                                        ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                                                        : margin >= 5
                                                            ? "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25"
                                                            : "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25";
                                                    return (
                                                        <tr key={row.id} style={{ animationDelay: `${Math.min(idx, 10) * 12}ms` }} onClick={() => fetchDetailOrders('partner', row.id, row.name)} className="rb-row-cascade even:bg-primary/[0.018] dark:even:bg-slate-800/20 hover:bg-primary/[0.06] dark:hover:bg-emerald-500/[0.08] transition-colors cursor-pointer group">
                                                            <td className="px-4 py-2.5"><div className="flex justify-between items-center"><button type="button" onClick={(e) => { e.stopPropagation(); fetchDetailOrders('partner', row.id, row.name); }} className="font-extrabold text-xs sm:text-sm hover:underline text-primary dark:text-emerald-300 text-left">{row.name}</button><button type="button" onClick={(e) => { e.stopPropagation(); fetchDetailOrders('partner', row.id, row.name); }} className="p-1.5 opacity-0 group-hover:opacity-100 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-all"><Search size={13} /></button></div></td>
                                                            <td className="px-4 py-2.5 text-right text-xs font-bold text-slate-600 dark:text-slate-400 tabular-nums">{row.orderCount}</td>
                                                            <td className="px-4 py-2.5 text-right text-xs font-black text-slate-800 dark:text-white tabular-nums">{formatNumber(Math.round(row.totalRevenue))} ₫</td>
                                                            <td className="px-4 py-2.5 text-right text-xs font-black text-emerald-600 dark:text-emerald-400 tabular-nums">{formatNumber(Math.round(row.totalProfit || 0))} ₫</td>
                                                            <td className="px-4 py-2.5 text-center">
                                                                <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums border", marginCls)}>
                                                                    {margin.toFixed(1)}%
                                                                </span>
                                                            </td>
                                                            <td className="px-4 py-2.5 text-right text-xs font-black text-amber-600 dark:text-amber-400 tabular-nums">{formatNumber(Math.round(row.debtIncrease))} ₫</td>
                                                            <td className="px-4 py-2.5 text-right text-xs font-black text-rose-600 dark:text-rose-400 tabular-nums">{formatNumber(Math.round(row.totalDebt))} ₫</td>
                                                        </tr>
                                                    );
                                                })}
                                                {activeTab === 'inventory' && inventoryReport.slice((page - 1) * itemsPerPage, page * itemsPerPage).map((row, idx) => (
                                                    <tr key={row.id} style={{ animationDelay: `${Math.min(idx, 10) * 12}ms` }} onClick={() => fetchDetailOrders('product', row.id, row.name)} className={cn("rb-row-cascade even:bg-primary/[0.018] dark:even:bg-slate-800/20 hover:bg-primary/[0.06] dark:hover:bg-emerald-500/[0.08] transition-colors cursor-pointer group", showInventoryChart && selectedInvProducts.some(p => p.id === row.id) && "bg-primary/10")}>
                                                        <td className="px-4 py-2.5">
                                                            <div className="flex justify-between items-center gap-2">
                                                                <div>
                                                                    <div className="font-bold text-xs sm:text-sm text-slate-800 dark:text-white group-hover:text-primary dark:group-hover:text-emerald-300 transition-colors">{row.name}</div>
                                                                    {row.code && <div className="text-[11px] text-slate-400 font-semibold">{row.code}{row.unit ? ` • ${row.unit}` : ''}</div>}
                                                                </div>
                                                                <div className="flex items-center gap-1.5 shrink-0">
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => { e.stopPropagation(); handleOpenProductTrend(row); }}
                                                                        className={cn(
                                                                            "px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 text-[11px] font-black cursor-pointer",
                                                                            showInventoryChart && selectedInvProducts.some(p => p.id === row.id)
                                                                                ? "bg-primary text-white opacity-100"
                                                                                : "bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white opacity-80 group-hover:opacity-100"
                                                                        )}
                                                                        title="Xem biểu đồ xu hướng Nhập / Xuất của sản phẩm này"
                                                                    >
                                                                        <TrendingUp size={12} />
                                                                        <span className="hidden sm:inline">Biểu đồ</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => { e.stopPropagation(); fetchDetailOrders('product', row.id, row.name); }}
                                                                        className="p-1.5 opacity-0 group-hover:opacity-100 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-all cursor-pointer"
                                                                        title="Xem các giao dịch của sản phẩm này"
                                                                    >
                                                                        <Search size={13} />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-2.5 text-right text-xs font-bold text-slate-600 dark:text-slate-400 tabular-nums">{formatNumber(row.openingStock)}</td>
                                                        <td className="px-4 py-2.5 text-right text-xs font-black text-blue-600 dark:text-blue-400 tabular-nums">+{formatNumber(row.importQty)}</td>
                                                        <td className="px-4 py-2.5 text-right text-xs font-black text-amber-600 dark:text-amber-400 tabular-nums">-{formatNumber(row.exportQty)}</td>
                                                        <td className="px-4 py-2.5 text-right text-xs font-black text-primary dark:text-emerald-300 tabular-nums">{formatNumber(row.currentStock)}</td>
                                                    </tr>
                                                ))}
                                                {activeTab === 'purchases' && purchaseReport.slice((page - 1) * itemsPerPage, page * itemsPerPage).map((row, idx) => (
                                                    <tr key={row.id} style={{ animationDelay: `${Math.min(idx, 10) * 12}ms` }} onClick={() => fetchDetailOrders('partner', row.id, row.name)} className="rb-row-cascade even:bg-primary/[0.018] dark:even:bg-slate-800/20 hover:bg-primary/[0.06] dark:hover:bg-emerald-500/[0.08] transition-colors cursor-pointer group">
                                                        <td className="px-4 py-2.5"><div className="flex justify-between items-center"><span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-white group-hover:text-primary dark:group-hover:text-emerald-300 transition-colors">{row.name}</span><button type="button" onClick={(e) => { e.stopPropagation(); fetchDetailOrders('partner', row.id, row.name); }} className="p-1.5 opacity-0 group-hover:opacity-100 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-all"><Search size={13} /></button></div></td>
                                                        <td className="px-4 py-2.5 text-right text-xs font-bold text-slate-600 dark:text-slate-400 tabular-nums">{row.importCount}</td>
                                                        <td className="px-4 py-2.5 text-right text-xs font-black text-amber-700 dark:text-amber-400 tabular-nums">{formatNumber(Math.round(row.totalImport))} ₫</td>
                                                    </tr>
                                                ))}
                                                {activeTab === 'brands' && brandReport.slice((page - 1) * itemsPerPage, page * itemsPerPage).map((row, idx) => (
                                                    <tr key={row.name} style={{ animationDelay: `${Math.min(idx, 10) * 12}ms` }} onClick={() => fetchDetailOrders('brand', row.name, row.name)} className="rb-row-cascade even:bg-primary/[0.018] dark:even:bg-slate-800/20 hover:bg-primary/[0.06] dark:hover:bg-emerald-500/[0.08] transition-colors cursor-pointer group">
                                                        <td className="px-4 py-2.5"><div className="flex justify-between items-center"><span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-white group-hover:text-primary dark:group-hover:text-emerald-300 transition-colors">{row.name}</span><button type="button" onClick={(e) => { e.stopPropagation(); fetchDetailOrders('brand', row.name, row.name); }} className="p-1.5 opacity-0 group-hover:opacity-100 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-all" title="Xem đơn hàng của nhãn hàng này"><Search size={13} /></button></div></td>
                                                        <td className="px-4 py-2.5 text-right text-xs font-bold text-slate-600 dark:text-slate-400 tabular-nums">{formatNumber(row.qty)}</td>
                                                        <td className="px-4 py-2.5 text-right text-xs font-black text-slate-800 dark:text-white tabular-nums">{formatNumber(Math.round(row.revenue))} ₫</td>
                                                        <td className="px-4 py-2.5 text-right text-xs font-black text-emerald-600 dark:text-emerald-400 tabular-nums">{formatNumber(Math.round(row.profit))} ₫</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Compact Pagination Controls */}
                                    {(() => {
                                        const currentData = activeTab === 'sales' ? salesReport : activeTab === 'customers' ? partnerReport : activeTab === 'inventory' ? inventoryReport : activeTab === 'purchases' ? purchaseReport : brandReport;
                                        const totalPages = Math.ceil(currentData.length / itemsPerPage);
                                        if (totalPages <= 1) return null;
                                        return (
                                            <div className="px-4 py-2.5 flex flex-wrap justify-between items-center gap-2 border-t border-primary/10 dark:border-slate-700/60 bg-primary/[0.025] dark:bg-slate-900/30">
                                                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                                                    Hiển thị <span className="text-primary dark:text-emerald-300 font-black">{(page - 1) * itemsPerPage + 1} – {Math.min(page * itemsPerPage, currentData.length)}</span> / <span className="text-primary dark:text-emerald-300 font-black">{currentData.length}</span> kết quả
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        disabled={page === 1}
                                                        onClick={() => setPage(page - 1)}
                                                        className="px-3 py-1.5 border border-primary/15 dark:border-slate-700 rounded-xl text-[10px] font-black uppercase tracking-wider disabled:opacity-30 hover:bg-primary/10 transition-all text-primary dark:text-emerald-300 cursor-pointer disabled:cursor-not-allowed"
                                                    >
                                                        <ArrowLeft size={12} className="inline mr-1" /> Trước
                                                    </button>
                                                    <span className="text-[11px] font-black text-slate-600 dark:text-slate-300 px-2 tabular-nums">
                                                        Trang {page} / {totalPages}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        disabled={page === totalPages}
                                                        onClick={() => setPage(page + 1)}
                                                        className="px-3 py-1.5 border border-primary/15 dark:border-slate-700 rounded-xl text-[10px] font-black uppercase tracking-wider disabled:opacity-30 hover:bg-primary/10 transition-all text-primary dark:text-emerald-300 cursor-pointer disabled:cursor-not-allowed"
                                                    >
                                                        Sau <ArrowRight size={12} className="inline ml-1" />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </div>
                        </div>
                    )}
                </div>

            {/* Optimized Details Modal */}
            <Portal>
                <AnimatePresence>
                    {detailConfig && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/50">
                            <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="absolute inset-0" onClick={() => setDetailConfig(null)} />
                            <m.div initial={{ opacity: 0, scale: 0.96, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: 8 }} transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white w-full max-w-5xl h-[90vh] rounded-3xl shadow-2xl flex flex-col relative z-20 border border-primary/15 dark:border-slate-800 overflow-hidden transform-gpu">
                                <div className="p-5 px-6 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/80 shrink-0">
                                    <div className="flex-1">
                                        <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 uppercase tracking-tight">{detailConfig.type === 'partner' ? 'Lịch sử khách hàng' : detailConfig.type === 'brand' ? 'Đơn hàng theo nhãn hàng' : 'Các giao dịch SP'}: {detailConfig.name}</h2>
                                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase mt-0.5">Tìm thấy {detailTotal} đơn hàng</p>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                            <input type="text" placeholder="Tìm mã đơn, SĐT..." value={detailSearch} onChange={e => setDetailSearch(e.target.value)} className="pl-9 pr-4 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold w-52 outline-none focus:border-primary text-slate-900 dark:text-white" />
                                        </div>
                                        <button onClick={() => { setDetailConfig(null); setDetailSearch(''); }} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-all text-slate-400 hover:text-rose-500"><X size={22} /></button>
                                    </div>
                                </div>
                                <div className="flex-1 overflow-auto p-4 relative custom-scrollbar bg-white dark:bg-slate-900">
                                    {detailLoading && <div className="absolute inset-0 bg-white/70 dark:bg-slate-900/70 backdrop-blur-xs z-10 flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div></div>}
                                    <table className="w-full text-left text-sm border-collapse">
                                        <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 z-10">
                                            <tr className="border-b border-slate-200 dark:border-slate-700 uppercase text-[10px] font-extrabold text-slate-600 dark:text-slate-300 tracking-wider">
                                                <th className="p-3 text-center border-r border-slate-200 dark:border-slate-700">Mã đơn</th>
                                                <th className="p-3 text-center border-r border-slate-200 dark:border-slate-700">Ngày giờ</th>
                                                <th className="p-3 text-center border-r border-slate-200 dark:border-slate-700">Khách hàng</th>
                                                <th className="p-3 text-right border-r border-slate-200 dark:border-slate-700">Tổng tiền</th>
                                                <th className="p-3"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                                            {detailOrders.map(order => (
                                                <tr key={order.id} onClick={() => setViewingOrder(order)} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors border-b border-slate-100 dark:border-slate-800/60 cursor-pointer group">
                                                    <td className="p-3 font-extrabold text-primary dark:text-emerald-400 text-center">#{order.display_id || order.id}</td>
                                                    <td className="p-3 text-xs text-center font-medium text-slate-600 dark:text-slate-300">{new Date(order.date).toLocaleString('vi-VN')}</td>
                                                    <td className="p-3 text-center">
                                                        <div className="font-semibold text-slate-800 dark:text-slate-200">{order.partner_name || 'Khách lẻ'}</div>
                                                        {detailConfig.type === 'brand' && order.details && order.details.length > 0 && (
                                                            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium truncate max-w-sm mx-auto mt-0.5">
                                                                {order.details
                                                                    .filter(d => {
                                                                        const b = d.brand || '';
                                                                        if (detailConfig.name === 'Khác' || detailConfig.name === 'Chưa phân loại') {
                                                                            return !b || b.trim() === '' || b === 'Khác' || b === 'Chưa phân loại';
                                                                        }
                                                                        return b.trim().toLowerCase() === detailConfig.name.trim().toLowerCase();
                                                                    })
                                                                    .map(d => `${d.product_name} (x${d.quantity})`)
                                                                    .join(', ') || order.details.map(d => `${d.product_name} (x${d.quantity})`).join(', ')}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="p-3 text-right font-extrabold text-slate-900 dark:text-white">{formatNumber(Math.round(order.total_amount || 0))} ₫</td>
                                                    <td className="p-3 text-right">
                                                        <button type="button" onClick={(e) => { e.stopPropagation(); setViewingOrder(order); }} className="p-2 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 rounded-xl transition-all" title="Xem chi tiết đơn hàng"><ExternalLink size={15} /></button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="p-4 px-6 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/80 shrink-0">
                                    <div className="text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase">Trang {detailPage} / {Math.ceil(detailTotal / 15) || 1}</div>
                                    <div className="flex items-center gap-2">
                                        <button disabled={detailPage === 1 || detailLoading} onClick={() => fetchDetailOrders(detailConfig.type, detailConfig.id, detailConfig.name, detailPage - 1)} className="px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-extrabold uppercase tracking-wider disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all text-slate-700 dark:text-slate-200">Trước</button>
                                        <button disabled={detailPage >= Math.ceil(detailTotal / 15) || detailLoading} onClick={() => fetchDetailOrders(detailConfig.type, detailConfig.id, detailConfig.name, detailPage + 1)} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold uppercase tracking-wider disabled:opacity-30 transition-all shadow-xs">Tiếp</button>
                                        <button onClick={() => setDetailConfig(null)} className="ml-3 px-5 py-2 border border-slate-200 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-extrabold uppercase tracking-wider hover:bg-slate-300 dark:hover:bg-slate-700 transition-all">Đóng</button>
                                    </div>
                                </div>
                            </m.div>
                        </div>
                    )}
                </AnimatePresence>
            </Portal>

            {/* Inventory Import/Export Trend Modal */}
            <InventoryTrendModal
                isOpen={showInventoryChart}
                onClose={() => setShowInventoryChart(false)}
                selectedProducts={selectedInvProducts}
                onChangeSelectedProducts={setSelectedInvProducts}
                products={products}
                inventoryReportData={inventoryReportData}
                initialFilterMode={filterMode}
                initialExactDate={exactDate}
                initialMonth={selectedMonth}
                initialQuarter={selectedQuarter}
                initialYear={selectedYear}
                initialCustomRange={customRange}
                selectedBrand={selectedBrand}
            />

            {/* Order Edit Popup */}
            <OrderEditPopup 
                isOpen={Boolean(viewingOrder)}
                order={viewingOrder} 
                onClose={() => setViewingOrder(null)} 
                onSave={() => { fetchReportData(); setViewingOrder(null); }} 
            />
        </div>
    </div>
    );
}

const NavButton = ({ active, onClick, icon, label, desc }) => (
    <button 
        onClick={onClick} 
        className={cn(
            "w-full text-left p-3 rounded-2xl flex items-center gap-4 transition-all duration-300 relative overflow-hidden border border-transparent",
            active 
                ? "bg-primary/10 border-primary/20 text-primary shadow-sm scale-[1.01]" 
                : "hover:bg-[#d4a574]/10 hover:border-border dark:text-slate-400 dark:hover:bg-slate-700/50"
        )}
    >
        {active && (
            <m.div
                layoutId="activeNavIndicator"
                className="absolute left-0 top-1/4 bottom-1/4 w-1 bg-primary rounded-r-full"
                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
            />
        )}
        <div className={cn("p-2.5 rounded-xl transition-all duration-300", active ? "bg-primary text-white shadow-sm" : "bg-[#d4a574]/10 text-[#8b6f47]")}>
            {icon}
        </div>
        <div>
            <div className="font-black text-sm uppercase tracking-wide">{label}</div>
            <div className={cn("text-[10px] font-bold uppercase tracking-wider mt-0.5", active ? "text-primary/70" : "text-[#8b6f47]/60 dark:text-slate-400/60")}>
                {desc}
            </div>
        </div>
    </button>
);

const KPICard = ({ title, value, icon, color, isNumber }) => {
    const iconColors = {
        emerald: 'bg-[#2d5016]/10 text-[#2d5016] dark:bg-[#2d5016]/20 dark:text-[#a3c293]',
        blue: 'bg-[#d4a574]/10 text-[#d4a574] dark:bg-[#d4a574]/20 dark:text-[#f3d9b1]',
        purple: 'bg-[#8b6f47]/10 text-[#8b6f47] dark:bg-[#8b6f47]/20 dark:text-[#d4c3b3]',
        orange: 'bg-[#4a7c59]/10 text-[#4a7c59] dark:bg-[#4a7c59]/20 dark:text-[#a3c293]'
    };
    return (
        <m.div
            whileHover={{ y: -4, scale: 1.01 }}
            className="pos-card bg-transparent rounded-2xl p-5 border border-border shadow-none flex items-center gap-4 group transition-all duration-300 relative overflow-hidden"
        >
            <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -mr-8 -mt-8 group-hover:scale-150 transition-transform duration-700 blur-xl pointer-events-none" />
            <div className={cn("p-4 rounded-xl flex items-center justify-center shrink-0 shadow-sm transition-all duration-300 group-hover:scale-110", iconColors[color] || iconColors.emerald)}>
                {React.cloneElement(icon, { size: 24, strokeWidth: 2.5 })}
            </div>
            <div className="min-w-0 relative z-10">
                <div className="text-muted text-[10px] font-black uppercase tracking-[0.15em] mb-0.5 truncate">{title}</div>
                <div className="text-xl font-black text-foreground tracking-tight truncate flex items-baseline gap-0.5">
                    {isNumber ? formatNumber(value) : formatCurrency(value)}
                </div>
            </div>
        </m.div>
    );
};

const ThSort = ({ label, sortKey, current, onSort, className }) => {
    const active = current.key === sortKey;
    const isAsc = active && current.order === 'asc';

    const handleSort = () => {
        if (active) {
            onSort({ key: sortKey, order: isAsc ? 'desc' : 'asc' });
        } else {
            onSort({ key: sortKey, order: 'desc' });
        }
    };

    return (
        <th className={cn("cursor-pointer select-none hover:bg-primary/10 transition-colors group py-2.5 px-4 whitespace-nowrap font-black", className)} onClick={handleSort}>
            <div className={cn("flex items-center gap-1.5", className?.includes('text-right') ? 'justify-end' : className?.includes('text-center') ? 'justify-center' : 'justify-start')}>
                {label}
                <div className={cn("flex flex-col -space-y-1 opacity-0 group-hover:opacity-100 transition-opacity", active ? "opacity-100" : "")}>
                    <ArrowUp size={10} className={cn(active && isAsc ? "text-primary dark:text-emerald-300" : "text-slate-400/40")} />
                    <ArrowDown size={10} className={cn(active && !isAsc ? "text-primary dark:text-emerald-300" : "text-slate-400/40")} />
                </div>
            </div>
        </th>
    );
};
