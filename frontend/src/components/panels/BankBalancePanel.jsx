import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import {
    Landmark, Search, ArrowDownLeft, ArrowUpRight,
    Trash2, RefreshCw, Wallet, X, Loader2, Check, CheckCircle2, Receipt, ChevronDown
} from 'lucide-react';
import { formatCurrency, formatNumber, formatDate, cn, removeAccents } from '../../lib/utils';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';
import { extractBankSenderName } from '../../utils/bankNotifyParser';

const MATCHED_LOGS_STORAGE_KEY = 'lyang_bank_notify_matched_orders';

const loadMatchedLogMap = () => {
    try {
        const raw = localStorage.getItem(MATCHED_LOGS_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
};

const saveMatchedLogMap = (map) => {
    try {
        localStorage.setItem(MATCHED_LOGS_STORAGE_KEY, JSON.stringify(map));
    } catch {}
};

const parseLocalTimestampMs = (str) => {
    if (!str) return null;
    const clean = String(str).trim().replace(' ', 'T');
    const ms = Date.parse(clean);
    return Number.isFinite(ms) ? ms : null;
};

const formatTimeDiffLabel = (diffSec) => {
    if (!Number.isFinite(diffSec)) return '';
    const abs = Math.abs(Math.round(diffSec));
    if (abs < 60) return `${abs}s`;
    if (abs < 3600) return `${Math.round(abs / 60)}p`;
    return `${(abs / 3600).toFixed(1)}h`;
};

const getLogDateKey = (createdAt) => {
    if (!createdAt) return '';
    return String(createdAt).replace('T', ' ').slice(0, 10);
};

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
    bankAccounts: propBankAccounts = null,
    externalDateFilter = null, // { year, month, day } from CashVoucher; if null, renders own date preset bar
    defaultDatePreset = 'today',
    compact = false,
    onNotifyToast,
    onLogsSummaryChange,
    onOrderMatched,
    onViewOrder,
}) {
    const isGlassTheme = useGlassTheme();
    const cardGlass = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });

    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [datePreset, setDatePreset] = useState(defaultDatePreset); // 'today' | 'yesterday' | '7days' | 'month' | 'all' | 'custom'
    const [customDate, setCustomDate] = useState(getLocalTodayStr());
    const [directionFilter, setDirectionFilter] = useState('ALL'); // 'ALL' | 'IN' | 'OUT'
    const [hideTest, setHideTest] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [page, setPage] = useState(1);
    const pageSize = compact ? 12 : 15;

    // Order matching states
    const [bankAccounts, setBankAccounts] = useState(() => (Array.isArray(propBankAccounts) ? propBankAccounts : []));
    const [ordersByDate, setOrdersByDate] = useState({});
    const fetchedDatesRef = useRef(new Set());
    const [matchedLogMap, setMatchedLogMap] = useState(loadMatchedLogMap);
    const [selectedOrderChoice, setSelectedOrderChoice] = useState({}); // { [logId]: orderId }
    const [selectedMatchLogIds, setSelectedMatchLogIds] = useState(() => new Set());
    const [approvingLogId, setApprovingLogId] = useState(null);
    const [bulkApproving, setBulkApproving] = useState(null); // { done, total } | null

    useEffect(() => {
        if (Array.isArray(propBankAccounts) && propBankAccounts.length > 0) {
            setBankAccounts(propBankAccounts);
            return;
        }
        axios.get('/api/bank-accounts')
            .then((res) => {
                if (Array.isArray(res.data)) setBankAccounts(res.data);
            })
            .catch(() => {});
    }, [propBankAccounts]);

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

    // Fetch Sale orders for the visible log dates so we can suggest 1-click order matching
    useEffect(() => {
        const dateKeys = Array.from(
            new Set(
                paginatedLogs
                    .filter((l) => !l.is_test && l.direction !== 'OUT' && Number(l.amount) > 0)
                    .map((l) => getLogDateKey(l.created_at))
                    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
            )
        );
        const missing = dateKeys.filter((k) => !fetchedDatesRef.current.has(k));
        if (missing.length === 0) return;

        missing.forEach((k) => fetchedDatesRef.current.add(k));
        Promise.all(
            missing.map(async (dateKey) => {
                const [y, m, d] = dateKey.split('-');
                try {
                    const res = await axios.get('/api/orders', {
                        params: { type: 'Sale', year: y, month: String(Number(m)), day: String(Number(d)) },
                    });
                    const list = Array.isArray(res.data) ? res.data : (res.data?.orders || []);
                    return [dateKey, list.filter((o) => o.type === 'Sale' && o.status !== 'Draft')];
                } catch {
                    fetchedDatesRef.current.delete(dateKey);
                    return [dateKey, []];
                }
            })
        ).then((entries) => {
            setOrdersByDate((prev) => {
                const next = { ...prev };
                entries.forEach(([k, list]) => {
                    next[k] = list;
                });
                return next;
            });
        });
    }, [paginatedLogs]);

    // Resolve matching bank account for a log
    const resolveBankAccountIdForLog = useCallback((log) => {
        if (selectedAccount?.id) return selectedAccount.id;
        const list = bankAccounts || [];
        if (list.length === 0) return null;
        const logAccDigits = String(log?.account_number || '').replace(/[^0-9]/g, '');
        if (logAccDigits) {
            const byAcc = list.find((a) => {
                const accDigits = String(a.account_number || '').replace(/[^0-9]/g, '');
                return accDigits === logAccDigits || (logAccDigits.length >= 4 && accDigits.endsWith(logAccDigits));
            });
            if (byAcc) return byAcc.id;
        }
        const logBankNorm = removeAccents(String(log?.bank_name || '').toLowerCase()).replace(/[^a-z0-9]/g, '');
        if (logBankNorm) {
            const byBank = list.find((a) => {
                const bNorm = removeAccents(String(a.bank_name || '').toLowerCase()).replace(/[^a-z0-9]/g, '');
                return bNorm && (bNorm.includes(logBankNorm) || logBankNorm.includes(bNorm));
            });
            if (byBank) return byBank.id;
        }
        return list[0]?.id || null;
    }, [selectedAccount, bankAccounts]);

    // Compute suggested Sale orders for a given bank notification log
    const getMatchInfoForLog = useCallback((log) => {
        if (!log || log.is_test || log.direction === 'OUT' || !(Number(log.amount) > 0)) {
            return { matched: null, candidates: [] };
        }
        const dateKey = getLogDateKey(log.created_at);
        const dayOrders = ordersByDate[dateKey] || [];
        const logAmount = Number(log.amount) || 0;
        const logMs = parseLocalTimestampMs(log.created_at);
        const senderNorm = removeAccents(extractBankSenderName(log).toLowerCase());

        // Check previously approved mapping first
        const saved = matchedLogMap[String(log.id)];
        if (saved?.orderId) {
            const found = dayOrders.find((o) => Number(o.id) === Number(saved.orderId));
            if (!found || found.payment_method === 'Transfer') {
                return {
                    matched: {
                        id: saved.orderId,
                        display_id: found?.display_id || saved.displayId || String(saved.orderId),
                        partner_name: found?.partner_name || saved.partnerName || '',
                    },
                    candidates: [],
                };
            }
        }

        const scored = [];
        for (const o of dayOrders) {
            const total = Number(o.total_amount) || 0;
            const remaining = Math.max(0, total - (Number(o.amount_paid) || 0));
            const exactTotal = Math.abs(total - logAmount) < 1;
            const exactRemaining = o.payment_method === 'Debt' && remaining > 0 && Math.abs(remaining - logAmount) < 1;
            if (!exactTotal && !exactRemaining) continue;

            const orderMs = parseLocalTimestampMs(o.date);
            const diffSec = logMs !== null && orderMs !== null ? (logMs - orderMs) / 1000 : null;
            const absSec = diffSec !== null ? Math.abs(diffSec) : 999999;

            let score = exactTotal ? 50 : 35;
            if (log.matched_order_id && (String(o.id) === String(log.matched_order_id) || String(o.display_id || '').includes(String(log.matched_order_id)))) {
                score += 1000;
            }
            if (absSec <= 300) score += 140;
            else if (absSec <= 1800) score += 90;
            else if (absSec <= 10800) score += 45;
            else score += 15;

            if (senderNorm && o.partner_name) {
                const pNorm = removeAccents(String(o.partner_name).toLowerCase());
                if (pNorm && pNorm !== 'khach le' && (senderNorm.includes(pNorm) || pNorm.includes(senderNorm))) {
                    score += 70;
                }
            }

            scored.push({
                order: o,
                score,
                diffSec,
                absSec,
            });
        }

        scored.sort((a, b) => b.score - a.score || a.absSec - b.absSec);

        // If the closest exact match is ALREADY Transfer (within 15 min or matched_order_id), show as already matched
        const alreadyTransfer = scored.find(
            (c) => c.order.payment_method === 'Transfer' && (c.absSec <= 900 || c.score >= 1000)
        );
        if (alreadyTransfer) {
            return {
                matched: {
                    id: alreadyTransfer.order.id,
                    display_id: alreadyTransfer.order.display_id || String(alreadyTransfer.order.id),
                    partner_name: alreadyTransfer.order.partner_name || '',
                },
                candidates: [],
            };
        }

        const pendingCandidates = scored.filter((c) => c.order.payment_method !== 'Transfer');
        return { matched: null, candidates: pendingCandidates };
    }, [ordersByDate, matchedLogMap]);

    const approveSingleOrderTransfer = async (log, orderSummary) => {
        const fullRes = await axios.get(`/api/orders/${orderSummary.id}`);
        const full = fullRes.data;
        if (!full || !full.id) throw new Error('Không tìm thấy chi tiết đơn hàng');

        const bankAccountId = resolveBankAccountIdForLog(log);
        const payload = {
            partner_id: full.partner_id ?? null,
            type: full.type || 'Sale',
            payment_method: 'Transfer',
            date: full.date || undefined,
            note: full.note ?? '',
            amount_paid: Number(full.total_amount) || Number(log.amount) || 0,
            cash_given: 0,
            status: full.status || 'Completed',
            shipping_status: full.shipping_status ?? null,
            shipping_address: full.shipping_address ?? null,
            shipping_phone: full.shipping_phone ?? null,
            is_consignment: Boolean(full.is_consignment),
            bank_account_id: bankAccountId,
            details: (full.details || []).map((d) => ({
                product_id: d.product_id ?? null,
                product_name: d.product_name || d.product?.name || '',
                quantity: Number(d.quantity) || 0,
                price: Number(d.price ?? d.unit_price) || 0,
            })),
        };

        await axios.put(`/api/orders/${full.id}`, payload);
        return { full, bankAccountId, amountPaid: payload.amount_paid };
    };

    const handleApproveMatch = async (log, orderSummary) => {
        if (!log || !orderSummary?.id || approvingLogId || bulkApproving) return;
        setApprovingLogId(log.id);
        try {
            const { full, bankAccountId, amountPaid } = await approveSingleOrderTransfer(log, orderSummary);

            // Update local order cache immediately
            const dateKey = getLogDateKey(log.created_at);
            setOrdersByDate((prev) => ({
                ...prev,
                [dateKey]: (prev[dateKey] || []).map((o) =>
                    o.id === full.id
                        ? { ...o, payment_method: 'Transfer', amount_paid: amountPaid, bank_account_id: bankAccountId }
                        : o
                ),
            }));

            // Persist log -> order association
            const nextMap = {
                ...matchedLogMap,
                [String(log.id)]: {
                    orderId: full.id,
                    displayId: full.display_id || String(full.id),
                    partnerName: full.partner_name || orderSummary.partner_name || '',
                },
            };
            setMatchedLogMap(nextMap);
            saveMatchedLogMap(nextMap);
            setSelectedMatchLogIds((prev) => {
                if (!prev.has(log.id)) return prev;
                const next = new Set(prev);
                next.delete(log.id);
                return next;
            });

            // Notify other tabs & parent
            try {
                const syncChannel = new BroadcastChannel('pos_data_sync');
                syncChannel.postMessage({ type: 'PARTNER_UPDATED' });
                syncChannel.close();
            } catch {}

            onOrderMatched?.(full, log);
            onNotifyToast?.({
                message: `Đã duyệt ghép đơn #${full.display_id || full.id} sang Chuyển khoản!`,
                type: 'success',
            });
        } catch (err) {
            console.error('Approve bank match failed:', err);
            onNotifyToast?.({
                message: 'Lỗi khi chuyển đơn sang Chuyển khoản',
                type: 'error',
            });
        } finally {
            setApprovingLogId(null);
        }
    };

    // All pending approvable suggestions on the current page (deduped by order.id so two logs never collide)
    const approvablePageItems = useMemo(() => {
        const items = [];
        const usedOrderIds = new Set();
        for (const log of paginatedLogs) {
            const { matched, candidates } = getMatchInfoForLog(log);
            if (matched || candidates.length === 0) continue;
            const chosenId = selectedOrderChoice[log.id];
            const picked = candidates.find((c) => c.order.id === chosenId) || candidates[0];
            if (!picked || usedOrderIds.has(picked.order.id)) continue;
            usedOrderIds.add(picked.order.id);
            items.push({ log, order: picked.order });
        }
        return items;
    }, [paginatedLogs, getMatchInfoForLog, selectedOrderChoice]);

    const selectedApprovableItems = useMemo(
        () => approvablePageItems.filter((it) => selectedMatchLogIds.has(it.log.id)),
        [approvablePageItems, selectedMatchLogIds]
    );

    const toggleSelectMatchLog = (logId) => {
        setSelectedMatchLogIds((prev) => {
            const next = new Set(prev);
            if (next.has(logId)) next.delete(logId);
            else next.add(logId);
            return next;
        });
    };

    const toggleSelectAllPageMatches = () => {
        if (approvablePageItems.length === 0) return;
        const allSelected = approvablePageItems.every((it) => selectedMatchLogIds.has(it.log.id));
        setSelectedMatchLogIds((prev) => {
            const next = new Set(prev);
            if (allSelected) {
                approvablePageItems.forEach((it) => next.delete(it.log.id));
            } else {
                approvablePageItems.forEach((it) => next.add(it.log.id));
            }
            return next;
        });
    };

    const handleBulkApproveMatches = async () => {
        if (bulkApproving || approvingLogId) return;
        const targets = selectedApprovableItems.length > 0 ? selectedApprovableItems : approvablePageItems;
        if (targets.length === 0) return;

        setBulkApproving({ done: 0, total: targets.length });
        let successCount = 0;
        let failCount = 0;
        const nextMatched = { ...matchedLogMap };
        const updatedOrderMap = new Map();

        for (let i = 0; i < targets.length; i++) {
            const { log, order } = targets[i];
            try {
                const { full, bankAccountId, amountPaid } = await approveSingleOrderTransfer(log, order);
                successCount += 1;
                updatedOrderMap.set(full.id, { bankAccountId, amountPaid });
                nextMatched[String(log.id)] = {
                    orderId: full.id,
                    displayId: full.display_id || String(full.id),
                    partnerName: full.partner_name || order.partner_name || '',
                };
            } catch (err) {
                console.error(`Bulk approve failed for log #${log.id} / order #${order.id}:`, err);
                failCount += 1;
            }
            setBulkApproving({ done: i + 1, total: targets.length });
        }

        if (successCount > 0) {
            setOrdersByDate((prev) => {
                const next = { ...prev };
                Object.keys(next).forEach((dk) => {
                    next[dk] = (next[dk] || []).map((o) => {
                        const upd = updatedOrderMap.get(o.id);
                        return upd
                            ? { ...o, payment_method: 'Transfer', amount_paid: upd.amountPaid, bank_account_id: upd.bankAccountId }
                            : o;
                    });
                });
                return next;
            });
            setMatchedLogMap(nextMatched);
            saveMatchedLogMap(nextMatched);
            setSelectedMatchLogIds(new Set());

            try {
                const syncChannel = new BroadcastChannel('pos_data_sync');
                syncChannel.postMessage({ type: 'PARTNER_UPDATED' });
                syncChannel.close();
            } catch {}
            onOrderMatched?.();
        }

        setBulkApproving(null);
        onNotifyToast?.({
            message: failCount === 0
                ? `Đã duyệt ghép ${successCount}/${targets.length} đơn sang Chuyển khoản!`
                : `Đã duyệt ${successCount}/${targets.length} đơn (${failCount} đơn lỗi)`,
            type: failCount === 0 ? 'success' : 'warning',
        });
    };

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

                <div className="flex items-center gap-2 flex-wrap">
                    {approvablePageItems.length > 0 && (
                        <button
                            type="button"
                            disabled={Boolean(bulkApproving) || Boolean(approvingLogId)}
                            onClick={handleBulkApproveMatches}
                            className="px-3 py-1.5 rounded-xl bg-primary hover:opacity-90 text-white text-[11px] font-black uppercase tracking-wide flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer disabled:opacity-60 shadow-xs"
                            title={
                                selectedApprovableItems.length > 0
                                    ? `Duyệt ${selectedApprovableItems.length} đơn đã tích chọn sang Chuyển khoản`
                                    : `Duyệt tất cả ${approvablePageItems.length} đơn gợi ý trên trang này sang Chuyển khoản`
                            }
                        >
                            {bulkApproving ? (
                                <>
                                    <Loader2 size={13} className="animate-spin" />
                                    <span>Đang duyệt {bulkApproving.done}/{bulkApproving.total}...</span>
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 size={13} strokeWidth={2.6} />
                                    <span>
                                        {selectedApprovableItems.length > 0
                                            ? `Duyệt đã chọn (${selectedApprovableItems.length})`
                                            : `Duyệt tất cả (${approvablePageItems.length})`}
                                    </span>
                                </>
                            )}
                        </button>
                    )}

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
                        onClick={() => {
                            fetchedDatesRef.current.clear();
                            setOrdersByDate({});
                            fetchLogs();
                        }}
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
                    <table className="w-full text-left border-collapse min-w-[960px]">
                        <thead>
                            <tr className="border-b border-border bg-black/[0.02] dark:bg-white/[0.02] text-[10px] font-black uppercase tracking-wider text-slate-400">
                                <th className="py-3 px-4 w-28">Thời gian</th>
                                <th className="py-3 px-3 w-32">Ngân hàng</th>
                                <th className="py-3 px-3 w-36 text-right">Biến động</th>
                                <th className="py-3 px-3 w-32 text-right">Số dư cuối</th>
                                <th className="py-3 px-4">Nội dung chuyển khoản</th>
                                <th className="py-3 px-3 w-72">
                                    <div className="flex items-center gap-2">
                                        {approvablePageItems.length > 0 && (
                                            <input
                                                type="checkbox"
                                                checked={approvablePageItems.every((it) => selectedMatchLogIds.has(it.log.id))}
                                                onChange={toggleSelectAllPageMatches}
                                                className="rounded accent-primary cursor-pointer"
                                                title="Chọn tất cả đơn gợi ý trên trang này"
                                            />
                                        )}
                                        <span>Ghép đơn bán hàng</span>
                                    </div>
                                </th>
                                <th className="py-3 px-2 w-10"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70">
                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="py-14 text-center">
                                        <div className="flex flex-col items-center gap-2 text-slate-400">
                                            <Loader2 size={24} className="animate-spin text-primary" />
                                            <span className="text-[11px] font-bold uppercase tracking-wider">Đang tải biến động số dư...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : paginatedLogs.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="py-14 text-center">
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
                                    const { matched, candidates } = getMatchInfoForLog(log);
                                    const chosenOrderId = selectedOrderChoice[log.id];
                                    const activeCandidate = candidates.length > 0
                                        ? (candidates.find((c) => c.order.id === chosenOrderId) || candidates[0])
                                        : null;
                                    const isApproving = approvingLogId === log.id;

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
                                                {(() => {
                                                    const sender = extractBankSenderName(log);
                                                    return (
                                                        <div className="space-y-0.5" title={log.raw_text || log.content}>
                                                            {sender && (
                                                                <div className="text-xs font-black text-slate-900 dark:text-white leading-snug">
                                                                    {sender}
                                                                </div>
                                                            )}
                                                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-snug line-clamp-1">
                                                                {log.content || log.raw_text || '—'}
                                                            </div>
                                                        </div>
                                                    );
                                                })()}
                                            </td>

                                            <td className="py-2.5 px-3">
                                                {matched ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => onViewOrder?.(matched.id)}
                                                        disabled={!onViewOrder}
                                                        className={cn(
                                                            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-black',
                                                            onViewOrder && 'hover:bg-emerald-500/20 cursor-pointer transition-colors'
                                                        )}
                                                        title={matched.partner_name ? `Đã chuyển sang CK • ${matched.partner_name}` : 'Đã chuyển sang Chuyển khoản'}
                                                    >
                                                        <CheckCircle2 size={12} strokeWidth={2.5} className="shrink-0" />
                                                        <span className="truncate max-w-[140px]">#{matched.display_id}</span>
                                                        <span className="text-[9px] uppercase opacity-75">CK</span>
                                                    </button>
                                                ) : activeCandidate ? (
                                                    <div className="flex items-center gap-1.5">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedMatchLogIds.has(log.id)}
                                                            onChange={() => toggleSelectMatchLog(log.id)}
                                                            disabled={Boolean(bulkApproving)}
                                                            className="rounded accent-primary cursor-pointer shrink-0"
                                                            title="Tích chọn để duyệt hàng loạt"
                                                        />
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center gap-1">
                                                                {candidates.length > 1 ? (
                                                                    <div className="relative flex-1 min-w-0">
                                                                        <select
                                                                            value={activeCandidate.order.id}
                                                                            onChange={(e) => setSelectedOrderChoice((prev) => ({
                                                                                ...prev,
                                                                                [log.id]: Number(e.target.value),
                                                                            }))}
                                                                            className="w-full appearance-none pl-2 pr-5 py-0.5 rounded-lg bg-primary/8 dark:bg-white/[0.06] border border-primary/20 text-[11px] font-black text-slate-800 dark:text-slate-100 outline-none cursor-pointer truncate"
                                                                            title="Chọn đơn bán hàng phù hợp"
                                                                        >
                                                                            {candidates.map((c) => {
                                                                                const oTime = String(c.order.date || '').slice(11, 16);
                                                                                return (
                                                                                    <option key={c.order.id} value={c.order.id}>
                                                                                        #{c.order.display_id || c.order.id} ({oTime}) {c.order.partner_name || 'Khách lẻ'}
                                                                                    </option>
                                                                                );
                                                                            })}
                                                                        </select>
                                                                        <ChevronDown size={11} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                                    </div>
                                                                ) : (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => onViewOrder?.(activeCandidate.order.id)}
                                                                        disabled={!onViewOrder}
                                                                        className={cn(
                                                                            'inline-flex items-center gap-1 text-[11px] font-black text-primary dark:text-emerald-300 truncate',
                                                                            onViewOrder && 'hover:underline cursor-pointer'
                                                                        )}
                                                                        title={`Xem đơn #${activeCandidate.order.display_id || activeCandidate.order.id}`}
                                                                    >
                                                                        <Receipt size={11} className="shrink-0" />
                                                                        <span className="truncate">#{activeCandidate.order.display_id || activeCandidate.order.id}</span>
                                                                    </button>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                                                <span className="truncate max-w-[92px]">
                                                                    {activeCandidate.order.partner_name || 'Khách lẻ'}
                                                                </span>
                                                                <span>•</span>
                                                                <span className={cn(
                                                                    'font-bold shrink-0',
                                                                    activeCandidate.order.payment_method === 'Debt'
                                                                        ? 'text-rose-500'
                                                                        : 'text-amber-600 dark:text-amber-400'
                                                                )}>
                                                                    {activeCandidate.order.payment_method === 'Debt' ? 'Ghi nợ' : 'Tiền mặt'}
                                                                </span>
                                                                {activeCandidate.absSec <= 600 && (
                                                                    <span className="text-[9.5px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0 tabular-nums">
                                                                        ±{formatTimeDiffLabel(activeCandidate.diffSec)}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            disabled={isApproving || Boolean(bulkApproving)}
                                                            onClick={() => handleApproveMatch(log, activeCandidate.order)}
                                                            className="px-2.5 py-1.5 rounded-xl bg-primary hover:opacity-90 text-white text-[10.5px] font-black uppercase tracking-wide flex items-center gap-1 shrink-0 transition-all active:scale-95 cursor-pointer disabled:opacity-50 shadow-xs"
                                                            title={`Duyệt ghép và chuyển đơn #${activeCandidate.order.display_id || activeCandidate.order.id} sang Chuyển khoản`}
                                                        >
                                                            {isApproving ? (
                                                                <Loader2 size={11} className="animate-spin" />
                                                            ) : (
                                                                <Check size={12} strokeWidth={2.8} />
                                                            )}
                                                            <span>Duyệt</span>
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="text-[11px] text-slate-300 dark:text-slate-600">—</span>
                                                )}
                                            </td>

                                            <td className="py-2.5 px-2 text-right">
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
