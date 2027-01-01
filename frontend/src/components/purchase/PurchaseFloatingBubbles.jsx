import React, { useRef, useEffect, useState, memo, useMemo } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import {
  Truck, Phone, FileText, MapPin, Wallet, Coins,
  ChevronDown, ChevronUp, ArrowRight, Landmark, Check, Banknote, BookOpen
} from 'lucide-react';
import { formatNumber, cn } from '@/lib/utils';
import {
  getBubbleComputedStyle,
  getButtonComputedStyle
} from '@/components/modals/CartColorCustomizerModal';
import { useCardGlassStyle, useGlassTheme } from '@/utils/cardGlassStyle';
import AnimatedNumber from '@/components/widgets/AnimatedNumber';
import SmartDebtPaymentBubble from '@/components/widgets/SmartDebtPaymentBubble';

const PAYMENT_ROLL_VARIANTS = {
  enter: (dir) => ({ opacity: 0, y: dir * 16, scale: 0.88 }),
  center: { opacity: 1, y: 0, scale: 1 },
  exit: (dir) => ({ opacity: 0, y: -dir * 16, scale: 0.88 }),
};

const PURCHASE_PAYMENT_OPTIONS = [
  {
    key: 'Cash',
    label: 'Tiền mặt',
    Icon: Banknote,
    activeGradient: 'bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700',
    activeShadow: 'shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_16px_-4px_rgba(16,185,129,0.5)]',
    activeRing: 'border-emerald-400/60 dark:border-emerald-400/50',
    iconBadgeIdle: 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
    rowHover: 'hover:bg-emerald-500/10 dark:hover:bg-emerald-400/10 hover:text-emerald-700 dark:hover:text-emerald-300',
  },
  {
    key: 'Transfer',
    label: 'Chuyển khoản',
    shortLabel: 'Bank',
    Icon: Landmark,
    activeGradient: 'bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-700',
    activeShadow: 'shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_16px_-4px_rgba(37,99,235,0.5)]',
    activeRing: 'border-blue-400/60 dark:border-blue-400/50',
    iconBadgeIdle: 'bg-blue-500/15 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300',
    rowHover: 'hover:bg-blue-500/10 dark:hover:bg-blue-400/10 hover:text-blue-700 dark:hover:text-blue-300',
  },
  {
    key: 'Debt',
    label: 'Ghi nợ',
    Icon: BookOpen,
    activeGradient: 'bg-gradient-to-br from-rose-500 via-rose-600 to-pink-700',
    activeShadow: 'shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_16px_-4px_rgba(225,29,72,0.5)]',
    activeRing: 'border-rose-400/60 dark:border-rose-400/50',
    iconBadgeIdle: 'bg-rose-500/15 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
    rowHover: 'hover:bg-rose-500/10 dark:hover:bg-rose-400/10 hover:text-rose-700 dark:hover:text-rose-300',
  },
];

const PurchasePaymentPicker = memo(function PurchasePaymentPicker({
  currentPayMethod,
  hasPartner,
  rightLayoutKey,
  bubbleGlassStyle,
  paymentStyle,
  isGlassTheme,
  onSelectPaymentMethod,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [switchDir, setSwitchDir] = useState(1);
  const stackRef = useRef(null);
  const lastWheelAtRef = useRef(0);

  const options = useMemo(
    () => (hasPartner ? PURCHASE_PAYMENT_OPTIONS : PURCHASE_PAYMENT_OPTIONS.slice(0, 2)),
    [hasPartner]
  );

  const activeIndex = useMemo(() => {
    const idx = options.findIndex((o) => o.key === currentPayMethod);
    return idx >= 0 ? idx : 0;
  }, [options, currentPayMethod]);

  const activeOption = options[activeIndex] || options[0];

  // Scroll wheel on button to quickly cycle payment methods
  useEffect(() => {
    const el = stackRef.current;
    if (!el) return;
    const handleWheel = (e) => {
      if (Math.abs(e.deltaY) < 4) return;
      e.preventDefault();
      e.stopPropagation();
      const now = Date.now();
      if (now - lastWheelAtRef.current < 150) return;
      lastWheelAtRef.current = now;
      const dir = e.deltaY > 0 ? 1 : -1;
      const nextIdx = (activeIndex + dir + options.length) % options.length;
      const nextOpt = options[nextIdx];
      if (nextOpt && nextOpt.key !== activeOption.key) {
        setSwitchDir(dir);
        onSelectPaymentMethod?.(nextOpt.key);
      }
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [options, activeIndex, activeOption.key, onSelectPaymentMethod]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e) => {
      if (stackRef.current && !stackRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const ActiveIcon = activeOption.Icon;

  return (
    <div
      ref={stackRef}
      data-bubble="payment"
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className={cn(
        'relative w-[78px] h-full pointer-events-auto select-none shrink-0',
        isOpen ? 'z-40' : 'z-20'
      )}
    >
      <AnimatePresence>
        {isOpen && (
          <m.div
            key="purchase-payment-popover"
            initial={{ opacity: 0, y: 8, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 520, damping: 34, mass: 0.7 }}
            style={{
              ...(isGlassTheme ? bubbleGlassStyle : undefined),
              transformOrigin: 'bottom right',
            }}
            className={cn(
              'absolute bottom-[calc(100%+10px)] right-0 min-w-[156px] p-1.5 flex flex-col gap-1 z-50',
              isGlassTheme
                ? 'rounded-2xl border border-white/60 dark:border-white/15 bg-white/92 dark:bg-slate-900/92 backdrop-blur-xl shadow-[0_14px_34px_-8px_rgba(15,23,42,0.28)] dark:shadow-[0_16px_38px_-8px_rgba(0,0,0,0.75)]'
                : 'rounded-2xl border border-[#8b6f47]/25 dark:border-[#d4a574]/25 bg-[#fdfbf7]/98 dark:bg-[#1c2019]/98 shadow-[0_14px_32px_-8px_rgba(92,70,40,0.28)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.75)]'
            )}
          >
            {options.map((opt, idx) => {
              const isActive = opt.key === activeOption.key;
              const Icon = opt.Icon;
              return (
                <button
                  key={opt.key}
                  type="button"
                  data-payment-active={isActive ? 'true' : 'false'}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isActive) {
                      setSwitchDir(idx > activeIndex ? 1 : -1);
                      onSelectPaymentMethod?.(opt.key);
                    }
                    setIsOpen(false);
                  }}
                  className={cn(
                    'w-full px-2 py-1.5 rounded-xl flex items-center gap-2 text-left transition-all duration-150 cursor-pointer active:scale-[0.98]',
                    isActive
                      ? cn(opt.activeGradient, 'text-white shadow-sm')
                      : cn('text-slate-700 dark:text-slate-200', opt.rowHover)
                  )}
                >
                  <span
                    className={cn(
                      'w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                      isActive ? 'bg-white/20 text-white' : opt.iconBadgeIdle
                    )}
                  >
                    <Icon size={13} strokeWidth={2.4} />
                  </span>
                  <span className="flex-1 text-[11px] font-extrabold uppercase tracking-wide whitespace-nowrap leading-none">
                    {opt.label}
                  </span>
                  {isActive && (
                    <Check size={13} strokeWidth={3} className="text-white/95 shrink-0" />
                  )}
                </button>
              );
            })}
          </m.div>
        )}
      </AnimatePresence>

      <m.button
        type="button"
        data-payment-active="true"
        whileTap={{ scale: 0.96 }}
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        style={paymentStyle?.borderColor ? { borderColor: paymentStyle.borderColor } : undefined}
        className={cn(
          'w-full h-full flex flex-col items-center justify-center px-1.5 relative overflow-hidden cursor-pointer border text-white transition-[border-color,box-shadow,filter] duration-250',
          isGlassTheme ? 'rounded-[1.125rem]' : 'rounded-xl',
          activeOption.activeRing,
          activeOption.activeShadow,
          'hover:brightness-105'
        )}
      >
        {/* Crossfading gradient backdrop so color transitions smoothly */}
        <AnimatePresence initial={false}>
          <m.span
            key={activeOption.key}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn('absolute inset-0 pointer-events-none', activeOption.activeGradient)}
          />
        </AnimatePresence>

        <span className="absolute top-1.5 right-2 opacity-80 pointer-events-none z-10">
          <ChevronUp
            size={11}
            strokeWidth={2.8}
            className={cn('transition-transform duration-200', isOpen ? 'rotate-180' : 'rotate-0')}
          />
        </span>

        {/* Smooth directional wheel-roll for icon + label */}
        <div className="relative z-10 w-full h-[40px] flex items-center justify-center overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false} custom={switchDir}>
            <m.div
              key={activeOption.key}
              custom={switchDir}
              variants={PAYMENT_ROLL_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.75 }}
              className="flex flex-col items-center justify-center gap-1.5"
            >
              <ActiveIcon size={18} strokeWidth={2.3} className="shrink-0 drop-shadow-xs" />
              <span className="text-[9.5px] font-black uppercase tracking-wider leading-none whitespace-nowrap drop-shadow-xs">
                {activeOption.shortLabel || activeOption.label}
              </span>
            </m.div>
          </AnimatePresence>
        </div>

        <span className="relative z-10 flex items-center gap-1 mt-0.5 pointer-events-none">
          {options.map((opt) => (
            <span
              key={opt.key}
              className={cn(
                'h-[3px] rounded-full transition-all duration-250 ease-out',
                opt.key === activeOption.key ? 'w-3.5 bg-white' : 'w-1 bg-white/40'
              )}
            />
          ))}
        </span>
      </m.button>
    </div>
  );
});

/**
 * PurchaseFloatingBubbles - Mirrors POSFloatingBubbles layout & aesthetics for Purchase page
 */
function PurchaseFloatingBubbles({
  selectedPartner = null,
  oldDebt = 0,
  remainingDebt = 0,
  cartColorConfig,
  onOpenPartnerHistory,
  onOpenPartnerSearch,
  onOpenDailyHistory,

  note = '',
  isNoteOpen = false,
  onToggleNote,

  paymentMethod = 'Cash',
  onSelectPaymentMethod,
  amountPaid = 0,
  onChangeAmountPaid,
  amountPaidInputRef,

  totalAmount = 0,

  canScrollDown = false,
  onScrollDownCart,
}) {
  const internalAmountPaidRef = useRef(null);
  const activeAmountPaidRef = amountPaidInputRef || internalAmountPaidRef;

  const isClassic = cartColorConfig?.bubbleLayoutStyle === 'classic';
  const isGlassTheme = useGlassTheme();
  const bubbleGlassStyle = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });
  const partnerStyle = useMemo(() => getBubbleComputedStyle(cartColorConfig, 'partner'), [cartColorConfig]);
  const cashStyle = useMemo(() => getBubbleComputedStyle(cartColorConfig, 'cash'), [cartColorConfig]);
  const totalStyle = useMemo(() => getBubbleComputedStyle(cartColorConfig, 'total'), [cartColorConfig]);
  const paymentStyle = useMemo(() => getBubbleComputedStyle(cartColorConfig, 'payment'), [cartColorConfig]);

  const hasPartner = Boolean(selectedPartner);
  const currentPayMethod = (!hasPartner && paymentMethod === 'Debt') ? 'Cash' : paymentMethod;
  const isDebt = currentPayMethod === 'Debt';
  const deltaDebt = remainingDebt - oldDebt;

  const leftLayoutKey = `${selectedPartner?.id || 'retail'}-${isClassic ? 1 : 0}`;
  const rightLayoutKey = `${hasPartner ? 1 : 0}-${isClassic ? 1 : 0}-${currentPayMethod}`;

  return (
    <m.div
      key="purchase-floating-bubbles"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] } }}
      exit={{ opacity: 0, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
      className="absolute inset-0 pointer-events-none z-[110]"
    >
      {/* 1. Floating Supplier & Debt Bubbles (Bottom-Left) */}
      <m.div
        key="partner-bubble"
        id="supplier-bubble"
        data-bubble="supplier"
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
        style={{ willChange: 'transform, opacity', transformOrigin: 'bottom left' }}
        className={cn(
          'transform-gpu absolute z-[110] pointer-events-none flex flex-col items-start gap-2.5',
          cartColorConfig?.splitFrameAboveBubbles ? 'bottom-0 left-0' : 'bottom-2.5 left-2.5'
        )}
      >
        <div className="flex items-center gap-2.5 pointer-events-auto">
          {/* Supplier Card Bubble */}
          <m.div
            key="supplier-card-bubble"
            id="supplier-card-bubble"
            data-bubble="supplier-card"
            layout
            layoutDependency={leftLayoutKey}
            transition={{ layout: { type: 'spring', stiffness: 380, damping: 28, mass: 0.9 } }}
            onClick={(e) => {
              e.stopPropagation();
              if (selectedPartner) {
                onOpenPartnerHistory?.();
              } else if (onOpenPartnerSearch) {
                onOpenPartnerSearch();
              } else {
                onOpenDailyHistory?.();
              }
            }}
            style={{ ...bubbleGlassStyle, ...partnerStyle }}
            className={cn(
              'flex group/partner-bubble cursor-pointer transition-[border-color,background-color] duration-150 relative overflow-hidden',
              isGlassTheme
                ? 'rounded-[1.375rem] border hover:border-primary/50 dark:hover:border-emerald-400/50'
                : 'rounded-2xl border-2 border-[#8b6f47]/40 dark:border-[#d4a574]/35 bg-[#fbf9f4] dark:bg-[#1a1e17] hover:border-primary shadow-[0_10px_22px_-2px_rgba(139,111,71,0.24)]',
              isClassic ? 'p-3 px-5 min-h-[74px] items-start' : 'h-[74px] px-4 items-center'
            )}
          >
            <m.div
              layout="position"
              layoutDependency={leftLayoutKey}
              transition={{ layout: { type: 'spring', stiffness: 380, damping: 28, mass: 0.9 } }}
              className={cn(
                'flex flex-col justify-center h-full relative z-10',
                selectedPartner
                  ? (isClassic ? 'min-w-[190px] max-w-[320px] sm:max-w-[360px]' : 'min-w-[170px] max-w-[280px] sm:max-w-[320px]')
                  : 'min-w-[135px] max-w-[210px]'
              )}
            >
              <div className="flex items-center justify-between gap-1.5 leading-none mb-1">
                <div
                  className="text-[9px] font-black uppercase tracking-[0.15em] text-[#8b6f47] dark:text-[#d4a574]"
                  style={partnerStyle?.color ? { color: partnerStyle.color } : undefined}
                >
                  Nhà cung cấp / Đối tác
                </div>
                {selectedPartner && (
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded-md text-[8.5px] font-black tracking-wider shrink-0 border transition-all',
                      !partnerStyle?.color && 'bg-[#8b6f47]/15 dark:bg-[#d4a574]/20 text-[#8b6f47] dark:text-[#d4a574] border-[#8b6f47]/30 dark:border-[#d4a574]/30'
                    )}
                    style={partnerStyle?.color ? {
                      color: partnerStyle.color,
                      borderColor: `${partnerStyle.color}40`,
                      backgroundColor: `${partnerStyle.color}20`
                    } : undefined}
                  >
                    ID: {selectedPartner.id}
                  </span>
                )}
              </div>

              <div
                className="text-sm sm:text-base font-black text-[#2d5016] dark:text-emerald-400 uppercase leading-snug tracking-tight truncate"
                style={partnerStyle?.color ? { color: partnerStyle.color } : undefined}
                title={selectedPartner ? selectedPartner.name : 'Nhà cung cấp lẻ'}
              >
                {selectedPartner ? selectedPartner.name : 'Nhà cung cấp lẻ'}
              </div>

              {(selectedPartner?.phone || selectedPartner?.address || (isClassic && (selectedPartner?.tax_code || selectedPartner?.cccd))) ? (
                <div
                  className="flex items-center gap-2 text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate mt-0.5"
                  style={partnerStyle?.color ? { color: partnerStyle.color } : undefined}
                >
                  {selectedPartner.phone && (
                    <span className="flex items-center gap-1 shrink-0">
                      <Phone size={10} className="text-[#8b6f47] dark:text-[#d4a574] shrink-0" style={partnerStyle?.color ? { color: partnerStyle.color } : undefined} />
                      <span>{selectedPartner.phone}</span>
                    </span>
                  )}
                  {isClassic && (selectedPartner.tax_code || selectedPartner.cccd) && (
                    <span className="flex items-center gap-1 shrink-0">
                      <FileText size={10} className="text-[#8b6f47] dark:text-[#d4a574] shrink-0" style={partnerStyle?.color ? { color: partnerStyle.color } : undefined} />
                      <span>{selectedPartner.tax_code || selectedPartner.cccd}</span>
                    </span>
                  )}
                  {selectedPartner.address && (
                    <span className="flex items-center gap-1 min-w-0 truncate">
                      <MapPin size={10} className="text-[#8b6f47] dark:text-[#d4a574] shrink-0" style={partnerStyle?.color ? { color: partnerStyle.color } : undefined} />
                      <span className="truncate">{selectedPartner.address}</span>
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-[9.5px] font-bold text-slate-400 dark:text-slate-500 italic truncate mt-0.5">
                  {selectedPartner ? 'Bấm xem lịch sử nhà cung cấp' : 'Bấm tìm nhà cung cấp (F3)'}
                </div>
              )}

              {/* Classic mode: Inline debt inside supplier card */}
              {isClassic && selectedPartner && (remainingDebt !== 0 || oldDebt !== 0) && (
                <div
                  className="w-full mt-1.5 pt-1 border-t border-[#8b6f47]/15 dark:border-[#d4a574]/15"
                  style={partnerStyle?.color ? { borderColor: `${partnerStyle.color}25` } : undefined}
                >
                  <div
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[#8b6f47]/10 dark:bg-white/5 border border-[#8b6f47]/20 dark:border-[#d4a574]/20 shadow-xs"
                    style={partnerStyle?.color ? { borderColor: `${partnerStyle.color}30`, backgroundColor: `${partnerStyle.color}15` } : undefined}
                  >
                    <div className="flex items-center gap-1 text-[9px] font-black uppercase text-[#8b6f47] dark:text-[#d4a574]" style={partnerStyle?.color ? { color: partnerStyle.color } : undefined}>
                      <Wallet size={11} className="shrink-0" style={partnerStyle?.color ? { color: partnerStyle.color } : undefined} />
                      <span>Dư nợ:</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className={cn('text-xs font-black tabular-nums', remainingDebt < 0 ? 'text-rose-600 dark:text-rose-400' : remainingDebt > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500')}>
                        {formatNumber(Math.abs(remainingDebt))}đ
                      </span>
                      <span className={cn('text-[8px] font-black px-1.5 py-0.5 rounded-md', remainingDebt < 0 ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20' : remainingDebt > 0 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' : 'bg-slate-500/10 text-slate-500')}>
                        {remainingDebt < 0 ? 'Mình nợ' : remainingDebt > 0 ? 'Họ nợ' : 'Hết nợ'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </m.div>
          </m.div>

          {/* Classic mode: Note bubble. Modern mode: Docked Debt Delta card (matching POS) */}
          {isClassic ? (
            <m.div layout="position" layoutDependency={leftLayoutKey} transition={{ layout: { type: 'spring', stiffness: 380, damping: 28, mass: 0.9 } }} className="relative group/note-container pointer-events-auto">
              <div
                id="purchase-note-bubble"
                data-bubble="note"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleNote?.();
                }}
                style={note || isNoteOpen ? { backgroundImage: 'var(--button-gradient)', ...getButtonComputedStyle(cartColorConfig, 'note') } : getButtonComputedStyle(cartColorConfig, 'note')}
                className={cn(
                  'w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-150 cursor-pointer border-2 shadow-[0_8px_18px_rgba(139,111,71,0.22)] dark:shadow-[0_8px_18px_rgba(0,0,0,0.6)] active:scale-95',
                  note || isNoteOpen
                    ? 'bg-primary text-white border-primary/60 shadow-md shadow-primary/25'
                    : 'bg-[#fbf9f4] dark:bg-[#1a1e17] text-[#8b6f47] dark:text-[#d4a574] border-[#8b6f47]/40 dark:border-[#d4a574]/35 hover:border-primary dark:hover:border-emerald-400'
                )}
                title="Ghi chú đơn nhập"
              >
                <FileText size={18} className={note || isNoteOpen ? 'text-white' : 'transition-colors'} strokeWidth={2.5} />
                {note && !isNoteOpen && (
                  <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white dark:border-slate-800" />
                )}
              </div>
            </m.div>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              {hasPartner && (
                <m.div
                  key="purchase-debt-card-bubble"
                  id="purchase-debt-card-bubble"
                  data-bubble="debt"
                  initial={{ opacity: 0, scale: 0.92, x: -12 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.92, x: -12, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenPartnerHistory?.();
                  }}
                  style={{ ...bubbleGlassStyle, transformOrigin: 'left center' }}
                  className={cn(
                    'h-[74px] min-w-[210px] sm:min-w-[230px] p-2.5 px-4 relative overflow-hidden flex flex-col justify-between cursor-pointer group/debt-bubble pointer-events-auto transition-[border-color,background-color] duration-150',
                    isGlassTheme
                      ? 'rounded-[1.375rem] border hover:border-primary/50 dark:hover:border-emerald-400/50 hover:brightness-105'
                      : 'rounded-2xl border-2 border-[#8b6f47]/40 dark:border-[#d4a574]/35 bg-[#fbf9f4] dark:bg-[#1a1e17] hover:border-primary shadow-[0_10px_22px_-2px_rgba(139,111,71,0.24)]'
                  )}
                  title="Biến động công nợ nhà cung cấp"
                >
                  {/* Top row: Title + Delta Badge */}
                  <div className="flex items-center justify-between relative z-10 pt-0.5">
                    <span className="text-[9px] font-black text-[#8b6f47] dark:text-[#d4a574] uppercase tracking-wider leading-none flex items-center gap-1">
                      <Wallet size={11} className="shrink-0 text-[#8b6f47] dark:text-[#d4a574]" />
                      <span>Biến động nợ</span>
                    </span>
                    <m.span
                      key={deltaDebt < 0 ? 'up' : deltaDebt > 0 ? 'down' : 'same'}
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className={cn(
                        'text-[8px] font-black uppercase px-2 py-0.5 rounded-full transition-all duration-300 leading-none',
                        deltaDebt < 0
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 shadow-[0_0_8px_rgba(244,63,94,0.2)]'
                          : deltaDebt > 0
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shadow-[0_0_8px_rgba(16,185,129,0.2)]'
                            : 'bg-black/[0.05] dark:bg-white/[0.05] text-slate-500 dark:text-slate-400'
                      )}
                    >
                      {deltaDebt < 0 ? '+ Tăng nợ' : deltaDebt > 0 ? '- Giảm nợ' : 'Không đổi'}
                    </m.span>
                  </div>

                  {/* Bottom row: Before -> Arrow -> After */}
                  <div className="flex items-center justify-between gap-1.5 mt-auto relative z-10 pb-0.5">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1 leading-none mb-0.5">
                        <span className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase leading-none">Trước</span>
                        {oldDebt !== 0 ? (
                          <span className={cn(
                            'text-[7.5px] font-black uppercase px-1 py-0.5 rounded-md border leading-none shrink-0',
                            oldDebt < 0 ? 'text-rose-600 bg-rose-500/10 border-rose-500/25 dark:text-rose-400' : 'text-emerald-600 bg-emerald-500/10 border-emerald-500/25 dark:text-emerald-400'
                          )}>
                            {oldDebt < 0 ? 'Mình nợ' : 'Họ nợ'}
                          </span>
                        ) : (
                          <span className="text-[7.5px] font-bold text-slate-400 dark:text-slate-500 uppercase shrink-0 leading-none">Hết nợ</span>
                        )}
                      </div>
                      <div className={cn(
                        'text-xs font-black tracking-tight tabular-nums truncate leading-tight',
                        oldDebt < 0 ? 'text-rose-500' : oldDebt > 0 ? 'text-emerald-500' : 'text-slate-500 dark:text-slate-400'
                      )}>
                        {formatNumber(Math.abs(oldDebt))}
                        <span className="text-[9px] font-normal ml-0.5">đ</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-center w-5 h-5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-muted-foreground shrink-0 shadow-2xs">
                      <ArrowRight size={10} strokeWidth={2.5} />
                    </div>

                    <div className="flex-1 min-w-0 text-right">
                      <div className="flex items-center justify-end gap-1 leading-none mb-0.5">
                        {remainingDebt !== 0 ? (
                          <span className={cn(
                            'text-[7.5px] font-black uppercase px-1 py-0.5 rounded-md border leading-none shrink-0',
                            remainingDebt < 0 ? 'text-rose-600 bg-rose-500/10 border-rose-500/25 dark:text-rose-400' : 'text-emerald-600 bg-emerald-500/10 border-emerald-500/25 dark:text-emerald-400'
                          )}>
                            {remainingDebt < 0 ? 'Mình nợ' : 'Họ nợ'}
                          </span>
                        ) : (
                          <span className="text-[7.5px] font-black uppercase px-1 py-0.5 rounded-md border bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400 leading-none shrink-0">
                            Hết nợ
                          </span>
                        )}
                        <span className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase leading-none">Sau đơn</span>
                      </div>
                      <div className={cn(
                        'text-xs sm:text-sm font-black tracking-tight tabular-nums truncate leading-tight',
                        remainingDebt < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : remainingDebt > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-800 dark:text-white'
                      )}>
                        {formatNumber(Math.abs(remainingDebt))}
                        <span className="text-[9px] font-normal ml-0.5">đ</span>
                      </div>
                    </div>
                  </div>
                </m.div>
              )}
            </AnimatePresence>
          )}
        </div>
      </m.div>

      {/* 2. Floating Total & Payment Bubbles (Bottom-Right) */}
      <m.div
        key="total-bubble"
        id="purchase-total-bubble"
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
        style={{ willChange: 'transform, opacity', transformOrigin: 'bottom right' }}
        className={cn(
          'transform-gpu absolute z-[110] pointer-events-none flex items-end gap-2',
          cartColorConfig?.splitFrameAboveBubbles ? 'bottom-0 right-0' : 'bottom-2.5 right-2.5'
        )}
      >
        {/* In Debt mode: Show Smart Amount Paid (F1) Bubble */}
        <AnimatePresence mode="wait" initial={false}>
          {isDebt && (
            <SmartDebtPaymentBubble
              id="purchase-debt-payment-bubble"
              inputId="purchase-debt-amount-paid-compact"
              inputRef={activeAmountPaidRef}
              label="Đã trả NCC"
              overpayLabel="Trả nợ cũ"
              amountPaid={amountPaid}
              totalAmount={totalAmount}
              oldDebtToClear={Math.max(0, -oldDebt)}
              isGlassTheme={isGlassTheme}
              bubbleGlassStyle={bubbleGlassStyle}
              cashStyle={cashStyle}
              onChangeAmountPaid={onChangeAmountPaid}
            />
          )}
        </AnimatePresence>

        {/* Unified Dual-Zone Card: Embedded Payment Method (Left) + Total Amount (Right) */}
        <div
          key="purchase-total-amount-bubble"
          id="total-amount-bubble"
          data-bubble="total"
          style={{ ...bubbleGlassStyle, ...totalStyle }}
          className={cn(
            'p-1 h-[74px] flex items-stretch gap-1 group/total pointer-events-auto relative overflow-visible select-none transition-[border-color,transform] duration-150',
            isGlassTheme
              ? 'rounded-[1.375rem] border hover:border-primary/50 dark:hover:border-emerald-400/50'
              : 'rounded-2xl border-[1.5px] bg-[#fbf9f4] dark:bg-[#1a1e17] border-[#8b6f47]/35 dark:border-[#d4a574]/30 hover:border-primary shadow-[0_6px_16px_-4px_rgba(139,111,71,0.2)]'
          )}
          title="Tổng cộng tiền nhập hàng"
        >
          {/* Left Zone: Total Amount */}
          <div className="flex-1 min-w-[144px] px-3.5 py-1 flex flex-col justify-center items-end">
            <div className="flex items-center gap-1.5 mb-0.5 z-10 relative leading-none">
              <div
                className={cn(
                  'w-1.5 h-1.5 rounded-full transition-colors duration-200',
                  currentPayMethod === 'Debt' ? 'bg-rose-500' : currentPayMethod === 'Transfer' ? 'bg-blue-500' : 'bg-emerald-500'
                )}
              />
              <span
                className="text-[8.5px] font-black uppercase tracking-[0.14em] text-[#8b6f47] dark:text-[#d4a574] leading-none whitespace-nowrap"
                style={totalStyle?.color ? { color: totalStyle.color } : undefined}
              >
                Tổng cộng tiền nhập
              </span>
            </div>
            <div
              className="text-2xl sm:text-[26px] font-black tracking-tighter tabular-nums text-primary dark:text-foreground flex items-baseline gap-0.5 z-10 relative leading-none mt-1"
              style={totalStyle?.color ? { color: totalStyle.color } : undefined}
            >
              <AnimatedNumber value={totalAmount} duration={140} />
              <span
                className="text-xs sm:text-sm text-primary/80 dark:text-foreground/80 font-bold ml-0.5"
                style={totalStyle?.color ? { color: totalStyle.color } : undefined}
              >
                đ
              </span>
            </div>
          </div>

          {/* Right Zone (Fixed Position): Embedded Color-Coded Payment Switcher */}
          <PurchasePaymentPicker
            currentPayMethod={currentPayMethod}
            hasPartner={hasPartner}
            rightLayoutKey={rightLayoutKey}
            bubbleGlassStyle={bubbleGlassStyle}
            paymentStyle={paymentStyle}
            isGlassTheme={isGlassTheme}
            onSelectPaymentMethod={onSelectPaymentMethod}
          />
        </div>
      </m.div>

      {/* 3. Floating hint that more items are below */}
      <AnimatePresence>
        {canScrollDown && (
          <m.button
            type="button"
            initial={{ opacity: 0, y: 16, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.8 }}
            transition={{ type: 'spring', stiffness: 450, damping: 25 }}
            whileTap={{ scale: 0.95 }}
            onClick={onScrollDownCart}
            className={cn(
              'absolute left-1/2 -translate-x-1/2 z-[115] cursor-pointer flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#fbf9f4]/96 dark:bg-[#1a1e17]/96 border border-[#8b6f47]/40 dark:border-[#d4a574]/40 shadow-[0_4px_14px_rgba(0,0,0,0.12)] text-primary hover:border-primary select-none group pointer-events-auto',
              cartColorConfig?.splitFrameAboveBubbles ? 'bottom-2' : 'bottom-3'
            )}
            title="Còn sản phẩm bên dưới - Bấm để cuộn xuống"
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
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
    prev.selectedPartner?.id === next.selectedPartner?.id &&
    prev.selectedPartner?.name === next.selectedPartner?.name &&
    prev.selectedPartner?.phone === next.selectedPartner?.phone &&
    prev.selectedPartner?.address === next.selectedPartner?.address &&
    prev.selectedPartner?.debt_balance === next.selectedPartner?.debt_balance &&
    prev.oldDebt === next.oldDebt &&
    prev.remainingDebt === next.remainingDebt &&
    prev.cartColorConfig === next.cartColorConfig &&
    prev.note === next.note &&
    prev.isNoteOpen === next.isNoteOpen &&
    prev.paymentMethod === next.paymentMethod &&
    prev.amountPaid === next.amountPaid &&
    prev.totalAmount === next.totalAmount &&
    prev.canScrollDown === next.canScrollDown
  );
};

export default memo(PurchaseFloatingBubbles, arePropsEqual);
