import React, { useState, useRef, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { m, AnimatePresence } from 'framer-motion';
import { formatNumber } from '@/lib/utils';
import { useFlatTheme } from '@/utils/cardGlassStyle';

/**
 * Portal-based Solid Glass Price Cost Tooltip (Vốn TB / Nhập cuối)
 * Renders into document.body with zIndex 999999 so table rows never bleed through,
 * styled identically to ActiveIngredientTooltip's solid glass surface + theme palette.
 */
export default function PriceCostTooltip({
  costPrice = 0,
  latestCostPrice = 0,
  placement = 'top',
  disabled = false,
  className = '',
  children
}) {
  const triggerRef = useRef(null);
  const isHoveredRef = useRef(false);
  const isFocusedRef = useRef(false);
  const closeTimerRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, actualPlacement: placement });
  const isFlatTheme = useFlatTheme();

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let actualPlacement = placement;
    if (placement === 'top' && rect.top < 90) {
      actualPlacement = 'bottom';
    } else if (placement === 'bottom' && vh - rect.bottom < 90) {
      actualPlacement = 'top';
    }

    const centerX = Math.max(120, Math.min(vw - 120, rect.left + rect.width / 2));
    const y = actualPlacement === 'top' ? rect.top - 10 : rect.bottom + 10;

    setCoords({ top: y, left: centerX, actualPlacement });
  }, [placement]);

  const openNow = useCallback(() => {
    if (disabled) return;
    clearTimeout(closeTimerRef.current);
    updatePosition();
    setIsOpen(true);
  }, [disabled, updatePosition]);

  const scheduleClose = useCallback(() => {
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      if (!isHoveredRef.current && !isFocusedRef.current) {
        setIsOpen(false);
      }
    }, 80);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onScrollOrResize = () => updatePosition();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    return () => clearTimeout(closeTimerRef.current);
  }, []);

  if (disabled) {
    return <div className={className}>{children}</div>;
  }

  const isTop = coords.actualPlacement === 'top';

  return (
    <>
      <div
        ref={triggerRef}
        onMouseEnter={() => {
          isHoveredRef.current = true;
          openNow();
        }}
        onMouseLeave={() => {
          isHoveredRef.current = false;
          scheduleClose();
        }}
        onFocusCapture={() => {
          isFocusedRef.current = true;
          openNow();
        }}
        onBlurCapture={() => {
          isFocusedRef.current = false;
          scheduleClose();
        }}
        className={className}
      >
        {children}
      </div>

      {typeof document !== 'undefined' &&
        (isFlatTheme ? (
          isOpen &&
          createPortal(
            <div
              style={{
                position: 'fixed',
                top: isTop ? undefined : `${coords.top}px`,
                bottom: isTop ? `${window.innerHeight - coords.top}px` : undefined,
                left: `${coords.left}px`,
                transform: 'translateX(-50%)',
                zIndex: 999999
              }}
              className="no-print print:hidden pointer-events-none"
            >
              <div
                role="tooltip"
                style={{ animation: 'swiss-soft-fade 100ms ease-out both' }}
                className="luxury-price-cost-tooltip relative bg-[var(--swiss-surface,#ffffff)] border border-[var(--swiss-rule-strong,#8fb384)] rounded-lg p-1.5 flex items-stretch gap-1.5 whitespace-nowrap"
              >
                <div className="flex flex-col items-center justify-center px-3.5 py-1.5 rounded-md bg-[var(--swiss-canvas,#eef3ec)] border border-[var(--swiss-rule,#cfe0c9)]">
                  <span className="text-[9px] uppercase font-black text-foreground/65 leading-none mb-1 tracking-[0.08em]">
                    Vốn TB
                  </span>
                  <span className="text-sm font-black text-foreground tabular-nums leading-tight">
                    {formatNumber(costPrice || 0)}
                    <span className="text-[10px] ml-0.5 opacity-60 font-bold">đ</span>
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center px-3.5 py-1.5 rounded-md bg-[var(--swiss-green-soft,#e6f2e2)] border border-[var(--swiss-rule-strong,#8fb384)]">
                  <span className="text-[9px] uppercase font-black text-primary leading-none mb-1 tracking-[0.08em]">
                    Nhập cuối
                  </span>
                  <span className="text-sm font-black text-primary tabular-nums leading-tight">
                    {formatNumber(latestCostPrice || 0)}
                    <span className="text-[10px] ml-0.5 opacity-75 font-bold">đ</span>
                  </span>
                </div>
              </div>
            </div>,
            document.body
          )
        ) : (
          isOpen &&
          createPortal(
            <div
              style={{
                position: 'fixed',
                top: isTop ? undefined : `${coords.top}px`,
                bottom: isTop ? `${window.innerHeight - coords.top}px` : undefined,
                left: `${coords.left}px`,
                transform: 'translateX(-50%)',
                zIndex: 999999
              }}
              className="no-print print:hidden pointer-events-none"
            >
              <AnimatePresence>
                <m.div
                  key="price-cost-tooltip"
                  initial={{ opacity: 0, scale: 0.96, y: isTop ? 4 : -4 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    y: 0,
                    transition: { duration: 0.14, ease: [0.22, 1, 0.36, 1] }
                  }}
                  exit={{
                    opacity: 0,
                    scale: 0.96,
                    y: isTop ? 3 : -3,
                    transition: { duration: 0.1, ease: 'easeIn' }
                  }}
                  role="tooltip"
                  className="luxury-price-cost-tooltip relative bg-[#faf8f3] dark:bg-[#151c14] border border-primary/25 rounded-2xl p-1.5 shadow-[0_12px_30px_-5px_rgba(var(--primary-rgb,45,80,22),0.22)] dark:shadow-[0_12px_30px_-5px_rgba(0,0,0,0.8)] flex items-stretch gap-1.5 whitespace-nowrap"
                >
                  <div className="flex flex-col items-center justify-center px-3.5 py-1.5 rounded-xl bg-primary/[0.06] dark:bg-white/[0.05] border border-primary/10 dark:border-white/10">
                    <span className="text-[9px] uppercase font-black text-foreground/65 leading-none mb-1 tracking-[0.08em]">
                      Vốn TB
                    </span>
                    <span className="text-sm font-black text-foreground tabular-nums leading-tight">
                      {formatNumber(costPrice || 0)}
                      <span className="text-[10px] ml-0.5 opacity-60 font-bold">đ</span>
                    </span>
                  </div>

                  <div className="flex flex-col items-center justify-center px-3.5 py-1.5 rounded-xl bg-primary/12 dark:bg-primary/20 border border-primary/25">
                    <span className="text-[9px] uppercase font-black text-primary leading-none mb-1 tracking-[0.08em]">
                      Nhập cuối
                    </span>
                    <span className="text-sm font-black text-primary tabular-nums leading-tight">
                      {formatNumber(latestCostPrice || 0)}
                      <span className="text-[10px] ml-0.5 opacity-75 font-bold">đ</span>
                    </span>
                  </div>

                  {isTop ? (
                    <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-[#faf8f3] dark:bg-[#151c14] border-r border-b border-primary/25 pointer-events-none" />
                  ) : (
                    <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-[#faf8f3] dark:bg-[#151c14] border-l border-t border-primary/25 pointer-events-none" />
                  )}
                </m.div>
              </AnimatePresence>
            </div>,
            document.body
          )
        ))}
    </>
  );
}
