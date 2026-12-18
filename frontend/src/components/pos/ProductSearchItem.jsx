import React from 'react';
import {
  PackageX,
  CircleAlert,
  PackageCheck,
  ReceiptText,
  Clock
} from 'lucide-react';
import { cn, formatNumber, formatRelativePurchaseDate, normalizeUOM } from '@/lib/utils';
import MarqueeText from '@/components/widgets/MarqueeText';

/**
 * Memoized single item in Product Search Dropdown.
 * Spotlight / Raycast-inspired Theme Glass row:
 * - Floating rounded-xl selection pill with left theme accent bar
 * - Preserves semantic badge colors (stock, combo, last purchase) when active
 * - Compact 2-line hierarchy so more products are visible at once
 */
const ProductSearchItem = React.memo(function ProductSearchItem({
  product,
  isActive = false,
  index,
  colorTheme = { main: '#2d5016', accent: '#d4a574', muted: '#888', accentMuted: '#aaa' },
  showLastPurchaseBadge = false,
  lastPurchase = null,
  accountingEnabled = true,
  displayPrice = null,
  onSelect,
  onHover,
  onQuickStock,
  onContextMenu
}) {
  const price = displayPrice !== null && displayPrice !== undefined ? displayPrice : product.sale_price;

  return (
    <div
      onMouseMove={(e) => {
        if (!isActive && (e.movementX !== 0 || e.movementY !== 0)) {
          onHover?.(index);
        }
      }}
      onMouseDown={(e) => {
        e.preventDefault();
        onSelect?.(product);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu?.(e, product);
      }}
      style={{ contain: 'layout style' }}
      className={cn(
        "pos-search-row group/item relative flex justify-between items-center gap-3 px-3 py-2 rounded-xl cursor-pointer select-none border",
        isActive ? "is-active" : "border-transparent"
      )}
    >
      {/* Left Accent Indicator Pill */}
      <span
        className={cn(
          "pos-search-accent absolute left-1 top-2 bottom-2 w-[3px] rounded-full",
          isActive ? "opacity-100" : "opacity-0"
        )}
      />

      {/* Left Column: Name + Metadata */}
      <div className="flex-1 flex flex-col gap-1 relative z-10 min-w-0 overflow-hidden pl-1">
        {/* Row 1: Product Name + Inline Status Badges */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="min-w-0 flex-1 overflow-hidden">
            <MarqueeText
              text={product.name}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onContextMenu?.(e, product);
              }}
              isActive={isActive}
              className="pos-search-title font-black tracking-tight leading-snug text-[14.5px] text-slate-800 dark:text-slate-100"
            />
          </div>

          {product.is_combo && (
            <span className="shrink-0 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9.5px] font-black tracking-widest border border-amber-500/25">
              COMBO
            </span>
          )}

          {showLastPurchaseBadge && lastPurchase && (
            <span
              className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/12 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold border border-indigo-500/25 select-none"
              title={`Đã mua: ${formatRelativePurchaseDate(lastPurchase.last_date)} (Giá: ${formatNumber(lastPurchase.last_price)}đ)`}
            >
              <Clock size={10} className="shrink-0" />
              {formatRelativePurchaseDate(lastPurchase.last_date)}
            </span>
          )}
        </div>

        {/* Row 2: Compact Stock, Code, Unit & Active Ingredient */}
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400 flex-wrap">
          {/* Interactive Stock Pill */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              onQuickStock?.(product, {
                top: rect.top,
                bottom: rect.bottom,
                left: rect.left,
                right: rect.right
              });
            }}
            className={cn(
              "pos-search-stock px-2 py-0.5 rounded-md text-[10.5px] font-black transition-colors flex items-center gap-1.5 cursor-pointer select-none shrink-0 border",
              product.stock <= 0
                ? "bg-rose-500/12 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/25 hover:border-rose-500/50"
                : product.stock < 10
                  ? "bg-amber-500/12 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/25 hover:border-amber-500/50"
                  : "bg-emerald-500/12 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-500/25 hover:border-emerald-500/50"
            )}
            title="Bấm để kiểm tồn nhanh"
          >
            <div className="flex items-center gap-1 tabular-nums">
              {product.stock <= 0 ? (
                <PackageX size={11} strokeWidth={2.5} className="text-rose-600 dark:text-rose-400 shrink-0" />
              ) : product.stock < 10 ? (
                <CircleAlert size={11} strokeWidth={2.5} className="text-amber-600 dark:text-amber-400 shrink-0" />
              ) : (
                <PackageCheck size={11} strokeWidth={2.5} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <span className="tabular-nums font-black">{product.stock}</span>
            </div>

            {accountingEnabled && (
              <>
                <span className="w-px h-2.5 bg-current opacity-25 shrink-0" />
                <div
                  className="inline-flex items-center gap-0.5 shrink-0 whitespace-nowrap opacity-85"
                  title="Tồn sổ sách kế toán"
                >
                  <ReceiptText size={10} strokeWidth={2.3} className="shrink-0" />
                  <span className="tabular-nums font-black">{product.accounting_stock || 0}</span>
                </div>
              </>
            )}
          </div>

          {/* Code */}
          {product.code && (
            <span className="pos-search-code shrink-0 px-1.5 py-0.5 rounded-md font-mono text-[9.5px] font-bold tabular-nums bg-slate-900/[0.05] dark:bg-white/[0.07] text-slate-500 dark:text-slate-400">
              {product.code}
            </span>
          )}

          {/* Unit + Multiplier */}
          <span className="pos-search-unit shrink-0 px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold uppercase tracking-wide bg-slate-900/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300">
            {normalizeUOM(product.unit)}
            {product.multiplier > 1 && (
              <span className="opacity-65 font-bold ml-1">
                · {normalizeUOM(product.secondary_unit)} ×{product.multiplier}
              </span>
            )}
          </span>

          {/* Active Ingredient */}
          {product.active_ingredient && (
            <span
              className="pos-search-sub text-[10.5px] font-semibold italic text-slate-400 dark:text-slate-400 truncate max-w-[260px]"
              title={product.active_ingredient}
            >
              · {product.active_ingredient}
            </span>
          )}
        </div>
      </div>

      {/* Right Column: Price + Latest Cost (flush right, zero wasted space) */}
      <div className="flex flex-col items-end relative z-10 shrink-0">
        <div className="pos-search-price text-[18px] font-black tracking-tight tabular-nums leading-tight text-slate-800 dark:text-white">
          {formatNumber(price)}
          <span className="text-[11px] font-bold opacity-55 ml-0.5">₫</span>
        </div>
        <div className="pos-search-cost text-[10px] font-bold text-slate-400 dark:text-slate-500 tabular-nums mt-0.5">
          Nhập: {formatNumber(product.latest_cost_price)}
        </div>
      </div>
    </div>
  );
}, (prev, next) => {
  return (
    prev.product?.id === next.product?.id &&
    prev.product?.stock === next.product?.stock &&
    prev.product?.sale_price === next.product?.sale_price &&
    prev.product?.bulk_price === next.product?.bulk_price &&
    prev.product?.cost_price === next.product?.cost_price &&
    prev.product?.latest_cost_price === next.product?.latest_cost_price &&
    prev.product?.name === next.product?.name &&
    prev.isActive === next.isActive &&
    prev.index === next.index &&
    prev.displayPrice === next.displayPrice &&
    prev.showLastPurchaseBadge === next.showLastPurchaseBadge &&
    prev.lastPurchase === next.lastPurchase &&
    prev.accountingEnabled === next.accountingEnabled &&
    prev.product?.accounting_stock === next.product?.accounting_stock &&
    prev.colorTheme?.accent === next.colorTheme?.accent &&
    prev.colorTheme?.main === next.colorTheme?.main
  );
});

export default ProductSearchItem;
