import React, { useState, useEffect, useMemo, useCallback } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    Landmark, Search, Plus, ArrowUpRight, ArrowDownLeft,
    Trash2, Edit3, History, CreditCard, RefreshCcw, X,
    Copy, Check, BellRing, Receipt, Wallet, Sparkles, Loader2
} from 'lucide-react';
import { formatCurrency, formatNumber, formatDate, cn } from '../../lib/utils';
import Toast from '../../components/widgets/Toast';
import ConfirmModal from '../../components/modals/ConfirmModal';
import Portal from '../../components/widgets/Portal';
import VietQrBankSelect from '../../components/forms/VietQrBankSelect';
import BankNotifySettingsCard from '../../components/panels/BankNotifySettingsCard';
import BankBalancePanel from '../../components/panels/BankBalancePanel';
import OrderDetailViewModal from '../../components/modals/OrderDetailViewModal';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

export default function BankManager() {
    const isGlassTheme = useGlassTheme();
    const cardGlass = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });
    const modalGlass = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });

    const [accounts, setAccounts] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [selectedAccountId, setSelectedAccountId] = useState('ALL'); // 'ALL' or account.id
    const [activeTab, setActiveTab] = useState('notify_settings'); // 'notify_settings' | 'ledger'
    const [ledgerSubTab, setLedgerSubTab] = useState('notify'); // 'notify' | 'pos'
    const [notifySummaryCount, setNotifySummaryCount] = useState(null);
    const [loadingTx, setLoadingTx] = useState(false);
    const [toast, setToast] = useState(null);
    const [confirm, setConfirm] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('all'); // 'all' | 'Deposit' | 'Withdrawal'
    const [copiedAccId, setCopiedAccId] = useState(null);
    const [syncingBalId, setSyncingBalId] = useState(null);

    // Order preview modal
    const [viewingOrder, setViewingOrder] = useState(null);
    const [loadingOrderId, setLoadingOrderId] = useState(null);

    // Modals
    const [showAccountModal, setShowAccountModal] = useState(false);
    const [showTransactionModal, setShowTransactionModal] = useState(false);
    const [modalMode, setModalMode] = useState('add');
    const [editingAccountId, setEditingAccountId] = useState(null);

    // Forms
    const [accountForm, setAccountForm] = useState({
        bank_name: '',
        account_number: '',
        account_holder: '',
        balance: 0,
    });

    const [transactionForm, setTransactionForm] = useState({
        account_id: '',
        amount: 0,
        type: 'Deposit',
        note: '',
    });

    const [txPage, setTxPage] = useState(1);
    const txItemsPerPage = 15;

    const fetchAccounts = useCallback(async () => {
        try {
            const res = await axios.get('/api/bank-accounts');
            setAccounts(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error('Fetch bank accounts error:', err);
        }
    }, []);

    const fetchTransactions = useCallback(async (accId) => {
        setLoadingTx(true);
        try {
            const params = accId && accId !== 'ALL' ? { account_id: accId } : {};
            const res = await axios.get('/api/bank-transactions', { params });
            setTransactions(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error('Fetch bank transactions error:', err);
            setTransactions([]);
        } finally {
            setLoadingTx(false);
        }
    }, []);

    useEffect(() => {
        fetchAccounts();
    }, [fetchAccounts]);

    useEffect(() => {
        fetchTransactions(selectedAccountId);
    }, [selectedAccountId, fetchTransactions]);

    useEffect(() => {
        const onBankNotify = () => {
            fetchAccounts();
        };
        window.addEventListener('pos_bank_notify', onBankNotify);
        return () => window.removeEventListener('pos_bank_notify', onBankNotify);
    }, [fetchAccounts]);

    useEffect(() => {
        setTxPage(1);
    }, [searchTerm, filterType, selectedAccountId]);

    const filteredTransactions = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return transactions.filter((t) => {
            const matchesSearch = !q
                || (t.note || '').toLowerCase().includes(q)
                || (t.partner_name || '').toLowerCase().includes(q)
                || (t.bank_name || '').toLowerCase().includes(q)
                || (t.order_display_id || '').toLowerCase().includes(q);
            const matchesType = filterType === 'all' || t.type === filterType;
            return matchesSearch && matchesType;
        });
    }, [transactions, searchTerm, filterType]);

    const paginatedTransactions = useMemo(() => {
        const startIndex = (txPage - 1) * txItemsPerPage;
        return filteredTransactions.slice(startIndex, startIndex + txItemsPerPage);
    }, [filteredTransactions, txPage]);

    const txTotals = useMemo(() => {
        const totalIn = filteredTransactions
            .filter((t) => t.type === 'Deposit')
            .reduce((s, t) => s + (Number(t.amount) || 0), 0);
        const totalOut = filteredTransactions
            .filter((t) => t.type !== 'Deposit')
            .reduce((s, t) => s + (Number(t.amount) || 0), 0);
        return { totalIn, totalOut, net: totalIn - totalOut };
    }, [filteredTransactions]);

    const selectedAccountObj = useMemo(
        () => (selectedAccountId === 'ALL' ? null : accounts.find((a) => a.id === selectedAccountId) || null),
        [accounts, selectedAccountId]
    );

    const handleNotifySummaryChange = useCallback((summary) => {
        if (!summary) return;
        setNotifySummaryCount((summary.countIn || 0) + (summary.countOut || 0));
    }, []);

    const totalBookBalance = useMemo(
        () => accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0),
        [accounts]
    );

    const broadcastUpdate = () => {
        try {
            const syncChannel = new BroadcastChannel('pos_data_sync');
            syncChannel.postMessage({ type: 'PARTNER_UPDATED' });
            syncChannel.close();
        } catch {}
    };

    const handleCopyStk = async (e, acc) => {
        e.stopPropagation();
        try {
            await navigator.clipboard.writeText(acc.account_number);
            setCopiedAccId(acc.id);
            setTimeout(() => setCopiedAccId(null), 1500);
        } catch {}
    };

    const handleSyncAccountBalance = async (e, acc) => {
        e.stopPropagation();
        if (acc.latest_notify_balance === null || acc.latest_notify_balance === undefined) return;
        setSyncingBalId(acc.id);
        try {
            await axios.put(`/api/bank-accounts/${acc.id}`, {
                balance: Number(acc.latest_notify_balance),
            });
            await fetchAccounts();
            setToast({
                message: `Đã đồng bộ số dư ${acc.bank_name} theo thực tế: ${formatCurrency(acc.latest_notify_balance)}`,
                type: 'success',
            });
        } catch {
            setToast({ message: 'Lỗi khi đồng bộ số dư tài khoản', type: 'error' });
        } finally {
            setSyncingBalId(null);
        }
    };

    const handleSaveAccount = async () => {
        if (!accountForm.bank_name.trim() || !accountForm.account_number.trim()) {
            setToast({ message: 'Vui lòng chọn ngân hàng và nhập số tài khoản', type: 'error' });
            return;
        }
        try {
            if (modalMode === 'add') {
                await axios.post('/api/bank-accounts', accountForm);
                setToast({ message: 'Đã thêm tài khoản ngân hàng thành công!', type: 'success' });
            } else {
                await axios.put(`/api/bank-accounts/${editingAccountId}`, accountForm);
                setToast({ message: 'Đã cập nhật tài khoản ngân hàng!', type: 'success' });
            }
            fetchAccounts();
            setShowAccountModal(false);
            setAccountForm({ bank_name: '', account_number: '', account_holder: '', balance: 0 });
        } catch {
            setToast({ message: 'Lỗi khi lưu tài khoản ngân hàng', type: 'error' });
        }
    };

    const handleDeleteAccount = (acc) => {
        setConfirm({
            title: 'Xác nhận xóa tài khoản',
            message: `Xóa tài khoản ${acc.bank_name} (${acc.account_number}) sẽ xóa toàn bộ lịch sử giao dịch liên quan. Bạn chắc chắn chứ?`,
            onConfirm: async () => {
                try {
                    await axios.delete(`/api/bank-accounts/${acc.id}`);
                    setAccounts((prev) => prev.filter((a) => a.id !== acc.id));
                    if (selectedAccountId === acc.id) setSelectedAccountId('ALL');
                    setToast({ message: 'Đã xóa tài khoản ngân hàng', type: 'success' });
                } catch {
                    setToast({ message: 'Lỗi khi xóa tài khoản', type: 'error' });
                }
                setConfirm(null);
            },
            type: 'danger',
        });
    };

    const handleRecordTransaction = async () => {
        if (!transactionForm.amount || transactionForm.amount <= 0 || !transactionForm.account_id) {
            setToast({ message: 'Vui lòng nhập số tiền hợp lệ và chọn tài khoản', type: 'error' });
            return;
        }
        try {
            await axios.post('/api/bank-transactions', transactionForm);
            setToast({ message: 'Đã ghi nhận giao dịch ngân hàng!', type: 'success' });
            fetchAccounts();
            fetchTransactions(selectedAccountId);
            broadcastUpdate();
            setShowTransactionModal(false);
            setTransactionForm({ ...transactionForm, amount: 0, note: '' });
        } catch {
            setToast({ message: 'Lỗi khi thực hiện giao dịch', type: 'error' });
        }
    };

    const handleDeleteTransaction = (tx) => {
        setConfirm({
            title: 'Xác nhận xóa giao dịch',
            message: 'Xóa giao dịch này sẽ tự động hoàn tác số dư tài khoản và công nợ đối tác (nếu có). Tiếp tục?',
            onConfirm: async () => {
                try {
                    await axios.delete(`/api/bank-transactions/${tx.id}`);
                    fetchAccounts();
                    fetchTransactions(selectedAccountId);
                    broadcastUpdate();
                    setToast({ message: 'Đã xóa giao dịch ngân hàng', type: 'success' });
                } catch {
                    setToast({ message: 'Lỗi khi xóa giao dịch', type: 'error' });
                }
                setConfirm(null);
            },
            type: 'danger',
        });
    };

    const handleViewOrder = async (orderId) => {
        if (!orderId || loadingOrderId) return;
        setLoadingOrderId(orderId);
        try {
            const res = await axios.get(`/api/orders/${orderId}`);
            if (res.data) setViewingOrder(res.data);
        } catch {
            setToast({ message: 'Không thể tải chi tiết hóa đơn', type: 'error' });
        } finally {
            setLoadingOrderId(null);
        }
    };

    return (
        <div className="pt-2 px-4 pb-6 w-full transition-colors font-sans">
            <div className="flex flex-col gap-5">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-black text-primary uppercase tracking-tight flex items-center gap-3 pt-1 leading-tight">
                            <Landmark className="text-primary shrink-0" size={30} />
                            QUẢN LÝ NGÂN HÀNG
                        </h1>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase rounded-lg tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Realtime LyangNotify
                            </span>
                            <span className="text-[11px] font-bold text-slate-400">
                                Quản lý tài khoản ngân hàng &amp; kết nối app báo tiền về LyangNotify
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <button
                            type="button"
                            style={isGlassTheme ? cardGlass : undefined}
                            onClick={() => {
                                setModalMode('add');
                                setEditingAccountId(null);
                                setAccountForm({ bank_name: '', account_number: '', account_holder: '', balance: 0 });
                                setShowAccountModal(true);
                            }}
                            className="px-4 py-2.5 bg-white/75 dark:bg-slate-900/60 text-primary dark:text-emerald-300 font-black rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all flex items-center gap-1.5 text-xs uppercase tracking-wider cursor-pointer"
                        >
                            <Plus size={15} /> Thêm tài khoản
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setTransactionForm({
                                    account_id: selectedAccountId !== 'ALL' ? String(selectedAccountId) : (accounts[0]?.id ? String(accounts[0].id) : ''),
                                    amount: 0,
                                    type: 'Deposit',
                                    note: '',
                                });
                                setShowTransactionModal(true);
                            }}
                            className="px-4 py-2.5 bg-primary hover:bg-primary/90 text-white font-black rounded-xl active:scale-95 transition-all flex items-center gap-1.5 text-xs uppercase tracking-wider cursor-pointer shadow-sm"
                        >
                            <RefreshCcw size={15} /> Lập giao dịch
                        </button>
                    </div>
                </div>

                {/* Bank Accounts Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
                    {/* Summary / All Accounts Card */}
                    <div
                        onClick={() => setSelectedAccountId('ALL')}
                        style={isGlassTheme && selectedAccountId !== 'ALL' ? cardGlass : undefined}
                        className={cn(
                            'p-3 rounded-2xl cursor-pointer transition-all border flex flex-col justify-between',
                            selectedAccountId === 'ALL'
                                ? 'bg-primary text-white border-primary/30 shadow-md'
                                : 'bg-white/75 dark:bg-slate-900/50 border-border hover:border-primary/40'
                        )}
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className={cn(
                                    'w-7 h-7 rounded-lg flex items-center justify-center',
                                    selectedAccountId === 'ALL' ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary'
                                )}>
                                    <Wallet size={14} />
                                </div>
                                <div>
                                    <div className={cn(
                                        'text-[9.5px] font-black uppercase tracking-wider leading-tight',
                                        selectedAccountId === 'ALL' ? 'text-emerald-100' : 'text-slate-400'
                                    )}>
                                        Tổng quỹ ngân hàng
                                    </div>
                                    <div className={cn(
                                        'text-[10.5px] font-bold leading-tight',
                                        selectedAccountId === 'ALL' ? 'text-white/80' : 'text-slate-500'
                                    )}>
                                        {accounts.length} tài khoản
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="mt-2 pt-2 border-t border-current/15 flex items-end justify-between gap-2">
                            <span className={cn(
                                'text-[9.5px] font-extrabold uppercase tracking-wider',
                                selectedAccountId === 'ALL' ? 'text-white/75' : 'text-slate-400'
                            )}>
                                Tổng số dư sổ
                            </span>
                            <span className="text-base font-black tabular-nums tracking-tight leading-none">
                                {formatNumber(totalBookBalance)} <span className="text-[11px] font-bold">đ</span>
                            </span>
                        </div>
                    </div>

                    {/* Individual Account Cards */}
                    <AnimatePresence mode="popLayout">
                        {accounts.map((acc) => {
                            const isSelected = selectedAccountId === acc.id;
                            const hasLiveBal = acc.latest_notify_balance !== null && acc.latest_notify_balance !== undefined;
                            const balDiff = hasLiveBal ? Math.abs(Number(acc.latest_notify_balance) - Number(acc.balance || 0)) : 0;

                            return (
                                <m.div
                                    key={acc.id}
                                    layout
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    onClick={() => setSelectedAccountId(acc.id)}
                                    style={isGlassTheme ? cardGlass : undefined}
                                    className={cn(
                                        'relative p-3 rounded-2xl cursor-pointer transition-all group border flex flex-col justify-between',
                                        isSelected
                                            ? 'bg-primary/[0.08] dark:bg-primary/[0.14] border-primary shadow-sm'
                                            : 'bg-white/75 dark:bg-slate-900/50 border-border hover:border-primary/40'
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-1.5">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <div className={cn(
                                                'w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
                                                isSelected ? 'bg-primary text-white' : 'bg-primary/10 text-primary'
                                            )}>
                                                <CreditCard size={14} />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-[11px] font-black uppercase tracking-wide text-slate-900 dark:text-white truncate leading-tight">
                                                    {acc.bank_name}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={(e) => handleCopyStk(e, acc)}
                                                    className="inline-flex items-center gap-1 text-[10.5px] font-mono font-bold text-slate-500 dark:text-slate-400 hover:text-primary cursor-pointer leading-tight"
                                                    title="Sao chép số tài khoản"
                                                >
                                                    <span>{acc.account_number}</span>
                                                    {copiedAccId === acc.id ? (
                                                        <Check size={10} className="text-emerald-500" />
                                                    ) : (
                                                        <Copy size={10} className="opacity-50" />
                                                    )}
                                                </button>
                                            </div>
                                        </div>

                                        <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setModalMode('edit');
                                                    setEditingAccountId(acc.id);
                                                    setAccountForm({
                                                        bank_name: acc.bank_name,
                                                        account_number: acc.account_number,
                                                        account_holder: acc.account_holder || '',
                                                        balance: acc.balance || 0,
                                                    });
                                                    setShowAccountModal(true);
                                                }}
                                                className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-500 dark:text-slate-300 cursor-pointer"
                                                title="Sửa tài khoản"
                                            >
                                                <Edit3 size={11} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleDeleteAccount(acc);
                                                }}
                                                className="p-1 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                                                title="Xóa tài khoản"
                                            >
                                                <Trash2 size={11} />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="mt-2 pt-2 border-t border-border/80 space-y-1">
                                        <div className="flex items-end justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="text-[8.5px] font-black uppercase text-slate-400 truncate">
                                                    {acc.account_holder || 'Chưa cập nhật chủ TK'}
                                                </div>
                                                {(acc.today_notify_in > 0 || acc.today_notify_out > 0) && (
                                                    <div className="flex items-center gap-1.5 mt-0.5 text-[9px] font-black tabular-nums">
                                                        {acc.today_notify_in > 0 && (
                                                            <span className="text-emerald-600 dark:text-emerald-400">
                                                                +{formatNumber(acc.today_notify_in)}
                                                            </span>
                                                        )}
                                                        {acc.today_notify_out > 0 && (
                                                            <span className="text-rose-500">
                                                                -{formatNumber(acc.today_notify_out)}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="text-right shrink-0">
                                                <div className="text-[8px] font-black uppercase tracking-wider text-slate-400 leading-none mb-0.5">
                                                    Số dư sổ
                                                </div>
                                                <div className="text-sm font-black tabular-nums text-primary dark:text-emerald-300 leading-none">
                                                    {formatNumber(acc.balance)} <span className="text-[9.5px]">đ</span>
                                                </div>
                                            </div>
                                        </div>

                                        {hasLiveBal && (
                                            <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-dashed border-border/70 text-[9.5px]">
                                                <span className="font-bold text-slate-500 dark:text-slate-400 truncate">
                                                    App NH: <b className="text-slate-800 dark:text-white tabular-nums">{formatNumber(acc.latest_notify_balance)}đ</b>
                                                </span>
                                                {balDiff >= 1 && (
                                                    <button
                                                        type="button"
                                                        disabled={syncingBalId === acc.id}
                                                        onClick={(e) => handleSyncAccountBalance(e, acc)}
                                                        className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-black uppercase text-[8.5px] flex items-center gap-0.5 shrink-0 cursor-pointer"
                                                        title="Cập nhật số dư sổ theo số dư thực tế mới nhất từ app ngân hàng"
                                                    >
                                                        {syncingBalId === acc.id ? <Loader2 size={8} className="animate-spin" /> : <Sparkles size={8} />}
                                                        Đồng bộ
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </m.div>
                            );
                        })}
                    </AnimatePresence>
                </div>

                {/* Main Tab Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                    <div
                        style={isGlassTheme ? cardGlass : undefined}
                        className="flex items-center p-1 rounded-2xl bg-black/[0.04] dark:bg-white/[0.05] border border-border gap-1"
                    >
                        {[
                            { id: 'notify_settings', label: 'Kết nối LyangNotify & Đọc tiền', icon: BellRing },
                            { id: 'ledger', label: 'Lịch sử giao dịch tài khoản', icon: History },
                        ].map((tab) => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id)}
                                    className={cn(
                                        'px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer',
                                        isActive
                                            ? 'bg-primary text-white shadow-sm'
                                            : 'text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5'
                                    )}
                                >
                                    <Icon size={14} />
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* TAB 1: BANK LEDGER TRANSACTIONS */}
                {activeTab === 'ledger' && (
                    <div className="space-y-4">
                        {/* Sub-mode switcher: App NH Balance Fluctuations vs POS Accounting Ledger */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div
                                style={isGlassTheme ? cardGlass : undefined}
                                className="inline-flex items-center p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-border gap-1"
                            >
                                <button
                                    type="button"
                                    onClick={() => setLedgerSubTab('notify')}
                                    className={cn(
                                        'px-3.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer',
                                        ledgerSubTab === 'notify'
                                            ? 'bg-primary text-white shadow-xs'
                                            : 'text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5'
                                    )}
                                >
                                    <Sparkles size={13} />
                                    Biến động App NH
                                    {notifySummaryCount !== null && (
                                        <span className={cn(
                                            'px-1.5 py-0.2 rounded-md text-[10px] tabular-nums',
                                            ledgerSubTab === 'notify'
                                                ? 'bg-white/20 text-white'
                                                : 'bg-primary/10 text-primary dark:text-emerald-300'
                                        )}>
                                            {notifySummaryCount}
                                        </span>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setLedgerSubTab('pos')}
                                    className={cn(
                                        'px-3.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer',
                                        ledgerSubTab === 'pos'
                                            ? 'bg-primary text-white shadow-xs'
                                            : 'text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5'
                                    )}
                                >
                                    <History size={13} />
                                    Sổ hạch toán POS
                                    <span className={cn(
                                        'px-1.5 py-0.2 rounded-md text-[10px] tabular-nums',
                                        ledgerSubTab === 'pos'
                                            ? 'bg-white/20 text-white'
                                            : 'bg-primary/10 text-primary dark:text-emerald-300'
                                    )}>
                                        {transactions.length}
                                    </span>
                                </button>
                            </div>
                        </div>

                        {ledgerSubTab === 'notify' ? (
                            <BankBalancePanel
                                selectedAccount={selectedAccountObj}
                                bankAccounts={accounts}
                                defaultDatePreset="all"
                                onNotifyToast={(t) => setToast(t)}
                                onLogsSummaryChange={handleNotifySummaryChange}
                                onViewOrder={handleViewOrder}
                                onOrderMatched={() => {
                                    fetchAccounts();
                                    fetchTransactions(selectedAccountId);
                                }}
                            />
                        ) : (
                        <>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2 flex-wrap">
                                <select
                                    className="px-3.5 py-2 bg-white/75 dark:bg-slate-900/60 border border-border rounded-xl outline-none font-bold text-xs text-slate-800 dark:text-white"
                                    value={filterType}
                                    onChange={(e) => setFilterType(e.target.value)}
                                >
                                    <option value="all">Tất cả loại giao dịch</option>
                                    <option value="Deposit">Tiền vào / Nạp tiền</option>
                                    <option value="Withdrawal">Tiền ra / Rút tiền</option>
                                </select>

                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                    <input
                                        type="text"
                                        placeholder="Tìm ghi chú, đối tác, mã HĐ..."
                                        className="pl-9 pr-4 py-2 bg-white/75 dark:bg-slate-900/60 border border-border focus:border-primary rounded-xl outline-none font-semibold text-xs w-64 text-slate-800 dark:text-white"
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-4 text-xs font-black tabular-nums">
                                <span className="text-emerald-600 dark:text-emerald-400">
                                    Thu: +{formatNumber(txTotals.totalIn)}đ
                                </span>
                                <span className="text-rose-600 dark:text-rose-400">
                                    Chi: -{formatNumber(txTotals.totalOut)}đ
                                </span>
                                <span className={txTotals.net >= 0 ? 'text-primary dark:text-emerald-300' : 'text-rose-600'}>
                                    Ròng: {txTotals.net >= 0 ? '+' : ''}{formatNumber(txTotals.net)}đ
                                </span>
                            </div>
                        </div>

                        <div
                            style={isGlassTheme ? cardGlass : undefined}
                            className={cn(
                                'border rounded-2xl overflow-hidden',
                                !isGlassTheme && 'border-border bg-white/60 dark:bg-slate-900/40'
                            )}
                        >
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse min-w-[860px]">
                                    <thead>
                                        <tr className="border-b border-border bg-black/[0.02] dark:bg-white/[0.02] text-[10px] font-black uppercase tracking-wider text-slate-400">
                                            <th className="py-3 px-4 w-36">Thời gian</th>
                                            <th className="py-3 px-4 w-24">Mã GD</th>
                                            <th className="py-3 px-4 w-36">Tài khoản</th>
                                            <th className="py-3 px-4 w-28">Loại</th>
                                            <th className="py-3 px-4">Ghi chú / Đối tác / Hóa đơn</th>
                                            <th className="py-3 px-4 w-36 text-right">Số tiền</th>
                                            <th className="py-3 px-4 w-14"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/70">
                                        {loadingTx ? (
                                            <tr>
                                                <td colSpan="7" className="py-16 text-center text-slate-400 text-xs font-bold">
                                                    <Loader2 size={24} className="animate-spin mx-auto mb-2 text-primary" />
                                                    Đang tải lịch sử giao dịch...
                                                </td>
                                            </tr>
                                        ) : paginatedTransactions.length === 0 ? (
                                            <tr>
                                                <td colSpan="7" className="py-16 text-center text-slate-400 text-xs font-bold">
                                                    Chưa có giao dịch ngân hàng nào phù hợp
                                                </td>
                                            </tr>
                                        ) : (
                                            paginatedTransactions.map((t) => {
                                                const isDep = t.type === 'Deposit';
                                                return (
                                                    <tr
                                                        key={t.id}
                                                        className="group hover:bg-primary/[0.04] dark:hover:bg-white/[0.03] transition-colors"
                                                    >
                                                        <td className="py-3 px-4 text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                                                            {formatDate(t.date)}
                                                        </td>
                                                        <td className="py-3 px-4 text-xs font-black font-mono text-primary dark:text-emerald-300">
                                                            {isDep ? `NT-${t.id}` : `CT-${t.id}`}
                                                        </td>
                                                        <td className="py-3 px-4 text-xs font-black text-slate-800 dark:text-white">
                                                            {t.bank_name}
                                                        </td>
                                                        <td className="py-3 px-4">
                                                            <span className={cn(
                                                                'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase',
                                                                isDep
                                                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                                                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                                            )}>
                                                                {isDep ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}
                                                                {isDep ? 'Tiền vào' : 'Tiền ra'}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 px-4">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                {t.order_id && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleViewOrder(t.order_id)}
                                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-primary text-white text-[10px] font-black cursor-pointer hover:opacity-90"
                                                                    >
                                                                        <Receipt size={10} />
                                                                        #{t.order_display_id || t.order_id}
                                                                    </button>
                                                                )}
                                                                {t.partner_name && (
                                                                    <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-black uppercase">
                                                                        {t.partner_name}
                                                                    </span>
                                                                )}
                                                                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate max-w-md" title={t.note}>
                                                                    {t.note || 'Không có ghi chú'}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className={cn(
                                                            'py-3 px-4 text-right text-sm font-black tabular-nums',
                                                            isDep ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                                                        )}>
                                                            {isDep ? '+' : '-'}{formatNumber(t.amount)} đ
                                                        </td>
                                                        <td className="py-3 px-4 text-right">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteTransaction(t)}
                                                                className="p-1.5 rounded-lg text-slate-300 hover:text-rose-500 hover:bg-rose-500/10 opacity-70 group-hover:opacity-100 transition-all cursor-pointer"
                                                                title="Xóa giao dịch"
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

                            {filteredTransactions.length > txItemsPerPage && (
                                <div className="px-4 py-2.5 border-t border-border flex items-center justify-between text-[11px] font-bold text-slate-500">
                                    <span>
                                        Hiển thị {(txPage - 1) * txItemsPerPage + 1}–{Math.min(txPage * txItemsPerPage, filteredTransactions.length)} / {filteredTransactions.length} giao dịch
                                    </span>
                                    <div className="flex gap-1.5">
                                        <button
                                            type="button"
                                            disabled={txPage === 1}
                                            onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                                            className="px-2.5 py-1 rounded-lg border border-border hover:bg-primary/10 disabled:opacity-40 cursor-pointer"
                                        >
                                            Trước
                                        </button>
                                        <span className="px-2 font-black text-primary">
                                            {txPage} / {Math.ceil(filteredTransactions.length / txItemsPerPage)}
                                        </span>
                                        <button
                                            type="button"
                                            disabled={txPage >= Math.ceil(filteredTransactions.length / txItemsPerPage)}
                                            onClick={() => setTxPage((p) => p + 1)}
                                            className="px-2.5 py-1 rounded-lg border border-border hover:bg-primary/10 disabled:opacity-40 cursor-pointer"
                                        >
                                            Sau
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                        </>
                        )}
                    </div>
                )}

                {/* TAB 3: LYANGNOTIFY SETTINGS */}
                {activeTab === 'notify_settings' && (
                    <BankNotifySettingsCard />
                )}
            </div>

            {/* Add / Edit Account Modal */}
            <Portal>
                <AnimatePresence>
                    {showAccountModal && (
                        <div
                            className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/60"
                            onClick={() => setShowAccountModal(false)}
                        >
                            <m.div
                                initial={{ scale: 0.95, opacity: 0, y: 12 }}
                                animate={{ scale: 1, opacity: 1, y: 0 }}
                                exit={{ scale: 0.95, opacity: 0, y: 12 }}
                                onClick={(e) => e.stopPropagation()}
                                style={isGlassTheme ? modalGlass : undefined}
                                className={cn(
                                    'w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border',
                                    !isGlassTheme && 'bg-white dark:bg-slate-900 border-border'
                                )}
                            >
                                <div className="px-6 py-4 border-b border-border flex justify-between items-center">
                                    <h2 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2.5">
                                        <div className="p-2 bg-primary/10 rounded-xl text-primary">
                                            <Landmark size={18} />
                                        </div>
                                        {modalMode === 'add' ? 'Thêm tài khoản ngân hàng' : 'Cập nhật tài khoản'}
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => setShowAccountModal(false)}
                                        className="p-1.5 hover:bg-black/5 dark:hover:bg-white/10 rounded-xl text-slate-400 cursor-pointer"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                <div className="p-6 space-y-4">
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                            Ngân hàng (Chuẩn VietQR)
                                        </label>
                                        <VietQrBankSelect
                                            value={accountForm.bank_name}
                                            onChange={(val) => setAccountForm({ ...accountForm, bank_name: val })}
                                            placeholder="Chọn hoặc gõ tên ngân hàng..."
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                            Số tài khoản
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-border focus:border-primary rounded-xl outline-none font-bold font-mono text-sm text-slate-900 dark:text-white"
                                            placeholder="VD: 0123456789"
                                            value={accountForm.account_number}
                                            onChange={(e) => setAccountForm({ ...accountForm, account_number: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                            Chủ tài khoản
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-border focus:border-primary rounded-xl outline-none font-bold text-sm uppercase text-slate-900 dark:text-white"
                                            placeholder="NGUYEN VAN A"
                                            value={accountForm.account_holder}
                                            onChange={(e) => setAccountForm({ ...accountForm, account_holder: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                            {modalMode === 'add' ? 'Số dư khởi tạo' : 'Số dư hiện tại'}
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                className="w-full px-4 py-2.5 pr-12 bg-slate-50 dark:bg-slate-800 border border-border focus:border-primary rounded-xl outline-none font-black font-mono text-lg text-right text-slate-900 dark:text-white"
                                                placeholder="0"
                                                value={formatNumber(accountForm.balance)}
                                                onChange={(e) => setAccountForm({ ...accountForm, balance: parseFloat(e.target.value.replace(/,/g, '')) || 0 })}
                                            />
                                            <span className="absolute right-4 top-1/2 -translate-y-1/2 font-black text-slate-400 text-xs">đ</span>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleSaveAccount}
                                        className="w-full py-3.5 bg-gradient-to-r from-[#2d5016] to-[#4a7c59] text-white rounded-2xl font-black text-xs uppercase tracking-widest active:scale-[0.99] transition-all mt-2 cursor-pointer shadow-sm"
                                    >
                                        Xác nhận lưu tài khoản
                                    </button>
                                </div>
                            </m.div>
                        </div>
                    )}
                </AnimatePresence>
            </Portal>

            {/* Record Transaction Modal */}
            <Portal>
                <AnimatePresence>
                    {showTransactionModal && (
                        <div
                            className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/60"
                            onClick={() => setShowTransactionModal(false)}
                        >
                            <m.div
                                initial={{ scale: 0.95, opacity: 0, y: 12 }}
                                animate={{ scale: 1, opacity: 1, y: 0 }}
                                exit={{ scale: 0.95, opacity: 0, y: 12 }}
                                onClick={(e) => e.stopPropagation()}
                                style={isGlassTheme ? modalGlass : undefined}
                                className={cn(
                                    'w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border',
                                    !isGlassTheme && 'bg-white dark:bg-slate-900 border-border'
                                )}
                            >
                                <div className="px-6 py-4 border-b border-border flex justify-between items-center">
                                    <h2 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2.5">
                                        <div className="p-2 bg-primary/10 rounded-xl text-primary">
                                            <RefreshCcw size={18} />
                                        </div>
                                        Lập giao dịch ngân hàng
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => setShowTransactionModal(false)}
                                        className="p-1.5 hover:bg-black/5 dark:hover:bg-white/10 rounded-xl text-slate-400 cursor-pointer"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                <div className="p-6 space-y-4">
                                    <div className="p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl grid grid-cols-2 gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setTransactionForm({ ...transactionForm, type: 'Deposit' })}
                                            className={cn(
                                                'py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                                                transactionForm.type === 'Deposit'
                                                    ? 'bg-emerald-600 text-white shadow-xs'
                                                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                                            )}
                                        >
                                            <ArrowDownLeft size={15} /> Tiền vào (Nạp)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setTransactionForm({ ...transactionForm, type: 'Withdrawal' })}
                                            className={cn(
                                                'py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                                                transactionForm.type === 'Withdrawal'
                                                    ? 'bg-rose-600 text-white shadow-xs'
                                                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                                            )}
                                        >
                                            <ArrowUpRight size={15} /> Tiền ra (Rút)
                                        </button>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                            Tài khoản ngân hàng
                                        </label>
                                        <select
                                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-border focus:border-primary rounded-xl outline-none font-bold text-xs text-slate-900 dark:text-white"
                                            value={transactionForm.account_id}
                                            onChange={(e) => setTransactionForm({ ...transactionForm, account_id: e.target.value })}
                                        >
                                            <option value="">Chọn tài khoản...</option>
                                            {accounts.map((a) => (
                                                <option key={a.id} value={a.id}>
                                                    {a.bank_name} — {a.account_number}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                            Số tiền giao dịch
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                className={cn(
                                                    'w-full px-4 py-3 pr-12 bg-slate-50 dark:bg-slate-800 border border-border focus:border-primary rounded-2xl outline-none font-black font-mono text-2xl text-right',
                                                    transactionForm.type === 'Deposit' ? 'text-emerald-600' : 'text-rose-600'
                                                )}
                                                placeholder="0"
                                                value={formatNumber(transactionForm.amount)}
                                                onChange={(e) => setTransactionForm({ ...transactionForm, amount: parseFloat(e.target.value.replace(/,/g, '')) || 0 })}
                                                onFocus={(e) => e.target.select()}
                                            />
                                            <span className="absolute right-4 top-1/2 -translate-y-1/2 font-black text-slate-400 text-xs">đ</span>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                            Nội dung ghi chú
                                        </label>
                                        <textarea
                                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-border focus:border-primary rounded-xl outline-none font-semibold text-xs text-slate-900 dark:text-white h-20 resize-none"
                                            placeholder="Ghi chú về giao dịch này..."
                                            value={transactionForm.note}
                                            onChange={(e) => setTransactionForm({ ...transactionForm, note: e.target.value })}
                                        />
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleRecordTransaction}
                                        className={cn(
                                            'w-full py-3.5 text-white rounded-2xl font-black text-xs uppercase tracking-widest active:scale-[0.99] transition-all cursor-pointer shadow-sm',
                                            transactionForm.type === 'Deposit' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                                        )}
                                    >
                                        Xác nhận giao dịch
                                    </button>
                                </div>
                            </m.div>
                        </div>
                    )}
                </AnimatePresence>
            </Portal>

            <OrderDetailViewModal
                isOpen={!!viewingOrder}
                order={viewingOrder}
                onClose={() => setViewingOrder(null)}
                type="Sale"
            />

            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
            {confirm && (
                <ConfirmModal
                    isOpen={!!confirm}
                    title={confirm.title}
                    message={confirm.message}
                    onConfirm={confirm.onConfirm}
                    onCancel={() => setConfirm(null)}
                    onClose={() => setConfirm(null)}
                    type={confirm.type}
                />
            )}
        </div>
    );
}
