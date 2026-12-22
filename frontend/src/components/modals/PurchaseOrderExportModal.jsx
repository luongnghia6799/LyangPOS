import React, { useRef, useState, useEffect } from 'react';
import { m } from 'framer-motion';
import { X, Image as ImageIcon, FileText, Copy, Check, Printer, Sparkles, Package } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { cn, normalizeUOM, formatDate, formatNumber } from '../../lib/utils';
import { saveOrOpenFile } from '../../utils/downloadHelper';
import { renderPurchaseOrderCanvas, openZaloDesktop } from '../../lib/copyOrderImage';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';
import Portal from '../widgets/Portal';
import { BACKDROP_MOTION, MODAL_CARD_MOTION, BACKDROP_STYLE, MODAL_CARD_STYLE } from '../../lib/modalMotion';

export default function PurchaseOrderExportModal({
    isOpen,
    onClose,
    cart = [],
    partner = null,
    note = '',
    settings = {}
}) {
    const slipRef = useRef(null);
    const [isExporting, setIsExporting] = useState(false);
    const [exportStatus, setExportStatus] = useState('');
    const [copied, setCopied] = useState(false);

    const isGlassTheme = useGlassTheme();
    const rawModalGlassStyle = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
    const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const modalBackdropLayerStyle = isGlassTheme
        ? {
            backgroundColor: isDarkDoc ? 'rgba(14, 20, 17, 0.96)' : 'rgba(255, 255, 255, 0.96)',
            ...(rawModalGlassStyle.backgroundImage ? { backgroundImage: rawModalGlassStyle.backgroundImage } : {}),
            contain: 'strict',
        }
        : null;
    const modalBorderStyle = isGlassTheme
        ? {
            borderColor: rawModalGlassStyle.borderColor || (isDarkDoc ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'),
        }
        : {};

    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onClose?.();
            }
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const shopName = settings.shop_name || 'CỬA HÀNG VẬT TƯ';
    const shopAddress = settings.shop_address || '';
    const shopPhone = settings.shop_phone || '';
    const shopSubText = [shopAddress, shopPhone ? `Hotline: ${shopPhone}` : ''].filter(Boolean).join('  •  ');

    const currentDateStr = formatDate(new Date(), 'DD/MM/YYYY HH:mm');
    const partnerName = partner ? partner.name : 'Nhà cung cấp';
    const partnerPhone = partner ? partner.phone : '';
    const partnerAddress = partner ? partner.address : '';
    const partnerContactText = [
        partnerPhone ? `SĐT: ${partnerPhone}` : '',
        partnerAddress ? `ĐC: ${partnerAddress}` : ''
    ].filter(Boolean).join('  •  ');

    const totalQty = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const totalLines = cart.length;

    // Helper to generate crisp HiDPI Canvas 2D using the app's exact active font & palette
    const generateCanvas = async () => {
        return await renderPurchaseOrderCanvas({
            cart,
            partner,
            note,
            settings,
            currentDateStr
        });
    };

    // 1. Export as PNG Image
    const handleDownloadImage = async () => {
        try {
            setIsExporting(true);
            setExportStatus('Đang tạo hình ảnh...');
            const canvas = await generateCanvas();
            if (!canvas) throw new Error('Không tạo được canvas');

            const fileName = `phieu_dat_hang_${(partner?.name || 'NCC').replace(/\s+/g, '_')}_${new Date().getTime()}.png`;

            canvas.toBlob(async (blob) => {
                try {
                    if (blob) {
                        await saveOrOpenFile(blob, fileName);
                    } else {
                        const dataUrl = canvas.toDataURL('image/png');
                        await saveOrOpenFile(dataUrl, fileName);
                    }
                    setExportStatus('Đã tải ảnh thành công!');
                    setTimeout(() => setExportStatus(''), 3000);
                } catch (e) {
                    console.error('Save file error:', e);
                    const dataUrl = canvas.toDataURL('image/png');
                    const link = document.createElement('a');
                    link.href = dataUrl;
                    link.download = fileName;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                } finally {
                    setIsExporting(false);
                }
            }, 'image/png');
        } catch (err) {
            console.error('Error downloading image:', err);
            setIsExporting(false);
            setExportStatus('Lỗi xuất ảnh!');
            alert('Không thể tạo file ảnh: ' + err.message);
        }
    };

    // 2. Copy Image to Clipboard (Direct paste into Zalo / Chat)
    const handleCopyImage = async () => {
        try {
            setIsExporting(true);
            setExportStatus('Đang sao chép hình ảnh...');
            const canvas = await generateCanvas();
            if (!canvas) return;

            canvas.toBlob(async (blob) => {
                try {
                    if (blob && navigator.clipboard && window.ClipboardItem) {
                        await navigator.clipboard.write([
                            new ClipboardItem({ 'image/png': blob })
                        ]);
                        setCopied(true);
                        setExportStatus('Đã copy ảnh & đang mở Zalo! Dán (Ctrl+V) để gửi ngay.');
                        setTimeout(() => { openZaloDesktop(); }, 120);
                        setTimeout(() => setCopied(false), 3000);
                        setTimeout(() => setExportStatus(''), 4000);
                    } else {
                        setExportStatus('Không hỗ trợ copy trực tiếp, đang tải ảnh...');
                        await handleDownloadImage();
                    }
                } catch (e) {
                    console.warn('Clipboard write error, falling back to download:', e);
                    await handleDownloadImage();
                } finally {
                    setIsExporting(false);
                }
            }, 'image/png');
        } catch (err) {
            console.error('Error copying image:', err);
            setIsExporting(false);
            setExportStatus('Không thể copy, đang chuyển sang tải ảnh...');
            await handleDownloadImage();
        }
    };

    // 3. Export as PDF
    const handleDownloadPDF = async () => {
        try {
            setIsExporting(true);
            setExportStatus('Đang tạo file PDF...');
            const canvas = await generateCanvas();
            if (!canvas) return;

            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'a4'
            });

            const imgWidth = 190;
            const pageHeight = 295;
            const imgHeight = (canvas.height * imgWidth) / canvas.width;
            let heightLeft = imgHeight;
            let position = 10;

            pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;

            while (heightLeft >= 0) {
                position = heightLeft - imgHeight;
                pdf.addPage();
                pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
                heightLeft -= pageHeight;
            }

            const fileName = `phieu_dat_hang_${(partner?.name || 'NCC').replace(/\s+/g, '_')}_${new Date().getTime()}.pdf`;
            const pdfBlob = pdf.output('blob');
            await saveOrOpenFile(pdfBlob, fileName);
            setExportStatus('Đã tải file PDF thành công!');
            setTimeout(() => setExportStatus(''), 3000);
        } catch (err) {
            console.error('Error downloading PDF:', err);
            alert('Không thể tạo file PDF: ' + err.message);
        } finally {
            setIsExporting(false);
        }
    };

    // 4. Quick Print (prints the exact HiDPI rendered slip for 1:1 visual fidelity)
    const handleQuickPrint = async () => {
        try {
            setIsExporting(true);
            const canvas = await generateCanvas();
            if (!canvas) return;
            const imgData = canvas.toDataURL('image/png');
            const printWindow = window.open('', '_blank');
            if (!printWindow) return;

            printWindow.document.write(`
                <html>
                    <head>
                        <title>Phiếu Đặt Hàng</title>
                        <style>
                            @page { size: A4 portrait; margin: 8mm; }
                            body { margin: 0; padding: 0; background: #fff; display: flex; justify-content: center; }
                            img { width: 100%; max-width: 194mm; height: auto; display: block; }
                        </style>
                    </head>
                    <body>
                        <img src="${imgData}" onload="window.print(); setTimeout(() => window.close(), 300);" />
                    </body>
                </html>
            `);
            printWindow.document.close();
            printWindow.focus();
        } catch (err) {
            console.error('Quick print error:', err);
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <Portal zIndex={600000}>
            <div className="fixed inset-0 z-[600000] flex items-center justify-center p-3 md:p-6 select-none" style={{ contain: 'layout style' }}>
                <m.div
                    {...BACKDROP_MOTION}
                    onClick={onClose}
                    className="fixed inset-0 bg-slate-950/40 dark:bg-black/62 transform-gpu"
                    style={BACKDROP_STYLE}
                />
                <m.div
                    {...MODAL_CARD_MOTION}
                    className={cn(
                        "relative z-10 w-full max-w-4xl rounded-[28px] border shadow-[0_28px_80px_-18px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col max-h-[92vh] text-slate-900 dark:text-slate-100 transform-gpu",
                        !isGlassTheme && "bg-[#fbf9f4] dark:bg-[#141816] border-black/10 dark:border-white/10"
                    )}
                    style={{ ...MODAL_CARD_STYLE, ...modalBorderStyle }}
                >
                    {modalBackdropLayerStyle && (
                        <div
                            aria-hidden="true"
                            className="absolute inset-0 pointer-events-none z-0 rounded-[inherit]"
                            style={modalBackdropLayerStyle}
                        />
                    )}

                    {/* Header */}
                    <div className="relative z-10 flex items-center justify-between px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                                <Package size={20} strokeWidth={2.4} />
                            </div>
                            <div>
                                <h3 className="text-[15px] font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                                    Xuất Phiếu Đặt Hàng NCC
                                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                                        Không lưu đơn
                                    </span>
                                </h3>
                                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                                    Chỉ bao gồm Tên sản phẩm, Số lượng & Quy cách (Ẩn giá tiền và công nợ)
                                </p>
                            </div>
                        </div>

                        <button
                            onClick={onClose}
                            className="w-8 h-8 flex items-center justify-center rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-slate-500 dark:text-slate-300 hover:text-rose-500 hover:bg-rose-500/15 transition-colors active:scale-95 cursor-pointer"
                        >
                            <X size={16} strokeWidth={2.5} />
                        </button>
                    </div>

                    {/* Body: Live Preview Area (1:1 visual match with Canvas PNG) */}
                    <div className="relative z-10 flex-1 overflow-y-auto p-4 md:p-6 bg-black/[0.03] dark:bg-black/30 flex justify-center items-start custom-scrollbar">
                        <div
                            ref={slipRef}
                            data-po-slip="true"
                            className="w-full max-w-[700px] rounded-2xl shadow-xl border border-black/[0.08] overflow-hidden text-slate-900"
                            style={{ backgroundColor: 'var(--bg-color, #faf8f3)' }}
                        >
                            {/* Top Accent Gradient Bar */}
                            <div
                                className="h-[5px] w-full"
                                style={{ background: 'linear-gradient(90deg, var(--primary-color, #2d5016), var(--leaf-green, #4a7c59))' }}
                            />

                            <div className="p-5 md:p-6 space-y-3.5">
                                {/* Shop Header Card */}
                                <div className="bg-white rounded-2xl border border-slate-900/[0.08] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.04)] p-4 flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-2xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                                            <Package size={20} strokeWidth={2.3} />
                                        </div>
                                        <div className="min-w-0">
                                            <h4 className="text-[15px] font-black uppercase text-slate-900 tracking-tight truncate">
                                                {shopName}
                                            </h4>
                                            {shopSubText && (
                                                <p className="text-[11px] font-semibold text-slate-500 mt-0.5 leading-snug">
                                                    {shopSubText}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <span className="inline-block px-2.5 py-1 rounded-full bg-primary/12 text-primary text-[10px] font-extrabold uppercase tracking-wider">
                                            PHIẾU ĐẶT HÀNG NCC
                                        </span>
                                        <p className="text-[11px] font-semibold text-slate-500 mt-1 tabular-nums">
                                            Ngày: {currentDateStr}
                                        </p>
                                    </div>
                                </div>

                                {/* Partner Info Card */}
                                <div className="bg-white rounded-2xl border border-slate-900/[0.08] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.04)] p-4 flex items-stretch gap-3.5">
                                    <div className="w-1 rounded-full bg-primary shrink-0 my-0.5" />
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400">
                                                Kính gửi nhà cung cấp
                                            </span>
                                            <span className="text-[10.5px] font-semibold italic text-slate-400">
                                                Đặt theo số lượng & quy cách
                                            </span>
                                        </div>
                                        <div className="text-[15px] font-black uppercase text-primary mt-1 leading-tight">
                                            {partnerName}
                                        </div>
                                        {partnerContactText && (
                                            <p className="text-[11.5px] font-semibold text-slate-600 mt-1 leading-snug">
                                                {partnerContactText}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Optional Note */}
                                {note && String(note).trim() && (
                                    <div className="px-4 py-2.5 bg-amber-500/10 rounded-2xl border border-amber-500/25 text-amber-900 text-xs font-semibold italic">
                                        <strong className="font-black not-italic uppercase tracking-wide mr-1.5">Ghi chú đặt hàng:</strong>
                                        {note}
                                    </div>
                                )}

                                {/* Products Table */}
                                <div className="bg-white rounded-2xl border border-slate-900/[0.08] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.04)] overflow-hidden">
                                    <table className="w-full border-collapse text-xs">
                                        <thead>
                                            <tr className="bg-primary/[0.06] border-b border-slate-900/[0.07] text-[9.5px] font-extrabold uppercase text-slate-500 tracking-wider">
                                                <th className="py-2.5 px-2.5 text-center w-10">#</th>
                                                <th className="py-2.5 px-3 text-left">Tên sản phẩm / Hoạt chất</th>
                                                <th className="py-2.5 px-2.5 text-center w-32">Quy cách</th>
                                                <th className="py-2.5 px-2 text-center w-16">ĐVT</th>
                                                <th className="py-2.5 px-3 text-center w-24">Số lượng</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-900/[0.055]">
                                            {cart.length === 0 ? (
                                                <tr>
                                                    <td colSpan={5} className="py-8 text-center text-slate-400 italic">
                                                        Chưa có sản phẩm nào trong giỏ hàng
                                                    </td>
                                                </tr>
                                            ) : (
                                                cart.map((item, idx) => {
                                                    const prodName = item.product_name || item.name || 'Sản phẩm';
                                                    const unit = normalizeUOM(item.unit || 'Cái');
                                                    const secUnit = item.secondary_unit;
                                                    const mult = item.multiplier || 1;
                                                    const secQty = item.secondary_qty;

                                                    let specText = '—';
                                                    if (secUnit && mult > 1) {
                                                        specText = `${formatNumber(secQty || (item.quantity / mult))} ${normalizeUOM(secUnit)} (x${mult})`;
                                                    }

                                                    return (
                                                        <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-900/[0.012]' : 'bg-white'}>
                                                            <td className="py-2.5 px-2.5 text-center font-bold text-slate-400 text-[11px] tabular-nums">
                                                                {idx + 1}
                                                            </td>
                                                            <td className="py-2.5 px-3 text-left">
                                                                <div className="font-extrabold text-slate-900 leading-snug">
                                                                    {prodName}
                                                                </div>
                                                                {item.active_ingredient && (
                                                                    <div className="text-[11px] text-slate-500 font-medium italic mt-0.5">
                                                                        {item.active_ingredient}
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td className="py-2.5 px-2.5 text-center font-semibold text-slate-600 text-[11.5px] whitespace-nowrap">
                                                                {specText === '—' ? <span className="text-slate-300">—</span> : specText}
                                                            </td>
                                                            <td className="py-2.5 px-2 text-center">
                                                                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-lg bg-slate-900/[0.045] text-slate-700 font-extrabold text-[10.5px] uppercase">
                                                                    {unit}
                                                                </span>
                                                            </td>
                                                            <td className="py-2.5 px-3 text-center">
                                                                <span className="inline-flex items-center justify-center min-w-[38px] px-2.5 py-0.5 rounded-lg bg-primary/12 text-primary font-black text-[13.5px] tabular-nums">
                                                                    {formatNumber(item.quantity)}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Executive Summary Hero Card */}
                                <div className="p-4 px-5 rounded-[20px] bg-gradient-to-br from-primary/[0.13] via-white to-white border border-primary/25 shadow-[0_8px_24px_-12px_rgba(var(--primary-rgb,45,80,22),0.2)] flex items-center justify-between gap-4">
                                    <div className="flex items-center gap-3.5 min-w-0">
                                        <div className="w-10 h-10 rounded-2xl bg-primary text-white flex items-center justify-center shrink-0">
                                            <Package size={19} strokeWidth={2.3} />
                                        </div>
                                        <div className="min-w-0">
                                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-primary block leading-none">
                                                Tổng cộng số lượng đặt hàng
                                            </span>
                                            <span className="text-[13px] font-extrabold text-slate-700 block mt-1">
                                                {totalLines} mặt hàng trong đơn đặt
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2.5 shrink-0">
                                        <span className="text-2xl font-black text-slate-900 tabular-nums leading-none">
                                            {formatNumber(totalQty)}
                                        </span>
                                        <span className="px-2.5 py-1 rounded-full bg-primary/12 text-primary text-[10px] font-extrabold uppercase tracking-wider">
                                            Số lượng
                                        </span>
                                    </div>
                                </div>

                                {/* Subtle Footer */}
                                <div className="text-center text-[10px] font-semibold text-slate-400 pt-0.5">
                                    LyangPOS • Phiếu đặt hàng nhà cung cấp • {currentDateStr}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="relative z-10 p-4 px-6 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 shrink-0">
                        <div className="flex items-center gap-2">
                            {exportStatus && (
                                <span className="text-xs font-extrabold text-primary flex items-center gap-1.5 animate-pulse">
                                    <Sparkles size={14} />
                                    {exportStatus}
                                </span>
                            )}
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                            {/* Copy Image Button */}
                            <m.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                disabled={cart.length === 0 || isExporting}
                                onClick={handleCopyImage}
                                className="px-4 py-2.5 rounded-2xl bg-primary hover:opacity-95 text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-md disabled:opacity-40 transition-all cursor-pointer"
                                title="Copy ảnh để dán (Ctrl+V) trực tiếp vào Zalo / Messenger"
                            >
                                {copied ? <Check size={16} strokeWidth={3} /> : <Copy size={16} strokeWidth={2.5} />}
                                <span>{copied ? 'ĐÃ COPY ẢNH' : 'COPY ẢNH GỬI ZALO'}</span>
                            </m.button>

                            {/* Download PNG Button */}
                            <m.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                disabled={cart.length === 0 || isExporting}
                                onClick={handleDownloadImage}
                                className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-md shadow-emerald-600/20 disabled:opacity-40 transition-all cursor-pointer"
                            >
                                <ImageIcon size={16} strokeWidth={2.5} />
                                <span>TẢI ẢNH (PNG)</span>
                            </m.button>

                            {/* Download PDF Button */}
                            <m.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                disabled={cart.length === 0 || isExporting}
                                onClick={handleDownloadPDF}
                                className="px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-md shadow-blue-600/20 disabled:opacity-40 transition-all cursor-pointer"
                            >
                                <FileText size={16} strokeWidth={2.5} />
                                <span>TẢI PDF</span>
                            </m.button>

                            {/* Quick Print Button */}
                            <m.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                disabled={cart.length === 0 || isExporting}
                                onClick={handleQuickPrint}
                                className="px-3.5 py-2.5 rounded-2xl bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-200 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
                                title="In nhanh phiếu đặt hàng"
                            >
                                <Printer size={16} strokeWidth={2} />
                                <span>IN PHIẾU</span>
                            </m.button>
                        </div>
                    </div>
                </m.div>
            </div>
        </Portal>
    );
}
