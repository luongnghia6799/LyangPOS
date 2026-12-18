import React, { memo, useRef, useCallback } from 'react';
import { Plus } from 'lucide-react';
import ResizableDropdownContainer from '@/components/widgets/ResizableDropdownContainer';
import ProductSearchItem from './ProductSearchItem';
import { cn } from '../../lib/utils';

/**
 * POSProductDropdown - Isolated product search dropdown for both main and cart-row editing
 * Separated from POSPage to avoid full-page re-renders during keyboard navigation and search typing.
 */
const POSProductDropdown = memo(function POSProductDropdown({
  id = 'pos-product-dropdown',
  dropdownKey = 'pos-product-dropdown',
  storageKey = 'pos_product_dropdown_size',
  coords,
  scrollRef,
  products = [],
  activeIndex = 0,
  searchQuery = '',
  colorTheme,
  showLastPurchaseBadge = false,
  partnerLastPurchases = {},
  isAccountingFeatureEnabled = false,
  getCustomPrice,
  onHover,
  onSelect,
  onQuickStock,
  onContextMenu,
  onCreateNewProduct
}) {
  const cbRef = useRef({ onHover, onSelect, onQuickStock, onContextMenu, activeIndex });
  cbRef.current = { onHover, onSelect, onQuickStock, onContextMenu, activeIndex };

  const stableHover = useCallback((i) => {
    if (cbRef.current.activeIndex !== i) cbRef.current.onHover?.(i);
  }, []);
  const stableSelect = useCallback((p) => cbRef.current.onSelect?.(p), []);
  const stableQuickStock = useCallback((p, c) => cbRef.current.onQuickStock?.(p, c), []);
  const stableContextMenu = useCallback((e, p) => cbRef.current.onContextMenu?.(e, p), []);

  if (!searchQuery || !coords || coords.top <= 0) return null;

  return (
    <ResizableDropdownContainer
      key={id}
      id={id}
      dropdownKey={dropdownKey}
      storageKey={storageKey}
      coords={coords}
      defaultWidth={720}
      defaultMaxHeight={480}
      scrollRef={scrollRef}
      itemCount={products.length}
    >
      {products.map((prod, idx) => {
        const displayPrice = getCustomPrice ? getCustomPrice(prod) : undefined;
        return (
          <ProductSearchItem
            key={prod.id}
            product={prod}
            isActive={idx === activeIndex}
            index={idx}
            colorTheme={colorTheme}
            displayPrice={displayPrice}
            showLastPurchaseBadge={showLastPurchaseBadge}
            lastPurchase={partnerLastPurchases?.[prod.id]}
            accountingEnabled={isAccountingFeatureEnabled}
            onHover={stableHover}
            onSelect={stableSelect}
            onQuickStock={stableQuickStock}
            onContextMenu={stableContextMenu}
          />
        );
      })}

      {searchQuery && (
        <div className={cn(products.length > 0 && "mt-1 pt-1 border-t border-primary/10 dark:border-white/10")}>
          <div
            className="pos-search-quick-add flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl cursor-pointer group/quick-add select-none border"
            onMouseDown={(e) => {
              e.preventDefault();
              onCreateNewProduct?.(searchQuery.trim());
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="pos-quick-add-icon w-8 h-8 rounded-xl bg-primary/10 dark:bg-emerald-500/15 text-primary dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Plus size={16} strokeWidth={2.8} />
              </div>
              <div className="flex flex-col min-w-0">
                {products.length === 0 && (
                  <span className="pos-quick-add-sub text-[9.5px] font-black uppercase tracking-wider text-slate-400">
                    Chưa có trong danh mục
                  </span>
                )}
                <div className="pos-quick-add-title text-xs font-black uppercase tracking-tight truncate text-primary dark:text-emerald-300">
                  Thêm sản phẩm mới: <span className="underline underline-offset-2">"{searchQuery.trim()}"</span>
                </div>
              </div>
            </div>
            <div className="pos-quick-add-badge shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-primary/10 dark:bg-emerald-500/15 text-primary dark:text-emerald-300 border border-primary/20 dark:border-emerald-400/25 font-mono">
              <span>Thêm nhanh</span>
            </div>
          </div>
        </div>
      )}
    </ResizableDropdownContainer>
  );
});

export default POSProductDropdown;

