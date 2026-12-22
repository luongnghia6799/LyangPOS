import React, { useState, useEffect, useRef } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { Calendar, X, RotateCcw, Check } from 'lucide-react';
import Portal from '../widgets/Portal';
import CustomDatePicker from '../forms/CustomDatePicker';
import { cn } from '../../lib/utils';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const computeDateAnchor = () => {
  const POPOVER_W = 336;
  const MARGIN = 14;
  if (typeof window === 'undefined') {
    return { top: 64, right: MARGIN, width: POPOVER_W };
  }
  const btn = document.getElementById('pos-order-date-btn');
  if (btn) {
    const rect = btn.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const rightFromEdge = Math.max(MARGIN, window.innerWidth - rect.right);
      const clampedRight = Math.min(rightFromEdge, window.innerWidth - POPOVER_W - MARGIN);
      return {
        top: rect.bottom + 10,
        right: clampedRight,
        width: POPOVER_W
      };
    }
  }
  return { top: 64, right: MARGIN, width: POPOVER_W };
};

export default function OrderDatePickerModal({
  isOpen,
  initialDate = '',
  onClose,
  onConfirm
}) {
  const isGlass = useGlassTheme();
  const rawGlass = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
  const glassStyle = isGlass
    ? {
        ...rawGlass,
        backgroundColor: rawGlass.backdropFilter
          ? rawGlass.backgroundColor
          : (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
              ? 'rgba(14, 22, 16, 0.86)'
              : 'rgba(255, 255, 255, 0.86)'),
        backdropFilter: rawGlass.backdropFilter || 'blur(20px)',
        WebkitBackdropFilter: rawGlass.WebkitBackdropFilter || 'blur(20px)',
      }
    : {};

  const popoverRef = useRef(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [anchorPos, setAnchorPos] = useState(() => computeDateAnchor());

  useEffect(() => {
    if (!isOpen) return;
    setSelectedDate(initialDate || '');
    setAnchorPos(computeDateAnchor());

    const handleResize = () => setAnchorPos(computeDateAnchor());
    const handlePointerDownOutside = (e) => {
      if (e.target?.closest?.('#datepicker-portal-root')) return;
      if (e.target?.closest?.('#pos-order-date-btn')) return;
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        onClose?.();
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
      }
    };

    window.addEventListener('resize', handleResize);
    document.addEventListener('pointerdown', handlePointerDownOutside, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('pointerdown', handlePointerDownOutside, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, initialDate, onClose]);

  const handleResetToday = () => {
    setSelectedDate('');
    onConfirm?.('');
    onClose?.();
  };

  const handleConfirm = () => {
    onConfirm?.(selectedDate);
    onClose?.();
  };

  return (
    <Portal>
      <AnimatePresence>
        {isOpen && (
          <m.div
            ref={popoverRef}
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            style={{
              position: 'fixed',
              zIndex: 280000,
              ...anchorPos,
              ...glassStyle
            }}
            className={cn(
              'rounded-[1.75rem] border p-4 space-y-3.5 text-foreground shadow-[0_20px_54px_-14px_rgba(0,0,0,0.3)] select-none transform-gpu',
              !isGlass && 'bg-[var(--card-bg)] border-[var(--border-color)]'
            )}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                  <Calendar size={16} strokeWidth={2.4} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-black text-foreground uppercase tracking-wide leading-tight truncate">
                    Chọn ngày hóa đơn
                  </h3>
                  <p className="text-[10px] font-semibold text-muted-foreground truncate">
                    Đổi ngày tạo hoặc cập nhật đơn
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-7 h-7 rounded-xl flex items-center justify-center text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                title="Đóng (Esc)"
              >
                <X size={15} strokeWidth={2.5} />
              </button>
            </div>

            {/* Date Picker */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground px-0.5 block">
                Ngày giao dịch
              </label>
              <CustomDatePicker
                value={selectedDate}
                onChange={(val) => {
                  const finalVal = val?.target ? val.target.value : val;
                  setSelectedDate(finalVal || '');
                }}
                placeholder="Hôm nay (mặc định)..."
              />
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={handleResetToday}
                className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>Hôm nay</span>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-muted-foreground hover:text-foreground hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="px-3.5 py-1.5 bg-primary hover:brightness-105 text-white rounded-xl text-[11px] font-black uppercase tracking-wider transition-all active:scale-95 flex items-center gap-1 cursor-pointer"
                >
                  <Check size={13} strokeWidth={2.8} />
                  <span>Xác nhận</span>
                </button>
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </Portal>
  );
}
