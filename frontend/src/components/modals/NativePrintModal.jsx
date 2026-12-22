import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import {
  Printer,
  X,
  RefreshCw,
  Minus,
  Plus,
  RotateCcw,
  Zap,
  Check,
  AlertCircle,
  Loader2,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  FileText,
  Palette,
  ChevronDown,
  Star,
  Search,
  BookmarkCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Portal from '../widgets/Portal';
import { cn } from '../../lib/utils';
import { BACKDROP_MOTION, MODAL_CARD_MOTION, BACKDROP_STYLE, MODAL_CARD_STYLE } from '../../lib/modalMotion';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';
import {
  FALLBACK_PAPER_PRESETS,
  isTauriNativePrintSupported,
  loadPrintPrefs,
  savePrintPrefs,
  loadSavedDefaults,
  saveDefaults,
  getPrintDialogMode,
  getWindowsPrinters,
  getPrinterPaperSizes,
  renderWebviewPrintPreviewPdf,
  printWebviewSilent,
  triggerSystemBrowserPrint,
} from '../../lib/nativePrint';

/**
 * Custom Glass Dropdown with search, check indicator, and per-item "Set as Default" star
 */
function GlassPrintDropdown({
  value,
  displayLabel,
  placeholder = 'Chọn...',
  options = [],
  onSelect,
  onSetDefault,
  searchable = false,
  searchPlaceholder = 'Tìm kiếm...',
  isGlassTheme = true,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuRect, setMenuRect] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);

  const updateRect = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 16;
    const spaceAbove = rect.top - 16;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    setMenuRect({
      left: rect.left,
      width: Math.max(rect.width, 280),
      top: openUp ? undefined : rect.bottom + 6,
      bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
      maxHeight: Math.min(320, Math.max(180, openUp ? spaceAbove - 8 : spaceBelow - 8)),
    });
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    updateRect();
    if (searchable) {
      setTimeout(() => searchInputRef.current?.focus(), 30);
    }
    const handleOutside = (e) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target) &&
        menuRef.current &&
        !menuRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside, true);
    window.addEventListener('resize', updateRect);
    window.addEventListener('keydown', handleEsc, true);
    return () => {
      window.removeEventListener('mousedown', handleOutside, true);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('keydown', handleEsc, true);
    };
  }, [open, searchable, updateRect]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        (opt.label || '').toLowerCase().includes(q) ||
        (opt.sublabel || '').toLowerCase().includes(q)
    );
  }, [options, query]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'w-full min-h-[38px] px-3 py-1.5 rounded-xl text-left text-xs font-bold flex items-center justify-between gap-2 border transition-all cursor-pointer',
          'bg-white/80 dark:bg-white/[0.06] text-slate-800 dark:text-white',
          open
            ? 'border-[#2d5016] dark:border-emerald-400 ring-2 ring-[#2d5016]/15 dark:ring-emerald-400/20'
            : 'border-[#2d5016]/20 dark:border-white/15 hover:border-primary/45 dark:hover:border-emerald-400/40'
        )}
      >
        <span className="truncate">{displayLabel || placeholder}</span>
        <ChevronDown
          size={14}
          className={cn(
            'shrink-0 text-[#8b6f47] dark:text-slate-400 transition-transform duration-150',
            open && 'rotate-180 text-[#2d5016] dark:text-emerald-400'
          )}
        />
      </button>

      <AnimatePresence>
        {open && menuRect && (
          <Portal>
            <m.div
              ref={menuRef}
              initial={{ opacity: 0, y: menuRect.bottom ? 6 : -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: menuRect.bottom ? 6 : -6, scale: 0.98 }}
              transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
              style={{
                position: 'fixed',
                left: menuRect.left,
                top: menuRect.top,
                bottom: menuRect.bottom,
                width: menuRect.width,
                maxHeight: menuRect.maxHeight,
                zIndex: 100050,
              }}
              className={cn(
                'no-print rounded-2xl border overflow-hidden flex flex-col shadow-[0_20px_50px_-12px_rgba(0,0,0,0.38)]',
                isGlassTheme
                  ? 'bg-white/92 dark:bg-[#121a14]/92 backdrop-blur-2xl border-[#2d5016]/20 dark:border-emerald-400/20'
                  : 'bg-[#fbf9f4] dark:bg-[#161b17] border-[#8b6f47]/30 dark:border-white/15'
              )}
              onClick={(e) => e.stopPropagation()}
            >
              {searchable && (
                <div className="p-2 border-b border-[#2d5016]/10 dark:border-white/10 shrink-0">
                  <div className="relative flex items-center">
                    <Search size={13} className="absolute left-2.5 text-slate-400 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      data-print-dropdown-search="true"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={searchPlaceholder}
                      className="w-full h-8 pl-8 pr-2.5 rounded-lg text-xs font-semibold bg-black/[0.04] dark:bg-white/[0.07] border border-transparent focus:border-[#2d5016]/35 dark:focus:border-emerald-400/40 text-slate-800 dark:text-white outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 custom-scrollbar">
                {filtered.length === 0 ? (
                  <div className="py-6 text-center text-xs font-semibold text-slate-400">
                    Không tìm thấy kết quả
                  </div>
                ) : (
                  filtered.map((opt) => {
                    const isSelected = opt.value === value;
                    return (
                      <div
                        key={opt.key || opt.value}
                        onClick={() => {
                          onSelect(opt.value, opt);
                          setOpen(false);
                        }}
                        className={cn(
                          'group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer select-none',
                          isSelected
                            ? 'bg-[#2d5016] text-white dark:bg-emerald-600 font-black'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-primary/10 dark:hover:bg-white/10 font-semibold'
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {isSelected && <Check size={12} strokeWidth={3} className="shrink-0" />}
                            <span className="truncate">{opt.label}</span>
                            {opt.badge && (
                              <span
                                className={cn(
                                  'text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0',
                                  isSelected
                                    ? 'bg-white/20 text-white'
                                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                )}
                              >
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          {opt.sublabel && (
                            <div
                              className={cn(
                                'text-[10px] truncate mt-0.5',
                                isSelected ? 'text-white/75' : 'text-slate-400 dark:text-slate-400'
                              )}
                            >
                              {opt.sublabel}
                            </div>
                          )}
                        </div>

                        {onSetDefault && opt.allowDefault !== false && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSetDefault(opt.value, opt);
                            }}
                            title={opt.isAppDefault ? 'Đang là mặc định LyangPOS' : 'Đặt làm mặc định LyangPOS'}
                            className={cn(
                              'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all cursor-pointer',
                              opt.isAppDefault
                                ? isSelected
                                  ? 'bg-amber-400/25 text-amber-300'
                                  : 'bg-amber-500/15 text-amber-500'
                                : isSelected
                                  ? 'text-white/50 hover:text-amber-300 hover:bg-white/15'
                                  : 'text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 hover:text-amber-500 hover:bg-amber-500/10'
                            )}
                          >
                            <Star
                              size={13}
                              className={opt.isAppDefault ? 'fill-current' : ''}
                            />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </m.div>
          </Portal>
        )}
      </AnimatePresence>
    </>
  );
}

export default function NativePrintModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [printers, setPrinters] = useState([]);
  const [loadingPrinters, setLoadingPrinters] = useState(false);
  const [printerPapers, setPrinterPapers] = useState(FALLBACK_PAPER_PRESETS);
  const [defaultPaperInfo, setDefaultPaperInfo] = useState({
    name: 'Mặc định máy in',
    width_mm: 210,
    height_mm: 297,
  });
  const [loadingPapers, setLoadingPapers] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [prefs, setPrefs] = useState(() => loadPrintPrefs());
  const [savedDefaults, setSavedDefaults] = useState(() => loadSavedDefaults());
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState('');
  const [pdfPageCount, setPdfPageCount] = useState(null);
  const [pdfError, setPdfError] = useState('');
  const [loadingPdfPreview, setLoadingPdfPreview] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(1);
  const pdfUrlRef = useRef('');
  const printingLockRef = useRef(false);
  const modalRef = useRef(null);
  const printBtnRef = useRef(null);

  const isGlassTheme = useGlassTheme();
  const rawGlassStyle = useCardGlassStyle({ opacityScale: 1.55, includeGlow: false });
  // Avoid animating backdrop-filter on the giant modal card (backdrop already blurs behind it -> locked 144 FPS)
  const modalGlassStyle = isGlassTheme
    ? {
        backgroundColor: document.documentElement.classList.contains('dark')
          ? 'rgba(14, 22, 16, 0.90)'
          : 'rgba(255, 255, 255, 0.88)',
        backgroundImage: rawGlassStyle.backgroundImage,
        borderColor: rawGlassStyle.borderColor,
        boxShadow: rawGlassStyle.boxShadow,
      }
    : {};

  const updatePref = useCallback((patch) => {
    setPrefs((prev) => savePrintPrefs({ ...prev, ...patch }));
  }, []);

  const fetchPapersForPrinter = useCallback(async (printerName, forceRefresh = false) => {
    setLoadingPapers(true);
    try {
      const data = await getPrinterPaperSizes(printerName, forceRefresh);
      const list = Array.isArray(data?.papers) && data.papers.length > 0 ? data.papers : FALLBACK_PAPER_PRESETS;
      setPrinterPapers(list);
      setDefaultPaperInfo({
        name: data?.default_paper_name || 'Mặc định máy in',
        width_mm: Number(data?.default_width_mm) || 210,
        height_mm: Number(data?.default_height_mm) || 297,
      });

      const defaults = loadSavedDefaults();
      const pinnedPaper = defaults.defaultPaperByPrinter?.[printerName || '__DEFAULT__'];

      setPrefs((prev) => {
        // If current paper is missing on this printer, apply pinned default paper for this printer (or reset)
        if (prev.paperName && !list.some((p) => p.name === prev.paperName)) {
          if (pinnedPaper && list.some((p) => p.name === pinnedPaper.name)) {
            return savePrintPrefs({
              ...prev,
              paperName: pinnedPaper.name,
              pageWidthMm: pinnedPaper.width_mm,
              pageHeightMm: pinnedPaper.height_mm,
            });
          }
          return savePrintPrefs({
            ...prev,
            paperName: '',
            pageWidthMm: null,
            pageHeightMm: null,
          });
        }
        // If no paper selected yet, auto-apply pinned default paper for this printer
        if (!prev.paperName && pinnedPaper && list.some((p) => p.name === pinnedPaper.name)) {
          return savePrintPrefs({
            ...prev,
            paperName: pinnedPaper.name,
            pageWidthMm: pinnedPaper.width_mm,
            pageHeightMm: pinnedPaper.height_mm,
          });
        }
        return prev;
      });
    } catch (err) {
      console.error('Failed to fetch printer paper sizes:', err);
      setPrinterPapers(FALLBACK_PAPER_PRESETS);
    } finally {
      setLoadingPapers(false);
    }
  }, []);

  const fetchPrinters = useCallback(
    async (forceRefresh = false) => {
      if (!isTauriNativePrintSupported()) return;
      setLoadingPrinters(true);
      try {
        const list = await getWindowsPrinters(forceRefresh);
        setPrinters(list);
        const defaults = loadSavedDefaults();
        setSavedDefaults(defaults);

        let chosenPrinter = loadPrintPrefs().printerName;
        if (
          defaults.defaultPrinterName &&
          list.some((p) => p.name === defaults.defaultPrinterName) &&
          !chosenPrinter
        ) {
          chosenPrinter = defaults.defaultPrinterName;
        }
        if ((!chosenPrinter || !list.some((p) => p.name === chosenPrinter)) && list.length > 0) {
          const preferred =
            list.find((p) => p.name === defaults.defaultPrinterName) ||
            list.find((p) => p.is_default) ||
            list[0];
          chosenPrinter = preferred.name;
          setPrefs((prev) => savePrintPrefs({ ...prev, printerName: chosenPrinter }));
        }
        await fetchPapersForPrinter(chosenPrinter, forceRefresh);
      } catch (err) {
        console.error('Failed to fetch printers:', err);
      } finally {
        setLoadingPrinters(false);
      }
    },
    [fetchPapersForPrinter]
  );

  const openModal = useCallback(() => {
    try {
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    } catch {
      // ignore
    }
    const defaults = loadSavedDefaults();
    setSavedDefaults(defaults);
    const current = loadPrintPrefs();
    const merged =
      !current.printerName && defaults.profile
        ? savePrintPrefs({ ...current, ...defaults.profile })
        : current;
    setPrefs(merged);
    setPdfError('');
    setPreviewZoom(1);
    setIsOpen(true);
    fetchPrinters(false);
  }, [fetchPrinters]);

  const handleSelectPrinter = useCallback(
    (nextPrinterName) => {
      const defaults = loadSavedDefaults();
      const pinnedPaper = defaults.defaultPaperByPrinter?.[nextPrinterName || '__DEFAULT__'];
      updatePref({
        printerName: nextPrinterName,
        paperName: pinnedPaper ? pinnedPaper.name : '',
        pageWidthMm: pinnedPaper ? pinnedPaper.width_mm : null,
        pageHeightMm: pinnedPaper ? pinnedPaper.height_mm : null,
      });
      fetchPapersForPrinter(nextPrinterName, false);
    },
    [updatePref, fetchPapersForPrinter]
  );

  const handleSetDefaultPrinter = useCallback(
    (printerName) => {
      const next = saveDefaults({ defaultPrinterName: printerName });
      setSavedDefaults(next);
      handleSelectPrinter(printerName);
      toast.success(`Đã đặt "${printerName || 'Máy in mặc định Windows'}" làm máy in mặc định`);
    },
    [handleSelectPrinter]
  );

  const handleSelectPaper = useCallback(
    (selectedName) => {
      if (!selectedName) {
        updatePref({
          paperName: '',
          pageWidthMm: null,
          pageHeightMm: null,
        });
        return;
      }
      const found = printerPapers.find((p) => p.name === selectedName);
      if (found) {
        updatePref({
          paperName: found.name,
          pageWidthMm: found.width_mm,
          pageHeightMm: found.height_mm,
        });
      }
    },
    [printerPapers, updatePref]
  );

  const handleSetDefaultPaper = useCallback(
    (selectedName) => {
      const printerKey = prefs.printerName || '__DEFAULT__';
      if (!selectedName) {
        const current = loadSavedDefaults();
        const nextMap = { ...(current.defaultPaperByPrinter || {}) };
        delete nextMap[printerKey];
        const next = saveDefaults({ defaultPaperByPrinter: nextMap });
        setSavedDefaults(next);
        handleSelectPaper('');
        toast.success('Đã đặt về khổ giấy mặc định của máy in');
        return;
      }
      const found = printerPapers.find((p) => p.name === selectedName);
      if (!found) return;
      const next = saveDefaults({
        defaultPaperByPrinter: {
          [printerKey]: {
            name: found.name,
            width_mm: found.width_mm,
            height_mm: found.height_mm,
          },
        },
      });
      setSavedDefaults(next);
      handleSelectPaper(found.name);
      toast.success(`Đã đặt "${found.name}" làm khổ giấy mặc định`);
    },
    [prefs.printerName, printerPapers, handleSelectPaper]
  );

  const handleSaveCurrentAsDefault = useCallback(() => {
    const printerKey = prefs.printerName || '__DEFAULT__';
    const paperEntry = prefs.paperName
      ? {
          [printerKey]: {
            name: prefs.paperName,
            width_mm: prefs.pageWidthMm || defaultPaperInfo.width_mm,
            height_mm: prefs.pageHeightMm || defaultPaperInfo.height_mm,
          },
        }
      : {};
    const next = saveDefaults({
      defaultPrinterName: prefs.printerName,
      defaultPaperByPrinter: paperEntry,
      profile: {
        printerName: prefs.printerName,
        paperName: prefs.paperName,
        pageWidthMm: prefs.pageWidthMm,
        pageHeightMm: prefs.pageHeightMm,
        landscape: prefs.landscape,
        colorMode: prefs.colorMode,
        scaleFactor: prefs.scaleFactor,
        copies: prefs.copies,
      },
    });
    setSavedDefaults(next);
    toast.success('Đã lưu toàn bộ thiết lập hiện tại làm mặc định!');
  }, [prefs, defaultPaperInfo]);

  const executeSilentPrint = useCallback(
    async (overridePrefs) => {
      if (printingLockRef.current) return;
      printingLockRef.current = true;
      setIsPrinting(true);
      const activePrefs = overridePrefs || prefs;
      try {
        await printWebviewSilent(activePrefs);
        const targetName = activePrefs.printerName || 'Máy in mặc định';
        toast.success(`Đã gửi lệnh in tới ${targetName}`);
        setIsOpen(false);
      } catch (err) {
        const msg = typeof err === 'string' ? err : err?.message || 'Không thể gửi lệnh in';
        toast.error(msg);
      } finally {
        setIsPrinting(false);
        printingLockRef.current = false;
      }
    },
    [prefs]
  );

  // Generate real WebView2 PDF preview with exact page breaks whenever paper/orientation/scale changes
  useEffect(() => {
    if (!isOpen || !isTauriNativePrintSupported()) {
      if (pdfUrlRef.current) {
        URL.revokeObjectURL(pdfUrlRef.current);
        pdfUrlRef.current = '';
      }
      setPdfPreviewUrl('');
      setPdfPageCount(null);
      setPdfError('');
      return;
    }

    let cancelled = false;
    // Wait for modal open transition (~210ms) before heavy PrintToPdf so open animation stays locked 120/144 FPS
    const delay = pdfUrlRef.current ? 260 : 210;
    const timer = setTimeout(async () => {
      setLoadingPdfPreview(true);
      setPdfError('');
      try {
        const effectiveW = prefs.pageWidthMm || defaultPaperInfo.width_mm || 210;
        const effectiveH = prefs.pageHeightMm || defaultPaperInfo.height_mm || 297;
        const res = await renderWebviewPrintPreviewPdf({
          ...prefs,
          pageWidthMm: effectiveW,
          pageHeightMm: effectiveH,
        });
        if (cancelled) {
          if (res?.url) URL.revokeObjectURL(res.url);
          return;
        }
        if (res?.url) {
          if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
          pdfUrlRef.current = res.url;
          setPdfPreviewUrl(res.url);
          setPdfPageCount(res.pageCount || 1);
        } else {
          setPdfError('Không thể tạo bản xem trước PDF.');
        }
      } catch (err) {
        if (!cancelled) {
          const msg = typeof err === 'string' ? err : err?.message || 'Không thể dựng bản xem trước PDF';
          setPdfError(msg);
        }
      } finally {
        if (!cancelled) setLoadingPdfPreview(false);
      }
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    isOpen,
    prefs.pageWidthMm,
    prefs.pageHeightMm,
    prefs.landscape,
    prefs.scaleFactor,
    defaultPaperInfo.width_mm,
    defaultPaperInfo.height_mm,
  ]);

  // Install global window.print() interceptor inside Tauri Desktop
  useEffect(() => {
    if (!isTauriNativePrintSupported()) return;

    if (typeof window.__nativeBrowserPrint !== 'function') {
      window.__nativeBrowserPrint = window.print.bind(window);
    }

    const interceptedPrint = () => {
      if (getPrintDialogMode() === 'system') {
        if (typeof window.__nativeBrowserPrint === 'function') {
          window.__nativeBrowserPrint();
        }
        return;
      }
      const currentPrefs = loadPrintPrefs();
      if (currentPrefs.quickSilentPrint) {
        (async () => {
          if (printingLockRef.current) return;
          printingLockRef.current = true;
          try {
            await printWebviewSilent(currentPrefs);
            const targetName = currentPrefs.printerName || 'Máy in mặc định';
            toast.success(
              <div className="flex flex-col leading-snug">
                <span className="font-bold">Đã in nhanh tới {targetName}</span>
                <span className="text-[11px] opacity-75 mt-0.5">
                  Ctrl+Shift+P để mở tùy chỉnh in
                </span>
              </div>
            );
          } catch (err) {
            const msg = typeof err === 'string' ? err : err?.message || 'In nhanh thất bại';
            toast.error(msg);
            openModal();
          } finally {
            printingLockRef.current = false;
          }
        })();
        return;
      }
      openModal();
    };

    window.print = interceptedPrint;
    window.__openNativePrintModal = openModal;

    const handleShortcut = (e) => {
      if (e.ctrlKey && e.shiftKey && !e.altKey && (e.key.toLowerCase() === 'p' || e.code === 'KeyP')) {
        e.preventDefault();
        e.stopPropagation();
        openModal();
      }
    };
    window.addEventListener('keydown', handleShortcut, true);

    return () => {
      window.removeEventListener('keydown', handleShortcut, true);
      if (typeof window.__nativeBrowserPrint === 'function') {
        window.print = window.__nativeBrowserPrint;
      }
    };
  }, [openModal]);

  // Auto-focus Print button when modal opens so F9 -> Enter always prints immediately
  useEffect(() => {
    if (!isOpen) return;
    const raf = requestAnimationFrame(() => {
      try {
        if (document.activeElement && !modalRef.current?.contains(document.activeElement)) {
          document.activeElement.blur?.();
        }
        printBtnRef.current?.focus({ preventScroll: true });
      } catch {
        // ignore
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen]);

  // Modal keyboard shortcuts: ESC to close, Enter to print
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (!isPrinting) setIsOpen(false);
      } else if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
        const active = document.activeElement;
        const isModalInput = Boolean(
          active &&
            (active.getAttribute?.('data-print-dropdown-search') === 'true' ||
              (modalRef.current?.contains(active) &&
                ['input', 'select', 'textarea'].includes((active.tagName || '').toLowerCase())))
        );
        if (!isModalInput) {
          e.preventDefault();
          e.stopPropagation();
          executeSilentPrint();
        }
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [isOpen, isPrinting, executeSilentPrint]);

  // Resolve exact physical paper dimensions
  const rawW = prefs.pageWidthMm || defaultPaperInfo.width_mm || 210;
  const rawH = prefs.pageHeightMm || defaultPaperInfo.height_mm || 297;
  const activeWidthMm = prefs.landscape ? Math.max(rawW, rawH) : Math.min(rawW, rawH);
  const activeHeightMm = prefs.landscape ? Math.min(rawW, rawH) : Math.max(rawW, rawH);
  const activePaperLabel = prefs.paperName || `${defaultPaperInfo.name} (Mặc định)`;

  // Build custom dropdown options
  const printerKey = prefs.printerName || '__DEFAULT__';
  const pinnedPaperForPrinter = savedDefaults.defaultPaperByPrinter?.[printerKey];

  const printerOptions = useMemo(() => {
    const base = [
      {
        key: '__win_default__',
        value: '',
        label: 'Máy in mặc định của Windows',
        isAppDefault: savedDefaults.defaultPrinterName === '',
        allowDefault: true,
      },
    ];
    return base.concat(
      printers.map((p) => ({
        key: p.name,
        value: p.name,
        label: p.name,
        badge:
          savedDefaults.defaultPrinterName === p.name
            ? 'Mặc định app'
            : p.is_default
              ? 'Mặc định Win'
              : undefined,
        sublabel: p.is_offline ? 'Đang ngoại tuyến' : undefined,
        isAppDefault: savedDefaults.defaultPrinterName === p.name,
      }))
    );
  }, [printers, savedDefaults.defaultPrinterName]);

  const paperOptions = useMemo(() => {
    const base = [
      {
        key: '__printer_default__',
        value: '',
        label: `Mặc định máy in — ${defaultPaperInfo.name}`,
        sublabel: `${defaultPaperInfo.width_mm} × ${defaultPaperInfo.height_mm} mm`,
        isAppDefault: !pinnedPaperForPrinter,
      },
    ];
    return base.concat(
      printerPapers.map((paper) => ({
        key: `${paper.name}-${paper.width_mm}x${paper.height_mm}`,
        value: paper.name,
        label: paper.name,
        sublabel: !paper.name.includes('mm') ? `${paper.width_mm} × ${paper.height_mm} mm` : undefined,
        badge:
          pinnedPaperForPrinter?.name === paper.name
            ? 'Mặc định app'
            : paper.is_default
              ? 'Mặc định Win'
              : undefined,
        isAppDefault: pinnedPaperForPrinter?.name === paper.name,
      }))
    );
  }, [printerPapers, defaultPaperInfo, pinnedPaperForPrinter]);

  const isCurrentMatchingDefault = Boolean(
    savedDefaults.profile &&
      savedDefaults.profile.printerName === prefs.printerName &&
      savedDefaults.profile.paperName === prefs.paperName &&
      savedDefaults.profile.landscape === prefs.landscape &&
      savedDefaults.profile.colorMode === prefs.colorMode &&
      savedDefaults.profile.scaleFactor === prefs.scaleFactor &&
      savedDefaults.profile.copies === prefs.copies
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <Portal>
          <div className="no-print fixed inset-0 z-[100020] flex items-center justify-center p-3 sm:p-5 font-sans">
            {/* GPU-composited Backdrop */}
            <m.div
              {...BACKDROP_MOTION}
              style={BACKDROP_STYLE}
              onClick={() => !isPrinting && setIsOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-[5px] transform-gpu"
            />

            {/* Main Glass Print Modal */}
            <m.div
              ref={modalRef}
              {...MODAL_CARD_MOTION}
              style={{ ...MODAL_CARD_STYLE, ...modalGlassStyle }}
              className={cn(
                'relative z-10 w-full max-w-5xl h-[88vh] max-h-[820px] rounded-[2rem] border overflow-hidden flex shadow-[0_28px_80px_-18px_rgba(0,0,0,0.45)] text-slate-900 dark:text-slate-100 transform-gpu',
                !isGlassTheme && 'bg-[#fbf9f4] dark:bg-[#141a15] border-[#8b6f47]/30 dark:border-white/15'
              )}
              onClick={(e) => e.stopPropagation()}
            >
              {/* LEFT SIDEBAR: Print Controls */}
              <div className="w-[330px] shrink-0 border-r border-[#2d5016]/12 dark:border-white/10 flex flex-col bg-white/35 dark:bg-black/20">
                {/* Header */}
                <div className="px-5 py-4 border-b border-[#2d5016]/12 dark:border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#2d5016]/10 dark:bg-emerald-500/15 text-[#2d5016] dark:text-emerald-400 flex items-center justify-center border border-[#2d5016]/15 dark:border-emerald-400/20">
                      <Printer size={18} strokeWidth={2.4} />
                    </div>
                    <div>
                      <h3 className="text-sm font-black uppercase tracking-wide text-[#2d5016] dark:text-emerald-300 leading-tight">
                        Trình in LyangPOS
                      </h3>
                      <p className="text-[10px] font-bold text-[#8b6f47] dark:text-slate-400 uppercase tracking-wider">
                        In trực tiếp WebView2
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => !isPrinting && setIsOpen(false)}
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    title="Đóng (ESC)"
                  >
                    <X size={17} strokeWidth={2.5} />
                  </button>
                </div>

                {/* Controls Body */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
                  {/* Custom Printer Dropdown */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[10.5px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-slate-300">
                        Máy in
                      </label>
                      <button
                        type="button"
                        onClick={() => fetchPrinters(true)}
                        disabled={loadingPrinters}
                        className="text-[10px] font-bold text-[#2d5016] dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw size={11} className={cn(loadingPrinters && 'animate-spin')} />
                        Làm mới
                      </button>
                    </div>
                    <GlassPrintDropdown
                      value={prefs.printerName}
                      displayLabel={prefs.printerName || 'Máy in mặc định của Windows'}
                      options={printerOptions}
                      onSelect={handleSelectPrinter}
                      onSetDefault={handleSetDefaultPrinter}
                      searchable={printers.length > 5}
                      searchPlaceholder="Tìm máy in..."
                      isGlassTheme={isGlassTheme}
                    />
                    {printers.find((p) => p.name === prefs.printerName)?.is_offline && (
                      <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-amber-600 dark:text-amber-400">
                        <AlertCircle size={12} />
                        <span>Máy in này đang ở trạng thái ngoại tuyến</span>
                      </div>
                    )}
                  </div>

                  {/* Copies */}
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-[10.5px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-slate-300">
                      Số bản in
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updatePref({ copies: Math.max(1, prefs.copies - 1) })}
                        className="w-8 h-8 rounded-xl bg-white/80 dark:bg-white/[0.07] border border-[#2d5016]/15 dark:border-white/15 flex items-center justify-center hover:bg-primary/10 cursor-pointer"
                      >
                        <Minus size={14} />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={prefs.copies}
                        onChange={(e) =>
                          updatePref({ copies: Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1)) })
                        }
                        className="w-12 h-8 text-center rounded-xl text-xs font-black bg-white/80 dark:bg-white/[0.07] border border-[#2d5016]/15 dark:border-white/15"
                      />
                      <button
                        type="button"
                        onClick={() => updatePref({ copies: Math.min(99, prefs.copies + 1) })}
                        className="w-8 h-8 rounded-xl bg-white/80 dark:bg-white/[0.07] border border-[#2d5016]/15 dark:border-white/15 flex items-center justify-center hover:bg-primary/10 cursor-pointer"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Custom Paper Size Dropdown (with Search & Star Default) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[10.5px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-slate-300 flex items-center gap-1.5">
                        <FileText size={12} /> Khổ giấy máy in ({printerPapers.length})
                      </label>
                      {loadingPapers && (
                        <Loader2 size={12} className="animate-spin text-[#2d5016] dark:text-emerald-400" />
                      )}
                    </div>
                    <GlassPrintDropdown
                      value={prefs.paperName}
                      displayLabel={
                        prefs.paperName ||
                        `Mặc định máy in — ${defaultPaperInfo.name}`
                      }
                      options={paperOptions}
                      onSelect={handleSelectPaper}
                      onSetDefault={handleSetDefaultPaper}
                      searchable={true}
                      searchPlaceholder="Tìm khổ giấy (A4, A5, score...)..."
                      isGlassTheme={isGlassTheme}
                    />
                  </div>

                  {/* Orientation */}
                  <div className="space-y-1.5">
                    <label className="text-[10.5px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-slate-300">
                      Hướng giấy
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-[#2d5016]/10 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => updatePref({ landscape: false })}
                        className={cn(
                          'py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer',
                          !prefs.landscape
                            ? 'bg-[#2d5016] text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5'
                        )}
                      >
                        Dọc
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePref({ landscape: true })}
                        className={cn(
                          'py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer',
                          prefs.landscape
                            ? 'bg-[#2d5016] text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5'
                        )}
                      >
                        Ngang
                      </button>
                    </div>
                  </div>

                  {/* Color Mode */}
                  <div className="space-y-1.5">
                    <label className="text-[10.5px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-slate-300 flex items-center gap-1.5">
                      <Palette size={12} /> Chế độ màu
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-[#2d5016]/10 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => updatePref({ colorMode: 'grayscale' })}
                        className={cn(
                          'py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer',
                          prefs.colorMode === 'grayscale'
                            ? 'bg-[#2d5016] text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5'
                        )}
                      >
                        Đen trắng
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePref({ colorMode: 'color' })}
                        className={cn(
                          'py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer',
                          prefs.colorMode === 'color'
                            ? 'bg-[#2d5016] text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5'
                        )}
                      >
                        Có màu
                      </button>
                    </div>
                  </div>

                  {/* Print Scale */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[10.5px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-slate-300">
                        Tỉ lệ in
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-[#2d5016] dark:text-emerald-400 tabular-nums">
                          {Math.round(prefs.scaleFactor * 100)}%
                        </span>
                        {prefs.scaleFactor !== 1 && (
                          <button
                            type="button"
                            onClick={() => updatePref({ scaleFactor: 1 })}
                            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-400 hover:text-primary cursor-pointer"
                            title="Đặt lại 100%"
                          >
                            <RotateCcw size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.5}
                      step={0.05}
                      value={prefs.scaleFactor}
                      onChange={(e) => updatePref({ scaleFactor: parseFloat(e.target.value) })}
                      className="w-full h-1.5 rounded-lg accent-[#2d5016] dark:accent-emerald-400 cursor-pointer"
                    />
                  </div>

                  {/* Save Current Settings as Default Button */}
                  <button
                    type="button"
                    onClick={handleSaveCurrentAsDefault}
                    className={cn(
                      'w-full py-2 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                      isCurrentMatchingDefault
                        ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/10 hover:bg-amber-500/18 border-amber-500/30 text-amber-700 dark:text-amber-300'
                    )}
                  >
                    {isCurrentMatchingDefault ? (
                      <>
                        <BookmarkCheck size={14} />
                        <span>Đang dùng cấu hình mặc định</span>
                      </>
                    ) : (
                      <>
                        <Star size={14} />
                        <span>Đặt cấu hình này làm mặc định</span>
                      </>
                    )}
                  </button>

                  {/* Quick Silent Print Toggle */}
                  <div className="pt-2 border-t border-[#2d5016]/12 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => updatePref({ quickSilentPrint: !prefs.quickSilentPrint })}
                      className={cn(
                        'w-full p-3 rounded-2xl border text-left flex items-start gap-2.5 transition-all cursor-pointer',
                        prefs.quickSilentPrint
                          ? 'bg-emerald-500/12 border-emerald-500/35 text-[#2d5016] dark:text-emerald-300'
                          : 'bg-white/50 dark:bg-white/[0.04] border-[#2d5016]/12 dark:border-white/10 hover:bg-white/80 dark:hover:bg-white/[0.07]'
                      )}
                    >
                      <div
                        className={cn(
                          'w-5 h-5 mt-0.5 rounded-md flex items-center justify-center shrink-0 border transition-colors',
                          prefs.quickSilentPrint
                            ? 'bg-[#2d5016] border-[#2d5016] text-white dark:bg-emerald-500 dark:border-emerald-500'
                            : 'border-slate-300 dark:border-white/25 bg-white dark:bg-transparent'
                        )}
                      >
                        {prefs.quickSilentPrint && <Check size={12} strokeWidth={3} />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black flex items-center gap-1">
                          <Zap size={12} className="text-amber-500 shrink-0" />
                          <span>In nhanh không cần xem trước</span>
                        </div>
                        <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Lần sau bấm In sẽ đẩy thẳng ra máy in đã chọn. Bấm <span className="font-bold">Ctrl+Shift+P</span> để mở lại bảng này.
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="p-4 border-t border-[#2d5016]/12 dark:border-white/10 space-y-2 bg-white/30 dark:bg-black/20">
                  <button
                    ref={printBtnRef}
                    type="button"
                    disabled={isPrinting}
                    onClick={() => executeSilentPrint()}
                    className="w-full h-11 rounded-2xl bg-gradient-to-br from-[#2d5016] via-[#3c6c1e] to-[#1a350c] hover:brightness-110 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-[#2d5016]/25 transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                  >
                    {isPrinting ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Đang gửi lệnh in...</span>
                      </>
                    ) : (
                      <>
                        <Printer size={16} strokeWidth={2.5} />
                        <span>In ngay (Enter)</span>
                      </>
                    )}
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isPrinting}
                      onClick={() => {
                        setIsOpen(false);
                        setTimeout(() => triggerSystemBrowserPrint(), 80);
                      }}
                      className="h-9 rounded-xl text-[11px] font-bold text-[#8b6f47] dark:text-slate-300 bg-white/60 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/10 border border-[#2d5016]/15 dark:border-white/10 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      title="Mở hộp thoại in mặc định của Windows/Edge"
                    >
                      <ExternalLink size={12} />
                      <span>Hộp thoại gốc</span>
                    </button>
                    <button
                      type="button"
                      disabled={isPrinting}
                      onClick={() => setIsOpen(false)}
                      className="h-9 rounded-xl text-[11px] font-bold text-slate-600 dark:text-slate-300 bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/10 dark:hover:bg-white/10 border border-transparent transition-colors cursor-pointer"
                    >
                      Hủy (ESC)
                    </button>
                  </div>
                </div>
              </div>

              {/* RIGHT AREA: Exact WebView2 Paginated PDF Preview */}
              <div className="flex-1 min-w-0 flex flex-col bg-slate-900/[0.05] dark:bg-black/35">
                {/* Preview Toolbar */}
                <div className="px-5 py-3 border-b border-[#2d5016]/10 dark:border-white/10 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-[#8b6f47] dark:text-slate-300 truncate">
                      {activePaperLabel}
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#2d5016]/10 dark:bg-emerald-500/15 text-[#2d5016] dark:text-emerald-300 tabular-nums shrink-0">
                      {activeWidthMm} × {activeHeightMm} mm • {prefs.landscape ? 'Ngang' : 'Dọc'}
                    </span>
                    {pdfPageCount !== null && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                        {pdfPageCount} trang
                      </span>
                    )}
                    {loadingPdfPreview && (
                      <span className="text-[10px] font-bold text-[#8b6f47] dark:text-slate-400 flex items-center gap-1 shrink-0">
                        <Loader2 size={11} className="animate-spin" />
                        Đang dựng trang...
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
                      className="w-7 h-7 rounded-lg bg-white/70 dark:bg-white/10 border border-[#2d5016]/12 dark:border-white/10 flex items-center justify-center hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                      title="Thu nhỏ"
                    >
                      <ZoomOut size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewZoom(1)}
                      className="px-2 h-7 rounded-lg text-[11px] font-black tabular-nums bg-white/70 dark:bg-white/10 border border-[#2d5016]/12 dark:border-white/10 cursor-pointer"
                      title="Vừa khung nhìn"
                    >
                      {Math.round(previewZoom * 100)}%
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
                      className="w-7 h-7 rounded-lg bg-white/70 dark:bg-white/10 border border-[#2d5016]/12 dark:border-white/10 flex items-center justify-center hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                      title="Phóng to"
                    >
                      <ZoomIn size={13} />
                    </button>
                  </div>
                </div>

                {/* True WebView2 Paginated PDF Preview (waits for PDF render, no HTML flash) */}
                <div
                  className="flex-1 relative overflow-hidden bg-[#525659] flex items-center justify-center"
                  style={{ contain: 'strict' }}
                >
                  {pdfPreviewUrl ? (
                    <iframe
                      key={`${pdfPreviewUrl}-${Math.round(previewZoom * 100)}`}
                      src={`${pdfPreviewUrl}#toolbar=0&navpanes=0&scrollbar=1&zoom=${Math.round(previewZoom * 100)}`}
                      title="Xem trước bản in"
                      style={{
                        filter: prefs.colorMode === 'grayscale' ? 'grayscale(100%)' : undefined,
                      }}
                      className="w-full h-full border-0 bg-[#525659]"
                    />
                  ) : pdfError ? (
                    <div className="text-center max-w-xs space-y-2 text-white/85 px-6">
                      <AlertCircle size={32} className="mx-auto text-amber-400" />
                      <p className="text-sm font-black">Chưa tạo được bản xem trước PDF</p>
                      <p className="text-xs text-white/65">{pdfError}</p>
                      <p className="text-[11px] text-white/50">
                        Bạn vẫn có thể bấm <b>In ngay</b> để gửi trực tiếp tới máy in.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3 text-white/85">
                      <Loader2 size={28} className="animate-spin text-emerald-400" />
                      <span className="text-xs font-bold tracking-wide">
                        Đang dựng bản xem trước PDF...
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </m.div>
          </div>
        </Portal>
      )}
    </AnimatePresence>
  );
}
