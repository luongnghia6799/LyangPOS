import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion as m, AnimatePresence } from "framer-motion";
import { Banknote, Volume2, VolumeX, X, CornerDownLeft, RotateCcw } from "lucide-react";
import Portal from "@/components/widgets/Portal";
import { cn, formatNumber, speakChangeSpliced } from "@/lib/utils";
import { useCardGlassStyle, useGlassTheme } from "@/utils/cardGlassStyle";

const QUICK_ADD_BILLS = [
  { label: "+10k", thousands: 10 },
  { label: "+20k", thousands: 20 },
  { label: "+50k", thousands: 50 },
  { label: "+100k", thousands: 100 },
  { label: "+200k", thousands: 200 },
  { label: "+500k", thousands: 500 },
];

export const speakChangeAmount = (changeAmount, partnerName = "") => {
  const isEnabled = localStorage.getItem("pos_tts_read_change") !== "false";
  if (!isEnabled) return;
  speakChangeSpliced(changeAmount, partnerName);
};

const computeAnchorPosition = (isProfitRevealed = false) => {
  const POPOVER_W = 348;
  const MARGIN = 14;
  if (typeof window === "undefined") {
    return { bottom: 112, right: 88, width: POPOVER_W };
  }

  const totalEl = document.getElementById("total-amount-bubble");
  if (totalEl) {
    const rect = totalEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      let topEdge = rect.top;
      if (isProfitRevealed) {
        // Measure the Secret Profit bubble sitting directly above #total-amount-bubble
        const profitEl = totalEl.parentElement?.querySelector('[aria-hidden="false"]');
        if (profitEl && profitEl !== totalEl) {
          const pRect = profitEl.getBoundingClientRect();
          if (pRect.height > 0 && pRect.top < topEdge) {
            topEdge = pRect.top;
          } else {
            topEdge -= 72;
          }
        } else {
          topEdge -= 72;
        }
      }
      const rightFromEdge = Math.max(MARGIN, window.innerWidth - rect.right);
      const clampedRight = Math.min(rightFromEdge, window.innerWidth - POPOVER_W - MARGIN);
      const bottomFromEdge = Math.max(MARGIN, window.innerHeight - topEdge + 12);
      return {
        bottom: Math.min(bottomFromEdge, window.innerHeight - 360),
        right: clampedRight,
        width: POPOVER_W,
      };
    }
  }

  const sidebarInput = document.getElementById("cash-given-sidebar");
  if (sidebarInput) {
    const rect = sidebarInput.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const rightFromEdge = Math.max(MARGIN, window.innerWidth - rect.left + 18);
      const bottomFromEdge = Math.max(MARGIN, window.innerHeight - rect.bottom - 40);
      return {
        bottom: Math.min(bottomFromEdge, window.innerHeight - 360),
        right: Math.min(rightFromEdge, window.innerWidth - POPOVER_W - MARGIN),
        width: POPOVER_W,
      };
    }
  }

  return { bottom: 112, right: 88, width: POPOVER_W };
};

export default function POSCashGivenPopover({
  isOpen,
  onClose,
  totalAmount = 0,
  initialCashGiven = 0,
  partnerName = "",
  isProfitRevealed = false,
  onConfirm,
}) {
  const isGlass = useGlassTheme();
  const rawModalGlassStyle = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
  const modalGlassStyle = isGlass
    ? {
        ...rawModalGlassStyle,
        backgroundColor: rawModalGlassStyle.backdropFilter
          ? rawModalGlassStyle.backgroundColor
          : (typeof document !== "undefined" && document.documentElement.classList.contains("dark")
              ? "rgba(14, 22, 16, 0.84)"
              : "rgba(255, 255, 255, 0.84)"),
        backdropFilter: rawModalGlassStyle.backdropFilter || "blur(20px)",
        WebkitBackdropFilter: rawModalGlassStyle.WebkitBackdropFilter || "blur(20px)",
      }
    : {};

  const popoverRef = useRef(null);
  const inputRef = useRef(null);
  const [thousandsText, setThousandsText] = useState("");
  const [exactRemainder, setExactRemainder] = useState(0);
  const [anchorPos, setAnchorPos] = useState(() => computeAnchorPosition(isProfitRevealed));
  const [readChangeEnabled, setReadChangeEnabled] = useState(
    () => localStorage.getItem("pos_tts_read_change") !== "false"
  );

  // Smoothly reposition whenever profit bubble toggles while popover is open
  useEffect(() => {
    if (!isOpen) return;
    setAnchorPos(computeAnchorPosition(isProfitRevealed));
  }, [isOpen, isProfitRevealed]);

  useEffect(() => {
    if (!isOpen) return;
    setAnchorPos(computeAnchorPosition(isProfitRevealed));
    setReadChangeEnabled(localStorage.getItem("pos_tts_read_change") !== "false");

    const initVal = Math.max(0, Math.round(Number(initialCashGiven) || 0));
    if (initVal > 0) {
      setThousandsText(String(Math.floor(initVal / 1000)));
      setExactRemainder(initVal % 1000);
    } else {
      setThousandsText("");
      setExactRemainder(0);
    }

    const timer = setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.select();
      }
    }, 25);

    const handleResize = () => setAnchorPos(computeAnchorPosition(isProfitRevealed));
    const handlePointerDownOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        // Don't close if user is pressing & holding #total-amount-bubble to peek profit
        const totalEl = document.getElementById("total-amount-bubble");
        if (totalEl && totalEl.contains(e.target)) return;
        onClose?.();
      }
    };

    window.addEventListener("resize", handleResize);
    document.addEventListener("pointerdown", handlePointerDownOutside, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("pointerdown", handlePointerDownOutside, true);
    };
  }, [isOpen, initialCashGiven, isProfitRevealed, onClose]);

  const thousandsValue = useMemo(() => {
    const n = parseInt(thousandsText.replace(/[^\d]/g, ""), 10);
    return Number.isFinite(n) ? n : 0;
  }, [thousandsText]);

  const cashValue = thousandsValue * 1000 + exactRemainder;
  const cleanTotal = Math.max(0, Math.round(Number(totalAmount) || 0));
  const changeAmount = cashValue - cleanTotal;

  const suffixStr = exactRemainder > 0
    ? `,${String(exactRemainder).padStart(3, "0")}`
    : ",000";

  const handleConfirm = (overrideAmount) => {
    const finalCash = typeof overrideAmount === "number" ? overrideAmount : cashValue;
    onConfirm?.(finalCash);
    onClose?.();
    if (finalCash > 0 && cleanTotal > 0) {
      const diff = finalCash - cleanTotal;
      if (diff >= 0) {
        setTimeout(() => {
          speakChangeAmount(diff, partnerName);
        }, 40);
      }
    }
  };

  const handleAddBill = (addThousands) => {
    setExactRemainder(0);
    setThousandsText((prev) => {
      const cur = parseInt(prev.replace(/[^\d]/g, ""), 10);
      const next = (Number.isFinite(cur) ? cur : 0) + addThousands;
      return String(next);
    });
    inputRef.current?.focus();
  };

  const handleSetExactTotal = () => {
    if (cleanTotal <= 0) return;
    setThousandsText(String(Math.floor(cleanTotal / 1000)));
    setExactRemainder(cleanTotal % 1000);
    inputRef.current?.focus();
  };

  const handleClear = () => {
    setThousandsText("");
    setExactRemainder(0);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Escape" || e.key === "F1") {
      e.preventDefault();
      e.stopPropagation();
      onClose?.();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      handleConfirm();
    }
  };

  return (
    <Portal>
      <AnimatePresence>
        {isOpen && (
          <m.div
            ref={popoverRef}
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 480, damping: 32 }}
            onKeyDown={handleKeyDown}
            style={{
              position: "fixed",
              zIndex: 260000,
              ...anchorPos,
              ...modalGlassStyle,
            }}
            className={cn(
              "rounded-[1.75rem] border p-4 space-y-3 text-foreground shadow-[0_20px_54px_-14px_rgba(0,0,0,0.34)] transform-gpu transition-[bottom] duration-200 ease-out",
              !isGlass && "bg-[var(--card-bg)] border-[var(--border-color)]"
            )}
          >
            {/* Compact Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                  <Banknote size={15} strokeWidth={2.5} />
                </div>
                <span className="font-black text-xs uppercase tracking-wider text-foreground truncate">
                  Khách đưa
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-primary/12 text-primary text-[9px] font-black">
                  F1
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10.5px] font-black tabular-nums text-muted-foreground">
                  Đơn: <strong className="text-primary">{formatNumber(cleanTotal)}đ</strong>
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  title="Đóng (Esc)"
                >
                  <X size={14} strokeWidth={2.5} />
                </button>
              </div>
            </div>

            {/* Auto-,000 Suffix Numeric Input */}
            <div className="relative flex items-center rounded-2xl bg-white/85 dark:bg-black/35 border-2 border-primary/35 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/12 px-3 py-2 transition-all">
              {cashValue > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0 mr-1"
                  title="Xóa về 0"
                >
                  <RotateCcw size={13} strokeWidth={2.5} />
                </button>
              )}
              <input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={thousandsValue > 0 ? formatNumber(thousandsValue) : ""}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, "");
                  setExactRemainder(0);
                  setThousandsText(digits);
                }}
                onKeyDown={handleKeyDown}
                placeholder="0"
                className="w-full min-w-0 bg-transparent text-right text-2xl font-black tabular-nums text-foreground outline-none placeholder:text-muted-foreground/35"
              />
              <span className="text-2xl font-black tabular-nums text-foreground/45 select-none pointer-events-none shrink-0">
                {suffixStr}
              </span>
              <span className="text-sm font-black text-muted-foreground ml-1 select-none pointer-events-none shrink-0">
                đ
              </span>
            </div>

            {/* Additive Quick Denomination Pills (Click multiple times to stack!) */}
            <div className="space-y-1.5">
              <div className="grid grid-cols-3 gap-1.5">
                {QUICK_ADD_BILLS.map((bill) => (
                  <button
                    key={bill.thousands}
                    type="button"
                    onClick={() => handleAddBill(bill.thousands)}
                    className="py-1.5 px-2 rounded-xl bg-white/75 dark:bg-white/[0.06] hover:bg-primary hover:text-white border border-white/85 dark:border-white/12 hover:border-primary text-[11px] font-black tabular-nums text-foreground/85 transition-all cursor-pointer active:scale-95 shadow-2xs"
                    title={`Cộng thêm ${formatNumber(bill.thousands * 1000)}đ`}
                  >
                    {bill.label}
                  </button>
                ))}
              </div>

              {cleanTotal > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSetExactTotal}
                    className="flex-1 py-1.5 px-2.5 rounded-xl bg-primary/10 hover:bg-primary/18 border border-primary/20 text-primary text-[10.5px] font-black transition-all cursor-pointer active:scale-95"
                  >
                    Đủ tiền ({formatNumber(cleanTotal)}đ)
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="py-1.5 px-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-rose-500/12 hover:text-rose-600 border border-[var(--border-color)] text-muted-foreground text-[10.5px] font-extrabold transition-all cursor-pointer active:scale-95"
                  >
                    Xóa
                  </button>
                </div>
              )}
            </div>

            {/* Live Change Readout Strip + Enter Button */}
            <div
              className={cn(
                "rounded-xl px-3 py-2 border flex items-center justify-between gap-2 transition-colors",
                changeAmount > 0 && cleanTotal > 0
                  ? "bg-primary/10 dark:bg-primary/18 border-primary/30"
                  : cashValue > 0 && changeAmount < 0
                    ? "bg-amber-500/10 border-amber-500/25"
                    : "bg-black/[0.03] dark:bg-white/[0.04] border-[var(--border-color)]"
              )}
            >
              <div className="min-w-0">
                <div className="text-[9.5px] font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  {readChangeEnabled ? (
                    <Volume2 size={11} className="text-primary shrink-0" />
                  ) : (
                    <VolumeX size={11} className="shrink-0" />
                  )}
                  <span className="truncate">
                    {cashValue === 0
                      ? "Thối lại"
                      : changeAmount > 0
                        ? "Thối lại khách"
                        : changeAmount === 0
                          ? "Vừa đủ"
                          : "Còn thiếu"}
                  </span>
                </div>
                <div
                  className={cn(
                    "text-lg font-black tabular-nums leading-tight",
                    changeAmount > 0 && cleanTotal > 0
                      ? "text-primary"
                      : cashValue > 0 && changeAmount < 0
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-foreground/70"
                  )}
                >
                  {cashValue === 0 ? "0 đ" : `${formatNumber(Math.abs(changeAmount))} đ`}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleConfirm()}
                className="py-2 px-3.5 rounded-xl bg-primary hover:brightness-110 text-white font-black text-[11px] uppercase tracking-wider shadow-sm shadow-primary/25 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shrink-0"
              >
                <CornerDownLeft size={13} strokeWidth={2.6} />
                <span>Enter</span>
              </button>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </Portal>
  );
}
