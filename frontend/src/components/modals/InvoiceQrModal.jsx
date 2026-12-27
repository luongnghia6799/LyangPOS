import React, { useState, useEffect, useMemo, useRef } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { QRCodeCanvas } from 'qrcode.react';
import {
    X, QrCode, Copy, Check, Landmark, CheckCircle2, Camera, AlertCircle
} from 'lucide-react';
import Portal from '../widgets/Portal';
import { formatCurrency, cn } from '../../lib/utils';
import {
    fetchBankSettings,
    hasConfiguredBankInfo,
    buildVietQrPayload,
    formatBankAccountDisplay,
    sanitizeVietQrNote,
} from '../../lib/vietqr';
import { openZaloDesktop } from '../../lib/copyOrderImage';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

export default function InvoiceQrModal({
    isOpen,
    onClose,
    amount = 0,
    oldDebt = 0,
    orderId = null,
    partnerName = '',
}) {
    const isGlassTheme = useGlassTheme();
    const rawGlass = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
    const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

    const [bankSettings, setBankSettings] = useState(null);
    const [loading, setLoading] = useState(true);
    const [includeOldDebt, setIncludeOldDebt] = useState(false);
    const [customNote, setCustomNote] = useState('');
    const [copiedStk, setCopiedStk] = useState(false);
    const [copiedQr, setCopiedQr] = useState(false);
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
        const defaultNote = orderId ? `TT HD ${orderId}` : 'TT HOA DON';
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

    const handleCopyQrImage = async () => {
        const srcCanvas = qrWrapRef.current?.querySelector('canvas');
        if (!srcCanvas) return;

        // Compose a neat standalone card PNG with QR + Bank + STK + Amount
        const W = 440;
        const H = 560;
        const SCALE = 2;
        const c = document.createElement('canvas');
        c.width = W * SCALE;
        c.height = H * SCALE;
        const ctx = c.getContext('2d');
        ctx.scale(SCALE, SCALE);

        const font = '"Be Vietnam Pro", "Segoe UI", system-ui, sans-serif';

        // Background
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, '#eef5ec');
        grad.addColorStop(1, '#f8f6ef');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // White card
        const pad = 22;
        const cw = W - pad * 2;
        const ch = H - pad * 2;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(pad, pad, cw, ch, 22);
        ctx.fill();
        ctx.strokeStyle = 'rgba(45, 80, 22, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Top badge
        ctx.fillStyle = '#2d5016';
        ctx.font = `800 11px ${font}`;
        ctx.fillText('QUÉT MÃ VIETQR • CHUYỂN KHOẢN NHANH', W / 2, pad + 26);

        // Big Amount
        ctx.fillStyle = '#0f172a';
        ctx.font = `900 28px ${font}`;
        ctx.fillText(finalAmount > 0 ? formatCurrency(finalAmount) : 'Chuyển khoản', W / 2, pad + 60);

        // QR box
        const qrSize = 248;
        const qrX = (W - qrSize) / 2;
        const qrY = pad + 88;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 16);
        ctx.fill();
        ctx.strokeStyle = 'rgba(45, 80, 22, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(srcCanvas, qrX, qrY, qrSize, qrSize);

        // Bank & STK
        const infoY = qrY + qrSize + 34;
        ctx.fillStyle = '#64748b';
        ctx.font = `800 12px ${font}`;
        ctx.fillText(String(bankSettings?.shop_bank || '').toUpperCase(), W / 2, infoY);

        ctx.fillStyle = '#0f172a';
        ctx.font = `900 21px ${font}`;
        ctx.fillText(formatBankAccountDisplay(bankSettings?.shop_bank_account || ''), W / 2, infoY + 26);

        if (bankSettings?.shop_bank_user) {
            ctx.fillStyle = '#334155';
            ctx.font = `800 13px ${font}`;
            ctx.fillText(String(bankSettings.shop_bank_user).toUpperCase(), W / 2, infoY + 52);
        }

        if (customNote) {
            ctx.fillStyle = '#64748b';
            ctx.font = `600 11.5px ${font}`;
            ctx.fillText(`Nội dung: ${sanitizeVietQrNote(customNote, 40)}`, W / 2, infoY + 76);
        }

        const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
        if (!blob) return;

        try {
            if (navigator.clipboard && window.ClipboardItem) {
                await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
                setCopiedQr(true);
                setTimeout(() => openZaloDesktop(), 120);
                setTimeout(() => setCopiedQr(false), 2400);
                return;
            }
        } catch {}

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `vietqr-${orderId || 'hoadon'}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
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
                                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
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
                                                placeholder="Nội dung chuyển khoản..."
                                                className="w-full mt-1 px-2.5 py-1.5 rounded-xl bg-black/[0.035] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-[11px] font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-primary"
                                            />
                                        </div>

                                        {/* Actions */}
                                        <div className="w-full flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={handleCopyQrImage}
                                                disabled={!qrPayload}
                                                className="flex-1 h-10 px-4 rounded-2xl bg-primary hover:brightness-110 active:scale-[0.98] text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-40"
                                            >
                                                {copiedQr ? <Check size={15} strokeWidth={2.8} /> : <Camera size={15} strokeWidth={2.3} />}
                                                <span>{copiedQr ? 'Đã copy QR!' : 'Copy ảnh QR gửi Zalo'}</span>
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
