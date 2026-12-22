import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import { X, User, Phone, MapPin, CreditCard, Save, Check, Users, Building2, Lock, Sparkles } from 'lucide-react';
import Toast from '../widgets/Toast';
import Portal from '../widgets/Portal';
import { BACKDROP_MOTION, MODAL_CARD_MOTION, BACKDROP_STYLE, MODAL_CARD_STYLE } from '../../lib/modalMotion';
import { cn, formatNumber } from '../../lib/utils';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

export default function PartnerEditModal({ partner, isOpen, onClose, onSave }) {
    const isGlassTheme = useGlassTheme();
    const modalGlassStyle = useCardGlassStyle({ opacityScale: 1.45, includeGlow: false });
    const nameInputRef = useRef(null);

    const DEFAULT_PARTNER = {
        name: '',
        is_customer: true,
        is_supplier: false,
        cccd: '',
        phone: '',
        address: '',
        debt_balance: 0,
        opening_balance: 0
    };

    const [formData, setFormData] = useState(DEFAULT_PARTNER);
    const [toast, setToast] = useState(null);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (isOpen) {
            if (partner) {
                setFormData(prev => {
                    if (partner.id && prev.id === partner.id) return prev;
                    return { ...DEFAULT_PARTNER, ...partner };
                });
            } else {
                setFormData(DEFAULT_PARTNER);
            }
            requestAnimationFrame(() => nameInputRef.current?.focus());
        }
    }, [isOpen, partner]);

    useEffect(() => {
        const handleKey = (e) => {
            if (!isOpen) return;
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKey);

        if (isOpen) {
            document.body.style.overflow = 'hidden';
            const mainContent = document.getElementById('main-content');
            if (mainContent) mainContent.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
            const mainContent = document.getElementById('main-content');
            if (mainContent) mainContent.style.overflow = 'auto';
        }

        return () => {
            window.removeEventListener('keydown', handleKey);
            document.body.style.overflow = '';
            const mainContent = document.getElementById('main-content');
            if (mainContent) mainContent.style.overflow = 'auto';
        };
    }, [isOpen, onClose]);

    const baseCurrent = partner?.debt_balance || 0;
    const baseOpening = partner?.opening_balance || 0;
    const currentInputOpening = Number(formData.opening_balance) || 0;
    const realtimeDebt = (baseCurrent - baseOpening) + currentInputOpening;

    const phoneDigits = String(formData.phone || '').replace(/\D/g, '');
    const cccdDigits = String(formData.cccd || '').replace(/\D/g, '');
    const hasRole = formData.is_customer || formData.is_supplier;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.name.trim()) {
            setToast({ message: "Vui lòng nhập tên đối tác.", type: "error" });
            nameInputRef.current?.focus();
            return;
        }
        if (!hasRole) {
            setToast({ message: "Vui lòng chọn ít nhất 1 vai trò (Khách hàng hoặc Nhà cung cấp).", type: "error" });
            return;
        }
        setIsSaving(true);
        try {
            const payload = {
                ...formData,
                name: formData.name.trim(),
                phone: (formData.phone || '').trim(),
                cccd: (formData.cccd || '').trim(),
                address: (formData.address || '').trim(),
                opening_balance: Number(formData.opening_balance) || 0
            };
            let res;
            if (partner?.id) {
                res = await axios.put(`/api/partners/${partner.id}`, payload);
            } else {
                res = await axios.post('/api/partners', payload);
            }
            const syncChannel = new BroadcastChannel('pos_data_sync');
            syncChannel.postMessage({ type: 'PARTNER_UPDATED', partnerId: partner?.id || res.data.id });
            syncChannel.close();

            onSave(res.data);
            onClose();
        } catch (err) {
            console.error(err);
            setToast({ message: err.response?.data?.error || "Lỗi khi lưu đối tác.", type: "error" });
        } finally {
            setIsSaving(false);
        }
    };

    const handleOpeningChange = (raw) => {
        const cleaned = raw.replace(/[^0-9-]/g, '');
        if (cleaned === '' || cleaned === '-') {
            setFormData(prev => ({ ...prev, opening_balance: cleaned }));
            return;
        }
        const num = parseFloat(cleaned);
        if (!isNaN(num)) {
            setFormData(prev => ({ ...prev, opening_balance: num }));
        }
    };

    const openingDisplay =
        formData.opening_balance === '' || formData.opening_balance === '-'
            ? formData.opening_balance
            : formData.opening_balance === 0
                ? ''
                : formatNumber(formData.opening_balance);

    return (
        <Portal>
            <AnimatePresence>
                {isOpen && (
                    <m.div
                        key="partner-edit-modal-root"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.18, ease: "easeOut" }}
                        className="fixed inset-0 z-[500000] flex items-center justify-center p-4 overflow-y-auto android-webview"
                        style={{ contain: 'layout style' }}
                    >
                        <m.div
                            {...BACKDROP_MOTION}
                            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] transform-gpu"
                            style={BACKDROP_STYLE}
                            onClick={onClose}
                        />
                        <m.div
                            {...MODAL_CARD_MOTION}
                            style={isGlassTheme ? {
                                ...MODAL_CARD_STYLE,
                                backgroundColor: modalGlassStyle.backgroundColor || 'rgba(255, 255, 255, 0.92)',
                                ...(modalGlassStyle.backgroundImage ? { backgroundImage: modalGlassStyle.backgroundImage } : {}),
                                borderColor: modalGlassStyle.borderColor || 'rgba(0,0,0,0.08)',
                            } : MODAL_CARD_STYLE}
                            className={cn(
                                "w-full max-w-xl rounded-[26px] border shadow-[0_24px_64px_-16px_rgba(0,0,0,0.4)] flex flex-col relative z-10 overflow-hidden transform-gpu text-slate-900 dark:text-white",
                                !isGlassTheme && "bg-[#fbfaf7] dark:bg-[#141917] border-black/[0.08] dark:border-white/[0.1]"
                            )}
                        >
                            {/* Header */}
                            <div className="py-4 px-6 flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] shrink-0">
                                <div className="flex items-center gap-3.5">
                                    <div className="w-11 h-11 bg-primary/12 dark:bg-primary/20 text-primary rounded-2xl flex items-center justify-center border border-primary/15 shrink-0">
                                        <Users size={20} strokeWidth={2.4} />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight leading-snug">
                                            {partner?.id ? 'Sửa thông tin đối tác' : 'Thêm đối tác mới'}
                                        </h3>
                                        <p className="text-slate-500 dark:text-slate-400 text-xs font-medium mt-0.5">
                                            Quản lý thông tin liên hệ, vai trò và công nợ ban đầu
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-rose-500/15 hover:text-rose-500 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                                >
                                    <X size={17} strokeWidth={2.5} />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="flex-1 overflow-hidden flex flex-col">
                                <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar">
                                    {/* Smart Role Selector Cards */}
                                    <div>
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Vai trò đối tác</span>
                                            {!hasRole && (
                                                <span className="text-[10px] font-bold text-rose-500">Chọn ít nhất 1 vai trò</span>
                                            )}
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <button
                                                type="button"
                                                onClick={() => setFormData(prev => ({ ...prev, is_customer: !prev.is_customer }))}
                                                className={cn(
                                                    "p-3.5 rounded-2xl border text-left transition-all flex items-center gap-3 cursor-pointer",
                                                    formData.is_customer
                                                        ? "bg-primary/12 border-primary/50 text-primary shadow-xs"
                                                        : "bg-black/[0.02] dark:bg-white/[0.03] border-black/[0.08] dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:border-primary/35"
                                                )}
                                            >
                                                <div className={cn(
                                                    "w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                                                    formData.is_customer ? "bg-primary text-white" : "bg-black/[0.05] dark:bg-white/[0.07] text-slate-500"
                                                )}>
                                                    <User size={17} strokeWidth={2.4} />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-xs font-black uppercase tracking-tight">Khách hàng</div>
                                                    <div className="text-[10px] font-medium opacity-75 truncate">Mua hàng & công nợ</div>
                                                </div>
                                                <div className={cn(
                                                    "w-5 h-5 rounded-full flex items-center justify-center border shrink-0 transition-all",
                                                    formData.is_customer ? "bg-primary border-primary text-white" : "border-black/20 dark:border-white/20"
                                                )}>
                                                    {formData.is_customer && <Check size={12} strokeWidth={3} />}
                                                </div>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setFormData(prev => ({ ...prev, is_supplier: !prev.is_supplier }))}
                                                className={cn(
                                                    "p-3.5 rounded-2xl border text-left transition-all flex items-center gap-3 cursor-pointer",
                                                    formData.is_supplier
                                                        ? "bg-primary/12 border-primary/50 text-primary shadow-xs"
                                                        : "bg-black/[0.02] dark:bg-white/[0.03] border-black/[0.08] dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:border-primary/35"
                                                )}
                                            >
                                                <div className={cn(
                                                    "w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                                                    formData.is_supplier ? "bg-primary text-white" : "bg-black/[0.05] dark:bg-white/[0.07] text-slate-500"
                                                )}>
                                                    <Building2 size={17} strokeWidth={2.4} />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-xs font-black uppercase tracking-tight">Nhà cung cấp</div>
                                                    <div className="text-[10px] font-medium opacity-75 truncate">Nhập hàng & đặt hàng</div>
                                                </div>
                                                <div className={cn(
                                                    "w-5 h-5 rounded-full flex items-center justify-center border shrink-0 transition-all",
                                                    formData.is_supplier ? "bg-primary border-primary text-white" : "border-black/20 dark:border-white/20"
                                                )}>
                                                    {formData.is_supplier && <Check size={12} strokeWidth={3} />}
                                                </div>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Partner Details */}
                                    <div className="space-y-3.5">
                                        <div>
                                            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                                                Tên đối tác <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary/70 pointer-events-none" size={16} />
                                                <input
                                                    ref={nameInputRef}
                                                    required
                                                    type="text"
                                                    className="w-full pl-10 pr-4 py-2.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl font-black text-sm text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:font-medium outline-none transition-all"
                                                    placeholder="Ví dụ: Nguyễn Văn A"
                                                    value={formData.name}
                                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                                    autoComplete="off"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3.5">
                                            <div>
                                                <div className="flex items-center justify-between mb-1.5">
                                                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Điện thoại</label>
                                                    {phoneDigits.length > 0 && (
                                                        <span className={cn(
                                                            "text-[9.5px] font-extrabold",
                                                            phoneDigits.length === 10 || phoneDigits.length === 11 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                                                        )}>
                                                            {phoneDigits.length === 10 || phoneDigits.length === 11 ? '✓ Hợp lệ' : `${phoneDigits.length}/10 số`}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="relative">
                                                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary/70 pointer-events-none" size={15} />
                                                    <input
                                                        type="text"
                                                        className="w-full pl-10 pr-3.5 py-2.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl font-bold text-xs text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:font-medium outline-none transition-all tabular-nums"
                                                        placeholder="Số điện thoại"
                                                        value={formData.phone || ''}
                                                        onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                                        autoComplete="off"
                                                    />
                                                </div>
                                            </div>

                                            <div>
                                                <div className="flex items-center justify-between mb-1.5">
                                                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Số CCCD</label>
                                                    {cccdDigits.length > 0 && (
                                                        <span className={cn(
                                                            "text-[9.5px] font-extrabold",
                                                            cccdDigits.length === 12 ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"
                                                        )}>
                                                            {cccdDigits.length === 12 ? '✓ 12 số' : `${cccdDigits.length}/12`}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="relative">
                                                    <CreditCard className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary/70 pointer-events-none" size={15} />
                                                    <input
                                                        type="text"
                                                        className="w-full pl-10 pr-3.5 py-2.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl font-bold text-xs text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:font-medium outline-none transition-all tabular-nums"
                                                        placeholder="Số thẻ căn cước"
                                                        value={formData.cccd || ''}
                                                        onChange={e => setFormData({ ...formData, cccd: e.target.value })}
                                                        autoComplete="off"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">Địa chỉ</label>
                                            <div className="relative">
                                                <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary/70 pointer-events-none" size={15} />
                                                <input
                                                    type="text"
                                                    className="w-full pl-10 pr-4 py-2.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl font-bold text-xs text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:font-medium outline-none transition-all"
                                                    placeholder="Ấp, xã, huyện hoặc địa chỉ giao hàng..."
                                                    value={formData.address || ''}
                                                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                                                    autoComplete="off"
                                                />
                                            </div>
                                        </div>

                                        {/* Smart Debt Panel */}
                                        <div className="grid grid-cols-2 gap-3.5 pt-1">
                                            <div className="p-3.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08]">
                                                <div className="flex items-center justify-between mb-1.5">
                                                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Công nợ ban đầu</label>
                                                    {currentInputOpening !== 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setFormData(prev => ({ ...prev, opening_balance: -currentInputOpening }))}
                                                            className="text-[9.5px] font-extrabold text-primary hover:underline cursor-pointer"
                                                            title="Đảo chiều công nợ (+ / -)"
                                                        >
                                                            Đổi dấu ±
                                                        </button>
                                                    )}
                                                </div>
                                                <div className="relative">
                                                    <input
                                                        type="text"
                                                        placeholder="0"
                                                        className="w-full px-3 py-2 pr-8 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/60 rounded-xl font-black text-sm text-primary outline-none tabular-nums transition-all"
                                                        value={openingDisplay}
                                                        onChange={e => handleOpeningChange(e.target.value)}
                                                        autoComplete="off"
                                                    />
                                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">đ</span>
                                                </div>
                                                <p className="text-[10px] text-slate-400 mt-1.5">Số dương: khách nợ • Số âm: mình nợ</p>
                                            </div>

                                            <div className="p-3.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08] flex flex-col justify-between">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Công nợ hiện tại</span>
                                                    <span className="inline-flex items-center gap-1 text-[9.5px] font-extrabold text-primary uppercase">
                                                        <Lock size={10} /> Tự tính
                                                    </span>
                                                </div>
                                                <div className={cn(
                                                    "text-xl font-black tabular-nums tracking-tight my-1",
                                                    realtimeDebt > 0
                                                        ? "text-rose-600 dark:text-rose-400"
                                                        : realtimeDebt < 0
                                                            ? "text-amber-600 dark:text-amber-400"
                                                            : "text-emerald-600 dark:text-emerald-400"
                                                )}>
                                                    {realtimeDebt > 0 ? '+' : ''}{formatNumber(realtimeDebt)} <span className="text-xs font-bold opacity-60">đ</span>
                                                </div>
                                                <span className={cn(
                                                    "text-[10px] font-extrabold uppercase",
                                                    realtimeDebt > 0 ? "text-rose-500" : realtimeDebt < 0 ? "text-amber-500" : "text-emerald-600 dark:text-emerald-400"
                                                )}>
                                                    {realtimeDebt > 0 ? 'Khách đang nợ' : realtimeDebt < 0 ? 'Cửa hàng đang nợ' : 'Không có công nợ'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Footer */}
                                <div className="py-4 px-6 bg-black/[0.02] dark:bg-white/[0.02] border-t border-black/[0.06] dark:border-white/[0.08] flex justify-end gap-2.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="px-5 py-2.5 rounded-xl bg-black/[0.05] dark:bg-white/[0.07] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] font-black text-xs uppercase tracking-wider text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                                    >
                                        Hủy bỏ
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isSaving || !hasRole}
                                        className="px-6 py-2.5 bg-primary hover:opacity-95 text-white rounded-xl font-black text-xs uppercase tracking-wider transition-all active:scale-[0.98] flex items-center justify-center gap-2 shadow-sm disabled:opacity-40 cursor-pointer"
                                    >
                                        <Save size={15} /> {isSaving ? 'Đang lưu...' : 'Lưu đối tác'}
                                    </button>
                                </div>
                            </form>
                        </m.div>
                    </m.div>
                )}
            </AnimatePresence>
            <AnimatePresence>
                {toast && (
                    <Toast
                        message={toast.message}
                        type={toast.type}
                        onClose={() => setToast(null)}
                    />
                )}
            </AnimatePresence>
        </Portal>
    );
}
