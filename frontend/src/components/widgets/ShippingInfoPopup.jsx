import React, { useState, useEffect, useRef } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { Truck, X, Phone, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCardGlassStyle, useGlassTheme } from '@/utils/cardGlassStyle';

const ShippingInfoPopup = React.memo(function ShippingInfoPopup({
  isOpen,
  initialAddress = '',
  initialPhone = '',
  hasFertilizer = false,
  fertilizerCount = 1,
  onOpenDeliveryReminder,
  onClose,
  onSave,
  onDisableShipping,
  placement = 'bottom',
  className = ''
}) {
  const [address, setAddress] = useState(initialAddress);
  const [phone, setPhone] = useState(initialPhone);
  const popupRef = useRef(null);
  const prevOpenRef = useRef(false);

  const { isDark } = useGlassTheme();
  const baseGlass = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });

  // Sync ref values to avoid tearing/re-attaching listeners on every keystroke
  const valuesRef = useRef({ address, phone });
  valuesRef.current = { address, phone };

  const callbacksRef = useRef({ onSave, onClose, onOpenDeliveryReminder, onDisableShipping });
  callbacksRef.current = { onSave, onClose, onOpenDeliveryReminder, onDisableShipping };

  // Only sync when popup opens (transition from closed to open)
  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      setAddress(initialAddress || '');
      setPhone(initialPhone || '');
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, initialAddress, initialPhone]);

  const handleClose = (e) => {
    e?.stopPropagation?.();
    callbacksRef.current.onSave?.(valuesRef.current);
    callbacksRef.current.onClose?.();
  };

  const handleBlur = () => {
    callbacksRef.current.onSave?.(valuesRef.current);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (popupRef.current && popupRef.current.contains(e.target)) {
        return;
      }
      if (e.target && e.target.closest && e.target.closest('[data-shipping-trigger="true"]')) {
        return;
      }
      callbacksRef.current.onSave?.(valuesRef.current);
      callbacksRef.current.onClose?.();
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        callbacksRef.current.onSave?.(valuesRef.current);
        callbacksRef.current.onClose?.();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const isTop = placement === 'top';

  const popoverGlassStyle = {
    ...baseGlass,
    backgroundColor: baseGlass?.backgroundColor || (isDark ? 'rgba(14, 22, 16, 0.88)' : 'rgba(255, 255, 255, 0.88)'),
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    borderColor: baseGlass?.borderColor || (isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'),
    willChange: 'transform, opacity',
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <m.div
          key="shipping-info-popup"
          ref={popupRef}
          initial={{
            opacity: 0,
            scale: 0.95,
            y: isTop ? -8 : 10,
          }}
          animate={{
            opacity: 1,
            scale: 1,
            y: 0,
          }}
          exit={{
            opacity: 0,
            scale: 0.95,
            y: isTop ? -8 : 10,
            transition: {
              duration: 0.14,
              ease: 'easeOut'
            }
          }}
          transition={{
            type: 'spring',
            stiffness: 440,
            damping: 30,
            mass: 0.75
          }}
          style={popoverGlassStyle}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            'w-[340px] p-4 rounded-[24px] border shadow-2xl z-[3500] transform-gpu text-slate-800 dark:text-slate-100',
            isTop ? 'absolute right-0 top-full mt-2 origin-top-right' : 'absolute bottom-full left-0 mb-3 origin-bottom-left',
            className
          )}
        >
          {/* Header */}
          <div className="flex justify-between items-center gap-2 pb-3 mb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-primary/12 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                <Truck size={15} strokeWidth={2.4} />
              </div>
              <div className="text-[11px] font-black text-primary uppercase tracking-wider truncate">
                Thông tin giao hàng
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onDisableShipping && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    callbacksRef.current.onDisableShipping?.();
                  }}
                  className="text-[10px] font-extrabold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/18 px-2.5 py-1 rounded-full border border-rose-500/20 transition-colors cursor-pointer"
                  title="Tắt chế độ giao hàng"
                >
                  Tắt giao hàng
                </button>
              )}
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-black/[0.045] hover:bg-black/[0.09] dark:bg-white/[0.06] dark:hover:bg-white/[0.14] text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                title="Đóng (Esc)"
              >
                <X size={14} strokeWidth={2.5} />
              </button>
            </div>
          </div>

          {/* Fertilizer Delivery Reminder CTA */}
          {hasFertilizer && (
            <div className="mb-3.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  callbacksRef.current.onSave?.(valuesRef.current);
                  callbacksRef.current.onOpenDeliveryReminder?.();
                  callbacksRef.current.onClose?.();
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-primary hover:brightness-110 active:scale-[0.98] text-white shadow-sm cursor-pointer transition-all duration-150 group"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2 w-2 rounded-full bg-amber-300 shrink-0" />
                  <Truck size={14} strokeWidth={2.5} className="shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  <span className="text-[10.5px] font-black uppercase tracking-wider truncate">
                    Tạo Nhắc Chở Phân ({fertilizerCount})
                  </span>
                </div>
                <span className="text-[9px] font-black uppercase tracking-tight bg-white/20 px-2 py-0.5 rounded-full shrink-0">
                  Mở nhắc →
                </span>
              </button>
            </div>
          )}

          {/* Fields */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 ml-1 flex items-center gap-1.5">
                <MapPin size={11} className="text-primary/80" />
                <span>Địa chỉ giao hàng</span>
              </label>
              <textarea
                placeholder="Nhập địa chỉ nhận hàng..."
                rows={2}
                className="w-full px-3.5 py-2.5 bg-white/75 dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/50 focus:ring-2 focus:ring-primary/15 rounded-2xl text-xs font-semibold outline-none transition-all resize-none text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                onBlur={handleBlur}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 ml-1 flex items-center gap-1.5">
                <Phone size={11} className="text-primary/80" />
                <span>Số điện thoại nhận</span>
              </label>
              <div className="relative">
                <Phone size={13} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none" />
                <input
                  type="text"
                  placeholder="SĐT người nhận..."
                  className="w-full h-10 pl-9 pr-3.5 bg-white/75 dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] focus:border-primary/50 focus:ring-2 focus:ring-primary/15 rounded-2xl text-xs font-semibold outline-none transition-all text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 tabular-nums"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onBlur={handleBlur}
                />
              </div>
            </div>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}, (prevProps, nextProps) => {
  if (!prevProps.isOpen && !nextProps.isOpen) {
    return true;
  }
  if (prevProps.isOpen !== nextProps.isOpen) {
    return false;
  }
  if (prevProps.hasFertilizer !== nextProps.hasFertilizer) return false;
  if (prevProps.fertilizerCount !== nextProps.fertilizerCount) return false;
  if (prevProps.placement !== nextProps.placement) return false;
  if (prevProps.className !== nextProps.className) return false;
  return true;
});

export default ShippingInfoPopup;
