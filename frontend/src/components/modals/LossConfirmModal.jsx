import React from "react";
import { m, AnimatePresence } from "framer-motion";
import { AlertTriangle, TrendingDown, Tag, RefreshCcw, X } from "lucide-react";
import { cn, formatNumber } from "../../lib/utils";
import Portal from "../widgets/Portal";

export default function LossConfirmModal({
  isOpen,
  lossItems = [],
  lowCustomPriceItems = [],
  totalSaleProfit = 0,
  totalLossAmount = 0,
  totalCustomDiff = 0,
  onSyncPrices,
  onConfirm,
  onCancel,
}) {
  React.useEffect(() => {
    if (!isOpen) return;

    const handleGlobalKeyDown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        onConfirm?.();
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCancel?.();
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown, true);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown, true);
  }, [isOpen, onConfirm, onCancel]);

  const hasLoss = lossItems.length > 0;
  const hasLowCustom = lowCustomPriceItems.length > 0;
  const isOrderNetLoss = totalSaleProfit < 0;

  return (
    <Portal>
      <AnimatePresence>
        {isOpen && (
          <m.div
            key="loss-confirm-modal-root"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onCancel}
            className="fixed inset-0 z-[500000] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px] overflow-y-auto android-webview"
          >
            <m.div
              initial={{ scale: 0.94, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 8 }}
              transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                "botanical-surface w-full max-w-md rounded-[26px] overflow-hidden flex flex-col my-auto relative z-10 shadow-2xl border",
                hasLoss ? "border-rose-500/25" : "border-amber-500/30"
              )}
            >
              {/* Header */}
              <div
                className={cn(
                  "px-5 pt-5 pb-4 bg-gradient-to-b to-transparent border-b flex items-start justify-between gap-3",
                  hasLoss
                    ? "from-rose-500/[0.10] border-rose-500/15"
                    : "from-amber-500/[0.12] border-amber-500/15"
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={cn(
                      "w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0",
                      hasLoss
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
                        : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                    )}
                  >
                    {hasLoss ? <AlertTriangle size={22} strokeWidth={2.5} /> : <Tag size={20} strokeWidth={2.5} />}
                  </div>
                  <div className="min-w-0">
                    <h3
                      className={cn(
                        "text-sm font-black uppercase tracking-tight leading-snug",
                        hasLoss
                          ? "text-rose-700 dark:text-rose-400"
                          : "text-amber-700 dark:text-amber-400"
                      )}
                    >
                      {hasLoss
                        ? "Cảnh báo bán lỗ vốn"
                        : "Giá riêng thấp hơn giá hiện tại"}
                    </h3>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">
                      {hasLoss && hasLowCustom ? (
                        <>
                          <span className="font-black text-rose-600 dark:text-rose-400">{lossItems.length}</span> SP lỗ vốn &bull;{" "}
                          <span className="font-black text-amber-600 dark:text-amber-400">{lowCustomPriceItems.length}</span> SP giá riêng thấp
                        </>
                      ) : hasLoss ? (
                        <>
                          Có <span className="font-black text-rose-600 dark:text-rose-400">{lossItems.length}</span> sản phẩm đang bán thấp hơn giá vốn
                        </>
                      ) : (
                        <>
                          Có <span className="font-black text-amber-600 dark:text-amber-400">{lowCustomPriceItems.length}</span> SP áp giá riêng thấp hơn giá bán hiện tại
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCancel}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                  title="Đóng (Esc)"
                >
                  <X size={15} strokeWidth={2.5} />
                </button>
              </div>

              {/* Scrollable Lists */}
              <div className="px-5 py-3.5 max-h-[290px] overflow-y-auto space-y-3">
                {/* Section 1: Loss below cost */}
                {hasLoss && (
                  <div className="space-y-2">
                    {hasLowCustom && (
                      <div className="text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 px-1">
                        Bán dưới giá vốn ({lossItems.length})
                      </div>
                    )}
                    {lossItems.map((item, idx) => (
                      <div
                        key={`loss-${item.name}-${idx}`}
                        className="rounded-2xl bg-white/75 dark:bg-slate-900/60 border border-rose-200/80 dark:border-rose-500/20 px-3.5 py-2.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                              {item.name}
                            </span>
                            {item.isCustomPrice && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9px] font-black uppercase shrink-0">
                                Giá riêng
                              </span>
                            )}
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-black tabular-nums shrink-0">
                            SL: {formatNumber(item.qty)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">
                              Bán:{" "}
                              <strong className="text-rose-600 dark:text-rose-400 font-black">
                                {formatNumber(item.sellPrice)}đ
                              </strong>
                            </span>
                            <span className="text-slate-300 dark:text-slate-600">•</span>
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">
                              Vốn:{" "}
                              <strong className="text-slate-700 dark:text-slate-200 font-bold">
                                {formatNumber(item.costPrice)}đ
                              </strong>
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-rose-500/12 text-rose-700 dark:text-rose-300 font-black shrink-0">
                            <TrendingDown size={11} strokeWidth={2.6} />
                            -{formatNumber(Math.round(item.loss))}đ
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Section 2: Customer custom price lower than current catalog price */}
                {hasLowCustom && (
                  <div className="space-y-2">
                    {hasLoss && (
                      <div className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 px-1 pt-1">
                        Giá riêng thấp hơn giá hiện tại ({lowCustomPriceItems.length})
                      </div>
                    )}
                    {lowCustomPriceItems.map((item, idx) => (
                      <div
                        key={`low-custom-${item.name}-${idx}`}
                        className="rounded-2xl bg-white/75 dark:bg-slate-900/60 border border-amber-300/60 dark:border-amber-500/25 px-3.5 py-2.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                            {item.name}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-black tabular-nums shrink-0">
                            SL: {formatNumber(item.qty)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">
                              Giá riêng:{" "}
                              <strong className="text-amber-700 dark:text-amber-400 font-black">
                                {formatNumber(item.sellPrice)}đ
                              </strong>
                            </span>
                            <span className="text-slate-300 dark:text-slate-600">•</span>
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">
                              Hiện tại:{" "}
                              <strong className="text-emerald-700 dark:text-emerald-400 font-bold">
                                {formatNumber(item.catalogPrice)}đ
                              </strong>
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 font-black shrink-0">
                            -{formatNumber(Math.round(item.diff))}đ
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Summary Strip */}
              <div className="px-5 pb-3 space-y-2">
                {hasLoss && (
                  <div className="rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/50 px-4 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-rose-900/80 dark:text-rose-200/90">
                      {isOrderNetLoss ? "Tổng lợi nhuận đơn hàng" : "Tổng lỗ các SP dưới vốn"}
                    </span>
                    <span className="text-base font-black text-rose-600 dark:text-rose-400 tabular-nums">
                      -{formatNumber(Math.round(isOrderNetLoss ? Math.abs(totalSaleProfit) : totalLossAmount))}đ
                    </span>
                  </div>
                )}
                {hasLowCustom && (
                  <div className="rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-700/50 px-4 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-amber-900/85 dark:text-amber-200/90">
                      Chênh lệch so với giá hiện tại
                    </span>
                    <span className="text-sm font-black text-amber-700 dark:text-amber-400 tabular-nums">
                      -{formatNumber(Math.round(totalCustomDiff))}đ
                    </span>
                  </div>
                )}
                {onSyncPrices && (hasLowCustom || lossItems.some((i) => i.isCustomPrice)) && (
                  <button
                    type="button"
                    onClick={onSyncPrices}
                    className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500 text-amber-800 dark:text-amber-300 hover:text-white border border-amber-500/40 hover:border-amber-500 text-xs font-black flex items-center justify-center gap-1.5 transition-all active:scale-[0.99] cursor-pointer"
                  >
                    <RefreshCcw size={13} strokeWidth={2.6} />
                    Đồng bộ các món trong đơn về giá hiện tại
                  </button>
                )}
                <p className="text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 text-center pt-0.5">
                  Bạn có chắc chắn muốn tiếp tục bán đơn hàng này không?
                </p>
              </div>

              {/* Footer */}
              <div className="px-5 pb-5 pt-1 flex gap-2.5">
                <button
                  type="button"
                  onClick={onCancel}
                  className="flex-1 px-4 py-2.5 bg-white/90 hover:bg-white dark:bg-slate-800/90 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-full text-xs font-extrabold uppercase tracking-wider border border-slate-200 dark:border-slate-700 transition-all active:scale-95 cursor-pointer"
                >
                  Kiểm tra lại
                </button>
                <button
                  type="button"
                  onClick={onConfirm}
                  className={cn(
                    "flex-1 px-4 py-2.5 text-white rounded-full text-xs font-extrabold uppercase tracking-wider shadow-md transition-all active:scale-95 cursor-pointer",
                    hasLoss
                      ? "bg-rose-600 hover:bg-rose-700 shadow-rose-500/25"
                      : "bg-amber-600 hover:bg-amber-700 shadow-amber-500/25"
                  )}
                >
                  Vẫn bán
                </button>
              </div>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
    </Portal>
  );
}
