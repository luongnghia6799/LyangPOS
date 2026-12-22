import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion as m, AnimatePresence } from 'framer-motion';
import {
  Edit3,
  Bot,
  Copy,
  ReceiptText,
  History,
  Trash2,
  Check,
  Package,
  UserCheck,
  Cloud,
  ChevronRight
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { cn } from '../../lib/utils';
import { executeMisaAccountingSync } from '../../lib/misaSync';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const MENU_CONTAINER_VARIANTS = {
  hidden: { opacity: 0, scale: 0.94, y: -8 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      duration: 0.17,
      ease: [0.22, 1, 0.36, 1],
    },
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: -6,
    transition: {
      duration: 0.14,
      delay: 0.06,
      ease: [0.4, 0, 1, 1],
    },
  },
};

const MENU_LIST_VARIANTS = {
  hidden: {},
  visible: {
    transition: {
      delayChildren: 0.02,
      staggerChildren: 0.022,
    },
  },
  exit: {
    transition: {
      staggerChildren: 0.014,
      staggerDirection: -1,
    },
  },
};

const WATERFALL_ITEM_VARIANTS = {
  hidden: { opacity: 0, y: -10, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.18,
      ease: [0.22, 1, 0.36, 1],
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.97,
    transition: {
      duration: 0.11,
      ease: [0.4, 0, 1, 1],
    },
  },
};

const WATERFALL_DIVIDER_VARIANTS = {
  hidden: { opacity: 0, scaleX: 0.4 },
  visible: {
    opacity: 1,
    scaleX: 1,
    transition: { duration: 0.15, ease: [0.22, 1, 0.36, 1] },
  },
  exit: {
    opacity: 0,
    scaleX: 0.4,
    transition: { duration: 0.09, ease: [0.4, 0, 1, 1] },
  },
};

/**
 * Custom Context Menu for Product & Partner interactions
 * Styled identically to global ContextMenu (Glass surface + Waterfall cascade)
 */
export default function ActionContextMenu({
  isOpen,
  position,
  type = 'product', // 'product' | 'partner'
  data = null,      // product object or partner object
  onClose,
  onEdit,
  onConsultAI,
  onViewHistory,
  onDelete,
  extraItems = []
}) {
  const isGlassTheme = useGlassTheme();
  const rawGlassStyle = useCardGlassStyle({ opacityScale: 1.5, includeGlow: false });
  const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  const menuRef = useRef(null);
  const [copied, setCopied] = useState(false);

  // Keep last valid snapshot so AnimatePresence plays full exit cascade
  const lastSnapshotRef = useRef({ data, type, position });
  if (isOpen && data) {
    lastSnapshotRef.current = { data, type, position };
  }
  const activeData = (isOpen && data) ? data : lastSnapshotRef.current.data;
  const activeType = (isOpen && data) ? type : lastSnapshotRef.current.type;
  const activePos = (isOpen && data) ? position : lastSnapshotRef.current.position;

  const isAccountingEnabled =
    import.meta.env.VITE_FEATURE_ACCOUNTING_ENABLED !== 'false' &&
    localStorage.getItem('feature_accounting_enabled') !== 'false';

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };

    const handleOutsideClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose?.();
      }
    };

    const handleScroll = () => {
      onClose?.();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [isOpen, onClose]);

  // Calculate viewport-safe positioning + transformOrigin
  const menuWidth = 264;
  const menuHeight = activeType === 'product' ? 320 : 240;
  let posX = activePos?.x || 0;
  let posY = activePos?.y || 0;
  let originX = 'left';
  let originY = 'top';

  if (typeof window !== 'undefined') {
    if (posX + menuWidth > window.innerWidth - 8) {
      posX = Math.max(8, posX - menuWidth);
      originX = 'right';
    }
    if (posY + menuHeight > window.innerHeight - 8) {
      posY = Math.max(8, window.innerHeight - menuHeight - 8);
      originY = 'bottom';
    }
    posX = Math.max(8, posX);
    posY = Math.max(8, posY);
  }

  const handleCopyText = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
      onClose?.();
    }, 380);
  };

  const isPartner = activeType === 'partner';
  const itemName = activeData
    ? (isPartner ? (activeData.name || 'Đối tác') : (activeData.name || activeData.product_name || 'Sản phẩm'))
    : '';
  const itemSub = activeData
    ? (isPartner ? (activeData.phone || 'Không có SĐT') : (activeData.code || activeData.product_code || activeData.unit || 'Sản phẩm'))
    : '';

  const menuSurfaceStyle = {
    position: 'fixed',
    top: posY,
    left: posX,
    transformOrigin: `${originY} ${originX}`,
    willChange: 'transform, opacity',
    zIndex: 9999999,
    ...(isGlassTheme
      ? {
          backgroundColor: rawGlassStyle.backgroundColor || (isDarkDoc ? 'rgba(14, 20, 17, 0.92)' : 'rgba(255, 255, 255, 0.9)'),
          ...(rawGlassStyle.backgroundImage ? { backgroundImage: rawGlassStyle.backgroundImage } : {}),
          borderColor: rawGlassStyle.borderColor || (isDarkDoc ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'),
        }
      : {})
  };

  const show = Boolean(isOpen && activeData);

  return createPortal(
    <AnimatePresence>
      {show && (
        <m.div
          key="action-context-menu"
          ref={menuRef}
          variants={MENU_CONTAINER_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          style={menuSurfaceStyle}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClose?.();
          }}
          className={cn(
            "manga-dropdown relative w-[264px] text-slate-800 dark:text-slate-100 rounded-2xl border shadow-[0_20px_50px_-12px_rgba(0,0,0,0.28)] dark:shadow-[0_25px_60px_rgba(0,0,0,0.7)] p-2 overflow-hidden select-none frosted-glass dropdown-frosted-glass font-sans",
            !isGlassTheme && "border-black/[0.08] dark:border-white/[0.1]"
          )}
        >
          {/* Content Layer - Waterfall Cascade */}
          <m.div variants={MENU_LIST_VARIANTS} className="relative z-10 flex flex-col gap-0.5">
            {/* Compact Target Header Card */}
            <m.div
              variants={WATERFALL_ITEM_VARIANTS}
              className="px-2.5 py-2 mb-1 bg-black/[0.035] dark:bg-white/[0.06] rounded-xl border border-black/[0.05] dark:border-white/[0.06] flex items-center gap-2.5"
            >
              <div className={cn(
                "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border",
                isPartner
                  ? "bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/20"
                  : "bg-primary/12 text-primary border-primary/20"
              )}>
                {isPartner ? <UserCheck size={15} strokeWidth={2.4} /> : <Package size={15} strokeWidth={2.4} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-black text-xs truncate leading-tight text-slate-900 dark:text-white" title={itemName}>
                  {itemName}
                </div>
                <div className="text-[10px] font-bold text-slate-400 dark:text-slate-400 truncate font-mono mt-0.5">
                  {itemSub}
                </div>
              </div>
            </m.div>

            {/* 1. Edit Action */}
            {onEdit && (
              <ActionMenuItem
                icon={Edit3}
                label={isPartner ? 'Sửa thông tin đối tác' : 'Xem & Sửa sản phẩm'}
                onClick={() => {
                  onClose?.();
                  onEdit(activeData);
                }}
              />
            )}

            {/* 2. AI Consultation for Product */}
            {!isPartner && onConsultAI && (
              <ActionMenuItem
                icon={Bot}
                label="Hỏi Trợ lý AI (Công dụng, liều...)"
                accent
                badge="AI"
                onClick={() => {
                  onClose?.();
                  onConsultAI(activeData);
                }}
              />
            )}

            {/* 3. History / Debt */}
            {onViewHistory && (
              <ActionMenuItem
                icon={isPartner ? ReceiptText : History}
                label={isPartner ? 'Xem Công nợ / Lịch sử mua' : 'Xem Lịch sử giá & Nhập xuất'}
                onClick={() => {
                  onClose?.();
                  onViewHistory(activeData);
                }}
              />
            )}

            {/* 4. MISA Quick Sync */}
            {!isPartner && isAccountingEnabled && (
              <>
                <m.div variants={WATERFALL_DIVIDER_VARIANTS} className="h-px bg-black/[0.06] dark:bg-white/[0.08] my-1 mx-1 origin-left" />
                <ActionMenuItem
                  icon={Cloud}
                  label="Đồng bộ nhanh MISA"
                  highlight
                  badge="MISA"
                  onClick={async () => {
                    onClose?.();
                    const toastId = toast.loading('Đang đồng bộ tồn kho từ MISA AMIS...');
                    try {
                      const res = await executeMisaAccountingSync();
                      if (res.success) {
                        toast.success(res.message, { id: toastId, duration: 5000 });
                      } else {
                        toast.error(res.message, { id: toastId, duration: 5000 });
                      }
                    } catch (err) {
                      toast.error(err.message || 'Lỗi khi đồng bộ tồn kho từ MISA', { id: toastId });
                    }
                  }}
                />
              </>
            )}

            {/* 5. Copy Name */}
            <ActionMenuItem
              icon={copied ? Check : Copy}
              label={copied ? 'Đã sao chép!' : `Sao chép tên ${isPartner ? 'đối tác' : 'sản phẩm'}`}
              accent={copied}
              onClick={() => handleCopyText(itemName)}
            />

            {/* Extra custom items */}
            {extraItems.map((item, idx) => (
              <ActionMenuItem
                key={idx}
                icon={item.icon || ChevronRight}
                label={item.label}
                danger={item.danger}
                onClick={() => {
                  onClose?.();
                  item.onClick?.(activeData);
                }}
              />
            ))}

            {/* Delete from Cart */}
            {onDelete && (
              <>
                <m.div variants={WATERFALL_DIVIDER_VARIANTS} className="h-px bg-black/[0.06] dark:bg-white/[0.08] my-1 mx-1 origin-left" />
                <ActionMenuItem
                  icon={Trash2}
                  label="Xóa khỏi giỏ hàng"
                  danger
                  onClick={() => {
                    onClose?.();
                    onDelete(activeData);
                  }}
                />
              </>
            )}

            {/* Minimal Theme Footer */}
            <m.div
              variants={WATERFALL_ITEM_VARIANTS}
              className="mt-1 px-2.5 py-1.5 bg-black/[0.03] dark:bg-white/[0.05] rounded-xl flex items-center justify-between border border-black/[0.05] dark:border-white/[0.06]"
            >
              <span className="text-[9px] font-black text-slate-400 tracking-[0.14em] uppercase">
                {isPartner ? 'Tác vụ đối tác' : 'Tác vụ sản phẩm'}
              </span>
              <span className="text-[9px] font-bold text-slate-400/80">Esc: Đóng</span>
            </m.div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

const ActionMenuItem = ({ icon: Icon, label, onClick, danger, highlight, accent, badge, disabled }) => (
  <m.button
    type="button"
    variants={WATERFALL_ITEM_VARIANTS}
    onClick={onClick}
    disabled={disabled}
    className={cn(
      "w-full group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-colors font-semibold text-xs cursor-pointer disabled:opacity-50 disabled:pointer-events-none",
      accent
        ? "bg-primary/10 hover:bg-primary/18 text-primary font-bold border border-primary/20"
        : highlight
          ? "bg-sky-500/10 hover:bg-sky-500/18 text-sky-700 dark:text-sky-300 font-bold border border-sky-500/20"
          : danger
            ? "text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-300"
            : "text-slate-700 dark:text-slate-200 hover:bg-primary/[0.08] dark:hover:bg-white/[0.08] hover:text-slate-900 dark:hover:text-white"
    )}
  >
    <div className="flex items-center gap-2.5 min-w-0">
      <Icon
        size={15}
        className={cn(
          "shrink-0 transition-transform duration-150",
          accent
            ? "text-primary"
            : highlight
              ? "text-sky-600 dark:text-sky-400"
              : danger
                ? "text-rose-500 dark:text-rose-400"
                : "text-slate-400 dark:text-slate-400 group-hover:text-primary"
        )}
      />
      <span className="text-xs font-bold tracking-tight truncate">{label}</span>
    </div>
    {badge ? (
      <span className={cn(
        "text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md shrink-0",
        highlight
          ? "bg-sky-500/18 text-sky-600 dark:text-sky-300"
          : "bg-primary/15 text-primary"
      )}>
        {badge}
      </span>
    ) : (
      <ChevronRight
        size={13}
        className={cn(
          "opacity-0 -translate-x-1 group-hover:opacity-70 group-hover:translate-x-0 transition-all shrink-0",
          accent
            ? "opacity-70 translate-x-0 text-primary"
            : highlight
              ? "opacity-70 translate-x-0 text-sky-600 dark:text-sky-400"
              : danger
                ? "text-rose-500"
                : "text-slate-400 group-hover:text-primary"
        )}
      />
    )}
  </m.button>
);
