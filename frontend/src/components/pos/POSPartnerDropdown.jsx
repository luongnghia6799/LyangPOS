import React, { memo, useRef, useCallback, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { User, Plus, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import ResizableDropdownContainer from '@/components/widgets/ResizableDropdownContainer';
import Portal from '@/components/widgets/Portal';
import PartnerSearchItem from './PartnerSearchItem';

const MAX_VISIBLE_PARTNERS = 50;

/**
 * POSPartnerDropdown - Isolated partner search dropdown component
 * Separated from POSPage to avoid full-page re-renders during keyboard navigation and search typing.
 */
const POSPartnerDropdown = memo(function POSPartnerDropdown({
  isOpen = false,
  searchQuery = '',
  filteredPartners = [],
  activeIndex = 0,
  scrollRef,
  onHover,
  onSelectRetail,
  onSelectPartner,
  onCreateQuickPartner,
  onContextMenu,
  showRetailOption = true,
  defaultWidth = 600,
  dropdownStyle,
  coords = null,
  usePortal = false,
  id = 'pos-partner-dropdown'
}) {
  const cbRef = useRef({ onHover, onSelectPartner, onContextMenu, activeIndex });
  cbRef.current = { onHover, onSelectPartner, onContextMenu, activeIndex };

  const stableHover = useCallback((index) => {
    if (cbRef.current.activeIndex !== index) cbRef.current.onHover?.(index);
  }, []);
  const stableSelectPartner = useCallback((selected) => cbRef.current.onSelectPartner?.(selected), []);
  const stableContextMenu = useCallback((e, p) => cbRef.current.onContextMenu?.(e, p), []);

  const hasSearch = Boolean(searchQuery);
  const showRetail = showRetailOption && !hasSearch;
  const itemCount = filteredPartners.length + (hasSearch ? 1 : (showRetail ? 1 : 0));

  // Cap DOM nodes to keep dropdown open/typing instant even with 1,000+ partners
  const visibleLimit = Math.max(MAX_VISIBLE_PARTNERS, activeIndex + 10);
  const visiblePartners = useMemo(
    () => (filteredPartners.length > visibleLimit ? filteredPartners.slice(0, visibleLimit) : filteredPartners),
    [filteredPartners, visibleLimit]
  );
  const hiddenCount = filteredPartners.length - visiblePartners.length;

  const shouldShow = usePortal
    ? isOpen && Boolean(coords && coords.top > 0)
    : isOpen;

  const dropdownContent = (
    <AnimatePresence>
      {shouldShow && (
        <ResizableDropdownContainer
          key={id}
          id={id}
          dropdownKey={id}
          storageKey="pos_partner_dropdown_size"
          coords={usePortal ? coords : null}
          defaultWidth={defaultWidth}
          defaultMaxHeight={500}
          className="!z-[3000] frosted-glass dropdown-frosted-glass"
          style={dropdownStyle}
          scrollRef={scrollRef}
          itemCount={itemCount}
        >
          {/* Option: Default Retail Guest (Khách vãng lai) */}
          {showRetail && (
            <div
              data-index={0}
              style={{ contain: 'layout style' }}
              className={cn(
                "pos-search-row relative flex items-center justify-between gap-3 px-3 py-2 rounded-xl cursor-pointer select-none border",
                activeIndex === 0 ? "is-active" : "border-transparent"
              )}
              onMouseMove={(e) => {
                if (activeIndex !== 0 && (e.movementX !== 0 || e.movementY !== 0)) {
                  stableHover(0);
                }
              }}
              onMouseDown={e => {
                e.preventDefault();
                onSelectRetail?.();
              }}
            >
              <span
                className={cn(
                  "pos-search-accent absolute left-1 top-2 bottom-2 w-[3px] rounded-full",
                  activeIndex === 0 ? "opacity-100" : "opacity-0"
                )}
              />
              <div className="flex items-center gap-2.5 pl-1 min-w-0">
                <div className="pos-search-avatar w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border bg-primary/[0.07] dark:bg-white/[0.08] text-primary dark:text-emerald-300 border-primary/12 dark:border-white/10">
                  <User size={17} strokeWidth={2.4} />
                </div>
                <div className="min-w-0">
                  <p className="pos-search-title font-black uppercase tracking-tight text-[14.5px] leading-snug text-slate-800 dark:text-slate-100">
                    Khách vãng lai
                  </p>
                  <p className="pos-search-sub text-[10.5px] font-bold text-slate-500 dark:text-slate-400 leading-snug">
                    Mặc định không lưu công nợ
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* List of matched partners (capped for 0-lag rendering) */}
          {visiblePartners.map((partner, idx) => {
            const targetIndex = showRetail ? idx + 1 : idx;
            const isItemActive = activeIndex === targetIndex;
            return (
              <PartnerSearchItem
                key={partner.id}
                partner={partner}
                isActive={isItemActive}
                index={idx}
                targetIndex={targetIndex}
                onHover={stableHover}
                onSelect={stableSelectPartner}
                onContextMenu={stableContextMenu}
              />
            );
          })}

          {hiddenCount > 0 && (
            <div className="px-3 py-1.5 text-center text-[10px] font-bold opacity-60 select-none">
              Còn {hiddenCount} đối tác khác — gõ tên hoặc SĐT để lọc nhanh
            </div>
          )}

          {/* Option: Quick create new partner */}
          {hasSearch && (
            <div
              className="mt-1 pt-1 border-t border-primary/10 dark:border-white/10"
            >
              <div
                className="flex items-center justify-between group/add px-3 py-2 rounded-xl hover:bg-primary/[0.08] dark:hover:bg-emerald-500/15 cursor-pointer transition-colors"
                onMouseDown={e => {
                  e.preventDefault();
                  onCreateQuickPartner?.(searchQuery);
                }}
              >
                <div className="flex items-center gap-2.5 pl-1">
                  <div className="w-8 h-8 bg-primary/12 dark:bg-emerald-500/20 rounded-xl flex items-center justify-center transition-transform text-primary dark:text-emerald-300 shrink-0">
                    <Plus size={16} strokeWidth={3} />
                  </div>
                  <div>
                    <p className="text-[9.5px] font-black uppercase tracking-widest text-slate-400 leading-none">
                      Đối tác mới
                    </p>
                    <p className="text-xs font-black tracking-tight text-primary dark:text-emerald-300 leading-snug mt-0.5">
                      Tạo nhanh "{searchQuery}"
                    </p>
                  </div>
                </div>
                <ChevronRight size={16} strokeWidth={2.5} className="text-primary/60 dark:text-emerald-400/70 transition-transform" />
              </div>
            </div>
          )}
        </ResizableDropdownContainer>
      )}
    </AnimatePresence>
  );

  if (usePortal) {
    return <Portal zIndex={400000}>{dropdownContent}</Portal>;
  }

  return dropdownContent;
});

export default POSPartnerDropdown;
