import React, { useState, useMemo, memo } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { formatNumber, cn } from '@/lib/utils';

const formatShortVnd = (val) => {
  if (val === 0) return '0đ';
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1).replace(/\.0$/, '')}tr`;
  }
  if (val >= 1_000) {
    const k = val / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return `${val}đ`;
};

const SmartDebtPaymentBubble = memo(function SmartDebtPaymentBubble({
  id = 'debt-payment-bubble',
  inputId = 'debt-amount-paid-compact',
  inputRef,
  label = 'Thanh toán',
  overpayLabel = 'Giảm nợ cũ',
  amountPaid = 0,
  totalAmount = 0,
  oldDebtToClear = 0,
  readOnly = false,
  isGlassTheme = false,
  bubbleGlassStyle,
  cashStyle,
  onChangeAmountPaid,
}) {
  const [isFocused, setIsFocused] = useState(false);

  const paid = Number(amountPaid) || 0;
  const total = Math.max(0, Number(totalAmount) || 0);
  const fullSettleAmount = oldDebtToClear > 0 ? total + oldDebtToClear : 0;

  const remaining = Math.max(0, total - paid);
  const overpaid = Math.max(0, paid - total);
  const paidRatio = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : (paid > 0 ? 100 : 0);

  const status = overpaid > 0
    ? 'overpaid'
    : (total > 0 && paid >= total)
      ? 'full'
      : paid > 0
        ? 'partial'
        : 'unpaid';

  // Dynamically generate smart Vietnamese currency quick-fill suggestions
  const smartSuggestions = useMemo(() => {
    if (readOnly || total <= 0) return [];
    const seen = new Set();
    const list = [];
    const push = (amt, chipLabel, tone = 'neutral') => {
      const rounded = Math.round(amt);
      if (rounded < 0 || seen.has(rounded)) return;
      seen.add(rounded);
      list.push({ amount: rounded, label: chipLabel, tone });
    };

    if (paid > 0) {
      push(0, '0đ', 'rose');
    }

    // Round step below total (e.g. 757k -> 700k, 500k; 3.005tr -> 3tr, 2tr)
    const step = total >= 2_000_000 ? 1_000_000 : total >= 500_000 ? 100_000 : total >= 100_000 ? 50_000 : 10_000;
    const floorRound = Math.floor(total / step) * step;
    if (floorRound > 0 && floorRound < total) {
      push(floorRound, formatShortVnd(floorRound), 'neutral');
    }
    const halfRound = Math.round((total / 2) / (step >= 100_000 ? 50_000 : 10_000)) * (step >= 100_000 ? 50_000 : 10_000);
    if (halfRound > 0 && halfRound < total && halfRound !== floorRound) {
      push(halfRound, formatShortVnd(halfRound), 'neutral');
    }

    push(total, `Đủ ${formatShortVnd(total)}`, 'emerald');

    if (fullSettleAmount > total) {
      push(fullSettleAmount, `Tất toán ${formatShortVnd(fullSettleAmount)}`, 'sky');
    }

    return list.slice(0, 4);
  }, [readOnly, total, paid, fullSettleAmount]);

  const progressColor =
    status === 'overpaid'
      ? 'bg-gradient-to-r from-sky-400 to-blue-500'
      : status === 'full'
        ? 'bg-gradient-to-r from-emerald-400 to-teal-500'
        : status === 'partial'
          ? 'bg-gradient-to-r from-amber-400 to-emerald-500'
          : 'bg-rose-400/50';

  return (
    <m.div
      key={id}
      id={id}
      data-bubble="debt-payment"
      initial={{ opacity: 0, scale: 0.92, x: 14 }}
      animate={{ opacity: 1, scale: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.92, x: 14, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
      transition={{ type: 'spring', stiffness: 440, damping: 30 }}
      style={{ transformOrigin: 'right center' }}
      className="relative pointer-events-auto shrink-0"
    >
      {/* Floating Smart Suggestions Strip on Focus */}
      <AnimatePresence>
        {isFocused && smartSuggestions.length > 0 && (
          <m.div
            key="smart-pay-suggestions"
            initial={{ opacity: 0, y: 6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            onMouseDown={(e) => e.preventDefault()}
            className={cn(
              'absolute bottom-[calc(100%+7px)] right-0 flex items-center gap-1 p-1 rounded-xl border z-50 whitespace-nowrap',
              isGlassTheme
                ? 'bg-white/94 dark:bg-slate-900/94 border-white/60 dark:border-white/15 backdrop-blur-xl shadow-[0_10px_28px_-6px_rgba(15,23,42,0.24)]'
                : 'bg-[#fdfbf7]/98 dark:bg-[#1c2019]/98 border-[#8b6f47]/25 dark:border-[#d4a574]/25 shadow-[0_10px_24px_-6px_rgba(92,70,40,0.24)]'
            )}
          >
            <span className="px-1 text-[#8b6f47]/70 dark:text-[#d4a574]/70 flex items-center">
              <Sparkles size={10} strokeWidth={2.5} />
            </span>
            {smartSuggestions.map((s) => {
              const isSelected = paid === s.amount;
              return (
                <button
                  key={s.amount}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeAmountPaid?.(s.amount);
                  }}
                  className={cn(
                    'px-2 py-1 rounded-lg text-[10px] font-black tabular-nums transition-all cursor-pointer active:scale-95 border leading-none',
                    isSelected
                      ? 'bg-primary text-white border-primary shadow-xs'
                      : s.tone === 'emerald'
                        ? 'bg-emerald-500/10 hover:bg-emerald-600 text-emerald-700 hover:text-white dark:text-emerald-300 border-emerald-500/25'
                        : s.tone === 'sky'
                          ? 'bg-sky-500/10 hover:bg-sky-600 text-sky-700 hover:text-white dark:text-sky-300 border-sky-500/25'
                          : s.tone === 'rose'
                            ? 'bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white dark:text-rose-300 border-rose-500/25'
                            : 'bg-black/[0.04] hover:bg-primary/15 text-slate-700 dark:bg-white/[0.06] dark:text-slate-200 dark:hover:bg-white/15 border-black/[0.07] dark:border-white/10'
                  )}
                >
                  {s.label}
                </button>
              );
            })}
          </m.div>
        )}
      </AnimatePresence>

      {/* Main Bubble Card — h-[74px] flush with Payment & Total bubbles */}
      <div
        style={{ ...bubbleGlassStyle, ...cashStyle }}
        onClick={() => {
          if (readOnly) return;
          inputRef?.current?.focus();
          inputRef?.current?.select();
        }}
        className={cn(
          'transform-gpu flex items-center cursor-pointer transition-[border-color,background-color,box-shadow] duration-150 px-3.5 py-2 relative overflow-hidden min-w-[228px] h-[74px]',
          isGlassTheme
            ? cn(
                'rounded-[1.375rem] border',
                isFocused
                  ? 'border-primary/60 dark:border-emerald-400/60 ring-2 ring-primary/12'
                  : 'hover:border-primary/45 dark:hover:border-emerald-400/45'
              )
            : cn(
                'rounded-2xl border-[1.5px] bg-[#fbf9f4] dark:bg-[#1a1e17] shadow-[0_6px_16px_-4px_rgba(139,111,71,0.2)] dark:shadow-[0_8px_18px_-4px_rgba(0,0,0,0.6)]',
                isFocused
                  ? 'border-primary dark:border-emerald-400 ring-2 ring-primary/15'
                  : 'border-[#8b6f47]/35 dark:border-[#d4a574]/30 hover:border-primary dark:hover:border-emerald-400'
              )
        )}
      >
        <div className="flex flex-col justify-between h-full w-full relative z-10 pb-0.5">
          {/* Top Row: Label + F1 badge + Contextual Smart Action */}
          <div className="flex items-center justify-between gap-2 leading-none">
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  'text-[8.5px] font-black uppercase tracking-[0.12em] whitespace-nowrap',
                  isGlassTheme ? 'text-slate-500 dark:text-slate-400' : 'text-[#8b6f47] dark:text-[#d4a574]'
                )}
                style={cashStyle?.color ? { color: cashStyle.color } : undefined}
              >
                {label}
              </span>
              <kbd className="px-1 py-[1px] rounded bg-black/[0.06] dark:bg-white/10 text-[7.5px] font-mono font-black text-slate-500 dark:text-slate-300 leading-none">
                F1
              </kbd>
            </div>

            {/* Context-aware quick action chips */}
            {!readOnly && (
              <div className="flex items-center gap-1 z-20">
                {paid < total && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeAmountPaid?.(total);
                    }}
                    className="px-1.5 py-[2px] rounded-md text-[7.5px] font-black uppercase tracking-wider bg-emerald-500/14 hover:bg-emerald-600 text-emerald-700 hover:text-white dark:text-emerald-300 border border-emerald-500/25 transition-colors cursor-pointer active:scale-95 leading-tight"
                    title="Trả đủ tiền đơn này"
                  >
                    Trả hết
                  </button>
                )}
                {fullSettleAmount > total && paid !== fullSettleAmount && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeAmountPaid?.(fullSettleAmount);
                    }}
                    className="px-1.5 py-[2px] rounded-md text-[7.5px] font-black uppercase tracking-wider bg-sky-500/14 hover:bg-sky-600 text-sky-700 hover:text-white dark:text-sky-300 border border-sky-500/25 transition-colors cursor-pointer active:scale-95 leading-tight"
                    title={`Tất toán đơn này + nợ cũ (${formatNumber(fullSettleAmount)}đ)`}
                  >
                    Tất toán
                  </button>
                )}
                {paid > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeAmountPaid?.(0);
                    }}
                    className="px-1.5 py-[2px] rounded-md text-[7.5px] font-black uppercase tracking-wider bg-rose-500/12 hover:bg-rose-600 text-rose-600 hover:text-white dark:text-rose-300 border border-rose-500/25 transition-colors cursor-pointer active:scale-95 leading-tight"
                    title="Đặt về 0đ (nợ toàn bộ đơn)"
                  >
                    Nợ hết
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Bottom Row: Input + Live Status / Remaining */}
          <div className="flex items-end justify-between gap-3">
            <div className="relative flex items-baseline min-w-[76px] flex-1 border-b border-dashed border-[#8b6f47]/30 dark:border-white/20 focus-within:border-solid focus-within:border-primary dark:focus-within:border-emerald-400 pb-0.5 transition-colors">
              <div className="relative flex items-center flex-1 min-w-[54px]">
                <span className="invisible whitespace-pre font-black text-[18px] px-0.5 pointer-events-none tabular-nums select-none leading-none">
                  {formatNumber(paid) || '0'}
                </span>
                <input
                  id={inputId}
                  ref={inputRef}
                  type="text"
                  readOnly={readOnly}
                  style={cashStyle?.color ? { color: cashStyle.color } : undefined}
                  className={cn(
                    'absolute inset-0 w-full h-full bg-transparent outline-none font-black text-[18px] p-0 tabular-nums leading-none z-10',
                    isGlassTheme
                      ? 'text-primary dark:text-emerald-400'
                      : 'text-[#2d5016] dark:text-emerald-400',
                    readOnly && 'opacity-75 cursor-not-allowed'
                  )}
                  value={formatNumber(paid)}
                  autoComplete="off"
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/,/g, '');
                    onChangeAmountPaid?.(parseFloat(cleaned) || 0);
                  }}
                  onFocus={(e) => {
                    setIsFocused(true);
                    e.target.select();
                  }}
                  onBlur={() => setIsFocused(false)}
                />
              </div>
              <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 ml-0.5 select-none leading-none">
                đ
              </span>
            </div>

            {/* Right Status Readout */}
            <div
              className={cn(
                'flex flex-col items-end border-l pl-2.5 shrink-0',
                isGlassTheme ? 'border-black/[0.08] dark:border-white/[0.1]' : 'border-[#8b6f47]/20 dark:border-[#d4a574]/20'
              )}
            >
              <span
                className={cn(
                  'text-[7.5px] font-black uppercase leading-none mb-1 whitespace-nowrap flex items-center gap-1',
                  status === 'overpaid'
                    ? 'text-sky-600 dark:text-sky-400'
                    : status === 'full'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : status === 'partial'
                        ? 'text-amber-600 dark:text-amber-400'
                        : isGlassTheme ? 'text-slate-500 dark:text-slate-400' : 'text-[#8b6f47] dark:text-[#d4a574]'
                )}
              >
                {status === 'full' && <CheckCircle2 size={9} strokeWidth={2.8} />}
                {status === 'overpaid'
                  ? overpayLabel
                  : status === 'full'
                    ? 'Đã đủ đơn'
                    : status === 'partial'
                      ? `Còn nợ (${100 - paidRatio}%)`
                      : 'Còn nợ đơn'}
              </span>
              <span
                className={cn(
                  'text-[15px] font-black tabular-nums leading-none transition-colors',
                  status === 'overpaid'
                    ? 'text-sky-600 dark:text-sky-400'
                    : status === 'full'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                )}
              >
                {status === 'overpaid'
                  ? `+${formatNumber(overpaid)}`
                  : status === 'full'
                    ? '0đ'
                    : formatNumber(remaining)}
              </span>
            </div>
          </div>
        </div>

        {/* Live Bottom Payment Progress Bar */}
        <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-black/[0.04] dark:bg-white/[0.06] pointer-events-none">
          <div
            className={cn('h-full transition-all duration-300 ease-out rounded-r-full', progressColor)}
            style={{ width: `${status === 'unpaid' ? 0 : paidRatio}%` }}
          />
        </div>
      </div>
    </m.div>
  );
});

export default SmartDebtPaymentBubble;
