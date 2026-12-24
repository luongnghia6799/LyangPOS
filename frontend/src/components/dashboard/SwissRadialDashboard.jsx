import React, { useState, useEffect, useMemo, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lunar } from 'lunar-javascript';
import { Bar } from 'react-chartjs-2';
import {
    ShoppingCart,
    Truck,
    History,
    Package,
    Users,
    Wallet,
    Eye,
    EyeOff,
    Leaf,
    ArrowUpRight,
    Sun,
    Plus
} from 'lucide-react';
import { formatCurrency, formatNumber, cn } from '../../lib/utils';
import { createGlassTooltip } from '../../utils/chartGlassTooltip';
import { useChartTheme } from '../../utils/chartTheme';

// Precompute 60 precision Swiss watch bezel ticks (static geometry, 0 runtime cost)
const BEZEL_TICKS = Array.from({ length: 60 }, (_, i) => {
    const angle = (i * 6 - 90) * (Math.PI / 180);
    const isMajor = i % 5 === 0;
    const isQuarter = i % 15 === 0;
    const rOuter = 178;
    const rInner = isQuarter ? 160 : isMajor ? 166 : 171;
    return {
        i,
        isMajor,
        isQuarter,
        x1: 190 + Math.cos(angle) * rInner,
        y1: 190 + Math.sin(angle) * rInner,
        x2: 190 + Math.cos(angle) * rOuter,
        y2: 190 + Math.sin(angle) * rOuter,
    };
});

// 4 Cardinal Swiss Dial Numerals (00, 15, 30, 45)
const CARDINAL_MARKS = [
    { label: '00', x: 190, y: 150 },
    { label: '15', x: 342, y: 193 },
    { label: '30', x: 190, y: 236 },
    { label: '45', x: 38, y: 193 },
];

const SwissInstrumentOrb = memo(({
    weather,
    avatarSrc,
    shopName,
    stats,
    cashRatio,
    profitMarginNum,
    hideStats,
    isAdmin,
    onAvatarClick,
    onNewOrder,
}) => {
    const [now, setNow] = useState(() => new Date());
    const [dialMode, setDialMode] = useState('clock'); // 'clock' | 'revenue' | 'profit' | 'debt'

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = now.getSeconds();
    const secStr = String(seconds).padStart(2, '0');

    const dateStr = now.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' }).toUpperCase();
    const lunarStr = useMemo(() => {
        try {
            const l = Lunar.fromDate(now);
            return `ÂL ${l.getDay()}/${l.getMonth()}`;
        } catch {
            return '';
        }
    }, [now.getDate(), now.getMonth()]);

    // Live Swiss railway second marker + slender needle tip
    const secAngle = (seconds * 6 - 90) * (Math.PI / 180);
    const secDotX = 190 + Math.cos(secAngle) * 151;
    const secDotY = 190 + Math.sin(secAngle) * 151;
    const secTailX = 190 + Math.cos(secAngle) * 138;
    const secTailY = 190 + Math.sin(secAngle) * 138;

    // Live data arc ratio based on active dial mode
    const ringRadius = 136;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const activeRingRatio = useMemo(() => {
        if (dialMode === 'revenue') return Math.max(0.05, Math.min(1, cashRatio));
        if (dialMode === 'profit') return Math.max(0.05, Math.min(1, (profitMarginNum || 0) / 100));
        if (dialMode === 'debt') {
            const total = (stats?.customer_debt || 0) + (stats?.supplier_debt || 0);
            return total > 0 ? Math.max(0.08, Math.min(1, (stats?.customer_debt || 0) / total)) : 0.08;
        }
        // Clock mode: workday progress 06:00 -> 20:00
        const mins = now.getHours() * 60 + now.getMinutes();
        return Math.max(0.04, Math.min(1, (mins - 360) / (14 * 60)));
    }, [dialMode, cashRatio, profitMarginNum, stats?.customer_debt, stats?.supplier_debt, now]);

    const ringOffset = ringCircumference * (1 - activeRingRatio);
    const ringColor = dialMode === 'debt' ? '#fb7185' : '#86efac';

    const mask = (v) => (hideStats ? '••••••' : v);

    const dialModes = useMemo(
        () => ['clock', 'revenue', ...(isAdmin ? ['profit'] : []), 'debt'],
        [isAdmin]
    );

    const cycleDialMode = () => {
        setDialMode((prev) => {
            const idx = dialModes.indexOf(prev);
            return dialModes[(idx + 1) % dialModes.length];
        });
    };

    return (
        <div className="relative flex flex-col items-center justify-center w-full h-full min-h-0 select-none">
            {/* Subtle Swiss Editorial Blueprint Registration Marks — Click entire dial to cycle mode */}
            <div
                onClick={cycleDialMode}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        cycleDialMode();
                    }
                }}
                title="Bấm vào đồng hồ để đổi chế độ hiển thị"
                className="relative flex items-center justify-center max-h-full cursor-pointer group"
            >
                <span className="hidden sm:block absolute -top-1 -left-1 text-[10px] font-mono text-[var(--swiss-rule-strong)] leading-none">+</span>
                <span className="hidden sm:block absolute -top-1 -right-1 text-[10px] font-mono text-[var(--swiss-rule-strong)] leading-none">+</span>
                <span className="hidden sm:block absolute -bottom-1 -left-1 text-[10px] font-mono text-[var(--swiss-rule-strong)] leading-none">+</span>
                <span className="hidden sm:block absolute -bottom-1 -right-1 text-[10px] font-mono text-[var(--swiss-rule-strong)] leading-none">+</span>

                <svg
                    viewBox="0 0 380 380"
                    className="w-[min(410px,46vh)] h-[min(410px,46vh)] pointer-events-none"
                    aria-hidden="true"
                >
                    {/* Outer Tonal Ring */}
                    <circle
                        cx="190"
                        cy="190"
                        r="184"
                        fill="var(--swiss-surface-alt)"
                        stroke="var(--swiss-rule-strong)"
                        strokeWidth="1"
                    />

                    {/* 60 Precision Watch Bezel Ticks */}
                    {BEZEL_TICKS.map((t) => (
                        <line
                            key={t.i}
                            x1={t.x1}
                            y1={t.y1}
                            x2={t.x2}
                            y2={t.y2}
                            stroke={
                                t.isQuarter
                                    ? 'var(--primary-color, #2d5016)'
                                    : t.isMajor
                                        ? 'var(--swiss-muted)'
                                        : 'var(--swiss-rule-strong)'
                            }
                            strokeWidth={t.isQuarter ? 2.4 : t.isMajor ? 1.4 : 0.9}
                        />
                    ))}

                    {/* Seconds Precision Track */}
                    <circle
                        cx="190"
                        cy="190"
                        r="151"
                        fill="none"
                        stroke="var(--swiss-rule-strong)"
                        strokeWidth="0.75"
                        strokeDasharray="2 4"
                    />

                    {/* Iconic Swiss Railway Vermilion Second Pointer */}
                    <line
                        x1={secTailX}
                        y1={secTailY}
                        x2={secDotX}
                        y2={secDotY}
                        stroke="#dc2626"
                        strokeWidth="1.8"
                    />
                    <circle cx={secDotX} cy={secDotY} r="4.2" fill="#dc2626" />

                    {/* Deep Theme-Synced Chronometer Dial Face */}
                    <circle
                        cx="190"
                        cy="190"
                        r="142"
                        fill="var(--swiss-deep)"
                    />

                    {/* Live Data Progress Arc */}
                    <circle
                        cx="190"
                        cy="190"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth="4"
                    />
                    <circle
                        cx="190"
                        cy="190"
                        r={ringRadius}
                        fill="none"
                        stroke={dialMode === 'debt' ? '#fb7185' : 'var(--swiss-accent-light)'}
                        strokeWidth="4"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        transform="rotate(-90 190 190)"
                    />

                    {/* Fine concentric inner architectural rings */}
                    <circle
                        cx="190"
                        cy="190"
                        r="124"
                        fill="none"
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth="0.75"
                    />
                    <circle
                        cx="190"
                        cy="190"
                        r="94"
                        fill="none"
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="0.75"
                        strokeDasharray="2 6"
                    />
                </svg>

                {/* Interactive Center Dial Readout */}
                <div className="swiss-circle absolute w-[min(295px,33vh)] h-[min(295px,33vh)] flex flex-col items-center justify-center gap-2.5 px-5 text-center text-white">
                    {/* 12 O'Clock: Crest + Date */}
                    <div className="flex flex-col items-center gap-1.5">
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onAvatarClick?.();
                            }}
                            title="Đổi ảnh đại diện"
                            className="swiss-circle w-10 h-10 sm:w-11 sm:h-11 overflow-hidden border border-[var(--swiss-accent-light)]/50 bg-white/10 flex items-center justify-center cursor-pointer shrink-0 hover:border-white"
                        >
                            <img
                                src={avatarSrc || '/logo.png'}
                                alt={shopName || 'LyangPOS'}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = '/logo.png';
                                }}
                            />
                        </button>
                        <div className="text-[10px] font-black tracking-[0.14em] text-white/70 uppercase">
                            {dateStr} <span className="text-[var(--swiss-accent-light)] mx-0.5">•</span> {lunarStr}
                        </div>
                    </div>

                    {/* Center Dynamic Instrument Readout */}
                    <div className="flex flex-col items-center justify-center gap-1">
                        {dialMode === 'clock' && (
                            <>
                                <div className="flex items-baseline justify-center leading-none">
                                    <span className="text-[clamp(36px,6vh,62px)] font-black tracking-[-0.04em] text-white tabular-nums">
                                        {hours}
                                    </span>
                                    <span className="text-[clamp(28px,4.8vh,48px)] font-black text-[var(--swiss-accent-light)] mx-0.5 leading-none">
                                        :
                                    </span>
                                    <span className="text-[clamp(36px,6vh,62px)] font-black tracking-[-0.04em] text-white tabular-nums">
                                        {minutes}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1.5 text-[10.5px] font-black tracking-[0.1em] uppercase text-white/75">
                                    <span className="tabular-nums text-[var(--swiss-accent-light)]">{secStr}S</span>
                                    {weather && weather.temp !== undefined && (
                                        <>
                                            <span className="opacity-30">/</span>
                                            <span className="inline-flex items-center gap-1">
                                                <Sun size={11} className="text-[#fde047]" />
                                                <span className="tabular-nums">{Math.round(weather.temp)}°C</span>
                                                {(weather.city || weather.location) && (
                                                    <span className="truncate max-w-[96px] opacity-85">
                                                        {weather.city || weather.location}
                                                    </span>
                                                )}
                                            </span>
                                        </>
                                    )}
                                </div>
                            </>
                        )}

                        {dialMode === 'revenue' && (
                            <>
                                <span className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--swiss-accent-light)]">
                                    DOANH THU KỲ NÀY
                                </span>
                                <div className="text-[clamp(22px,3.2vh,32px)] font-black tracking-tight tabular-nums text-white leading-none">
                                    {mask(formatCurrency(stats?.revenue || 0))}
                                </div>
                                <span className="text-[10.5px] font-bold text-white/75 tabular-nums">
                                    TIỀN MẶT {hideStats ? '••%' : `${Math.round(cashRatio * 100)}%`}
                                </span>
                            </>
                        )}

                        {dialMode === 'profit' && (
                            <>
                                <span className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--swiss-accent-light)]">
                                    LỢI NHUẬN GỘP
                                </span>
                                <div className="text-[clamp(22px,3.2vh,32px)] font-black tracking-tight tabular-nums text-white leading-none">
                                    {mask(formatCurrency(stats?.profit || 0))}
                                </div>
                                <span className="text-[10.5px] font-bold text-white/75 tabular-nums">
                                    BIÊN LÃI {hideStats ? '••%' : `${profitMarginNum.toFixed(1)}%`}
                                </span>
                            </>
                        )}

                        {dialMode === 'debt' && (
                            <>
                                <span className="text-[10px] font-black uppercase tracking-[0.16em] text-[#fda4af]">
                                    CÔNG NỢ PHẢI THU
                                </span>
                                <div className="text-[clamp(22px,3.2vh,32px)] font-black tracking-tight tabular-nums text-white leading-none">
                                    {mask(formatCurrency(stats?.customer_debt || 0))}
                                </div>
                                <span className="text-[10.5px] font-bold text-white/75 tabular-nums">
                                    NỢ NCC {mask(formatCurrency(stats?.supplier_debt || 0))}
                                </span>
                            </>
                        )}
                    </div>

                    {/* Minimal mode indicator dots inside dial */}
                    <div className="flex items-center gap-1.5 pt-1">
                        {dialModes.map((m) => (
                            <span
                                key={m}
                                className={cn(
                                    'swiss-circle block w-1.5 h-1.5',
                                    dialMode === m
                                        ? (m === 'debt' ? 'bg-[#fda4af]' : 'bg-[var(--swiss-accent-light)]')
                                        : 'bg-white/25'
                                )}
                            />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
});

export default function SwissRadialDashboard({
    stats,
    shopInfo,
    avatarSrc,
    greetingTitle,
    greetingSubtitle,
    weather,
    isAdmin,
    hideStats,
    onToggleHideStats,
    timeRange,
    onChangeTimeRange,
    onOpenAvatarModal,
    onOpenGreetingModal,
    themeSwitcherNode,
}) {
    const navigate = useNavigate();
    const chartTheme = useChartTheme();

    const mask = (val) => (hideStats ? '••••••' : val);

    const profitMarginNum = useMemo(() => {
        if (!stats?.revenue || stats.revenue <= 0) return 0;
        return ((stats.profit || 0) / stats.revenue) * 100;
    }, [stats?.revenue, stats?.profit]);

    const cashRatio = useMemo(() => {
        const total = (stats?.cash_revenue || 0) + (stats?.debt_revenue || 0);
        if (total <= 0) return 1;
        return (stats?.cash_revenue || 0) / total;
    }, [stats?.cash_revenue, stats?.debt_revenue]);

    const cashPct = Math.round(cashRatio * 100);

    const chartData = useMemo(() => {
        const labels = stats?.chart?.labels || [];
        const revData = stats?.chart?.data || [];
        const profData = stats?.chart?.profit_data || [];
        const primary = chartTheme.primary || '#2d5016';
        const secondary = chartTheme.isDark ? chartTheme.leafGreen || '#166534' : chartTheme.gold || '#8fb384';

        const datasets = [
            {
                label: 'Doanh thu',
                data: hideStats ? labels.map(() => 0) : revData,
                backgroundColor: primary,
                borderRadius: 3,
                maxBarThickness: 26,
            },
        ];

        if (isAdmin && profData.length > 0) {
            datasets.push({
                label: 'Lợi nhuận',
                data: hideStats ? labels.map(() => 0) : profData,
                backgroundColor: secondary,
                borderRadius: 3,
                maxBarThickness: 26,
            });
        }

        return { labels, datasets };
    }, [stats?.chart, chartTheme, hideStats, isAdmin]);

    const chartOptions = useMemo(() => ({
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
            legend: {
                display: true,
                position: 'top',
                align: 'end',
                labels: {
                    boxWidth: 9,
                    boxHeight: 9,
                    color: chartTheme.tickColor,
                    font: { family: chartTheme.fontFamily, size: 10, weight: '800' },
                },
            },
            tooltip: {
                enabled: false,
                external: createGlassTooltip({
                    id: 'swiss-dashboard-chart-tooltip',
                    getHeader: (ctx) => ({
                        badge: 'THỐNG KÊ',
                        title: ctx.tooltip.title?.[0] || '',
                    }),
                    getRows: (ctx) =>
                        (ctx.tooltip.dataPoints || []).map((dp) => ({
                            label: dp.dataset.label,
                            value: hideStats ? '••••••' : formatCurrency(dp.parsed.y || 0),
                            color: dp.dataset.backgroundColor,
                            highlight: dp.datasetIndex === 0,
                        })),
                }),
            },
        },
        scales: {
            x: {
                grid: { display: false },
                ticks: {
                    color: chartTheme.tickColor,
                    font: { family: chartTheme.fontFamily, size: 10, weight: '700' },
                },
            },
            y: {
                grid: { color: chartTheme.gridColor },
                border: { display: false },
                ticks: {
                    color: chartTheme.tickColor,
                    font: { family: chartTheme.fontFamily, size: 10, weight: '700' },
                    callback: (v) =>
                        hideStats
                            ? '••'
                            : v >= 1000000
                                ? `${(v / 1000000).toFixed(1)}tr`
                                : v >= 1000
                                    ? `${Math.round(v / 1000)}k`
                                    : v,
                },
            },
        },
    }), [chartTheme, hideStats]);

    const quickLinks = [
        { num: '01', label: 'Bán hàng', sub: 'Mở quầy POS', path: '/pos', icon: ShoppingCart, primary: true },
        { num: '02', label: 'Nhập hàng', sub: 'Tạo phiếu kho', path: '/purchase', icon: Truck },
        { num: '03', label: 'Lịch sử đơn', sub: 'Tra cứu hóa đơn', path: '/history', icon: History },
        { num: '04', label: 'Sản phẩm', sub: 'Danh mục & giá', path: '/products', icon: Package },
        { num: '05', label: 'Đối tác', sub: 'Khách hàng & NCC', path: '/partners', icon: Users },
        { num: '06', label: 'Sổ quỹ', sub: 'Thu chi & công nợ', path: '/vouchers', icon: Wallet },
    ];

    const topDebtors = (stats?.customer_debt_list || []).slice(0, 3);

    return (
        <div className="h-full w-full max-w-[1600px] mx-auto px-4 sm:px-6 py-3 flex flex-col gap-3 overflow-hidden">
            {/* 1. EDITORIAL BROADSHEET MASTHEAD (Fixed height, theme-synced) */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b-2 border-[var(--swiss-deep)]">
                <div className="min-w-0 flex items-center gap-2">
                    <span className="h-8 inline-flex items-center gap-1.5 px-3 bg-[var(--swiss-deep)] text-white text-[10.5px] font-black uppercase tracking-[0.14em]" style={{ borderRadius: '4px' }}>
                        <Leaf size={12} />
                        <span>{shopInfo?.shop_name || 'LyangPOS'}</span>
                    </span>
                </div>

                {/* Right Controls (uniform 32px height, unified border & radius) */}
                <div className="flex flex-wrap items-center gap-2">
                    <div
                        style={{ borderRadius: '4px' }}
                        className="h-8 inline-flex items-stretch bg-[var(--swiss-surface-alt)] border border-[var(--swiss-rule-strong)] p-[2px]"
                    >
                        {[
                            { id: 'today', label: 'Hôm nay' },
                            { id: 'month', label: 'Tháng' },
                            { id: 'year', label: 'Năm' },
                        ].map((r) => (
                            <button
                                key={r.id}
                                type="button"
                                onClick={() => onChangeTimeRange?.(r.id)}
                                style={{ borderRadius: '2px' }}
                                className={cn(
                                    'h-full px-2.5 inline-flex items-center justify-center text-[10px] font-black uppercase tracking-[0.1em] leading-none cursor-pointer',
                                    timeRange === r.id
                                        ? 'bg-[var(--swiss-deep)] text-white'
                                        : 'text-[var(--swiss-muted)]'
                                )}
                            >
                                {r.label}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={onToggleHideStats}
                        title={hideStats ? 'Hiện số liệu' : 'Ẩn số liệu'}
                        style={{ borderRadius: '4px' }}
                        className="w-8 h-8 inline-flex items-center justify-center bg-[var(--swiss-surface-alt)] border border-[var(--swiss-rule-strong)] text-[var(--swiss-ink)] cursor-pointer"
                    >
                        {hideStats ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>

                    {themeSwitcherNode}
                </div>
            </div>

            {/* 2. RADIAL INSTRUMENT STAGE — FLEX HEIGHT, ZERO SCROLL */}
            <div className="flex-[1.2] min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
                {/* LEFT WING */}
                <div className="lg:col-span-4 flex flex-col gap-3 min-h-0 h-full">
                    {/* Block 01: FULL SOLID THEME-SYNCED HERO BLOCK */}
                    <div
                        onClick={() => navigate('/summary')}
                        className="flex-1 min-h-0 p-4 sm:p-5 bg-[var(--swiss-deep)] text-white cursor-pointer flex flex-col justify-between border border-[var(--swiss-deep)]"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-black uppercase tracking-[0.16em] text-[var(--swiss-accent-light)]">
                                01 — DOANH THU
                            </span>
                            <ArrowUpRight size={17} className="text-[var(--swiss-accent-light)]" />
                        </div>

                        <div className="text-[clamp(28px,4.5vh,48px)] font-black tabular-nums tracking-[-0.03em] leading-none text-white">
                            {mask(formatCurrency(stats?.revenue || 0))}
                        </div>

                        <div className="flex flex-col gap-1.5 pt-2.5 border-t border-white/15">
                            <div className="w-full h-2 bg-white/15 overflow-hidden flex">
                                <div
                                    style={{ width: `${hideStats ? 100 : cashPct}%` }}
                                    className="h-full bg-[var(--swiss-accent-light)]"
                                />
                            </div>
                            <div className="flex items-center justify-between text-[12px]">
                                <span className="text-white/80 font-bold">
                                    TIỀN MẶT <strong className="text-white tabular-nums ml-1">{mask(formatCurrency(stats?.cash_revenue || 0))}</strong>
                                </span>
                                <span className="text-white/80 font-bold">
                                    NỢ <strong className="text-[#fda4af] tabular-nums ml-1">{mask(formatCurrency(stats?.debt_revenue || 0))}</strong>
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Block 02: OPEN EDITORIAL DEBT LEDGER */}
                    <div
                        onClick={() => navigate('/partners')}
                        className="flex-1 min-h-0 p-4 sm:p-5 bg-[var(--swiss-surface-alt)] border border-[var(--swiss-rule-strong)] cursor-pointer flex flex-col justify-between overflow-hidden"
                    >
                        <div className="flex items-center justify-between pb-1.5 border-b border-[var(--swiss-rule-strong)]/50">
                            <span className="text-[11px] font-black uppercase tracking-[0.16em] text-[var(--swiss-muted)]">
                                02 — CÔNG NỢ PHẢI THU
                            </span>
                            <ArrowUpRight size={15} className="text-[var(--swiss-muted)]" />
                        </div>

                        <div className="text-[clamp(26px,4vh,42px)] font-black tabular-nums tracking-tight text-rose-700 dark:text-rose-400 leading-none">
                            {mask(formatCurrency(stats?.customer_debt || 0))}
                        </div>

                        <div className="flex flex-col gap-1.5 overflow-hidden">
                            {topDebtors.length > 0 ? (
                                topDebtors.slice(0, 2).map((d, idx) => (
                                    <div key={d.id || idx} className="flex items-baseline gap-2 text-[12.5px]">
                                        <span className="font-black text-[var(--swiss-ink)] truncate max-w-[55%]">
                                            {d.name}
                                        </span>
                                        <span className="flex-1 border-b border-dotted border-[var(--swiss-rule-strong)]" />
                                        <span className="font-black tabular-nums text-rose-700 dark:text-rose-400 shrink-0">
                                            {mask(formatCurrency(Math.abs(d.balance ?? d.debt ?? 0)))}
                                        </span>
                                    </div>
                                ))
                            ) : (
                                <span className="text-[12px] font-bold text-[var(--swiss-muted)]">
                                    Sổ công nợ sạch — chưa có khách nợ
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* CENTER STAGE: INTERACTIVE SWISS INSTRUMENT ORB */}
                <div className="lg:col-span-4 flex items-center justify-center min-h-0 h-full">
                    <SwissInstrumentOrb
                        weather={weather}
                        avatarSrc={avatarSrc}
                        shopName={shopInfo?.shop_name}
                        stats={stats}
                        cashRatio={cashRatio}
                        profitMarginNum={profitMarginNum}
                        hideStats={hideStats}
                        isAdmin={isAdmin}
                        onAvatarClick={onOpenAvatarModal}
                        onNewOrder={() => navigate('/pos')}
                    />
                </div>

                {/* RIGHT WING */}
                <div className="lg:col-span-4 flex flex-col gap-3 min-h-0 h-full">
                    {/* Block 03: TONAL THEME-SYNCED PROFIT BLOCK */}
                    <div
                        onClick={() => navigate(isAdmin ? '/reports' : '/history')}
                        className="flex-1 min-h-0 p-4 sm:p-5 bg-[var(--swiss-surface-mid)] border border-[var(--swiss-rule-strong)] cursor-pointer flex flex-col justify-between"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-black uppercase tracking-[0.16em] text-[var(--swiss-deep)] dark:text-[var(--swiss-accent-light)]">
                                {isAdmin ? '03 — LỢI NHUẬN GỘP' : '03 — TRẠNG THÁI BÁN HÀNG'}
                            </span>
                            {isAdmin && (
                                <span className="px-2.5 py-0.5 bg-[var(--swiss-deep)] text-white text-[11.5px] font-black tabular-nums">
                                    {hideStats ? '••%' : `${profitMarginNum.toFixed(1)}%`}
                                </span>
                            )}
                        </div>

                        <div className="text-[clamp(28px,4.4vh,46px)] font-black tabular-nums tracking-[-0.03em] text-[var(--swiss-deep)] dark:text-[var(--swiss-accent-light)] leading-none">
                            {isAdmin ? mask(formatCurrency(stats?.profit || 0)) : 'SẴN SÀNG'}
                        </div>

                        <div className="pt-2.5 border-t border-[var(--swiss-rule-strong)]/50 flex items-center justify-between text-[12.5px]">
                            <span className="font-black uppercase tracking-wider text-[11px] text-[var(--swiss-muted)]">
                                Nợ nhà cung cấp
                            </span>
                            <span className="font-black tabular-nums text-[var(--swiss-ink)]">
                                {mask(formatCurrency(stats?.supplier_debt || 0))}
                            </span>
                        </div>
                    </div>

                    {/* Block 04: OPEN 3-COLUMN ARCHITECTURAL INVENTORY TELEMETRY */}
                    <div
                        onClick={() => navigate('/inventory')}
                        className="flex-1 min-h-0 p-4 sm:p-5 bg-[var(--swiss-surface-alt)] border border-[var(--swiss-rule-strong)] cursor-pointer flex flex-col justify-between"
                    >
                        <div className="flex items-center justify-between pb-1.5 border-b border-[var(--swiss-rule-strong)]/50">
                            <span className="text-[11px] font-black uppercase tracking-[0.16em] text-[var(--swiss-muted)]">
                                04 — KHO & CẢNH BÁO
                            </span>
                            <ArrowUpRight size={15} className="text-[var(--swiss-muted)]" />
                        </div>

                        <div className="grid grid-cols-3 divide-x divide-[var(--swiss-rule-strong)]/60">
                            <div className="pr-3 flex flex-col">
                                <span className="text-[10.5px] font-black uppercase tracking-[0.12em] text-[var(--swiss-muted)]">
                                    Sắp hết
                                </span>
                                <span className="text-[clamp(28px,4.4vh,46px)] font-black tabular-nums text-amber-700 dark:text-amber-400 mt-1 leading-none">
                                    {formatNumber(stats?.low_stock || 0)}
                                </span>
                            </div>
                            <div className="px-3 flex flex-col">
                                <span className="text-[10.5px] font-black uppercase tracking-[0.12em] text-[var(--swiss-muted)]">
                                    Cận hạn
                                </span>
                                <span className="text-[clamp(28px,4.4vh,46px)] font-black tabular-nums text-orange-700 dark:text-orange-400 mt-1 leading-none">
                                    {formatNumber(stats?.expiry?.near || 0)}
                                </span>
                            </div>
                            <div className="pl-3 flex flex-col">
                                <span className="text-[10.5px] font-black uppercase tracking-[0.12em] text-[var(--swiss-muted)]">
                                    Hết hạn
                                </span>
                                <span className="text-[clamp(28px,4.4vh,46px)] font-black tabular-nums text-rose-700 dark:text-rose-400 mt-1 leading-none">
                                    {formatNumber(stats?.expiry?.expired || 0)}
                                </span>
                            </div>
                        </div>

                        <div className="text-[11px] font-black uppercase tracking-[0.12em] text-[var(--swiss-deep)] dark:text-[var(--swiss-accent-light)]">
                            Mở kiểm kho & tồn thực tế →
                        </div>
                    </div>
                </div>
            </div>

            {/* 3. BOTTOM BROADSHEET BAND — FLEX HEIGHT, THEME-SYNCED */}
            <div className="flex-[0.85] min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5 pt-3 border-t-2 border-[var(--swiss-deep)]">
                {/* Open-Canvas Chart directly on Tonal Paper (flex-1 min-h-0) */}
                <div className="lg:col-span-7 flex flex-col gap-2 min-h-0 h-full">
                    <div className="shrink-0 flex items-center justify-between pb-1.5 border-b border-[var(--swiss-rule-strong)]/60">
                        <span className="text-[11px] font-black uppercase tracking-[0.16em] text-[var(--swiss-deep)] dark:text-[var(--swiss-accent-light)]">
                            BIỂU ĐỒ DOANH THU & LỢI NHUẬN
                        </span>
                        <button
                            type="button"
                            onClick={() => navigate('/reports')}
                            className="text-[10.5px] font-black uppercase tracking-[0.14em] text-[var(--swiss-muted)] hover:text-[var(--swiss-deep)] cursor-pointer inline-flex items-center gap-1"
                        >
                            <span>Báo cáo chi tiết</span>
                            <ArrowUpRight size={13} />
                        </button>
                    </div>
                    <div className="flex-1 min-h-0 w-full relative">
                        <Bar data={chartData} options={chartOptions} />
                    </div>
                </div>

                {/* Compact 2x3 Swiss Index Quick Launch (fits 100% height at any zoom) */}
                <div className="lg:col-span-5 flex flex-col gap-2 min-h-0 h-full">
                    <div className="shrink-0 pb-1.5 border-b border-[var(--swiss-rule-strong)]/60">
                        <span className="text-[11px] font-black uppercase tracking-[0.16em] text-[var(--swiss-deep)] dark:text-[var(--swiss-accent-light)]">
                            MỤC LỤC NHANH
                        </span>
                    </div>
                    <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-3 gap-2">
                        {quickLinks.map((item) => {
                            const Icon = item.icon;
                            return (
                                <button
                                    key={item.path}
                                    type="button"
                                    onClick={() => navigate(item.path)}
                                    className={cn(
                                        'px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer text-left border min-h-0',
                                        item.primary
                                            ? 'bg-[var(--swiss-deep)] border-[var(--swiss-deep)] text-white'
                                            : 'bg-[var(--swiss-surface-alt)] border-[var(--swiss-rule-strong)]/70 text-[var(--swiss-ink)]'
                                    )}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span
                                            className={cn(
                                                'text-[11px] font-black tabular-nums shrink-0',
                                                item.primary ? 'text-[var(--swiss-accent-light)]' : 'text-[var(--swiss-muted)]'
                                            )}
                                        >
                                            {item.num}
                                        </span>
                                        <Icon size={16} strokeWidth={2.4} className="shrink-0" />
                                        <div className="min-w-0">
                                            <div className="text-[12.5px] font-black uppercase tracking-wider truncate leading-tight">
                                                {item.label}
                                            </div>
                                            <div
                                                className={cn(
                                                    'text-[9.5px] font-semibold truncate leading-tight',
                                                    item.primary ? 'text-white/75' : 'text-[var(--swiss-muted)]'
                                                )}
                                            >
                                                {item.sub}
                                            </div>
                                        </div>
                                    </div>
                                    <ArrowUpRight size={13} className="shrink-0 opacity-75" />
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
