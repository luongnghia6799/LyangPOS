import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react';
import axios from 'axios';
import CustomSelect from '../../components/forms/CustomSelect';
import {
    Droplets, Wheat, Coins, Leaf, Sprout, BarChart3, Tag, ShoppingBag,
    Calendar, FileText, Search, RefreshCw, Printer, AlertCircle, Package,
    ArrowUpRight, ArrowDownRight, ArrowDownLeft, Filter, Download, ChevronLeft, ChevronRight,
    CreditCard, Users, X, FileSpreadsheet
} from 'lucide-react';
import { m, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';
import OrderEditPopup from '../../components/modals/OrderEditPopup';
import Toast from '../../components/widgets/Toast';
import Portal from '../../components/widgets/Portal';
import CustomDatePicker from '../../components/forms/CustomDatePicker';
import POSPartnerDropdown from '../../components/pos/POSPartnerDropdown';
import ProductSearchItem from '../../components/pos/ProductSearchItem';
import ResizableDropdownContainer from '../../components/widgets/ResizableDropdownContainer';

const getTodayStr = (d = new Date()) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const TabButton = ({ active, onClick, icon, label }) => (
    <button
        type="button"
        onClick={onClick}
        className={cn(
            "relative px-4 py-2 rounded-xl text-xs font-extrabold tracking-wide transition-colors duration-200 flex items-center gap-2 cursor-pointer whitespace-nowrap select-none",
            active
                ? 'text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-emerald-300'
        )}
    >
        {active && (
            <m.div
                layoutId="summaryTabIndicator"
                className="absolute inset-0 rounded-xl bg-gradient-to-r from-primary via-[#3a681d] to-primary dark:from-emerald-600 dark:via-emerald-500 dark:to-emerald-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_6px_16px_-6px_rgba(45,80,22,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_6px_16px_-6px_rgba(16,185,129,0.45)] border border-white/15"
                transition={{ type: "spring", stiffness: 420, damping: 32, mass: 0.7 }}
            />
        )}
        <span className={cn(
            "relative z-10 flex items-center gap-2 transition-transform duration-200",
            active ? "scale-[1.01]" : "opacity-85 hover:opacity-100"
        )}>
            {icon}
            <span>{label}</span>
        </span>
    </button>
);

const KPICard = ({ title, value, isMoney = true, icon }) => (
    <m.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className={cn(
            "relative group overflow-hidden rounded-2xl px-3.5 py-2.5 border border-[var(--border-color)] pos-card transition-all duration-300 bg-[var(--card-bg)] flex items-center gap-2.5 shadow-[var(--shadow-card)]"
        )}
    >
        <div className="p-2 bg-primary/10 dark:bg-primary/20 rounded-xl text-primary shrink-0">
            {icon}
        </div>
        <div className="min-w-0 flex-1">
            <h3 className="text-[8.5px] font-black uppercase tracking-[0.12em] text-[var(--text-muted)] truncate leading-none mb-1">{title}</h3>
            <div className="text-sm font-black tracking-tight flex items-baseline gap-0.5 text-foreground leading-none truncate tabular-nums">
                {isMoney ? (Number(value) || 0).toLocaleString() : value}
                {isMoney && <span className="text-[9px] font-bold opacity-60">₫</span>}
            </div>
        </div>
    </m.div>
);


const Summary = () => {
    const [activeTab, setActiveTab] = useState(() => {
        const saved = localStorage.getItem('summary_activeTab');
        return (saved && saved !== 'transactions') ? saved : 'partner';
    });
    const [editingOrder, setEditingOrder] = useState(null);
    const [toast, setToast] = useState(null);

    useEffect(() => {
        localStorage.setItem('summary_activeTab', activeTab);
    }, [activeTab]);

    const handleEditOrder = async (item, partnerObj = null) => {
        if (!item) return;
        const idToCheck = item.display_id || item.ref_id || '';
        const isVoucher = item.isVoucher || item.category === 'Voucher' || (idToCheck.startsWith('PT-')) || (idToCheck.startsWith('PC-'));

        if (isVoucher) {
            setToast({ message: `Đây là phiếu thu/chi (${idToCheck}). Vui lòng xem chi tiết tại tab Sổ Quỹ.`, type: 'info' });
            return;
        }

        let orderToEdit = item;
        const orderId = item.id || item.order_id;
        const displayId = idToCheck;

        try {
            if (orderId) {
                const res = await axios.get(`/api/orders/${orderId}`);
                if (res.data) orderToEdit = res.data;
            } else if (displayId) {
                const searchId = displayId.replace('#', '');
                const res = await axios.get(`/api/orders`, { params: { search_id: searchId } });
                const found = Array.isArray(res.data) ? res.data.find(o => o.display_id === displayId) : (res.data.items || []).find(o => o.display_id === displayId);
                if (found) orderToEdit = found;
            }
        } catch (err) {
            console.error("Error fetching full order details in Summary:", err);
        }

        if (orderToEdit) {
            if (partnerObj && !orderToEdit.partner) {
                orderToEdit = {
                    ...orderToEdit,
                    partner: partnerObj,
                    partner_id: orderToEdit.partner_id || partnerObj.id,
                    partner_name: orderToEdit.partner_name || partnerObj.name
                };
            }
            setEditingOrder(orderToEdit);
        }
    };

    return (
        <div className="pt-2 px-4 pb-2 w-full transition-colors h-full overflow-hidden flex flex-col font-sans relative">
            <div className="flex-1 min-h-0 flex flex-col gap-2.5">
                <div className="no-print shrink-0 pt-0.5">
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 relative z-10">
                        <div>
                            <h1 className="text-2xl md:text-3xl font-black text-primary uppercase tracking-tight flex items-center gap-2.5 leading-snug pt-0.5">
                                <FileText className="text-primary shrink-0" size={26} />
                                Sổ giao dịch & đối soát
                            </h1>
                            <div className="flex items-center gap-2 mt-0.5">
                                <span className="px-1.5 py-0.5 bg-primary/10 text-primary text-[9px] font-black uppercase rounded-md tracking-tighter">LyangPOS</span>
                                <span className="w-1 h-1 rounded-full bg-primary/60" />
                                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Theo dõi dòng tiền, công nợ đối tác và nhật ký biến động kho</p>
                            </div>
                        </div>
                        <div className="pos-tabs-strip pos-card flex p-1 bg-primary/[0.06] dark:bg-primary/[0.12] border border-primary/20 dark:border-emerald-400/20 rounded-2xl relative self-stretch lg:self-auto overflow-x-auto no-scrollbar gap-1 ">
                            <TabButton active={activeTab === 'partner'} onClick={() => setActiveTab('partner')} icon={<Users className="w-3.5 h-3.5" />} label="Công Nợ Đối Tác" />
                            <TabButton active={activeTab === 'inventory'} onClick={() => setActiveTab('inventory')} icon={<Package className="w-3.5 h-3.5" />} label="Nhật Ký Kho Hàng" />
                            <TabButton active={activeTab === 'product_movement'} onClick={() => setActiveTab('product_movement')} icon={<BarChart3 className="w-3.5 h-3.5" />} label="Biến Động Hàng Hóa" />
                        </div>
                    </div>
                </div>

                <div className="flex-1 min-h-0 overflow-hidden relative z-20">
                    <AnimatePresence mode="wait">
                        <m.div
                            key={activeTab}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                            className="h-full"
                        >
                            {activeTab === 'partner' && <PartnerLedger onEditOrder={handleEditOrder} />}
                            {activeTab === 'inventory' && <InventoryJournal onEditOrder={handleEditOrder} />}
                            {activeTab === 'product_movement' && <ProductMovementReport onEditOrder={handleEditOrder} />}
                        </m.div>
                    </AnimatePresence>
                </div>
            </div>

            <OrderEditPopup
                isOpen={Boolean(editingOrder)}
                order={editingOrder}
                partner={editingOrder?.partner}
                onClose={() => setEditingOrder(null)}
                onSave={() => {
                    setEditingOrder(null);
                    setToast({ message: "Đã cập nhật đơn hàng thành công!", type: "success" });
                }}
            />
            <AnimatePresence>
                {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
            </AnimatePresence>
        </div>
    );
};

// --- Sub-components ---

const TransactionJournal = ({ onEditOrder }) => {
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [kpis, setKpis] = useState({ revenue: 0, expense: 0, count: 0, customerDebt: 0, supplierDebt: 0 });

    const [startDate, setStartDate] = useState(() => {
        const saved = localStorage.getItem('summary_transactions_startDate');
        if (saved) return saved;
        const d = new Date();
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
        const monday = new Date(d.setDate(diff));
        return getTodayStr(monday);
    });

    const [endDate, setEndDate] = useState(() => localStorage.getItem('summary_transactions_endDate') || getTodayStr());
    const [type, setType] = useState(() => localStorage.getItem('summary_transactions_type') || 'All');
    const [searchTerm, setSearchTerm] = useState(() => localStorage.getItem('summary_transactions_searchTerm') || '');
    const [partnerTerm, setPartnerTerm] = useState(() => localStorage.getItem('summary_transactions_partnerTerm') || '');
    const [page, setPage] = useState(() => Number(localStorage.getItem('summary_transactions_page')) || 1);
    const [pageSize, setPageSize] = useState(() => Number(localStorage.getItem('summary_transactions_pageSize')) || 20);

    useEffect(() => {
        localStorage.setItem('summary_transactions_startDate', startDate);
        localStorage.setItem('summary_transactions_endDate', endDate);
        localStorage.setItem('summary_transactions_type', type);
        localStorage.setItem('summary_transactions_searchTerm', searchTerm);
        localStorage.setItem('summary_transactions_partnerTerm', partnerTerm);
        localStorage.setItem('summary_transactions_page', page.toString());
        localStorage.setItem('summary_transactions_pageSize', pageSize.toString());
    }, [startDate, endDate, type, searchTerm, partnerTerm, page, pageSize]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const orderParams = { start_date: startDate, end_date: endDate, type: type === 'All' ? null : type, search_id: searchTerm, search_partner: partnerTerm };
            const voucherParams = { start_date: startDate, end_date: endDate, search_partner: partnerTerm, search_id: searchTerm };

            const [resOrders, resVouchers, resStats] = await Promise.all([
                axios.get('/api/orders', { params: orderParams }),
                axios.get('/api/cash-vouchers', { params: voucherParams }),
                axios.get('/api/dashboard-stats')
            ]);

            const orders = Array.isArray(resOrders.data) ? resOrders.data : (resOrders.data.items || []);
            const vouchers = Array.isArray(resVouchers.data) ? resVouchers.data : (resVouchers.data.items || []);

            const combined = [
                ...orders.map(o => ({ ...o, isVoucher: false })),
                ...vouchers.map(v => ({
                    ...v,
                    isVoucher: true,
                    display_id: v.type === 'Receipt' ? `PT-${v.id}` : `PC-${v.id}`,
                    total_amount: v.amount,
                    partner_name: v.partner_name || 'Hệ thống'
                }))
            ].sort((a, b) => new Date(b.date) - new Date(a.date));

            // Client-side fallback filter if backend doesn't support it for some reason or for manual vouchers with no clear partner object (though backend filter is preferred)
            const filtered = partnerTerm
                ? combined.filter(t => (t.partner_name || '').toLowerCase().includes(partnerTerm.toLowerCase()))
                : combined;

            setTransactions(filtered);
            let rev = 0, exp = 0;
            combined.forEach(item => {
                if (item.isVoucher) {
                    if (item.type === 'Receipt') rev += item.total_amount;
                    else exp += item.total_amount;
                } else {
                    if (item.type === 'Sale') rev += item.amount_paid;
                    if (item.type === 'Purchase') exp += item.amount_paid;
                }
            });
            setKpis({
                revenue: rev,
                expense: exp,
                count: combined.length,
                customerDebt: resStats.data.customer_debt || 0,
                supplierDebt: resStats.data.supplier_debt || 0
            });
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { setPage(1); fetchData(); }, [startDate, endDate, type, searchTerm, partnerTerm]);

    const totalPages = Math.ceil(transactions.length / pageSize);
    const pagedTransactions = transactions.slice((page - 1) * pageSize, page * pageSize);

    return (
        <div className="flex flex-col h-full overflow-hidden">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 mb-3 pt-1 px-1">
                <KPICard title="Tổng Thu Tiền" value={kpis.revenue} icon={<ArrowUpRight size={16} strokeWidth={3} />} />
                <KPICard title="Tổng Chi Tiền" value={kpis.expense} icon={<ArrowDownRight size={16} strokeWidth={3} />} />
                <KPICard title="Giao Dịch" value={kpis.count} isMoney={false} icon={<FileText size={16} strokeWidth={3} />} />
                <KPICard title="Tổng Phải Thu" value={kpis.customerDebt} icon={<Coins size={16} strokeWidth={3} />} />
                <KPICard title="Tổng Phải Trả" value={kpis.supplierDebt} icon={<CreditCard size={16} strokeWidth={3} />} />
            </div>

            <div className="bg-transparent p-4 rounded-2xl border border-border mb-4 flex flex-wrap gap-4 items-center shadow-none relative z-50">
                <div className="flex items-center gap-2">
                    <CustomDatePicker max={getTodayStr()} value={startDate} onChange={e => { setStartDate(e.target.value); setPage(1); }} />
                    <span className="text-gray-400 font-bold">→</span>
                    <CustomDatePicker max={getTodayStr()} value={endDate} onChange={e => { setEndDate(e.target.value); setPage(1); }} />
                </div>
                <CustomSelect
                    className="border-0 border-b border-border rounded-none px-0 py-1 min-w-[120px]"
                    value={type}
                    onChange={e => { setType(e.target.value); setPage(1); }}
                    options={[
                        { value: "All", label: "Tất cả loại" },
                        { value: "Sale", label: "Chỉ Bán Hàng" },
                        { value: "Purchase", label: "Chỉ Nhập Hàng" }
                    ]}
                />
                <div className="flex-1 min-w-[180px] relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                    <input type="text" placeholder="Mã chứng từ..." className="w-full pl-9 pr-4 py-2 bg-transparent border border-border rounded-xl text-sm outline-none focus:ring-1 ring-primary/20 font-medium" value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setPage(1); }} />
                </div>
                <div className="flex-1 min-w-[180px] relative">
                    <Users className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                    <input type="text" placeholder="Tên khách hàng..." className="w-full pl-9 pr-4 py-2 bg-transparent border border-border rounded-xl text-sm outline-none focus:ring-1 ring-primary/20 font-medium" value={partnerTerm} onChange={e => { setPartnerTerm(e.target.value); setPage(1); }} />
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-muted uppercase">Hiển thị:</span>
                    <CustomSelect
                        className="border-0 border-b border-border rounded-none px-0 py-1 min-w-[60px]"
                        value={pageSize}
                        onChange={e => { setPageSize(parseInt(e.target.value)); setPage(1); }}
                        options={[
                            { value: 20, label: "20" },
                            { value: 50, label: "50" },
                            { value: 100, label: "100" }
                        ]}
                    />
                </div>
                <button onClick={fetchData} className="p-2 hover:bg-primary/10 rounded-xl text-primary transition-colors border border-transparent hover:border-border">
                    <RefreshCw className="w-4 h-4" />
                </button>
            </div>

            <div className="flex-1 bg-transparent rounded-2xl border border-border overflow-hidden flex flex-col shadow-none">
                <div className="overflow-auto flex-1">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-primary/5 border-b border-border sticky top-0 z-10 print:hidden text-[10px] font-black tracking-widest text-muted uppercase">
                            <tr className="border-none">
                                <th className="py-4 px-6 text-center border-r border-border">Ngày giờ</th>
                                <th className="py-4 px-6 text-center border-r border-border">Chứng Từ</th>
                                <th className="py-4 px-6 text-center border-r border-border">Loại</th>
                                <th className="py-4 px-6 text-center border-r border-border">Đối Tác</th>
                                <th className="py-4 px-6 text-center border-r border-border">Giá Trị</th>
                                <th className="py-4 px-6 text-center">Ghi Chú</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {loading ? (
                                <tr className="animate-shimmer-fast"><td colSpan="6" className="text-center py-10 font-black opacity-50">Đang tải dữ liệu, vui lòng chờ...</td></tr>
                            ) : transactions.length === 0 ? (
                                <tr><td colSpan="6" className="text-center py-10">Không có dữ liệu</td></tr>
                            ) : (
                                pagedTransactions.map((item) => (
                                    <tr
                                        key={`${item.isVoucher ? 'v' : 'o'}-${item.id}`}
                                        className="hover:bg-primary/5 transition-colors border-b border-border cursor-pointer"
                                    >
                                        <td className="px-6 py-3 text-xs text-center">{new Date(item.date).toLocaleString('vi-VN')}</td>
                                        <td className="px-6 py-3 font-bold text-primary text-center hover:underline" onClick={() => onEditOrder(item)}>
                                            {item.display_id}
                                        </td>
                                        <td className="px-6 py-3 text-center">
                                            <span className={cn(
                                                "px-2 py-1 rounded-md text-[10px] font-black uppercase whitespace-nowrap shadow-sm border",
                                                item.type === 'Sale' && item.payment_method !== 'Debt' && "bg-emerald-100 text-emerald-700 border-emerald-200",
                                                item.type === 'Sale' && item.payment_method === 'Debt' && "bg-purple-100 text-purple-700 border-purple-200",
                                                item.type === 'Purchase' && item.is_consignment && "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400",
                                                item.type === 'Purchase' && !item.is_consignment && item.payment_method !== 'Debt' && "bg-amber-100 text-amber-700 border-amber-200",
                                                item.type === 'Purchase' && !item.is_consignment && item.payment_method === 'Debt' && "bg-orange-100 text-orange-700 border-orange-200",
                                                item.type === 'Receipt' && "bg-blue-100 text-blue-700 border-blue-200",
                                                item.type === 'Payment' && "bg-rose-100 text-rose-700 border-rose-200"
                                            )}>
                                                {item.isVoucher
                                                    ? (item.type === 'Receipt' ? 'Phiếu thu' : 'Phiếu chi')
                                                    : `${item.type === 'Sale' ? 'Bán hàng' : (item.is_consignment ? 'Hàng gửi kho' : 'Nhập hàng')} • ${item.payment_method === 'Debt' ? 'Ghi nợ' : (item.payment_method || 'Tiền mặt')}`}
                                            </span>
                                        </td>
                                        <td className="px-6 py-3 font-medium text-center">{item.partner_name}</td>
                                        <td className="px-6 py-3 text-center font-black">{(item.total_amount || 0).toLocaleString()} ₫</td>
                                        <td className="px-6 py-3 text-xs italic opacity-60 truncate max-w-xs text-center">{item.note}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {transactions.length > 0 && (
                    <div className="px-6 py-4 border-t border-border flex justify-between items-center bg-transparent">
                        <div className="text-xs font-bold text-muted">
                            Hiển thị <span className="text-primary">{(page - 1) * pageSize + 1} - {Math.min(page * pageSize, transactions.length)}</span> trên tổng số <span className="text-primary">{transactions.length}</span> giao dịch
                        </div>
                        <div className="flex items-center gap-1.5">
                            <button
                                disabled={page === 1}
                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                className="px-4 py-2 border border-border rounded-xl text-[10px] font-black uppercase tracking-widest disabled:opacity-30 hover:bg-primary/10 transition-all text-primary"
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
                                                "w-9 h-9 rounded-xl text-xs font-black transition-all",
                                                page === pNum
                                                    ? "bg-primary text-white border-0"
                                                    : "hover:bg-primary/10 text-muted border border-border"
                                            )}
                                        >
                                            {pNum}
                                        </button>
                                    );
                                }
                                if (pNum === page - 3 || pNum === page + 3) return <span key={pNum} className="px-1 text-muted">...</span>;
                                return null;
                            })}
                            <button
                                disabled={page === totalPages}
                                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                className="px-4 py-2 border border-border rounded-xl text-[10px] font-black uppercase tracking-widest disabled:opacity-30 hover:bg-primary/10 transition-all text-primary"
                            >
                                Sau
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

const useAnchorDropdownCoords = (anchorRef, isOpen, preferredWidth = 480) => {
    const [coords, setCoords] = useState(null);

    useLayoutEffect(() => {
        if (!isOpen) return;
        const update = () => {
            if (!anchorRef.current) return;
            const rect = anchorRef.current.getBoundingClientRect();
            const vw = window.innerWidth;
            const targetW = Math.min(preferredWidth, Math.max(vw - 16, 200));
            const left = Math.max(8, Math.min(rect.left, vw - targetW - 8));
            setCoords({
                top: rect.bottom + 8,
                left,
                width: rect.width,
            });
        };
        update();
        const onScroll = (e) => {
            if (e?.target?.closest?.('[data-resizable-dropdown="true"]')) return;
            update();
        };
        const ro = typeof ResizeObserver !== 'undefined' && anchorRef.current
            ? new ResizeObserver(update)
            : null;
        if (ro && anchorRef.current) ro.observe(anchorRef.current);
        window.addEventListener('resize', update);
        window.addEventListener('scroll', onScroll, true);
        return () => {
            ro?.disconnect();
            window.removeEventListener('resize', update);
            window.removeEventListener('scroll', onScroll, true);
        };
    }, [anchorRef, isOpen, preferredWidth]);

    return coords;
};

const normalizeSearchStr = (str) =>
    (str || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().trim();

const PartnerLedgerSearchBox = React.memo(({ selectedPartner, onSelectPartner }) => {
    const [allPartners, setAllPartners] = useState([]);
    const [loadingList, setLoadingList] = useState(false);
    const [search, setSearch] = useState('');
    const [showList, setShowList] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const wrapRef = useRef(null);
    const scrollRef = useRef(null);
    const dropdownCoords = useAnchorDropdownCoords(wrapRef, showList, 480);

    useEffect(() => {
        let active = true;
        setLoadingList(true);
        axios.get('/api/partners')
            .then(res => {
                if (!active) return;
                const list = Array.isArray(res.data) ? res.data : (res.data?.items || []);
                setAllPartners(list);
            })
            .catch(console.error)
            .finally(() => { if (active) setLoadingList(false); });
        return () => { active = false; };
    }, []);

    useEffect(() => {
        const handleOutside = (e) => {
            if (
                wrapRef.current &&
                !wrapRef.current.contains(e.target) &&
                !e.target.closest?.('#summary-partner-dropdown')
            ) {
                setShowList(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    const filteredPartners = useMemo(() => {
        const q = normalizeSearchStr(search);
        if (!q) return allPartners.slice(0, 30);
        const tokens = q.split(/\s+/).filter(Boolean);
        const matched = [];
        for (let i = 0; i < allPartners.length; i++) {
            const p = allPartners[i];
            const hay = normalizeSearchStr(`${p.name || ''} ${p.phone || ''} ${p.address || ''}`);
            if (tokens.every(t => hay.includes(t))) {
                matched.push(p);
                if (matched.length >= 30) break;
            }
        }
        return matched;
    }, [allPartners, search]);

    const handleSelect = useCallback((p) => {
        onSelectPartner(p);
        setSearch('');
        setShowList(false);
        setActiveIndex(0);
    }, [onSelectPartner]);

    return (
        <div className="relative w-full sm:w-80 lg:w-96 shrink-0" ref={wrapRef}>
            <div className="flex items-center gap-2 bg-white/80 dark:bg-slate-900/60 px-3 py-2 rounded-xl border border-primary/20 dark:border-slate-700 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10 transition-all">
                <Search size={14} className="text-primary/65 dark:text-emerald-400 shrink-0" />
                <input
                    type="text"
                    placeholder={selectedPartner ? `Đổi đối tác (Đang xem: ${selectedPartner.name})...` : (loadingList ? "Đang tải đối tác..." : "Tìm & chọn đối tác (tên, SĐT)...")}
                    className="bg-transparent font-bold text-xs text-slate-800 dark:text-slate-100 outline-none w-full placeholder:text-slate-400 placeholder:font-semibold"
                    value={search}
                    onChange={e => { setSearch(e.target.value); setShowList(true); setActiveIndex(0); }}
                    onFocus={() => setShowList(true)}
                    onKeyDown={e => {
                        if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            setShowList(true);
                            setActiveIndex(prev => Math.min(prev + 1, Math.max(0, filteredPartners.length - 1)));
                        } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            setActiveIndex(prev => Math.max(prev - 1, 0));
                        } else if (e.key === 'Escape') {
                            setShowList(false);
                        } else if (e.key === 'Enter' && showList && filteredPartners[activeIndex]) {
                            e.preventDefault();
                            handleSelect(filteredPartners[activeIndex]);
                        }
                    }}
                />
                {search && (
                    <button
                        type="button"
                        onClick={() => { setSearch(''); setActiveIndex(0); }}
                        className="text-slate-400 hover:text-slate-600 p-0.5 rounded-full cursor-pointer"
                        title="Xóa tìm kiếm"
                    >
                        <X size={13} />
                    </button>
                )}
            </div>
            <POSPartnerDropdown
                id="summary-partner-dropdown"
                usePortal
                isOpen={showList}
                coords={dropdownCoords}
                searchQuery={search}
                filteredPartners={filteredPartners}
                activeIndex={activeIndex}
                scrollRef={scrollRef}
                onHover={setActiveIndex}
                onSelectPartner={handleSelect}
                showRetailOption={false}
                defaultWidth={480}
            />
        </div>
    );
});

const InventoryProductSearchBox = React.memo(({ selectedProduct, onSelectProduct }) => {
    const [allProducts, setAllProducts] = useState([]);
    const [loadingList, setLoadingList] = useState(false);
    const [search, setSearch] = useState('');
    const [showList, setShowList] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const wrapRef = useRef(null);
    const scrollRef = useRef(null);
    const dropdownCoords = useAnchorDropdownCoords(wrapRef, showList, 600);

    useEffect(() => {
        let active = true;
        setLoadingList(true);
        axios.get('/api/products')
            .then(res => {
                if (!active) return;
                const list = Array.isArray(res.data) ? res.data : (res.data?.items || res.data?.products || []);
                setAllProducts(list);
            })
            .catch(console.error)
            .finally(() => { if (active) setLoadingList(false); });
        return () => { active = false; };
    }, []);

    useEffect(() => {
        const handleOutside = (e) => {
            if (
                wrapRef.current &&
                !wrapRef.current.contains(e.target) &&
                !e.target.closest?.('#inventory-journal-product-dropdown')
            ) {
                setShowList(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    const filteredProducts = useMemo(() => {
        const q = normalizeSearchStr(search);
        if (!q) return allProducts.slice(0, 30);
        const tokens = q.split(/\s+/).filter(Boolean);
        const matched = [];
        for (let i = 0; i < allProducts.length; i++) {
            const p = allProducts[i];
            const hay = normalizeSearchStr(`${p.name || ''} ${p.barcode || ''} ${p.sku || ''} ${p.brand || ''}`);
            if (tokens.every(t => hay.includes(t))) {
                matched.push(p);
                if (matched.length >= 30) break;
            }
        }
        return matched;
    }, [allProducts, search]);

    const handleSelect = useCallback((p) => {
        onSelectProduct(p);
        setSearch('');
        setShowList(false);
        setActiveIndex(0);
    }, [onSelectProduct]);

    return (
        <div className="relative w-full sm:w-80 lg:w-[420px] shrink-0" ref={wrapRef}>
            <div className="flex items-center gap-2 bg-white/80 dark:bg-slate-900/60 px-3 py-2 rounded-xl border border-primary/20 dark:border-slate-700 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10 transition-all">
                <Search size={14} className="text-primary/65 dark:text-emerald-400 shrink-0" />
                <input
                    type="text"
                    placeholder={selectedProduct ? `Đổi sản phẩm (Đang xem: ${selectedProduct.name})...` : (loadingList ? "Đang tải sản phẩm..." : "Tìm & chọn sản phẩm (tên, mã)...")}
                    className="bg-transparent font-bold text-xs text-slate-800 dark:text-slate-100 outline-none w-full placeholder:text-slate-400 placeholder:font-semibold"
                    value={search}
                    onChange={e => { setSearch(e.target.value); setShowList(true); setActiveIndex(0); }}
                    onFocus={() => setShowList(true)}
                    onKeyDown={e => {
                        if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            setShowList(true);
                            setActiveIndex(prev => Math.min(prev + 1, Math.max(0, filteredProducts.length - 1)));
                        } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            setActiveIndex(prev => Math.max(prev - 1, 0));
                        } else if (e.key === 'Escape') {
                            setShowList(false);
                        } else if (e.key === 'Enter' && showList && filteredProducts[activeIndex]) {
                            e.preventDefault();
                            handleSelect(filteredProducts[activeIndex]);
                        }
                    }}
                />
                {search && (
                    <button
                        type="button"
                        onClick={() => { setSearch(''); setActiveIndex(0); }}
                        className="text-slate-400 hover:text-slate-600 p-0.5 rounded-full cursor-pointer"
                        title="Xóa tìm kiếm"
                    >
                        <X size={13} />
                    </button>
                )}
            </div>
            <Portal zIndex={400000}>
                <AnimatePresence>
                    {showList && dropdownCoords && (
                        <ResizableDropdownContainer
                            key="inventory-journal-product-dropdown"
                            id="inventory-journal-product-dropdown"
                            dropdownKey="inventory-journal-product-dropdown"
                            storageKey="pos_product_dropdown_size"
                            coords={dropdownCoords}
                            defaultWidth={600}
                            defaultMaxHeight={420}
                            className="!z-[3000] frosted-glass dropdown-frosted-glass"
                            scrollRef={scrollRef}
                            itemCount={filteredProducts.length}
                        >
                            {loadingList && filteredProducts.length === 0 ? (
                                <div className="p-5 text-center text-xs font-bold text-slate-400">Đang tải danh sách sản phẩm...</div>
                            ) : filteredProducts.length === 0 ? (
                                <div className="p-5 text-center text-xs font-bold text-slate-400 italic">Không tìm thấy sản phẩm phù hợp</div>
                            ) : (
                                filteredProducts.map((p, idx) => (
                                    <ProductSearchItem
                                        key={p.id}
                                        product={p}
                                        index={idx}
                                        isActive={activeIndex === idx}
                                        accountingEnabled={false}
                                        onHover={setActiveIndex}
                                        onSelect={handleSelect}
                                    />
                                ))
                            )}
                        </ResizableDropdownContainer>
                    )}
                </AnimatePresence>
            </Portal>
        </div>
    );
});

const PartnerLedger = ({ onEditOrder }) => {
    const [selectedPartner, setSelectedPartner] = useState(() => {
        const saved = localStorage.getItem('summary_partner_selectedPartner');
        return saved ? JSON.parse(saved) : null;
    });
    const [ledger, setLedger] = useState([]);
    const [loading, setLoading] = useState(false);
    const [stats, setStats] = useState({ customerDebt: 0, supplierDebt: 0 });
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [filterType, setFilterType] = useState('all');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);

    useEffect(() => {
        setPage(1);
    }, [selectedPartner?.id, startDate, endDate, filterType]);

    useEffect(() => {
        localStorage.setItem('summary_partner_selectedPartner', JSON.stringify(selectedPartner));
    }, [selectedPartner]);

    useEffect(() => {
        axios.get('/api/dashboard-stats')
            .then(res => setStats({
                customerDebt: res.data.customer_debt || 0,
                supplierDebt: res.data.supplier_debt || 0
            }))
            .catch(console.error);
    }, []);

    const selectPartner = useCallback(async (p, start = startDate, end = endDate, type = filterType) => {
        if (!p) return;
        setSelectedPartner(p);
        setLoading(true);
        try {
            const params = {};
            if (start) params.start_date = start;
            if (end) params.end_date = end;
            if (type && type !== 'all') params.filter_type = type;
            const res = await axios.get(`/api/partners/${p.id}/ledger`, { params });
            setLedger(res.data.ledger || []);

            // Đồng bộ số dư nợ mới nhất từ sổ phụ
            if (res.data.current_balance !== undefined) {
                const latestBalance = res.data.current_balance;
                setSelectedPartner(prev => ({
                    ...(prev || p),
                    ...(res.data.partner || {}),
                    debt_balance: latestBalance
                }));
            }
        } catch (err) { console.error(err); }
        setLoading(false);
    }, [startDate, endDate, filterType]);

    const handleExportLedger = async () => {
        if (!selectedPartner) return;
        try {
            const params = {
                filter_type: filterType
            };
            if (startDate) params.start_date = startDate;
            if (endDate) params.end_date = endDate;

            const res = await axios.get(`/api/partners/${selectedPartner.id}/ledger`, { params });
            const data = res.data;
            const items = data.ledger || data.timeline || data.items || (Array.isArray(data) ? data : []);

            const XLSX = await import('xlsx');
            const rows = items.map((t, idx) => ({
                "STT": idx + 1,
                "Thời gian": t.date || '',
                "Mã phiếu": t.ref_id || t.display_id || '',
                "Loại giao dịch": t.desc || t.type || t.sub_type || '',
                "Phương thức": t.payment_method || '',
                "Ghi tăng": Number(t.increase) || 0,
                "Ghi giảm": Number(t.decrease) || 0,
                "Dư nợ sau giao dịch": t.running_balance !== undefined ? Number(t.running_balance) : '',
                "Người thực hiện": t.user_name || ''
            }));
            const ws = XLSX.utils.json_to_sheet(rows);
            ws['!cols'] = [
                { wch: 6 },
                { wch: 20 },
                { wch: 16 },
                { wch: 30 },
                { wch: 16 },
                { wch: 16 },
                { wch: 16 },
                { wch: 18 }
            ];
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "SoPhuDoiTac");
            const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
            const { saveOrOpenFile } = await import('../../utils/downloadHelper');
            const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
            await saveOrOpenFile(wbout, `so_phu_${(selectedPartner.name || selectedPartner.id).toString().replace(/\s+/g, '_')}_${todayStr}.xlsx`, true);
        } catch (err) {
            console.error("Export Ledger Error:", err);
        }
    };

    useEffect(() => {
        if (selectedPartner) {
            selectPartner(selectedPartner, startDate, endDate, filterType);
        }
    }, [startDate, endDate, filterType, selectedPartner?.id]);

    const totalPages = Math.ceil(ledger.length / pageSize) || 1;
    const selectedDebt = Number(selectedPartner?.debt_balance || 0);

    return (
        <div className="h-full min-h-0 flex flex-col gap-3">
            {/* Unified Themed KPI Strip */}
            <div className="pos-card rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-primary/10 dark:divide-slate-700/60 shrink-0">
                <div className="px-4 py-2.5 flex items-center justify-between gap-3 bg-gradient-to-br from-blue-500/[0.07] via-transparent to-transparent">
                    <div className="min-w-0">
                        <div className="text-[10px] font-black uppercase tracking-widest text-blue-700/80 dark:text-blue-400">
                            Tổng phải thu (Khách nợ)
                        </div>
                        <div className="text-lg sm:text-xl font-black tracking-tight tabular-nums text-blue-700 dark:text-blue-400 mt-0.5 truncate">
                            {Number(stats.customerDebt || 0).toLocaleString()} <span className="text-xs font-bold opacity-75">₫</span>
                        </div>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-blue-500/12 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Coins size={17} strokeWidth={2.5} />
                    </div>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between gap-3 bg-gradient-to-br from-rose-500/[0.07] via-transparent to-transparent">
                    <div className="min-w-0">
                        <div className="text-[10px] font-black uppercase tracking-widest text-rose-700/80 dark:text-rose-400">
                            Tổng phải trả (Nợ NCC)
                        </div>
                        <div className="text-lg sm:text-xl font-black tracking-tight tabular-nums text-rose-700 dark:text-rose-400 mt-0.5 truncate">
                            {Number(stats.supplierDebt || 0).toLocaleString()} <span className="text-xs font-bold opacity-75">₫</span>
                        </div>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-rose-500/12 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                        <CreditCard size={17} strokeWidth={2.5} />
                    </div>
                </div>
            </div>

            {/* Full-Width Partner Selector & Header Bar (no overflow-hidden so POS dropdown floats cleanly) */}
            <div className="pos-card rounded-2xl relative z-30 shrink-0 px-4 py-3 bg-gradient-to-r from-primary/[0.08] via-transparent to-[#d4a574]/[0.07] dark:from-emerald-500/[0.1] dark:via-transparent dark:to-amber-500/[0.06] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
                    <PartnerLedgerSearchBox selectedPartner={selectedPartner} onSelectPartner={selectPartner} />
                    {selectedPartner && (
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                            <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-primary dark:text-emerald-300 truncate max-w-[260px]">
                                {selectedPartner.name}
                            </h2>
                            <span className={cn(
                                "px-2.5 py-0.5 rounded-full text-[11px] font-black tabular-nums border whitespace-nowrap",
                                selectedDebt > 1000
                                    ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20"
                                    : selectedDebt < -1000
                                        ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20"
                                        : "bg-primary/10 text-primary dark:text-emerald-300 border-primary/20"
                            )}>
                                Dư nợ: {selectedDebt.toLocaleString()} ₫
                            </span>
                            {selectedPartner.phone && (
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                    • {selectedPartner.phone}
                                </span>
                            )}
                        </div>
                    )}
                </div>
                {selectedPartner && (
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={handleExportLedger}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600/10 hover:bg-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-300 border border-emerald-600/20 transition-all flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
                        >
                            <FileSpreadsheet size={14} />
                            <span>Xuất Excel</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => selectPartner(selectedPartner)}
                            className="p-2 rounded-xl bg-white/60 dark:bg-slate-800/60 hover:bg-primary/10 text-primary dark:text-emerald-300 border border-primary/15 dark:border-slate-700 transition-colors cursor-pointer"
                            title="Làm mới sổ nợ"
                        >
                            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
                        </button>
                    </div>
                )}
            </div>

            {/* Full-Width Ledger Table Card */}
            <div className="pos-card flex-1 min-h-0 rounded-2xl overflow-hidden flex flex-col">
                {selectedPartner ? (
                    <div className="flex flex-col h-full min-h-0 overflow-hidden">
                        {/* Compact Filter Bar */}
                        <div className="px-4 py-2.5 border-b border-primary/10 dark:border-slate-700/60 bg-primary/[0.025] dark:bg-slate-900/25 flex flex-wrap gap-2.5 items-center shrink-0">
                            <div className="flex items-center gap-1.5">
                                <CustomDatePicker max={getTodayStr()} value={startDate} onChange={e => setStartDate(e.target.value)} />
                                <span className="text-slate-400 font-bold text-xs">→</span>
                                <CustomDatePicker max={getTodayStr()} value={endDate} onChange={e => setEndDate(e.target.value)} />
                            </div>
                            <CustomSelect
                                className="rounded-xl px-3 py-1.5 min-w-[165px] text-xs font-bold"
                                value={filterType}
                                onChange={e => setFilterType(e.target.value)}
                                options={[
                                    { value: "all", label: "Tất cả giao dịch" },
                                    { value: "debt", label: "Ghi nợ (+)" },
                                    { value: "cash", label: "Thanh toán (-)" }
                                ]}
                            />
                            <div className="flex-1" />
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-primary/[0.07] dark:bg-emerald-500/15 text-primary dark:text-emerald-300 tabular-nums">
                                {ledger.length.toLocaleString()} giao dịch
                            </span>
                        </div>

                        {/* Clean Data Table */}
                        <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
                            <table className="w-full text-sm text-left border-collapse">
                                <thead className="bg-primary/[0.08] dark:bg-slate-800/90 sticky top-0 z-10 border-b border-primary/15 dark:border-slate-700 text-[10px] font-black tracking-wider text-primary/80 dark:text-emerald-300 uppercase ">
                                    <tr>
                                        <th className="py-2.5 px-4 text-left w-32">Ngày</th>
                                        <th className="py-2.5 px-4 text-left w-40">Chứng từ</th>
                                        <th className="py-2.5 px-4 text-left">Diễn giải</th>
                                        <th className="py-2.5 px-4 text-right w-40">Phát sinh</th>
                                        <th className="py-2.5 px-4 text-right w-40">Dư nợ</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-primary/[0.07] dark:divide-slate-800">
                                    {loading ? (
                                        <tr><td colSpan="5" className="text-center py-12 font-bold text-xs text-slate-400">Đang tải dữ liệu sổ nợ...</td></tr>
                                    ) : ledger.length === 0 ? (
                                        <tr><td colSpan="5" className="text-center py-12 font-bold text-xs text-slate-400">Không có phát sinh giao dịch trong khoảng thời gian này</td></tr>
                                    ) : ledger.slice((page - 1) * pageSize, page * pageSize).map((row, i) => {
                                        const isIncrease = Number(row.increase || 0) > 0;
                                        const isDecrease = Number(row.decrease || 0) > 0;

                                        return (
                                            <tr key={i} className="even:bg-primary/[0.018] dark:even:bg-slate-800/20 hover:bg-primary/[0.06] dark:hover:bg-emerald-500/[0.08] transition-colors">
                                                <td className="py-2.5 px-4 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                                                    {row.date ? new Date(row.date).toLocaleDateString('vi-VN') : '-'}
                                                </td>
                                                <td
                                                    className={cn(
                                                        "py-2.5 px-4 text-xs font-extrabold whitespace-nowrap",
                                                        row.type === 'Order' ? "text-primary dark:text-emerald-400 cursor-pointer hover:underline" : "text-slate-500 dark:text-slate-400"
                                                    )}
                                                    onClick={() => row.type === 'Order' && row.obj && onEditOrder(row.obj, selectedPartner)}
                                                >
                                                    {row.ref_id}
                                                </td>
                                                <td className="py-2.5 px-4 text-xs font-medium text-slate-700 dark:text-slate-200">
                                                    {row.desc}
                                                </td>
                                                <td className="py-2.5 px-4 text-right font-black text-xs tabular-nums whitespace-nowrap">
                                                    {isIncrease ? (
                                                        <span className="text-blue-600 dark:text-blue-400">
                                                            +{Math.abs(Number(row.increase)).toLocaleString()} ₫
                                                        </span>
                                                    ) : isDecrease ? (
                                                        <span className="text-emerald-600 dark:text-emerald-400">
                                                            -{Math.abs(Number(row.decrease)).toLocaleString()} ₫
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400 font-semibold">-</span>
                                                    )}
                                                </td>
                                                <td className={cn(
                                                    "py-2.5 px-4 text-right font-black text-xs tabular-nums whitespace-nowrap",
                                                    (row.running_balance || 0) > 1000
                                                        ? "text-blue-600 dark:text-blue-400"
                                                        : (row.running_balance || 0) < -1000
                                                            ? "text-rose-600 dark:text-rose-400"
                                                            : "text-slate-700 dark:text-slate-300"
                                                )}>
                                                    {Number(row.running_balance || 0).toLocaleString()} ₫
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Compact Pagination Controls */}
                        {ledger.length > 0 && (
                            <div className="px-4 py-2.5 border-t border-primary/10 dark:border-slate-700/60 bg-primary/[0.025] dark:bg-slate-900/30 flex flex-wrap justify-between items-center gap-2 shrink-0">
                                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                                    Hiển thị <span className="text-primary dark:text-emerald-300 font-black">{(page - 1) * pageSize + 1} – {Math.min(page * pageSize, ledger.length)}</span> / <span className="text-primary dark:text-emerald-300 font-black">{ledger.length}</span> giao dịch
                                </div>
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        disabled={page === 1}
                                        onClick={() => setPage(p => Math.max(1, p - 1))}
                                        className="p-1.5 border border-primary/15 dark:border-slate-700 rounded-lg disabled:opacity-30 hover:bg-primary/10 transition-all text-primary dark:text-emerald-300 cursor-pointer disabled:cursor-not-allowed"
                                        title="Trang trước"
                                    >
                                        <ChevronLeft size={14} />
                                    </button>
                                    {[...Array(totalPages)].map((_, i) => {
                                        const pNum = i + 1;
                                        if (pNum === 1 || pNum === totalPages || (pNum >= page - 2 && pNum <= page + 2)) {
                                            return (
                                                <button
                                                    type="button"
                                                    key={pNum}
                                                    onClick={() => setPage(pNum)}
                                                    className={cn(
                                                        "min-w-[28px] h-7 px-2 rounded-lg text-[11px] font-black transition-all cursor-pointer tabular-nums",
                                                        page === pNum
                                                            ? "bg-gradient-to-r from-primary to-[#3a681d] dark:from-emerald-600 dark:to-emerald-500 text-white shadow-sm"
                                                            : "border border-primary/15 dark:border-slate-700 text-primary dark:text-emerald-300 hover:bg-primary/10"
                                                    )}
                                                >
                                                    {pNum}
                                                </button>
                                            );
                                        }
                                        if (pNum === page - 3 || pNum === page + 3) return <span key={pNum} className="px-1 text-slate-400 text-xs">...</span>;
                                        return null;
                                    })}
                                    <button
                                        type="button"
                                        disabled={page === totalPages || ledger.length === 0}
                                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                        className="p-1.5 border border-primary/15 dark:border-slate-700 rounded-lg disabled:opacity-30 hover:bg-primary/10 transition-all text-primary dark:text-emerald-300 cursor-pointer disabled:cursor-not-allowed"
                                        title="Trang sau"
                                    >
                                        <ChevronRight size={14} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-3 p-6">
                        <div className="w-14 h-14 rounded-2xl bg-primary/[0.07] text-primary/50 flex items-center justify-center">
                            <Users size={28} />
                        </div>
                        <p className="font-bold uppercase tracking-widest text-xs">Chọn đối tác ở ô tìm kiếm phía trên để xem sổ công nợ</p>
                    </div>
                )}
            </div>
        </div>
    );
};

const InventoryJournal = ({ onEditOrder }) => {
    const [selectedProduct, setSelectedProduct] = useState(() => {
        const saved = localStorage.getItem('summary_inventory_selectedProduct');
        return saved ? JSON.parse(saved) : null;
    });
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(false);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [filterType, setFilterType] = useState('all');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);

    useEffect(() => {
        localStorage.setItem('summary_inventory_selectedProduct', JSON.stringify(selectedProduct));
    }, [selectedProduct]);

    useEffect(() => {
        setPage(1);
    }, [selectedProduct?.id, filterType, startDate, endDate]);

    const selectProduct = useCallback(async (p) => {
        if (!p) return;
        setSelectedProduct(p);
        setLoading(true);
        try {
            const [histRes, prodRes] = await Promise.all([
                axios.get(`/api/products/${p.id}/history`),
                axios.get(`/api/products/${p.id}`).catch(() => null)
            ]);
            setHistory(Array.isArray(histRes.data) ? histRes.data : []);
            if (prodRes?.data && prodRes.data.id) {
                setSelectedProduct(prev => ({ ...(prev || p), ...prodRes.data }));
            }
        } catch (err) { console.error(err); }
        setLoading(false);
    }, []);

    useEffect(() => {
        if (selectedProduct) {
            selectProduct(selectedProduct);
        }
    }, [selectedProduct?.id]);

    // Calculate running stock after each movement on full history (DESC order: newest -> oldest)
    // so date/type filters never distort historical stock levels.
    const historyWithStock = useMemo(() => {
        let running = Number(selectedProduct?.stock || 0);
        return history.map(item => {
            const change = Number(item.quantity_change || 0);
            const stockAfter = Math.round((running + Number.EPSILON) * 1000) / 1000;
            running -= change;
            return { ...item, stock_after: stockAfter };
        });
    }, [history, selectedProduct?.stock]);

    const filteredHistory = useMemo(() => historyWithStock.filter(item => {
        const change = Number(item.quantity_change || 0);
        const isReturn = item.type?.toLowerCase().includes('trả') || (item.type?.toLowerCase().includes('bán') && change > 0) || (item.type?.toLowerCase().includes('nhập') && change < 0);
        const isSale = !isReturn && (item.type?.toLowerCase().includes('bán') || change < 0);
        const isPurchase = !isReturn && (item.type?.toLowerCase().includes('nhập') || change > 0);

        if (filterType === 'sale' && !isSale) return false;
        if (filterType === 'purchase' && !isPurchase) return false;
        if (filterType === 'return' && !isReturn) return false;

        if (item.date) {
            const itemDate = item.date.slice(0, 10);
            if (startDate && itemDate < startDate) return false;
            if (endDate && itemDate > endDate) return false;
        }

        return true;
    }), [historyWithStock, filterType, startDate, endDate]);

    const handleExportHistory = async () => {
        if (!selectedProduct || filteredHistory.length === 0) return;
        try {
            const XLSX = await import('xlsx');
            const rows = filteredHistory.map((item, idx) => ({
                "STT": idx + 1,
                "Thời gian": item.date ? new Date(item.date).toLocaleString('vi-VN') : '',
                "Chứng từ": item.display_id || item.order_id || '',
                "Phân loại": item.type || '',
                "Đối tác": item.partner_name || 'Khách lẻ',
                "Thay đổi": item.quantity_change || 0,
                "Tồn sau GD": item.stock_after ?? 0,
                "Đơn giá": item.price || 0,
                "Thành tiền": (item.price || 0) * Math.abs(item.quantity_change || 0)
            }));
            const ws = XLSX.utils.json_to_sheet(rows);
            ws['!cols'] = [{ wch: 6 }, { wch: 20 }, { wch: 15 }, { wch: 12 }, { wch: 25 }, { wch: 12 }, { wch: 14 }, { wch: 15 }, { wch: 18 }];
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "NhatKyKho");
            const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
            const { saveOrOpenFile } = await import('../../utils/downloadHelper');
            const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
            const safeName = (selectedProduct.name || selectedProduct.id).toString().replace(/[\\/:*?"<>|\s]+/g, '_');
            await saveOrOpenFile(wbout, `nhat_ky_${safeName}_${todayStr}.xlsx`, true);
        } catch (err) {
            console.error("Export History Error:", err);
        }
    };

    const totalPages = Math.ceil(filteredHistory.length / pageSize) || 1;
    const selectedStock = Number(selectedProduct?.stock || 0);
    const selectedPrice = Number(selectedProduct?.sale_price || selectedProduct?.price || 0);

    return (
        <div className="h-full min-h-0 flex flex-col gap-3">
            {/* Full-Width Product Selector & Header Bar (no overflow-hidden so POS dropdown floats cleanly) */}
            <div className="pos-card rounded-2xl relative z-30 shrink-0 px-4 py-3 bg-gradient-to-r from-primary/[0.08] via-transparent to-[#d4a574]/[0.07] dark:from-emerald-500/[0.1] dark:via-transparent dark:to-amber-500/[0.06] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
                    <InventoryProductSearchBox selectedProduct={selectedProduct} onSelectProduct={selectProduct} />
                    {selectedProduct && (
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                            <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-primary dark:text-emerald-300 truncate max-w-[300px]">
                                {selectedProduct.name}
                            </h2>
                            <span className={cn(
                                "px-2.5 py-0.5 rounded-full text-[11px] font-black tabular-nums border whitespace-nowrap",
                                selectedStock > 0
                                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                                    : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20"
                            )}>
                                Tồn: {selectedStock.toLocaleString()} {selectedProduct.unit || ''}
                            </span>
                            {selectedPrice > 0 && (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20 whitespace-nowrap">
                                    Giá bán: {selectedPrice.toLocaleString()} ₫
                                </span>
                            )}
                        </div>
                    )}
                </div>
                {selectedProduct && (
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={handleExportHistory}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600/10 hover:bg-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-300 border border-emerald-600/20 transition-all flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
                            title="Xuất Excel nhật ký kho"
                        >
                            <FileSpreadsheet size={14} />
                            <span>Xuất Excel</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => selectProduct(selectedProduct)}
                            className="p-2 rounded-xl bg-white/60 dark:bg-slate-800/60 hover:bg-primary/10 text-primary dark:text-emerald-300 border border-primary/15 dark:border-slate-700 transition-colors cursor-pointer"
                            title="Tải lại dữ liệu"
                        >
                            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                        </button>
                    </div>
                )}
            </div>

            {/* Full-Width Product History Table Card */}
            <div className="pos-card flex-1 min-h-0 rounded-2xl overflow-hidden flex flex-col">
                {selectedProduct ? (
                    <div className="flex flex-col h-full min-h-0 overflow-hidden">
                        {/* Compact Filter Toolbar */}
                        <div className="px-4 py-2.5 border-b border-primary/10 dark:border-slate-700/60 bg-primary/[0.025] dark:bg-slate-900/25 flex flex-wrap gap-2.5 items-center shrink-0">
                            <div className="flex items-center gap-1.5">
                                <CustomDatePicker max={getTodayStr()} value={startDate} onChange={e => setStartDate(e.target.value)} />
                                <span className="text-slate-400 font-bold text-xs">→</span>
                                <CustomDatePicker max={getTodayStr()} value={endDate} onChange={e => setEndDate(e.target.value)} />
                            </div>
                            <CustomSelect
                                className="rounded-xl px-3 py-1.5 min-w-[185px] text-xs font-bold"
                                value={filterType}
                                onChange={e => setFilterType(e.target.value)}
                                options={[
                                    { value: "all", label: "Tất cả biến động" },
                                    { value: "sale", label: "Chỉ Bán Hàng (-)" },
                                    { value: "purchase", label: "Chỉ Nhập Hàng (+)" },
                                    { value: "return", label: "Chỉ Trả Hàng (Khách trả / Trả NCC)" }
                                ]}
                            />
                            <div className="flex-1" />
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-primary/[0.07] dark:bg-emerald-500/15 text-primary dark:text-emerald-300 tabular-nums">
                                Tổng phát sinh: {filteredHistory.length.toLocaleString()}
                            </span>
                        </div>

                        {/* Clean Data Table */}
                        <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
                            <table className="w-full text-sm text-left border-collapse">
                                <thead className="bg-primary/[0.08] dark:bg-slate-800/90 sticky top-0 z-10 border-b border-primary/15 dark:border-slate-700 text-[10px] font-black tracking-wider text-primary/80 dark:text-emerald-300 uppercase ">
                                    <tr>
                                        <th className="py-2.5 px-4 text-left w-32">Ngày</th>
                                        <th className="py-2.5 px-4 text-left w-40">Chứng từ</th>
                                        <th className="py-2.5 px-4 text-left">Đối tác</th>
                                        <th className="py-2.5 px-4 text-center w-36">Loại</th>
                                        <th className="py-2.5 px-4 text-right w-36">Thay đổi</th>
                                        <th className="py-2.5 px-4 text-right w-36">Tồn sau GD</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-primary/[0.07] dark:divide-slate-800">
                                    {loading ? (
                                        <tr><td colSpan="6" className="text-center py-12 font-bold text-xs text-slate-400">Đang tải nhật ký kho...</td></tr>
                                    ) : filteredHistory.length === 0 ? (
                                        <tr><td colSpan="6" className="text-center py-12 font-bold text-xs text-slate-400">Chưa có phát sinh nhập xuất phù hợp</td></tr>
                                    ) : filteredHistory.slice((page - 1) * pageSize, page * pageSize).map((item, i) => {
                                        const change = Number(item.quantity_change || 0);
                                        const isReturn = item.type?.toLowerCase().includes('trả') || (item.type?.toLowerCase().includes('bán') && change > 0) || (item.type?.toLowerCase().includes('nhập') && change < 0);
                                        const isSale = !isReturn && item.type?.toLowerCase().includes('bán');
                                        const isPurchase = !isReturn && item.type?.toLowerCase().includes('nhập');
                                        const displayType = isReturn
                                            ? (item.type?.toLowerCase().includes('bán') || (item.type?.toLowerCase().includes('trả') && item.type?.toLowerCase().includes('khách')) || change > 0 ? 'Khách trả hàng' : 'Trả hàng NCC')
                                            : (item.type || 'Giao dịch');

                                        return (
                                            <tr key={i} className="even:bg-primary/[0.018] dark:even:bg-slate-800/20 hover:bg-primary/[0.06] dark:hover:bg-emerald-500/[0.08] transition-colors">
                                                <td className="py-2.5 px-4 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                                                    {item.date ? new Date(item.date).toLocaleDateString('vi-VN') : '-'}
                                                </td>
                                                <td
                                                    className="py-2.5 px-4 text-xs font-extrabold text-primary dark:text-emerald-400 cursor-pointer hover:underline whitespace-nowrap"
                                                    onClick={() => onEditOrder && onEditOrder(item)}
                                                >
                                                    {item.display_id || item.order_id || '-'}
                                                </td>
                                                <td className="py-2.5 px-4 text-xs font-medium text-slate-700 dark:text-slate-200">
                                                    {item.partner_name || 'Khách lẻ'}
                                                </td>
                                                <td className="py-2.5 px-4 text-center whitespace-nowrap">
                                                    <span className={cn(
                                                        "inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border",
                                                        isReturn
                                                            ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20"
                                                            : isSale
                                                                ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20"
                                                                : isPurchase
                                                                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                                                                    : "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20"
                                                    )}>
                                                        {displayType}
                                                    </span>
                                                </td>
                                                <td className="py-2.5 px-4 text-right font-black text-xs tabular-nums whitespace-nowrap">
                                                    {change > 0 ? (
                                                        <span className="text-emerald-600 dark:text-emerald-400">
                                                            +{Math.abs(change).toLocaleString()} {selectedProduct.unit || ''}
                                                        </span>
                                                    ) : change < 0 ? (
                                                        <span className="text-rose-600 dark:text-rose-400">
                                                            -{Math.abs(change).toLocaleString()} {selectedProduct.unit || ''}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400 font-semibold">-</span>
                                                    )}
                                                </td>
                                                <td className={cn(
                                                    "py-2.5 px-4 text-right font-black text-xs tabular-nums whitespace-nowrap",
                                                    Number(item.stock_after || 0) > 0
                                                        ? "text-primary dark:text-emerald-300"
                                                        : Number(item.stock_after || 0) < 0
                                                            ? "text-rose-600 dark:text-rose-400"
                                                            : "text-slate-500 dark:text-slate-400"
                                                )}>
                                                    {Number(item.stock_after || 0).toLocaleString()} {selectedProduct.unit || ''}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Compact Pagination Controls */}
                        {filteredHistory.length > 0 && (
                            <div className="px-4 py-2.5 border-t border-primary/10 dark:border-slate-700/60 bg-primary/[0.025] dark:bg-slate-900/30 flex flex-wrap justify-between items-center gap-2 shrink-0">
                                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                                    Hiển thị <span className="text-primary dark:text-emerald-300 font-black">{(page - 1) * pageSize + 1} – {Math.min(page * pageSize, filteredHistory.length)}</span> / <span className="text-primary dark:text-emerald-300 font-black">{filteredHistory.length}</span> biến động
                                </div>
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        disabled={page === 1}
                                        onClick={() => setPage(p => Math.max(1, p - 1))}
                                        className="p-1.5 border border-primary/15 dark:border-slate-700 rounded-lg disabled:opacity-30 hover:bg-primary/10 transition-all text-primary dark:text-emerald-300 cursor-pointer disabled:cursor-not-allowed"
                                        title="Trang trước"
                                    >
                                        <ChevronLeft size={14} />
                                    </button>
                                    {[...Array(totalPages)].map((_, i) => {
                                        const pNum = i + 1;
                                        if (pNum === 1 || pNum === totalPages || (pNum >= page - 2 && pNum <= page + 2)) {
                                            return (
                                                <button
                                                    type="button"
                                                    key={pNum}
                                                    onClick={() => setPage(pNum)}
                                                    className={cn(
                                                        "min-w-[28px] h-7 px-2 rounded-lg text-[11px] font-black transition-all cursor-pointer tabular-nums",
                                                        page === pNum
                                                            ? "bg-gradient-to-r from-primary to-[#3a681d] dark:from-emerald-600 dark:to-emerald-500 text-white shadow-sm"
                                                            : "border border-primary/15 dark:border-slate-700 text-primary dark:text-emerald-300 hover:bg-primary/10"
                                                    )}
                                                >
                                                    {pNum}
                                                </button>
                                            );
                                        }
                                        if (pNum === page - 3 || pNum === page + 3) return <span key={pNum} className="px-1 text-slate-400 text-xs">...</span>;
                                        return null;
                                    })}
                                    <button
                                        type="button"
                                        disabled={page === totalPages || filteredHistory.length === 0}
                                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                        className="p-1.5 border border-primary/15 dark:border-slate-700 rounded-lg disabled:opacity-30 hover:bg-primary/10 transition-all text-primary dark:text-emerald-300 cursor-pointer disabled:cursor-not-allowed"
                                        title="Trang sau"
                                    >
                                        <ChevronRight size={14} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-3 p-6">
                        <div className="w-14 h-14 rounded-2xl bg-primary/[0.07] text-primary/50 flex items-center justify-center">
                            <Package size={28} />
                        </div>
                        <p className="font-bold uppercase tracking-widest text-xs">Chọn sản phẩm ở ô tìm kiếm phía trên để xem nhật ký kho</p>
                    </div>
                )}
            </div>
        </div>
    );
};
const ProductMovementReport = ({ onEditOrder }) => {
    const [movement, setMovement] = useState([]);
    const [loading, setLoading] = useState(false);
    const [brands, setBrands] = useState([]);
    const [products, setProducts] = useState([]);
    const [selectedProducts, setSelectedProducts] = useState(() => {
        const saved = localStorage.getItem('summary_movement_selectedProducts');
        return saved ? JSON.parse(saved) : [];
    });
    const [selectedBrand, setSelectedBrand] = useState(() => localStorage.getItem('summary_movement_selectedBrand') || '');
    const [startDate, setStartDate] = useState(() => {
        const saved = localStorage.getItem('summary_movement_startDate');
        if (saved) return saved;
        const d = new Date();
        d.setDate(d.getDate() - 30);
        return getTodayStr(d);
    });
    const [endDate, setEndDate] = useState(() => localStorage.getItem('summary_movement_endDate') || getTodayStr());
    const [searchProd, setSearchProd] = useState('');
    const [showProdList, setShowProdList] = useState(false);
    const [error, setError] = useState(null);
    const [selectedPartner, setSelectedPartner] = useState(() => {
        const saved = localStorage.getItem('summary_movement_selectedPartner');
        return saved ? JSON.parse(saved) : null;
    });
    const [selectedType, setSelectedType] = useState(() => localStorage.getItem('summary_movement_selectedType') || ''); // '' (Tất cả), 'Sale' (Bán/Xuất), 'Purchase' (Nhập)
    const [partnerSearch, setPartnerSearch] = useState('');
    const [partnersList, setPartnersList] = useState([]);
    const [showPartnerList, setShowPartnerList] = useState(false);
    const [partnerActiveIndex, setPartnerActiveIndex] = useState(0);
    const [productActiveIndex, setProductActiveIndex] = useState(0);
    const partnerWrapRef = useRef(null);
    const prodWrapRef = useRef(null);
    const partnerScrollRef = useRef(null);
    const prodScrollRef = useRef(null);
    const isMovementPartnerOpen = showPartnerList && Boolean(partnerSearch.trim().length > 0);
    const isMovementProdOpen = showProdList && Boolean(searchProd.trim().length > 0);
    const partnerDropdownCoords = useAnchorDropdownCoords(partnerWrapRef, isMovementPartnerOpen, 480);
    const prodDropdownCoords = useAnchorDropdownCoords(prodWrapRef, isMovementProdOpen, 640);

    useEffect(() => {
        const handleOutside = (e) => {
            if (
                partnerWrapRef.current &&
                !partnerWrapRef.current.contains(e.target) &&
                !e.target.closest?.('#summary-movement-partner-dropdown')
            ) {
                setShowPartnerList(false);
            }
            if (
                prodWrapRef.current &&
                !prodWrapRef.current.contains(e.target) &&
                !e.target.closest?.('#summary-product-dropdown')
            ) {
                setShowProdList(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    // Pagination state
    const [currentPage, setCurrentPage] = useState(() => Number(localStorage.getItem('summary_movement_currentPage')) || 1);
    const [pageSize, setPageSize] = useState(() => Number(localStorage.getItem('summary_movement_pageSize')) || 50);

    useEffect(() => {
        localStorage.setItem('summary_movement_startDate', startDate);
        localStorage.setItem('summary_movement_endDate', endDate);
        localStorage.setItem('summary_movement_selectedBrand', selectedBrand);
        localStorage.setItem('summary_movement_selectedType', selectedType);
        localStorage.setItem('summary_movement_currentPage', currentPage.toString());
        localStorage.setItem('summary_movement_pageSize', pageSize.toString());
        localStorage.setItem('summary_movement_selectedProducts', JSON.stringify(selectedProducts));
        localStorage.setItem('summary_movement_selectedPartner', JSON.stringify(selectedPartner));
    }, [startDate, endDate, selectedBrand, selectedType, currentPage, pageSize, selectedProducts, selectedPartner]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (partnerSearch.trim().length >= 1) {
                axios.get('/api/partners', { params: { search: partnerSearch.trim(), limit: 15 } })
                    .then(res => setPartnersList(Array.isArray(res.data) ? res.data : (res.data.items || [])))
                    .catch(console.error);
            } else {
                setPartnersList([]);
            }
        }, 200);
        return () => clearTimeout(timer);
    }, [partnerSearch]);


    useEffect(() => {
        axios.get('/api/products/brands')
            .then(res => setBrands(res.data))
            .catch(err => console.error("Error fetching brands:", err));
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (searchProd.trim().length >= 1) {
                axios.get('/api/products', { params: { search: searchProd.trim(), limit: 15 } })
                    .then(res => setProducts(Array.isArray(res.data) ? res.data : (res.data.items || [])))
                    .catch(console.error);
            } else {
                setProducts([]);
            }
        }, 200);
        return () => clearTimeout(timer);
    }, [searchProd]);

    const handleSelectMovementPartner = useCallback((p) => {
        setSelectedPartner(p);
        setShowPartnerList(false);
        setPartnerSearch('');
        setPartnerActiveIndex(0);
    }, []);

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            const params = {
                start_date: startDate,
                end_date: endDate,
                brand: selectedBrand || null,
                product_ids: selectedProducts.map(p => p.id).join(','),
                partner_id: selectedPartner?.id || null,
                type: selectedType || null
            };
            const res = await axios.get('/api/reports/product-movement', { params });
            setMovement(res.data);
            setCurrentPage(1); // Reset to first page on new fetch
        } catch (err) {
            console.error("Fetch Error:", err);
            setError("Không thể tải dữ liệu báo cáo. Vui lòng thử lại.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchData(); }, [startDate, endDate, selectedBrand, selectedProducts, selectedPartner, selectedType]);

    const setQuickDate = (days) => {
        const end = new Date();
        const start = new Date();
        if (days === 'month') {
            start.setDate(1); // First day of current month
        } else if (days === 'all') {
            start.setFullYear(2020);
        } else {
            start.setDate(end.getDate() - days);
        }
        setStartDate(getTodayStr(start));
        setEndDate(getTodayStr(end));
    };

    const addProduct = (p) => {
        if (!selectedProducts.find(x => x.id === p.id)) {
            setSelectedProducts([...selectedProducts, p]);
        }
        setSearchProd('');
        setShowProdList(false);
    };

    const removeProduct = (id) => {
        setSelectedProducts(selectedProducts.filter(p => p.id !== id));
    };

    const processedMovement = useMemo(() => {
        return movement.map(item => {
            const rawQty = Number(item.quantity || 0);
            const isCustomerReturn = item.type === 'Khách trả hàng' || (item.type === 'Xuất' && rawQty < 0) || (item.type === 'Sale' && rawQty < 0);
            const isSupplierReturn = item.type === 'Trả hàng NCC' || (item.type === 'Nhập' && rawQty < 0) || (item.type === 'Purchase' && rawQty < 0);
            const isReturn = isCustomerReturn || isSupplierReturn || item.type?.toLowerCase().includes('trả');

            let normalizedType = item.type;
            let changeQty = 0; // > 0: kho tăng, < 0: kho giảm

            if (isCustomerReturn) {
                normalizedType = 'Khách trả hàng';
                changeQty = Math.abs(rawQty); // Khách trả hàng -> hàng nhập lại vào kho (+)
            } else if (isSupplierReturn) {
                normalizedType = 'Trả hàng NCC';
                changeQty = -Math.abs(rawQty); // Trả lại NCC -> hàng xuất khỏi kho (-)
            } else if (item.type === 'Nhập' || item.type === 'Purchase') {
                normalizedType = 'Nhập';
                changeQty = Math.abs(rawQty);
            } else {
                normalizedType = 'Xuất';
                changeQty = -Math.abs(rawQty);
            }

            const absQty = Math.abs(rawQty);
            const totalVal = Math.abs(Number(item.total || 0)) || (absQty * Number(item.price || 0));

            return {
                ...item,
                type: normalizedType,
                isReturn,
                isCustomerReturn,
                isSupplierReturn,
                absQty,
                changeQty,
                total: totalVal
            };
        }).filter(item => {
            if (!selectedType) return true;
            if (selectedType === 'Return') return item.isReturn;
            if (selectedType === 'Sale') return item.type === 'Xuất';
            if (selectedType === 'Purchase') return item.type === 'Nhập';
            return true;
        });
    }, [movement, selectedType]);

    const exportToExcel = async () => {
        try {
            const items = processedMovement;
            if (items.length === 0) return;

            const XLSX = await import('xlsx');
            const excelRows = items.map(d => ({
                'Ngày': d.date || '',
                'Mã Đơn': d.display_id || '',
                'Sản Phẩm': d.product_name || '',
                'Hãng': d.brand || '',
                'Phân Loại': d.type || '',
                'Đối Tác': d.partner_name || '',
                'SL Đổi': d.changeQty > 0 ? `+${d.absQty}` : `-${d.absQty}`,
                'Số Lượng': d.absQty,
                'Đơn Vị': d.unit || '',
                'Đơn Giá': d.price || 0,
                'Thành Tiền': d.total || 0
            }));

            const ws = XLSX.utils.json_to_sheet(excelRows);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "BienDongHangHoa");

            const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
            const { saveOrOpenFile } = await import('../../utils/downloadHelper');
            await saveOrOpenFile(wbout, `bao_cao_bien_dong_${getTodayStr()}.xlsx`, true);
        } catch (err) {
            console.error("Export Error:", err);
        }
    };

    // Calculate totals
    const totals = useMemo(() => {
        return processedMovement.reduce((acc, curr) => {
            if (curr.isCustomerReturn) {
                acc.qtyCustomerReturn += curr.absQty;
                acc.qtyIn += curr.absQty;
            } else if (curr.isSupplierReturn) {
                acc.qtySupplierReturn += curr.absQty;
                acc.qtyOut += curr.absQty;
            } else if (curr.type === 'Nhập') {
                acc.qtyIn += curr.absQty;
            } else {
                acc.qtyOut += curr.absQty;
            }
            acc.totalVal += curr.total;
            return acc;
        }, { qtyIn: 0, qtyOut: 0, qtyCustomerReturn: 0, qtySupplierReturn: 0, totalVal: 0 });
    }, [processedMovement]);

    // Pagination logic
    const totalPages = Math.ceil(processedMovement.length / pageSize) || 1;
    const paginatedMovement = processedMovement.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    // Page totals
    const pageTotals = useMemo(() => {
        return paginatedMovement.reduce((acc, curr) => {
            if (curr.changeQty > 0) acc.qtyIn += curr.absQty;
            else acc.qtyOut += curr.absQty;
            acc.totalVal += curr.total;
            return acc;
        }, { qtyIn: 0, qtyOut: 0, totalVal: 0 });
    }, [paginatedMovement]);

    return (
        <div className="flex flex-col h-full min-h-0 overflow-hidden gap-2.5">
            {/* Compact Themed Filter Bar */}
            <div className="pos-card bg-gradient-to-r from-primary/[0.06] via-transparent to-[#d4a574]/[0.08] dark:from-primary/[0.12] dark:via-transparent dark:to-[#d4a574]/[0.08] px-3.5 py-2.5 rounded-2xl border border-primary/20 dark:border-primary/25 flex flex-col gap-2 relative z-[110] shrink-0">
                {/* Row 1: Date Range + Quick Presets + Brand + Type + Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5 bg-white/75 dark:bg-slate-900/60 border border-primary/20 rounded-xl px-2 py-0.5">
                            <CustomDatePicker
                                max={getTodayStr()}
                                value={startDate}
                                onChange={e => setStartDate(e.target.value)}
                                className="w-[128px]"
                                inputClassName="bg-transparent border-none shadow-none text-xs font-bold text-primary dark:text-white px-1 py-1"
                            />
                            <span className="text-slate-400 text-xs font-black">→</span>
                            <CustomDatePicker
                                max={getTodayStr()}
                                value={endDate}
                                onChange={e => setEndDate(e.target.value)}
                                className="w-[128px]"
                                inputClassName="bg-transparent border-none shadow-none text-xs font-bold text-primary dark:text-white px-1 py-1"
                            />
                        </div>

                        <div className="flex items-center gap-0.5 bg-white/70 dark:bg-slate-900/50 border border-primary/20 rounded-xl p-0.5">
                            {[
                                { label: '7 ngày', value: 7 },
                                { label: 'Tháng này', value: 'month' },
                                { label: 'Tất cả', value: 'all' }
                            ].map(q => (
                                <button
                                    key={q.label}
                                    onClick={() => setQuickDate(q.value)}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-primary hover:text-white transition-all"
                                >
                                    {q.label}
                                </button>
                            ))}
                        </div>

                        <CustomSelect
                            icon={<Tag size={13} />}
                            className="min-w-[140px] text-xs font-bold bg-white/75 dark:bg-slate-900/60 border-primary/20"
                            value={selectedBrand}
                            onChange={e => setSelectedBrand(e.target.value)}
                            options={[
                                { value: "", label: "Tất cả hãng" },
                                ...brands.map(b => ({ value: b, label: b }))
                            ]}
                        />

                        <CustomSelect
                            className="min-w-[160px] text-xs font-bold bg-white/75 dark:bg-slate-900/60 border-primary/20"
                            value={selectedType}
                            onChange={e => { setSelectedType(e.target.value); setCurrentPage(1); }}
                            options={[
                                { value: "", label: "Tất cả biến động" },
                                { value: "Sale", label: "Chỉ bán hàng (Xuất)" },
                                { value: "Purchase", label: "Chỉ nhập hàng (Nhập)" },
                                { value: "Return", label: "Chỉ trả hàng (Khách / NCC)" }
                            ]}
                        />
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        <CustomSelect
                            className="min-w-[92px] text-xs font-bold bg-white/75 dark:bg-slate-900/60 border-primary/20"
                            value={pageSize}
                            onChange={e => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                            options={[
                                { value: 20, label: "20 dòng" },
                                { value: 50, label: "50 dòng" },
                                { value: 100, label: "100 dòng" },
                                { value: 500, label: "500 dòng" }
                            ]}
                        />
                        <button
                            onClick={fetchData}
                            className="p-2 bg-white/75 dark:bg-slate-900/60 text-primary hover:bg-primary hover:text-white rounded-xl transition-all border border-primary/20 active:scale-95"
                            title="Làm mới"
                        >
                            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
                        </button>
                        <button
                            onClick={exportToExcel}
                            className="flex items-center gap-1.5 px-3 py-2 bg-primary hover:bg-primary/90 text-white rounded-xl transition-all font-bold text-xs shadow-xs active:scale-95"
                            title="Xuất file Excel"
                        >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            <span>Xuất Excel</span>
                        </button>
                    </div>
                </div>

                {/* Row 2: Partner Filter + Multi-Product Search */}
                <div className="flex flex-wrap items-center gap-2">
                    <div className="w-full sm:w-64 relative" ref={partnerWrapRef}>
                        <div className="flex items-center gap-2 bg-white/75 dark:bg-slate-900/60 px-3 py-1.5 rounded-xl border border-primary/20 focus-within:border-primary transition-all">
                            <Users size={14} className="text-primary/70 shrink-0" />
                            <input
                                type="text"
                                placeholder={selectedPartner ? selectedPartner.name : "Lọc theo đối tác..."}
                                className="bg-transparent font-bold text-xs text-foreground outline-none w-full placeholder:text-slate-400 placeholder:font-medium"
                                value={selectedPartner ? "" : partnerSearch}
                                onChange={e => { setPartnerSearch(e.target.value); setShowPartnerList(true); setPartnerActiveIndex(0); }}
                                onFocus={() => setShowPartnerList(true)}
                                onKeyDown={e => {
                                    if (e.key === 'ArrowDown') {
                                        e.preventDefault();
                                        setPartnerActiveIndex(prev => Math.min(prev + 1, Math.max(0, partnersList.length - 1)));
                                    } else if (e.key === 'ArrowUp') {
                                        e.preventDefault();
                                        setPartnerActiveIndex(prev => Math.max(prev - 1, 0));
                                    } else if (e.key === 'Escape') {
                                        setShowPartnerList(false);
                                    } else if (e.key === 'Enter' && partnersList[partnerActiveIndex]) {
                                        e.preventDefault();
                                        handleSelectMovementPartner(partnersList[partnerActiveIndex]);
                                    }
                                }}
                            />
                            {selectedPartner && (
                                <button onClick={() => setSelectedPartner(null)} className="text-rose-500 hover:text-rose-600 font-black text-sm leading-none">×</button>
                            )}
                        </div>
                        <POSPartnerDropdown
                            id="summary-movement-partner-dropdown"
                            usePortal
                            isOpen={isMovementPartnerOpen}
                            coords={partnerDropdownCoords}
                            searchQuery={partnerSearch}
                            filteredPartners={partnersList}
                            activeIndex={partnerActiveIndex}
                            scrollRef={partnerScrollRef}
                            onHover={setPartnerActiveIndex}
                            onSelectPartner={handleSelectMovementPartner}
                            showRetailOption={false}
                            defaultWidth={480}
                        />
                    </div>

                    <div className="flex-1 min-w-[260px] relative group" ref={prodWrapRef}>
                        <div className="flex flex-wrap items-center gap-1.5 px-3 py-1.5 bg-white/75 dark:bg-slate-900/60 border border-primary/20 rounded-xl min-h-[34px] group-focus-within:border-primary transition-all">
                            {selectedProducts.map(p => (
                                <span
                                    key={p.id}
                                    className="bg-primary text-white text-[10px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1.5"
                                >
                                    {p.name}
                                    <button onClick={() => removeProduct(p.id)} className="hover:text-rose-200 transition-colors font-black text-xs leading-none">×</button>
                                </span>
                            ))}
                            <div className="flex-1 flex items-center relative min-w-[160px]">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-0" />
                                <input
                                    type="text"
                                    placeholder={selectedProducts.length === 0 ? "Chọn mặt hàng để theo dõi..." : "Thêm mặt hàng..."}
                                    className="w-full bg-transparent pl-5 text-xs outline-none font-semibold text-foreground placeholder:text-slate-400 placeholder:font-medium"
                                    value={searchProd}
                                    onChange={e => { setSearchProd(e.target.value); setShowProdList(true); setProductActiveIndex(0); }}
                                    onFocus={() => setShowProdList(true)}
                                    onKeyDown={e => {
                                        if (e.key === 'ArrowDown') {
                                            e.preventDefault();
                                            setProductActiveIndex(prev => Math.min(prev + 1, Math.max(0, products.length - 1)));
                                        } else if (e.key === 'ArrowUp') {
                                            e.preventDefault();
                                            setProductActiveIndex(prev => Math.max(prev - 1, 0));
                                        } else if (e.key === 'Escape') {
                                            setShowProdList(false);
                                        } else if (e.key === 'Enter' && products[productActiveIndex]) {
                                            e.preventDefault();
                                            addProduct(products[productActiveIndex]);
                                        }
                                    }}
                                />
                            </div>
                            {selectedProducts.length > 0 && (
                                <button onClick={() => setSelectedProducts([])} className="text-[10px] font-bold text-rose-500 hover:text-rose-600 px-1.5 border-l border-border">Xóa hết</button>
                            )}
                        </div>

                        <Portal zIndex={400000}>
                            <AnimatePresence>
                                {isMovementProdOpen && prodDropdownCoords && (
                                    <ResizableDropdownContainer
                                        key="summary-product-dropdown"
                                        id="summary-product-dropdown"
                                        dropdownKey="summary-product-dropdown"
                                        storageKey="pos_product_dropdown_size"
                                        coords={prodDropdownCoords}
                                        defaultWidth={640}
                                        defaultMaxHeight={420}
                                        className="!z-[3000] frosted-glass dropdown-frosted-glass"
                                        scrollRef={prodScrollRef}
                                        itemCount={products.length}
                                    >
                                        {products.length === 0 ? (
                                            <div className="p-5 text-center text-xs font-bold text-slate-400 italic">Không tìm thấy sản phẩm phù hợp</div>
                                        ) : (
                                            products.map((p, idx) => (
                                                <ProductSearchItem
                                                    key={p.id}
                                                    product={p}
                                                    index={idx}
                                                    isActive={productActiveIndex === idx}
                                                    accountingEnabled={false}
                                                    onHover={setProductActiveIndex}
                                                    onSelect={addProduct}
                                                />
                                            ))
                                        )}
                                    </ResizableDropdownContainer>
                                )}
                            </AnimatePresence>
                        </Portal>
                    </div>
                </div>
            </div>

            {/* Compact 4-Column Themed KPI Strip (replaces cramped 2-row sticky tfoot) */}
            <div className="pos-card bg-transparent border border-primary/20 dark:border-primary/25 rounded-2xl overflow-hidden shrink-0">
                <div className="grid grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 xl:divide-x divide-border/70">
                    <div className="px-4 py-2 bg-gradient-to-br from-amber-500/[0.09] to-transparent dark:from-amber-500/[0.12] flex items-center justify-between gap-2">
                        <div>
                            <p className="text-[10px] font-extrabold text-amber-700/80 dark:text-amber-400 uppercase tracking-wider">Tổng nhập kho (+)</p>
                            <p className="text-lg font-black text-amber-700 dark:text-amber-400 tabular-nums leading-snug">
                                +{totals.qtyIn.toLocaleString()}
                            </p>
                            <p className="text-[10px] font-semibold text-slate-400">Trang này: +{pageTotals.qtyIn.toLocaleString()}</p>
                        </div>
                        <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 hidden sm:flex items-center justify-center shrink-0">
                            <ArrowDownLeft size={16} />
                        </div>
                    </div>

                    <div className="px-4 py-2 bg-gradient-to-br from-emerald-500/[0.09] to-transparent dark:from-emerald-500/[0.12] flex items-center justify-between gap-2">
                        <div>
                            <p className="text-[10px] font-extrabold text-emerald-700/80 dark:text-emerald-400 uppercase tracking-wider">Tổng xuất kho (-)</p>
                            <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums leading-snug">
                                -{totals.qtyOut.toLocaleString()}
                            </p>
                            <p className="text-[10px] font-semibold text-slate-400">Trang này: -{pageTotals.qtyOut.toLocaleString()}</p>
                        </div>
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hidden sm:flex items-center justify-center shrink-0">
                            <ArrowUpRight size={16} />
                        </div>
                    </div>

                    <div className="px-4 py-2 bg-gradient-to-br from-purple-500/[0.08] to-transparent dark:from-purple-500/[0.12] flex items-center justify-between gap-2">
                        <div>
                            <p className="text-[10px] font-extrabold text-purple-700/80 dark:text-purple-400 uppercase tracking-wider">Khách trả / Bản ghi</p>
                            <p className="text-lg font-black text-purple-700 dark:text-purple-400 tabular-nums leading-snug">
                                {totals.qtyCustomerReturn > 0 ? `+${totals.qtyCustomerReturn.toLocaleString()} trả` : `${processedMovement.length.toLocaleString()} dòng`}
                            </p>
                            <p className="text-[10px] font-semibold text-slate-400">Tổng {processedMovement.length.toLocaleString()} bản ghi biến động</p>
                        </div>
                        <div className="w-8 h-8 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 hidden sm:flex items-center justify-center shrink-0">
                            <Package size={16} />
                        </div>
                    </div>

                    <div className="px-4 py-2 bg-gradient-to-br from-primary/[0.09] to-transparent dark:from-primary/[0.16] flex items-center justify-between gap-2">
                        <div>
                            <p className="text-[10px] font-extrabold text-primary/80 dark:text-emerald-400 uppercase tracking-wider">Tổng giá trị danh sách</p>
                            <p className="text-lg font-black text-primary dark:text-emerald-400 tabular-nums leading-snug">
                                {Math.round(totals.totalVal || 0).toLocaleString()} <span className="text-xs font-bold opacity-75">đ</span>
                            </p>
                            <p className="text-[10px] font-semibold text-slate-400">Trang này: {Math.round(pageTotals.totalVal || 0).toLocaleString()} đ</p>
                        </div>
                        <div className="w-8 h-8 rounded-xl bg-primary/15 text-primary dark:text-emerald-400 hidden sm:flex items-center justify-center shrink-0">
                            <BarChart3 size={16} />
                        </div>
                    </div>
                </div>
            </div>

            {/* Content Table */}
            <div className="pos-card flex-1 min-h-0 bg-transparent rounded-2xl border border-primary/20 dark:border-primary/25 overflow-hidden flex flex-col relative transition-all">
                {error && (
                    <div className="absolute inset-0 z-50 flex items-center justify-center bg-transparent ">
                        <div className="bg-rose-50 text-rose-700 p-6 rounded-2xl shadow border border-rose-200 flex flex-col items-center gap-4">
                            <AlertCircle size={36} />
                            <p className="font-bold text-sm text-center">{error}</p>
                            <button onClick={fetchData} className="px-5 py-2 bg-rose-600 text-white rounded-xl text-xs font-bold">Thử lại</button>
                        </div>
                    </div>
                )}

                <div className="overflow-auto flex-1 min-h-0 custom-scrollbar">
                    <table className="w-full text-left text-xs border-collapse min-w-[820px]">
                        <thead className="bg-primary/[0.08] dark:bg-primary/[0.15] border-b border-primary/15 sticky top-0 z-10 print:hidden text-[10px] font-extrabold tracking-wider text-primary/85 dark:text-emerald-300/90 uppercase ">
                            <tr>
                                <th className="w-28 py-2.5 px-4">Ngày / Giờ</th>
                                <th className="w-32 py-2.5 px-3">Chứng từ</th>
                                <th className="py-2.5 px-3">Sản phẩm</th>
                                <th className="w-28 py-2.5 px-3 text-center">Phân loại</th>
                                <th className="w-40 py-2.5 px-3">Đối tác</th>
                                <th className="w-24 py-2.5 px-3 text-right">SL đổi</th>
                                <th className="w-28 py-2.5 px-3 text-right">Đơn giá</th>
                                <th className="w-32 py-2.5 px-4 text-right">Thành tiền</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                            {loading ? (
                                Array.from({ length: 10 }).map((_, i) => (
                                    <tr key={i} className="">
                                        {Array.from({ length: 8 }).map((_, j) => (
                                            <td key={j} className="px-3.5 py-2.5"><div className="h-3.5 bg-slate-200/60 dark:bg-slate-800/60 rounded w-full" /></td>
                                        ))}
                                    </tr>
                                ))
                            ) : processedMovement.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="text-center py-16 text-slate-400">
                                        <div className="flex flex-col items-center gap-2.5">
                                            <div className="p-4 bg-primary/10 rounded-2xl">
                                                <ShoppingBag size={32} className="opacity-40 text-primary" />
                                            </div>
                                            <span className="font-bold text-sm text-slate-500">Chưa có dữ liệu biến động</span>
                                            <span className="text-xs text-slate-400">Thử thay đổi khoảng ngày hoặc bộ lọc khác</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                paginatedMovement.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-primary/[0.06] dark:hover:bg-primary/[0.12] even:bg-primary/[0.018] dark:even:bg-white/[0.015] transition-colors group">
                                        <td className="px-4 py-2 whitespace-nowrap">
                                            <div className="font-extrabold text-slate-800 dark:text-slate-100 tabular-nums leading-tight">
                                                {new Date(item.date).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                                            </div>
                                            <div className="text-[10px] font-semibold text-slate-400 tabular-nums">
                                                {new Date(item.date).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                                            </div>
                                        </td>
                                        <td className="px-3 py-2 whitespace-nowrap">
                                            <button
                                                onClick={() => onEditOrder({ display_id: item.display_id, id: item.order_id })}
                                                className="text-primary dark:text-[#d4a574] font-black hover:underline underline-offset-2"
                                            >
                                                #{item.display_id}
                                            </button>
                                        </td>
                                        <td className="px-3 py-2">
                                            <div className="font-bold text-slate-800 dark:text-slate-100 leading-tight line-clamp-1">{item.product_name}</div>
                                            {item.brand && (
                                                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-tight mt-0.5">{item.brand}</div>
                                            )}
                                        </td>
                                        <td className="px-3 py-2 whitespace-nowrap text-center">
                                            <span className={cn(
                                                "px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase border inline-block",
                                                item.isCustomerReturn
                                                    ? "bg-purple-500/12 text-purple-700 border-purple-500/25 dark:text-purple-300"
                                                    : item.isSupplierReturn
                                                        ? "bg-rose-500/12 text-rose-700 border-rose-500/25 dark:text-rose-300"
                                                        : item.type === 'Nhập'
                                                            ? "bg-amber-500/12 text-amber-700 border-amber-500/25 dark:text-amber-300"
                                                            : "bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:text-emerald-300"
                                            )}>
                                                {item.type}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", item.isReturn ? "bg-purple-500" : "bg-primary/40")} />
                                                <span className="font-semibold text-slate-600 dark:text-slate-300 truncate max-w-[150px]" title={item.partner_name || 'Khách lẻ'}>
                                                    {item.partner_name || 'Khách lẻ'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className={cn(
                                            "px-3 py-2 text-right font-black tabular-nums whitespace-nowrap",
                                            item.isCustomerReturn
                                                ? "text-purple-600 dark:text-purple-400"
                                                : item.isSupplierReturn
                                                    ? "text-rose-600 dark:text-rose-400"
                                                    : item.type === 'Nhập'
                                                        ? "text-amber-600 dark:text-amber-400"
                                                        : "text-emerald-600 dark:text-emerald-400"
                                        )}>
                                            {item.changeQty > 0 ? `+${item.absQty.toLocaleString()}` : `-${item.absQty.toLocaleString()}`}
                                        </td>
                                        <td className="px-3 py-2 text-right font-semibold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                                            {Math.round(item.price || 0).toLocaleString()}
                                        </td>
                                        <td className="px-4 py-2 text-right font-black text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                                            {Math.round(item.total || 0).toLocaleString()} đ
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Compact Pagination Bar */}
                {!loading && totalPages > 1 && (
                    <div className="px-4 py-2.5 border-t border-primary/15 bg-primary/[0.03] dark:bg-white/[0.02] flex flex-wrap items-center justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                            <span>Trang <strong className="text-primary dark:text-[#d4a574]">{currentPage}</strong> / {totalPages}</span>
                            <span className="opacity-30">•</span>
                            <span>Tổng <strong className="text-foreground">{processedMovement.length.toLocaleString()}</strong> bản ghi</span>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                disabled={currentPage === 1}
                                className="w-8 h-8 flex items-center justify-center border border-border rounded-xl disabled:opacity-30 transition-all hover:bg-primary hover:text-white"
                            >
                                <ChevronLeft size={15} />
                            </button>

                            <div className="flex gap-1 px-1">
                                {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
                                    let pageNum;
                                    if (totalPages <= 5) pageNum = i + 1;
                                    else if (currentPage <= 3) pageNum = i + 1;
                                    else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                                    else pageNum = currentPage - 2 + i;

                                    return (
                                        <button
                                            key={pageNum}
                                            onClick={() => setCurrentPage(pageNum)}
                                            className={cn(
                                                "w-8 h-8 rounded-xl font-black text-xs transition-all border",
                                                currentPage === pageNum
                                                    ? "bg-primary text-white border-primary"
                                                    : "bg-transparent border-border text-slate-500 hover:border-primary hover:text-primary"
                                            )}
                                        >
                                            {pageNum}
                                        </button>
                                    );
                                })}
                            </div>

                            <button
                                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                disabled={currentPage === totalPages}
                                className="w-8 h-8 flex items-center justify-center border border-border rounded-xl disabled:opacity-30 transition-all hover:bg-primary hover:text-white"
                            >
                                <ChevronRight size={15} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Summary;
