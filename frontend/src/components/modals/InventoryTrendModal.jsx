import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    Activity, ArrowDownLeft, ArrowUpRight, BarChart3, Calendar, Layers,
    Maximize2, Minimize2, Package, Search, TrendingUp, X
} from 'lucide-react';
import { Bar, Line } from 'react-chartjs-2';
import Portal from '../widgets/Portal';
import ResizableDropdownContainer from '../widgets/ResizableDropdownContainer';
import ProductSearchItem from '../pos/ProductSearchItem';
import CustomDatePicker from '../forms/CustomDatePicker';
import CustomSelect from '../forms/CustomSelect';
import { formatNumber, cn, removeAccents } from '../../lib/utils';
import { createGlassTooltip } from '../../utils/chartGlassTooltip';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';
import {
    useChartTheme,
    colorToRgba,
    createVerticalGradient,
} from '../../utils/chartTheme';

const formatLocal = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const extractVal = (val) => {
    if (typeof val === 'object' && val !== null) {
        if ('target' in val) return val.target?.value;
        if ('value' in val) return val.value;
    }
    return val;
};

const FILTER_MODE_OPTIONS = [
    { value: 'day', label: 'Theo Ngày' },
    { value: 'month', label: 'Theo Tháng' },
    { value: 'quarter', label: 'Theo Quý' },
    { value: 'year', label: 'Theo Năm' },
    { value: 'range', label: 'Khoảng Ngày' },
    { value: 'all', label: 'Tất Cả' },
];

const QUARTER_OPTIONS = [
    { value: '1', label: 'Quý 1 (T1 - T3)' },
    { value: '2', label: 'Quý 2 (T4 - T6)' },
    { value: '3', label: 'Quý 3 (T7 - T9)' },
    { value: '4', label: 'Quý 4 (T10 - T12)' },
];

export default function InventoryTrendModal({
    isOpen,
    onClose,
    selectedProducts = [],
    onChangeSelectedProducts,
    products = [],
    inventoryReportData = [],
    initialFilterMode = 'month',
    initialExactDate = '',
    initialMonth = '',
    initialQuarter = '',
    initialYear = new Date().getFullYear(),
    initialCustomRange = null,
    selectedBrand = 'All',
}) {
    const now = new Date();
    const [isMaximized, setIsMaximized] = useState(false);
    const isGlassTheme = useGlassTheme();
    const glassStyle = useCardGlassStyle({ opacityScale: 1.38, includeGlow: false });
    const chartTheme = useChartTheme();

    // Local time filter states (synced from parent whenever modal opens)
    const [filterMode, setFilterMode] = useState(initialFilterMode || 'month');
    const [exactDate, setExactDate] = useState(initialExactDate || formatLocal(now));
    const [selectedMonth, setSelectedMonth] = useState(String(initialMonth || now.getMonth() + 1));
    const [selectedQuarter, setSelectedQuarter] = useState(String(initialQuarter || Math.ceil((now.getMonth() + 1) / 3)));
    const [selectedYear, setSelectedYear] = useState(initialYear || now.getFullYear());
    const [customRange, setCustomRange] = useState(
        initialCustomRange || {
            startDate: formatLocal(new Date(now.getFullYear(), now.getMonth(), 1)),
            endDate: formatLocal(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
        }
    );

    // Map of seriesKey ('all' or product.id) -> array of { date, importQty, exportQty, importVal, exportVal }
    const [seriesMap, setSeriesMap] = useState({});
    const [loading, setLoading] = useState(false);
    const [chartType, setChartType] = useState('line'); // 'line' | 'bar'
    const [metric, setMetric] = useState('qty'); // 'qty' | 'val'
    const [flowMode, setFlowMode] = useState('both'); // 'both' | 'export' | 'import' (used when comparing 2+ products)
    const [productSearch, setProductSearch] = useState('');
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const [dropdownCoords, setDropdownCoords] = useState({ top: 0, left: 0, width: 640 });
    const pickerRef = useRef(null);
    const inputRef = useRef(null);
    const dropdownScrollRef = useRef(null);

    const groupBy = filterMode === 'year' || filterMode === 'all' ? 'month' : 'day';
    const isMultiMode = selectedProducts.length >= 2;
    const singleProduct = selectedProducts.length === 1 ? selectedProducts[0] : null;
    const selectedIdsSet = useMemo(() => new Set(selectedProducts.map(p => p.id)), [selectedProducts]);

    const monthOptions = useMemo(
        () => Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `Tháng ${i + 1}` })),
        []
    );

    const yearOptions = useMemo(() => {
        const opts = [];
        for (let y = 2023; y <= new Date().getFullYear() + 1; y++) {
            opts.push({ value: String(y), label: `Năm ${y}` });
        }
        return opts;
    }, []);

    // Sync time filters from parent when opening modal
    useEffect(() => {
        if (!isOpen) return;
        const n = new Date();
        setFilterMode(initialFilterMode || 'month');
        setExactDate(initialExactDate || formatLocal(n));
        setSelectedMonth(String(initialMonth || n.getMonth() + 1));
        setSelectedQuarter(String(initialQuarter || Math.ceil((n.getMonth() + 1) / 3)));
        setSelectedYear(initialYear || n.getFullYear());
        if (initialCustomRange) {
            setCustomRange(initialCustomRange);
        }
        setProductSearch('');
    }, [isOpen]);

    // Compute effective dateRange from local filterMode
    const dateRange = useMemo(() => {
        if (filterMode === 'day') {
            const d = exactDate || formatLocal(new Date());
            return { startDate: d, endDate: d };
        }
        if (filterMode === 'month') {
            const mIdx = parseInt(selectedMonth, 10) - 1;
            const y = selectedYear;
            return {
                startDate: formatLocal(new Date(y, mIdx, 1)),
                endDate: formatLocal(new Date(y, mIdx + 1, 0)),
            };
        }
        if (filterMode === 'quarter') {
            const q = parseInt(selectedQuarter, 10);
            const startMonth = (q - 1) * 3;
            return {
                startDate: formatLocal(new Date(selectedYear, startMonth, 1)),
                endDate: formatLocal(new Date(selectedYear, startMonth + 3, 0)),
            };
        }
        if (filterMode === 'year') {
            return {
                startDate: formatLocal(new Date(selectedYear, 0, 1)),
                endDate: formatLocal(new Date(selectedYear, 11, 31)),
            };
        }
        if (filterMode === 'all') {
            return { startDate: '', endDate: '' };
        }
        return customRange;
    }, [filterMode, exactDate, selectedMonth, selectedQuarter, selectedYear, customRange]);

    // Close on Escape
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (dropdownOpen) setDropdownOpen(false);
                else onClose?.();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, dropdownOpen, onClose]);

    // Update dropdown coordinates when open or window resizes/maximizes
    const updateDropdownCoords = () => {
        if (!inputRef.current) return;
        const rect = inputRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.bottom > 0) {
            setDropdownCoords({
                top: Math.round(rect.bottom + 6),
                left: Math.round(rect.left),
                width: Math.round(Math.max(rect.width, 640)),
            });
        }
    };

    useEffect(() => {
        if (!dropdownOpen) return;
        const raf = requestAnimationFrame(updateDropdownCoords);
        window.addEventListener('resize', updateDropdownCoords);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('resize', updateDropdownCoords);
        };
    }, [dropdownOpen, isMaximized, selectedProducts.length]);

    // Close product dropdown on outside click (including portal dropdown)
    useEffect(() => {
        if (!dropdownOpen) return;
        const handleClickOutside = (e) => {
            const dropdownEl = document.getElementById('inv-trend-product-dropdown');
            if (
                pickerRef.current && !pickerRef.current.contains(e.target) &&
                (!dropdownEl || !dropdownEl.contains(e.target))
            ) {
                setDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [dropdownOpen]);

    // Scroll active item into view on keyboard navigation
    useEffect(() => {
        if (!dropdownOpen || !dropdownScrollRef.current) return;
        const items = dropdownScrollRef.current.querySelectorAll('.dropdown-item');
        const el = items[activeIndex];
        if (el) el.scrollIntoView({ block: 'nearest' });
    }, [activeIndex, dropdownOpen]);

    // Fetch chart data (either overall or parallel per selected product)
    const selectedIdsKey = selectedProducts.map(p => p.id).join(',');
    useEffect(() => {
        if (!isOpen) return;
        let cancelled = false;

        const fetchAllSeries = async () => {
            setLoading(true);
            try {
                const baseParams = {
                    start_date: dateRange.startDate,
                    end_date: dateRange.endDate,
                    brand: selectedBrand,
                    group_by: groupBy,
                };

                if (selectedProducts.length === 0) {
                    const res = await axios.get('/api/reports/inventory-chart', { params: baseParams });
                    if (!cancelled) {
                        setSeriesMap({ all: Array.isArray(res.data) ? res.data : [] });
                    }
                } else {
                    const responses = await Promise.all(
                        selectedProducts.map(p =>
                            axios.get('/api/reports/inventory-chart', {
                                params: { ...baseParams, product_id: p.id },
                            }).then(res => [String(p.id), Array.isArray(res.data) ? res.data : []])
                        )
                    );
                    if (!cancelled) {
                        setSeriesMap(Object.fromEntries(responses));
                    }
                }
            } catch (err) {
                console.error('Error fetching inventory trend chart', err);
                if (!cancelled) setSeriesMap({});
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        fetchAllSeries();
        return () => { cancelled = true; };
    }, [isOpen, dateRange.startDate, dateRange.endDate, selectedBrand, selectedIdsKey, groupBy]);

    const pickerOptions = useMemo(() => {
        const source = products.length > 0 ? products : inventoryReportData;
        const term = productSearch.trim().toLowerCase();
        const termNorm = removeAccents(term);
        return source
            .filter(p => {
                if (selectedBrand !== 'All' && p.brand && p.brand !== selectedBrand) return false;
                if (!term) return true;
                const name = (p.name || '').toLowerCase();
                const code = (p.code || '').toLowerCase();
                const ing = (p.active_ingredient || '').toLowerCase();
                return (
                    name.includes(term) ||
                    removeAccents(name).includes(termNorm) ||
                    code.includes(term) ||
                    (ing && (ing.includes(term) || removeAccents(ing).includes(termNorm)))
                );
            })
            .slice(0, 60);
    }, [products, inventoryReportData, productSearch, selectedBrand]);

    const handleToggleProductFromDropdown = (p) => {
        if (!p) {
            onChangeSelectedProducts?.([]);
            setProductSearch('');
            setDropdownOpen(false);
            inputRef.current?.blur();
            return;
        }
        const exists = selectedProducts.some(item => item.id === p.id);
        if (exists) {
            onChangeSelectedProducts?.(selectedProducts.filter(item => item.id !== p.id));
        } else {
            onChangeSelectedProducts?.([
                ...selectedProducts,
                {
                    id: p.id,
                    name: p.name,
                    code: p.code || '',
                    unit: p.unit || '',
                    currentStock: p.stock ?? p.currentStock ?? 0,
                },
            ]);
        }
        setProductSearch('');
        setActiveIndex(0);
        inputRef.current?.focus();
    };

    const handleRemoveProduct = (id) => {
        onChangeSelectedProducts?.(selectedProducts.filter(item => item.id !== id));
    };

    const handleSearchKeyDown = (e) => {
        if (!dropdownOpen) {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setDropdownOpen(true);
                setActiveIndex(0);
            }
            return;
        }
        const total = pickerOptions.length + 1;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex(prev => (prev + 1) % total);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex(prev => (prev - 1 + total) % total);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (activeIndex === 0) {
                handleToggleProductFromDropdown(null);
            } else {
                const prod = pickerOptions[activeIndex - 1];
                if (prod) handleToggleProductFromDropdown(prod);
            }
        } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            setDropdownOpen(false);
        }
    };

    const formatPeriodLabel = (dateStr) => {
        const parts = String(dateStr || '').split('-');
        if (groupBy === 'month' && parts.length >= 2) {
            return `T${parts[1]}/${parts[0]}`;
        }
        if (parts.length === 3) {
            return `${parts[2]}/${parts[1]}`;
        }
        return dateStr;
    };

    const chartConfig = useMemo(() => {
        // Collect unified sorted timeline across all active series
        const allDatesSet = new Set();
        Object.values(seriesMap).forEach(arr => {
            (arr || []).forEach(pt => {
                if (pt?.date) allDatesSet.add(pt.date);
            });
        });
        const sortedDates = Array.from(allDatesSet).sort();
        if (sortedDates.length === 0) return null;

        const labels = sortedDates.map(formatPeriodLabel);

        // Single product or All products -> themed 2-series Import (Primary) vs Export (Warm Terracotta)
        if (!isMultiMode) {
            const key = singleProduct ? String(singleProduct.id) : 'all';
            const rows = seriesMap[key] || [];
            const byDate = new Map(rows.map(r => [r.date, r]));
            const importSeries = sortedDates.map(d => {
                const pt = byDate.get(d);
                return pt ? (metric === 'qty' ? (pt.importQty || 0) : (pt.importVal || 0)) : 0;
            });
            const exportSeries = sortedDates.map(d => {
                const pt = byDate.get(d);
                return pt ? (metric === 'qty' ? (pt.exportQty || 0) : (pt.exportVal || 0)) : 0;
            });
            const unitLabel = metric === 'qty'
                ? (singleProduct?.unit ? ` (${singleProduct.unit})` : ' (SL)')
                : ' (VNĐ)';

            const importColor = chartTheme.importColor;
            const exportColor = chartTheme.exportColor;

            if (chartType === 'bar') {
                return {
                    labels,
                    datasets: [
                        {
                            label: `Nhập hàng${unitLabel}`,
                            data: importSeries,
                            backgroundColor: (ctx) => createVerticalGradient(ctx, importColor, 0.92, 0.45),
                            hoverBackgroundColor: importColor,
                            borderColor: importColor,
                            borderWidth: 0,
                            borderRadius: 8,
                            borderSkipped: false,
                            maxBarThickness: 30,
                            unitText: singleProduct?.unit || '',
                        },
                        {
                            label: `Xuất hàng${unitLabel}`,
                            data: exportSeries,
                            backgroundColor: (ctx) => createVerticalGradient(ctx, exportColor, 0.92, 0.45),
                            hoverBackgroundColor: exportColor,
                            borderColor: exportColor,
                            borderWidth: 0,
                            borderRadius: 8,
                            borderSkipped: false,
                            maxBarThickness: 30,
                            unitText: singleProduct?.unit || '',
                        },
                    ],
                };
            }

            return {
                labels,
                datasets: [
                    {
                        label: `Nhập hàng${unitLabel}`,
                        data: importSeries,
                        borderColor: importColor,
                        backgroundColor: (ctx) => createVerticalGradient(ctx, importColor, chartTheme.isDark ? 0.22 : 0.16, 0.01),
                        fill: true,
                        tension: 0.36,
                        borderWidth: 2.2,
                        pointRadius: (ctx) => (ctx?.parsed?.y === 0 ? 1.5 : 2.6),
                        pointHoverRadius: 5,
                        pointHitRadius: 12,
                        pointBackgroundColor: importColor,
                        pointBorderColor: chartTheme.pointBorder,
                        pointBorderWidth: 1.5,
                        pointHoverBorderWidth: 2,
                        unitText: singleProduct?.unit || '',
                    },
                    {
                        label: `Xuất hàng${unitLabel}`,
                        data: exportSeries,
                        borderColor: exportColor,
                        backgroundColor: (ctx) => createVerticalGradient(ctx, exportColor, chartTheme.isDark ? 0.20 : 0.14, 0.01),
                        fill: true,
                        tension: 0.36,
                        borderWidth: 2.2,
                        pointRadius: (ctx) => (ctx?.parsed?.y === 0 ? 1.5 : 2.6),
                        pointHoverRadius: 5,
                        pointHitRadius: 12,
                        pointBackgroundColor: exportColor,
                        pointBorderColor: chartTheme.pointBorder,
                        pointBorderWidth: 1.5,
                        pointHoverBorderWidth: 2,
                        unitText: singleProduct?.unit || '',
                    },
                ],
            };
        }

        // Multi-product comparison (2+ products)
        const datasets = [];
        selectedProducts.forEach((prod, idx) => {
            const palette = chartTheme.seriesPalette[idx % chartTheme.seriesPalette.length];
            const rows = seriesMap[String(prod.id)] || [];
            const byDate = new Map(rows.map(r => [r.date, r]));
            const shortName = prod.name.length > 26 ? `${prod.name.slice(0, 26)}…` : prod.name;

            const exportData = sortedDates.map(d => {
                const pt = byDate.get(d);
                return pt ? (metric === 'qty' ? (pt.exportQty || 0) : (pt.exportVal || 0)) : 0;
            });
            const importData = sortedDates.map(d => {
                const pt = byDate.get(d);
                return pt ? (metric === 'qty' ? (pt.importQty || 0) : (pt.importVal || 0)) : 0;
            });

            if (flowMode === 'both' || flowMode === 'export') {
                const label = flowMode === 'both' ? `${shortName} • Xuất` : `${shortName}`;
                if (chartType === 'bar') {
                    datasets.push({
                        label,
                        data: exportData,
                        backgroundColor: (ctx) => createVerticalGradient(ctx, palette.hex, 0.90, 0.45),
                        hoverBackgroundColor: palette.hex,
                        borderColor: palette.hex,
                        borderWidth: 0,
                        borderRadius: 7,
                        borderSkipped: false,
                        maxBarThickness: 26,
                        unitText: prod.unit || '',
                    });
                } else {
                    datasets.push({
                        label,
                        data: exportData,
                        borderColor: palette.hex,
                        backgroundColor: palette.bg,
                        fill: false,
                        tension: 0.36,
                        borderWidth: 2.2,
                        pointRadius: (ctx) => (ctx?.parsed?.y === 0 ? 1.5 : 2.5),
                        pointHoverRadius: 5,
                        pointHitRadius: 12,
                        pointBackgroundColor: palette.hex,
                        pointBorderColor: chartTheme.pointBorder,
                        pointBorderWidth: 1.5,
                        unitText: prod.unit || '',
                    });
                }
            }

            if (flowMode === 'both' || flowMode === 'import') {
                const label = flowMode === 'both' ? `${shortName} • Nhập` : `${shortName}`;
                if (chartType === 'bar') {
                    datasets.push({
                        label,
                        data: importData,
                        backgroundColor: flowMode === 'both' ? palette.barLight : (ctx) => createVerticalGradient(ctx, palette.hex, 0.90, 0.45),
                        hoverBackgroundColor: palette.hex,
                        borderColor: palette.hex,
                        borderWidth: flowMode === 'both' ? 1.5 : 0,
                        borderRadius: 7,
                        borderSkipped: false,
                        maxBarThickness: 26,
                        unitText: prod.unit || '',
                    });
                } else {
                    datasets.push({
                        label,
                        data: importData,
                        borderColor: palette.hex,
                        backgroundColor: palette.bg,
                        fill: false,
                        tension: 0.36,
                        borderWidth: flowMode === 'both' ? 1.9 : 2.2,
                        borderDash: flowMode === 'both' ? [5, 4] : [],
                        pointRadius: (ctx) => (ctx?.parsed?.y === 0 ? 1.4 : (flowMode === 'both' ? 2.2 : 2.5)),
                        pointHoverRadius: 5,
                        pointHitRadius: 12,
                        pointBackgroundColor: chartTheme.pointBorder,
                        pointBorderColor: palette.hex,
                        pointBorderWidth: 1.6,
                        unitText: prod.unit || '',
                    });
                }
            }
        });

        return { labels, datasets };
    }, [seriesMap, selectedProducts, isMultiMode, singleProduct, groupBy, metric, chartType, flowMode, chartTheme]);

    const chartOptions = useMemo(() => ({
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: 'index',
            intersect: false,
        },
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
                    padding: 16,
                },
            },
            tooltip: {
                enabled: false,
                external: createGlassTooltip({
                    id: 'inv-trend-glass-tooltip',
                    getHeader: ({ tooltip }) => ({
                        badge: groupBy === 'month' ? 'THEO THÁNG' : 'THEO NGÀY',
                        title: tooltip.dataPoints[0]?.label || '',
                    }),
                    getRows: ({ tooltip }) =>
                        tooltip.dataPoints.map((dp) => {
                            const val = dp.parsed?.y ?? 0;
                            const dsUnit = dp.dataset?.unitText || '';
                            const suffix = metric === 'val' ? ' ₫' : (dsUnit ? ` ${dsUnit}` : '');
                            const cleanLabel = isMultiMode
                                ? dp.dataset.label
                                : dp.dataset.label.split(' (')[0];
                            return {
                                label: cleanLabel,
                                value: `${formatNumber(Math.round(val * 100) / 100)}${suffix}`,
                                color: dp.dataset.borderColor || chartTheme.primary,
                                highlight: dp.datasetIndex === 0,
                            };
                        }),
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
                    padding: 8,
                    callback: (val) => metric === 'val' && val >= 1e6
                        ? `${(val / 1e6).toFixed(1)}M`
                        : formatNumber(val),
                },
            },
            x: {
                border: { display: false },
                grid: { display: false },
                ticks: {
                    font: { family: chartTheme.fontFamily, size: 10.5, weight: 'bold' },
                    color: chartTheme.tickColor,
                    padding: 6,
                },
            },
        },
    }), [metric, isMultiMode, groupBy, chartTheme]);

    const summaryStats = useMemo(() => {
        let totalImport = 0;
        let totalExport = 0;

        if (!isMultiMode) {
            const key = singleProduct ? String(singleProduct.id) : 'all';
            const rows = seriesMap[key] || [];
            rows.forEach((pt) => {
                totalImport += metric === 'qty' ? (Number(pt?.importQty) || 0) : (Number(pt?.importVal) || 0);
                totalExport += metric === 'qty' ? (Number(pt?.exportQty) || 0) : (Number(pt?.exportVal) || 0);
            });
        } else {
            selectedProducts.forEach((prod) => {
                const rows = seriesMap[String(prod.id)] || [];
                rows.forEach((pt) => {
                    totalImport += metric === 'qty' ? (Number(pt?.importQty) || 0) : (Number(pt?.importVal) || 0);
                    totalExport += metric === 'qty' ? (Number(pt?.exportQty) || 0) : (Number(pt?.exportVal) || 0);
                });
            });
        }

        let currentStock = 0;
        if (singleProduct) {
            const liveProd = products.find((p) => p.id === singleProduct.id);
            currentStock = Number(liveProd?.stock ?? singleProduct.stock ?? 0) || 0;
        } else if (selectedProducts.length >= 2) {
            selectedProducts.forEach((sp) => {
                const liveProd = products.find((p) => p.id === sp.id);
                currentStock += Number(liveProd?.stock ?? sp.stock ?? 0) || 0;
            });
        } else if (Array.isArray(inventoryReportData) && inventoryReportData.length > 0) {
            inventoryReportData.forEach((row) => {
                if (selectedBrand && selectedBrand !== 'All' && row.brand !== selectedBrand) return;
                currentStock += Number(row?.closing_stock ?? row?.stock ?? 0) || 0;
            });
        } else {
            products.forEach((p) => {
                if (selectedBrand && selectedBrand !== 'All' && p.brand !== selectedBrand) return;
                currentStock += Number(p?.stock ?? 0) || 0;
            });
        }

        const unit = singleProduct?.unit || '';
        const netFlow = totalImport - totalExport;
        return { totalImport, totalExport, currentStock, netFlow, unit };
    }, [seriesMap, isMultiMode, singleProduct, selectedProducts, products, inventoryReportData, selectedBrand, metric]);

    const periodSubtitle = useMemo(() => {
        if (filterMode === 'day') return `Ngày ${exactDate ? exactDate.split('-').reverse().join('/') : ''}`;
        if (filterMode === 'month') return `Tháng ${selectedMonth}/${selectedYear}`;
        if (filterMode === 'quarter') return `Quý ${selectedQuarter}/${selectedYear}`;
        if (filterMode === 'year') return `Năm ${selectedYear}`;
        if (filterMode === 'all') return 'Toàn bộ lịch sử';
        const s = customRange?.startDate ? customRange.startDate.split('-').reverse().join('/') : '';
        const e = customRange?.endDate ? customRange.endDate.split('-').reverse().join('/') : '';
        return s && e ? `${s} → ${e}` : 'Khoảng ngày tùy chọn';
    }, [filterMode, exactDate, selectedMonth, selectedQuarter, selectedYear, customRange]);

    return (
        <Portal>
            <AnimatePresence>
                {isOpen && (
                    <div className={cn(
                        'fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-md transition-all',
                        isMaximized ? 'p-2' : 'p-4'
                    )}>
                        <m.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0"
                            onClick={onClose}
                        />
                        <m.div
                            role="dialog"
                            initial={{ opacity: 0, scale: 0.96, y: 14 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96, y: 14 }}
                            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                            style={isGlassTheme ? {
                                ...glassStyle,
                                backdropFilter: glassStyle.backdropFilter || 'blur(24px)',
                                WebkitBackdropFilter: glassStyle.WebkitBackdropFilter || 'blur(24px)',
                            } : undefined}
                            className={cn(
                                'text-slate-900 dark:text-white flex flex-col relative z-20 border overflow-hidden transition-all duration-200',
                                isGlassTheme
                                    ? 'border-[#2d5016]/15 dark:border-emerald-400/20 shadow-[0_28px_70px_-15px_rgba(45,80,22,0.28)]'
                                    : 'bg-[#faf8f3] dark:bg-[#0d130e] border-[#8b6f47]/22 dark:border-white/10 shadow-[0_28px_70px_-15px_rgba(0,0,0,0.35)]',
                                isMaximized
                                    ? 'w-[98vw] h-[96vh] max-w-none rounded-2xl'
                                    : 'w-full max-w-6xl h-[88vh] rounded-[1.75rem]'
                            )}
                        >
                            {/* 1. Sleek Top Header Bar */}
                            <div className={cn(
                                'px-5 sm:px-6 py-3.5 border-b shrink-0 flex flex-wrap items-center justify-between gap-3',
                                isGlassTheme
                                    ? 'border-[#2d5016]/10 dark:border-white/10 bg-white/40 dark:bg-white/[0.03]'
                                    : 'border-[#8b6f47]/14 dark:border-white/10 bg-white/75 dark:bg-white/[0.02]'
                            )}>
                                {/* Left: Title + Live Scope Subtitle */}
                                <div className="flex items-center gap-3 min-w-0">
                                    <div
                                        className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border"
                                        style={{
                                            backgroundColor: colorToRgba(chartTheme.primary, chartTheme.isDark ? 0.16 : 0.10),
                                            borderColor: colorToRgba(chartTheme.primary, chartTheme.isDark ? 0.28 : 0.18),
                                            color: chartTheme.primary,
                                        }}
                                    >
                                        <Activity size={19} strokeWidth={2.3} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-[#f5f1e8] uppercase tracking-tight truncate">
                                                Biểu đồ Nhập - Xuất
                                            </h2>
                                            {isMultiMode && (
                                                <span
                                                    className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0"
                                                    style={{
                                                        backgroundColor: colorToRgba(chartTheme.primary, chartTheme.isDark ? 0.2 : 0.12),
                                                        color: chartTheme.primary,
                                                    }}
                                                >
                                                    So sánh {selectedProducts.length} SP
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] font-semibold text-[#8b6f47] dark:text-[#b8a993] truncate mt-0.5">
                                            {periodSubtitle}
                                            <span className="mx-1.5 opacity-45">•</span>
                                            {singleProduct
                                                ? singleProduct.name
                                                : selectedProducts.length >= 2
                                                    ? selectedProducts.map(p => p.name).join(', ')
                                                    : (selectedBrand && selectedBrand !== 'All' ? `Hãng: ${selectedBrand}` : 'Tất cả sản phẩm')}
                                        </p>
                                    </div>
                                </div>

                                {/* Right: Time Filter Pill + Window Actions */}
                                <div className="flex flex-wrap items-center gap-2">
                                    <div className={cn(
                                        'flex flex-wrap items-center gap-1 px-2.5 py-1 rounded-2xl border transition-colors',
                                        isGlassTheme
                                            ? 'bg-white/65 dark:bg-white/[0.06] border-[#2d5016]/12 dark:border-white/10'
                                            : 'bg-[#faf8f3] dark:bg-white/[0.05] border-[#8b6f47]/18 dark:border-white/10'
                                    )}>
                                        <div className="flex items-center gap-1.5 pl-0.5">
                                            <Calendar size={14} className="text-primary shrink-0" />
                                            <CustomSelect
                                                value={filterMode}
                                                onChange={(val) => setFilterMode(extractVal(val) || 'month')}
                                                options={FILTER_MODE_OPTIONS}
                                                className="min-w-[112px] bg-transparent border-none text-xs font-black text-primary"
                                            />
                                        </div>

                                        <div className="w-px h-4 bg-[#8b6f47]/20 dark:bg-white/15" />

                                        {filterMode === 'day' && (
                                            <CustomDatePicker
                                                value={exactDate}
                                                onChange={(val) => setExactDate(extractVal(val) || '')}
                                                className="w-[130px]"
                                                inputClassName="bg-transparent border-none shadow-none text-xs font-bold text-primary dark:text-white px-1.5 py-1"
                                            />
                                        )}

                                        {filterMode === 'month' && (
                                            <div className="flex items-center gap-1">
                                                <CustomSelect
                                                    value={String(selectedMonth)}
                                                    onChange={(val) => setSelectedMonth(String(extractVal(val)))}
                                                    options={monthOptions}
                                                    className="min-w-[92px] bg-transparent border-none text-xs font-bold"
                                                />
                                                <div className="w-px h-3.5 bg-[#8b6f47]/20 dark:bg-white/15" />
                                                <CustomSelect
                                                    value={String(selectedYear)}
                                                    onChange={(val) => setSelectedYear(parseInt(extractVal(val), 10) || new Date().getFullYear())}
                                                    options={yearOptions}
                                                    className="min-w-[86px] bg-transparent border-none text-xs font-bold"
                                                />
                                            </div>
                                        )}

                                        {filterMode === 'quarter' && (
                                            <div className="flex items-center gap-1">
                                                <CustomSelect
                                                    value={String(selectedQuarter)}
                                                    onChange={(val) => setSelectedQuarter(String(extractVal(val)))}
                                                    options={QUARTER_OPTIONS}
                                                    className="min-w-[128px] bg-transparent border-none text-xs font-bold"
                                                />
                                                <div className="w-px h-3.5 bg-[#8b6f47]/20 dark:bg-white/15" />
                                                <CustomSelect
                                                    value={String(selectedYear)}
                                                    onChange={(val) => setSelectedYear(parseInt(extractVal(val), 10) || new Date().getFullYear())}
                                                    options={yearOptions}
                                                    className="min-w-[86px] bg-transparent border-none text-xs font-bold"
                                                />
                                            </div>
                                        )}

                                        {filterMode === 'year' && (
                                            <CustomSelect
                                                value={String(selectedYear)}
                                                onChange={(val) => setSelectedYear(parseInt(extractVal(val), 10) || new Date().getFullYear())}
                                                options={yearOptions}
                                                className="min-w-[92px] bg-transparent border-none text-xs font-bold"
                                            />
                                        )}

                                        {filterMode === 'range' && (
                                            <div className="flex items-center gap-1">
                                                <CustomDatePicker
                                                    value={customRange.startDate}
                                                    onChange={(val) => setCustomRange(prev => ({ ...prev, startDate: extractVal(val) || '' }))}
                                                    className="w-[126px]"
                                                    inputClassName="bg-transparent border-none shadow-none text-xs font-bold text-primary dark:text-white px-1.5 py-1"
                                                />
                                                <span className="text-primary/50 font-bold text-xs">→</span>
                                                <CustomDatePicker
                                                    value={customRange.endDate}
                                                    onChange={(val) => setCustomRange(prev => ({ ...prev, endDate: extractVal(val) || '' }))}
                                                    className="w-[126px]"
                                                    inputClassName="bg-transparent border-none shadow-none text-xs font-bold text-primary dark:text-white px-1.5 py-1"
                                                />
                                            </div>
                                        )}

                                        {filterMode === 'all' && (
                                            <span className="px-2 py-1 text-xs font-black text-primary/80">
                                                Toàn bộ lịch sử
                                            </span>
                                        )}
                                    </div>

                                    {/* Grouped Window Action Controls */}
                                    <div className={cn(
                                        'inline-flex items-center gap-0.5 p-1 rounded-2xl border',
                                        isGlassTheme
                                            ? 'bg-white/60 dark:bg-white/[0.06] border-[#2d5016]/12 dark:border-white/10'
                                            : 'bg-[#faf8f3] dark:bg-white/[0.05] border-[#8b6f47]/18 dark:border-white/10'
                                    )}>
                                        <button
                                            type="button"
                                            onClick={() => setIsMaximized(v => !v)}
                                            className="p-1.5 rounded-xl text-[#7b6340] dark:text-[#b8a993] hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                                            title={isMaximized ? 'Thu nhỏ' : 'Phóng to toàn màn hình'}
                                        >
                                            {isMaximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={onClose}
                                            className="p-1.5 rounded-xl text-[#7b6340] dark:text-[#b8a993] hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                            title="Đóng (Esc)"
                                        >
                                            <X size={16} />
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* 2. Modal Body: Compact KPI Bento Strip + Unified Toolbar + Framed Chart Card */}
                            <div className="flex-1 min-h-0 flex flex-col gap-3 p-4 sm:p-5 overflow-hidden">
                                {/* Compact 3-Card KPI Strip */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0">
                                    {/* KPI 1: Nhập hàng */}
                                    <div
                                        className={cn(
                                            'rounded-2xl px-4 py-2.5 border flex items-center justify-between gap-3 transition-colors',
                                            isGlassTheme
                                                ? 'bg-white/55 dark:bg-white/[0.04] border-[#2d5016]/12 dark:border-white/10'
                                                : 'bg-white/85 dark:bg-white/[0.04] border-[#8b6f47]/15 dark:border-white/10'
                                        )}
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-[#b8a993]">
                                                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: chartTheme.importColor }} />
                                                <span>Tổng nhập trong kỳ</span>
                                            </div>
                                            <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
                                                <span className="text-lg sm:text-xl font-black tracking-tight" style={{ color: chartTheme.importColor }}>
                                                    {formatNumber(Math.round(summaryStats.totalImport * 100) / 100)}
                                                </span>
                                                <span className="text-[11px] font-bold text-[#8b6f47] dark:text-[#b8a993]">
                                                    {metric === 'val' ? '₫' : (summaryStats.unit || 'SL')}
                                                </span>
                                            </div>
                                        </div>
                                        <div
                                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                            style={{
                                                backgroundColor: colorToRgba(chartTheme.importColor, chartTheme.isDark ? 0.16 : 0.10),
                                                color: chartTheme.importColor,
                                            }}
                                        >
                                            <ArrowDownLeft size={17} strokeWidth={2.4} />
                                        </div>
                                    </div>

                                    {/* KPI 2: Xuất hàng */}
                                    <div
                                        className={cn(
                                            'rounded-2xl px-4 py-2.5 border flex items-center justify-between gap-3 transition-colors',
                                            isGlassTheme
                                                ? 'bg-white/55 dark:bg-white/[0.04] border-[#2d5016]/12 dark:border-white/10'
                                                : 'bg-white/85 dark:bg-white/[0.04] border-[#8b6f47]/15 dark:border-white/10'
                                        )}
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-[#b8a993]">
                                                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: chartTheme.exportColor }} />
                                                <span>Tổng xuất trong kỳ</span>
                                            </div>
                                            <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
                                                <span className="text-lg sm:text-xl font-black tracking-tight" style={{ color: chartTheme.exportColor }}>
                                                    {formatNumber(Math.round(summaryStats.totalExport * 100) / 100)}
                                                </span>
                                                <span className="text-[11px] font-bold text-[#8b6f47] dark:text-[#b8a993]">
                                                    {metric === 'val' ? '₫' : (summaryStats.unit || 'SL')}
                                                </span>
                                            </div>
                                        </div>
                                        <div
                                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                            style={{
                                                backgroundColor: colorToRgba(chartTheme.exportColor, chartTheme.isDark ? 0.16 : 0.10),
                                                color: chartTheme.exportColor,
                                            }}
                                        >
                                            <ArrowUpRight size={17} strokeWidth={2.4} />
                                        </div>
                                    </div>

                                    {/* KPI 3: Tồn kho hiện tại */}
                                    <div
                                        className={cn(
                                            'rounded-2xl px-4 py-2.5 border flex items-center justify-between gap-3 transition-colors',
                                            isGlassTheme
                                                ? 'bg-white/55 dark:bg-white/[0.04] border-[#2d5016]/12 dark:border-white/10'
                                                : 'bg-white/85 dark:bg-white/[0.04] border-[#8b6f47]/15 dark:border-white/10'
                                        )}
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-[#b8a993]">
                                                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: chartTheme.stockColor }} />
                                                <span>Tồn kho hiện tại</span>
                                            </div>
                                            <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
                                                <span className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-[#f5f1e8]">
                                                    {formatNumber(Math.round(summaryStats.currentStock * 100) / 100)}
                                                </span>
                                                <span className="text-[11px] font-bold text-[#8b6f47] dark:text-[#b8a993]">
                                                    {summaryStats.unit || 'SL'}
                                                </span>
                                                {summaryStats.netFlow !== 0 && (
                                                    <span
                                                        className="text-[10px] font-black px-1.5 py-0.5 rounded-md ml-0.5"
                                                        style={{
                                                            backgroundColor: colorToRgba(
                                                                summaryStats.netFlow > 0 ? chartTheme.importColor : chartTheme.exportColor,
                                                                chartTheme.isDark ? 0.16 : 0.10
                                                            ),
                                                            color: summaryStats.netFlow > 0 ? chartTheme.importColor : chartTheme.exportColor,
                                                        }}
                                                        title="Chênh lệch Nhập - Xuất trong kỳ"
                                                    >
                                                        {summaryStats.netFlow > 0 ? '+' : ''}
                                                        {formatNumber(Math.round(summaryStats.netFlow * 100) / 100)}
                                                        {metric === 'val' ? '₫' : ''}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <div
                                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                            style={{
                                                backgroundColor: colorToRgba(chartTheme.stockColor, chartTheme.isDark ? 0.16 : 0.11),
                                                color: chartTheme.stockColor,
                                            }}
                                        >
                                            <Package size={17} strokeWidth={2.2} />
                                        </div>
                                    </div>
                                </div>

                                {/* Unified Search + Selected Chips + Segmented Controls Toolbar */}
                                <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                                    {/* Left: Search Input + Inline Selected Product Chips */}
                                    <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                                        <div ref={pickerRef} className="relative w-full sm:w-[290px] lg:w-[320px] shrink-0">
                                            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary/70 pointer-events-none" />
                                            <input
                                                ref={inputRef}
                                                type="text"
                                                value={productSearch}
                                                onFocus={() => {
                                                    setDropdownOpen(true);
                                                    setActiveIndex(0);
                                                    requestAnimationFrame(updateDropdownCoords);
                                                }}
                                                onChange={(e) => {
                                                    setProductSearch(e.target.value);
                                                    setDropdownOpen(true);
                                                    setActiveIndex(0);
                                                }}
                                                onKeyDown={handleSearchKeyDown}
                                                placeholder={
                                                    selectedProducts.length === 0
                                                        ? 'Chọn sản phẩm để xem hoặc so sánh...'
                                                        : 'Thêm sản phẩm để so sánh...'
                                                }
                                                autoComplete="off"
                                                className={cn(
                                                    'w-full h-9 pl-9 pr-8 rounded-xl text-xs font-bold text-slate-800 dark:text-white placeholder:text-[#8b6f47]/65 dark:placeholder:text-[#b8a993]/55 outline-none focus:ring-2 focus:ring-primary/20 transition-all border',
                                                    isGlassTheme
                                                        ? 'bg-white/65 dark:bg-white/[0.06] border-[#2d5016]/14 dark:border-white/12 focus:bg-white/90 dark:focus:bg-white/[0.12]'
                                                        : 'bg-white dark:bg-white/[0.05] border-[#8b6f47]/18 dark:border-white/12'
                                                )}
                                            />
                                            {productSearch && (
                                                <button
                                                    type="button"
                                                    onClick={() => setProductSearch('')}
                                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
                                                >
                                                    <X size={13} />
                                                </button>
                                            )}

                                            {/* POS Resizable Frosted-Glass Dropdown */}
                                            <Portal>
                                                <AnimatePresence>
                                                    {dropdownOpen && dropdownCoords.top > 0 && (
                                                        <ResizableDropdownContainer
                                                            id="inv-trend-product-dropdown"
                                                            dropdownKey="inv-trend-product-dropdown"
                                                            storageKey="pos_product_dropdown_size"
                                                            coords={dropdownCoords}
                                                            defaultWidth={720}
                                                            defaultMaxHeight={440}
                                                            scrollRef={dropdownScrollRef}
                                                            itemCount={pickerOptions.length + 1}
                                                            style={{ zIndex: 250 }}
                                                        >
                                                            {/* Option 0: All Products */}
                                                            <div
                                                                onMouseEnter={() => setActiveIndex(0)}
                                                                onMouseDown={(e) => {
                                                                    e.preventDefault();
                                                                    handleToggleProductFromDropdown(null);
                                                                }}
                                                                className={cn(
                                                                    'dropdown-item flex items-center justify-between gap-3 cursor-pointer border-b border-[#8b6f47]/15 dark:border-white/10',
                                                                    activeIndex === 0 && 'active'
                                                                )}
                                                            >
                                                                <div className="flex items-center gap-2.5 min-w-0">
                                                                    <Layers size={16} className={activeIndex === 0 ? 'text-white shrink-0' : 'text-primary shrink-0'} />
                                                                    <span className={cn('text-sm font-black tracking-tight', activeIndex === 0 ? 'text-white' : 'text-primary dark:text-[#d4a574]')}>
                                                                        Tất cả sản phẩm (Tổng hợp)
                                                                    </span>
                                                                </div>
                                                                <span className={cn('text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md', activeIndex === 0 ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary')}>
                                                                    Tổng kho
                                                                </span>
                                                            </div>

                                                            {pickerOptions.length === 0 ? (
                                                                <div className="px-4 py-8 text-center text-xs font-bold text-slate-400">
                                                                    Không tìm thấy sản phẩm phù hợp
                                                                </div>
                                                            ) : (
                                                                pickerOptions.map((prod, idx) => {
                                                                    const isPicked = selectedIdsSet.has(prod.id);
                                                                    return (
                                                                        <div key={prod.id} className="relative">
                                                                            <ProductSearchItem
                                                                                product={prod}
                                                                                isActive={activeIndex === idx + 1}
                                                                                index={idx + 1}
                                                                                accountingEnabled={false}
                                                                                onHover={(i) => {
                                                                                    if (activeIndex !== i) setActiveIndex(i);
                                                                                }}
                                                                                onSelect={(selectedProd) => handleToggleProductFromDropdown(selectedProd)}
                                                                            />
                                                                            {isPicked && (
                                                                                <span className="pointer-events-none absolute right-3 top-2 px-1.5 py-0.5 rounded-full bg-primary text-white text-[9px] font-black uppercase tracking-wider shadow-xs">
                                                                                    Đang chọn ✓
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    );
                                                                })
                                                            )}
                                                        </ResizableDropdownContainer>
                                                    )}
                                                </AnimatePresence>
                                            </Portal>
                                        </div>

                                        {/* Inline Selected Product Chips */}
                                        {selectedProducts.length > 0 && (
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {selectedProducts.map((prod, idx) => {
                                                    const color = isMultiMode
                                                        ? chartTheme.seriesPalette[idx % chartTheme.seriesPalette.length].hex
                                                        : chartTheme.primary;
                                                    return (
                                                        <span
                                                            key={prod.id}
                                                            className={cn(
                                                                'inline-flex items-center gap-1.5 pl-2.5 pr-1.5 h-8 rounded-xl text-[11px] font-black text-slate-700 dark:text-slate-200 border',
                                                                isGlassTheme
                                                                    ? 'bg-white/65 dark:bg-white/[0.07] border-[#2d5016]/14 dark:border-white/12'
                                                                    : 'bg-white dark:bg-white/[0.06] border-[#8b6f47]/18 dark:border-white/12'
                                                            )}
                                                        >
                                                            <span
                                                                className="w-2 h-2 rounded-full shrink-0"
                                                                style={{ backgroundColor: color }}
                                                            />
                                                            <span className="max-w-[175px] truncate" title={prod.name}>
                                                                {prod.name}
                                                            </span>
                                                            {prod.unit && (
                                                                <span className="text-[10px] font-bold text-[#8b6f47] dark:text-[#b8a993]">
                                                                    ({prod.unit})
                                                                </span>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveProduct(prod.id)}
                                                                className="p-0.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                                                title="Bỏ sản phẩm này"
                                                            >
                                                                <X size={12} />
                                                            </button>
                                                        </span>
                                                    );
                                                })}
                                                {selectedProducts.length >= 2 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onChangeSelectedProducts?.([])}
                                                        className="px-2 h-8 rounded-xl text-[11px] font-bold text-[#8b6f47] hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                                    >
                                                        Xóa hết
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {/* Right: Segmented Toggles */}
                                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                        {isMultiMode && (
                                            <div className={cn(
                                                'inline-flex rounded-xl p-0.5 text-[11px] font-black border',
                                                isGlassTheme
                                                    ? 'bg-white/55 dark:bg-white/[0.06] border-[#2d5016]/12 dark:border-white/10'
                                                    : 'bg-[#ede6d8]/75 dark:bg-white/[0.06] border-[#8b6f47]/14 dark:border-white/10'
                                            )}>
                                                <button
                                                    type="button"
                                                    onClick={() => setFlowMode('both')}
                                                    className={cn('px-2.5 py-1.5 rounded-lg transition-all cursor-pointer', flowMode === 'both' ? 'bg-primary text-white shadow-xs' : 'text-[#7b6340] dark:text-[#b8a993] hover:text-primary')}
                                                    title="Nét liền = Xuất, Nét đứt = Nhập"
                                                >
                                                    Nhập & Xuất
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setFlowMode('export')}
                                                    style={flowMode === 'export' ? { backgroundColor: chartTheme.exportColor } : undefined}
                                                    className={cn('px-2.5 py-1.5 rounded-lg transition-all cursor-pointer', flowMode === 'export' ? 'text-white shadow-xs' : 'text-[#7b6340] dark:text-[#b8a993] hover:text-primary')}
                                                >
                                                    Chỉ Xuất
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setFlowMode('import')}
                                                    style={flowMode === 'import' ? { backgroundColor: chartTheme.importColor } : undefined}
                                                    className={cn('px-2.5 py-1.5 rounded-lg transition-all cursor-pointer', flowMode === 'import' ? 'text-white shadow-xs' : 'text-[#7b6f47] dark:text-[#b8a993] hover:text-primary')}
                                                >
                                                    Chỉ Nhập
                                                </button>
                                            </div>
                                        )}

                                        <div className={cn(
                                            'inline-flex rounded-xl p-0.5 text-[11px] font-black border',
                                            isGlassTheme
                                                ? 'bg-white/55 dark:bg-white/[0.06] border-[#2d5016]/12 dark:border-white/10'
                                                : 'bg-[#ede6d8]/75 dark:bg-white/[0.06] border-[#8b6f47]/14 dark:border-white/10'
                                        )}>
                                            <button
                                                type="button"
                                                onClick={() => setMetric('qty')}
                                                className={cn('px-3 py-1.5 rounded-lg transition-all cursor-pointer', metric === 'qty' ? 'bg-primary text-white shadow-xs' : 'text-[#7b6340] dark:text-[#b8a993] hover:text-primary')}
                                            >
                                                Số lượng
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setMetric('val')}
                                                className={cn('px-3 py-1.5 rounded-lg transition-all cursor-pointer', metric === 'val' ? 'bg-primary text-white shadow-xs' : 'text-[#7b6340] dark:text-[#b8a993] hover:text-primary')}
                                            >
                                                Giá trị
                                            </button>
                                        </div>

                                        <div className={cn(
                                            'inline-flex rounded-xl p-0.5 text-[11px] font-black border',
                                            isGlassTheme
                                                ? 'bg-white/55 dark:bg-white/[0.06] border-[#2d5016]/12 dark:border-white/10'
                                                : 'bg-[#ede6d8]/75 dark:bg-white/[0.06] border-[#8b6f47]/14 dark:border-white/10'
                                        )}>
                                            <button
                                                type="button"
                                                onClick={() => setChartType('line')}
                                                className={cn('px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer', chartType === 'line' ? 'bg-primary text-white shadow-xs' : 'text-[#7b6340] dark:text-[#b8a993] hover:text-primary')}
                                                title="Biểu đồ đường (xu hướng)"
                                            >
                                                <TrendingUp size={13} /> Đường
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setChartType('bar')}
                                                className={cn('px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer', chartType === 'bar' ? 'bg-primary text-white shadow-xs' : 'text-[#7b6340] dark:text-[#b8a993] hover:text-primary')}
                                                title="Biểu đồ cột"
                                            >
                                                <BarChart3 size={13} /> Cột
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* 3. Framed Chart Canvas Card */}
                                <div
                                    className={cn(
                                        'flex-1 w-full min-h-[280px] rounded-2xl border p-4 sm:p-5 relative flex flex-col',
                                        isGlassTheme
                                            ? 'bg-white/55 dark:bg-white/[0.03] border-[#2d5016]/12 dark:border-white/10'
                                            : 'bg-white/90 dark:bg-white/[0.03] border-[#8b6f47]/15 dark:border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]'
                                    )}
                                >
                                    {loading ? (
                                        <div className="flex flex-col items-center justify-center h-full gap-2.5">
                                            <div className="animate-spin rounded-full h-9 w-9 border-2 border-primary/20 border-t-primary"></div>
                                            <span className="text-[11px] font-bold text-[#8b6f47] dark:text-[#b8a993]">
                                                Đang tải dữ liệu biểu đồ...
                                            </span>
                                        </div>
                                    ) : chartConfig ? (
                                        <div className="flex-1 min-h-0 w-full relative">
                                            {chartType === 'bar'
                                                ? <Bar data={chartConfig} options={chartOptions} />
                                                : <Line data={chartConfig} options={chartOptions} />}
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center h-full text-[#8b6f47] dark:text-[#b8a993] gap-2 text-center px-4">
                                            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-1">
                                                <BarChart3 size={24} />
                                            </div>
                                            <p className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                                                Chưa có dữ liệu nhập / xuất trong khoảng thời gian này
                                            </p>
                                            <p className="text-[11px] opacity-80">
                                                Thử đổi khoảng thời gian (Theo Năm / Tất Cả) hoặc chọn sản phẩm khác
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>
        </Portal>
    );
}
