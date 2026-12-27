import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
    Search, Users, Phone, MapPin, CreditCard, Calendar,
    RefreshCw, Download, ShoppingCart, History, Package,
    ChevronDown, Receipt, CheckCircle2, Printer, Share2,
    Info, User, Plus, Edit2, Activity, Filter, RotateCcw,
    ArrowUpRight, ArrowDownLeft, Wallet, FileSpreadsheet,
    SlidersHorizontal, X, CalendarRange, CalendarDays,
    BarChart3, TrendingUp, Clock, Camera, List, FileText, QrCode
} from 'lucide-react';
import { cn, formatNumber, formatDebt, formatDate } from '../../lib/utils';
import {
    getIncludeBankQrPreference,
    setIncludeBankQrPreference,
    hasConfiguredBankInfo,
} from '../../lib/vietqr';
import LoadingOverlay from '../../components/layout/LoadingOverlay';
import Toast from '../../components/widgets/Toast';
import PrintTemplate from '../../components/panels/PrintTemplate';
import OrderEditPopup from '../../components/modals/OrderEditPopup';
import CustomDatePicker from '../../components/forms/CustomDatePicker';
import CustomSelect from '../../components/forms/CustomSelect';
import POSPartnerDropdown from '../../components/pos/POSPartnerDropdown';

const translateType = (type) => {
    if (!type) return '';
    const t = type.toLowerCase();
    const map = {
        'order': 'Hóa đơn',
        'voucher': 'Phiếu thu/chi',
        'bank': 'Ngân hàng',
        'system': 'Số dư đầu kỳ',
        'purchase': 'Nhập hàng',
        'sale': 'Bán hàng'
    };
    return map[t] || type;
};

const translateMethod = (method) => {
    if (!method) return '—';
    const methodStr = method.toLowerCase();
    const map = {
        'debt': 'Ghi nợ',
        'cash': 'Tiền mặt',
        'bank': 'Chuyển khoản'
    };
    return map[methodStr] || method;
};

const getPartnerRoleInfo = (partner) => {
    if (!partner) return { label: 'Đối tác', badgeClass: 'bg-slate-500/10 text-slate-600 border-slate-500/20' };
    const isBoth = (partner.is_customer && partner.is_supplier) || partner.type === 'Both';
    const isCust = partner.is_customer || partner.type === 'Customer';
    if (isBoth) {
        return {
            label: 'Khách hàng & NCC',
            short: 'KH & NCC',
            badgeClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
        };
    }
    if (isCust) {
        return {
            label: 'Khách hàng',
            short: 'KH',
            badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
        };
    }
    return {
        label: 'Nhà cung cấp',
        short: 'NCC',
        badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20'
    };
};

const getBalanceHint = (balance) => {
    const val = Number(balance) || 0;
    if (val > 0) return { text: 'Khách đang nợ cửa hàng', color: 'text-blue-600 dark:text-blue-400', dot: 'bg-blue-500', pill: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' };
    if (val < 0) return { text: 'Cửa hàng nợ / Khách trả thừa', color: 'text-rose-600 dark:text-rose-400', dot: 'bg-rose-500', pill: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' };
    return { text: 'Đã thanh toán hết (0đ)', color: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500', pill: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' };
};

const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { staggerChildren: 0.035, delayChildren: 0.03 }
    }
};

const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] }
    }
};

const dropdownVariants = {
    hidden: { opacity: 0, y: -8, scale: 0.98 },
    visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.16, ease: [0.16, 1, 0.3, 1] } },
    exit: { opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.12 } }
};

export default function PartnerProfile() {
    const { id: urlParamId } = useParams();
    const navigate = useNavigate();

    // Selection state
    const [partners, setPartners] = useState([]);
    const [selectedPartner, setSelectedPartner] = useState(null);
    const [editingOrder, setEditingOrder] = useState(null);

    // Data state
    const [ledger, setLedger] = useState([]);
    const [stats, setStats] = useState({
        total_bought: 0,
        total_paid: 0,
        current_balance: 0,
        order_count: 0
    });
    const [debtCycles, setDebtCycles] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage] = useState(15);

    // Filter state (ALL preserved)
    const [filterType, setFilterType] = useState('all'); // all, debt, cash
    const [filterScope, setFilterScope] = useState('all'); // all, latest_payment, payment_range, debt_cycle, custom_date, month, quarter, year
    const [selectedCycleId, setSelectedCycleId] = useState('all');
    const [startCycleId, setStartCycleId] = useState('all');
    const [endCycleId, setEndCycleId] = useState('all');

    const [filterYear, setFilterYear] = useState(new Date().getFullYear().toString());
    const [filterMonth, setFilterMonth] = useState((new Date().getMonth() + 1).toString());
    const [filterQuarter, setFilterQuarter] = useState(Math.ceil((new Date().getMonth() + 1) / 3).toString());
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    const [startPaymentKey, setStartPaymentKey] = useState('');
    const [endPaymentKey, setEndPaymentKey] = useState('');

    const getVal = (v) => (typeof v === 'object' && v !== null && 'target' in v ? v.target.value : v);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedPartner?.id, filterType, selectedCycleId, startCycleId, endCycleId, filterScope, filterYear, filterMonth, filterQuarter, startDate, endDate, startPaymentKey, endPaymentKey]);

    const [loadingDetails, setLoadingDetails] = useState(false);
    const [copyingImage, setCopyingImage] = useState(false);
    const [showCopyImgMenu, setShowCopyImgMenu] = useState(false);
    const copyImgMenuRef = useRef(null);
    const [exportingPdf, setExportingPdf] = useState(false);
    const [showPdfMenu, setShowPdfMenu] = useState(false);
    const pdfMenuRef = useRef(null);
    const [includeBankQr, setIncludeBankQr] = useState(() => getIncludeBankQrPreference());
    const [toast, setToast] = useState(null);
    const [searching, setSearching] = useState(false);
    const [printTemplate, setPrintTemplate] = useState(null);
    const [printSettings, setPrintSettings] = useState({});
    const printRef = useRef();

    useEffect(() => {
        fetchPartners();
        fetchPrintTemplate();
    }, []);

    const fetchPrintTemplate = async () => {
        try {
            const res = await axios.get('/api/print-templates?module=PartnerLedger');
            if (res.data && res.data.length > 0) {
                const template = res.data.find(t => t.is_default) || res.data[0];
                setPrintTemplate(template);
                if (typeof template.config === 'string') {
                    setPrintSettings(JSON.parse(template.config));
                } else {
                    setPrintSettings(template.config || {});
                }
            }
        } catch (err) {
            console.error("Error fetching print template", err);
        }
    };

    useEffect(() => {
        if (Array.isArray(partners) && partners.length > 0) {
            const targetId = urlParamId ? parseInt(urlParamId) : parseInt(localStorage.getItem('selected_partner_id'));
            if (targetId) {
                const partner = partners.find(p => p.id === targetId);
                if (partner) {
                    setSelectedPartner(partner);
                }
            }
        }
    }, [urlParamId, partners]);

    useEffect(() => {
        if (selectedPartner) {
            localStorage.setItem('selected_partner_id', selectedPartner.id.toString());
        }
    }, [selectedPartner]);

    const fetchPartners = async (query = '') => {
        setSearching(true);
        try {
            const res = await axios.get('/api/partners', { params: { search: query } });
            const list = Array.isArray(res.data)
                ? res.data
                : (Array.isArray(res.data?.items)
                    ? res.data.items
                    : (Array.isArray(res.data?.partners)
                        ? res.data.partners
                        : []));
            setPartners(list);
            const targetId = urlParamId ? parseInt(urlParamId) : parseInt(localStorage.getItem('selected_partner_id'));
            if (targetId && !selectedPartner) {
                const p = list.find(x => x.id === targetId);
                if (p) setSelectedPartner(p);
            }
        } catch (err) {
            console.error('Lỗi tải đối tác:', err);
            setToast({ message: 'Không thể tải danh sách đối tác', type: 'error' });
        } finally {
            setSearching(false);
        }
    };

    const handlePrint = () => {
        window.print();
    };

    const handleShare = async () => {
        if (!selectedPartner) return;
        const text = `LYANG POS - HỒ SƠ ĐỐI TÁC\nTên: ${selectedPartner.name}\nSĐT: ${selectedPartner.phone || 'N/A'}\nDư nợ: ${formatDebt(stats.current_balance ?? selectedPartner.debt_balance)}\nThời gian: ${new Date().toLocaleString('vi-VN')}`;
        try {
            if (navigator.share) {
                await navigator.share({ title: 'Hồ sơ đối tác', text });
            } else {
                await navigator.clipboard.writeText(text);
                setToast({ message: 'Đã sao chép thông tin vào bộ nhớ tạm', type: 'success' });
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleExport = async () => {
        if (!selectedPartner) return;
        try {
            const { start_date, end_date } = getBackendDateParams();
            let url = `/api/partners/${selectedPartner.id}/ledger?filter_type=${filterType}`;
            if (start_date) url += `&start_date=${start_date}`;
            if (end_date) url += `&end_date=${end_date}`;
            const res = await axios.get(url);
            const data = res.data;
            const items = data.timeline || data.items || data.ledger || (Array.isArray(data) ? data : []);

            const XLSX = await import('xlsx');
            const rows = items.map((t, idx) => ({
                "STT": idx + 1,
                "Thời gian": t.date || '',
                "Mã chứng từ": t.display_id || t.ref_id || '',
                "Nội dung": t.desc || t.sub_type || '',
                "Phương thức": translateMethod(t.payment_method),
                "Số tiền": Number(t.total_amount || t.increase || t.decrease) || 0,
                "Dư nợ": t.running_balance !== undefined ? Number(t.running_balance) : '',
                "Nhân viên": t.user_name || ''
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
            XLSX.utils.book_append_sheet(wb, ws, "LichSuDoiTac");
            const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
            const { saveOrOpenFile } = await import('../../utils/downloadHelper');
            await saveOrOpenFile(wbout, `lich_su_doi_tac_${selectedPartner.name.replace(/\s+/g, '_')}.xlsx`, true);
            setToast({ message: "Đã xuất file lịch sử đối tác thành công!", type: "success" });
        } catch (err) {
            console.error("Export Error:", err);
            setToast({ message: "Không thể xuất file lịch sử đối tác", type: "error" });
        }
    };

    useEffect(() => {
        if (!showCopyImgMenu && !showPdfMenu) return;
        const onOutside = (e) => {
            if (copyImgMenuRef.current && !copyImgMenuRef.current.contains(e.target)) {
                setShowCopyImgMenu(false);
            }
            if (pdfMenuRef.current && !pdfMenuRef.current.contains(e.target)) {
                setShowPdfMenu(false);
            }
        };
        document.addEventListener('mousedown', onOutside);
        return () => document.removeEventListener('mousedown', onOutside);
    }, [showCopyImgMenu, showPdfMenu]);

    const handleToggleBankQr = () => {
        setIncludeBankQr((prev) => {
            const next = !prev;
            setIncludeBankQrPreference(next);
            return next;
        });
    };

    const handleExportPdf = async (includeDetails) => {
        if (!selectedPartner || exportingPdf) return;
        setShowPdfMenu(false);
        setExportingPdf(true);
        try {
            const { exportPartnerLedgerPdf } = await import('../../lib/copyPartnerLedgerImage');
            await exportPartnerLedgerPdf({
                partner: selectedPartner,
                ledger: displayLedger,
                summary: periodSummary,
                currentBalance: stats.current_balance,
                filterLabel: activeFilterSummary,
                includeDetails,
                includeBankQr,
                bankSettings: printSettings,
            });
            const modeLabel = includeDetails ? 'kèm chi tiết hàng hóa' : 'chỉ nội dung chính';
            setToast({ message: `Đã xuất file PDF sổ giao dịch (${modeLabel})!`, type: 'success' });
        } catch (err) {
            console.error('Export PDF error:', err);
            setToast({ message: 'Không thể xuất file PDF sổ giao dịch', type: 'error' });
        } finally {
            setExportingPdf(false);
        }
    };

    const handleCopyLedgerImage = async (includeDetails) => {
        if (!selectedPartner || copyingImage) return;
        setShowCopyImgMenu(false);
        setCopyingImage(true);
        try {
            const { copyPartnerLedgerImageToClipboard } = await import('../../lib/copyPartnerLedgerImage');
            const res = await copyPartnerLedgerImageToClipboard({
                partner: selectedPartner,
                ledger: displayLedger,
                summary: periodSummary,
                currentBalance: stats.current_balance,
                filterLabel: activeFilterSummary,
                includeDetails,
                includeBankQr,
                bankSettings: printSettings,
            });
            const modeLabel = includeDetails ? 'kèm chi tiết hàng hóa' : 'chỉ nội dung chính';
            setToast({
                message: res?.mode === 'download'
                    ? `Đã tải ảnh sổ giao dịch (${modeLabel})!`
                    : `Đã copy ảnh sổ giao dịch (${modeLabel})!`,
                type: 'success',
            });
        } catch (err) {
            console.error('Copy ledger image error:', err);
            setToast({ message: 'Không thể tạo ảnh sổ giao dịch', type: 'error' });
        } finally {
            setCopyingImage(false);
        }
    };

    const handleRefresh = async () => {
        if (selectedPartner) {
            await fetchPartnerDetails();
            await fetchDebtCycles();
            setToast({ message: 'Đã cập nhật dữ liệu mới nhất', type: 'success' });
        }
        fetchPartners();
    };

    const handleResetFilters = () => {
        setFilterType('all');
        setFilterScope('all');
        setSelectedCycleId('all');
        setStartCycleId('all');
        setEndCycleId('all');
        setStartDate('');
        setEndDate('');
        setStartPaymentKey('');
        setEndPaymentKey('');
    };

    const getBackendDateParams = () => {
        let start = '';
        let end = '';
        const year = filterYear || new Date().getFullYear().toString();

        if (filterScope === 'year') {
            start = `${year}-01-01T00:00:00`;
            end = `${year}-12-31T23:59:59`;
        } else if (filterScope === 'month') {
            if (filterMonth) {
                const m = parseInt(filterMonth);
                const lastDay = new Date(parseInt(year), m, 0).getDate();
                const mStr = m < 10 ? `0${m}` : `${m}`;
                start = `${year}-${mStr}-01T00:00:00`;
                end = `${year}-${mStr}-${lastDay}T23:59:59`;
            } else {
                start = `${year}-01-01T00:00:00`;
                end = `${year}-12-31T23:59:59`;
            }
        } else if (filterScope === 'quarter') {
            if (filterQuarter === '1') {
                start = `${year}-01-01T00:00:00`;
                end = `${year}-03-31T23:59:59`;
            } else if (filterQuarter === '2') {
                start = `${year}-04-01T00:00:00`;
                end = `${year}-06-30T23:59:59`;
            } else if (filterQuarter === '3') {
                start = `${year}-07-01T00:00:00`;
                end = `${year}-09-30T23:59:59`;
            } else if (filterQuarter === '4') {
                start = `${year}-10-01T00:00:00`;
                end = `${year}-12-31T23:59:59`;
            } else {
                start = `${year}-01-01T00:00:00`;
                end = `${year}-12-31T23:59:59`;
            }
        } else if (filterScope === 'custom_date') {
            if (startDate) start = `${startDate}T00:00:00`;
            if (endDate) end = `${endDate}T23:59:59`;
        }

        return { start_date: start, end_date: end };
    };

    useEffect(() => {
        if (selectedPartner) {
            fetchPartnerDetails();
            fetchDebtCycles();
            if (!urlParamId || parseInt(urlParamId) !== selectedPartner.id) {
                window.history.replaceState(null, '', `#/partner-profile/${selectedPartner.id}`);
            }
        }
    }, [selectedPartner, filterType, filterScope, filterYear, filterMonth, filterQuarter, startDate, endDate]);

    const fetchPartnerDetails = async () => {
        if (!selectedPartner) return;
        setLoadingDetails(true);
        try {
            const { start_date, end_date } = getBackendDateParams();
            const params = { filter_type: filterType };
            if (start_date) params.start_date = start_date;
            if (end_date) params.end_date = end_date;

            const res = await axios.get(`/api/partners/${selectedPartner.id}/ledger`, { params });
            setLedger(res.data.ledger || []);
            setStats(prev => ({
                ...prev,
                current_balance: res.data.current_balance
            }));
        } catch (err) {
            console.error('Lỗi tải chi tiết giao dịch:', err);
            setToast({ message: 'Lỗi tải chi tiết giao dịch', type: 'error' });
        } finally {
            setLoadingDetails(false);
        }
    };

    const fetchDebtCycles = async () => {
        if (!selectedPartner) return;
        try {
            const res = await axios.get(`/api/partners/${selectedPartner.id}/debt-cycles`);
            setDebtCycles(res.data);
        } catch (err) {
            console.error('Failed to fetch cycles', err);
        }
    };

    const selectPartner = useCallback((p) => {
        setSelectedPartner(p);
    }, []);

    const handleCreateQuickPartner = useCallback((q) => {
        navigate('/partners', { state: { openAdd: true, initialName: q } });
    }, [navigate]);

    const paymentRecords = useMemo(() => {
        return ledger.filter(o => o.type === 'Voucher' || o.type === 'Bank' || (o.decrease && o.decrease > 0));
    }, [ledger]);

    useEffect(() => {
        if (filterScope === 'payment_range' && paymentRecords.length > 0) {
            const getKey = (p) => `${p.type}_${p.id}_${p.date}`;
            if (!startPaymentKey || !paymentRecords.some(p => getKey(p) === startPaymentKey)) {
                const older = paymentRecords.length > 1 ? paymentRecords[paymentRecords.length - 1] : paymentRecords[0];
                setStartPaymentKey(getKey(older));
            }
            if (!endPaymentKey || (endPaymentKey !== 'now' && !paymentRecords.some(p => getKey(p) === endPaymentKey))) {
                const newer = paymentRecords[0];
                setEndPaymentKey(getKey(newer));
            }
        }
    }, [filterScope, paymentRecords, startPaymentKey, endPaymentKey]);

    const getPaymentLabel = (p) => {
        const dStr = formatDate(p.date);
        const amt = (p.decrease && p.decrease > 0) ? p.decrease : (p.increase && p.increase > 0 ? p.increase : 0);
        const typeStr = p.type === 'Voucher'
            ? (p.decrease > 0 ? 'Thu' : 'Chi')
            : p.type === 'Bank'
                ? 'CK'
                : 'Trả tiền';
        return `${dStr.split(' ')[0]} - ${typeStr} #${p.ref_id} (${formatNumber(amt)}đ)`;
    };

    let displayLedger = [...ledger];
    if (filterScope === 'latest_payment') {
        const latestPaymentIdx = displayLedger.findIndex(o => o.type === 'Voucher' || o.type === 'Bank' || (o.decrease && o.decrease > 0));
        if (latestPaymentIdx !== -1) {
            displayLedger = displayLedger.slice(0, latestPaymentIdx + 1);
        }
    } else if (filterScope === 'payment_range' && startPaymentKey && endPaymentKey) {
        const getKey = (o) => `${o.type}_${o.id}_${o.date}`;
        const idxA = displayLedger.findIndex(o => getKey(o) === startPaymentKey);
        const idxB = endPaymentKey === 'now' ? 0 : displayLedger.findIndex(o => getKey(o) === endPaymentKey);
        if (idxA !== -1 && idxB !== -1) {
            const minIdx = Math.min(idxA, idxB);
            const maxIdx = Math.max(idxA, idxB);
            displayLedger = displayLedger.slice(minIdx, maxIdx + 1);
        }
    } else if (filterScope === 'debt_cycle') {
        const activeStart = startCycleId !== 'all' ? startCycleId : (selectedCycleId !== 'all' ? selectedCycleId : 'all');
        const activeEnd = endCycleId;

        if (activeStart !== 'all' || activeEnd !== 'all') {
            const cycleA = activeStart !== 'all' ? debtCycles.find(c => c.id.toString() === activeStart.toString()) : null;
            const cycleB = activeEnd !== 'all' && activeEnd !== 'now' ? debtCycles.find(c => c.id.toString() === activeEnd.toString()) : null;

            let minTime = -Infinity;
            let maxTime = Infinity;

            if (cycleA && cycleB) {
                const sA = new Date(cycleA.start_date).getTime();
                const eA = cycleA.end_date ? new Date(cycleA.end_date).getTime() : Date.now();
                const sB = new Date(cycleB.start_date).getTime();
                const eB = cycleB.end_date ? new Date(cycleB.end_date).getTime() : Date.now();
                minTime = Math.min(sA, sB);
                maxTime = Math.max(eA, eB);
            } else if (cycleA) {
                minTime = new Date(cycleA.start_date).getTime();
                if (activeEnd === 'now') {
                    maxTime = Infinity;
                } else if (cycleA.end_date) {
                    maxTime = new Date(cycleA.end_date).getTime();
                } else {
                    maxTime = Infinity;
                }
            } else if (cycleB) {
                maxTime = cycleB.end_date ? new Date(cycleB.end_date).getTime() : Date.now();
            }

            displayLedger = displayLedger.filter(o => {
                const t = new Date(o.date).getTime();
                return t >= minTime && t <= maxTime;
            });
        }
    }

    // Computed summary metrics for the currently filtered ledger
    const periodSummary = useMemo(() => {
        let totalIncrease = 0;
        let totalDecrease = 0;
        let orderCount = 0;
        let paymentCount = 0;

        displayLedger.forEach((item) => {
            if (item.increase > 0) totalIncrease += Number(item.increase) || 0;
            if (item.decrease > 0) {
                totalDecrease += Number(item.decrease) || 0;
                paymentCount += 1;
            }
            if (item.type === 'Order') orderCount += 1;
        });

        const closingBalance = displayLedger.length > 0
            ? (displayLedger[0]?.running_balance ?? stats.current_balance ?? 0)
            : (stats.current_balance ?? 0);

        return { totalIncrease, totalDecrease, orderCount, paymentCount, closingBalance };
    }, [displayLedger, stats.current_balance]);

    const activeFilterSummary = useMemo(() => {
        const parts = [];
        if (filterType === 'debt') parts.push('Chỉ ghi nợ');
        else if (filterType === 'cash') parts.push('Chỉ tiền mặt');

        if (filterScope === 'latest_payment') parts.push('Trả gần nhất → Nay');
        else if (filterScope === 'payment_range') parts.push('Giữa 2 kỳ trả');
        else if (filterScope === 'debt_cycle') parts.push('Theo chu kỳ nợ');
        else if (filterScope === 'month') parts.push(`Tháng ${filterMonth}/${filterYear}`);
        else if (filterScope === 'quarter') parts.push(`Quý ${filterQuarter}/${filterYear}`);
        else if (filterScope === 'year') parts.push(`Năm ${filterYear}`);
        else if (filterScope === 'custom_date') {
            parts.push(startDate || endDate ? `${startDate || '...'} → ${endDate || '...'}` : 'Tùy chọn ngày');
        }
        return parts.length > 0 ? parts.join(' • ') : 'Toàn bộ lịch sử';
    }, [filterType, filterScope, filterMonth, filterQuarter, filterYear, startDate, endDate]);

    const hasActiveFilter = filterType !== 'all' || filterScope !== 'all';
    const roleInfo = getPartnerRoleInfo(selectedPartner);
    const balanceHint = getBalanceHint(stats.current_balance);

    // Quick-pick partners for empty state (top debtors first)
    const quickPickPartners = useMemo(() => {
        return [...partners]
            .sort((a, b) => Math.abs(b.debt_balance || 0) - Math.abs(a.debt_balance || 0))
            .slice(0, 8);
    }, [partners]);

    return (
        <div className="w-full bg-transparent font-sans print:bg-white print:text-black">
            <m.div
                initial="hidden"
                animate="visible"
                variants={containerVariants}
                className="pt-1.5 px-4 pb-20 w-full max-w-[1600px] mx-auto flex flex-col gap-3 relative font-sans no-print"
            >
                {/* 1. Top Header + Partner Search Switcher */}
                <m.div variants={itemVariants} className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 shrink-0 relative z-[110]">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-black text-primary uppercase tracking-tight flex items-center gap-2.5 leading-tight">
                            <Users className="text-primary shrink-0" size={26} />
                            Hồ sơ đối tác
                        </h1>
                        <div className="flex items-center gap-2 mt-0.5">
                            <span className="px-1.5 py-0.5 bg-primary/10 text-primary text-[9px] font-black uppercase rounded-md tracking-tighter">LyangPOS</span>
                            <span className="w-1 h-1 rounded-full bg-primary/60" />
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                Tra cứu nhanh công nợ, lịch sử mua bán & thanh toán của từng đối tác
                            </p>
                        </div>
                    </div>

                    {/* Isolated Partner Switcher Search Box (zero parent re-renders on typing/hover) */}
                    <PartnerSearchBox
                        partners={partners}
                        selectedPartnerName={selectedPartner?.name || ''}
                        onSelectPartner={selectPartner}
                        onCreateQuickPartner={handleCreateQuickPartner}
                    />
                </m.div>

                {selectedPartner ? (
                    <m.div
                        key={selectedPartner.id}
                        initial="hidden"
                        animate="visible"
                        variants={containerVariants}
                        className="w-full space-y-3"
                    >
                        {/* 2. Compact Partner Identity & Inline KPI Strip */}
                        <m.div variants={itemVariants} className="pos-card bg-surface/80 border border-border rounded-2xl shadow-xs relative z-50">
                            {/* Top Row: Avatar, Name, Contact, Actions */}
                            <div className="px-4 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#2d5016] to-[#4a7c59] flex items-center justify-center text-white shrink-0 relative shadow-sm">
                                        <span className="text-lg font-black">
                                            {selectedPartner.name ? selectedPartner.name.charAt(0).toUpperCase() : '?'}
                                        </span>
                                        <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#d4a574] border-2 border-white dark:border-slate-900 flex items-center justify-center">
                                            <CheckCircle2 size={8} className="text-white" />
                                        </div>
                                    </div>

                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <h2 className="text-base md:text-lg font-black tracking-tight text-slate-900 dark:text-white truncate">
                                                {selectedPartner.name}
                                            </h2>
                                            <span className={cn("px-2 py-0.5 rounded-md text-[10px] font-black uppercase border", roleInfo.badgeClass)}>
                                                {roleInfo.label}
                                            </span>
                                            <span className="px-1.5 py-0.5 bg-surface-2 rounded-md text-[10px] font-bold text-slate-500 dark:text-slate-400 border border-border">
                                                #{selectedPartner.id}
                                            </span>
                                            {debtCycles.length > 0 && (
                                                <span className={cn(
                                                    "px-2 py-0.5 rounded-md text-[10px] font-black uppercase border",
                                                    debtCycles[0].status === 'Đang nợ'
                                                        ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                                                        : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                                                )}>
                                                    {debtCycles[0].status === 'Đang nợ' ? 'Đang nợ' : 'Đã tất toán'}
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                                            <span className="inline-flex items-center gap-1">
                                                <Phone size={11} className="text-primary dark:text-[#d4a574]" />
                                                {selectedPartner.phone || 'Chưa có SĐT'}
                                            </span>
                                            <span className="inline-flex items-center gap-1 truncate max-w-[460px]">
                                                <MapPin size={11} className="text-primary dark:text-[#d4a574] shrink-0" />
                                                <span className="truncate">{selectedPartner.address || 'Chưa có địa chỉ'}</span>
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Compact Action Buttons */}
                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    <button
                                        onClick={() => navigate(`/pos?partner_id=${selectedPartner.id}`)}
                                        className="flex items-center gap-1.5 bg-primary hover:bg-primary/90 text-white px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all shadow-xs active:scale-[0.98]"
                                    >
                                        <ShoppingCart size={13} strokeWidth={2.5} />
                                        <span>Bán hàng</span>
                                    </button>
                                    <button
                                        onClick={handlePrint}
                                        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-surface-2/60 hover:bg-primary/10 border border-border rounded-xl text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:text-primary transition-all"
                                        title="In sổ công nợ"
                                    >
                                        <Printer size={13} />
                                        <span className="hidden sm:inline">In sổ nợ</span>
                                    </button>
                                    {/* Copy Ledger Image Popover */}
                                    <div className="relative" ref={copyImgMenuRef}>
                                        <button
                                            onClick={() => setShowCopyImgMenu((v) => !v)}
                                            disabled={copyingImage}
                                            className={cn(
                                                "flex items-center gap-1.5 px-2.5 py-1.5 border rounded-xl text-[11px] font-bold transition-all",
                                                showCopyImgMenu
                                                    ? "bg-primary text-white border-primary shadow-xs"
                                                    : "bg-surface-2/60 hover:bg-primary/10 border-border text-slate-700 dark:text-slate-200 hover:text-primary"
                                            )}
                                            title="Copy ảnh sổ chi tiết giao dịch gửi khách"
                                        >
                                            <Camera size={13} className={copyingImage ? "" : ""} />
                                            <span className="hidden sm:inline">{copyingImage ? 'Đang chụp...' : 'Copy ảnh'}</span>
                                            <ChevronDown size={11} className={cn("transition-transform", showCopyImgMenu && "rotate-180")} />
                                        </button>

                                        <AnimatePresence>
                                            {showCopyImgMenu && (
                                                <m.div
                                                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                                                    transition={{ duration: 0.14 }}
                                                    className="frosted-glass absolute right-0 top-full mt-1.5 w-64 rounded-2xl border border-border shadow-2xl p-1.5 z-[200]"
                                                >
                                                    <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                                        Chọn kiểu ảnh sổ giao dịch
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopyLedgerImage(false)}
                                                        className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl hover:bg-primary/10 text-left transition-colors group"
                                                    >
                                                        <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                                            <List size={14} />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-primary">
                                                                Chỉ nội dung chính
                                                            </p>
                                                            <p className="text-[10px] font-medium text-slate-400 leading-snug mt-0.5">
                                                                Gọn nhẹ: ngày, nội dung, ghi nợ, thanh toán, dư nợ
                                                            </p>
                                                        </div>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopyLedgerImage(true)}
                                                        className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl hover:bg-primary/10 text-left transition-colors group"
                                                    >
                                                        <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                                            <Package size={14} />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-primary">
                                                                Kèm chi tiết hàng hóa
                                                            </p>
                                                            <p className="text-[10px] font-medium text-slate-400 leading-snug mt-0.5">
                                                                Đầy đủ tên sản phẩm, SL, đơn giá trong từng đơn
                                                            </p>
                                                        </div>
                                                    </button>
                                                    {selectedPartner?.type !== 'Supplier' && (
                                                        <div className="mt-1 pt-1 border-t border-border/60">
                                                            <button
                                                                type="button"
                                                                onClick={handleToggleBankQr}
                                                                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-primary/10 text-left transition-colors"
                                                            >
                                                                <div className="flex items-center gap-2 min-w-0">
                                                                    <QrCode size={14} className={cn("shrink-0", includeBankQr ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400")} />
                                                                    <div className="min-w-0">
                                                                        <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                                                                            Kèm STK & mã QR
                                                                        </p>
                                                                        <p className="text-[9.5px] font-medium text-slate-400 truncate">
                                                                            {hasConfiguredBankInfo(printSettings)
                                                                                ? `${printSettings.shop_bank || 'NH'} • ${printSettings.shop_bank_account}`
                                                                                : 'Chưa cài STK ở Cài đặt'}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                                <span className={cn(
                                                                    "w-8 h-4.5 rounded-full p-0.5 transition-colors shrink-0 flex items-center",
                                                                    includeBankQr ? "bg-emerald-500 justify-end" : "bg-slate-300 dark:bg-white/20 justify-start"
                                                                )}>
                                                                    <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                                                                </span>
                                                            </button>
                                                        </div>
                                                    )}
                                                </m.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                    {/* Export PDF Popover */}
                                    <div className="relative" ref={pdfMenuRef}>
                                        <button
                                            onClick={() => { setShowPdfMenu((v) => !v); setShowCopyImgMenu(false); }}
                                            disabled={exportingPdf}
                                            className={cn(
                                                "flex items-center gap-1.5 px-2.5 py-1.5 border rounded-xl text-[11px] font-bold transition-all",
                                                showPdfMenu
                                                    ? "bg-primary text-white border-primary shadow-xs"
                                                    : "bg-surface-2/60 hover:bg-primary/10 border-border text-slate-700 dark:text-slate-200 hover:text-primary"
                                            )}
                                            title="Xuất file PDF sổ chi tiết giao dịch"
                                        >
                                            <FileText size={13} className={exportingPdf ? "" : ""} />
                                            <span className="hidden sm:inline">{exportingPdf ? 'Đang xuất...' : 'Xuất PDF'}</span>
                                            <ChevronDown size={11} className={cn("transition-transform", showPdfMenu && "rotate-180")} />
                                        </button>

                                        <AnimatePresence>
                                            {showPdfMenu && (
                                                <m.div
                                                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                                                    transition={{ duration: 0.14 }}
                                                    className="frosted-glass absolute right-0 top-full mt-1.5 w-64 rounded-2xl border border-border shadow-2xl p-1.5 z-[200]"
                                                >
                                                    <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                                        Chọn kiểu xuất PDF (A4)
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleExportPdf(false)}
                                                        className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl hover:bg-primary/10 text-left transition-colors group"
                                                    >
                                                        <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                                            <List size={14} />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-primary">
                                                                Chỉ nội dung chính
                                                            </p>
                                                            <p className="text-[10px] font-medium text-slate-400 leading-snug mt-0.5">
                                                                PDF gọn nhẹ: ngày, nội dung, ghi nợ, thanh toán, dư nợ
                                                            </p>
                                                        </div>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleExportPdf(true)}
                                                        className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl hover:bg-primary/10 text-left transition-colors group"
                                                    >
                                                        <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                                            <Package size={14} />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-primary">
                                                                Kèm chi tiết hàng hóa
                                                            </p>
                                                            <p className="text-[10px] font-medium text-slate-400 leading-snug mt-0.5">
                                                                PDF đầy đủ tên sản phẩm, SL, đơn giá trong từng đơn
                                                            </p>
                                                        </div>
                                                    </button>
                                                    {selectedPartner?.type !== 'Supplier' && (
                                                        <div className="mt-1 pt-1 border-t border-border/60">
                                                            <button
                                                                type="button"
                                                                onClick={handleToggleBankQr}
                                                                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-primary/10 text-left transition-colors"
                                                            >
                                                                <div className="flex items-center gap-2 min-w-0">
                                                                    <QrCode size={14} className={cn("shrink-0", includeBankQr ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400")} />
                                                                    <div className="min-w-0">
                                                                        <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                                                                            Kèm STK & mã QR
                                                                        </p>
                                                                        <p className="text-[9.5px] font-medium text-slate-400 truncate">
                                                                            {hasConfiguredBankInfo(printSettings)
                                                                                ? `${printSettings.shop_bank || 'NH'} • ${printSettings.shop_bank_account}`
                                                                                : 'Chưa cài STK ở Cài đặt'}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                                <span className={cn(
                                                                    "w-8 h-4.5 rounded-full p-0.5 transition-colors shrink-0 flex items-center",
                                                                    includeBankQr ? "bg-emerald-500 justify-end" : "bg-slate-300 dark:bg-white/20 justify-start"
                                                                )}>
                                                                    <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                                                                </span>
                                                            </button>
                                                        </div>
                                                    )}
                                                </m.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                    <button
                                        onClick={handleExport}
                                        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-surface-2/60 hover:bg-primary/10 border border-border rounded-xl text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:text-primary transition-all"
                                        title="Xuất Excel sổ nợ"
                                    >
                                        <FileSpreadsheet size={13} />
                                        <span className="hidden sm:inline">Excel</span>
                                    </button>
                                    <button
                                        onClick={handleShare}
                                        className="p-1.5 bg-surface-2/60 hover:bg-primary/10 border border-border rounded-xl text-slate-600 dark:text-slate-300 hover:text-primary transition-all"
                                        title="Chia sẻ / Sao chép thông tin"
                                    >
                                        <Share2 size={14} />
                                    </button>
                                    <button
                                        onClick={() => navigate('/invoice-designer?module=PartnerLedger')}
                                        className="p-1.5 bg-surface-2/60 hover:bg-primary/10 border border-border rounded-xl text-slate-500 hover:text-primary transition-all"
                                        title="Cấu hình mẫu in sổ nợ"
                                    >
                                        <Info size={14} />
                                    </button>
                                    <button
                                        onClick={handleRefresh}
                                        className="p-1.5 bg-surface-2/60 hover:bg-primary/10 border border-border rounded-xl text-slate-500 hover:text-primary transition-all"
                                        title="Làm mới dữ liệu"
                                    >
                                        <RefreshCw size={14} className={loadingDetails ? "animate-spin text-primary" : ""} />
                                    </button>
                                </div>
                            </div>

                            {/* Bottom Row: Compact Unified 4-Column Metric Strip */}
                            <div className="grid grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 xl:divide-x divide-border/70 border-t border-border/70 bg-surface-2/25 dark:bg-slate-900/30 rounded-b-2xl">
                                {/* KPI 1: Current Balance */}
                                <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Dư nợ hiện tại</p>
                                        <p className={cn("text-lg font-black tabular-nums tracking-tight leading-snug", balanceHint.color)}>
                                            {formatDebt(stats.current_balance)}
                                        </p>
                                        <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                                            <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", balanceHint.dot)} />
                                            {balanceHint.text}
                                        </p>
                                    </div>
                                    <Wallet size={16} className="text-primary/40 shrink-0 hidden sm:block" />
                                </div>

                                {/* KPI 2: Period Debt Increase (+) */}
                                <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-extrabold text-blue-600/80 dark:text-blue-400 uppercase tracking-wider">Ghi nợ trong kỳ (+)</p>
                                        <p className="text-lg font-black tabular-nums tracking-tight leading-snug text-blue-600 dark:text-blue-400">
                                            +{formatNumber(periodSummary.totalIncrease)} <span className="text-xs font-bold opacity-70">đ</span>
                                        </p>
                                        <p className="text-[10px] font-semibold text-slate-400 truncate">
                                            {periodSummary.orderCount} hóa đơn trong bộ lọc
                                        </p>
                                    </div>
                                    <ArrowUpRight size={16} className="text-blue-500/40 shrink-0 hidden sm:block" />
                                </div>

                                {/* KPI 3: Period Payments (-) */}
                                <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-extrabold text-emerald-700/80 dark:text-emerald-400 uppercase tracking-wider">Đã thanh toán (-)</p>
                                        <p className="text-lg font-black tabular-nums tracking-tight leading-snug text-emerald-600 dark:text-emerald-400">
                                            -{formatNumber(periodSummary.totalDecrease)} <span className="text-xs font-bold opacity-70">đ</span>
                                        </p>
                                        <p className="text-[10px] font-semibold text-slate-400 truncate">
                                            {periodSummary.paymentCount} lần thu/trả trong kỳ
                                        </p>
                                    </div>
                                    <ArrowDownLeft size={16} className="text-emerald-500/40 shrink-0 hidden sm:block" />
                                </div>

                                {/* KPI 4: Filtered Scope Overview */}
                                <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Phạm vi đang xem</p>
                                        <p className="text-lg font-black tabular-nums tracking-tight leading-snug text-slate-800 dark:text-slate-100">
                                            {displayLedger.length} <span className="text-xs font-bold text-slate-400">giao dịch</span>
                                        </p>
                                        <p className="text-[10px] font-bold text-primary dark:text-[#d4a574] truncate" title={activeFilterSummary}>
                                            {activeFilterSummary}
                                        </p>
                                    </div>
                                    <History size={16} className="text-amber-500/40 shrink-0 hidden sm:block" />
                                </div>
                            </div>
                        </m.div>

                        {/* 3. Compact, Labeled Filter Bar (ALL filters preserved 100%) */}
                        <m.div variants={itemVariants} className="pos-card bg-surface/80 border border-border rounded-2xl px-3.5 py-2 shadow-xs space-y-2 relative z-40">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                                    {/* Group 1: Transaction Type */}
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                                            <SlidersHorizontal size={12} className="text-primary" />
                                            Loại:
                                        </span>
                                        <div className="p-0.5 bg-surface-2/70 border border-border/70 rounded-xl flex gap-0.5">
                                            {[
                                                { id: 'all', label: 'Tất cả' },
                                                { id: 'debt', label: 'Dư nợ' },
                                                { id: 'cash', label: 'Tiền mặt' }
                                            ].map(item => (
                                                <button
                                                    key={item.id}
                                                    onClick={() => setFilterType(item.id)}
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all",
                                                        filterType === item.id
                                                            ? "bg-primary text-white shadow-xs"
                                                            : "text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-primary/5"
                                                    )}
                                                >
                                                    {item.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="h-4 w-px bg-border hidden md:block" />

                                    {/* Group 2: Scope & Time Period */}
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                                            <Filter size={12} className="text-primary" />
                                            Kỳ xem:
                                        </span>
                                        <div className="p-0.5 bg-surface-2/70 border border-border/70 rounded-xl flex flex-wrap gap-0.5">
                                            {[
                                                { id: 'all', label: 'Toàn bộ' },
                                                { id: 'latest_payment', label: 'Trả gần nhất → Nay' },
                                                { id: 'payment_range', label: 'Lọc 2 kỳ trả' },
                                                ...(debtCycles.length > 0 ? [{ id: 'debt_cycle', label: 'Chu kỳ nợ' }] : []),
                                            ].map(item => (
                                                <button
                                                    key={item.id}
                                                    onClick={() => setFilterScope(item.id)}
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all",
                                                        filterScope === item.id
                                                            ? "bg-primary text-white shadow-xs"
                                                            : "text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-primary/5"
                                                    )}
                                                >
                                                    {item.label}
                                                </button>
                                            ))}
                                        </div>

                                        {/* Quick Time Dropdown */}
                                        <CustomSelect
                                            value={['custom_date', 'month', 'quarter', 'year'].includes(filterScope) ? filterScope : ''}
                                            onChange={(val) => {
                                                const v = getVal(val);
                                                if (v) setFilterScope(v);
                                            }}
                                            icon={<Calendar size={13} />}
                                            placeholder="Lọc theo thời gian..."
                                            className={cn(
                                                "min-w-[165px] text-[11px] font-bold rounded-xl",
                                                ['custom_date', 'month', 'quarter', 'year'].includes(filterScope)
                                                    ? "!bg-primary !text-white !border-primary shadow-xs"
                                                    : ""
                                            )}
                                            options={[
                                                { value: "custom_date", label: "Tùy chọn ngày", icon: <CalendarRange size={13} /> },
                                                { value: "month", label: "Theo Tháng", icon: <CalendarDays size={13} /> },
                                                { value: "quarter", label: "Theo Quý", icon: <BarChart3 size={13} /> },
                                                { value: "year", label: "Theo Năm", icon: <TrendingUp size={13} /> },
                                            ]}
                                        />
                                    </div>
                                </div>

                                {hasActiveFilter && (
                                    <button
                                        onClick={handleResetFilters}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/20 transition-all shrink-0"
                                    >
                                        <RotateCcw size={12} />
                                        Đặt lại lọc
                                    </button>
                                )}
                            </div>

                            {/* Parameter Sub-Bar (Renders when scope needs parameters) */}
                            <AnimatePresence>
                                {['payment_range', 'custom_date', 'month', 'quarter', 'year', 'debt_cycle'].includes(filterScope) && (
                                    <m.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        transition={{ duration: 0.16 }}
                                        className="overflow-hidden"
                                    >
                                        <div className="pt-3 border-t border-border/70 flex flex-wrap items-center gap-3">
                                            {/* 1. Lọc 2 kỳ trả */}
                                            {filterScope === 'payment_range' && (
                                                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                                                    <div className="flex items-center gap-1.5 text-primary text-xs font-extrabold">
                                                        <CreditCard size={14} />
                                                        <span>Chọn mốc thanh toán:</span>
                                                    </div>
                                                    {paymentRecords.length > 0 ? (
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="text-xs font-bold text-slate-400">Từ:</span>
                                                                <CustomSelect
                                                                    value={startPaymentKey}
                                                                    onChange={(val) => setStartPaymentKey(getVal(val))}
                                                                    className="min-w-[220px] text-xs"
                                                                    options={paymentRecords.map(p => {
                                                                        const key = `${p.type}_${p.id}_${p.date}`;
                                                                        return { value: key, label: getPaymentLabel(p) };
                                                                    })}
                                                                />
                                                            </div>
                                                            <span className="text-xs text-slate-400 font-black">→</span>
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="text-xs font-bold text-slate-400">Đến:</span>
                                                                <CustomSelect
                                                                    value={endPaymentKey}
                                                                    onChange={(val) => setEndPaymentKey(getVal(val))}
                                                                    className="min-w-[220px] text-xs"
                                                                    options={[
                                                                        { value: "now", label: "Hiện tại (Nay)", icon: <Clock size={13} /> },
                                                                        ...paymentRecords.map(p => {
                                                                            const key = `${p.type}_${p.id}_${p.date}`;
                                                                            return { value: key, label: getPaymentLabel(p) };
                                                                        })
                                                                    ]}
                                                                />
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs font-medium text-slate-400 italic">
                                                            Chưa có giao dịch thanh toán nào để chọn mốc
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                            {/* 2. Tùy chọn ngày */}
                                            {filterScope === 'custom_date' && (
                                                <div className="flex flex-wrap items-center gap-2.5">
                                                    <div className="flex items-center gap-2 bg-surface-2/50 border border-border rounded-xl px-3 py-1">
                                                        <span className="text-xs font-bold text-slate-500">Từ ngày:</span>
                                                        <CustomDatePicker
                                                            value={startDate}
                                                            onChange={(val) => setStartDate(getVal(val))}
                                                        />
                                                    </div>
                                                    <span className="text-xs text-slate-400 font-black">→</span>
                                                    <div className="flex items-center gap-2 bg-surface-2/50 border border-border rounded-xl px-3 py-1">
                                                        <span className="text-xs font-bold text-slate-500">Đến ngày:</span>
                                                        <CustomDatePicker
                                                            value={endDate}
                                                            onChange={(val) => setEndDate(getVal(val))}
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            {/* 3. Theo Tháng */}
                                            {filterScope === 'month' && (
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold text-slate-500">Chọn tháng:</span>
                                                    <CustomSelect
                                                        value={filterMonth}
                                                        onChange={(val) => setFilterMonth(getVal(val))}
                                                        className="min-w-[115px] text-xs"
                                                        options={[...Array(12)].map((_, i) => ({
                                                            value: (i + 1).toString(),
                                                            label: `Tháng ${i + 1}`
                                                        }))}
                                                    />
                                                    <span className="text-xs font-bold text-slate-400">/</span>
                                                    <CustomSelect
                                                        value={filterYear}
                                                        onChange={(val) => setFilterYear(getVal(val))}
                                                        className="min-w-[100px] text-xs"
                                                        options={[...Array(5)].map((_, i) => {
                                                            const y = new Date().getFullYear() - i;
                                                            return { value: y.toString(), label: `Năm ${y}` };
                                                        })}
                                                    />
                                                </div>
                                            )}

                                            {/* 4. Theo Quý */}
                                            {filterScope === 'quarter' && (
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold text-slate-500">Chọn quý:</span>
                                                    <CustomSelect
                                                        value={filterQuarter}
                                                        onChange={(val) => setFilterQuarter(getVal(val))}
                                                        className="min-w-[140px] text-xs"
                                                        options={[
                                                            { value: "1", label: "Quý 1 (T1 - T3)" },
                                                            { value: "2", label: "Quý 2 (T4 - T6)" },
                                                            { value: "3", label: "Quý 3 (T7 - T9)" },
                                                            { value: "4", label: "Quý 4 (T10 - T12)" },
                                                        ]}
                                                    />
                                                    <span className="text-xs font-bold text-slate-400">/</span>
                                                    <CustomSelect
                                                        value={filterYear}
                                                        onChange={(val) => setFilterYear(getVal(val))}
                                                        className="min-w-[100px] text-xs"
                                                        options={[...Array(5)].map((_, i) => {
                                                            const y = new Date().getFullYear() - i;
                                                            return { value: y.toString(), label: `Năm ${y}` };
                                                        })}
                                                    />
                                                </div>
                                            )}

                                            {/* 5. Theo Năm */}
                                            {filterScope === 'year' && (
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold text-slate-500">Chọn năm:</span>
                                                    <CustomSelect
                                                        value={filterYear}
                                                        onChange={(val) => setFilterYear(getVal(val))}
                                                        className="min-w-[110px] text-xs"
                                                        options={[...Array(5)].map((_, i) => {
                                                            const y = new Date().getFullYear() - i;
                                                            return { value: y.toString(), label: `Năm ${y}` };
                                                        })}
                                                    />
                                                </div>
                                            )}

                                            {/* 6. Theo Chu kỳ nợ */}
                                            {filterScope === 'debt_cycle' && debtCycles.length > 0 && (
                                                <div className="flex flex-wrap items-center gap-2.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-xs font-bold text-slate-500">Từ kỳ:</span>
                                                        <CustomSelect
                                                            value={startCycleId}
                                                            onChange={(val) => {
                                                                const v = getVal(val);
                                                                setStartCycleId(v);
                                                                setSelectedCycleId(v);
                                                                if (endCycleId === 'all' && v !== 'all') {
                                                                    setEndCycleId(v);
                                                                }
                                                            }}
                                                            className="min-w-[200px] text-xs"
                                                            options={[
                                                                { value: "all", label: "Tất cả chu kỳ" },
                                                                ...debtCycles.map(c => ({
                                                                    value: c.id.toString(),
                                                                    label: `${c.label} (${c.status})`
                                                                }))
                                                            ]}
                                                        />
                                                    </div>

                                                    {startCycleId !== 'all' && (
                                                        <>
                                                            <span className="text-xs text-slate-400 font-black">→</span>
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="text-xs font-bold text-slate-500">Đến kỳ:</span>
                                                                <CustomSelect
                                                                    value={endCycleId}
                                                                    onChange={(val) => setEndCycleId(getVal(val))}
                                                                    className="min-w-[200px] text-xs"
                                                                    options={[
                                                                        { value: "now", label: "Đến nay (Hiện tại)", icon: <Clock size={13} /> },
                                                                        ...debtCycles.map(c => ({
                                                                            value: c.id.toString(),
                                                                            label: `${c.label} (${c.status})`
                                                                        }))
                                                                    ]}
                                                                />
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </m.div>
                                )}
                            </AnimatePresence>
                        </m.div>

                        {/* 4. Transaction Ledger Table */}
                        <m.div variants={itemVariants} className="pos-card bg-surface/80 border border-border rounded-3xl shadow-xs overflow-hidden relative z-10">
                            {/* Table Header Bar */}
                            <div className="px-5 py-4 border-b border-border flex flex-wrap justify-between items-center gap-3">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                                        <History size={16} />
                                    </div>
                                    <div>
                                        <h3 className="font-black text-sm text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                                            Sổ chi tiết giao dịch
                                        </h3>
                                        <p className="text-[11px] font-medium text-slate-400">
                                            Bấm vào từng dòng để xem danh sách hàng hóa hoặc sửa đơn
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="px-3 py-1 rounded-xl bg-primary/10 text-primary dark:text-[#d4a574] text-xs font-bold">
                                        {displayLedger.length} bản ghi
                                    </span>
                                </div>
                            </div>

                            {/* Table */}
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse min-w-[820px]">
                                    <thead className="bg-surface-2/60 border-b border-border text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                        <tr>
                                            <th className="w-28 px-4 py-2.5">Ngày / Giờ</th>
                                            <th className="px-3 py-2.5">Nội dung giao dịch</th>
                                            <th className="w-32 px-3 py-2.5 text-right">Giá trị</th>
                                            <th className="w-32 px-3 py-2.5 text-right text-blue-600 dark:text-blue-400">Ghi nợ (+)</th>
                                            <th className="w-32 px-3 py-2.5 text-right text-emerald-600 dark:text-emerald-400">Thanh toán (-)</th>
                                            <th className="w-36 px-3 py-2.5 text-right">Dư nợ sau GD</th>
                                            <th className="w-8 px-2 py-2.5"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {loadingDetails && ledger.length === 0 ? (
                                            <tr>
                                                <td colSpan="7" className="p-12 text-center text-slate-400 font-bold text-xs">
                                                    Đang tải lịch sử giao dịch...
                                                </td>
                                            </tr>
                                        ) : displayLedger.length > 0 ? (
                                            displayLedger
                                                .slice((currentPage - 1) * itemsPerPage, (currentPage - 1) * itemsPerPage + itemsPerPage)
                                                .map((row, idx) => (
                                                    <LedgerRow
                                                        key={row.id || `${currentPage}-${idx}`}
                                                        row={row}
                                                        onEditOrder={setEditingOrder}
                                                        onToast={setToast}
                                                    />
                                                ))
                                        ) : (
                                            <tr>
                                                <td colSpan="7" className="p-16 text-center">
                                                    <Receipt size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                                                    <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                                                        Không có giao dịch nào trong phạm vi lọc này
                                                    </p>
                                                    {hasActiveFilter && (
                                                        <button
                                                            onClick={handleResetFilters}
                                                            className="mt-3 px-4 py-2 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20 transition-all"
                                                        >
                                                            Xem toàn bộ lịch sử
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                    {displayLedger.length > 0 && (
                                        <tfoot className="bg-surface-2/40 border-t-2 border-border">
                                            <tr className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                                <td colSpan="3" className="px-5 py-3.5 text-right uppercase tracking-wider text-[11px]">
                                                    Tổng phát sinh kỳ đang xem:
                                                </td>
                                                <td className="px-4 py-3.5 text-right text-blue-600 dark:text-blue-400 font-black tabular-nums">
                                                    +{formatNumber(periodSummary.totalIncrease)} đ
                                                </td>
                                                <td className="px-4 py-3.5 text-right text-emerald-600 dark:text-emerald-400 font-black tabular-nums">
                                                    -{formatNumber(periodSummary.totalDecrease)} đ
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-black text-slate-900 dark:text-white tabular-nums text-sm">
                                                    {formatNumber(periodSummary.closingBalance)} đ
                                                </td>
                                                <td></td>
                                            </tr>
                                        </tfoot>
                                    )}
                                </table>
                            </div>

                            {/* Pagination Bar */}
                            {(() => {
                                const totalItems = displayLedger.length;
                                const totalPages = Math.ceil(totalItems / itemsPerPage);
                                const startIndex = (currentPage - 1) * itemsPerPage;

                                if (totalPages <= 1) return null;

                                return (
                                    <div className="px-5 py-3.5 border-t border-border flex flex-wrap items-center justify-between gap-3 bg-transparent">
                                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                            Hiển thị <span className="font-black text-slate-800 dark:text-white">{startIndex + 1} – {Math.min(startIndex + itemsPerPage, totalItems)}</span> / {totalItems} giao dịch
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                disabled={currentPage === 1}
                                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                                className="px-3.5 py-1.5 border border-border rounded-xl text-xs font-bold disabled:opacity-35 hover:bg-primary/10 hover:text-primary transition-all"
                                            >
                                                Trước
                                            </button>
                                            <span className="px-3 py-1.5 text-xs font-black text-primary dark:text-[#d4a574]">
                                                Trang {currentPage} / {totalPages}
                                            </span>
                                            <button
                                                disabled={currentPage === totalPages}
                                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                                className="px-3.5 py-1.5 border border-border rounded-xl text-xs font-bold disabled:opacity-35 hover:bg-primary/10 hover:text-primary transition-all"
                                            >
                                                Sau
                                            </button>
                                        </div>
                                    </div>
                                );
                            })()}
                        </m.div>
                    </m.div>
                ) : (
                    /* Friendly Empty State with Quick-Pick Partner Cards */
                    <m.div variants={itemVariants} className="pos-card bg-surface/80 border border-border rounded-3xl p-8 md:p-10 text-center space-y-6">
                        <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                            <Users size={32} />
                        </div>
                        <div className="space-y-1.5 max-w-md mx-auto">
                            <h2 className="text-xl font-black text-slate-800 dark:text-white">
                                Chọn một đối tác để xem hồ sơ
                            </h2>
                            <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                                Gõ tên hoặc SĐT vào ô tìm kiếm ở góc trên bên phải, hoặc chọn nhanh một đối tác bên dưới.
                            </p>
                        </div>

                        {quickPickPartners.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-left pt-2">
                                {quickPickPartners.map((p) => {
                                    const pRole = getPartnerRoleInfo(p);
                                    return (
                                        <button
                                            key={p.id}
                                            onClick={() => selectPartner(p)}
                                            className="p-3.5 rounded-2xl bg-surface-2/50 hover:bg-primary/5 border border-border hover:border-primary/40 transition-all flex items-center justify-between gap-3 group"
                                        >
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5">
                                                    <span className={cn("px-1.5 py-0.5 rounded text-[9px] font-black border shrink-0", pRole.badgeClass)}>
                                                        {pRole.short}
                                                    </span>
                                                    <p className="font-bold text-sm text-slate-800 dark:text-slate-100 truncate group-hover:text-primary transition-colors">
                                                        {p.name}
                                                    </p>
                                                </div>
                                                <p className="text-[11px] text-slate-400 font-medium mt-1 truncate">
                                                    {p.phone || 'Chưa có SĐT'}
                                                </p>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <p className={cn(
                                                    "text-xs font-black tabular-nums",
                                                    p.debt_balance > 0 ? "text-blue-600 dark:text-blue-400" : p.debt_balance < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
                                                )}>
                                                    {formatDebt(p.debt_balance)}
                                                </p>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        ) : (
                            <button
                                onClick={() => fetchPartners()}
                                disabled={searching}
                                className="px-6 py-2.5 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-primary/90 transition-all"
                            >
                                {searching ? 'Đang tải...' : 'Tải danh sách đối tác'}
                            </button>
                        )}
                    </m.div>
                )}
            </m.div>

            {/* Print View (Preserved) */}
            <div className="only-print">
                {selectedPartner && (
                    <PrintTemplate
                        ref={printRef}
                        type="PartnerLedger"
                        data={{
                            ...selectedPartner,
                            type: 'PartnerLedger',
                            details: [...displayLedger].reverse().map(row => ({
                                date: row.date,
                                type: translateType(row.type),
                                ref_id: row.ref_id,
                                desc: row.desc,
                                increase: row.increase,
                                decrease: row.decrease,
                                running_balance: row.running_balance,
                                items: row.details || []
                            })),
                            total_amount: stats.current_balance,
                            current_balance: stats.current_balance
                        }}
                        settings={printSettings}
                    />
                )}
            </div>

            <OrderEditPopup
                isOpen={Boolean(editingOrder)}
                order={editingOrder}
                onClose={() => setEditingOrder(null)}
                onSave={() => {
                    setEditingOrder(null);
                    fetchPartnerDetails();
                    fetchDebtCycles();
                }}
            />
            <AnimatePresence>{toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}</AnimatePresence>
            <LoadingOverlay isVisible={loadingDetails && ledger.length === 0} message="Đang tải hồ sơ đối tác..." />
        </div>
    );
}

function LedgerRow({ row, onEditOrder, onToast }) {
    const [expanded, setExpanded] = useState(false);
    const date = new Date(row.date);

    const getIcon = () => {
        if (row.type === 'Order') {
            return row.desc?.includes('Bán') ? <ShoppingCart size={15} /> : <Package size={15} />;
        }
        if (row.type === 'Bank') return <CreditCard size={15} />;
        if (row.type === 'Voucher') return <Receipt size={15} />;
        if (row.type === 'System') return <History size={15} />;
        return <Activity size={15} />;
    };

    const getIconContainerStyle = () => {
        if (row.type === 'Order') return "bg-primary/10 text-primary dark:text-[#d4a574] border border-primary/20";
        if (row.type === 'Bank') return "bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20";
        if (row.type === 'Voucher') return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20";
        if (row.decrease > 0) return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20";
        if (row.increase > 0) return "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20";
        return "bg-surface-2 text-muted border border-border";
    };

    const runningBal = Number(row.running_balance) || 0;
    const itemCount = row.details?.length || 0;
    const canExpand = row.type === 'Order' || itemCount > 0;
    const displayDesc = (row.desc && row.desc.trim())
        ? row.desc
        : (row.decrease > 0 ? 'Thanh toán công nợ' : row.increase > 0 ? 'Ghi nhận công nợ' : translateType(row.type));

    return (
        <>
            <tr
                onClick={() => canExpand && setExpanded(!expanded)}
                className={cn(
                    "group transition-colors",
                    canExpand && "cursor-pointer",
                    expanded ? "bg-primary/[0.06] dark:bg-slate-800/40" : "hover:bg-primary/[0.04] dark:hover:bg-slate-800/30"
                )}
            >
                {/* Date & Time */}
                <td className="px-4 py-2 align-middle whitespace-nowrap">
                    <div className="flex flex-col leading-tight">
                        <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 tabular-nums">
                            {date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-400 tabular-nums mt-0.5">
                            {date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                    </div>
                </td>

                {/* Description */}
                <td className="px-3 py-2 align-middle">
                    <div className="flex items-center gap-2.5">
                        <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center shrink-0", getIconContainerStyle())}>
                            {getIcon()}
                        </div>
                        <div className="min-w-0 leading-tight">
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-1">
                                    {displayDesc}
                                </span>
                                <span className={cn(
                                    "px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0",
                                    row.type === 'Order' ? "bg-primary/10 text-primary border-primary/20 dark:text-[#d4a574]" :
                                        row.type === 'Bank' ? "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:text-purple-300" :
                                            row.type === 'Voucher' ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-300" :
                                                "bg-surface-2 text-slate-500 border-border"
                                )}>
                                    {translateType(row.type)}
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 mt-0.5 flex-wrap">
                                {row.ref_id && <span className="text-primary dark:text-[#d4a574] font-bold">#{row.ref_id}</span>}
                                <span>•</span>
                                <span>{translateMethod(row.payment_method)}</span>
                                {itemCount > 0 && (
                                    <>
                                        <span>•</span>
                                        <span className="text-slate-500 dark:text-slate-300">{itemCount} mặt hàng</span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </td>

                {/* Order / Transaction Value */}
                <td className="px-3 py-2 text-right align-middle whitespace-nowrap">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatNumber(row.obj?.total_amount || row.obj?.amount || (row.increase > 0 ? row.increase : row.decrease))} đ
                    </span>
                </td>

                {/* Debt Increase (+) */}
                <td className="px-3 py-2 text-right align-middle whitespace-nowrap">
                    {row.increase > 0 ? (
                        <span className="text-xs font-black text-blue-600 dark:text-blue-400 tabular-nums">
                            +{formatNumber(row.increase)} đ
                        </span>
                    ) : (
                        <span className="text-xs text-slate-300 dark:text-slate-600">—</span>
                    )}
                </td>

                {/* Payment (-) */}
                <td className="px-3 py-2 text-right align-middle whitespace-nowrap">
                    {row.decrease > 0 ? (
                        <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                            -{formatNumber(row.decrease)} đ
                        </span>
                    ) : (
                        <span className="text-xs text-slate-300 dark:text-slate-600">—</span>
                    )}
                </td>

                {/* Running Balance */}
                <td className="px-3 py-2 text-right align-middle whitespace-nowrap">
                    <div className="flex flex-col items-end leading-tight">
                        <span className={cn(
                            "text-xs font-black tabular-nums",
                            runningBal > 0 ? "text-blue-600 dark:text-blue-400" : runningBal < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
                        )}>
                            {formatNumber(runningBal)} đ
                        </span>
                        <span className="text-[9px] font-semibold text-slate-400 mt-0.5">
                            {runningBal > 0 ? 'Còn nợ' : runningBal < 0 ? 'Trả thừa / Nợ NCC' : 'Hết nợ'}
                        </span>
                    </div>
                </td>

                {/* Expand Arrow */}
                <td className="px-2 py-2 text-right align-middle">
                    {canExpand && (
                        <ChevronDown
                            size={14}
                            className={cn(
                                "text-slate-400 transition-transform duration-200 inline-block",
                                expanded ? "rotate-180 text-primary dark:text-[#d4a574]" : "group-hover:text-primary"
                            )}
                        />
                    )}
                </td>
            </tr>

            <AnimatePresence>
                {canExpand && expanded && (
                    <tr>
                        <td colSpan="7" className="p-0 bg-surface-2/30 dark:bg-slate-900/40">
                            <m.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                                className="overflow-hidden border-b border-border/80"
                            >
                                <div className="px-5 py-3 space-y-2.5">
                                    {/* Compact Meta & Actions Bar */}
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                            <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-primary dark:text-[#d4a574]">
                                                <Package size={13} />
                                                Chi tiết ({row.details?.length || 0} SP)
                                            </span>
                                            <span className="opacity-30">•</span>
                                            <span>NV: <strong className="text-slate-800 dark:text-slate-200">{row.user_name || 'Hệ thống'}</strong></span>
                                            <span className="opacity-30">•</span>
                                            <span>HT: <strong className="text-slate-800 dark:text-slate-200">{translateMethod(row.payment_method)}</strong></span>
                                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold border border-emerald-500/20">
                                                Đã xác nhận
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            {row.type === 'Order' ? (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (onEditOrder) {
                                                            onEditOrder(row.obj || { id: row.id, display_id: row.ref_id, total_amount: row.increase || row.decrease, date: row.date });
                                                        }
                                                    }}
                                                    className="px-3 py-1.5 bg-primary hover:bg-primary/90 text-white rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5"
                                                >
                                                    <Edit2 size={12} /> Sửa đơn
                                                </button>
                                            ) : (
                                                <span className="px-2.5 py-1 bg-surface-2 text-slate-400 rounded-lg text-[10px] font-bold">
                                                    Phiếu thu/chi
                                                </span>
                                            )}
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    navigator.clipboard.writeText(`${row.desc} - #${row.ref_id}: ${formatNumber(row.increase || row.decrease)}đ`);
                                                    if (onToast) onToast({ message: 'Đã sao chép thông tin giao dịch', type: 'success' });
                                                }}
                                                className="p-1.5 bg-surface hover:bg-primary/10 border border-border rounded-lg text-slate-500 hover:text-primary transition-all"
                                                title="Sao chép giao dịch"
                                            >
                                                <Share2 size={13} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Compact Item Table */}
                                    {row.details && row.details.length > 0 ? (
                                        <div className="bg-surface rounded-xl border border-border overflow-hidden">
                                            <table className="w-full text-left text-xs">
                                                <thead className="bg-surface-2/60 border-b border-border/60 text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                    <tr>
                                                        <th className="px-3 py-1.5 font-bold">Sản phẩm</th>
                                                        <th className="w-24 px-3 py-1.5 font-bold text-right">SL</th>
                                                        <th className="w-28 px-3 py-1.5 font-bold text-right">Đơn giá</th>
                                                        <th className="w-32 px-3 py-1.5 font-bold text-right">Thành tiền</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-border/40">
                                                    {row.details.map((d, i) => (
                                                        <tr key={i} className="hover:bg-primary/5 transition-colors">
                                                            <td className="px-3 py-1.5">
                                                                <span className="font-bold text-slate-800 dark:text-slate-200">{d.product_name}</span>
                                                                {d.specification && (
                                                                    <span className="ml-2 text-[10px] text-primary dark:text-[#d4a574] font-semibold">({d.specification})</span>
                                                                )}
                                                            </td>
                                                            <td className="px-3 py-1.5 text-right font-bold tabular-nums">
                                                                {d.quantity} <span className="text-[10px] text-slate-400 font-medium">{d.unit}</span>
                                                            </td>
                                                            <td className="px-3 py-1.5 text-right text-slate-500 dark:text-slate-400 tabular-nums">
                                                                {formatNumber(d.unit_price)}
                                                            </td>
                                                            <td className="px-3 py-1.5 text-right font-black tabular-nums text-slate-800 dark:text-slate-100">
                                                                {formatNumber(d.total_price)}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div className="px-3.5 py-2.5 bg-surface/60 rounded-xl border border-dashed border-border text-slate-400 font-semibold text-xs flex items-center gap-2">
                                            <Receipt size={14} className="opacity-60 shrink-0" />
                                            <span>{row.type === 'Order' ? 'Đơn hàng chưa có chi tiết sản phẩm' : 'Giao dịch thu/chi tiền mặt hoặc chuyển khoản (không kèm hàng hóa)'}</span>
                                        </div>
                                    )}
                                </div>
                            </m.div>
                        </td>
                    </tr>
                )}
            </AnimatePresence>
        </>
    );
}

const PARTNER_DROPDOWN_STYLE = { left: 'auto', right: 0 };

const stripAccents = (str) =>
    (str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const PartnerSearchBox = React.memo(function PartnerSearchBox({
    partners,
    selectedPartnerName,
    onSelectPartner,
    onCreateQuickPartner,
}) {
    const [searchTerm, setSearchTerm] = useState('');
    const [showSearchResults, setShowSearchResults] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const searchRef = useRef(null);
    const partnerDropdownRef = useRef(null);
    const searchInputRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (searchRef.current && !searchRef.current.contains(event.target)) {
                setShowSearchResults(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Pre-index normalized strings once when partners list changes
    const indexedPartners = useMemo(() => {
        return (partners || []).map((p) => ({
            partner: p,
            nameNorm: (p.name || '').toLowerCase(),
            nameNoAccent: stripAccents(p.name),
            phone: p.phone || '',
            addressNorm: (p.address || '').toLowerCase(),
        }));
    }, [partners]);

    const filteredPartners = useMemo(() => {
        const q = searchTerm.trim();
        if (!q) return (partners || []).slice(0, 15);
        const s = q.toLowerCase();
        const searchId = /^\d+$/.test(s) ? parseInt(s, 10) : NaN;
        const sNoAccent = stripAccents(s);

        const matches = [];
        for (let i = 0; i < indexedPartners.length; i++) {
            const item = indexedPartners[i];
            if (
                (!isNaN(searchId) && item.partner.id === searchId) ||
                item.nameNorm.includes(s) ||
                item.nameNoAccent.includes(sNoAccent) ||
                item.phone.includes(s) ||
                item.addressNorm.includes(s)
            ) {
                matches.push(item.partner);
                if (matches.length >= 20) break;
            }
        }
        return matches;
    }, [partners, indexedPartners, searchTerm]);

    const handleSelect = useCallback((p) => {
        onSelectPartner(p);
        setShowSearchResults(false);
        setSearchTerm('');
        setActiveIndex(0);
        searchInputRef.current?.blur();
    }, [onSelectPartner]);

    const handleKeyDown = (e) => {
        if (!showSearchResults) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((prev) => {
                const next = Math.min(prev + 1, Math.max(0, filteredPartners.length - 1));
                const container = partnerDropdownRef.current;
                if (container && container.children[next]) {
                    container.children[next].scrollIntoView({ block: 'nearest' });
                }
                return next;
            });
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((prev) => {
                const next = Math.max(prev - 1, 0);
                const container = partnerDropdownRef.current;
                if (container && container.children[next]) {
                    container.children[next].scrollIntoView({ block: 'nearest' });
                }
                return next;
            });
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (filteredPartners[activeIndex]) {
                handleSelect(filteredPartners[activeIndex]);
            }
        } else if (e.key === 'Escape') {
            setShowSearchResults(false);
        }
    };

    return (
        <div className="relative w-full lg:w-[420px] xl:w-[460px] no-print" ref={searchRef}>
            <div className="relative group">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                <input
                    type="text"
                    ref={searchInputRef}
                    placeholder={selectedPartnerName ? `Đổi đối tác (Đang xem: ${selectedPartnerName})...` : "Tìm chọn khách hàng hoặc nhà cung cấp (Tên, SĐT, ID)..."}
                    value={searchTerm}
                    onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setActiveIndex(0);
                        setShowSearchResults(true);
                    }}
                    onFocus={() => setShowSearchResults(true)}
                    onKeyDown={handleKeyDown}
                    className="w-full pl-10 pr-9 py-2 bg-surface/80 dark:bg-slate-900/60 border border-border rounded-xl text-xs font-bold outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:text-white transition-all placeholder:text-slate-400 placeholder:font-medium"
                />
                {searchTerm && (
                    <button
                        type="button"
                        onClick={() => { setSearchTerm(''); setActiveIndex(0); searchInputRef.current?.focus(); }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 dark:hover:bg-slate-800"
                    >
                        <X size={14} />
                    </button>
                )}
            </div>

            <POSPartnerDropdown
                isOpen={showSearchResults}
                searchQuery={searchTerm}
                filteredPartners={filteredPartners}
                activeIndex={activeIndex}
                scrollRef={partnerDropdownRef}
                onHover={setActiveIndex}
                onSelectPartner={handleSelect}
                onCreateQuickPartner={onCreateQuickPartner}
                showRetailOption={false}
                defaultWidth={460}
                dropdownStyle={PARTNER_DROPDOWN_STYLE}
            />
        </div>
    );
});
