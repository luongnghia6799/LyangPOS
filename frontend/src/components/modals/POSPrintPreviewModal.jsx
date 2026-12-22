import React, { useState, useEffect } from 'react';
import { motion as m } from 'framer-motion';
import {
  Printer,
  ReceiptText,
  Package,
  FileText,
  History,
  Wallet,
  Coins,
  HandCoins,
  RotateCw,
  Minus,
  Plus,
  RotateCcw,
  Volume2,
  X
} from 'lucide-react';
import { cn } from '@/lib/utils';
import Portal from '@/components/widgets/Portal';
import PrintTemplate from '@/components/panels/PrintTemplate';
import { useCardGlassStyle, useGlassTheme } from '@/utils/cardGlassStyle';

const SALE_FINANCIAL_OPTIONS = [
  { id: 'showOldDebt', label: 'Hiển thị nợ cũ', icon: History },
  { id: 'showPayment', label: 'Hiển thị thanh toán', icon: Wallet },
  { id: 'showRemaining', label: 'Hiển thị còn lại', icon: Coins },
  { id: 'showCashGiven', label: 'Hiển thị khách đưa', icon: HandCoins },
  { id: 'showChange', label: 'Hiển thị tiền thối', icon: RotateCw },
];

const PURCHASE_FINANCIAL_OPTIONS = [
  { id: 'showOldDebt', label: 'Hiển thị nợ cũ', icon: Coins },
  { id: 'showPayment', label: 'Hiển thị thanh toán', icon: Wallet },
  { id: 'showRemaining', label: 'Hiển thị còn lại', icon: FileText },
];

function POSPrintPreviewModalInner({
  orderData,
  settings,
  invoiceType = 'Sale',
  mode = 'sale', // 'sale' | 'purchase'
  onChangeInvoiceType,
  printOptions = {
    showOldDebt: true,
    showPayment: true,
    showRemaining: true,
    showCashGiven: true,
    showChange: true
  },
  onTogglePrintOption,
  onConfirmPrint,
  onReadPacking,
  onClose,
  products = []
}) {
  const [zoomScale, setZoomScale] = useState(1);
  const { isDark } = useGlassTheme();
  const baseGlass = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const panelGlassStyle = {
    ...baseGlass,
    backgroundColor: baseGlass?.backgroundColor || (isDark ? 'rgba(14, 22, 16, 0.88)' : 'rgba(255, 255, 255, 0.88)'),
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    borderColor: baseGlass?.borderColor || (isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'),
  };

  const isPurchase = mode === 'purchase' || invoiceType === 'Purchase';
  const financialOptions = isPurchase ? PURCHASE_FINANCIAL_OPTIONS : SALE_FINANCIAL_OPTIONS;

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[1000] flex bg-slate-950/45 dark:bg-black/65 backdrop-blur-[4px] animate-in fade-in duration-150 font-sans overflow-hidden"
        style={{ contain: 'layout style' }}
        onClick={onClose}
      >
        {/* Left Floating Glass Settings Panel */}
        <m.div
          initial={{ x: -40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -40, opacity: 0, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
          transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.75 }}
          style={{ ...panelGlassStyle, willChange: 'transform, opacity', contain: 'layout paint style' }}
          className="m-3.5 w-[332px] shrink-0 h-[calc(100%-28px)] rounded-[28px] border shadow-2xl flex flex-col z-50 relative overflow-hidden transform-gpu text-slate-800 dark:text-slate-100"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                <Printer size={19} strokeWidth={2.3} />
              </div>
              <div className="min-w-0">
                <h3 className="text-[15px] font-black uppercase tracking-tight text-slate-900 dark:text-white leading-tight">
                  Thiết lập in
                </h3>
                <p className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mt-0.5 truncate">
                  Tùy chỉnh nội dung hiển thị
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-black/[0.04] hover:bg-black/[0.09] dark:bg-white/[0.06] dark:hover:bg-white/[0.14] text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="Đóng (Esc)"
            >
              <X size={16} strokeWidth={2.4} />
            </button>
          </div>

          {/* Body Options */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 no-scrollbar">
            {/* Document Type Selector */}
            {isPurchase ? (
              <div className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl bg-primary/12 dark:bg-primary/20 text-primary border border-primary/20 text-[11px] font-black uppercase tracking-wider">
                <FileText size={14} strokeWidth={2.4} />
                <span>Phiếu nhập hàng</span>
              </div>
            ) : (
              <div className="flex bg-black/[0.045] dark:bg-white/[0.06] p-1 rounded-2xl border border-black/[0.05] dark:border-white/[0.08] gap-1">
                <button
                  type="button"
                  onClick={() => onChangeInvoiceType?.('Sale')}
                  className={cn(
                    'flex-1 py-2.5 px-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                    invoiceType === 'Sale'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                  )}
                >
                  <ReceiptText size={14} className="shrink-0" strokeWidth={2.4} />
                  <span>Hóa đơn</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeInvoiceType?.('Delivery')}
                  className={cn(
                    'flex-1 py-2.5 px-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                    invoiceType === 'Delivery'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                  )}
                >
                  <Package size={14} className="shrink-0" strokeWidth={2.4} />
                  <span>Xuất kho</span>
                </button>
              </div>
            )}

            {!isPurchase && invoiceType === 'Delivery' ? (
              <div className="p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-2xl text-xs text-amber-800 dark:text-amber-300 font-semibold leading-relaxed">
                Phiếu xuất kho tự động ẩn đơn giá, thành tiền và toàn bộ thông tin công nợ thanh toán.
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 px-1">
                  <span className="text-[10.5px] font-black text-primary uppercase tracking-[0.14em] shrink-0">
                    Thông tin tài chính
                  </span>
                  <div className="h-[1px] flex-1 bg-primary/20" />
                </div>

                <div className="grid gap-2">
                  {financialOptions.map((item) => {
                    const IconComp = item.icon;
                    const isChecked = !!printOptions[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onTogglePrintOption?.(item.id)}
                        className={cn(
                          'w-full px-3 py-2.5 rounded-2xl flex items-center justify-between transition-all duration-150 border group cursor-pointer select-none active:scale-[0.985]',
                          isChecked
                            ? 'bg-white/75 dark:bg-white/[0.09] border-primary/25 dark:border-primary/35 shadow-xs'
                            : 'bg-black/[0.025] dark:bg-white/[0.03] border-transparent opacity-75 hover:opacity-100 hover:bg-black/[0.045] dark:hover:bg-white/[0.06]'
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={cn(
                              'w-9 h-9 rounded-xl flex items-center justify-center transition-colors shrink-0',
                              isChecked
                                ? 'bg-primary/12 dark:bg-primary/20 text-primary'
                                : 'bg-black/[0.05] dark:bg-white/[0.06] text-slate-400 dark:text-slate-500'
                            )}
                          >
                            <IconComp size={17} strokeWidth={2.3} />
                          </div>
                          <div className="flex flex-col items-start min-w-0">
                            <span
                              className={cn(
                                'text-[12.5px] font-bold tracking-tight truncate transition-colors',
                                isChecked
                                  ? 'text-slate-900 dark:text-white'
                                  : 'text-slate-600 dark:text-slate-400'
                              )}
                            >
                              {item.label}
                            </span>
                            <span
                              className={cn(
                                'text-[9.5px] font-extrabold uppercase tracking-wider',
                                isChecked
                                  ? 'text-primary'
                                  : 'text-slate-400 dark:text-slate-500'
                              )}
                            >
                              {isChecked ? 'Đang hiện' : 'Đang ẩn'}
                            </span>
                          </div>
                        </div>

                        {/* Theme-synced Toggle */}
                        <div
                          className={cn(
                            'w-10 h-5.5 rounded-full relative p-0.5 transition-colors duration-200 shrink-0',
                            isChecked ? 'bg-primary' : 'bg-slate-300/90 dark:bg-white/20'
                          )}
                        >
                          <div
                            className={cn(
                              'w-4.5 h-4.5 rounded-full bg-white shadow-sm transition-transform duration-200',
                              isChecked ? 'translate-x-[18px]' : 'translate-x-0'
                            )}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Footer Action Buttons */}
          <div className="p-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2">
            <button
              type="button"
              onClick={() => onConfirmPrint?.(isPurchase ? 'Purchase' : invoiceType)}
              className="group w-full py-3 bg-primary hover:brightness-110 active:scale-[0.98] text-white rounded-2xl font-black uppercase tracking-wider text-xs shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <Printer size={16} strokeWidth={2.4} className="group-hover:rotate-6 transition-transform" />
              <span>
                {!isPurchase && invoiceType === 'Delivery' ? 'Lưu & In Xuất Kho' : 'Lưu & In Ngay'}
              </span>
            </button>

            {onReadPacking && (
              <button
                type="button"
                onClick={onReadPacking}
                className="w-full py-2.5 bg-primary/10 hover:bg-primary/18 active:scale-[0.98] text-primary rounded-2xl font-extrabold uppercase tracking-wider text-xs border border-primary/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Volume2 size={15} strokeWidth={2.4} />
                <span>Đọc Soạn Hàng</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] active:scale-[0.98] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-2xl font-bold uppercase tracking-wider text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <X size={15} strokeWidth={2.4} />
              <span>Đóng nhanh</span>
            </button>
          </div>
        </m.div>

        {/* Print Preview Document Area + Centered Floating Glass Zoom Bar */}
        <div className="flex-1 h-full relative flex flex-col min-w-0">
          <div
            className="flex-1 h-full overflow-auto no-scrollbar py-10 pb-24 px-6 flex flex-col items-center cursor-zoom-out"
            onClick={onClose}
          >
            <m.div
              initial={{ scale: 0.94, opacity: 0, y: 14 }}
              animate={{ scale: zoomScale, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 12 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
              className="relative keep-white bg-white ring-1 ring-black/10 transform-gpu cursor-default origin-top shadow-2xl rounded-sm"
            >
              <PrintTemplate
                data={orderData}
                settings={settings}
                type={isPurchase ? 'Purchase' : (invoiceType || 'Sale')}
                isPreview={true}
                showOldDebt={printOptions.showOldDebt}
                showPayment={printOptions.showPayment}
                showRemaining={printOptions.showRemaining}
                showCashGiven={printOptions.showCashGiven}
                showChange={printOptions.showChange}
                products={products}
              />
            </m.div>
            <p className="mt-7 text-[10.5px] font-bold text-white/60 dark:text-white/40 uppercase tracking-[0.22em] font-sans select-none">
              {isPurchase
                ? 'Cuộn để xem toàn bộ phiếu • LyangPOS Studio'
                : 'Cuộn để xem toàn bộ hóa đơn • LyangPOS Studio'}
            </p>
          </div>

          {/* Floating Glass Zoom Bar — centered in the preview canvas */}
          <div
            style={panelGlassStyle}
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[2100] flex items-center gap-1.5 p-1.5 rounded-full border shadow-2xl select-none"
          >
            <button
              type="button"
              onClick={() => setZoomScale((s) => Math.max(0.5, Number((s - 0.1).toFixed(2))))}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-black/[0.045] dark:bg-white/[0.07] hover:bg-black/[0.09] dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer active:scale-95"
              title="Thu nhỏ"
            >
              <Minus size={15} strokeWidth={2.5} />
            </button>
            <div className="px-2.5 text-xs font-black text-slate-800 dark:text-white min-w-[52px] text-center tabular-nums">
              {Math.round(zoomScale * 100)}%
            </div>
            <button
              type="button"
              onClick={() => setZoomScale((s) => Math.min(2, Number((s + 0.1).toFixed(2))))}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-black/[0.045] dark:bg-white/[0.07] hover:bg-black/[0.09] dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer active:scale-95"
              title="Phóng to"
            >
              <Plus size={15} strokeWidth={2.5} />
            </button>
            <div className="w-[1px] h-4 bg-black/10 dark:bg-white/15 mx-0.5" />
            <button
              type="button"
              onClick={() => setZoomScale(1)}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-primary/12 dark:bg-primary/20 hover:bg-primary/22 text-primary transition-colors cursor-pointer active:scale-95"
              title="Đặt lại 100%"
            >
              <RotateCcw size={14} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}

/**
 * High-performance POS & Purchase Print Preview Modal
 */
const POSPrintPreviewModal = React.memo(function POSPrintPreviewModal(props) {
  if (!props.isOpen || !props.orderData) return null;
  return <POSPrintPreviewModalInner {...props} />;
});

export default POSPrintPreviewModal;
