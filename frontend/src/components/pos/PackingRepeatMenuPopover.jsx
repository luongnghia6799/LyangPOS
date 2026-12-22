import React, { useEffect, useRef } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { RotateCcw, X, VolumeX, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import Portal from '@/components/widgets/Portal';
import { useCardGlassStyle, useGlassTheme } from '@/utils/cardGlassStyle';

/**
 * Popover chọn số lần lặp đọc soạn hàng — đồng bộ kiểu Popover theo live theme & glass
 */
export default function PackingRepeatMenuPopover({
  isOpen,
  onClose,
  position = { x: 100, y: 100 },
  isPackingSpeaking = false,
  packingSpeakingLoop = { current: 1, total: 1 },
  packingRepeatCount = 1,
  onSelectRepeat
}) {
  const popoverRef = useRef(null);
  const isGlass = useGlassTheme();
  const rawGlassStyle = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
  const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const popoverGlassStyle = isGlass
    ? {
        ...rawGlassStyle,
        backgroundColor: rawGlassStyle.backdropFilter
          ? rawGlassStyle.backgroundColor
          : (isDarkDoc ? 'rgba(14, 22, 16, 0.86)' : 'rgba(255, 255, 255, 0.86)'),
        backdropFilter: rawGlassStyle.backdropFilter || 'blur(20px)',
        WebkitBackdropFilter: rawGlassStyle.WebkitBackdropFilter || 'blur(20px)',
      }
    : {};

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
      }
    };
    const handlePointerDown = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('contextmenu', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('contextmenu', handlePointerDown);
    };
  }, [isOpen, onClose]);

  const options = [
    { value: 'step', label: 'Soạn từng món (1 món / lần)', desc: 'Bấm nút hoặc phím Insert để đọc từng món theo lộ trình', badge: '1/1' },
    { value: 1, label: 'Đọc 1 lần', desc: 'Mặc định, đọc hết danh sách rồi dừng', badge: '1x' },
    { value: 2, label: 'Lặp lại 2 lần', desc: 'Đọc lại danh sách 2 lượt liên tiếp', badge: '2x' },
    { value: 3, label: 'Lặp lại 3 lần', desc: 'Đọc lại danh sách 3 lượt liên tiếp', badge: '3x' },
    { value: 5, label: 'Lặp lại 5 lần', desc: 'Đọc lại danh sách 5 lượt liên tiếp', badge: '5x' },
    { value: Infinity, label: 'Lặp liên tục', desc: 'Phát vòng lặp vô hạn cho tới khi bấm dừng', badge: '∞' },
  ];

  const POPOVER_W = 292;
  const left = typeof window !== 'undefined'
    ? Math.max(12, Math.min(window.innerWidth - POPOVER_W - 12, position.x - 16))
    : 100;
  const top = typeof window !== 'undefined'
    ? Math.max(12, Math.min(window.innerHeight - 430, position.y))
    : 100;

  return (
    <Portal>
      <AnimatePresence>
        {isOpen && (
          <m.div
            ref={popoverRef}
            initial={{ opacity: 0, scale: 0.94, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -6 }}
            transition={{ type: 'spring', stiffness: 480, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left,
              top,
              width: POPOVER_W,
              zIndex: 260000,
              ...popoverGlassStyle,
            }}
            className={cn(
              'rounded-[1.5rem] border p-2.5 shadow-[0_20px_54px_-14px_rgba(0,0,0,0.34)] select-none no-print overflow-hidden transform-gpu text-slate-900 dark:text-slate-100',
              !isGlass && 'bg-[var(--card-bg,#fbf9f4)] border-[var(--border-color,rgba(0,0,0,0.1))]'
            )}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-2 py-1.5 mb-1.5 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                  <RotateCcw size={14} strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <div className="text-[12px] font-black tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                    Lặp Đọc Soạn Hàng
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {isPackingSpeaking
                      ? `Đang đọc lượt ${packingSpeakingLoop?.current || 1}/${(packingSpeakingLoop?.total === Infinity || packingSpeakingLoop?.total === 'Infinity') ? '∞' : (packingSpeakingLoop?.total || 1)}`
                      : 'Chọn số lần phát lại danh sách'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-6 h-6 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 flex items-center justify-center transition-colors active:scale-95 shrink-0 cursor-pointer"
                title="Đóng (ESC)"
              >
                <X size={13} strokeWidth={2.5} />
              </button>
            </div>

            {/* Options */}
            <div className="space-y-1">
              {options.map((opt) => {
                const isSelected =
                  packingRepeatCount === opt.value ||
                  (opt.value === Infinity && (packingRepeatCount === Infinity || packingRepeatCount === 'Infinity'));
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSelectRepeat(opt.value)}
                    className={cn(
                      'w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition-all duration-150 group cursor-pointer border',
                      isSelected
                        ? 'bg-primary/12 dark:bg-primary/20 text-primary border-primary/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]'
                        : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-200 border-transparent'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          'w-7 h-7 rounded-xl text-[10px] font-black flex items-center justify-center shrink-0 transition-colors',
                          isSelected
                            ? 'bg-primary text-white shadow-xs'
                            : 'bg-black/[0.045] dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 group-hover:bg-primary/10 group-hover:text-primary'
                        )}
                      >
                        {opt.badge}
                      </span>
                      <div className="min-w-0">
                        <div className={cn(
                          'text-[12px] leading-tight font-extrabold truncate',
                          isSelected ? 'text-primary' : 'text-slate-800 dark:text-slate-100'
                        )}>
                          {opt.label}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5">
                          {opt.desc}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center shrink-0 ml-2 shadow-xs">
                        <Check size={11} strokeWidth={3.2} />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* If in step mode, allow resetting step back to 1 */}
            {packingRepeatCount === 'step' && (
              <div className="mt-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => onSelectRepeat('reset_step')}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-primary/12 hover:bg-primary text-primary hover:text-white font-extrabold text-xs transition-all duration-150 border border-primary/20 cursor-pointer"
                >
                  <RotateCcw size={13} strokeWidth={2.5} />
                  <span>Đặt lại thứ tự về món đầu tiên</span>
                </button>
              </div>
            )}

            {/* If currently speaking, show stop button */}
            {isPackingSpeaking && (
              <div className="mt-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => onSelectRepeat('stop')}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-rose-500/12 hover:bg-rose-500 text-rose-600 hover:text-white dark:text-rose-400 dark:hover:text-white font-extrabold text-xs transition-all duration-150 border border-rose-500/20 cursor-pointer"
                >
                  <VolumeX size={14} strokeWidth={2.5} />
                  <span>Dừng đọc danh sách ngay</span>
                </button>
              </div>
            )}

            {/* Footnote */}
            <div className="mt-2 px-1 text-[9.5px] text-slate-400 dark:text-slate-500 text-center font-semibold">
              💡 Đè nút soạn ({'>'} 400ms) để chọn nhanh số lần đọc
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </Portal>
  );
}
