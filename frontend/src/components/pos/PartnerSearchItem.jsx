import React from 'react';
import { User, Phone, MapPin } from 'lucide-react';
import { cn, formatNumber } from '@/lib/utils';
import MarqueeText from '@/components/widgets/MarqueeText';

/**
 * Memoized single item in Partner Search Dropdown.
 * Spotlight / Raycast-inspired Theme Glass row (0ms instant active state, zero arrow flicker).
 */
const PartnerSearchItem = React.memo(function PartnerSearchItem({
  partner,
  isActive = false,
  index,
  targetIndex,
  onSelect,
  onHover,
  onContextMenu
}) {
  const debt = partner.debt_balance || 0;

  return (
    <div
      key={partner.id}
      data-index={targetIndex}
      onMouseMove={(e) => {
        if (!isActive && (e.movementX !== 0 || e.movementY !== 0)) {
          onHover?.(targetIndex);
        }
      }}
      onMouseDown={(e) => {
        e.preventDefault();
        onSelect?.(partner);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu?.(e, partner);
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

      {/* Left Column: Avatar + Name + Phone/Address */}
      <div className="flex items-center gap-2.5 relative z-10 min-w-0 flex-1 pl-1">
        <div className="pos-search-avatar w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border bg-primary/[0.07] dark:bg-white/[0.08] text-primary dark:text-emerald-300 border-primary/12 dark:border-white/10">
          <User size={17} strokeWidth={2.4} />
        </div>

        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={cn(
                "pos-search-badge px-1.5 py-0.5 rounded-md text-[9.5px] font-black uppercase tracking-wider border shrink-0",
                partner.is_customer && partner.is_supplier
                  ? "bg-sky-500/12 border-sky-500/25 text-sky-700 dark:text-sky-300"
                  : partner.is_customer
                    ? "bg-emerald-500/12 border-emerald-500/25 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-500/12 border-amber-500/25 text-amber-700 dark:text-amber-300"
              )}
            >
              {partner.is_customer && partner.is_supplier
                ? "KH & NCC"
                : partner.is_customer
                  ? "KH"
                  : "NCC"}
            </span>

            <div className="min-w-0 flex-1 overflow-hidden">
              {isActive ? (
                <MarqueeText
                  text={partner.name}
                  isActive={isActive}
                  className="pos-search-title font-black tracking-tight text-[14.5px] leading-snug text-slate-800 dark:text-slate-100"
                />
              ) : (
                <span className="pos-search-title block truncate font-black tracking-tight text-[14.5px] leading-snug text-slate-800 dark:text-slate-100">
                  {partner.name}
                </span>
              )}
            </div>
          </div>

          <div className="pos-search-sub flex items-center gap-3 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1 shrink-0 tabular-nums">
              <Phone size={11} strokeWidth={2.4} className="opacity-65" />
              {partner.phone || "---"}
            </span>
            {partner.address && (
              <span className="flex items-center gap-1 truncate max-w-[220px]">
                <MapPin size={11} strokeWidth={2.4} className="opacity-65 shrink-0" />
                <span className="truncate">{partner.address}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Debt + Status (flush right, zero wasted space) */}
      <div className="flex flex-col items-end relative z-10 shrink-0 pl-1">
        <div
          className={cn(
            "pos-search-price text-[17px] font-black tabular-nums tracking-tight leading-tight",
            debt > 0
              ? "text-rose-600 dark:text-rose-400"
              : debt < 0
                ? "text-amber-600 dark:text-amber-400"
                : "text-emerald-600 dark:text-emerald-400"
          )}
        >
          {(debt > 0 ? "+" : "") + formatNumber(Math.abs(debt))}
          <span className="text-[10.5px] font-bold opacity-55 ml-0.5">₫</span>
        </div>
        <span
          className={cn(
            "pos-search-badge mt-0.5 px-1.5 py-0.2 rounded-md text-[9px] font-black uppercase tracking-wider border",
            debt > 0
              ? "bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400"
              : debt < 0
                ? "bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-400"
                : "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
          )}
        >
          {debt > 0 ? "Khách nợ" : debt < 0 ? "Mình nợ" : "Hết nợ"}
        </span>
      </div>
    </div>
  );
}, (prev, next) => {
  return (
    prev.partner?.id === next.partner?.id &&
    prev.partner?.name === next.partner?.name &&
    prev.partner?.phone === next.partner?.phone &&
    prev.partner?.address === next.partner?.address &&
    prev.partner?.debt_balance === next.partner?.debt_balance &&
    prev.isActive === next.isActive &&
    prev.targetIndex === next.targetIndex
  );
});

export default PartnerSearchItem;
