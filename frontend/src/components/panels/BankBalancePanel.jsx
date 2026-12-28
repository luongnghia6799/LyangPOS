import React, { useState, useEffect, useMemo, useCallback } from 'react';
import axios from 'axios';
import {
    Landmark, Search, ArrowDownLeft, ArrowUpRight,
    Trash2, RefreshCw, Wallet, X, Loader2
} from 'lucide-react';
import { formatCurrency, formatNumber, formatDate, cn, removeAccents } from '../../lib/utils';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const getLocalTodayStr = () => {
    const d = new Date();
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${mo}-${day}`;
};

const getOffsetDateStr = (offsetDays) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${mo}-${day}`;
};

const formatLogTimeParts = (createdAt) => {
    if (!createdAt) return { time: '--:--', date: '' };
    const clean = String(createdAt).replace('T', ' ');
    const [datePart, timePart] = clean.split(' ');
    if (datePart && timePart) {
        const [y, mo, d] = datePart.split('-');
        return {
            time: timePart.slice(0, 8),
            date: d && mo && y ? `${d}/${mo}/${y}` : datePart,
        };
    }
    return { time: formatDate(createdAt), date: '' };
};

export default function BankBalancePanel({
    selectedAccount = null,
    externalDateFilter = null, // { year, month, day } from CashVoucher; if null, renders own date preset bar
    compact = false,
    onNotifyToast,
    onLogsSummaryChange,
}) {
    const isGlassTheme = useGlassTheme();
    const cardGlass = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });

    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [datePreset, setDatePreset] = useState('today'); // 'today' | 'yesterday' | '7days' | 'month' | 'all' | 'custom'
    const [customDate, setCustomDate] = useState(getLocalTodayStr());
    const [directionFilter, setDirectionFilter] = useState('ALL'); // 'ALL' | 'IN' | 'OUT'
    const [hideTest, setHideTest] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [page, setPage] = useState(1);
    const pageSize = compact ? 12 : 15;

    const buildQueryParams = useCallback(() => {
        const params = { limit: 500 };
        if (externalDateFilter) {
            if (externalDateFilter.year) params.year = externalDateFilter.year;
            if (externalDateFilter.month) params.month = externalDateFilter.month;
            if (externalDateFilter.day) params.day = externalDateFilter.day;
            return params;
        }
        if (datePreset === 'today') {
            params.date = getLocalTodayStr();
        } else if (datePreset === 'yesterday') {
            params.date = getOffsetDateStr(-1);
        } else if (datePreset === '7days') {
            params.start_date = getOffsetDateStr(-6);
            params.end_date = getLocalTodayStr();
        } else if (datePreset === 'month') {
            const now = new Date();
            params.year = now.getFullYear();
            params.month = now.getMonth() + 1;
        } else if (datePreset === 'custom' && customDate) {
            params.date = customDate;
        }
        return params;
    }, [externalDateFilter, datePreset, customDate]);

    const fetchLogs = useCallback(async (silent = false) => {
        if (!silent) setLoading(true);
        try {
            const res = await axios.get('/api/bank-notify/logs', { params: buildQueryParams() });
            setLogs(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error('Fetch bank notify logs failed:', err);
            setLogs([]);
        } finally {
            if (!silent) setLoading(false);
        }
    }, [buildQueryParams]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    useEffect(() => {
        setPage(1);
    }, [directionFilter, hideTest, searchTerm, datePreset, customDate, externalDateFilter, selectedAccount]);

    // Real-time WebSocket updates when new bank transfer arrives
    useEffect(() => {
        const onBankNotify = () => {
            fetchLogs(true);
        };
        window.addEventListener('pos_bank_notify', onBankNotify);
        return () => window.removeEventListener('pos_bank_notify', onBankNotify);
    }, [fetchLogs]);

    const accountFilteredLogs = useMemo(() => {
        if (!selectedAccount) return logs;
        const selAccDigits = selectedAccount.account_number
            ? String(selectedAccount.account_number).replace(/[^0-9a-zA-Z]/g, '')
            : '';
        const selBankNorm = selectedAccount.bank_name
            ? removeAccents(String(selectedAccount.bank_name).toLowerCase()).replace(/[^a-z0-9]/g, '')
            : '';

        return logs.filter((l) => {
            const logAccDigits = l.account_number ? String(l.account_number).replace(/[^0-9]/g, '') : '';
            if (logAccDigits && selAccDigits) {
                return selAccDigits === logAccDigits
                    || (logAccDigits.length >= 4 && selAccDigits.endsWith(logAccDigits));
            }
            if (selBankNorm) {
                const logBankNorm = removeAccents(String(l.bank_name || '').toLowerCase()).replace(/[^a-z0-9]/g, '');
                return Boolean(logBankNorm && (logBankNorm.includes(selBankNorm) || selBankNorm.includes(logBankNorm)));
            }
            return true;
        });
    }, [logs, selectedAccount]);

    const filteredLogs = useMemo(() => {
        const q = removeAccents(String(searchTerm || '').trim().toLowerCase());
        return accountFilteredLogs.filter((l) => {
            if (hideTest && l.is_test) return false;
            if (directionFilter !== 'ALL' && l.direction !== directionFilter) return false;
            if (!q) return true;
            const hay = removeAccents(
                `${l.bank_name || ''} ${l.account_number || ''} ${l.content || ''} ${l.raw_text || ''} ${l.amount || ''}`.toLowerCase()
            );
            return hay.includes(q);
        });
    }, [accountFilteredLogs, hideTest, directionFilter, searchTerm]);

    const summary = useMemo(() => {
        const realLogs = accountFilteredLogs.filter((l) => !l.is_test);
        const inLogs = realLogs.filter((l) => l.direction !== 'OUT');
        const outLogs = realLogs.filter((l) => l.direction === 'OUT');
        const totalIn = inLogs.reduce((s, l) => s + (Number(l.amount) || 0), 0);
        const totalOut = outLogs.reduce((s, l) => s + (Number(l.amount) || 0), 0);
        const latestBalLog = realLogs.find((l) => l.balance_after !== null && l.balance_after !== undefined);
        return {
            totalIn,
            totalOut,
            countIn: inLogs.length,
            countOut: outLogs.length,
            latestBalance: latestBalLog ? Number(latestBalLog.balance_after) : null,
            latestBalanceBank: latestBalLog?.bank_name || '',
            latestBalanceAt: latestBalLog?.created_at || '',
        };
    }, [accountFilteredLogs]);

    useEffect(() => {
        if (onLogsSummaryChange) {
            onLogsSummaryChange(summary);
        }
    }, [summary, onLogsSummaryChange]);

    const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
    const paginatedLogs = useMemo(() => {
        const start = (page - 1) * pageSize;
        return filteredLogs.slice(start, start + pageSize);
    }, [filteredLogs, page, pageSize]);

    const handleDeleteLog = async (id) => {
        try {
            await axios.delete(`/api/bank-notify/logs/${id}`);
            setLogs((prev) => prev.filter((item) => item.id !== id));
            onNotifyToast?.({ message: 'Đã xóa bản ghi biến động', type: 'success' });
        } catch {
            onNotifyToast?.({ message: 'Lỗi khi xóa bản ghi', type: 'error' });
        }
    };

    return (
        <div className="space-y-3.5 w-full">
            {/* 3-Column KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div
                    style={isGlassTheme ? cardGlass : undefined}
                    className={cn(
                        'rounded-2xl px-4 py-3 border flex items-center justify-between gap-2 transition-all',
                        !isGlassTheme && 'bg-gradient-to-br from-emerald-500/[0.09] via-white/80 to-white/60 dark:from-emerald-500/[0.15] dark:via-slate-900/70 dark:to-slate-900/50 border-emerald-500/20'
                    )}
                >
                    <div className="min-w-0">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block">
                            Tổng tiền vào (+)
                        </span>
                        <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 truncate">
                            +{formatCurrency(summary.totalIn)}
                        </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-black tabular-nums shrink-0">
                        {summary.countIn} GD
                    </span>
                </div>

                <div
                    style={isGlassTheme ? cardGlass : undefined}
                    className={cn(
                        'rounded-2xl px-4 py-3 border flex items-center justify-between gap-2 transition-all',
                        !isGlassTheme && 'bg-gradient-to-br from-rose-500/[0.08] via-white/80 to-white/60 dark:from-rose-500/[0.14] dark:via-slate-900/70 dark:to-slate-900/50 border-rose-500/20'
                    )}
                >
                    <div className="min-w-0">
                        <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
                            Tổng tiền ra (-)
                        </span>
                        <div className="text-lg font-black text-rose-600 dark:text-rose-400 tabular-nums mt-0.5 truncate">
                            {summary.totalOut > 0 ? `-${formatCurrency(summary.totalOut)}` : '0 đ'}
                        </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-black tabular-nums shrink-0">
                        {summary.countOut} GD
                    </span>
                </div>

                <div
                    style={isGlassTheme ? cardGlass : undefined}
                    className={cn(
                        'rounded-2xl px-4 py-3 border flex items-center justify-between gap-2 transition-all',
                        !isGlassTheme && 'bg-gradient-to-br from-primary/[0.09] via-white/80 to-white/60 dark:from-primary/[0.16] dark:via-slate-900/70 dark:to-slate-900/50 border-primary/20'
                    )}
                >
                    <div className="min-w-0">
                        <span className="text-[10px] font-black uppercase tracking-wider text-primary dark:text-emerald-300 flex items-center gap-1">
                            <Wallet size={11} /> Số dư cuối mới nhất
                        </span>
                        <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5 truncate">
                            {summary.latestBalance !== null ? formatCurrency(summary.latestBalance) : 'Chưa có'}
                        </div>
                    </div>
                    {summary.latestBalanceBank && (
                        <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary dark:text-emerald-300 text-[9px] font-black uppercase shrink-0">
                            {summary.latestBalanceBank}
                        </span>
                    )}
                </div>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                    {!externalDateFilter && (
                        <div
                            style={isGlassTheme ? cardGlass : undefined}
                            className="flex items-center p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-border gap-0.5"
                        >
                            {[
                                { id: 'today', label: 'Hôm nay' },
                                { id: 'yesterday', label: 'Hôm qua' },
                                { id: '7days', label: '7 ngày' },
                                { id: 'month', label: 'Tháng này' },
                                { id: 'all', label: 'Tất cả' },
                            ].map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => setDatePreset(p.id)}
                                    className={cn(
                                        'px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer',
                                        datePreset === p.id
                                            ? 'bg-primary text-white shadow-xs'
                                            : 'text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5'
                                    )}
                                >
                                    {p.label}
                                </button>
                            ))}
                            <input
                                type="date"
                                value={customDate}
                                onChange={(e) => {
                                    setCustomDate(e.target.value);
                                    setDatePreset('custom');
                                }}
                                className={cn(
                                    'ml-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-transparent outline-none border cursor-pointer',
                                    datePreset === 'custom'
                                        ? 'border-primary text-primary'
                                        : 'border-transparent text-slate-500 dark:text-slate-400'
                                )}
                                title="Chọn ngày cụ thể"
                            />
                        </div>
                    )}

                    <div
                        style={isGlassTheme ? cardGlass : undefined}
                        className="flex items-center p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-border gap-0.5"
                    >
                        {[
                            { id: 'ALL', label: 'Tất cả' },
                            { id: 'IN', label: 'Tiền vào (+)' },
                            { id: 'OUT', label: 'Tiền ra (-)' },
                        ].map((d) => (
                            <button
                                key={d.id}
                                type="button"
                                onClick={() => setDirectionFilter(d.id)}
                                className={cn(
                                    'px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer',
                                    directionFilter === d.id
                                        ? d.id === 'IN'
                                            ? 'bg-emerald-600 text-white'
                                            : d.id === 'OUT'
                                                ? 'bg-rose-600 text-white'
                                                : 'bg-slate-800 dark:bg-white text-white dark:text-slate-900'
                                        : 'text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5'
                                )}
                            >
                                {d.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={hideTest}
                            onChange={(e) => setHideTest(e.target.checked)}
                            className="rounded accent-primary"
                        />
                        Ẩn tin test
                    </label>

                    <div className="relative">
                        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Tìm nội dung, số tiền, STK..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-8 pr-7 py-1.5 bg-white/75 dark:bg-slate-900/60 border border-border focus:border-primary rounded-xl outline-none text-xs font-semibold w-56 text-slate-800 dark:text-white"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                                <X size={12} />
                            </button>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => fetchLogs()}
                        className="p-1.5 rounded-xl border border-border hover:bg-primary/10 text-slate-500 hover:text-primary transition-all cursor-pointer"
                        title="Làm mới"
                    >
                        <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {/* Balance Fluctuation Table */}
            <div
                style={isGlassTheme ? cardGlass : undefined}
                className={cn(
                    'border rounded-2xl overflow-hidden',
                    !isGlassTheme && 'border-border bg-white/60 dark:bg-slate-900/40'
                )}
            >
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[780px]">
                        <thead>
                            <tr className="border-b border-border bg-black/[0.02] dark:bg-white/[0.02] text-[10px] font-black uppercase tracking-wider text-slate-400">
                                <th className="py-3 px-4 w-32">Thời gian</th>
                                <th className="py-3 px-3 w-36">Ngân hàng</th>
                                <th className="py-3 px-3 w-40 text-right">Biến động</th>
                                <th className="py-3 px-3 w-40 text-right">Số dư cuối</th>
                                <th className="py-3 px-4">Nội dung chuyển khoản</th>
                                <th className="py-3 px-3 w-12"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="py-14 text-center">
                                        <div className="flex flex-col items-center gap-2 text-slate-400">
                                            <Loader2 size={24} className="animate-spin text-primary" />
                                            <span className="text-[11px] font-bold uppercase tracking-wider">Đang tải biến động số dư...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : paginatedLogs.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="py-14 text-center">
                                        <div className="flex flex-col items-center gap-2 text-slate-400">
                                            <Landmark size={30} className="opacity-30" />
                                            <span className="text-xs font-bold">Chưa có biến động số dư nào trong kỳ này</span>
                                            <span className="text-[11px] text-slate-400/80">
                                                Khi có chuyển khoản về điện thoại cài LyangNotify, giao dịch sẽ tự động hiện ngay tại đây.
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                paginatedLogs.map((log) => {
                                    const isOut = log.direction === 'OUT';
                                    const tp = formatLogTimeParts(log.created_at);

                                    return (
                                        <tr
                                            key={log.id}
                                            className="group hover:bg-primary/[0.04] dark:hover:bg-white/[0.03] transition-colors"
                                        >
                                            <td className="py-2.5 px-4 tabular-nums">
                                                <div className="text-xs font-black text-slate-800 dark:text-slate-100">{tp.time}</div>
                                                <div className="text-[10px] font-semibold text-slate-400">{tp.date}</div>
                                            </td>

                                            <td className="py-2.5 px-3">
                                                <div className="flex flex-col items-start gap-0.5">
                                                    <div className="flex items-center gap-1">
                                                        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-primary/10 text-primary dark:text-emerald-300 text-[10px] font-black uppercase">
                                                            <Landmark size={11} />
                                                            <span className="truncate max-w-[92px]">{log.bank_name || 'Ngân hàng'}</span>
                                                        </div>
                                                        {log.is_test && (
                                                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[9px] font-black uppercase">
                                                                TEST
                                                            </span>
                                                        )}
                                                    </div>
                                                    {log.account_number && (
                                                        <span className="text-[10px] font-mono font-bold text-slate-400 pl-0.5">
                                                            {log.account_number}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            <td className="py-2.5 px-3 text-right tabular-nums">
                                                <div className={cn(
                                                    'inline-flex items-center gap-1 text-sm font-black',
                                                    isOut ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                                                )}>
                                                    {isOut ? <ArrowUpRight size={13} /> : <ArrowDownLeft size={13} />}
                                                    {isOut ? '-' : '+'}{formatNumber(log.amount)} đ
                                                </div>
                                            </td>

                                            <td className="py-2.5 px-3 text-right tabular-nums">
                                                {log.balance_after !== null && log.balance_after !== undefined ? (
                                                    <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                                                        {formatNumber(log.balance_after)} đ
                                                    </span>
                                                ) : (
                                                    <span className="text-[11px] text-slate-300 dark:text-slate-600">—</span>
                                                )}
                                            </td>

                                            <td className="py-2.5 px-4">
                                                <div
                                                    className="text-xs font-semibold text-slate-700 dark:text-slate-200 leading-snug"
                                                    title={log.raw_text || log.content}
                                                >
                                                    {log.content || log.raw_text || '—'}
                                                </div>
                                            </td>

                                            <td className="py-2.5 px-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteLog(log.id)}
                                                    className="p-1.5 rounded-lg text-slate-300 hover:text-rose-500 hover:bg-rose-500/10 transition-all cursor-pointer opacity-60 group-hover:opacity-100"
                                                    title="Xóa bản ghi thông báo"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {totalPages > 1 && (
                    <div className="px-4 py-2.5 border-t border-border flex items-center justify-between text-[11px] font-bold text-slate-500">
                        <span>
                            Hiển thị {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredLogs.length)} / {filteredLogs.length} biến động
                        </span>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                disabled={page === 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="px-2.5 py-1 rounded-lg border border-border hover:bg-primary/10 disabled:opacity-40 cursor-pointer"
                            >
                                Trước
                            </button>
                            <span className="px-2 font-black text-primary">
                                {page} / {totalPages}
                            </span>
                            <button
                                type="button"
                                disabled={page === totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className="px-2.5 py-1 rounded-lg border border-border hover:bg-primary/10 disabled:opacity-40 cursor-pointer"
                            >
                                Sau
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
