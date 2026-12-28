import React, { useRef, useEffect, memo, useMemo } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { 
  Sprout, Phone, Package, MapPin, Wallet, Truck, 
  RefreshCcw, History, Activity, ChevronDown, TrendingUp,
  ArrowLeftRight, ArrowRight, Coins, Landmark
} from 'lucide-react';
import { formatNumber, cn } from '@/lib/utils';
import OrderNotePopup from '@/components/widgets/OrderNotePopup';
import ShippingInfoPopup from '@/components/widgets/ShippingInfoPopup';
import { 
  getBubbleComputedStyle, 
  getButtonComputedStyle, 
  getBubbleBadgeStyle,
  getBadgeComputedStyle 
} from '@/components/modals/CartColorCustomizerModal';
import { checkIsAdmin } from '@/lib/auth';
import { sakugaVfx } from '@/lib/sakugaVfx';
import { useCardGlassStyle, useGlassTheme } from '@/utils/cardGlassStyle';
import AnimatedNumber from '@/components/widgets/AnimatedNumber';

/**
 * POSFloatingBubbles - High-performance isolated component for floating summary bubbles
 * Separated from main POSPage to prevent full-page layout recalculations during order switches and partner updates.
 */
function POSFloatingBubbles({
  partner,
  livePartner,
  debtBeforeOrder = 0,
  debtAfterOrder = 0,
  isRemoteInspect = false,
  remoteState = null,
  cartColorConfig,
  onOpenPartnerHistory,
  onOpenPartnerSearch,

  hasFertilizer = false,
  fertilizerItems = [],
  onOpenDeliveryReminder,

  orderNote = '',
  isNoteOpen = false,
  onToggleNote,
  onCloseNote,
  onChangeOrderNote,

  shippingStatus = null,
  shippingAddress = '',
  shippingPhone = '',
  onToggleShipping,
  onCloseShipping,
  onSaveShipping,

  paymentMethod = 'Cash',
  onSelectPaymentMethod,
  amountPaid = 0,
  onChangeAmountPaid,
  amountPaidInputRef,
  cashGiven = 0,
  onChangeCashGiven,
  cashGivenInputRef,

  totalAmount = 0,
  isProfitRevealed = false,
  isAdmin: propIsAdmin,
  cart = [],
  currentProduct = null,
  onMouseDownProfit,
  onMouseUpProfit,
  orderProfit = 0,

  canScrollDown = false,
  onScrollDownCart,
  cartScrollContainerRef
}) {
  const internalAmountPaidRef = useRef(null);
  const activeAmountPaidRef = amountPaidInputRef || internalAmountPaidRef;

  const isClassic = cartColorConfig?.bubbleLayoutStyle === 'classic';
  const isAdmin = propIsAdmin !== undefined ? propIsAdmin : (() => {
    try {
      const u = JSON.parse(sessionStorage.getItem('user') || '{}');
      return checkIsAdmin(u?.role);
    } catch (e) {
      return false;
    }
  })();
  const partnerStyle = useMemo(() => getBubbleComputedStyle(cartColorConfig, 'partner'), [cartColorConfig]);
  const cashStyle = useMemo(() => getBubbleComputedStyle(cartColorConfig, 'cash'), [cartColorConfig]);
  const totalStyle = useMemo(() => getBubbleComputedStyle(cartColorConfig, 'total'), [cartColorConfig]);
  const paymentStyle = useMemo(() => getBubbleComputedStyle(cartColorConfig, 'payment'), [cartColorConfig]);
  const deliveryBadgeStyle = useMemo(() => getBadgeComputedStyle(cartColorConfig, 'delivery'), [cartColorConfig]);
  const isGlassTheme = useGlassTheme();
  const bubbleGlassStyle = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });

  const effectiveTotal = isRemoteInspect 
    ? remoteState?.total_amount || (remoteState?.cart || []).reduce((acc, it) => acc + (Number(it.price || it.sale_price) || 0) * (Number(it.quantity) || 1), 0)
    : totalAmount;

  const hasPartner = !!(partner || isRemoteInspect);
  const rawPayMethod = isRemoteInspect ? remoteState?.payment_method || "Cash" : paymentMethod;
  const currentPayMethod = (!hasPartner && rawPayMethod === "Debt") ? "Cash" : rawPayMethod;
  const isCash = currentPayMethod === "Cash";
  const isTransfer = currentPayMethod === "Transfer";
  const isDebt = currentPayMethod === "Debt";
  const effectiveCashGiven = isRemoteInspect ? remoteState?.cash_given || 0 : cashGiven;
  const effectiveAmountPaid = isRemoteInspect ? (isDebt ? remoteState?.amount_paid || 0 : effectiveTotal) : amountPaid;
  const effectiveDebtBefore = isRemoteInspect ? (livePartner?.debt_balance || partner?.debt_balance || 0) : debtBeforeOrder;
  const effectiveDebtAfter = isRemoteInspect
    ? (isDebt ? effectiveDebtBefore + (effectiveTotal >= 0 ? effectiveTotal - effectiveAmountPaid : effectiveTotal + effectiveAmountPaid) : effectiveDebtBefore)
    : debtAfterOrder;

  // Strict layoutDependency keys: Framer Motion skips all DOM FLIP measurements during cart edits/typing
  const leftLayoutKey = `${partner?.id || (isRemoteInspect ? 'remote' : 'retail')}-${isClassic ? 1 : 0}-${hasFertilizer ? 1 : 0}`;
  const rightLayoutKey = `${hasPartner ? 1 : 0}-${isClassic ? 1 : 0}-${currentPayMethod}-${cashGiven > 0 ? 1 : 0}`;

  return (
    <m.div
      key="pos-floating-bubbles"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] } }}
      exit={{ opacity: 0, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
      className="absolute inset-0 pointer-events-none z-[110]"
    >
      {/* 1. Floating Partner Bubble (Bottom-Left) */}
      <m.div
        key="partner-bubble"
        id="partner-bubble"
        data-bubble="partner"
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
          transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
        }}
        exit={{
          opacity: 0,
          scale: 0.94,
          y: 12,
          transition: { duration: 0.14, ease: [0.4, 0, 1, 1] }
        }}
        style={{ willChange: "transform, opacity", transformOrigin: "bottom left" }}
        className={cn("transform-gpu absolute z-[110] pointer-events-none flex flex-col items-start gap-2.5", cartColorConfig?.splitFrameAboveBubbles ? "bottom-0 left-0" : "bottom-2.5 left-2.5")}
      >
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <div className="relative group/partner-wrapper">
            {/* Prominent Fertilizer Delivery Reminder Button perched on top of Partner Bubble */}
            <AnimatePresence>
              {isClassic && hasFertilizer && (
                <m.div
                  key="fertilizer-delivery-reminder-badge"
                  initial={{ opacity: 0, scale: 0.85, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.85, y: 4 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                  className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-30 pointer-events-auto"
                >
                  <m.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={e => {
                      e.stopPropagation();
                      onOpenDeliveryReminder?.();
                    }}
                    style={deliveryBadgeStyle}
                    className="relative overflow-hidden flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-emerald-600 via-[#2d5016] to-[#1d380e] text-white shadow-[0_6px_20px_rgba(45,80,22,0.45)] border-2 border-emerald-300 dark:border-emerald-400 cursor-pointer select-none group/fert hover:brightness-110 active:shadow-sm transition-all whitespace-nowrap"
                    title={`Có mua phân bón (${fertilizerItems?.length || 1} loại)! Bấm để tạo nhanh nhắc nhở chở phân cho ${partner ? partner.name : 'Khách lẻ'}`}
                  >
                    <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0 shadow-xs" />
                    <Truck 
                      size={13} 
                      strokeWidth={2.8} 
                      className="text-white transition-transform shrink-0" 
                      style={deliveryBadgeStyle?.color ? { color: deliveryBadgeStyle.color } : undefined} 
                    />
                    <span 
                      className="text-[10px] font-black uppercase tracking-wider text-white whitespace-nowrap" 
                      style={deliveryBadgeStyle?.color ? { color: deliveryBadgeStyle.color } : undefined}
                    >
                      Nhắc Chở Phân ({fertilizerItems?.length || 1})
                    </span>
                  </m.button>
                </m.div>
              )}
            </AnimatePresence>

            <m.div
              key="partner-card-bubble"
              id="partner-card-bubble"
              data-bubble="partner"
              layout
              layoutDependency={leftLayoutKey}
              transition={{ layout: { type: "spring", stiffness: 380, damping: 28, mass: 0.9 } }}
              onClick={e => {
                e.stopPropagation();
                if (partner) {
                  onOpenPartnerHistory?.();
                } else {
                  onOpenPartnerSearch?.();
                }
              }}
              style={{ ...bubbleGlassStyle, ...partnerStyle }}
              className={cn(
                "flex group/partner-bubble cursor-pointer transition-[border-color,background-color] duration-150 relative overflow-hidden",
                isGlassTheme
                  ? "rounded-[1.375rem] border hover:border-primary/50 dark:hover:border-emerald-400/50"
                  : "rounded-2xl border-2 border-[#8b6f47]/40 dark:border-[#d4a574]/35 bg-[#fbf9f4] dark:bg-[#1a1e17] hover:border-primary shadow-[0_10px_22px_-2px_rgba(139,111,71,0.24)]",
                isClassic ? "p-3 px-5 min-h-[74px] items-start" : "h-[74px] px-4 items-center"
              )}
            >
              <m.div
                layout="position"
                layoutDependency={leftLayoutKey}
                transition={{ layout: { type: "spring", stiffness: 380, damping: 28, mass: 0.9 } }}
                className={cn(
                  "flex flex-col justify-center h-full relative z-10",
                  (partner || isRemoteInspect) 
                    ? (isClassic ? "min-w-[190px] max-w-[320px] sm:max-w-[360px]" : "min-w-[170px] max-w-[280px] sm:max-w-[320px]") 
                    : "min-w-[130px] max-w-[200px]"
                )}
              >
                <div className="flex items-center justify-between gap-1.5 leading-none mb-1">
                  <div 
                    className="text-[9px] font-black uppercase tracking-[0.15em] text-[#8b6f47] dark:text-[#d4a574]" 
                    style={partnerStyle?.color ? { color: partnerStyle.color } : undefined}
                  >
                    Đối tác / Khách hàng
                  </div>
                  {isRemoteInspect ? (
                    <span className="px-1.5 py-0.5 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 rounded-md text-[8.5px] font-black tracking-wider shrink-0 border border-emerald-500/20">
                      MÁY TRẠM
                    </span>
                  ) : (
                    partner && (
                      <span 
                        className={cn(
                          "px-1.5 py-0.5 rounded-md text-[8.5px] font-black tracking-wider shrink-0 border transition-all", 
                          !partnerStyle?.color && "bg-[#8b6f47]/15 dark:bg-[#d4a574]/20 text-[#8b6f47] dark:text-[#d4a574] border-[#8b6f47]/30 dark:border-[#d4a574]/30"
                        )}
                        style={partnerStyle?.color ? { 
                          color: partnerStyle.color, 
                          borderColor: `${partnerStyle.color}40`, 
                          backgroundColor: `${partnerStyle.color}20` 
                        } : undefined}
                      >
                        ID: {partner.id}
                      </span>
                    )
                  )}
                </div>

                <div 
                  className="text-sm sm:text-base font-black text-[#2d5016] dark:text-emerald-400 uppercase leading-snug tracking-tight truncate" 
                  style={partnerStyle?.color ? { color: partnerStyle.color } : undefined}
                  title={isRemoteInspect ? remoteState?.partner_name || "Khách bán lẻ" : partner ? partner.name : "Khách bán lẻ"}
                >
                  {isRemoteInspect ? remoteState?.partner_name || "Khách bán lẻ" : partner ? partner.name : "Khách bán lẻ"}
                </div>

                {(livePartner?.phone || livePartner?.address || (isClassic && livePartner?.cccd)) ? (
                  <div 
                    className="flex items-center gap-2 text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate mt-0.5"
                    style={partnerStyle?.color ? { color: partnerStyle.color } : undefined}
                  >
                    {livePartner.phone && (
                      <span className="flex items-center gap-1 shrink-0">
                        <Phone size={10} className="text-[#8b6f47] dark:text-[#d4a574] shrink-0" style={partnerStyle?.color ? { color: partnerStyle.color } : undefined} />
                        <span>{livePartner.phone}</span>
                      </span>
                    )}
                    {isClassic && livePartner.cccd && (
                      <span className="flex items-center gap-1 shrink-0">
                        <Package size={10} className="text-[#8b6f47] dark:text-[#d4a574] shrink-0" style={partnerStyle?.color ? { color: partnerStyle.color } : undefined} />
                        <span>{livePartner.cccd}</span>
                      </span>
                    )}
                    {livePartner.address && (
                      <span className="flex items-center gap-1 min-w-0 truncate">
                        <MapPin size={10} className="text-[#8b6f47] dark:text-[#d4a574] shrink-0" style={partnerStyle?.color ? { color: partnerStyle.color } : undefined} />
                        <span className="truncate">{livePartner.address}</span>
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="text-[9.5px] font-bold text-slate-400 dark:text-slate-500 italic truncate mt-0.5">
                    {partner ? "Bấm xem lịch sử đối tác" : "Bấm tìm khách hàng (F4)"}
                  </div>
                )}

                {/* Classic mode: Debt inside partner card */}
                {isClassic && (isRemoteInspect ? livePartner?.debt_balance || 0 : (debtAfterOrder !== 0 || debtBeforeOrder !== 0)) && (
                  <div 
                    className="w-full mt-1.5 pt-1 border-t border-[#8b6f47]/15 dark:border-[#d4a574]/15" 
                    style={partnerStyle?.color ? { borderColor: `${partnerStyle.color}25` } : undefined}
                  >
                    <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[#8b6f47]/10 dark:bg-white/5 border border-[#8b6f47]/20 dark:border-[#d4a574]/20 shadow-xs" style={partnerStyle?.color ? { borderColor: `${partnerStyle.color}30`, backgroundColor: `${partnerStyle.color}15` } : undefined}>
                      <div className="flex items-center gap-1 text-[9px] font-black uppercase text-[#8b6f47] dark:text-[#d4a574]" style={partnerStyle?.color ? { color: partnerStyle.color } : undefined}>
                        <Wallet size={11} className="shrink-0" style={partnerStyle?.color ? { color: partnerStyle.color } : undefined} />
                        <span>Dư nợ:</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className={cn("text-xs font-black tabular-nums", debtAfterOrder > 0 ? "text-rose-600 dark:text-rose-400" : debtAfterOrder < 0 ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500")}>
                          {formatNumber(Math.abs(debtAfterOrder))}đ
                        </span>
                        <span className={cn("text-[8px] font-black px-1.5 py-0.5 rounded-md", debtAfterOrder > 0 ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20" : debtAfterOrder < 0 ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20" : "bg-slate-500/10 text-slate-500")}>
                          {debtAfterOrder > 0 ? "Khách nợ" : debtAfterOrder < 0 ? "Mình nợ" : "Hết nợ"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </m.div>
            </m.div>
          </div>

          {/* In Classic mode: Show Note & Shipping buttons. In Modern mode: Show docked Debt Delta card */}
          {isClassic ? (
            <>
              {/* Note Bubble Button */}
              <m.div layout="position" layoutDependency={leftLayoutKey} transition={{ layout: { type: "spring", stiffness: 380, damping: 28, mass: 0.9 } }} className="relative group/note-container pointer-events-auto">
                <div
                  id="note-bubble"
                  data-bubble="note"
                  onClick={e => {
                    e.stopPropagation();
                    onToggleNote?.();
                  }}
                  style={getButtonComputedStyle(cartColorConfig, 'note')}
                  className={cn(
                    "w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-150 cursor-pointer border-2 shadow-[0_8px_18px_rgba(139,111,71,0.22)] dark:shadow-[0_8px_18px_rgba(0,0,0,0.6)] active:scale-95", 
                    orderNote || isNoteOpen 
                      ? "bg-gradient-to-tr from-[#2d5016] to-emerald-600 text-white border-[#2d5016] dark:border-emerald-400 shadow-md shadow-[#2d5016]/25" 
                      : "bg-[#fbf9f4] dark:bg-[#1a1e17] text-[#8b6f47] dark:text-[#d4a574] border-[#8b6f47]/40 dark:border-[#d4a574]/35 hover:border-primary dark:hover:border-emerald-400"
                  )}
                  title="Ghi chú hóa đơn"
                >
                  <Package size={18} className={orderNote || isNoteOpen ? "text-white" : "transition-colors"} strokeWidth={2.5} />
                  {orderNote && !isNoteOpen && (
                    <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white dark:border-slate-800" />
                  )}
                </div>
                <OrderNotePopup
                  isOpen={isNoteOpen}
                  initialNote={orderNote}
                  onClose={onCloseNote}
                  onSave={onChangeOrderNote}
                />
              </m.div>

              {/* Shipping Bubble Button */}
              <m.div layout="position" layoutDependency={leftLayoutKey} transition={{ layout: { type: "spring", stiffness: 380, damping: 28, mass: 0.9 } }} className="relative group/ship-container pointer-events-auto">
                <div
                  id="ship-bubble"
                  data-bubble="ship"
                  data-shipping-trigger="true"
                  onClick={e => {
                    e.stopPropagation();
                    onToggleShipping?.();
                  }}
                  style={getButtonComputedStyle(cartColorConfig, 'ship')}
                  className={cn(
                    "w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-150 cursor-pointer border-2 shadow-[0_8px_18px_rgba(139,111,71,0.22)] dark:shadow-[0_8px_18px_rgba(0,0,0,0.6)] active:scale-95", 
                    shippingStatus === "Shipping" 
                      ? "bg-gradient-to-tr from-[#2d5016] to-emerald-600 text-white border-[#2d5016] dark:border-emerald-400 shadow-md shadow-[#2d5016]/25" 
                      : "bg-[#fbf9f4] dark:bg-[#1a1e17] text-[#8b6f47] dark:text-[#d4a574] border-[#8b6f47]/40 dark:border-[#d4a574]/35 hover:border-primary dark:hover:border-emerald-400"
                  )}
                  title="Giao hàng tận nơi"
                >
                  <Truck size={18} strokeWidth={2.5} className={shippingStatus === "Shipping" ? "text-white" : "transition-colors"} />
                  {shippingStatus === "Shipping" && (
                    <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-white dark:border-slate-800" />
                  )}
                </div>
                <ShippingInfoPopup
                  isOpen={shippingStatus === "Shipping"}
                  initialAddress={shippingAddress}
                  initialPhone={shippingPhone}
                  onClose={onCloseShipping}
                  onSave={onSaveShipping}
                />
              </m.div>
            </>
          ) : (
            /* Modern mode: Debt Delta / Change Bubble */
            <m.div
              key="debt-card-bubble"
              id="debt-card-bubble"
              data-bubble="debt"
              layout="position"
              layoutDependency={leftLayoutKey}
              transition={{ layout: { type: "spring", stiffness: 380, damping: 28, mass: 0.9 } }}
              onClick={e => {
                e.stopPropagation();
                if (partner) {
                  onOpenPartnerHistory?.();
                } else {
                  onOpenPartnerSearch?.();
                }
              }}
              style={bubbleGlassStyle}
              className={cn(
                "h-[74px] min-w-[210px] sm:min-w-[230px] p-2.5 px-4 relative overflow-hidden flex flex-col justify-between cursor-pointer group/debt-bubble pointer-events-auto transition-[border-color,background-color] duration-150",
                isGlassTheme
                  ? "rounded-[1.375rem] border hover:border-primary/50 dark:hover:border-emerald-400/50 hover:brightness-105"
                  : "rounded-2xl border-2 border-[#8b6f47]/40 dark:border-[#d4a574]/35 bg-[#fbf9f4] dark:bg-[#1a1e17] hover:border-primary shadow-[0_10px_22px_-2px_rgba(139,111,71,0.24)]"
              )}
              title="Biến động công nợ"
            >
              {/* Top row: Title + Delta Badge */}
              <div className="flex items-center justify-between relative z-10 pt-0.5">
                <span className="text-[9px] font-black text-[#8b6f47] dark:text-[#d4a574] uppercase tracking-wider leading-none flex items-center gap-1">
                  <Wallet size={11} className="shrink-0 text-[#8b6f47] dark:text-[#d4a574]" />
                  <span>{effectiveCashGiven > effectiveTotal ? "Tiền thừa" : "Biến động nợ"}</span>
                </span>
                {effectiveCashGiven > effectiveTotal ? (
                  <m.span
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-[8px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 shadow-[0_0_8px_rgba(245,158,11,0.2)] leading-none"
                  >
                    Thối lại
                  </m.span>
                ) : (
                  <m.span
                    key={effectiveDebtAfter > effectiveDebtBefore ? "up" : effectiveDebtAfter < effectiveDebtBefore ? "down" : "same"}
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={cn(
                      "text-[8px] font-black uppercase px-2 py-0.5 rounded-full transition-all duration-300 leading-none",
                      effectiveDebtAfter > effectiveDebtBefore
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 shadow-[0_0_8px_rgba(244,63,94,0.2)]"
                        : effectiveDebtAfter < effectiveDebtBefore
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shadow-[0_0_8px_rgba(16,185,129,0.2)]"
                        : "bg-black/[0.05] dark:bg-white/[0.05] text-slate-500 dark:text-slate-400"
                    )}
                  >
                    {effectiveDebtAfter > effectiveDebtBefore ? "+ Tăng nợ" : effectiveDebtAfter < effectiveDebtBefore ? "- Giảm nợ" : "Không đổi"}
                  </m.span>
                )}
              </div>

              {/* Bottom row: Before -> Arrow -> After */}
              <div className="flex items-center justify-between gap-1.5 mt-auto relative z-10 pb-0.5">
                {/* Before */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1 leading-none mb-0.5">
                    <span className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase leading-none">Trước</span>
                    {effectiveDebtBefore !== 0 ? (
                      <span className={cn(
                        "text-[7.5px] font-black uppercase px-1 py-0.5 rounded-md border leading-none shrink-0",
                        effectiveDebtBefore > 0 ? "text-rose-600 bg-rose-500/10 border-rose-500/25 dark:text-rose-400" : "text-emerald-600 bg-emerald-500/10 border-emerald-500/25 dark:text-emerald-400"
                      )}>
                        {effectiveDebtBefore > 0 ? "Khách nợ" : "Mình nợ"}
                      </span>
                    ) : (
                      <span className="text-[7.5px] font-bold text-slate-400 dark:text-slate-500 uppercase shrink-0 leading-none">Hết nợ</span>
                    )}
                  </div>
                  <m.div
                    key={Math.abs(effectiveDebtBefore)}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.25 }}
                    className={cn(
                      "text-xs font-black tracking-tight tabular-nums truncate leading-tight",
                      effectiveDebtBefore > 0 ? "text-rose-500" : effectiveDebtBefore < 0 ? "text-emerald-500" : "text-slate-500 dark:text-slate-400"
                    )}
                  >
                    {formatNumber(Math.abs(effectiveDebtBefore))}
                    <span className="text-[9px] font-normal ml-0.5">đ</span>
                  </m.div>
                </div>

                {/* Arrow */}
                <div className="flex items-center justify-center w-5 h-5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-muted-foreground shrink-0 shadow-2xs">
                  <ArrowRight size={10} strokeWidth={2.5} />
                </div>

                {/* After */}
                <div className="flex-1 min-w-0 text-right">
                  <div className="flex items-center justify-end gap-1 leading-none mb-0.5">
                    {effectiveCashGiven > effectiveTotal ? (
                      <span className="text-[7.5px] font-black uppercase px-1 py-0.5 rounded-md border bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300 leading-none shrink-0">
                        Thối lại
                      </span>
                    ) : effectiveDebtAfter !== 0 ? (
                      <span className={cn(
                        "text-[7.5px] font-black uppercase px-1 py-0.5 rounded-md border leading-none shrink-0",
                        effectiveDebtAfter > 0 ? "text-rose-600 bg-rose-500/10 border-rose-500/25 dark:text-rose-400" : "text-emerald-600 bg-emerald-500/10 border-emerald-500/25 dark:text-emerald-400"
                      )}>
                        {effectiveDebtAfter > 0 ? "Khách nợ" : "Mình nợ"}
                      </span>
                    ) : (
                      <span className="text-[7.5px] font-black uppercase px-1 py-0.5 rounded-md border bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400 leading-none shrink-0">
                        Hết nợ
                      </span>
                    )}
                    <span className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase leading-none">Sau đơn</span>
                  </div>
                  <m.div
                    key={effectiveCashGiven > effectiveTotal ? Math.max(0, effectiveCashGiven - effectiveTotal) : Math.abs(effectiveDebtAfter)}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.25 }}
                    className={cn(
                      "text-xs sm:text-sm font-black tracking-tight tabular-nums truncate leading-tight",
                      effectiveCashGiven > effectiveTotal
                        ? "text-amber-700 dark:text-amber-400"
                        : effectiveDebtAfter > 0
                        ? "text-rose-600 dark:text-rose-400"
                        : effectiveDebtAfter < 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-slate-800 dark:text-white"
                    )}
                  >
                    {formatNumber(effectiveCashGiven > effectiveTotal ? Math.max(0, effectiveCashGiven - effectiveTotal) : Math.abs(effectiveDebtAfter))}
                    <span className="text-[9px] font-normal ml-0.5">đ</span>
                  </m.div>
                </div>
              </div>
            </m.div>
          )}
        </div>
      </m.div>

      {/* 2. Floating Total & Payment Bubbles (Bottom-Right) */}
      <m.div
        key="total-bubble"
        id="total-bubble"
        data-bubble="total-container"
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
          transition: { duration: 0.24, delay: 0.03, ease: [0.22, 1, 0.36, 1] }
        }}
        exit={{
          opacity: 0,
          scale: 0.94,
          y: 12,
          transition: { duration: 0.14, ease: [0.4, 0, 1, 1] }
        }}
        style={{ willChange: "transform, opacity", transformOrigin: "bottom right" }}
        className={cn("transform-gpu absolute z-[110] pointer-events-none flex items-end gap-2", cartColorConfig?.splitFrameAboveBubbles ? "bottom-0 right-0" : "bottom-2.5 right-2.5")}
      >
        <AnimatePresence mode="popLayout" initial={false}>
        {/* In Classic mode: Show Cash Given (F1) Bubble when isCash */}
        {isClassic && isCash && (
          <m.div
            key="cash-bubble"
            id="cash-bubble"
            data-bubble="cash"
            layout
            layoutDependency={rightLayoutKey}
            initial={{ opacity: 0, scale: 0.92, x: 16 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.92, x: 16, transition: { duration: 0.15, ease: [0.4, 0, 1, 1] } }}
            transition={{
              layout: { type: "spring", stiffness: 420, damping: 30, mass: 0.85 },
              type: "spring",
              stiffness: 420,
              damping: 28
            }}
            style={{ ...bubbleGlassStyle, ...cashStyle }}
            onClick={() => {
              cashGivenInputRef?.current?.focus();
              cashGivenInputRef?.current?.select();
            }}
            className={cn(
              "transform-gpu pointer-events-auto flex items-center group/cash-calculator cursor-pointer transition-[border-color,background-color,box-shadow] duration-150 py-1.5 px-3 relative overflow-hidden min-w-[175px] h-[60px]",
              isGlassTheme
                ? "rounded-[1.375rem] border hover:border-primary/50 dark:hover:border-emerald-400/50"
                : "rounded-2xl border-[1.5px] border-[#8b6f47]/35 dark:border-[#d4a574]/30 bg-[#fbf9f4] dark:bg-[#1a1e17] hover:border-primary dark:hover:border-emerald-400 shadow-[0_6px_16px_-4px_rgba(139,111,71,0.2)] dark:shadow-[0_8px_18px_-4px_rgba(0,0,0,0.6)]"
            )}
          >
            <RefreshCcw 
              className={cn(
                "absolute -right-2.5 -bottom-2.5 w-14 h-14 -rotate-12 transition-transform pointer-events-none select-none",
                isGlassTheme ? "text-primary/[0.07] dark:text-emerald-400/[0.08]" : "text-[#8b6f47]/8 dark:text-[#d4a574]/8"
              )}
              style={cashStyle?.color ? { color: cashStyle.color, opacity: 0.08 } : undefined} 
            />
            <div className="flex flex-col justify-center h-full relative z-10 w-full">
              <span 
                className={cn(
                  "text-[8.5px] font-black uppercase tracking-[0.12em] mb-0.5 leading-none whitespace-nowrap",
                  isGlassTheme ? "text-slate-500 dark:text-slate-400" : "text-[#8b6f47] dark:text-[#d4a574]"
                )}
                style={cashStyle?.color ? { color: cashStyle.color } : undefined}
              >
                Khách đưa (F1)
              </span>
              <div className="flex items-center gap-2">
                <div className="relative flex items-center min-w-[60px] group/input-wrapper">
                  <span className="invisible whitespace-pre font-black text-base px-0.5 pointer-events-none tabular-nums select-none">
                    {formatNumber(cashGiven) || "0"}
                  </span>
                  <input 
                    id="cash-given-compact" 
                    ref={cashGivenInputRef} 
                    type="text" 
                    style={cashStyle?.color ? { color: cashStyle.color } : undefined} 
                    className={cn(
                      "absolute inset-0 w-full h-full bg-transparent border-b outline-none font-black text-base p-0 tabular-nums transition-all z-10",
                      isGlassTheme
                        ? "border-primary/25 dark:border-emerald-400/25 focus:border-primary dark:focus:border-emerald-400 text-primary dark:text-emerald-400"
                        : "border-[#8b6f47]/30 focus:border-[#2d5016] dark:focus:border-emerald-400 text-[#2d5016] dark:text-emerald-400"
                    )}
                    value={formatNumber(cashGiven)} 
                    autoComplete="off" 
                    onChange={e => onChangeCashGiven?.(parseFloat(e.target.value.replace(/,/g, "")) || 0)} 
                    onFocus={e => e.target.select()} 
                  />
                </div>
                {cashGiven > 0 && (
                  <div className={cn(
                    "flex flex-col items-end border-l pl-2 overflow-hidden",
                    isGlassTheme ? "border-black/[0.08] dark:border-white/[0.1]" : "border-[#8b6f47]/20 dark:border-[#d4a574]/20"
                  )}>
                    <span 
                      className={cn(
                        "text-[7px] font-black uppercase leading-none mb-0.5 whitespace-nowrap",
                        isGlassTheme ? "text-slate-500 dark:text-slate-400" : "text-[#8b6f47] dark:text-[#d4a574]"
                      )}
                      style={cashStyle?.color ? { color: cashStyle.color } : undefined}
                    >
                      Tiền thối
                    </span>
                    <span className={cn("text-sm font-black tabular-nums leading-none transition-colors", cashGiven > effectiveTotal ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400 opacity-50")}>
                      {formatNumber(Math.max(0, cashGiven - effectiveTotal))}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </m.div>
        )}

        {/* In Debt mode: Show Amount Paid (F1) Bubble */}
        {isDebt && (
          <m.div
            key="debt-payment-bubble"
            id="debt-payment-bubble"
            data-bubble="debt-payment"
            layout
            layoutDependency={rightLayoutKey}
            initial={{ opacity: 0, scale: 0.92, x: 16 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.92, x: 16, transition: { duration: 0.15, ease: [0.4, 0, 1, 1] } }}
            transition={{
              layout: { type: "spring", stiffness: 420, damping: 30, mass: 0.85 },
              type: "spring",
              stiffness: 420,
              damping: 28
            }}
            style={{ ...bubbleGlassStyle, ...cashStyle }}
            onClick={() => {
              activeAmountPaidRef?.current?.focus();
              activeAmountPaidRef?.current?.select();
            }}
            className={cn(
              "transform-gpu pointer-events-auto flex items-center group/pay-calculator cursor-pointer transition-[border-color,background-color,box-shadow] duration-150 py-1.5 px-3 relative overflow-hidden min-w-[200px] h-[60px]",
              isGlassTheme
                ? "rounded-[1.375rem] border hover:border-primary/50 dark:hover:border-emerald-400/50"
                : "rounded-2xl border-[1.5px] border-[#8b6f47]/35 dark:border-[#d4a574]/30 bg-[#fbf9f4] dark:bg-[#1a1e17] hover:border-primary dark:hover:border-emerald-400 shadow-[0_6px_16px_-4px_rgba(139,111,71,0.2)] dark:shadow-[0_8px_18px_-4px_rgba(0,0,0,0.6)]"
            )}
          >
            <Coins 
              className={cn(
                "absolute -right-2.5 -bottom-2.5 w-14 h-14 -rotate-12 transition-transform pointer-events-none select-none",
                isGlassTheme ? "text-primary/[0.07] dark:text-emerald-400/[0.08]" : "text-[#8b6f47]/8 dark:text-[#d4a574]/8"
              )}
              style={cashStyle?.color ? { color: cashStyle.color, opacity: 0.08 } : undefined} 
            />
            <div className="flex flex-col justify-between h-full relative z-10 w-full py-0.5">
              <div className="flex items-center justify-between leading-none gap-2">
                <span 
                  className={cn(
                    "text-[8.5px] font-black uppercase tracking-[0.1em] whitespace-nowrap",
                    isGlassTheme ? "text-slate-500 dark:text-slate-400" : "text-[#8b6f47] dark:text-[#d4a574]"
                  )}
                  style={cashStyle?.color ? { color: cashStyle.color } : undefined}
                >
                  Thanh toán (F1)
                </span>
                <div className="flex items-center gap-1 z-20">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeAmountPaid?.(effectiveTotal);
                    }}
                    className={cn(
                      "px-1.5 py-[1.5px] rounded-full text-[7.5px] font-black uppercase tracking-wider border transition-colors cursor-pointer active:scale-95 leading-tight",
                      isGlassTheme
                        ? "bg-primary/12 hover:bg-primary text-primary hover:text-white border-primary/25"
                        : "bg-emerald-600/15 hover:bg-emerald-600 text-emerald-700 hover:text-white dark:text-emerald-400 dark:hover:text-white border-emerald-500/30 rounded-md"
                    )}
                    title="Khách trả toàn bộ tiền đơn này"
                  >
                    Trả hết
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeAmountPaid?.(0);
                    }}
                    className={cn(
                      "px-1.5 py-[1.5px] rounded-full text-[7.5px] font-black uppercase tracking-wider border transition-colors cursor-pointer active:scale-95 leading-tight",
                      isGlassTheme
                        ? "bg-rose-500/12 hover:bg-rose-500 text-rose-600 dark:text-rose-400 hover:text-white border-rose-500/25"
                        : "bg-rose-600/15 hover:bg-rose-600 text-rose-700 hover:text-white dark:text-rose-400 dark:hover:text-white border-rose-500/30 rounded-md"
                    )}
                    title="Khách nợ toàn bộ (trả 0đ)"
                  >
                    Nợ hết
                  </button>
                </div>
              </div>
              <div className="flex items-end justify-between gap-2.5">
                <div className="relative flex items-center min-w-[68px] group/input-wrapper flex-1">
                  <span className="invisible whitespace-pre font-black text-base px-0.5 pointer-events-none tabular-nums select-none leading-none">
                    {formatNumber(effectiveAmountPaid) || "0"}
                  </span>
                  <input 
                    id="debt-amount-paid-compact" 
                    ref={activeAmountPaidRef} 
                    type="text" 
                    readOnly={isRemoteInspect}
                    style={cashStyle?.color ? { color: cashStyle.color } : undefined} 
                    className={cn(
                      "absolute inset-0 w-full h-full bg-transparent border-b outline-none font-black text-base p-0 tabular-nums leading-none transition-colors z-10",
                      isGlassTheme
                        ? "border-primary/25 dark:border-emerald-400/25 focus:border-primary dark:focus:border-emerald-400 text-primary dark:text-emerald-400"
                        : "border-[#8b6f47]/30 focus:border-[#2d5016] dark:focus:border-emerald-400 text-[#2d5016] dark:text-emerald-400",
                      isRemoteInspect && "opacity-75 cursor-not-allowed"
                    )}
                    value={formatNumber(effectiveAmountPaid)} 
                    autoComplete="off" 
                    onChange={e => onChangeAmountPaid?.(parseFloat(e.target.value.replace(/,/g, "")) || 0)} 
                    onFocus={e => e.target.select()} 
                  />
                </div>
                <div className={cn(
                  "flex flex-col items-end border-l pl-2.5 overflow-hidden shrink-0",
                  isGlassTheme ? "border-black/[0.08] dark:border-white/[0.1]" : "border-[#8b6f47]/20 dark:border-[#d4a574]/20"
                )}>
                  <span 
                    className={cn(
                      "text-[7px] font-black uppercase leading-none mb-0.5 whitespace-nowrap",
                      isGlassTheme ? "text-slate-500 dark:text-slate-400" : "text-[#8b6f47] dark:text-[#d4a574]"
                    )}
                    style={cashStyle?.color ? { color: cashStyle.color } : undefined}
                  >
                    {effectiveAmountPaid > effectiveTotal ? "Giảm nợ cũ" : "Còn nợ đơn"}
                  </span>
                  <span className={cn(
                    "text-sm font-black tabular-nums leading-none transition-colors", 
                    effectiveAmountPaid > effectiveTotal 
                      ? "text-sky-600 dark:text-sky-400" 
                      : ((effectiveTotal - effectiveAmountPaid) > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")
                  )}>
                    {formatNumber(effectiveAmountPaid > effectiveTotal ? (effectiveAmountPaid - effectiveTotal) : Math.max(0, effectiveTotal - effectiveAmountPaid))}
                  </span>
                </div>
              </div>
            </div>
          </m.div>
        )}
        </AnimatePresence>

        <AnimatePresence mode="popLayout" initial={false}>
        {/* Payment Toggle Pill: Retail = Cash + Transfer; Named Partner = Cash + Transfer + Debt */}
        {(() => {
          const activeIndex = hasPartner
            ? (isCash ? 0 : isTransfer ? 1 : 2)
            : (isCash ? 0 : 1);
          const pillWidth = hasPartner ? "w-[calc(33.333%-2.67px)]" : "w-[calc(50%-4px)]";
          return (
          <m.div
            key="payment-toggle-bubble"
            data-bubble="payment"
            layout="position"
            layoutDependency={rightLayoutKey}
            initial={{ opacity: 0, scale: 0.92, x: 16 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.92, x: 16, transition: { duration: 0.15, ease: [0.4, 0, 1, 1] } }}
            transition={{
              layout: { type: "spring", stiffness: 420, damping: 30, mass: 0.85 },
              type: "spring",
              stiffness: 420,
              damping: 28
            }}
            style={{ ...bubbleGlassStyle, ...paymentStyle }}
            className={cn(
              hasPartner ? "w-[206px]" : "w-[144px]",
              "pointer-events-auto flex items-center p-1 group/payment-toggle relative h-[60px] transition-[width,border-color,background-color] duration-200",
              isGlassTheme
                ? "rounded-[1.375rem] border hover:border-primary/50 dark:hover:border-emerald-400/50"
                : "bg-[#fbf9f4] dark:bg-[#1a1e17] rounded-2xl border-[1.5px] border-[#8b6f47]/35 dark:border-[#d4a574]/30 shadow-[0_6px_16px_-4px_rgba(139,111,71,0.2)] dark:shadow-[0_8px_18px_-4px_rgba(0,0,0,0.6)] hover:border-primary dark:hover:border-emerald-400"
            )}
          >
            <div
              className={cn(
                "manga-payment-pill absolute top-1 bottom-1 left-1 shadow-md z-0 pointer-events-none transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
                pillWidth,
                isGlassTheme ? "rounded-[1.125rem]" : "rounded-xl"
              )}
              style={{
                ...getBubbleBadgeStyle(cartColorConfig, 'payment'),
                transform: `translate3d(${activeIndex * 100}%, 0, 0)`
              }}
            />
            <button
              type="button"
              data-payment-active={isCash ? "true" : "false"}
              onClick={e => {
                e.stopPropagation();
                if (!isCash) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  sakugaVfx.smearSplash(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, -1, "TIỀN MẶT!");
                }
                onSelectPaymentMethod?.("Cash");
              }}
              style={{
                color: isCash 
                  ? (getBubbleBadgeStyle(cartColorConfig, "payment").color || "#ffffff") 
                  : (paymentStyle?.color || undefined)
              }}
              className={cn("flex-1 h-full rounded-lg flex flex-col items-center justify-center transition-colors duration-200 relative z-10 gap-0.5 cursor-pointer", isCash ? "" : "text-[#8b6f47] dark:text-[#d4a574] hover:text-primary dark:hover:text-emerald-400")}
            >
              <RefreshCcw size={12} className={cn("transition-transform duration-300", isCash ? "opacity-100 scale-110 rotate-0" : "opacity-45 scale-95 -rotate-45")} />
              <span className="text-[8.5px] font-black uppercase tracking-wider leading-none whitespace-nowrap">Tiền mặt</span>
            </button>
            <button
              type="button"
              data-payment-active={isTransfer ? "true" : "false"}
              onClick={e => {
                e.stopPropagation();
                if (!isTransfer) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  sakugaVfx.smearSplash(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, 1, "CHUYỂN KHOẢN!");
                }
                onSelectPaymentMethod?.("Transfer");
              }}
              style={{
                color: isTransfer 
                  ? (getBubbleBadgeStyle(cartColorConfig, "payment").color || "#ffffff") 
                  : (paymentStyle?.color || undefined)
              }}
              className={cn("flex-1 h-full rounded-lg flex flex-col items-center justify-center transition-colors duration-200 relative z-10 gap-0.5 cursor-pointer", isTransfer ? "" : "text-[#8b6f47] dark:text-[#d4a574] hover:text-blue-600 dark:hover:text-blue-400")}
            >
              <Landmark size={12} className={cn("transition-transform duration-300", isTransfer ? "opacity-100 scale-110" : "opacity-45 scale-95")} />
              <span className="text-[8.5px] font-black uppercase tracking-wider leading-none whitespace-nowrap">C/K</span>
            </button>
            {hasPartner && (
              <button
                type="button"
                data-payment-active={isDebt ? "true" : "false"}
                onClick={e => {
                  e.stopPropagation();
                  if (!isDebt) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    sakugaVfx.smearSplash(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, 1, "GHI NỢ!");
                  }
                  onSelectPaymentMethod?.("Debt");
                }}
                style={{
                  color: isDebt 
                    ? (getBubbleBadgeStyle(cartColorConfig, "payment").color || "#ffffff") 
                    : (paymentStyle?.color || undefined)
                }}
                className={cn("flex-1 h-full rounded-lg flex flex-col items-center justify-center transition-colors duration-200 relative z-10 gap-0.5 cursor-pointer", isDebt ? "" : "text-[#8b6f47] dark:text-[#d4a574] hover:text-primary dark:hover:text-emerald-400")}
              >
                <History size={12} className={cn("transition-transform duration-300", isDebt ? "opacity-100 scale-110 rotate-0" : "opacity-45 scale-95 rotate-12")} />
                <span className="text-[8.5px] font-black uppercase tracking-wider leading-none whitespace-nowrap">Ghi nợ</span>
              </button>
            )}
          </m.div>
          );
        })()}
        </AnimatePresence>

        {/* Total Amount Bubble Wrapper (relative for zero-reflow floating Secret Profit card) */}
        <div className="relative pointer-events-auto">
          {/* Pure-GPU Secret Profit Popover (always mounted, zero layout reflow, 60/120fps) */}
          {isAdmin && (
            <div
              aria-hidden={!isProfitRevealed}
              style={{
                willChange: "transform, opacity",
                transformOrigin: "bottom right",
                transform: isProfitRevealed
                  ? "translate3d(0, 0, 0) scale(1)"
                  : "translate3d(0, 8px, 0) scale(0.94)",
                opacity: isProfitRevealed ? 1 : 0,
                visibility: isProfitRevealed ? "visible" : "hidden",
                transition: isProfitRevealed
                  ? "transform 170ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease-out, visibility 0ms linear 0ms"
                  : "transform 120ms cubic-bezier(0.4, 0, 1, 1), opacity 100ms ease-in, visibility 0ms linear 120ms",
              }}
              className="absolute bottom-full right-0 mb-2 pointer-events-none select-none z-30 min-w-[215px] px-3.5 py-2.5 rounded-2xl bg-gradient-to-br from-[#2d5016] via-[#3c6c1e] to-[#1a350c] text-white border border-[#5a8f36]/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_24px_-6px_rgba(26,53,12,0.5)] flex items-center justify-between gap-3"
            >
              <div className="flex flex-col items-start text-left">
                <span className="text-[8.5px] font-black uppercase tracking-[0.16em] text-emerald-200/90 flex items-center gap-1.5 leading-none mb-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 inline-block" />
                  Lợi nhuận đơn
                </span>
                <span className="text-lg font-black text-white tabular-nums leading-none">
                  +{formatNumber(orderProfit)}
                  <span className="text-xs font-bold opacity-80 ml-0.5">đ</span>
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[10px] font-black bg-white/15 text-emerald-100 border border-white/15 tabular-nums shrink-0">
                <TrendingUp size={11} className="text-emerald-200" />
                {effectiveTotal > 0 ? ((orderProfit / effectiveTotal) * 100).toFixed(1) : 0}%
              </span>
            </div>
          )}

          {/* Total Amount Bubble — fixed dimensions, never reflows on press-hold */}
          <div
            key="total-amount-bubble"
            id="total-amount-bubble"
            data-bubble="total"
            onMouseDown={isAdmin ? onMouseDownProfit : undefined}
            onMouseUp={isAdmin ? onMouseUpProfit : undefined}
            onMouseLeave={isAdmin ? onMouseUpProfit : undefined}
            onTouchStart={isAdmin ? onMouseDownProfit : undefined}
            onTouchEnd={isAdmin ? onMouseUpProfit : undefined}
            style={{ ...bubbleGlassStyle, ...totalStyle }}
            className={cn(
              "px-4.5 py-2 min-h-[74px] min-w-[165px] flex flex-col justify-center items-end group/total relative overflow-hidden select-none cursor-pointer transition-[border-color,transform] duration-150 ",
              isGlassTheme
                ? cn("rounded-[1.375rem] border", (isAdmin && isProfitRevealed) ? "border-emerald-500" : "hover:border-primary/50 dark:hover:border-emerald-400/50")
                : cn("rounded-2xl border-[1.5px] bg-[#fbf9f4] dark:bg-[#1a1e17] shadow-[0_6px_16px_-4px_rgba(139,111,71,0.2)]", (isAdmin && isProfitRevealed) ? "border-emerald-500" : "border-[#8b6f47]/35 dark:border-[#d4a574]/30 hover:border-primary")
            )}
            title={isAdmin ? "Bấm giữ để mở Lợi nhuận bí mật đơn hàng" : "Tổng tiền đơn hàng"}
          >
            {/* Header Label */}
            <div className="flex items-center gap-1.5 mb-0.5 z-10 relative leading-none">
              <div
                className={cn("w-1.5 h-1.5 rounded-full transition-colors duration-150", (isAdmin && isProfitRevealed) && "bg-emerald-500")}
                style={!(isAdmin && isProfitRevealed) ? {
                  backgroundColor: (cartColorConfig?.bubbleBorderColor && cartColorConfig.bubbleBorderColor !== 'default')
                    ? cartColorConfig.bubbleBorderColor
                    : (cartColorConfig?.accentColor && cartColorConfig.accentColor !== 'default')
                      ? cartColorConfig.accentColor
                      : '#10b981'
                } : undefined}
              />
              <span
                className={cn(
                  "text-[8.5px] font-black uppercase tracking-[0.12em] flex items-center gap-1 transition-colors leading-none",
                  (isAdmin && isProfitRevealed) ? "text-emerald-700 dark:text-emerald-300" : "text-[#8b6f47] dark:text-[#d4a574]"
                )}
                style={(!(isAdmin && isProfitRevealed) && totalStyle?.color) ? { color: totalStyle.color } : undefined}
              >
                Tổng thanh toán
              </span>
            </div>

            {/* Main Total Number - Prominent & Compact */}
            <div className="relative z-10 overflow-hidden flex items-baseline justify-end min-h-[32px] w-full">
              <div
                className="text-2xl sm:text-[30px] font-black tracking-tighter tabular-nums flex items-baseline gap-0.5 ml-auto text-[#2d5016] dark:text-emerald-400 whitespace-nowrap leading-none"
                style={totalStyle?.color ? { color: totalStyle.color } : undefined}
              >
                <AnimatedNumber value={effectiveTotal} duration={280} />
                <span
                  className="text-sm font-black ml-0.5 text-emerald-600 dark:text-emerald-400"
                  style={totalStyle?.color ? { color: totalStyle.color } : undefined}
                >
                  đ
                </span>
              </div>
            </div>
          </div>
        </div>
      </m.div>

      {/* 3. Floating Scroll Down Cart Indicator */}
      <AnimatePresence>
        {canScrollDown && (
          <m.button
            type="button"
            initial={{ opacity: 0, y: 10, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.8 }}
            transition={{ type: "spring", stiffness: 450, damping: 25 }}
            onClick={onScrollDownCart}
            className={cn("manga-scroll-down-pill absolute left-1/2 -translate-x-1/2 z-[115] cursor-pointer flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#fbf9f4]/96 dark:bg-[#1a1e17]/96 border border-[#8b6f47]/40 dark:border-[#d4a574]/40 shadow-[0_4px_14px_rgba(0,0,0,0.12)] text-[#2d5016] dark:text-emerald-400 hover:border-primary dark:hover:border-emerald-400 transition-colors duration-150 active:scale-95 select-none group pointer-events-auto", cartColorConfig?.splitFrameAboveBubbles ? "bottom-2" : "bottom-3")}
            title="Còn sản phẩm bên dưới - Bấm để cuộn xuống"
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#2d5016] dark:bg-emerald-400" />
            </span>
            <ChevronDown size={13} strokeWidth={3} className="text-[#8b6f47] dark:text-[#d4a574] transition-transform" />
          </m.button>
        )}
      </AnimatePresence>
    </m.div>
  );
}

const arePropsEqual = (prev, next) => {
  return (
    prev.partner?.id === next.partner?.id &&
    prev.partner?.name === next.partner?.name &&
    prev.partner?.debt_balance === next.partner?.debt_balance &&
    prev.livePartner?.id === next.livePartner?.id &&
    prev.debtBeforeOrder === next.debtBeforeOrder &&
    prev.debtAfterOrder === next.debtAfterOrder &&
    prev.isRemoteInspect === next.isRemoteInspect &&
    prev.cartColorConfig === next.cartColorConfig &&
    prev.cartColorConfig?.bubbleLayoutStyle === next.cartColorConfig?.bubbleLayoutStyle &&
    prev.hasFertilizer === next.hasFertilizer &&
    prev.fertilizerItems?.length === next.fertilizerItems?.length &&
    prev.orderNote === next.orderNote &&
    prev.isNoteOpen === next.isNoteOpen &&
    prev.shippingStatus === next.shippingStatus &&
    prev.shippingAddress === next.shippingAddress &&
    prev.shippingPhone === next.shippingPhone &&
    prev.paymentMethod === next.paymentMethod &&
    prev.amountPaid === next.amountPaid &&
    prev.cashGiven === next.cashGiven &&
    prev.totalAmount === next.totalAmount &&
    prev.isProfitRevealed === next.isProfitRevealed &&
    prev.orderProfit === next.orderProfit &&
    prev.canScrollDown === next.canScrollDown &&
    prev.cart === next.cart &&
    prev.currentProduct === next.currentProduct
  );
};

export default memo(POSFloatingBubbles, arePropsEqual);
