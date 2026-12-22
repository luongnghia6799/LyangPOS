import React, { useEffect } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import {
  Bot,
  X,
  TriangleAlert,
  Camera,
  Plus,
  Sparkles,
  LoaderCircle,
  Trash2,
  ClipboardPaste,
  Upload
} from 'lucide-react';
import Portal from '@/components/widgets/Portal';
import { cn } from '@/lib/utils';
import { useCardGlassStyle, useGlassTheme } from '@/utils/cardGlassStyle';

/**
 * Theme-aware, lightweight AIScanInvoiceModal using Gemini AI OCR
 */
const AIScanInvoiceModal = React.memo(function AIScanInvoiceModal({
  isOpen = false,
  onClose,
  settings,
  apiKeyInput = '',
  onApiKeyChange,
  previewImages = [],
  onSetPreviewImages,
  onFileChange,
  onStartScan,
  isScanning = false,
  notify
}) {
  const isGlass = useGlassTheme();
  const rawGlass = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
  const modalGlassStyle = isGlass
    ? {
        ...rawGlass,
        backgroundColor: rawGlass.backdropFilter
          ? rawGlass.backgroundColor
          : (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
              ? 'rgba(14, 22, 16, 0.84)'
              : 'rgba(255, 255, 255, 0.84)'),
        backdropFilter: rawGlass.backdropFilter || 'blur(18px)',
        WebkitBackdropFilter: rawGlass.WebkitBackdropFilter || 'blur(18px)',
      }
    : {};

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer?.files?.length) {
      const imgFiles = Array.from(e.dataTransfer.files).filter(s => s.type.startsWith('image/'));
      if (imgFiles.length > 0) {
        const promises = imgFiles.map(s => new Promise(resolve => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(s);
        }));
        Promise.all(promises).then(results => {
          onSetPreviewImages(prev => [...prev, ...results]);
          if (notify) notify({ message: `Đã thêm ${imgFiles.length} ảnh thả vào!`, type: 'success' });
        });
      }
    }
  };

  return (
    <Portal>
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[500000] flex items-center justify-center p-4">
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="fixed inset-0 bg-black/35"
              onClick={onClose}
            />

            <m.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              style={modalGlassStyle}
              className={cn(
                'relative z-10 w-full max-w-[490px] rounded-[1.75rem] border p-5 space-y-4 text-foreground shadow-[0_20px_54px_-16px_rgba(0,0,0,0.3)] flex flex-col max-h-[88vh] transform-gpu',
                !isGlass && 'bg-[var(--card-bg)] border-[var(--border-color)]'
              )}
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                    <Bot size={19} strokeWidth={2.4} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-foreground uppercase tracking-wide leading-tight truncate">
                      Quét đơn hàng AI
                    </h3>
                    <p className="text-[10.5px] font-semibold text-muted-foreground truncate">
                      Tự động nhận dạng toa hàng & thêm vào giỏ bằng Gemini
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-xl flex items-center justify-center bg-black/[0.04] dark:bg-white/[0.06] hover:bg-rose-500/12 text-muted-foreground hover:text-rose-500 transition-colors cursor-pointer shrink-0"
                  title="Đóng (Esc)"
                >
                  <X size={16} strokeWidth={2.5} />
                </button>
              </div>

              {/* Body */}
              <div className="overflow-y-auto flex-1 space-y-3.5 custom-scrollbar">
                {!settings?.gemini_api_key && (
                  <div className="p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-2xl space-y-2">
                    <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-black text-[11px] uppercase">
                      <TriangleAlert size={14} /> Cần cấu hình Gemini API Key
                    </div>
                    <input
                      type="password"
                      value={apiKeyInput}
                      onChange={e => onApiKeyChange(e.target.value)}
                      placeholder="Nhập Gemini API Key..."
                      className="w-full px-3 py-2 bg-white/80 dark:bg-black/30 border border-black/[0.08] dark:border-white/12 rounded-xl text-xs font-mono outline-none focus:border-primary text-foreground transition-all"
                    />
                  </div>
                )}

                {/* Dropzone / Preview Grid */}
                <div
                  onDragOver={e => e.preventDefault()}
                  onDrop={handleDrop}
                  className={cn(
                    'flex flex-col justify-center items-center border-2 border-dashed rounded-[1.5rem] p-5 min-h-[230px] relative overflow-hidden group transition-colors',
                    previewImages.length > 0
                      ? 'border-primary/30 bg-black/[0.02] dark:bg-white/[0.03]'
                      : 'border-primary/25 hover:border-primary/50 bg-black/[0.02] dark:bg-white/[0.03] hover:bg-primary/[0.03]'
                  )}
                >
                  {previewImages.length > 0 ? (
                    <div className="w-full flex flex-col space-y-3">
                      <div className="grid grid-cols-3 gap-2.5 max-h-[230px] overflow-y-auto p-0.5 custom-scrollbar">
                        {previewImages.map((src, idx) => (
                          <div
                            key={idx}
                            className="relative aspect-square rounded-2xl overflow-hidden border border-black/[0.08] dark:border-white/12 group/thumb"
                          >
                            <img src={src} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => onSetPreviewImages(prev => prev.filter((_, n) => n !== idx))}
                              className="absolute top-1.5 right-1.5 w-6 h-6 bg-rose-500 hover:bg-rose-600 text-white rounded-full flex items-center justify-center transition-opacity opacity-0 group-hover/thumb:opacity-100 cursor-pointer shadow-sm"
                              title="Xóa ảnh này"
                            >
                              <X size={11} strokeWidth={3} />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] font-bold text-muted-foreground">
                          Đã chọn {previewImages.length} ảnh
                        </span>
                        <div className="flex items-center gap-1.5">
                          <label
                            htmlFor="pos-scan-image-upload"
                            className="px-3 py-1.5 bg-primary/12 hover:bg-primary/20 text-primary font-black text-[11px] rounded-xl cursor-pointer transition-colors flex items-center gap-1"
                          >
                            <Plus size={13} strokeWidth={2.8} /> Thêm ảnh
                          </label>
                          <button
                            type="button"
                            onClick={() => onSetPreviewImages([])}
                            className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/18 text-rose-600 dark:text-rose-400 font-black text-[11px] rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 size={12} /> Xóa hết
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <label
                      htmlFor="pos-scan-image-upload"
                      className="flex flex-col items-center justify-center cursor-pointer space-y-3.5 w-full py-6"
                    >
                      <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-105 group-hover:bg-primary/15 transition-all">
                        <Camera size={30} strokeWidth={2.2} />
                      </div>
                      <div className="text-center space-y-1">
                        <p className="text-sm font-black text-foreground">
                          Chụp, tải hoặc dán ảnh hóa đơn
                        </p>
                        <p className="text-[11px] text-muted-foreground font-semibold">
                          Nhấn để chọn tệp, kéo thả vào đây hoặc dán trực tiếp
                        </p>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/60 dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/10 text-[10px] font-bold text-muted-foreground">
                          <Upload size={11} className="text-primary" /> Chọn tệp
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/60 dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/10 text-[10px] font-bold text-muted-foreground">
                          <ClipboardPaste size={11} className="text-primary" /> Ctrl + V
                        </span>
                      </div>
                    </label>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    multiple={true}
                    capture="environment"
                    onChange={onFileChange}
                    className="hidden"
                    id="pos-scan-image-upload"
                  />
                </div>

                {previewImages.length > 0 && (
                  <button
                    type="button"
                    onClick={onStartScan}
                    disabled={isScanning || (!settings?.gemini_api_key && !apiKeyInput)}
                    className="w-full py-3 px-4 bg-primary hover:brightness-105 disabled:opacity-50 text-white font-black uppercase text-xs tracking-wider rounded-2xl flex items-center justify-center gap-2 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    {isScanning ? (
                      <>
                        <LoaderCircle size={15} className="animate-spin text-white" />
                        <span>Đang nhận dạng toa hàng bằng AI...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={15} className="text-white" />
                        <span>Bắt đầu quét & thêm vào giỏ</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </Portal>
  );
});

export default AIScanInvoiceModal;
