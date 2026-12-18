import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { m, AnimatePresence } from 'framer-motion';
import * as LucideIcons from 'lucide-react';
import { cn, formatNumber } from '../../lib/utils';
import Portal from '../../components/widgets/Portal';
import ConfirmModal from '../../components/modals/ConfirmModal';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const {
    Search, Plus, Check, Gift, Users, Trash2, Calendar,
    MoreHorizontal, Filter, X, ChevronDown, Sparkles, ArrowUpDown,
    Heart, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight
} = LucideIcons;

const AVAILABLE_ICONS = [
    'Gift', 'PartyPopper', 'Cake', 'Beer', 'Wine', 'Utensils', 'Pizza', 'Coffee',
    'Star', 'Heart', 'Crown', 'Gem', 'Trophy', 'Medal', 'Award', 'Zap',
    'Flag', 'Bookmark', 'Camera', 'Music', 'ShoppingBag', 'CreditCard',
    'Briefcase', 'Sun', 'Moon', 'Cloud', 'Snowflake', 'Flame', 'Smile', 'ThumbsUp'
];

// Parse event.gift_rules JSON safely into { basis: 'profit' | 'revenue', tiers: [{ min, gift }] }
const parseGiftRules = (raw) => {
    if (!raw) return { basis: 'profit', tiers: [] };
    try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        let basis = 'profit';
        let list = [];
        if (Array.isArray(parsed)) {
            list = parsed;
        } else if (parsed && typeof parsed === 'object') {
            basis = parsed.basis === 'revenue' ? 'revenue' : 'profit';
            list = Array.isArray(parsed.tiers) ? parsed.tiers : [];
        }
        const tiers = list
            .map((r) => ({
                min: Number(r?.min ?? r?.min_profit ?? 0) || 0,
                gift: String(r?.gift || '').trim(),
            }))
            .filter((r) => r.gift.length > 0)
            .sort((a, b) => b.min - a.min);
        return { basis, tiers };
    } catch {
        return { basis: 'profit', tiers: [] };
    }
};

// Match the highest gift tier whose min <= partner's yearly_profit or yearly_revenue
const getSuggestedGiftForPartner = (partner, ruleConfig) => {
    const tiers = ruleConfig?.tiers || [];
    if (tiers.length === 0) return null;
    const metricVal =
        ruleConfig.basis === 'revenue'
            ? Number(partner?.yearly_revenue) || 0
            : Number(partner?.yearly_profit) || 0;
    for (const tier of tiers) {
        if (metricVal >= tier.min) {
            return { ...tier, basis: ruleConfig.basis };
        }
    }
    return null;
};

// Helper popover for picking a gift type on a cell
const GiftPickerPopover = ({ options, suggestedGift, onSelect, style, isGlassTheme, glassStyle }) => {
    return (
        <div
            style={{
                ...style,
                ...(isGlassTheme
                    ? {
                        ...glassStyle,
                        backdropFilter: glassStyle.backdropFilter || 'blur(20px)',
                        WebkitBackdropFilter: glassStyle.WebkitBackdropFilter || 'blur(20px)',
                    }
                    : {}),
            }}
            className={cn(
                'fixed mt-2 rounded-2xl border p-2 min-w-[190px] max-w-[260px] z-[9999] flex flex-col gap-1',
                isGlassTheme
                    ? 'border-[#2d5016]/18 dark:border-emerald-400/20'
                    : 'bg-[#faf8f3] dark:bg-slate-900 border-[#8b6f47]/25 dark:border-slate-700 shadow-xl'
            )}
        >
            <div className="text-[10px] uppercase font-black tracking-wider text-[#8b6f47] dark:text-[#d4a574] px-2 py-1">
                Chọn quà tặng
            </div>
            {options.map((opt) => {
                const isSuggested = suggestedGift && suggestedGift === opt;
                return (
                    <button
                        key={opt}
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onSelect(opt);
                        }}
                        className={cn(
                            'text-left px-3 py-2 text-xs font-bold rounded-xl transition-colors flex items-center justify-between gap-2 group cursor-pointer',
                            isSuggested
                                ? 'bg-[#2d5016]/12 dark:bg-emerald-500/15 text-[#2d5016] dark:text-emerald-300 border border-[#2d5016]/20 dark:border-emerald-400/25 hover:bg-[#2d5016] hover:text-white'
                                : 'hover:bg-[#2d5016]/10 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200'
                        )}
                    >
                        <span className="truncate">{opt}</span>
                        {isSuggested ? (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-[#2d5016]/15 dark:bg-emerald-400/20 group-hover:bg-white/20 shrink-0">
                                Gợi ý
                            </span>
                        ) : (
                            <Check size={14} className="opacity-0 group-hover:opacity-70 shrink-0" />
                        )}
                    </button>
                );
            })}
            <div className="h-px bg-[#8b6f47]/15 dark:bg-white/10 my-1" />
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    onSelect(null);
                }}
                className="text-left px-3 py-2 text-xs font-bold rounded-xl hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 transition-colors cursor-pointer"
            >
                Hủy / Xóa đánh dấu
            </button>
        </div>
    );
};

export default function CustomerCare() {
    const isGlassTheme = useGlassTheme();
    const cardGlassStyle = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });
    const modalGlassStyle = useCardGlassStyle({ opacityScale: 1.38, includeGlow: false });

    const [partners, setPartners] = useState([]);
    const [events, setEvents] = useState([]);
    const [logs, setLogs] = useState({}); // Map: "eventId-partnerId" -> { id, gift_type, ... }
    const [loading, setLoading] = useState(true);
    const [quickAddName, setQuickAddName] = useState('');
    const [sortBy, setSortBy] = useState('profit'); // 'profit' | 'revenue' | 'margin' | 'name'
    const [sortOrder, setSortOrder] = useState('desc'); // 'desc' | 'asc'

    const handleToggleSort = (field) => {
        if (sortBy === field) {
            setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
        } else {
            setSortBy(field);
            setSortOrder(field === 'name' ? 'asc' : 'desc');
        }
    };

    // Modals
    const [showAddEvent, setShowAddEvent] = useState(false);
    const [confirmState, setConfirmState] = useState(null);

    // Form States (with profit/revenue-tier gift rules)
    const [eventForm, setEventForm] = useState({
        name: '',
        gift_types: '',
        icon: 'Gift',
        rule_basis: 'profit', // 'profit' | 'revenue'
        gift_rules: [{ min: '', gift: '' }],
    });
    const [editEventId, setEditEventId] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    // Active Popovers
    const [activePopover, setActivePopover] = useState(null);
    const [activeHeaderMenu, setActiveHeaderMenu] = useState(null);

    // Filter Popover (rendered via Portal to avoid sticky thead clipping)
    const filterBtnRef = useRef(null);
    const [showFilter, setShowFilter] = useState(false);
    const [filterCoords, setFilterCoords] = useState({ top: 0, right: 16 });
    const [filters, setFilters] = useState({ eventId: 'all', status: 'all', giftType: 'all' });

    // Explicit Selection State (Set of IDs)
    const [selectedPartnerIds, setSelectedPartnerIds] = useState(new Set());

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 25;

    const showToast = (message, type = 'success') => {
        if (type === 'error') toast.error(message);
        else if (type === 'warning') toast(message, { icon: '⚠️' });
        else toast.success(message);
    };

    const fetchData = async () => {
        setLoading(true);
        try {
            const [pRes, eRes, lRes] = await Promise.all([
                axios.get('/api/partners?is_customer=true'),
                axios.get('/api/events'),
                axios.get('/api/event-logs'),
            ]);

            setPartners((pRes.data || []).filter((p) => p.type !== 'Supplier'));
            setEvents(eRes.data || []);

            const logsMap = {};
            (lRes.data || []).forEach((log) => {
                logsMap[`${log.event_id}-${log.partner_id}`] = log;
            });
            setLogs(logsMap);
        } catch (err) {
            console.error(err);
            showToast('Lỗi tải dữ liệu chăm sóc khách hàng', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    // Parsed rules map by eventId for O(1) lookup
    const eventRulesMap = useMemo(() => {
        const map = {};
        events.forEach((ev) => {
            map[ev.id] = parseGiftRules(ev.gift_rules);
        });
        return map;
    }, [events]);

    // Update filter popover coordinates when opened
    const toggleFilterPopover = () => {
        if (!showFilter && filterBtnRef.current) {
            const rect = filterBtnRef.current.getBoundingClientRect();
            setFilterCoords({
                top: rect.bottom + 8,
                right: Math.max(12, window.innerWidth - rect.right),
            });
        }
        setShowFilter((v) => !v);
    };

    // Filtered & sorted partners
    const filteredPartners = useMemo(() => {
        let result = partners;

        if (quickAddName) {
            const lower = quickAddName.toLowerCase();
            result = result.filter(
                (p) =>
                    p.name.toLowerCase().includes(lower) ||
                    (p.phone && p.phone.includes(lower))
            );
        }

        if (filters.eventId !== 'all') {
            result = result.filter((p) => {
                const key = `${filters.eventId}-${p.id}`;
                const log = logs[key];

                if (filters.status === 'received') {
                    if (!log) return false;
                    if (filters.giftType !== 'all') return log.gift_type === filters.giftType;
                    return true;
                } else if (filters.status === 'not_received') {
                    return !log;
                }

                if (filters.giftType !== 'all') {
                    return log && log.gift_type === filters.giftType;
                }
                return true;
            });
        } else if (filters.status !== 'all' || filters.giftType !== 'all') {
            result = result.filter((p) => {
                const partnerLogs = Object.values(logs).filter((l) => l.partner_id === p.id);
                const hasReceivedAny = partnerLogs.length > 0;

                if (filters.status === 'received') {
                    if (!hasReceivedAny) return false;
                    if (filters.giftType !== 'all') return partnerLogs.some((l) => l.gift_type === filters.giftType);
                    return true;
                } else if (filters.status === 'not_received') {
                    return !hasReceivedAny;
                }

                if (filters.giftType !== 'all') {
                    return partnerLogs.some((l) => l.gift_type === filters.giftType);
                }
                return true;
            });
        }

        // Sort (ascending or descending)
        const dir = sortOrder === 'asc' ? 1 : -1;
        return [...result].sort((a, b) => {
            if (sortBy === 'profit') {
                const va = Number(a.yearly_profit) || 0;
                const vb = Number(b.yearly_profit) || 0;
                if (va !== vb) return (va - vb) * dir;
                return (Number(b.yearly_revenue) || 0) - (Number(a.yearly_revenue) || 0);
            }
            if (sortBy === 'revenue') {
                const va = Number(a.yearly_revenue) || 0;
                const vb = Number(b.yearly_revenue) || 0;
                if (va !== vb) return (va - vb) * dir;
                return (Number(b.yearly_profit) || 0) - (Number(a.yearly_profit) || 0);
            }
            if (sortBy === 'margin') {
                const revA = Number(a.yearly_revenue) || 0;
                const revB = Number(b.yearly_revenue) || 0;
                const ma = a.yearly_profit_margin !== undefined && a.yearly_profit_margin !== null
                    ? Number(a.yearly_profit_margin)
                    : (revA > 0 ? ((Number(a.yearly_profit) || 0) / revA) * 100 : -Infinity);
                const mb = b.yearly_profit_margin !== undefined && b.yearly_profit_margin !== null
                    ? Number(b.yearly_profit_margin)
                    : (revB > 0 ? ((Number(b.yearly_profit) || 0) / revB) * 100 : -Infinity);
                if (ma !== mb) return (ma - mb) * dir;
                return (Number(b.yearly_profit) || 0) - (Number(a.yearly_profit) || 0);
            }
            return (a.name || '').localeCompare(b.name || '', 'vi') * dir;
        });
    }, [partners, quickAddName, filters, logs, sortBy, sortOrder]);

    useEffect(() => {
        setCurrentPage(1);
    }, [quickAddName, filters, sortBy, sortOrder]);

    const paginatedPartners = useMemo(() => {
        const start = (currentPage - 1) * ITEMS_PER_PAGE;
        return filteredPartners.slice(start, start + ITEMS_PER_PAGE);
    }, [filteredPartners, currentPage]);

    const totalPages = Math.ceil(filteredPartners.length / ITEMS_PER_PAGE);

    const openCreateEventModal = () => {
        setEventForm({
            name: '',
            gift_types: '',
            icon: 'Gift',
            rule_basis: 'profit',
            gift_rules: [{ min: '', gift: '' }],
        });
        setEditEventId(null);
        setShowAddEvent(true);
    };

    const openEditEventModal = (event) => {
        const parsed = parseGiftRules(event.gift_rules);
        setEventForm({
            name: event.name || '',
            gift_types: event.gift_types || '',
            icon: event.icon || 'Gift',
            rule_basis: parsed.basis || 'profit',
            gift_rules:
                parsed.tiers.length > 0
                    ? parsed.tiers.map((r) => ({ min: String(r.min), gift: r.gift }))
                    : [{ min: '', gift: '' }],
        });
        setEditEventId(event.id);
        setShowAddEvent(true);
    };

    const handleSaveEvent = async () => {
        if (!eventForm.name.trim()) return;
        setSubmitting(true);
        try {
            // Clean valid tier rules
            const validTiers = (eventForm.gift_rules || [])
                .map((r) => ({
                    min: Number(String(r.min ?? r.min_profit ?? '').replace(/[^\d.-]/g, '')) || 0,
                    gift: String(r.gift || '').trim(),
                }))
                .filter((r) => r.gift.length > 0)
                .sort((a, b) => b.min - a.min);

            // Auto-merge rule gift names into gift_types so picker & filters include all tiers
            const manualTypes = (eventForm.gift_types || '')
                .split(/[,;|\.]+/)
                .map((s) => s.trim())
                .filter(Boolean);
            const mergedSet = new Set([...validTiers.map((r) => r.gift), ...manualTypes]);
            const finalGiftTypes = Array.from(mergedSet).join(', ');
            const finalGiftRules =
                validTiers.length > 0
                    ? JSON.stringify({
                        basis: eventForm.rule_basis === 'revenue' ? 'revenue' : 'profit',
                        tiers: validTiers,
                    })
                    : '';

            const payload = {
                name: eventForm.name.trim(),
                gift_types: finalGiftTypes,
                icon: eventForm.icon,
                gift_rules: finalGiftRules,
            };

            if (editEventId) {
                const res = await axios.put(`/api/events/${editEventId}`, payload);
                setEvents(events.map((e) => (e.id === editEventId ? res.data : e)));
                showToast('Cập nhật sự kiện thành công');
            } else {
                const res = await axios.post('/api/events', payload);
                setEvents([res.data, ...events]);
                showToast('Tạo sự kiện thành công');
            }

            setEventForm({
                name: '',
                gift_types: '',
                icon: 'Gift',
                rule_basis: 'profit',
                gift_rules: [{ min: '', gift: '' }],
            });
            setEditEventId(null);
            setShowAddEvent(false);
        } catch (err) {
            showToast('Lỗi lưu sự kiện', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteEvent = (event) => {
        setConfirmState({
            title: 'Xóa sự kiện',
            message: `Bạn có chắc muốn xóa sự kiện "${event.name}"? Toàn bộ lịch sử đã nhận quà của sự kiện này cũng sẽ bị xóa.`,
            confirmText: 'Xóa sự kiện',
            type: 'danger',
            onConfirm: async () => {
                setConfirmState(null);
                try {
                    await axios.delete(`/api/events/${event.id}`);
                    setEvents((prev) => prev.filter((e) => e.id !== event.id));
                    showToast('Đã xóa sự kiện');
                } catch (err) {
                    showToast('Lỗi xóa sự kiện', 'error');
                }
            },
        });
    };

    const handleQuickAddPartner = async (e) => {
        if (e.key === 'Enter') {
            if (!quickAddName.trim()) return;
            const exactMatch = partners.find(
                (p) => p.name.toLowerCase() === quickAddName.trim().toLowerCase()
            );
            if (exactMatch) {
                showToast('Khách hàng này đã có trong danh sách!', 'warning');
                return;
            }
            try {
                const res = await axios.post('/api/partners', {
                    name: quickAddName,
                    is_customer: true,
                    is_supplier: false,
                });
                setPartners([res.data, ...partners]);
                showToast(`Đã thêm khách: ${quickAddName}`);
                setQuickAddName('');
            } catch (err) {
                showToast('Lỗi thêm khách hàng', 'error');
            }
        }
    };

    const handleCellClick = (partner, event, e) => {
        const ruleCfg = eventRulesMap[event.id] || { basis: 'profit', tiers: [] };
        const suggested = getSuggestedGiftForPartner(partner, ruleCfg);
        const manualOptions = event.gift_types
            ? event.gift_types.split(/[,;|\.]+/).map((s) => s.trim()).filter(Boolean)
            : [];
        const allOptions = Array.from(new Set([...ruleCfg.tiers.map((r) => r.gift), ...manualOptions]));

        if (allOptions.length > 0) {
            const rect = e.currentTarget.getBoundingClientRect();
            setActivePopover({
                partnerId: partner.id,
                eventId: event.id,
                options: allOptions,
                suggestedGift: suggested?.gift || null,
                x: Math.min(window.innerWidth - 130, Math.max(110, rect.left + rect.width / 2)),
                y: Math.min(window.innerHeight - 220, rect.bottom),
            });
        } else {
            toggleLog(partner.id, event.id, null);
        }
    };

    const toggleLog = async (partnerId, eventId, specificGiftType = null) => {
        setActivePopover(null);
        const key = `${eventId}-${partnerId}`;
        const currentLog = logs[key];

        setLogs((prev) => {
            const next = { ...prev };
            if (currentLog && (specificGiftType === null || currentLog.gift_type === specificGiftType)) {
                delete next[key];
            } else {
                next[key] = {
                    event_id: eventId,
                    partner_id: partnerId,
                    gift_type: specificGiftType,
                    completed_at: new Date().toISOString(),
                };
            }
            return next;
        });

        try {
            await axios.post('/api/event-logs/toggle', {
                event_id: eventId,
                partner_id: partnerId,
                gift_type: specificGiftType,
            });
        } catch (err) {
            setLogs((prev) => {
                const next = { ...prev };
                if (currentLog) next[key] = currentLog;
                else delete next[key];
                return next;
            });
            showToast('Lỗi cập nhật trạng thái tặng quà', 'error');
        }
    };

    // Selection Handlers
    const toggleSelectAllFiltered = () => {
        const newSelected = new Set(selectedPartnerIds);
        const allFilteredSelected = filteredPartners.every((p) => newSelected.has(p.id));
        if (allFilteredSelected) {
            filteredPartners.forEach((p) => newSelected.delete(p.id));
        } else {
            filteredPartners.forEach((p) => newSelected.add(p.id));
        }
        setSelectedPartnerIds(newSelected);
    };

    const toggleSelectPartner = (id) => {
        const newSelected = new Set(selectedPartnerIds);
        if (newSelected.has(id)) newSelected.delete(id);
        else newSelected.add(id);
        setSelectedPartnerIds(newSelected);
    };

    const clearSelection = () => setSelectedPartnerIds(new Set());

    const handleBulkAction = async (eventId, giftType) => {
        const targetPartners =
            selectedPartnerIds.size > 0
                ? partners.filter((p) => selectedPartnerIds.has(p.id))
                : filteredPartners;

        if (targetPartners.length === 0) {
            showToast('Chưa chọn khách hàng nào', 'warning');
            return;
        }

        const isAutoSuggested = giftType === '__AUTO_SUGGESTED__';
        const ruleCfg = eventRulesMap[eventId] || { basis: 'profit', tiers: [] };
        const basisLabel = ruleCfg.basis === 'revenue' ? 'doanh thu' : 'lợi nhuận';

        const pairs = isAutoSuggested
            ? targetPartners
                .map((p) => ({ partner: p, gift: getSuggestedGiftForPartner(p, ruleCfg)?.gift || null }))
                .filter((x) => x.gift !== null)
            : targetPartners.map((p) => ({ partner: p, gift: giftType }));

        if (pairs.length === 0) {
            showToast(`Không có khách nào đạt mức ${basisLabel} gợi ý!`, 'warning');
            return;
        }

        const msg = isAutoSuggested
            ? `Áp dụng quà gợi ý theo mức ${basisLabel} cho ${pairs.length} khách hàng đạt chuẩn?`
            : selectedPartnerIds.size > 0
                ? `Bạn có chắc muốn tặng "${giftType || 'Đã nhận'}" cho ${pairs.length} khách hàng ĐÃ CHỌN?`
                : `Bạn có chắc muốn tặng "${giftType || 'Đã nhận'}" cho TẤT CẢ ${pairs.length} khách hàng hiển thị?`;

        setActiveHeaderMenu(null);
        setConfirmState({
            title: isAutoSuggested ? 'Tặng quà theo mức gợi ý' : 'Áp dụng hàng loạt',
            message: msg,
            confirmText: 'Áp dụng ngay',
            type: 'info',
            onConfirm: async () => {
                setConfirmState(null);
                setLoading(true);
                try {
                    await Promise.all(
                        pairs.map(({ partner, gift }) =>
                            axios.post('/api/event-logs/toggle', {
                                event_id: eventId,
                                partner_id: partner.id,
                                gift_type: gift,
                            })
                        )
                    );
                    showToast(`Đã áp dụng thành công cho ${pairs.length} khách hàng`);
                    fetchData();
                } catch (e) {
                    showToast('Lỗi thao tác hàng loạt', 'error');
                } finally {
                    setLoading(false);
                }
            },
        });
    };

    const hasActiveFilter =
        filters.eventId !== 'all' || filters.status !== 'all' || filters.giftType !== 'all';

    return (
        <div className="h-screen w-full flex flex-col p-3 sm:p-4 gap-3 overflow-hidden transition-colors relative">
            {/* Compact Header Area */}
            <div className="flex flex-wrap justify-between items-center gap-3 shrink-0 relative z-20">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-[#2d5016]/12 dark:bg-emerald-500/15 border border-[#2d5016]/20 dark:border-emerald-400/25 flex items-center justify-center text-[#2d5016] dark:text-emerald-400 shrink-0">
                        <Heart size={20} strokeWidth={2.5} />
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-xl sm:text-2xl font-black text-primary dark:text-emerald-400 uppercase tracking-tight leading-none">
                            Chăm Sóc Khách Hàng
                        </h1>
                        <div className="flex items-center gap-2 mt-1">
                            <span className="px-2 py-0.5 bg-primary/10 text-primary dark:text-emerald-300 text-[9.5px] font-black uppercase rounded-md tracking-tight">
                                Quà tặng & Sự kiện
                            </span>
                            <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 hidden sm:inline">
                                Phân hạng quà tự động theo lợi nhuận năm
                            </span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {/* Quick Sort Pills (Asc / Desc toggle on repeat click) */}
                    <div
                        style={isGlassTheme ? cardGlassStyle : undefined}
                        className={cn(
                            'hidden md:inline-flex items-center p-0.5 rounded-xl border text-[11px] font-black',
                            isGlassTheme
                                ? 'border-[#2d5016]/15 dark:border-white/12'
                                : 'bg-[var(--card-bg)] border-[#8b6f47]/20 dark:border-slate-700'
                        )}
                    >
                        <button
                            type="button"
                            onClick={() => handleToggleSort('profit')}
                            className={cn(
                                'px-2.5 py-1.5 rounded-lg transition-all cursor-pointer',
                                sortBy === 'profit'
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'text-slate-500 dark:text-slate-300 hover:text-primary'
                            )}
                            title="Bấm để đảo chiều sắp xếp Lợi nhuận năm (Cao ↔ Thấp)"
                        >
                            LN {sortBy === 'profit' ? (sortOrder === 'desc' ? '↓' : '↑') : ''}
                        </button>
                        <button
                            type="button"
                            onClick={() => handleToggleSort('revenue')}
                            className={cn(
                                'px-2.5 py-1.5 rounded-lg transition-all cursor-pointer',
                                sortBy === 'revenue'
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'text-slate-500 dark:text-slate-300 hover:text-primary'
                            )}
                            title="Bấm để đảo chiều sắp xếp Doanh thu năm (Cao ↔ Thấp)"
                        >
                            DT {sortBy === 'revenue' ? (sortOrder === 'desc' ? '↓' : '↑') : ''}
                        </button>
                        <button
                            type="button"
                            onClick={() => handleToggleSort('margin')}
                            className={cn(
                                'px-2.5 py-1.5 rounded-lg transition-all cursor-pointer',
                                sortBy === 'margin'
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'text-slate-500 dark:text-slate-300 hover:text-primary'
                            )}
                            title="Bấm để đảo chiều sắp xếp % Lợi nhuận (Cao ↔ Thấp)"
                        >
                            % LN {sortBy === 'margin' ? (sortOrder === 'desc' ? '↓' : '↑') : ''}
                        </button>
                        <button
                            type="button"
                            onClick={() => handleToggleSort('name')}
                            className={cn(
                                'px-2.5 py-1.5 rounded-lg transition-all cursor-pointer',
                                sortBy === 'name'
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'text-slate-500 dark:text-slate-300 hover:text-primary'
                            )}
                            title="Bấm để đảo chiều sắp xếp tên (A-Z ↔ Z-A)"
                        >
                            {sortBy === 'name' ? (sortOrder === 'asc' ? 'A-Z' : 'Z-A') : 'A-Z'}
                        </button>
                    </div>

                    {/* Filter Button (Popover rendered via Portal) */}
                    <button
                        ref={filterBtnRef}
                        type="button"
                        onClick={toggleFilterPopover}
                        style={isGlassTheme && !hasActiveFilter ? cardGlassStyle : undefined}
                        className={cn(
                            'px-3.5 py-2 rounded-xl font-bold flex items-center gap-2 text-xs sm:text-sm transition-all border cursor-pointer',
                            hasActiveFilter
                                ? 'bg-gradient-to-r from-[#2d5016] to-[#4a7c59] text-white border-transparent shadow-sm'
                                : isGlassTheme
                                    ? 'text-[#2d5016] dark:text-emerald-300 border-[#2d5016]/18 dark:border-white/15 hover:brightness-105'
                                    : 'bg-[var(--card-bg)] text-primary dark:text-[#d4a574] border-border hover:bg-primary/10'
                        )}
                    >
                        <Filter size={16} strokeWidth={2.5} />
                        <span>Bộ lọc</span>
                        {hasActiveFilter && (
                            <span className="bg-white text-primary text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center">
                                !
                            </span>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={openCreateEventModal}
                        className="bg-gradient-to-r from-[#2d5016] to-[#4a7c59] text-white hover:brightness-105 active:scale-95 px-4 py-2 rounded-xl font-bold flex items-center gap-1.5 text-xs sm:text-sm transition-all border border-white/15 shadow-sm cursor-pointer"
                    >
                        <Plus size={17} strokeWidth={3} />
                        <span className="hidden sm:inline">Sự Kiện Mới</span>
                    </button>
                </div>
            </div>

            {/* Main Table Card — Full Height, Theme-Aware */}
            <div
                style={isGlassTheme ? cardGlassStyle : undefined}
                className={cn(
                    'flex-1 min-h-0 flex flex-col overflow-hidden relative border transition-all',
                    isGlassTheme
                        ? 'rounded-[1.75rem] border-[#2d5016]/15 dark:border-emerald-400/18'
                        : 'rounded-2xl bg-[var(--card-bg)] border-[#8b6f47]/20 dark:border-slate-800 shadow-sm'
                )}
            >
                <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
                    <table className="w-full border-collapse">
                        <thead className="sticky top-0 z-30">
                            <tr>
                                {/* Sticky Top-Left Corner: Customer Search & Select All */}
                                <th
                                    className={cn(
                                        'sticky left-0 top-0 z-40 p-2.5 border-b border-r w-[255px] min-w-[255px] backdrop-blur-xl text-left',
                                        isGlassTheme
                                            ? 'bg-white/75 dark:bg-[#111913]/85 border-[#2d5016]/12 dark:border-white/10'
                                            : 'bg-[#faf6ee]/95 dark:bg-slate-900/95 border-[#8b6f47]/20 dark:border-slate-800'
                                    )}
                                >
                                    {selectedPartnerIds.size > 0 && (
                                        <div className="mb-2 px-2.5 py-1.5 bg-[#2d5016]/10 dark:bg-emerald-500/15 rounded-xl flex items-center justify-between">
                                            <span className="text-[11px] font-black text-primary dark:text-emerald-300">
                                                Đã chọn: {selectedPartnerIds.size}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={clearSelection}
                                                className="text-[10px] font-bold text-slate-500 hover:text-rose-500 px-1.5 py-0.5 rounded border border-border cursor-pointer"
                                            >
                                                Bỏ chọn
                                            </button>
                                        </div>
                                    )}

                                    <div className="flex gap-1.5">
                                        <button
                                            type="button"
                                            onClick={toggleSelectAllFiltered}
                                            className={cn(
                                                'w-9 h-9 flex items-center justify-center rounded-xl border transition-all shrink-0 cursor-pointer',
                                                filteredPartners.length > 0 &&
                                                    filteredPartners.every((p) => selectedPartnerIds.has(p.id))
                                                    ? 'bg-primary border-primary text-white'
                                                    : 'bg-white/60 dark:bg-white/5 border-[#8b6f47]/25 dark:border-white/15 text-slate-400 hover:border-primary/60'
                                            )}
                                            title="Chọn tất cả danh sách đang lọc"
                                        >
                                            {filteredPartners.length > 0 &&
                                            filteredPartners.every((p) => selectedPartnerIds.has(p.id)) ? (
                                                <Check size={16} strokeWidth={3.5} />
                                            ) : (
                                                <div className="w-3 h-3 rounded-sm bg-current opacity-25" />
                                            )}
                                        </button>

                                        <div className="relative flex-1">
                                            <Search
                                                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                                size={14}
                                            />
                                            <input
                                                value={quickAddName}
                                                onChange={(e) => setQuickAddName(e.target.value)}
                                                onKeyDown={handleQuickAddPartner}
                                                placeholder="Tìm khách (Enter thêm)..."
                                                className={cn(
                                                    'w-full h-9 rounded-xl pl-8 pr-2.5 text-xs font-bold text-primary dark:text-slate-100 outline-none transition-all border placeholder:font-medium placeholder:text-slate-400',
                                                    isGlassTheme
                                                        ? 'bg-white/70 dark:bg-white/[0.07] border-[#2d5016]/15 dark:border-white/12 focus:border-primary'
                                                        : 'bg-white dark:bg-slate-800 border-[#8b6f47]/20 dark:border-slate-700 focus:border-primary'
                                                )}
                                            />
                                        </div>
                                    </div>
                                    <div className="mt-1.5 flex items-center justify-between text-[10px] font-black text-slate-400 uppercase tracking-wider px-0.5">
                                        <span>Danh sách ({filteredPartners.length})</span>
                                        <Users size={11} />
                                    </div>
                                </th>

                                {/* Annual Revenue + Profit % Column Header */}
                                <th
                                    className={cn(
                                        'p-2.5 border-b border-r min-w-[185px] w-[185px] backdrop-blur-xl text-right align-middle',
                                        isGlassTheme
                                            ? 'bg-white/75 dark:bg-[#111913]/85 border-[#2d5016]/12 dark:border-white/10'
                                            : 'bg-[#faf6ee]/95 dark:bg-slate-900/95 border-[#8b6f47]/20 dark:border-slate-800'
                                    )}
                                >
                                    <span className="text-[10px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-[#d4a574]">
                                        Doanh thu / LN năm
                                    </span>
                                </th>

                                {/* Scrollable Event Headers */}
                                {events.map((event) => {
                                    const EventIcon =
                                        event.icon && LucideIcons[event.icon] ? LucideIcons[event.icon] : Gift;
                                    const ruleCfg = eventRulesMap[event.id] || { basis: 'profit', tiers: [] };
                                    const rules = ruleCfg.tiers;
                                    const basisShort = ruleCfg.basis === 'revenue' ? 'DT' : 'LN';
                                    const eventLogs = Object.values(logs).filter((l) => l.event_id === event.id);
                                    const totalReceived = eventLogs.length;

                                    return (
                                        <th
                                            key={event.id}
                                            onDoubleClick={() => openEditEventModal(event)}
                                            className={cn(
                                                'p-2.5 text-center border-b border-r min-w-[155px] w-[155px] align-top group transition-colors relative cursor-pointer backdrop-blur-xl',
                                                isGlassTheme
                                                    ? 'bg-white/70 dark:bg-[#111913]/80 hover:bg-white/90 dark:hover:bg-white/[0.08] border-[#2d5016]/12 dark:border-white/10'
                                                    : 'bg-[#faf6ee]/95 dark:bg-slate-900/95 hover:bg-[#f5eee0] dark:hover:bg-slate-800 border-[#8b6f47]/20 dark:border-slate-800'
                                            )}
                                            title="Double click để sửa sự kiện & mức quà"
                                        >
                                            <div className="flex flex-col items-center gap-0.5 relative">
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                        const manual = event.gift_types
                                                            ? event.gift_types.split(/[,;|\.]+/).map((s) => s.trim()).filter(Boolean)
                                                            : [];
                                                        const merged = Array.from(new Set([...rules.map((r) => r.gift), ...manual]));
                                                        setActiveHeaderMenu({
                                                            eventId: event.id,
                                                            x: Math.min(window.innerWidth - 230, rect.left),
                                                            y: rect.bottom + 4,
                                                            giftTypes: merged,
                                                            hasRules: rules.length > 0,
                                                            ruleBasis: ruleCfg.basis,
                                                        });
                                                    }}
                                                    className="absolute top-0 left-0 p-1 rounded-lg text-slate-400 hover:text-primary hover:bg-primary/10 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                                                    title="Thao tác hàng loạt"
                                                >
                                                    <MoreHorizontal size={14} />
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDeleteEvent(event);
                                                    }}
                                                    className="absolute top-0 right-0 p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                                                    title="Xóa sự kiện"
                                                >
                                                    <Trash2 size={13} />
                                                </button>

                                                <EventIcon size={17} className="text-primary dark:text-emerald-400 opacity-85" />
                                                <div className="font-black text-primary dark:text-[#d4a574] text-[13px] leading-tight uppercase tracking-tight break-words whitespace-normal px-4">
                                                    {event.name}
                                                </div>
                                                <div className="flex items-center justify-center gap-1.5 mt-0.5">
                                                    <span className="text-[10px] font-bold text-slate-400">
                                                        {event.date ? new Date(event.date).toLocaleDateString('vi-VN') : ''}
                                                    </span>
                                                    {totalReceived > 0 && (
                                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[9.5px] font-black">
                                                            <Check size={9} strokeWidth={3.5} />
                                                            {totalReceived}
                                                        </span>
                                                    )}
                                                </div>
                                                {rules.length > 0 && (
                                                    <span
                                                        className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-[9px] font-black"
                                                        title={rules.map((r) => `${basisShort} ≥ ${formatNumber(r.min)}đ → ${r.gift}`).join('\n')}
                                                    >
                                                        <Sparkles size={9} />
                                                        {rules.length} mức quà {basisShort}
                                                    </span>
                                                )}
                                            </div>
                                        </th>
                                    );
                                })}

                                {/* Filler */}
                                <th
                                    className={cn(
                                        'w-full border-b backdrop-blur-xl',
                                        isGlassTheme
                                            ? 'bg-white/60 dark:bg-[#111913]/75 border-[#2d5016]/12 dark:border-white/10'
                                            : 'bg-[#faf6ee]/95 dark:bg-slate-900/95 border-[#8b6f47]/20 dark:border-slate-800'
                                    )}
                                />
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={events.length + 3} className="p-12 text-center text-xs font-bold text-slate-400 uppercase tracking-wider">
                                        Đang tải danh sách khách hàng...
                                    </td>
                                </tr>
                            ) : filteredPartners.length === 0 ? (
                                <tr>
                                    <td colSpan={events.length + 3} className="p-12 text-center">
                                        {quickAddName ? (
                                            <div className="flex flex-col items-center text-slate-400 gap-1">
                                                <Plus size={36} className="text-primary/40" />
                                                <p className="text-xs font-bold">
                                                    Ấn <kbd className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-black">Enter</kbd> để thêm nhanh khách hàng "{quickAddName}"
                                                </p>
                                            </div>
                                        ) : (
                                            <p className="text-xs font-bold text-slate-400 uppercase">Chưa có khách hàng phù hợp</p>
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                paginatedPartners.map((partner) => {
                                    const yRev = Number(partner.yearly_revenue) || 0;
                                    const yProfit = Number(partner.yearly_profit) || 0;
                                    const hasMargin =
                                        partner.yearly_profit_margin !== undefined &&
                                        partner.yearly_profit_margin !== null;
                                    const yMargin = hasMargin
                                        ? Number(partner.yearly_profit_margin)
                                        : yRev > 0
                                            ? (yProfit / yRev) * 100
                                            : null;
                                    const marginCls =
                                        yMargin === null
                                            ? ''
                                            : yMargin >= 15
                                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                                                : yMargin >= 5
                                                    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
                                                    : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25';

                                    return (
                                        <tr
                                            key={partner.id}
                                            className="hover:bg-[#2d5016]/[0.04] dark:hover:bg-white/[0.04] transition-colors group"
                                        >
                                            {/* Sticky Left Column: Customer Name */}
                                            <td
                                                className={cn(
                                                    'sticky left-0 z-20 px-3 py-2.5 border-b border-r backdrop-blur-md transition-colors',
                                                    isGlassTheme
                                                        ? 'bg-white/65 dark:bg-[#111913]/80 group-hover:bg-white/90 dark:group-hover:bg-[#162119]/90 border-[#2d5016]/10 dark:border-white/10'
                                                        : 'bg-[var(--card-bg)] group-hover:bg-[#f7f2e8] dark:group-hover:bg-slate-800/80 border-[#8b6f47]/15 dark:border-slate-800'
                                                )}
                                            >
                                                <div className="flex items-center gap-2.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleSelectPartner(partner.id)}
                                                        className={cn(
                                                            'w-5 h-5 rounded-md border flex items-center justify-center transition-all shrink-0 cursor-pointer',
                                                            selectedPartnerIds.has(partner.id)
                                                                ? 'bg-primary border-primary text-white'
                                                                : 'bg-transparent border-slate-300 dark:border-slate-600 text-transparent hover:border-primary'
                                                        )}
                                                    >
                                                        <Check size={11} strokeWidth={3.5} />
                                                    </button>
                                                    <div className="flex flex-col min-w-0">
                                                        <span className="font-extrabold text-slate-800 dark:text-slate-100 text-[13px] truncate group-hover:text-primary dark:group-hover:text-emerald-400 transition-colors leading-tight">
                                                            {partner.name}
                                                        </span>
                                                        {partner.phone && (
                                                            <span className="text-[10.5px] text-slate-400 font-mono leading-tight mt-0.5">
                                                                {partner.phone}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Annual Revenue + Profit & % Margin Cell */}
                                            <td
                                                className={cn(
                                                    'px-3 py-2 border-b border-r tabular-nums',
                                                    isGlassTheme
                                                        ? 'border-[#2d5016]/10 dark:border-white/10'
                                                        : 'border-[#8b6f47]/15 dark:border-slate-800'
                                                )}
                                            >
                                                {yRev > 0 ? (
                                                    <div className="flex flex-col gap-1 min-w-[156px]">
                                                        <div className="flex items-baseline justify-between gap-2 leading-none">
                                                            <span className="text-[9px] font-black uppercase tracking-wider text-[#8b6f47]/75 dark:text-[#d4a574]/70 shrink-0">
                                                                DT
                                                            </span>
                                                            <span className="text-[13px] font-black text-[#2d5016] dark:text-slate-100 tracking-tight">
                                                                {formatNumber(Math.round(yRev))}đ
                                                            </span>
                                                        </div>
                                                        {partner.yearly_profit !== undefined && (
                                                            <div className="flex items-center justify-between gap-2 leading-none">
                                                                <span className="text-[9px] font-black uppercase tracking-wider text-emerald-700/65 dark:text-emerald-400/70 shrink-0">
                                                                    LN
                                                                </span>
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400">
                                                                        {formatNumber(Math.round(yProfit))}đ
                                                                    </span>
                                                                    {yMargin !== null && (
                                                                        <span
                                                                            className={cn(
                                                                                'inline-flex items-center px-1.5 py-[1.5px] rounded-md text-[9.5px] font-black leading-none border',
                                                                                marginCls
                                                                            )}
                                                                            title={`Tỷ suất lợi nhuận năm: ${yMargin.toFixed(1)}%`}
                                                                        >
                                                                            {yMargin.toFixed(1)}%
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="text-right">
                                                        <span className="text-[11px] font-bold text-slate-300 dark:text-slate-600">—</span>
                                                    </div>
                                                )}
                                            </td>

                                            {/* Event Grid Cells */}
                                            {events.map((event) => {
                                                const key = `${event.id}-${partner.id}`;
                                                const log = logs[key];
                                                const isChecked = !!log;
                                                const displayType = log?.gift_type;
                                                const ruleCfg = eventRulesMap[event.id] || { basis: 'profit', tiers: [] };
                                                const suggestedRule = getSuggestedGiftForPartner(partner, ruleCfg);
                                                const basisShort = ruleCfg.basis === 'revenue' ? 'DT' : 'LN';

                                                return (
                                                    <td
                                                        key={event.id}
                                                        className={cn(
                                                            'px-2.5 py-2 border-b border-r text-center relative',
                                                            isGlassTheme
                                                                ? 'border-[#2d5016]/10 dark:border-white/10'
                                                                : 'border-[#8b6f47]/15 dark:border-slate-800'
                                                        )}
                                                    >
                                                        <div className="flex justify-center">
                                                            <m.button
                                                                type="button"
                                                                whileTap={{ scale: 0.92 }}
                                                                onClick={(e) => handleCellClick(partner, event, e)}
                                                                title={
                                                                    isChecked
                                                                        ? `Đã tặng${displayType ? `: ${displayType}` : ''} (bấm để sửa/hủy)`
                                                                        : suggestedRule
                                                                            ? `Gợi ý theo ${basisShort} năm ≥ ${formatNumber(suggestedRule.min)}đ: ${suggestedRule.gift}`
                                                                            : 'Bấm để đánh dấu đã tặng'
                                                                }
                                                                className={cn(
                                                                    'h-8 min-w-[36px] max-w-[140px] px-2.5 rounded-xl flex items-center justify-center transition-all border text-[11px] font-black gap-1 cursor-pointer',
                                                                    isChecked
                                                                        ? 'bg-gradient-to-r from-[#2d5016] to-emerald-700 border-transparent text-white shadow-xs'
                                                                        : suggestedRule
                                                                            ? 'bg-amber-500/10 hover:bg-amber-500/20 border-dashed border-amber-500/45 text-amber-800 dark:text-amber-300'
                                                                            : 'bg-transparent border-[#8b6f47]/25 dark:border-slate-700 text-slate-400 hover:border-primary hover:text-primary'
                                                                )}
                                                            >
                                                                {isChecked ? (
                                                                    <>
                                                                        <Check size={13} strokeWidth={3.5} className="shrink-0" />
                                                                        {displayType && <span className="truncate">{displayType}</span>}
                                                                    </>
                                                                ) : suggestedRule ? (
                                                                    <>
                                                                        <Sparkles size={11} className="shrink-0 text-amber-600 dark:text-amber-400" />
                                                                        <span className="truncate">{suggestedRule.gift}</span>
                                                                    </>
                                                                ) : event.gift_types ? (
                                                                    <ChevronDown size={13} className="opacity-40" />
                                                                ) : (
                                                                    <Check size={12} className="opacity-20" />
                                                                )}
                                                            </m.button>
                                                        </div>
                                                    </td>
                                                );
                                            })}

                                            <td
                                                className={cn(
                                                    'border-b',
                                                    isGlassTheme
                                                        ? 'border-[#2d5016]/10 dark:border-white/10'
                                                        : 'border-[#8b6f47]/15 dark:border-slate-800'
                                                )}
                                            />
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Compact Pagination Footer */}
                <div
                    className={cn(
                        'px-4 py-2.5 flex items-center justify-between border-t shrink-0',
                        isGlassTheme
                            ? 'border-[#2d5016]/12 dark:border-white/10 bg-white/30 dark:bg-white/[0.02]'
                            : 'border-[#8b6f47]/15 dark:border-slate-800 bg-transparent'
                    )}
                >
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        Hiển thị {paginatedPartners.length} / {filteredPartners.length} khách hàng
                    </div>

                    {totalPages > 1 && (
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setCurrentPage(1)}
                                disabled={currentPage === 1}
                                className="p-1.5 rounded-lg hover:bg-primary/10 disabled:opacity-30 text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                                <ChevronsLeft size={15} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="p-1.5 rounded-lg hover:bg-primary/10 disabled:opacity-30 text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                                <ChevronLeft size={15} />
                            </button>
                            <span className="text-xs font-black text-primary dark:text-emerald-400 px-3 tabular-nums">
                                Trang {currentPage} / {totalPages}
                            </span>
                            <button
                                type="button"
                                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                className="p-1.5 rounded-lg hover:bg-primary/10 disabled:opacity-30 text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                                <ChevronRight size={15} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setCurrentPage(totalPages)}
                                disabled={currentPage === totalPages}
                                className="p-1.5 rounded-lg hover:bg-primary/10 disabled:opacity-30 text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                                <ChevronsRight size={15} />
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Filter Popover via Portal — Never covered by sticky thead! */}
            <Portal>
                <AnimatePresence>
                    {showFilter && (
                        <>
                            <div className="fixed inset-0 z-[9990]" onClick={() => setShowFilter(false)} />
                            <m.div
                                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                                transition={{ duration: 0.16 }}
                                style={{
                                    top: `${filterCoords.top}px`,
                                    right: `${filterCoords.right}px`,
                                    ...(isGlassTheme
                                        ? {
                                            ...modalGlassStyle,
                                            backdropFilter: modalGlassStyle.backdropFilter || 'blur(22px)',
                                            WebkitBackdropFilter: modalGlassStyle.WebkitBackdropFilter || 'blur(22px)',
                                        }
                                        : {}),
                                }}
                                className={cn(
                                    'fixed w-[310px] rounded-2xl border p-4 z-[9999] flex flex-col gap-3',
                                    isGlassTheme
                                        ? 'border-[#2d5016]/18 dark:border-emerald-400/22'
                                        : 'bg-[#faf8f3] dark:bg-slate-900 border-[#8b6f47]/25 dark:border-slate-700 shadow-2xl'
                                )}
                            >
                                <div className="flex items-center justify-between border-b border-[#8b6f47]/15 dark:border-white/10 pb-2">
                                    <span className="font-black text-xs uppercase tracking-wider text-primary dark:text-emerald-400">
                                        Bộ lọc tìm kiếm
                                    </span>
                                    {hasActiveFilter && (
                                        <button
                                            type="button"
                                            onClick={() => setFilters({ eventId: 'all', status: 'all', giftType: 'all' })}
                                            className="text-[10.5px] font-bold text-rose-500 hover:underline cursor-pointer"
                                        >
                                            Xóa lọc
                                        </button>
                                    )}
                                </div>

                                {/* Event Filter */}
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                                        Sự kiện
                                    </label>
                                    <select
                                        value={filters.eventId}
                                        onChange={(e) => setFilters({ ...filters, eventId: e.target.value, giftType: 'all' })}
                                        className={cn(
                                            'w-full border rounded-xl px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-primary',
                                            isGlassTheme
                                                ? 'bg-white/70 dark:bg-white/[0.07] border-[#2d5016]/15 dark:border-white/15'
                                                : 'bg-white dark:bg-slate-800 border-border'
                                        )}
                                    >
                                        <option value="all">Tất cả sự kiện</option>
                                        {events.map((e) => (
                                            <option key={e.id} value={e.id}>
                                                {e.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Status Filter */}
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                                        Trạng thái
                                    </label>
                                    <div className="flex gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => setFilters({ ...filters, status: 'all' })}
                                            className={cn(
                                                'flex-1 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer',
                                                filters.status === 'all'
                                                    ? 'bg-primary text-white border-primary'
                                                    : 'border-[#8b6f47]/20 dark:border-white/15 text-slate-500 dark:text-slate-300 hover:border-primary/40'
                                            )}
                                        >
                                            Tất cả
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFilters({ ...filters, status: 'received' })}
                                            className={cn(
                                                'flex-1 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer',
                                                filters.status === 'received'
                                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                                    : 'border-[#8b6f47]/20 dark:border-white/15 text-slate-500 dark:text-slate-300 hover:border-emerald-500/40'
                                            )}
                                        >
                                            Đã nhận
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFilters({ ...filters, status: 'not_received' })}
                                            className={cn(
                                                'flex-1 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer',
                                                filters.status === 'not_received'
                                                    ? 'bg-rose-500 text-white border-rose-500'
                                                    : 'border-[#8b6f47]/20 dark:border-white/15 text-slate-500 dark:text-slate-300 hover:border-rose-500/40'
                                            )}
                                        >
                                            Chưa nhận
                                        </button>
                                    </div>
                                </div>

                                {/* Gift Type (Dynamic) */}
                                {filters.eventId !== 'all' && filters.status !== 'not_received' && (() => {
                                    const evt = events.find((e) => String(e.id) === String(filters.eventId));
                                    if (!evt) return null;
                                    const ruleCfg = eventRulesMap[evt.id] || { basis: 'profit', tiers: [] };
                                    const manual = evt.gift_types
                                        ? evt.gift_types.split(/[,;|\.]+/).map((s) => s.trim()).filter(Boolean)
                                        : [];
                                    const types = Array.from(new Set([...ruleCfg.tiers.map((r) => r.gift), ...manual]));
                                    if (types.length === 0) return null;
                                    return (
                                        <div className="space-y-1">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                                                Loại quà
                                            </label>
                                            <select
                                                value={filters.giftType}
                                                onChange={(e) => setFilters({ ...filters, giftType: e.target.value })}
                                                className={cn(
                                                    'w-full border rounded-xl px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-primary',
                                                    isGlassTheme
                                                        ? 'bg-white/70 dark:bg-white/[0.07] border-[#2d5016]/15 dark:border-white/15'
                                                        : 'bg-white dark:bg-slate-800 border-border'
                                                )}
                                            >
                                                <option value="all">Tất cả loại</option>
                                                {types.map((t) => (
                                                    <option key={t} value={t}>
                                                        {t}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    );
                                })()}
                            </m.div>
                        </>
                    )}
                </AnimatePresence>
            </Portal>

            {/* Add / Edit Event Modal with Profit-Tier Gift Rules */}
            <Portal>
                <AnimatePresence>
                    {showAddEvent && (
                        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                            <m.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="fixed inset-0 bg-black/45 backdrop-blur-sm"
                                onClick={() => setShowAddEvent(false)}
                            />
                            <m.div
                                role="dialog"
                                initial={{ opacity: 0, scale: 0.95, y: 16 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 16 }}
                                transition={{ duration: 0.18 }}
                                style={isGlassTheme ? {
                                    ...modalGlassStyle,
                                    backdropFilter: modalGlassStyle.backdropFilter || 'blur(22px)',
                                    WebkitBackdropFilter: modalGlassStyle.WebkitBackdropFilter || 'blur(22px)',
                                } : undefined}
                                className={cn(
                                    'rounded-[1.75rem] border p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto custom-scrollbar relative z-10',
                                    isGlassTheme
                                        ? 'border-[#2d5016]/18 dark:border-emerald-400/22'
                                        : 'bg-[#faf8f3] dark:bg-slate-900 border-[#8b6f47]/25 dark:border-slate-700 shadow-2xl'
                                )}
                            >
                                <div className="flex items-center justify-between mb-5">
                                    <h3 className="text-lg font-black text-primary dark:text-emerald-400 flex items-center gap-2 uppercase tracking-tight">
                                        <span className="w-8 h-8 rounded-xl bg-[#2d5016]/12 dark:bg-emerald-500/15 flex items-center justify-center">
                                            <Plus size={18} strokeWidth={3} />
                                        </span>
                                        {editEventId ? 'Cập Nhật Sự Kiện' : 'Thêm Sự Kiện Mới'}
                                    </h3>
                                    <button
                                        type="button"
                                        onClick={() => setShowAddEvent(false)}
                                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                <div className="space-y-4">
                                    <div>
                                        <label className="text-[10.5px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 block">
                                            Tên sự kiện (*)
                                        </label>
                                        <input
                                            autoFocus
                                            value={eventForm.name}
                                            onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })}
                                            placeholder="Ví dụ: Quà Tết 2026..."
                                            className={cn(
                                                'w-full border rounded-xl px-3.5 py-2.5 text-sm font-bold focus:border-primary outline-none transition-all dark:text-white',
                                                isGlassTheme
                                                    ? 'bg-white/65 dark:bg-white/[0.07] border-[#2d5016]/15 dark:border-white/15'
                                                    : 'bg-white dark:bg-slate-800 border-border'
                                            )}
                                        />
                                    </div>

                                    {/* Profit / Revenue-Tier Gift Rules Builder */}
                                    <div
                                        className={cn(
                                            'p-3.5 rounded-2xl border space-y-2.5',
                                            isGlassTheme
                                                ? 'bg-white/45 dark:bg-white/[0.04] border-[#2d5016]/15 dark:border-white/12'
                                                : 'bg-primary/[0.04] dark:bg-slate-800/60 border-[#8b6f47]/20 dark:border-slate-700'
                                        )}
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5">
                                                <Sparkles size={14} className="text-amber-600 dark:text-amber-400" />
                                                <span className="text-[11px] font-black uppercase tracking-wider text-primary dark:text-emerald-300">
                                                    Phân chia mức quà
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                {/* Basis Toggle: Profit vs Revenue */}
                                                <div className="inline-flex p-0.5 rounded-lg bg-black/[0.05] dark:bg-white/10 text-[10px] font-black">
                                                    <button
                                                        type="button"
                                                        onClick={() => setEventForm((prev) => ({ ...prev, rule_basis: 'profit' }))}
                                                        className={cn(
                                                            'px-2 py-0.5 rounded-md transition-all cursor-pointer',
                                                            eventForm.rule_basis !== 'revenue'
                                                                ? 'bg-primary text-white shadow-2xs'
                                                                : 'text-slate-500 dark:text-slate-300 hover:text-primary'
                                                        )}
                                                    >
                                                        Theo Lợi nhuận
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEventForm((prev) => ({ ...prev, rule_basis: 'revenue' }))}
                                                        className={cn(
                                                            'px-2 py-0.5 rounded-md transition-all cursor-pointer',
                                                            eventForm.rule_basis === 'revenue'
                                                                ? 'bg-primary text-white shadow-2xs'
                                                                : 'text-slate-500 dark:text-slate-300 hover:text-primary'
                                                        )}
                                                    >
                                                        Theo Doanh thu
                                                    </button>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setEventForm((prev) => ({
                                                            ...prev,
                                                            gift_rules: [...(prev.gift_rules || []), { min: '', gift: '' }],
                                                        }))
                                                    }
                                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#2d5016]/12 dark:bg-emerald-500/15 text-[#2d5016] dark:text-emerald-300 hover:bg-[#2d5016] hover:text-white text-[10px] font-black transition-colors cursor-pointer"
                                                >
                                                    <Plus size={11} strokeWidth={3} />
                                                    Thêm mức
                                                </button>
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            {(eventForm.gift_rules || []).map((rule, idx) => (
                                                <div key={idx} className="flex items-center gap-2">
                                                    <div className="relative w-[44%]">
                                                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400 pointer-events-none">
                                                            {eventForm.rule_basis === 'revenue' ? 'DT ≥' : 'LN ≥'}
                                                        </span>
                                                        <input
                                                            type="text"
                                                            inputMode="numeric"
                                                            value={
                                                                rule.min !== '' && !Number.isNaN(Number(rule.min))
                                                                    ? formatNumber(Number(rule.min))
                                                                    : rule.min
                                                            }
                                                            onChange={(e) => {
                                                                const digits = e.target.value.replace(/[^\d]/g, '');
                                                                setEventForm((prev) => {
                                                                    const next = [...prev.gift_rules];
                                                                    next[idx] = { ...next[idx], min: digits };
                                                                    return { ...prev, gift_rules: next };
                                                                });
                                                            }}
                                                            placeholder={eventForm.rule_basis === 'revenue' ? '50,000,000' : '5,000,000'}
                                                            className={cn(
                                                                'w-full border rounded-xl pl-10 pr-2.5 py-2 text-xs font-black tabular-nums focus:border-primary outline-none dark:text-white',
                                                                isGlassTheme
                                                                    ? 'bg-white/75 dark:bg-white/[0.08] border-[#2d5016]/15 dark:border-white/15'
                                                                    : 'bg-white dark:bg-slate-900 border-border'
                                                            )}
                                                        />
                                                    </div>
                                                    <span className="text-slate-400 font-black text-xs shrink-0">→</span>
                                                    <input
                                                        type="text"
                                                        value={rule.gift}
                                                        onChange={(e) => {
                                                            const val = e.target.value;
                                                            setEventForm((prev) => {
                                                                const next = [...prev.gift_rules];
                                                                next[idx] = { ...next[idx], gift: val };
                                                                return { ...prev, gift_rules: next };
                                                            });
                                                        }}
                                                        placeholder="Ví dụ: Giỏ quà VIP..."
                                                        className={cn(
                                                            'flex-1 min-w-0 border rounded-xl px-3 py-2 text-xs font-bold focus:border-primary outline-none dark:text-white',
                                                            isGlassTheme
                                                                ? 'bg-white/75 dark:bg-white/[0.08] border-[#2d5016]/15 dark:border-white/15'
                                                                : 'bg-white dark:bg-slate-900 border-border'
                                                        )}
                                                    />
                                                    {(eventForm.gift_rules || []).length > 1 && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setEventForm((prev) => ({
                                                                    ...prev,
                                                                    gift_rules: prev.gift_rules.filter((_, i) => i !== idx),
                                                                }))
                                                            }
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0 cursor-pointer"
                                                            title="Xóa mức này"
                                                        >
                                                            <X size={14} />
                                                        </button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                        <p className="text-[10px] text-slate-400 leading-snug">
                                            Hệ thống tự đối chiếu <b>{eventForm.rule_basis === 'revenue' ? 'Doanh thu năm' : 'Lợi nhuận năm'}</b> của từng khách để gắn nhãn quà gợi ý ngay trên bảng (tự ưu tiên mức cao nhất đạt được).
                                        </p>
                                    </div>

                                    <div>
                                        <label className="text-[10.5px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 block">
                                            Các loại quà bổ sung (tùy chọn, cách nhau dấu phẩy)
                                        </label>
                                        <input
                                            value={eventForm.gift_types}
                                            onChange={(e) => setEventForm({ ...eventForm, gift_types: e.target.value })}
                                            placeholder="Ví dụ: Rượu, Bánh, Lịch Tết..."
                                            className={cn(
                                                'w-full border rounded-xl px-3.5 py-2.5 text-xs font-bold focus:border-primary outline-none transition-all dark:text-white',
                                                isGlassTheme
                                                    ? 'bg-white/65 dark:bg-white/[0.07] border-[#2d5016]/15 dark:border-white/15'
                                                    : 'bg-white dark:bg-slate-800 border-border'
                                            )}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10.5px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                                            Biểu tượng
                                        </label>
                                        <div className="grid grid-cols-6 gap-1.5 max-h-[110px] overflow-y-auto p-1 custom-scrollbar">
                                            {AVAILABLE_ICONS.map((iconName) => {
                                                const Icon = LucideIcons[iconName];
                                                return (
                                                    <button
                                                        key={iconName}
                                                        type="button"
                                                        onClick={() => setEventForm({ ...eventForm, icon: iconName })}
                                                        className={cn(
                                                            'p-2 rounded-xl flex items-center justify-center transition-all border cursor-pointer',
                                                            eventForm.icon === iconName
                                                                ? 'bg-primary text-white border-primary shadow-sm'
                                                                : 'bg-white/50 dark:bg-white/5 border-[#8b6f47]/20 dark:border-white/10 text-slate-500 hover:bg-primary/10 hover:text-primary'
                                                        )}
                                                        title={iconName}
                                                    >
                                                        <Icon size={18} />
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex gap-2.5 mt-6">
                                    <button
                                        type="button"
                                        onClick={() => setShowAddEvent(false)}
                                        className="flex-1 px-4 py-2.5 rounded-xl font-bold text-sm bg-transparent border border-[#8b6f47]/25 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                                    >
                                        Hủy
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleSaveEvent}
                                        disabled={!eventForm.name.trim() || submitting}
                                        className="flex-1 px-4 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-[#2d5016] to-[#4a7c59] text-white hover:brightness-105 active:scale-[0.98] transition-all border border-white/15 disabled:opacity-50 cursor-pointer"
                                    >
                                        {submitting ? 'Đang lưu...' : editEventId ? 'Cập Nhật' : 'Tạo Sự Kiện'}
                                    </button>
                                </div>
                            </m.div>
                        </div>
                    )}
                </AnimatePresence>
            </Portal>

            {/* Cell Gift Picker Popover via Portal */}
            <Portal>
                <AnimatePresence>
                    {activePopover && (
                        <>
                            <div className="fixed inset-0 z-[9990]" onClick={() => setActivePopover(null)} />
                            <GiftPickerPopover
                                style={{
                                    top: activePopover.y,
                                    left: activePopover.x,
                                    transform: 'translateX(-50%)',
                                }}
                                options={activePopover.options || []}
                                suggestedGift={activePopover.suggestedGift}
                                onSelect={(opt) => toggleLog(activePopover.partnerId, activePopover.eventId, opt)}
                                isGlassTheme={isGlassTheme}
                                glassStyle={modalGlassStyle}
                            />
                        </>
                    )}
                </AnimatePresence>
            </Portal>

            {/* Header Bulk Action Menu via Portal */}
            <Portal>
                <AnimatePresence>
                    {activeHeaderMenu && (
                        <>
                            <div className="fixed inset-0 z-[9990]" onClick={() => setActiveHeaderMenu(null)} />
                            <div
                                style={{
                                    top: activeHeaderMenu.y,
                                    left: activeHeaderMenu.x,
                                    ...(isGlassTheme
                                        ? {
                                            ...modalGlassStyle,
                                            backdropFilter: modalGlassStyle.backdropFilter || 'blur(20px)',
                                            WebkitBackdropFilter: modalGlassStyle.WebkitBackdropFilter || 'blur(20px)',
                                        }
                                        : {}),
                                }}
                                className={cn(
                                    'fixed rounded-2xl border p-2 min-w-[220px] z-[9999] flex flex-col gap-1',
                                    isGlassTheme
                                        ? 'border-[#2d5016]/18 dark:border-emerald-400/20'
                                        : 'bg-[#faf8f3] dark:bg-slate-900 border-[#8b6f47]/25 dark:border-slate-700 shadow-2xl'
                                )}
                            >
                                <div className="text-[10px] uppercase font-black tracking-wider text-slate-400 px-2 py-1">
                                    {selectedPartnerIds.size > 0
                                        ? `Áp dụng cho ${selectedPartnerIds.size} khách ĐÃ CHỌN`
                                        : 'Áp dụng cho danh sách đang lọc'}
                                </div>

                                {activeHeaderMenu.hasRules && (
                                    <button
                                        type="button"
                                        onClick={() => handleBulkAction(activeHeaderMenu.eventId, '__AUTO_SUGGESTED__')}
                                        className="text-left px-3 py-2 text-xs font-black rounded-xl bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/25 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                                    >
                                        <span className="flex items-center gap-1.5">
                                            <Sparkles size={13} />
                                            Tặng theo mức {activeHeaderMenu.ruleBasis === 'revenue' ? 'DT' : 'LN'} gợi ý
                                        </span>
                                    </button>
                                )}

                                {activeHeaderMenu.giftTypes.length > 0 ? (
                                    activeHeaderMenu.giftTypes.map((type) => (
                                        <button
                                            key={type}
                                            type="button"
                                            onClick={() => handleBulkAction(activeHeaderMenu.eventId, type)}
                                            className="text-left px-3 py-2 text-xs font-bold rounded-xl hover:bg-[#2d5016]/10 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-colors flex items-center justify-between group cursor-pointer"
                                        >
                                            <span>Tặng "{type}"</span>
                                            <Users size={13} className="opacity-0 group-hover:opacity-60 text-primary" />
                                        </button>
                                    ))
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => handleBulkAction(activeHeaderMenu.eventId, null)}
                                        className="text-left px-3 py-2 text-xs font-bold rounded-xl hover:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 transition-colors cursor-pointer"
                                    >
                                        Đánh dấu "Đã nhận"
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </AnimatePresence>
            </Portal>

            {/* Custom Confirm Modal (replaces native window.confirm) */}
            <ConfirmModal
                isOpen={Boolean(confirmState)}
                title={confirmState?.title}
                message={confirmState?.message}
                confirmText={confirmState?.confirmText}
                type={confirmState?.type || 'warning'}
                onConfirm={() => confirmState?.onConfirm?.()}
                onCancel={() => setConfirmState(null)}
            />
        </div>
    );
}
