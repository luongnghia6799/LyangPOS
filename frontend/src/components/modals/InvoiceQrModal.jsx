import React, { useState, useEffect, useMemo, useRef } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { QRCodeCanvas } from 'qrcode.react';
import {
    X, QrCode, Copy, Check, Landmark, CheckCircle2, Camera, AlertCircle, Loader2
} from 'lucide-react';
import Portal from '../widgets/Portal';
import { formatCurrency, cn } from '../../lib/utils';
import {
    fetchBankSettings,
    hasConfiguredBankInfo,
    buildVietQrPayload,
    buildDefaultVietQrNote,
    formatBankAccountDisplay,
} from '../../lib/vietqr';
import { copyOrderImageToClipboard } from '../../lib/copyOrderImage';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

export default function InvoiceQrModal({
    isOpen,
    onClose,
    amount = 0,
    oldDebt = 0,
    orderId = null,
    partnerName = '',
    order = null,
    partner = null,
}) {
    const isGlassTheme = useGlassTheme();
    const rawGlass = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
    const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

    const [bankSettings, setBankSettings] = useState(null);
    const [loading, setLoading] = useState(true);
    const [includeOldDebt, setIncludeOldDebt] = useState(false);
    const [customNote, setCustomNote] = useState('');
    const [copiedStk, setCopiedStk] = useState(false);
    const [copyInvoiceState, setCopyInvoiceState] = useState('idle'); // 'idle' | 'copying' | 'copied' | 'error'
    const [paidNotification, setPaidNotification] = useState(null);
    const qrWrapRef = useRef(null);

    const hasOldDebt = Number(oldDebt) > 0;
    const baseAmount = Math.max(0, Math.round(Number(amount) || 0));
    const finalAmount = includeOldDebt && hasOldDebt
        ? baseAmount + Math.round(Number(oldDebt) || 0)
        : baseAmount;

    useEffect(() => {
        if (!isOpen) {
            setPaidNotification(null);
            return;
        }
        setIncludeOldDebt(false);
        const defaultNote = buildDefaultVietQrNote({
            partner: partner || order?.partner || null,
            partnerName: partnerName || order?.partner_name || '',
            orderId: orderId || order?.display_id || order?.id || null,
        });
        setCustomNote(defaultNote);
        setLoading(true);

        let cancelled = false;
        fetchBankSettings({ force: true })
            .then((bs) => {
                if (!cancelled) {
                    setBankSettings(bs);
                    setLoading(false);
                }
            })
            .catch(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [isOpen, orderId, partnerName]);

    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onClose?.();
            }
        };
        const onBankNotify = (e) => {
            const d = e?.detail;
            if (!d) return;
            const isIn = String(d.direction || 'IN').toUpperCase() !== 'OUT';
            if (isIn && Number(d.amount) > 0) {
                setPaidNotification(d);
            }
        };
        window.addEventListener('keydown', onKey);
        window.addEventListener('pos_bank_notify', onBankNotify);
        return () => {
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('pos_bank_notify', onBankNotify);
        };
    }, [isOpen, onClose]);

    const hasBank = hasConfiguredBankInfo(bankSettings);

    const qrPayload = useMemo(() => {
        if (!hasBank) return null;
        return buildVietQrPayload({
            bankName: bankSettings.shop_bank,
            accountNo: bankSettings.shop_bank_account,
            amount: finalAmount,
            addInfo: customNote,
        });
    }, [hasBank, bankSettings, finalAmount, customNote]);

    const handleCopyStk = async () => {
        if (!bankSettings?.shop_bank_account) return;
        try {
            await navigator.clipboard.writeText(bankSettings.shop_bank_account);
            setCopiedStk(true);
            setTimeout(() => setCopiedStk(false), 1800);
        } catch {}
    };

    const handleCopyInvoiceWithQr = async () => {
        if (copyInvoiceState === 'copying') return;
        setCopyInvoiceState('copying');
        try {
            const baseOrder = order || {
                id: orderId || 'TAM',
                display_id: orderId || 'TAM',
                date: new Date().toISOString(),
                partner_name: partnerName || partner?.name || 'Khách lẻ',
                partner_phone: partner?.phone || '',
                partner: partner || null,
                total_amount: baseAmount,
                amount_paid: 0,
                old_debt: includeOldDebt ? oldDebt : 0,
                payment_method: 'Transfer',
                type: 'Sale',
                note: customNote || '',
                details: [],
            };
            const orderForExport = {
                ...baseOrder,
                old_debt: includeOldDebt && hasOldDebt ? oldDebt : (baseOrder.old_debt ?? 0),
            };
            await copyOrderImageToClipboard(orderForExport, {
                partner: orderForExport.partner || partner,
                orderType: orderForExport.type || 'Sale',
                includeBankQr: true,
                bankSettings,
            });
            setCopyInvoiceState('copied');
            setTimeout(() => setCopyInvoiceState('idle'), 2400);
        } catch (err) {
            console.error('Copy invoice with QR failed:', err);
            setCopyInvoiceState('error');
            setTimeout(() => setCopyInvoiceState('idle'), 2400);
        }
    };

    const modalBackdropStyle = isGlassTheme
        ? {
            backgroundColor: isDarkDoc ? 'rgba(14, 20, 17, 0.96)' : 'rgba(255, 255, 255, 0.97)',
            ...(rawGlass.backgroundImage ? { backgroundImage: rawGlass.backgroundImage } : {}),
        }
        : null;

    return (
        <Portal zIndex={1250000}>
            <AnimatePresence>
                {isOpen && (
                    <m.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.14 }}
                        className="fixed inset-0 z-[1250000] flex items-center justify-center p-4 no-print"
                    >
                        <div
                            onClick={() => onClose?.()}
                            className="fixed inset-0 bg-slate-950/45 dark:bg-black/65"
                        />

                        <m.div
                            initial={{ opacity: 0, scale: 0.94, y: 12 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 8 }}
                            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                            className={cn(
                                'relative z-10 w-full max-w-[400px] rounded-[28px] border shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100',
                                !isGlassTheme && 'bg-[#fbf9f4] dark:bg-[#141816] border-black/10 dark:border-white/10'
                            )}
                            style={isGlassTheme ? { borderColor: rawGlass.borderColor || 'rgba(0,0,0,0.08)' } : undefined}
                        >
                            {modalBackdropStyle && (
                                <div
                                    aria-hidden="true"
                                    className="absolute inset-0 pointer-events-none z-0 rounded-[inherit]"
                                    style={modalBackdropStyle}
                                />
                            )}

                            {/* Header */}
                            <div className="relative z-10 px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center">
                                        <QrCode size={18} strokeWidth={2.4} />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-black uppercase tracking-tight leading-tight">
                                            Mã VietQR Thanh Toán
                                        </h3>
                                        <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                                            {orderId ? `Hóa đơn #${orderId}` : (partnerName || 'Khách quét chuyển khoản ngay')}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onClose?.()}
                                    className="w-8 h-8 rounded-xl bg-black/[0.04] dark:bg-white/[0.07] hover:bg-rose-500/15 text-slate-500 hover:text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
                                >
                                    <X size={16} strokeWidth={2.5} />
                                </button>
                            </div>

                            {/* Body */}
                            <div className="relative z-10 p-5 flex flex-col items-center gap-3.5">
                                {paidNotification && (
                                    <div className="w-full p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300">
                                        <CheckCircle2 size={20} className="shrink-0" />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-xs font-black uppercase">
                                                Đã nhận +{formatCurrency(paidNotification.amount)}!
                                            </p>
                                            <p className="text-[10.5px] font-semibold opacity-85 truncate">
                                                {paidNotification.bank_name} • {paidNotification.content}
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {loading ? (
                                    <div className="py-12 text-xs font-bold text-slate-400">
                                        Đang tạo mã VietQR...
                                    </div>
                                ) : !hasBank ? (
                                    <div className="py-8 px-4 text-center space-y-2">
                                        <AlertCircle size={32} className="mx-auto text-amber-500" />
                                        <p className="text-xs font-black text-slate-800 dark:text-white">
                                            Chưa cài đặt tài khoản ngân hàng
                                        </p>
                                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                            Vào <strong>Cài đặt → Cấu hình Chuyển Khoản &amp; QR Pay</strong> để chọn ngân hàng và nhập STK.
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        {/* Amount + optional old-debt toggle */}
                                        <div className="text-center space-y-1.5">
                                            <div className="text-3xl font-black tabular-nums tracking-tight text-primary dark:text-emerald-400 leading-none">
                                                {finalAmount > 0 ? formatCurrency(finalAmount) : 'Khách tự nhập số tiền'}
                                            </div>
                                            {hasOldDebt && (
                                                <div className="inline-flex bg-black/[0.045] dark:bg-white/[0.07] p-0.5 rounded-xl gap-0.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setIncludeOldDebt(false)}
                                                        className={cn(
                                                            'px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase transition-all cursor-pointer',
                                                            !includeOldDebt
                                                                ? 'bg-primary text-white shadow-xs'
                                                                : 'text-slate-500 dark:text-slate-400'
                                                        )}
                                                    >
                                                        Chỉ đơn này
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setIncludeOldDebt(true)}
                                                        className={cn(
                                                            'px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase transition-all cursor-pointer',
                                                            includeOldDebt
                                                                ? 'bg-primary text-white shadow-xs'
                                                                : 'text-slate-500 dark:text-slate-400'
                                                        )}
                                                    >
                                                        + Nợ cũ ({formatCurrency(oldDebt)})
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        {/* Crisp QR Frame */}
                                        <div
                                            ref={qrWrapRef}
                                            className="p-3.5 bg-white rounded-3xl border-2 border-primary/20 shadow-md"
                                        >
                                            {qrPayload ? (
                                                <QRCodeCanvas
                                                    value={qrPayload}
                                                    size={224}
                                                    level="M"
                                                    includeMargin={false}
                                                />
                                            ) : (
                                                <div className="w-[224px] h-[224px] flex items-center justify-center text-center text-xs font-semibold text-amber-600 p-4">
                                                    Chưa nhận diện được ngân hàng VietQR. Hãy chọn lại ngân hàng trong Cài đặt.
                                                </div>
                                            )}
                                        </div>

                                        {/* Bank Info Card */}
                                        <div className="w-full p-3 rounded-2xl bg-white/80 dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.08] space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-[10.5px] font-extrabold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                                    <Landmark size={12} className="text-primary" />
                                                    {bankSettings.shop_bank}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={handleCopyStk}
                                                    className="text-[10px] font-extrabold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                                                >
                                                    {copiedStk ? <Check size={11} /> : <Copy size={11} />}
                                                    {copiedStk ? 'Đã copy STK' : 'Copy STK'}
                                                </button>
                                            </div>
                                            <div className="text-base font-black font-mono tracking-wider text-slate-900 dark:text-white leading-tight">
                                                {formatBankAccountDisplay(bankSettings.shop_bank_account)}
                                            </div>
                                            {bankSettings.shop_bank_user && (
                                                <div className="text-[11px] font-extrabold uppercase text-slate-600 dark:text-slate-300">
                                                    {bankSettings.shop_bank_user}
                                                </div>
                                            )}
                                            <input
                                                type="text"
                                                value={customNote}
                                                onChange={(e) => setCustomNote(e.target.value)}
                                                placeholder="Để trống (app NH tự điền tên người chuyển)..."
                                                className="w-full mt-1 px-2.5 py-1.5 rounded-xl bg-black/[0.035] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-[11px] font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-primary"
                                            />
                                        </div>

                                        {/* Actions */}
                                        <div className="w-full flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={handleCopyInvoiceWithQr}
                                                disabled={!qrPayload || copyInvoiceState === 'copying'}
                                                className="flex-1 h-10 px-4 rounded-2xl bg-primary hover:brightness-110 active:scale-[0.98] text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-40"
                                            >
                                                {copyInvoiceState === 'copying' ? (
                                                    <Loader2 size={15} className="animate-spin" />
                                                ) : copyInvoiceState === 'copied' ? (
                                                    <Check size={15} strokeWidth={2.8} />
                                                ) : (
                                                    <Camera size={15} strokeWidth={2.3} />
                                                )}
                                                <span>
                                                    {copyInvoiceState === 'copying'
                                                        ? 'Đang tạo ảnh hóa đơn...'
                                                        : copyInvoiceState === 'copied'
                                                            ? 'Đã copy ảnh HĐ kèm QR!'
                                                            : copyInvoiceState === 'error'
                                                                ? 'Lỗi tạo ảnh, thử lại'
                                                                : 'Copy ảnh hóa đơn kèm QR'}
                                                </span>
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </m.div>
                    </m.div>
                )}
            </AnimatePresence>
        </Portal>
    );
}
