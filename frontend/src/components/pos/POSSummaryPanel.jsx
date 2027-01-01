import React from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import {
  Wallet,
  Coins,
  Banknote,
  CreditCard,
  Sparkles,
  ArrowRight,
  Pause,
  Save,
  Printer,
  ChevronLeft,
  ChevronRight,
  Truck,
  BookOpen,
  ReceiptText,
  ArrowLeftRight,
  HandCoins,
  RotateCw,
  Leaf,
  Users,
  Phone,
  MapPin,
  Package,
  History,
  Activity,
  ShoppingBag,
  QrCode
} from 'lucide-react';
import InvoiceQrModal from '@/components/modals/InvoiceQrModal';
import { cn, formatNumber, formatCurrency, formatDate } from '@/lib/utils';
import MarqueeText from '@/components/widgets/MarqueeText';
import DynamicIcon from '@/components/widgets/DynamicIcon';
import CustomSelect from '@/components/forms/CustomSelect';
import { getBubbleComputedStyle, getButtonComputedStyle, getBubbleBadgeStyle, getBadgeComputedStyle } from '@/components/modals/CartColorCustomizerModal';
import { checkIsAdmin } from '../../lib/auth';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';
import AnimatedNumber from '@/components/widgets/AnimatedNumber';

/**
 * POSSummaryPanel - Standalone High-Performance Summary & Payment Sidebar / Bottom Panel
 */
const POSSummaryPanel = React.memo(function POSSummaryPanel({
  mode = 'sidebar', // 'sidebar' | 'bottom'
  orderId = null,
  isSidebarExpanded = true,
  onToggleSidebar,
  bottomHeight = 105,
  onBottomHeightResize,
  onResetBottomHeight,
  isResizingBottom = false,

  // Partner info
  partner,
  partnerDebt = 0,
  debtBeforeOrder = 0,
  debtAfterOrder = 0,
  onOpenPartnerHistory,
  onFocusPartnerSearch,

  hasFertilizer = false,
  fertilizerItems = [],
  onOpenDeliveryReminder,

  // Remote Inspect / Multi-terminal
  isRemoteInspect = false,
  remoteState = null,
  activeTerminalId = null,
  onRemoteAction,

  // Cart Data & Pricing
  cart = [],
  totalAmount = 0,
  isProfitRevealed = false,
  isAdmin: propIsAdmin,
  orderProfit = 0,
  onMouseDownProfit,
  onMouseUpProfit,

  // Payment State
  paymentMethod = 'Cash',
  onSelectPaymentMethod,
  amountPaid = 0,
  onChangeAmountPaid,
  cashGiven = 0,
  onChangeCashGiven,
  cashGivenInputRef,
  selectedBankId,
  onChangeBankId,
  bankList = [],

  // Shipping Info
  shippingActive = false,
  onToggleShipping,
  shippingAddress = '',
  onChangeShippingAddress,
  shippingPhone = '',
  onChangeShippingPhone,
  shippingCount = 0,
  onOpenShippingPanel,

  // Order Note
  orderNote = '',
  onChangeOrderNote,

  // Quick Actions & Modals
  onOpenQuickDebt,
  onOpenQuickVoucher,
  onHoldOrder,
  onSaveOrder,
  onSaveAndPrintOrder,
  isSaving = false,

  // Prev / Next Order
  onNavigateOrder,
  historyOrderIndex = 0,

  // Theme & Styling
  cartColorConfig,
  onToggleTheme,

  // Partner popout
  partnerPopoutOpen = false,
  onTogglePartnerPopout,
  partnerPopoutRef,
  partnerPopoutType = 'debt',
  onChangePartnerPopoutType,
  isPartnerHistoryLoading = false,
  lastDebtTx = null,
  lastCashTx = null,
  onSelectHistoryTx,
  topRailContent = null
}) {
  const isBottom = mode === 'bottom';
  const [showQrModal, setShowQrModal] = React.useState(false);
  const isGlassTheme = useGlassTheme();
  const panelGlassStyle = useCardGlassStyle();
  const buttonGlassStyle = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false, disableBlur: true });

  // Derived variables for display
  const effectiveTotal = isRemoteInspect
    ? remoteState?.total_amount || (remoteState?.cart || []).reduce((acc, it) => acc + (Number(it.price || it.sale_price) || 0) * (Number(it.quantity) || 1), 0)
    : totalAmount;

  const isAdmin = propIsAdmin !== undefined ? propIsAdmin : (() => {
    try {
      const u = JSON.parse(sessionStorage.getItem('user') || '{}');
      return checkIsAdmin(u?.role);
    } catch (e) {
      return false;
    }
  })();

  const effectivePartner = isRemoteInspect ? remoteState?.partner : partner;
  const effectivePartnerName = isRemoteInspect
    ? remoteState?.partner_name || effectivePartner?.name || "Khách máy trạm"
    : partner ? partner.name : "Khách bán lẻ";

  const effectiveDebt = effectivePartner?.debt_balance || 0;
  const effectivePayMethod = isRemoteInspect ? remoteState?.payment_method || "Cash" : paymentMethod;
  const effectiveCartLength = isRemoteInspect ? (remoteState?.cart || []).length : cart.length;
  const effectiveAmountPaid = isRemoteInspect ? (effectivePayMethod === "Cash" ? effectiveTotal : remoteState?.amount_paid || 0) : amountPaid;
  const effectiveCashGiven = isRemoteInspect ? remoteState?.cash_given || 0 : cashGiven;
  const effectiveDebtBefore = isRemoteInspect ? effectiveDebt : debtBeforeOrder;
  const effectiveDebtAfter = isRemoteInspect
    ? (effectivePayMethod === "Debt" ? effectiveDebtBefore + (effectiveTotal >= 0 ? effectiveTotal - effectiveAmountPaid : effectiveTotal + effectiveAmountPaid) : effectiveDebtBefore)
    : debtAfterOrder;

  // ==========================================
  // RENDER BOTTOM BAR MODE
  // ==========================================
  if (isBottom) {
    return (
      <div
        style={{
          minHeight: `${bottomHeight}px`,
          height: `${bottomHeight}px`
        }}
        className={cn(
          "relative mt-1 p-1 px-1.5 rounded-2xl shrink-0 no-print flex flex-col justify-center overflow-visible transition-[height] duration-75 bg-transparent border-0 shadow-none",
          isResizingBottom && "select-none"
        )}
      >
        {/* Resize Handle */}
        <div
          onMouseDown={onBottomHeightResize}
          onDoubleClick={onResetBottomHeight}
          className="absolute -top-1.5 left-0 right-0 h-3 cursor-row-resize flex items-center justify-center group/resize-bar z-30 select-none"
          title="Kéo lên/xuống để chỉnh chiều cao (Nhấp đúp để đặt lại mặc định)"
        >
          <div
            className={cn(
              "w-16 h-1 rounded-full transition-all shadow-sm",
              isResizingBottom
                ? "bg-emerald-500 h-1.5 w-24 shadow-emerald-500/50"
                : "bg-slate-400/40 dark:bg-slate-600/40 group-hover/resize-bar:bg-emerald-500 group-hover/resize-bar:h-1.5 group-hover/resize-bar:w-20"
            )}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-stretch w-full h-full relative z-10">
          {/* 1. Partner & Quick Sổ Nợ / Thu Chi (Cols: 2) */}
          <m.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="md:col-span-2 flex flex-col justify-between gap-1 min-w-0 h-full"
          >
            <div
              onClick={() => {
                effectivePartner ? onOpenPartnerHistory?.(effectivePartner) : onFocusPartnerSearch?.();
              }}
              className={cn(
                "flex-1 min-h-[34px] relative overflow-hidden p-1.5 px-3 rounded-2xl border cursor-pointer transition-all duration-200 active:scale-[0.99] min-w-0 flex flex-col justify-between group/debt-card select-none",
                effectiveDebt > 0
                  ? "bg-gradient-to-br from-white via-[#fff8f8] to-[#fdecec] dark:from-rose-950/50 dark:to-slate-900 border-rose-300/60 dark:border-rose-500/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_6px_16px_-4px_rgba(225,29,72,0.12)]"
                  : "bg-gradient-to-br from-white via-[#fdfcf9] to-[#f3eee2] dark:from-slate-800/90 dark:to-slate-900/95 border-[#d4a574]/30 dark:border-[#d4a574]/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_6px_16px_-4px_rgba(139,111,71,0.14)] hover:border-primary/40"
              )}
              style={{
                ...getBubbleComputedStyle(cartColorConfig, 'partner'),
              }}
              title={effectivePartner ? `Xem lịch sử nợ của ${effectivePartnerName}` : "Chưa chọn đối tác"}
            >
              <div className="flex items-center justify-between w-full relative z-10 pt-0.5">
                <div className="flex items-center gap-1">
                  <span
                    className="text-[9px] font-black uppercase tracking-wider leading-normal text-[var(--text-muted)]"
                    style={getBubbleComputedStyle(cartColorConfig, "partner")?.color ? { color: getBubbleComputedStyle(cartColorConfig, "partner").color } : undefined}
                  >
                    DƯ NỢ
                  </span>
                  {hasFertilizer && (() => {
                    const deliverySt = getBadgeComputedStyle(cartColorConfig, 'delivery');
                    return (
                      <button
                        key="summary-delivery-reminder-badge"
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenDeliveryReminder?.();
                        }}
                        style={deliverySt}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-primary hover:bg-primary/90 text-white text-[8px] font-black uppercase tracking-wider shadow-xs transition-all duration-150 active:scale-95 cursor-pointer"
                        title={`Có mua phân bón (${fertilizerItems.length} loại)! Bấm để tạo nhắc chở phân`}
                      >
                        <Truck size={10} strokeWidth={2.6} style={deliverySt?.color ? { color: deliverySt.color } : undefined} />
                        <span style={deliverySt?.color ? { color: deliverySt.color } : undefined}>Chở phân ({fertilizerItems.length})</span>
                      </button>
                    );
                  })()}
                </div>
                {effectivePartner && effectiveDebt !== 0 && !hasFertilizer && (
                  <m.span
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={cn(
                      "text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full shrink-0 transition-all leading-normal",
                      effectiveDebt > 0 ? "bg-rose-500/12 text-rose-600 dark:text-rose-400" : "bg-primary/12 text-primary"
                    )}
                  >
                    {effectiveDebt > 0 ? "Khách nợ" : "Mình nợ"}
                  </m.span>
                )}
              </div>
              <m.div
                key={Math.abs(effectiveDebt || 0)}
                initial={{ opacity: 0, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                style={getBubbleComputedStyle(cartColorConfig, "partner")?.color ? { color: getBubbleComputedStyle(cartColorConfig, "partner").color } : undefined}
                className={cn(
                  "text-sm lg:text-base font-black tracking-tight tabular-nums truncate leading-tight mt-auto text-right pb-0.5 relative z-10",
                  effectiveDebt > 0 ? "text-rose-600 dark:text-rose-400" : "text-primary dark:text-foreground"
                )}
              >
                {formatNumber(Math.abs(effectiveDebt || 0))}
                <span className="text-[10px] font-normal ml-0.5 opacity-80">đ</span>
              </m.div>
            </div>

            <div className="flex-1 min-h-[26px] max-h-9 flex items-stretch gap-1">
              <button
                type="button"
                onClick={onOpenQuickDebt}
                style={getButtonComputedStyle(cartColorConfig, 'buttons')}
                className="relative overflow-hidden flex-1 h-full flex items-center justify-center rounded-xl border border-[#d4a574]/30 dark:border-white/10 bg-gradient-to-b from-white via-[#fdfcf9] to-[#f2ece0] dark:from-slate-800/90 dark:to-slate-900 text-foreground text-[9.5px] font-black hover:border-primary/40 hover:text-primary transition-all text-center tracking-wider shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_10px_-3px_rgba(139,111,71,0.16)] active:scale-[0.98] cursor-pointer"
                title="Sổ ghi nợ"
              >
                <span className="relative z-10">SỔ NỢ</span>
              </button>
              <button
                type="button"
                onClick={onOpenQuickVoucher}
                style={getButtonComputedStyle(cartColorConfig, 'buttons')}
                className="relative overflow-hidden flex-1 h-full flex items-center justify-center rounded-xl border border-[#d4a574]/30 dark:border-white/10 bg-gradient-to-b from-white via-[#fdfcf9] to-[#f2ece0] dark:from-slate-800/90 dark:to-slate-900 text-foreground text-[9.5px] font-black hover:border-primary/40 hover:text-primary transition-all text-center tracking-wider shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_10px_-3px_rgba(139,111,71,0.16)] active:scale-[0.98] cursor-pointer"
                title="Thu / Chi"
              >
                <span className="relative z-10">THU/CHI</span>
              </button>
            </div>
          </m.div>

          {/* 2. Payment Methods & Amount Paid Input (Cols: 3) */}
          <m.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.05 }}
            className="md:col-span-3 flex flex-col justify-between gap-1 h-full"
          >
            <div className="flex-1 min-h-[26px] max-h-9 flex items-stretch w-full gap-1">
              <button
                type="button"
                onClick={() => {
                  if (isRemoteInspect) {
                    onRemoteAction?.({ payment_method: 'Cash' });
                  } else {
                    onSelectPaymentMethod('Cash');
                    onChangeAmountPaid(effectiveTotal);
                  }
                }}
                className={cn(
                  "flex-1 h-full rounded-xl flex items-center justify-center text-[9.5px] font-black tracking-wider transition-all active:scale-95 cursor-pointer border",
                  effectivePayMethod === "Cash"
                    ? "bg-primary text-white border-primary/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_16px_-4px_rgba(var(--primary-rgb,45,80,22),0.42)]"
                    : "bg-gradient-to-b from-white via-[#fdfcf9] to-[#f2ece0] dark:from-slate-800/90 dark:to-slate-900 text-foreground border-[#d4a574]/30 dark:border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_10px_-3px_rgba(139,111,71,0.14)] hover:border-primary/40 hover:text-primary"
                )}
                style={effectivePayMethod === 'Cash'
                  ? {
                    backgroundImage: 'var(--button-gradient)',
                    ...(cartColorConfig?.accentColor && cartColorConfig.accentColor !== 'default'
                      ? {
                        backgroundColor: cartColorConfig.accentColor,
                        borderColor: cartColorConfig.accentColor,
                      }
                      : {}),
                  }
                  : undefined}
              >
                <span>TIỀN MẶT</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isRemoteInspect) {
                    onRemoteAction?.({ payment_method: 'Transfer' });
                  } else {
                    onSelectPaymentMethod('Transfer');
                    onChangeAmountPaid(effectiveTotal);
                  }
                }}
                className={cn(
                  "flex-1 h-full rounded-xl flex items-center justify-center text-[9.5px] font-black tracking-wider transition-all active:scale-95 cursor-pointer border",
                  effectivePayMethod === "Transfer"
                    ? "bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-700 text-white border-blue-400/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_16px_-4px_rgba(37,99,235,0.45)]"
                    : "bg-gradient-to-b from-white via-[#fdfcf9] to-[#f2ece0] dark:from-slate-800/90 dark:to-slate-900 text-foreground border-[#d4a574]/30 dark:border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_10px_-3px_rgba(139,111,71,0.14)] hover:border-blue-500/40 hover:text-blue-600"
                )}
              >
                <span>C/K</span>
              </button>

              {effectivePartner && (
                <button
                  type="button"
                  onClick={() => {
                    if (isRemoteInspect) {
                      onRemoteAction?.({ payment_method: 'Debt' });
                    } else {
                      onSelectPaymentMethod('Debt');
                      onChangeAmountPaid(0);
                    }
                  }}
                  className={cn(
                    "flex-1 h-full rounded-xl flex items-center justify-center text-[9.5px] font-black tracking-wider transition-all active:scale-95 cursor-pointer border",
                    effectivePayMethod === "Debt"
                      ? "bg-gradient-to-br from-rose-500 via-rose-600 to-rose-700 text-white border-rose-400/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_16px_-4px_rgba(225,29,72,0.45)]"
                      : "bg-gradient-to-b from-white via-[#fdfcf9] to-[#f2ece0] dark:from-slate-800/90 dark:to-slate-900 text-foreground border-[#d4a574]/30 dark:border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_10px_-3px_rgba(139,111,71,0.14)] hover:border-rose-500/40 hover:text-rose-600"
                  )}
                >
                  <span>CÔNG NỢ</span>
                </button>
              )}
            </div>

            {effectivePayMethod === "Transfer" ? (
              <CustomSelect
                className="flex-1 min-h-[30px] max-h-10 w-full p-1 bg-[var(--card-bg)] border border-[var(--border-color)] rounded-xl font-bold text-xs outline-none text-foreground flex items-center shadow-[var(--shadow-card)] focus-within:border-primary"
                value={selectedBankId}
                onChange={val => onChangeBankId(val)}
                options={bankList.map(b => ({
                  value: b.id,
                  label: `${b.bank_name} - ${b.account_number}`
                }))}
              />
            ) : (
              <div className="flex-1 min-h-[30px] max-h-10 relative overflow-hidden flex items-center bg-[var(--card-bg)] rounded-xl border border-[var(--border-color)] shadow-[var(--shadow-card)] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 group/pay-input transition-all duration-200">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[9px] font-black text-muted-foreground uppercase tracking-widest pointer-events-none z-10">
                  Thanh toán:
                </span>
                <input
                  type="text"
                  readOnly={effectivePayMethod === "Cash" || effectivePayMethod === "Pending" || isRemoteInspect}
                  className={cn(
                    "w-full h-full pl-22 pr-3 text-right font-black text-base md:text-lg outline-none !border-none !shadow-none bg-transparent tabular-nums flex items-center transition-colors duration-300 relative z-10",
                    effectivePayMethod === "Cash" || effectivePayMethod === "Pending" || isRemoteInspect
                      ? "text-primary/70 cursor-not-allowed"
                      : "text-primary"
                  )}
                  value={formatNumber(effectiveAmountPaid)}
                  onChange={e => onChangeAmountPaid(parseFloat(e.target.value.replace(/,/g, "")) || 0)}
                />
                {!isRemoteInspect && (effectivePayMethod === "Debt" || effectivePayMethod === "Transfer") && (
                  <button
                    type="button"
                    onClick={() => onChangeAmountPaid(effectiveTotal + (effectiveDebtBefore > 0 ? effectiveDebtBefore : 0))}
                    className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover/pay-input:opacity-100 focus-within:opacity-100 px-2 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white dark:text-slate-950 text-[8.5px] font-black uppercase rounded-md border border-white/40 dark:border-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.5)] transition-all duration-200 active:scale-95 z-30 cursor-pointer"
                    title="Thanh toán toàn bộ đơn hàng và nợ cũ"
                  >
                    Trả hết
                  </button>
                )}
              </div>
            )}
          </m.div>

          {/* 3. Debt Delta / Change Display (Cols: 3) */}
          <m.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.1 }}
            className="md:col-span-3 h-full p-1.5 px-3 rounded-2xl bg-gradient-to-br from-white via-[#fdfcf9] to-[#f3eee2] dark:from-slate-800/90 dark:to-slate-900/95 border border-[#d4a574]/30 dark:border-[#d4a574]/20 flex flex-col justify-between shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_6px_16px_-4px_rgba(139,111,71,0.14)] hover:border-primary/40 transition-all duration-200 relative overflow-hidden group/debt-change"
          >
            <div className="flex items-center justify-between relative z-10 pt-0.5">
              <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider leading-normal">
                {effectiveCashGiven > effectiveTotal ? "Tiền thừa" : "Biến động nợ"}
              </span>
              {effectiveCashGiven > effectiveTotal ? (
                <m.span
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-[8.5px] font-black uppercase px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 shadow-[0_0_10px_rgba(245,158,11,0.2)] leading-normal"
                >
                  Thối lại
                </m.span>
              ) : (
                <m.span
                  key={effectiveDebtAfter > effectiveDebtBefore ? "up" : effectiveDebtAfter < effectiveDebtBefore ? "down" : "same"}
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={cn(
                    "text-[8.5px] font-black uppercase px-1.5 py-0.5 rounded-full transition-all duration-300 leading-normal",
                    effectiveDebtAfter > effectiveDebtBefore
                      ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 shadow-[0_0_10px_rgba(244,63,94,0.2)]"
                      : effectiveDebtAfter < effectiveDebtBefore
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.2)]"
                        : "bg-black/[0.05] dark:bg-white/[0.05] text-muted-foreground"
                  )}
                >
                  {effectiveDebtAfter > effectiveDebtBefore ? "+ Tăng nợ" : effectiveDebtAfter < effectiveDebtBefore ? "- Giảm nợ" : "Không đổi"}
                </m.span>
              )}
            </div>

            <div className="flex items-center justify-between gap-1.5 mt-auto relative z-10">
              {/* Before */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1 leading-normal mb-0.5">
                  <span className="text-[8.5px] font-bold text-muted-foreground uppercase leading-normal">Trước</span>
                  {effectiveDebtBefore !== 0 ? (
                    <span className={cn(
                      "text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full border leading-normal shrink-0",
                      effectiveDebtBefore > 0 ? "text-rose-600 bg-rose-500/10 border-rose-500/25 dark:text-rose-400" : "text-emerald-600 bg-emerald-500/10 border-emerald-500/25 dark:text-emerald-400"
                    )}>
                      {effectiveDebtBefore > 0 ? "Khách nợ" : "Mình nợ"}
                    </span>
                  ) : (
                    <span className="text-[8px] font-bold text-muted-foreground uppercase shrink-0 leading-normal">Hết nợ</span>
                  )}
                </div>
                <m.div
                  key={Math.abs(effectiveDebtBefore)}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25 }}
                  className={cn(
                    "text-xs lg:text-sm font-black tracking-tight tabular-nums truncate leading-tight transition-colors duration-300",
                    effectiveDebtBefore > 0 ? "text-rose-500" : effectiveDebtBefore < 0 ? "text-emerald-500" : "text-muted-foreground"
                  )}
                >
                  {formatNumber(Math.abs(effectiveDebtBefore))}
                  <span className="text-[9px] font-normal ml-0.5">đ</span>
                </m.div>
              </div>

              {/* Arrow */}
              <div className="flex items-center justify-center w-5 h-5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-muted-foreground shrink-0">
                <ArrowRight size={11} strokeWidth={2.5} />
              </div>

              {/* After */}
              <div className="flex-1 min-w-0 text-right">
                <div className="flex items-center justify-end gap-1 leading-normal mb-0.5">
                  {effectiveCashGiven > effectiveTotal ? (
                    <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full border bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300 leading-normal shrink-0">
                      Thối lại
                    </span>
                  ) : effectiveDebtAfter !== 0 ? (
                    <span className={cn(
                      "text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full border leading-normal shrink-0",
                      effectiveDebtAfter > 0 ? "text-rose-600 bg-rose-500/10 border-rose-500/25 dark:text-rose-400" : "text-emerald-600 bg-emerald-500/10 border-emerald-500/25 dark:text-emerald-400"
                    )}>
                      {effectiveDebtAfter > 0 ? "Khách nợ" : "Mình nợ"}
                    </span>
                  ) : (
                    <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full border bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400 leading-normal shrink-0">
                      Hết nợ
                    </span>
                  )}
                  <span className="text-[8.5px] font-bold text-muted-foreground uppercase leading-normal">Sau đơn</span>
                </div>
                <m.div
                  key={effectiveCashGiven > effectiveTotal ? Math.max(0, effectiveCashGiven - effectiveTotal) : Math.abs(effectiveDebtAfter)}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25 }}
                  className={cn(
                    "text-sm lg:text-base font-black tracking-tight tabular-nums truncate leading-tight transition-colors duration-300",
                    effectiveCashGiven > effectiveTotal
                      ? "text-amber-700 dark:text-amber-400"
                      : effectiveDebtAfter > 0
                        ? "text-rose-600 dark:text-rose-400"
                        : effectiveDebtAfter < 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-foreground"
                  )}
                >
                  {formatNumber(effectiveCashGiven > effectiveTotal ? Math.max(0, effectiveCashGiven - effectiveTotal) : Math.abs(effectiveDebtAfter))}
                  <span className="text-[9px] font-normal ml-0.5">đ</span>
                </m.div>
              </div>
            </div>
          </m.div>

          {/* 4. Total Amount & Action Buttons (Cols: 4) */}
          <m.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.15 }}
            className="md:col-span-4 flex items-stretch gap-1.5 h-full"
          >
            {/* Main Total Card */}
            <div
              onMouseDown={isAdmin ? onMouseDownProfit : undefined}
              onMouseUp={onMouseUpProfit}
              onMouseLeave={onMouseUpProfit}
              onTouchStart={isAdmin ? onMouseDownProfit : undefined}
              onTouchEnd={onMouseUpProfit}
              onClick={() => effectivePartner ? onOpenPartnerHistory?.(effectivePartner) : null}
              className="flex-1 h-full p-1.5 px-3.5 rounded-2xl bg-primary text-white flex flex-col justify-between relative overflow-hidden select-none active:scale-[0.98] transition-all cursor-pointer min-h-0 border border-primary/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_10px_24px_-6px_rgba(var(--primary-rgb,45,80,22),0.42)] hover:opacity-95 group/total-main"
              style={{
                backgroundImage: 'var(--button-gradient)',
                ...getBubbleComputedStyle(cartColorConfig, 'total'),
                ...(cartColorConfig?.accentColor && cartColorConfig.accentColor !== 'default'
                  ? {
                    backgroundColor: cartColorConfig.accentColor,
                    borderColor: cartColorConfig.accentColor,
                  }
                  : {})
              }}
              title={isAdmin ? "Bấm để xem lịch sử, bấm giữ để xem lợi nhuận đơn" : "Bấm để xem lịch sử đơn hàng"}
            >
              <div className="flex items-center justify-between relative z-10">
                <span
                  className="text-[8px] font-black uppercase tracking-[0.2em] text-white/75"
                  style={getBubbleComputedStyle(cartColorConfig, "total")?.color ? { color: getBubbleComputedStyle(cartColorConfig, "total").color } : undefined}
                >
                  {(isAdmin && isProfitRevealed) ? "LỢI NHUẬN ĐƠN" : "TỔNG CỘNG ĐƠN HÀNG"}
                </span>
                {(isAdmin && isProfitRevealed) ? (
                  <span className="px-1.5 py-0.2 bg-white/20 rounded-lg text-[7px] font-black tracking-widest">BÍ MẬT</span>
                ) : (
                  <m.span
                    key={effectiveCartLength}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2 }}
                    className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-white/15 text-white/95"
                  >
                    {effectiveCartLength} món
                  </m.span>
                )}
              </div>
              <m.div
                key={(isAdmin && isProfitRevealed) ? orderProfit : effectiveTotal}
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 450, damping: 25 }}
                style={getBubbleComputedStyle(cartColorConfig, "total")?.color ? { color: getBubbleComputedStyle(cartColorConfig, "total").color } : undefined}
                className="text-2xl md:text-3xl font-black tracking-tight truncate leading-tight tabular-nums mt-auto relative z-10"
              >
                <AnimatedNumber value={(isAdmin && isProfitRevealed) ? orderProfit : effectiveTotal} duration={280} />
                <span className="text-xs font-normal ml-0.5 opacity-85">đ</span>
              </m.div>
            </div>

            {/* Hold, Save, Print and Order Nav Buttons */}
            <div className="flex flex-col justify-between gap-1 shrink-0 min-w-[135px] h-full">
              <div className="flex-1 min-h-[28px] max-h-11 flex items-stretch gap-1 justify-between">
                <m.button
                  whileTap={{ scale: 0.95 }}
                  disabled={effectiveCartLength === 0 || isRemoteInspect}
                  onClick={onHoldOrder}
                  style={getButtonComputedStyle(cartColorConfig, 'hold')}
                  className="flex-1 h-full bg-gradient-to-b from-white via-[#fdfcf9] to-[#f2ece0] dark:from-slate-800/90 dark:to-slate-900 text-foreground rounded-xl flex items-center justify-center border border-[#d4a574]/30 dark:border-white/10 hover:border-primary/40 hover:text-primary transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_10px_-3px_rgba(139,111,71,0.16)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  title="Tạm đơn [F4]"
                >
                  <DynamicIcon id="pos.hold_btn" defaultIcon={Pause} label="Nút Tạm Đơn POS" size={16} strokeWidth={2.5} />
                </m.button>

                {effectivePayMethod === "Transfer" && (
                  <m.button
                    whileTap={{ scale: 0.95 }}
                    disabled={effectiveTotal <= 0}
                    onClick={() => setShowQrModal(true)}
                    style={getButtonComputedStyle(cartColorConfig, 'save')}
                    className="flex-1 h-full bg-gradient-to-b from-white via-[#fdfcf9] to-[#f2ece0] dark:from-slate-800/90 dark:to-slate-900 text-primary dark:text-primary rounded-xl flex items-center justify-center border border-[#d4a574]/30 dark:border-white/10 hover:border-primary/40 hover:bg-primary/5 transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_10px_-3px_rgba(139,111,71,0.16)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                    title="Hiện mã VietQR thanh toán"
                  >
                    <QrCode size={16} strokeWidth={2.5} />
                  </m.button>
                )}

                <m.button
                  whileTap={{ scale: 0.95 }}
                  disabled={effectiveCartLength === 0 || isSaving}
                  onClick={() => onSaveOrder(false)}
                  style={getButtonComputedStyle(cartColorConfig, 'save')}
                  className="flex-1 h-full bg-gradient-to-b from-white via-[#fdfcf9] to-[#f2ece0] dark:from-slate-800/90 dark:to-slate-900 text-primary dark:text-emerald-300 rounded-xl flex items-center justify-center border border-[#d4a574]/30 dark:border-white/10 hover:border-primary/40 transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_10px_-3px_rgba(139,111,71,0.16)] disabled:opacity-35 cursor-pointer"
                  title="Lưu đơn [Ctrl+S]"
                >
                  {isSaving ? (
                    <div className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <DynamicIcon id="pos.save_btn" defaultIcon={Save} label="Nút Lưu Đơn POS" size={16} strokeWidth={2.5} />
                  )}
                </m.button>

                <m.button
                  whileTap={{ scale: 0.95 }}
                  disabled={effectiveCartLength === 0 || isSaving}
                  onClick={() => onSaveAndPrintOrder(true)}
                  style={{ backgroundImage: 'var(--button-gradient)', ...getButtonComputedStyle(cartColorConfig, 'save_print') }}
                  className="flex-1 h-full bg-primary hover:brightness-110 text-white rounded-xl flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_20px_-4px_rgba(var(--primary-rgb,45,80,22),0.45)] border border-primary/50 transition-all disabled:opacity-35 cursor-pointer"
                  title="Lưu và In hóa đơn [F9]"
                >
                  {isSaving ? (
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <DynamicIcon id="pos.print_btn" defaultIcon={Printer} label="Nút Lưu & In Đơn POS" size={17} strokeWidth={2.5} />
                  )}
                </m.button>
              </div>

              {/* Prev / Next Order Navigation */}
              <div className="flex-1 min-h-[26px] max-h-8 flex items-stretch gap-1.5 w-full">
                <m.button
                  onClick={() => onNavigateOrder('prev')}
                  whileTap={{ scale: 0.95 }}
                  className="flex-1 h-full rounded-xl bg-[var(--card-bg)] hover:bg-primary hover:text-white text-primary dark:text-foreground border border-[var(--border-color)] hover:border-primary flex items-center justify-center shadow-[var(--shadow-card)] transition-all cursor-pointer"
                  title="Xem đơn trước"
                >
                  <ChevronLeft size={17} strokeWidth={2.6} />
                </m.button>
                <m.button
                  onClick={() => onNavigateOrder('next')}
                  disabled={historyOrderIndex === 0}
                  whileTap={historyOrderIndex === 0 ? {} : { scale: 0.95 }}
                  className={cn(
                    "flex-1 h-full rounded-xl border flex items-center justify-center shadow-[var(--shadow-card)] transition-all",
                    historyOrderIndex === 0
                      ? "bg-[var(--card-bg)]/50 text-slate-300 dark:text-slate-600 border-[var(--border-color)] cursor-not-allowed"
                      : "bg-[var(--card-bg)] hover:bg-primary hover:text-white text-primary dark:text-foreground border-[var(--border-color)] hover:border-primary cursor-pointer"
                  )}
                  title="Xem đơn kế tiếp"
                >
                  <ChevronRight size={17} strokeWidth={2.6} />
                </m.button>
              </div>
            </div>
          </m.div>
        </div>
        <InvoiceQrModal
          isOpen={showQrModal}
          onClose={() => setShowQrModal(false)}
          amount={effectiveTotal}
          oldDebt={debtBeforeOrder}
          orderId={orderId}
          partnerName={effectivePartnerName}
          partner={partner}
          order={{
            id: orderId || 'TAM',
            display_id: orderId || 'TAM',
            date: new Date().toISOString(),
            partner_name: effectivePartnerName || 'Khách lẻ',
            partner_phone: partner?.phone || '',
            partner: partner || null,
            total_amount: effectiveTotal,
            amount_paid: paymentMethod === 'Debt' ? (Number(amountPaid) || 0) : effectiveTotal,
            old_debt: Number(debtBeforeOrder) || 0,
            payment_method: paymentMethod || 'Transfer',
            type: 'Sale',
            note: orderNote || '',
            details: (isRemoteInspect ? (remoteState?.cart || []) : (cart || [])).map((it) => ({
              product_id: it.product_id || it.id,
              product_name: it.product_name || it.name || '',
              unit: it.unit || '',
              quantity: Number(it.quantity) || 0,
              price: Number(it.price ?? it.sale_price) || 0,
              total_price: (Number(it.quantity) || 0) * (Number(it.price ?? it.sale_price) || 0),
            })),
          }}
        />
      </div>
    );
  }

  // ==========================================
  // RENDER RIGHT SIDEBAR MODE
  // ==========================================
  return (
    <div
      className={cn(
        "flex flex-col bg-transparent min-h-0 relative z-[3000] shrink-0",
        isSidebarExpanded ? "w-[360px]" : "w-[64px]"
      )}
      style={{
        contain: "layout style",
        transition: isSidebarExpanded
          ? "width 260ms cubic-bezier(0.22, 1, 0.36, 1)"
          : "width 200ms cubic-bezier(0.32, 0.72, 0, 1)",
      }}
    >
      <div className="p-1 relative flex-1 flex flex-col min-h-0">
        {/* EXPANDED SIDEBAR — always mounted, 100% pure GPU transform + opacity (zero clip-path repaint) */}
        <div
          aria-hidden={!isSidebarExpanded}
          style={{
            ...panelGlassStyle,
            willChange: "transform, opacity",
            transformOrigin: "right center",
            backfaceVisibility: "hidden",
            contain: "layout style",
            transition: isSidebarExpanded
              ? "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0ms linear 0ms"
              : "transform 190ms cubic-bezier(0.32, 0.72, 0, 1), opacity 150ms cubic-bezier(0.32, 0.72, 0, 1), visibility 0ms linear 190ms",
            transform: isSidebarExpanded
              ? "translate3d(0, 0, 0) scale(1)"
              : "translate3d(24px, 0, 0) scale(0.96)",
            opacity: isSidebarExpanded ? 1 : 0,
            visibility: isSidebarExpanded ? "visible" : "hidden",
            pointerEvents: isSidebarExpanded ? "auto" : "none",
          }}
          className={cn(
            "transform-gpu absolute inset-y-1 right-1 w-[352px] flex flex-col border rounded-[2rem] p-3.5 text-slate-800 dark:text-white z-20",
            !isGlassTheme && "bg-white/92 dark:bg-slate-900/92 border-[#8b6f47]/25 dark:border-white/15 shadow-xl"
          )}
        >
              {/* Collapse Button */}
              <m.button
                whileTap={{ scale: 0.92 }}
                onClick={() => onToggleSidebar(false)}
                style={getButtonComputedStyle(cartColorConfig, 'toggle')}
                className="absolute -left-4.5 top-7 w-8 h-8 bg-gradient-to-b from-white via-[#fdfcf9] to-[#f2ece0] dark:from-slate-800 dark:via-slate-800 dark:to-slate-900 hover:border-[#5a8f36]/60 hover:text-white rounded-full flex items-center justify-center text-primary dark:text-[#d4a574] border border-[#d4a574]/35 dark:border-[#d4a574]/30 z-[60] shadow-md transition-all cursor-pointer"
                title="Thu gọn bảng thanh toán"
              >
                <ChevronRight size={16} strokeWidth={3} />
              </m.button>

              <div className="flex flex-col gap-2.5 relative z-10 flex-1 overflow-y-auto pr-0.5 pb-1 scroll-smooth custom-scrollbar">
                {/* 1. Compact Customer Header & Note */}
                <div
                  style={{ ...getBubbleComputedStyle(cartColorConfig, 'partner'), boxShadow: 'none' }}
                  className="shrink-0 rounded-[1.375rem] bg-white/55 dark:bg-white/[0.06] border border-[#2d5016]/12 dark:border-white/10 p-3.5 space-y-2 shadow-none"
                >
                  <div
                    onClick={() => {
                      partner ? onOpenPartnerHistory?.(partner) : onFocusPartnerSearch?.();
                    }}
                    className="cursor-pointer group/partner-sidebar"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[9.5px] font-black text-[#8b6f47] dark:text-[#d4a574] uppercase tracking-[0.15em]">
                          KHÁCH HÀNG
                        </span>
                        {partner && (
                          <span className="bg-primary/10 text-primary dark:text-[#a3c293] text-[9.5px] font-black px-1.5 py-0.5 rounded-full">
                            #{partner.id}
                          </span>
                        )}
                      </div>
                      {partner && (
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            onOpenPartnerHistory?.(partner);
                          }}
                          className="w-6 h-6 rounded-full bg-primary/10 hover:bg-primary hover:text-white text-primary dark:text-[#d4a574] flex items-center justify-center transition-all cursor-pointer shrink-0 partner-popout-trigger"
                          title="Xem lịch sử giao dịch"
                        >
                          <History size={12} strokeWidth={2.6} />
                        </button>
                      )}
                    </div>

                    <div className="font-black text-primary dark:text-emerald-400 text-base uppercase leading-snug mt-0.5">
                      <MarqueeText text={partner ? partner.name : "KHÁCH BÁN LẺ"} isActive={true} className="font-black text-primary dark:text-emerald-400 text-base uppercase leading-snug" />
                    </div>

                    {partner && (partner.phone || partner.address || partner.cccd) && (
                      <div className="flex flex-wrap gap-1.5 mt-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {partner.phone && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#f6f1e6] dark:bg-white/5">
                            <Phone size={10} className="text-[#8b6f47] shrink-0" /> {partner.phone}
                          </span>
                        )}
                        {partner.cccd && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#f6f1e6] dark:bg-white/5 tabular-nums" title="CCCD / Định danh">
                            <CreditCard size={10} className="text-[#8b6f47] shrink-0" /> {partner.cccd}
                          </span>
                        )}
                        {partner.address && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#f6f1e6] dark:bg-white/5 max-w-full truncate">
                            <MapPin size={10} className="text-[#8b6f47] shrink-0" />
                            <span className="truncate">{partner.address}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Inline Note */}
                  <div className="pt-2 border-t border-[#d4a574]/15 dark:border-white/10 flex items-start gap-2">
                    <Leaf size={13} className="text-[#8b6f47] dark:text-[#d4a574] shrink-0 mt-1" />
                    <textarea
                      placeholder="Ghi chú đơn bán..."
                      className="w-full bg-transparent outline-none resize-none h-9 text-xs font-medium text-slate-700 dark:text-slate-200 placeholder:text-slate-400 italic leading-snug"
                      value={orderNote}
                      onChange={e => onChangeOrderNote(e.target.value)}
                    />
                  </div>
                </div>

                {/* 2. Hero Total Amount Card */}
                <div
                  onMouseDown={isAdmin ? onMouseDownProfit : undefined}
                  onMouseUp={onMouseUpProfit}
                  onMouseLeave={onMouseUpProfit}
                  onClick={() => partner ? onOpenPartnerHistory?.(partner) : null}
                  style={{
                    backgroundImage: 'var(--button-gradient)',
                    ...getBubbleComputedStyle(cartColorConfig, 'total'),
                    ...(cartColorConfig?.accentColor && cartColorConfig.accentColor !== 'default' ? {
                      background: `linear-gradient(135deg, ${cartColorConfig.accentColor}, ${cartColorConfig.borderColor !== 'default' ? cartColorConfig.borderColor : cartColorConfig.accentColor}dd)`,
                      borderColor: cartColorConfig.borderColor !== 'default' ? cartColorConfig.borderColor : cartColorConfig.accentColor,
                    } : {}),
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22)'
                  }}
                  className="shrink-0 bg-primary text-white py-3 px-4 rounded-2xl border border-primary/45 relative overflow-hidden flex flex-col gap-1 cursor-pointer hover:opacity-95 transition-all select-none"
                  title={isAdmin ? "Bấm để xem lịch sử, bấm giữ để xem lợi nhuận đơn" : "Xem lịch sử đơn hàng"}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[9.5px] font-black uppercase tracking-[0.18em] text-white/80 flex items-center gap-1.5">
                      <Sparkles size={11} className="text-[#e8c68e]" />
                      {(isAdmin && isProfitRevealed) ? "LỢI NHUẬN ĐƠN" : "TỔNG CỘNG ĐƠN HÀNG"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/15 text-[9.5px] font-black text-white/95">
                      {cart.length} món
                    </span>
                  </div>
                  <div className="text-[28px] font-black text-right text-white tracking-tight tabular-nums leading-none pb-0.5">
                    <AnimatedNumber value={(isAdmin && isProfitRevealed) ? orderProfit : totalAmount} duration={280} />
                    <span className="text-sm font-bold opacity-80 ml-1">đ</span>
                  </div>
                </div>

                {/* 3. Compact Debt Delta Strip */}
                <div className="shrink-0 p-2.5 px-3.5 rounded-2xl bg-white/55 dark:bg-white/[0.06] border border-[#2d5016]/12 dark:border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[9.5px] font-black text-[#8b6f47] dark:text-[#d4a574] uppercase tracking-wider flex items-center gap-1.5">
                      <Wallet size={12} />
                      <span>{effectiveCashGiven > effectiveTotal ? "Tiền thừa" : "Biến động nợ"}</span>
                    </span>
                    {effectiveCashGiven > effectiveTotal ? (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        Thối lại
                      </span>
                    ) : (
                      <span className={cn(
                        "text-[9px] font-black uppercase px-2 py-0.5 rounded-full",
                        effectiveDebtAfter > effectiveDebtBefore
                          ? "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                          : effectiveDebtAfter < effectiveDebtBefore
                            ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                            : "bg-slate-200/60 dark:bg-white/10 text-slate-500"
                      )}>
                        {effectiveDebtAfter > effectiveDebtBefore ? "+ Tăng nợ" : effectiveDebtAfter < effectiveDebtBefore ? "- Giảm nợ" : "Không đổi"}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="text-[9px] font-bold text-slate-400 uppercase">Trước</div>
                      <div className={cn("font-black tabular-nums", effectiveDebtBefore > 0 ? "text-rose-600" : "text-slate-700 dark:text-slate-200")}>
                        {formatNumber(Math.abs(effectiveDebtBefore))}đ
                      </div>
                    </div>
                    <ArrowRight size={12} className="text-slate-400 shrink-0" />
                    <div className="min-w-0 text-right">
                      <div className="text-[9px] font-bold text-slate-400 uppercase">
                        {effectiveCashGiven > effectiveTotal ? "Thối lại" : "Sau đơn"}
                      </div>
                      <div className={cn(
                        "font-black text-sm tabular-nums",
                        effectiveCashGiven > effectiveTotal
                          ? "text-amber-600 dark:text-amber-400"
                          : effectiveDebtAfter > 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-primary dark:text-emerald-400"
                      )}>
                        {formatNumber(effectiveCashGiven > effectiveTotal ? Math.max(0, effectiveCashGiven - effectiveTotal) : Math.abs(effectiveDebtAfter))}đ
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Shipping Toggle + Quick Partner Actions */}
                <div className="shrink-0 space-y-2">
                  <div className="flex justify-between items-center bg-white/50 dark:bg-white/[0.06] border border-[#2d5016]/10 dark:border-white/10 py-2 px-3 rounded-xl">
                    <div className="flex items-center gap-2">
                      <Truck size={14} className="text-primary dark:text-emerald-400" />
                      <span className="text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                        Giao hàng tận nơi
                      </span>
                    </div>
                    <label
                      onClick={e => {
                        e.preventDefault();
                        onToggleShipping();
                      }}
                      className="relative inline-flex items-center cursor-pointer"
                    >
                      <input type="checkbox" checked={!!shippingActive} readOnly={true} className="sr-only" />
                      <div className={cn(
                        "w-9 h-5 rounded-full transition-colors duration-200 relative",
                        shippingActive ? "bg-primary" : "bg-slate-200 dark:bg-slate-700"
                      )}>
                        <div className={cn(
                          "absolute top-[2px] left-[2px] w-4 h-4 bg-white rounded-full transition-transform duration-200 shadow-xs",
                          shippingActive ? "translate-x-4" : "translate-x-0"
                        )} />
                      </div>
                    </label>
                  </div>

                  {shippingActive && (
                    <div className="space-y-1.5 bg-white/80 dark:bg-white/[0.04] rounded-xl border border-[#d4a574]/20 p-2.5">
                      <input
                        type="text"
                        placeholder="Địa chỉ giao hàng..."
                        className="w-full px-2.5 py-1.5 bg-[#f6f1e6]/60 dark:bg-slate-900 rounded-lg text-xs font-semibold text-slate-800 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-primary/20"
                        value={shippingAddress}
                        onChange={e => onChangeShippingAddress(e.target.value)}
                      />
                      <input
                        type="text"
                        placeholder="Số điện thoại nhận hàng..."
                        className="w-full px-2.5 py-1.5 bg-[#f6f1e6]/60 dark:bg-slate-900 rounded-lg text-xs font-semibold text-slate-800 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-primary/20"
                        value={shippingPhone}
                        onChange={e => onChangeShippingPhone(e.target.value)}
                      />
                    </div>
                  )}

                  {partner && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={onOpenQuickDebt}
                        style={{ ...getButtonComputedStyle(cartColorConfig, 'buttons'), boxShadow: 'none' }}
                        className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-white/60 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-primary dark:text-emerald-300 border border-[#2d5016]/12 hover:border-primary/40 rounded-xl font-black text-[10.5px] uppercase tracking-wider transition-all active:scale-95 cursor-pointer"
                      >
                        <BookOpen size={13} strokeWidth={2.5} />
                        <span>Ghi nợ</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenQuickVoucher}
                        style={{ ...getButtonComputedStyle(cartColorConfig, 'buttons'), boxShadow: 'none' }}
                        className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-white/60 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-primary dark:text-emerald-300 border border-[#2d5016]/12 hover:border-primary/40 rounded-xl font-black text-[10.5px] uppercase tracking-wider transition-all active:scale-95 cursor-pointer"
                      >
                        <ReceiptText size={13} strokeWidth={2.5} />
                        <span>Thu/Chi</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* 5. Payment Method Pill + Compact Inputs */}
                <div className="shrink-0 space-y-2">
                  <div className="flex bg-[#ede7da]/80 dark:bg-slate-800/80 p-1 rounded-full gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPaymentMethod("Cash");
                        onChangeAmountPaid(totalAmount);
                      }}
                      style={paymentMethod === "Cash" ? { backgroundImage: 'var(--button-gradient)' } : undefined}
                      className={cn(
                        "flex-1 py-1.5 rounded-full text-[10px] font-black transition-all cursor-pointer",
                        paymentMethod === "Cash"
                          ? "bg-primary text-white shadow-sm"
                          : "text-[#8b6f47] dark:text-slate-400 hover:text-primary"
                      )}
                    >
                      TIỀN MẶT
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPaymentMethod("Transfer");
                        onChangeAmountPaid(totalAmount);
                      }}
                      className={cn(
                        "flex-1 py-1.5 rounded-full text-[10px] font-black transition-all cursor-pointer",
                        paymentMethod === "Transfer"
                          ? "bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-700 text-white shadow-sm"
                          : "text-[#8b6f47] dark:text-slate-400 hover:text-blue-600"
                      )}
                    >
                      C/K
                    </button>
                    {partner && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectPaymentMethod("Debt");
                          onChangeAmountPaid(0);
                        }}
                        className={cn(
                          "flex-1 py-1.5 rounded-full text-[10px] font-black transition-all cursor-pointer",
                          paymentMethod === "Debt"
                            ? "bg-gradient-to-br from-rose-500 via-rose-600 to-rose-700 text-white shadow-sm"
                            : "text-[#8b6f47] dark:text-slate-400 hover:text-rose-600"
                        )}
                      >
                        CÔNG NỢ
                      </button>
                    )}
                  </div>

                  {paymentMethod === "Transfer" && (
                    <div className="flex items-center justify-between px-3 py-1.5 bg-white/80 dark:bg-white/[0.04] border border-blue-400/30 rounded-xl">
                      <span className="text-[9.5px] font-black text-blue-600 dark:text-blue-400 uppercase whitespace-nowrap">
                        TK Nhận:
                      </span>
                      <CustomSelect
                        className="w-full min-w-0 border-none shadow-none text-right justify-end font-bold text-xs bg-transparent text-slate-800 dark:text-white outline-none"
                        value={selectedBankId}
                        onChange={val => onChangeBankId(val)}
                        options={bankList.map(t => ({
                          value: t.id,
                          label: `${t.bank_name} - ${t.account_number}`
                        }))}
                      />
                    </div>
                  )}

                  {/* Unified Payment Input Card */}
                  <div className="rounded-2xl bg-white/55 dark:bg-white/[0.06] border border-[#2d5016]/12 dark:border-white/10 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black text-[#8b6f47] dark:text-[#d4a574] uppercase shrink-0">
                        Khách đưa (F1)
                      </span>
                      <div className="flex items-center gap-1 flex-1 justify-end">
                        <input
                          ref={cashGivenInputRef}
                          type="text"
                          inputMode="numeric"
                          className="w-full max-w-[145px] py-1 px-2 bg-[#f6f1e6]/70 dark:bg-slate-900 rounded-lg font-black text-sm text-center outline-none focus:ring-2 focus:ring-primary/25 text-primary dark:text-white tabular-nums"
                          value={cashGiven ? formatNumber(Math.round(cashGiven)) : ""}
                          placeholder="0"
                          id="cash-given-sidebar"
                          autoComplete="off"
                          onChange={e => {
                            const digits = e.target.value.replace(/[^\d]/g, "");
                            onChangeCashGiven(digits ? parseInt(digits, 10) : 0);
                          }}
                          onFocus={e => e.target.select()}
                        />
                        <span className="text-xs font-bold text-slate-400">đ</span>
                      </div>
                    </div>

                    <div className="h-px bg-[#d4a574]/15 dark:bg-white/5" />

                    <div className="flex items-center justify-between gap-2 relative group/pay-sidebar">
                      <span className="text-[10px] font-black text-[#8b6f47] dark:text-[#d4a574] uppercase shrink-0">
                        Thanh toán
                      </span>
                      <div className="flex items-center gap-1 flex-1 justify-end">
                        <input
                          type="text"
                          inputMode="numeric"
                          readOnly={paymentMethod === "Cash" || paymentMethod === "Pending"}
                          className={cn(
                            "w-full max-w-[145px] py-1 px-2 bg-[#f6f1e6]/70 dark:bg-slate-900 rounded-lg font-black text-sm text-center outline-none focus:ring-2 focus:ring-primary/25 tabular-nums",
                            paymentMethod === "Cash" || paymentMethod === "Pending"
                              ? "text-slate-400 cursor-not-allowed"
                              : "text-slate-900 dark:text-white"
                          )}
                          value={formatNumber(Math.round(amountPaid || 0))}
                          autoComplete="off"
                          onChange={e => {
                            const digits = e.target.value.replace(/[^\d]/g, "");
                            onChangeAmountPaid(digits ? parseInt(digits, 10) : 0);
                          }}
                        />
                        <span className="text-xs font-bold text-slate-400">đ</span>
                      </div>
                      {(paymentMethod === "Debt" || paymentMethod === "Transfer") && (
                        <button
                          type="button"
                          onClick={() => onChangeAmountPaid(totalAmount + (debtBeforeOrder > 0 ? debtBeforeOrder : 0))}
                          className="absolute right-4 -top-4 opacity-0 group-hover/pay-sidebar:opacity-100 focus-within:opacity-100 px-2 py-0.5 bg-primary text-white text-[9px] font-black rounded-full shadow-sm transition-all z-30 uppercase cursor-pointer"
                          title="Thanh toán toàn bộ đơn hàng và nợ cũ"
                        >
                          Trả hết
                        </button>
                      )}
                    </div>

                    {cashGiven > totalAmount && (
                      <>
                        <div className="h-px bg-[#d4a574]/15 dark:bg-white/5" />
                        <div className="flex justify-between items-center text-emerald-700 dark:text-emerald-400">
                          <span className="text-[10px] font-black uppercase">Tiền thối lại</span>
                          <span className="font-black text-sm tabular-nums">
                            {formatNumber(Math.max(0, cashGiven - totalAmount))}đ
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* 3. Bottom Action Dock in Sidebar */}
              <div className="pt-2.5 space-y-2 border-t border-[#d4a574]/20 dark:border-white/10 shrink-0">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-[#d4a574]">
                    Nợ sau đơn
                  </span>
                  <span className={cn(
                    "text-base font-black tabular-nums",
                    debtAfterOrder > 0 ? "text-rose-600 dark:text-rose-400" : "text-primary dark:text-emerald-400"
                  )}>
                    <AnimatedNumber value={Math.abs(debtAfterOrder)} duration={240} />đ
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <m.button
                      whileTap={{ scale: 0.96 }}
                      disabled={cart.length === 0}
                      onClick={onHoldOrder}
                      style={{ ...getButtonComputedStyle(cartColorConfig, 'hold'), boxShadow: 'none' }}
                      className="flex-1 bg-white/60 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-foreground border border-[#2d5016]/12 dark:border-white/10 hover:border-primary/40 hover:text-primary rounded-xl font-black py-2.5 text-xs uppercase tracking-widest flex items-center justify-center gap-1.5 transition-all disabled:opacity-40 cursor-pointer"
                    >
                      <Pause size={15} strokeWidth={2.5} />
                      <span>TẠM</span>
                    </m.button>
                    {paymentMethod === "Transfer" && (
                      <m.button
                        whileTap={{ scale: 0.96 }}
                        disabled={effectiveTotal <= 0}
                        onClick={() => setShowQrModal(true)}
                        style={{ ...getButtonComputedStyle(cartColorConfig, 'save'), boxShadow: 'none' }}
                        className="px-3 bg-white/60 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-primary border border-primary/15 dark:border-white/10 hover:border-primary/45 rounded-xl font-black py-2.5 text-xs uppercase tracking-wider flex items-center justify-center gap-1 transition-all disabled:opacity-40 cursor-pointer shrink-0"
                        title="Hiện mã VietQR thanh toán"
                      >
                        <QrCode size={16} strokeWidth={2.5} />
                        <span>QR</span>
                      </m.button>
                    )}
                    <m.button
                      whileTap={{ scale: 0.96 }}
                      disabled={cart.length === 0 || isSaving}
                      onClick={() => onSaveOrder(false)}
                      style={{ ...getButtonComputedStyle(cartColorConfig, 'save'), boxShadow: 'none' }}
                      className="flex-1 bg-white/60 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-primary dark:text-emerald-300 border border-[#2d5016]/12 dark:border-white/10 hover:border-primary/45 rounded-xl font-black py-2.5 text-xs uppercase tracking-widest flex items-center justify-center gap-1.5 transition-all disabled:opacity-40 cursor-pointer"
                    >
                      <Save size={15} strokeWidth={2.5} />
                      <span>LƯU</span>
                    </m.button>
                  </div>

                  <m.button
                    whileTap={{ scale: 0.98 }}
                    disabled={cart.length === 0 || isSaving}
                    onClick={() => onSaveAndPrintOrder(true)}
                    style={{ backgroundImage: 'var(--button-gradient)', ...getButtonComputedStyle(cartColorConfig, 'save_print'), boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22)' }}
                    className="w-full bg-primary hover:brightness-110 text-white rounded-[1.375rem] flex items-center justify-center py-3 h-12 text-lg font-black uppercase tracking-widest gap-2 border border-primary/45 transition-all disabled:opacity-40 cursor-pointer"
                  >
                    {isSaving ? (
                      <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <Printer size={24} strokeWidth={2.5} />
                        <span>IN</span>
                      </>
                    )}
                  </m.button>
                </div>
              </div>
        </div>

        {/* MINI COLLAPSED SIDEBAR — stays mounted, pure GPU fluid bloom */}
        <div
          aria-hidden={isSidebarExpanded}
          style={{
            willChange: "transform, opacity",
            backfaceVisibility: "hidden",
            transition: !isSidebarExpanded
              ? "transform 240ms cubic-bezier(0.22, 1, 0.36, 1) 30ms, opacity 180ms cubic-bezier(0.22, 1, 0.36, 1) 30ms, visibility 0ms linear 0ms"
              : "transform 140ms cubic-bezier(0.32, 0.72, 0, 1), opacity 110ms cubic-bezier(0.32, 0.72, 0, 1), visibility 0ms linear 140ms",
            transform: !isSidebarExpanded
              ? "translate3d(0, 0, 0) scale(1)"
              : "translate3d(-10px, 0, 0) scale(0.93)",
            opacity: !isSidebarExpanded ? 1 : 0,
            visibility: !isSidebarExpanded ? "visible" : "hidden",
            pointerEvents: !isSidebarExpanded ? "auto" : "none",
          }}
          className={cn(
            "transform-gpu absolute top-1 bottom-0 right-1 w-[56px] flex flex-col items-center pt-1 gap-3 z-10 no-print bg-transparent",
            cartColorConfig?.splitFrameAboveBubbles ? "pb-0" : "pb-2.5"
          )}
        >
              {/* Optional Vertical Order Tabs (T1, T2, +) at top of Right Rail */}
              {topRailContent && (
                <div className="flex flex-col items-center gap-1.5 w-full pb-2 border-b border-black/[0.07] dark:border-white/[0.08] shrink-0">
                  {topRailContent}
                </div>
              )}

              {/* Action Buttons in Mini Sidebar */}
              <div className="flex flex-col items-center gap-3 shrink-0 relative z-[50]">
                <AnimatePresence mode="popLayout">
                  {partner && (
                    <m.button
                      key="quick-debt-mini-btn"
                      initial={{ opacity: 0, scale: 0.72, y: -10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.72, y: -8 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      onClick={onOpenQuickDebt}
                      style={{ ...buttonGlassStyle, ...getButtonComputedStyle(cartColorConfig, 'quick_debt') }}
                      className={cn("w-12 h-12 text-primary dark:text-foreground rounded-2xl flex items-center justify-center border hover:border-primary/40 hover:bg-primary/5 active:scale-95 transition-colors duration-150 group/qd relative overflow-hidden cursor-pointer", !isGlassTheme && "bg-white/85 dark:bg-slate-900/85 border-[#8b6f47]/25 dark:border-white/15 shadow-xs")}
                      title="Ghi nợ nhanh"
                    >
                      <BookOpen size={20} strokeWidth={2.5} className="relative z-20" />
                    </m.button>
                  )}

                  {partner && (
                    <m.button
                      key="quick-voucher-mini-btn"
                      initial={{ opacity: 0, scale: 0.72, y: -10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.72, y: -8 }}
                      transition={{ duration: 0.2, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
                      onClick={onOpenQuickVoucher}
                      style={{ ...buttonGlassStyle, ...getButtonComputedStyle(cartColorConfig, 'quick_voucher') }}
                      className={cn("w-12 h-12 text-primary dark:text-foreground rounded-2xl flex items-center justify-center border hover:border-primary/40 hover:bg-primary/5 active:scale-95 transition-colors duration-150 group/qv relative overflow-hidden cursor-pointer", !isGlassTheme && "bg-white/85 dark:bg-slate-900/85 border-[#8b6f47]/25 dark:border-white/15 shadow-xs")}
                      title="Lập phiếu nhanh"
                    >
                      <ReceiptText size={20} strokeWidth={2.5} className="relative z-20" />
                    </m.button>
                  )}
                </AnimatePresence>

                <div className="relative group/ship-mini">
                  <button
                    type="button"
                    onClick={onOpenShippingPanel}
                    style={{ ...buttonGlassStyle, ...getButtonComputedStyle(cartColorConfig, 'shipping') }}
                    className={cn("w-12 h-12 text-primary dark:text-emerald-400 rounded-2xl flex items-center justify-center border hover:border-primary/40 hover:bg-primary/5 active:scale-95 transition-colors duration-150 group/ship relative overflow-hidden cursor-pointer", !isGlassTheme && "bg-white/85 dark:bg-slate-900/85 border-[#8b6f47]/25 dark:border-white/15 shadow-xs")}
                    title="Quản lý giao hàng"
                  >
                    <Truck size={20} strokeWidth={2.5} className="relative z-20" />
                  </button>
                  {shippingCount > 0 && (
                    <div className="absolute -top-1.5 -right-2 min-w-[20px] h-[20px] bg-gradient-to-tr from-[#2d5016] to-emerald-600 text-white text-[9px] font-black tracking-wider rounded-full border border-white/40 shadow-xs flex items-center justify-center px-1.5 z-20">
                      <span className="relative flex h-1.5 w-1.5 mr-0.5">
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-200" />
                      </span>
                      {shippingCount}
                    </div>
                  )}
                </div>
              </div>

              {/* Expand Toggle Button */}
              <div className="flex-1 flex items-center justify-center w-full min-h-[60px] relative">
                <button
                  type="button"
                  onClick={() => onToggleSidebar(true)}
                  style={{ ...buttonGlassStyle, ...getButtonComputedStyle(cartColorConfig, 'toggle') }}
                  className={cn("w-12 h-12 text-primary dark:text-foreground border hover:border-primary/40 hover:bg-primary/5 active:scale-95 rounded-2xl flex items-center justify-center transition-colors duration-150 cursor-pointer", !isGlassTheme && "bg-white/85 dark:bg-slate-900/85 border-[#8b6f47]/25 dark:border-white/15 shadow-xs")}
                  title="Mở rộng bảng thanh toán"
                >
                  <ChevronLeft size={24} strokeWidth={3.5} />
                </button>
              </div>

              {/* Hold, Save, Print Icons */}
              <div className="flex flex-col items-center gap-2.5 px-1">
                <button
                  type="button"
                  onClick={onHoldOrder}
                  disabled={cart.length === 0}
                  style={{ ...buttonGlassStyle, ...getButtonComputedStyle(cartColorConfig, 'hold') }}
                  className={cn("w-12 h-12 text-foreground rounded-2xl flex items-center justify-center border hover:border-primary/40 hover:text-primary hover:bg-primary/5 active:scale-95 transition-colors duration-150 disabled:opacity-40 cursor-pointer", !isGlassTheme && "bg-white/85 dark:bg-slate-900/85 border-[#8b6f47]/25 dark:border-white/15 shadow-xs")}
                  title="Treo đơn"
                >
                  <Pause size={18} strokeWidth={2.5} />
                </button>

                {effectivePayMethod === "Transfer" && (
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    disabled={effectiveTotal <= 0}
                    style={{ ...buttonGlassStyle, ...getButtonComputedStyle(cartColorConfig, 'save') }}
                    className={cn("w-12 h-12 text-primary rounded-2xl flex items-center justify-center border hover:border-primary/40 hover:bg-primary/5 active:scale-95 transition-colors duration-150 disabled:opacity-40 cursor-pointer", !isGlassTheme && "bg-white/85 dark:bg-slate-900/85 border-[#8b6f47]/25 dark:border-white/15 shadow-xs")}
                    title="Hiện mã VietQR thanh toán"
                  >
                    <QrCode size={19} strokeWidth={2.5} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onSaveOrder(false)}
                  disabled={cart.length === 0 || isSaving}
                  style={{ ...buttonGlassStyle, ...getButtonComputedStyle(cartColorConfig, 'save') }}
                  className={cn("w-12 h-12 text-primary dark:text-emerald-400 rounded-2xl flex items-center justify-center border hover:border-primary/40 hover:bg-primary/5 active:scale-95 transition-colors duration-150 disabled:opacity-40 cursor-pointer", !isGlassTheme && "bg-white/85 dark:bg-slate-900/85 border-[#8b6f47]/25 dark:border-white/15 shadow-xs")}
                  title="Lưu đơn"
                >
                  {isSaving ? (
                    <div className="w-5 h-5 border-2 border-[#2d5016]/20 border-t-[#2d5016] dark:border-emerald-400/20 dark:border-t-emerald-400 rounded-full animate-spin" />
                  ) : (
                    <Save size={20} strokeWidth={2.5} />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onSaveAndPrintOrder(true)}
                  disabled={cart.length === 0 || isSaving}
                  style={{ backgroundImage: 'var(--button-gradient)', ...getButtonComputedStyle(cartColorConfig, 'save_print') }}
                  className="w-12 h-12 bg-primary hover:opacity-92 active:scale-95 text-white rounded-2xl flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_24px_-4px_rgba(var(--primary-rgb,45,80,22),0.45)] disabled:opacity-30 disabled:pointer-events-none transition-opacity duration-150 relative overflow-hidden group/print-mini border border-primary/55 cursor-pointer"
                  title="Lưu & In đơn"
                >
                  {isSaving ? (
                    <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Printer size={21} strokeWidth={2.5} className="relative z-10" />
                  )}
                </button>

                {onToggleTheme && (
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    style={{ ...buttonGlassStyle, ...getButtonComputedStyle(cartColorConfig, 'theme') }}
                    className={cn("w-12 h-12 text-primary dark:text-foreground border hover:border-primary/40 hover:bg-primary/5 active:scale-95 transition-colors duration-150 cursor-pointer rounded-2xl flex items-center justify-center", !isGlassTheme && "bg-white/85 dark:bg-slate-900/85 border-[#8b6f47]/25 dark:border-white/15 shadow-xs")}
                    title="Chuyển đổi giao diện Sáng / Tối"
                  >
                    <ArrowLeftRight size={18} strokeWidth={2.5} />
                  </button>
                )}
              </div>
        </div>
      </div>
      <InvoiceQrModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        amount={effectiveTotal}
        oldDebt={debtBeforeOrder}
        orderId={orderId}
        partnerName={effectivePartnerName}
        partner={partner}
        order={{
          id: orderId || 'TAM',
          display_id: orderId || 'TAM',
          date: new Date().toISOString(),
          partner_name: effectivePartnerName || 'Khách lẻ',
          partner_phone: partner?.phone || '',
          partner: partner || null,
          total_amount: effectiveTotal,
          amount_paid: paymentMethod === 'Debt' ? (Number(amountPaid) || 0) : effectiveTotal,
          old_debt: Number(debtBeforeOrder) || 0,
          payment_method: paymentMethod || 'Transfer',
          type: 'Sale',
          note: orderNote || '',
          details: (isRemoteInspect ? (remoteState?.cart || []) : (cart || [])).map((it) => ({
            product_id: it.product_id || it.id,
            product_name: it.product_name || it.name || '',
            unit: it.unit || '',
            quantity: Number(it.quantity) || 0,
            price: Number(it.price ?? it.sale_price) || 0,
            total_price: (Number(it.quantity) || 0) * (Number(it.price ?? it.sale_price) || 0),
          })),
        }}
      />
    </div>
  );
});

export default POSSummaryPanel;
