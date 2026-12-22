import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion as m, AnimatePresence } from 'framer-motion';
import { Leaf, X, Trash2, Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const computeNoteAnchor = () => {
  const POPOVER_W = 396;
  const MARGIN = 14;
  if (typeof window === 'undefined') {
    return { bottom: 112, left: 88, width: POPOVER_W };
  }
  const anchor =
    document.getElementById('note-bubble') ||
    document.getElementById('partner-card-bubble') ||
    document.getElementById('partner-bubble');

  if (anchor) {
    const rect = anchor.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const clampedLeft = Math.max(
        MARGIN,
        Math.min(rect.left, window.innerWidth - POPOVER_W - MARGIN)
      );
      const bottomFromEdge = Math.max(MARGIN, window.innerHeight - rect.top + 12);
      return {
        bottom: Math.min(bottomFromEdge, window.innerHeight - 320),
        left: clampedLeft,
        width: Math.min(POPOVER_W, window.innerWidth - MARGIN * 2)
      };
    }
  }
  return { bottom: 112, left: 88, width: Math.min(POPOVER_W, window.innerWidth - MARGIN * 2) };
};

/**
 * Anchored, theme-aware Glass Popover for Order Notes
 */
const OrderNoteModal = React.memo(function OrderNoteModal({
  isOpen,
  initialNote = '',
  partnerName = '',
  title = 'Ghi chú đơn hàng',
  subtitle = '',
  placeholder = 'Nhập ghi chú chi tiết cho đơn hàng tại đây...\n(Ví dụ: Giao hàng buổi chiều, bọc hàng cẩn thận...)',
  onClose,
  onSave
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
  const textareaRef = useRef(null);
  const localNoteRef = useRef(initialNote || '');
  const [localNote, setLocalNote] = useState(initialNote || '');
  const [anchorPos, setAnchorPos] = useState(() => computeNoteAnchor());

  const updateNote = (val) => {
    localNoteRef.current = val;
    setLocalNote(val);
  };

  useEffect(() => {
    if (!isOpen) return;
    localNoteRef.current = initialNote || '';
    setLocalNote(initialNote || '');
    setAnchorPos(computeNoteAnchor());

    const timer = setTimeout(() => {
      textareaRef.current?.focus();
    }, 25);

    const handleResize = () => setAnchorPos(computeNoteAnchor());
    const handlePointerDownOutside = (e) => {
      if (e.target?.closest?.('#note-bubble')) return;
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        onSave?.(localNoteRef.current);
        onClose?.();
      }
    };

    window.addEventListener('resize', handleResize);
    document.addEventListener('pointerdown', handlePointerDownOutside, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('pointerdown', handlePointerDownOutside, true);
    };
  }, [isOpen, initialNote, onClose, onSave]);

  const handleClose = () => {
    onSave?.(localNoteRef.current);
    onClose?.();
  };

  const handleClear = () => {
    updateNote('');
    onSave?.('');
    textareaRef.current?.focus();
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <m.div
          ref={popoverRef}
          key="order-note-popover"
          initial={{ opacity: 0, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            zIndex: 280000,
            ...anchorPos,
            ...glassStyle
          }}
          className={cn(
            'rounded-[1.75rem] border p-4 space-y-3 text-foreground shadow-[0_20px_54px_-14px_rgba(0,0,0,0.3)] select-none font-sans transform-gpu',
            !isGlass && 'bg-[var(--card-bg)] border-[var(--border-color)]'
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                <Leaf size={16} strokeWidth={2.4} />
              </div>
              <div className="min-w-0">
                <h3 className="font-black text-xs uppercase tracking-wide text-foreground leading-tight truncate">
                  {title}
                </h3>
                <p className="text-[10px] font-semibold text-muted-foreground truncate">
                  {subtitle || (partnerName ? `Áp dụng cho: ${partnerName}` : 'Ghi chú sẽ được in lên hóa đơn')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-7 h-7 rounded-xl flex items-center justify-center text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
              title="Đóng (Esc)"
            >
              <X size={15} strokeWidth={2.5} />
            </button>
          </div>

          {/* Textarea */}
          <textarea
            ref={textareaRef}
            rows={4}
            value={localNote}
            onChange={(e) => updateNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                handleClose();
              } else if (e.key === 'Enter' && e.ctrlKey) {
                e.preventDefault();
                e.stopPropagation();
                handleClose();
              }
            }}
            placeholder={placeholder}
            className="w-full p-3 bg-white/75 dark:bg-black/30 border border-black/[0.08] dark:border-white/12 rounded-2xl text-xs font-semibold text-foreground placeholder:text-muted-foreground/60 placeholder:italic focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 transition-all resize-none leading-relaxed custom-scrollbar"
          />

          {/* Footer */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-black/[0.06] dark:border-white/[0.08]">
            {localNote ? (
              <button
                type="button"
                onClick={handleClear}
                className="px-2.5 py-1.5 text-[11px] font-bold text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={12} />
                <span>Xóa</span>
              </button>
            ) : (
              <span className="text-[10px] font-semibold text-muted-foreground/70 pl-1">
                Ctrl + Enter để lưu nhanh
              </span>
            )}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleClose}
                className="px-3 py-1.5 text-[11px] font-bold text-muted-foreground hover:text-foreground hover:bg-black/[0.04] dark:hover:bg-white/[0.06] rounded-xl transition-colors cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-1.5 text-[11px] font-black uppercase tracking-wider text-white bg-primary hover:brightness-105 rounded-xl active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
              >
                <Check size={13} strokeWidth={2.8} />
                <span>Xong</span>
              </button>
            </div>
          </div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body
  );
});

export default OrderNoteModal;
