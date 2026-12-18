const PREFS_KEY = 'lyang_native_print_prefs_v1';
const DEFAULTS_KEY = 'lyang_native_print_defaults_v1';
const DIALOG_MODE_KEY = 'lyang_print_dialog_mode';

export function getPrintDialogMode() {
  try {
    const val = localStorage.getItem(DIALOG_MODE_KEY);
    return val === 'system' ? 'system' : 'custom';
  } catch {
    return 'custom';
  }
}

export function setPrintDialogMode(mode) {
  const normalized = mode === 'system' ? 'system' : 'custom';
  try {
    localStorage.setItem(DIALOG_MODE_KEY, normalized);
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('lyang_print_dialog_mode_changed', { detail: normalized }));
  }
  return normalized;
}

export const FALLBACK_PAPER_PRESETS = [
  { id: 'a4', name: 'A4 (210 × 297 mm)', width_mm: 210, height_mm: 297 },
  { id: 'a5', name: 'A5 (148 × 210 mm)', width_mm: 148, height_mm: 210 },
  { id: 'k80', name: 'K80 (Bill 80 mm)', width_mm: 80, height_mm: 297 },
  { id: 'k58', name: 'K58 (Bill 58 mm)', width_mm: 58, height_mm: 297 },
];

export const DEFAULT_PRINT_PREFS = {
  printerName: '',
  copies: 1,
  paperName: '', // '' = printer default paper
  pageWidthMm: null,
  pageHeightMm: null,
  landscape: false,
  colorMode: 'grayscale',
  scaleFactor: 1,
  quickSilentPrint: false,
};

export function isTauriNativePrintSupported() {
  return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);
}

export function loadPrintPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PRINT_PREFS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PRINT_PREFS,
      ...parsed,
      copies: Math.max(1, Math.min(99, Number(parsed?.copies) || 1)),
      scaleFactor: Math.max(0.5, Math.min(1.5, Number(parsed?.scaleFactor) || 1)),
      pageWidthMm: parsed?.pageWidthMm ? Number(parsed.pageWidthMm) : null,
      pageHeightMm: parsed?.pageHeightMm ? Number(parsed.pageHeightMm) : null,
    };
  } catch {
    return { ...DEFAULT_PRINT_PREFS };
  }
}

export function savePrintPrefs(nextPrefs) {
  const merged = { ...DEFAULT_PRINT_PREFS, ...nextPrefs };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage quota errors
  }
  return merged;
}

export function loadSavedDefaults() {
  try {
    const raw = localStorage.getItem(DEFAULTS_KEY);
    if (!raw) {
      return {
        defaultPrinterName: '',
        defaultPaperByPrinter: {}, // { [printerName]: { name, width_mm, height_mm } }
        profile: null,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      defaultPrinterName: parsed?.defaultPrinterName || '',
      defaultPaperByPrinter: parsed?.defaultPaperByPrinter || {},
      profile: parsed?.profile || null,
    };
  } catch {
    return { defaultPrinterName: '', defaultPaperByPrinter: {}, profile: null };
  }
}

export function saveDefaults(patch) {
  const current = loadSavedDefaults();
  const next = {
    ...current,
    ...patch,
    defaultPaperByPrinter: {
      ...(current.defaultPaperByPrinter || {}),
      ...(patch?.defaultPaperByPrinter || {}),
    },
  };
  try {
    localStorage.setItem(DEFAULTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

let printersCache = null;

export async function getWindowsPrinters(forceRefresh = false) {
  if (!isTauriNativePrintSupported()) return [];
  if (!forceRefresh && Array.isArray(printersCache)) {
    return printersCache;
  }
  const { invoke } = await import('@tauri-apps/api/core');
  const list = await invoke('get_windows_printers');
  const normalized = Array.isArray(list) ? list : [];
  if (normalized.length > 0) {
    printersCache = normalized;
  }
  return normalized;
}

const paperCache = new Map();

export async function getPrinterPaperSizes(printerName = '', forceRefresh = false) {
  if (!isTauriNativePrintSupported()) {
    return {
      printer_name: printerName,
      default_paper_name: 'A4 (210 × 297 mm)',
      default_width_mm: 210,
      default_height_mm: 297,
      papers: FALLBACK_PAPER_PRESETS,
    };
  }
  const cacheKey = printerName || '__DEFAULT__';
  if (!forceRefresh && paperCache.has(cacheKey)) {
    return paperCache.get(cacheKey);
  }
  const { invoke } = await import('@tauri-apps/api/core');
  const res = await invoke('get_printer_paper_sizes', {
    printerName: printerName || null,
  });
  const normalized = {
    printer_name: res?.printer_name || printerName,
    default_paper_name: res?.default_paper_name || '',
    default_width_mm: Number(res?.default_width_mm) || 210,
    default_height_mm: Number(res?.default_height_mm) || 297,
    papers: Array.isArray(res?.papers) && res.papers.length > 0 ? res.papers : FALLBACK_PAPER_PRESETS,
  };
  paperCache.set(cacheKey, normalized);
  return normalized;
}

export async function renderWebviewPrintPreviewPdf(prefs = loadPrintPrefs()) {
  if (!isTauriNativePrintSupported()) return null;
  const { invoke } = await import('@tauri-apps/api/core');

  const options = {
    printerName: prefs.printerName || null,
    copies: 1,
    landscape: Boolean(prefs.landscape),
    scaleFactor: Math.max(0.5, Math.min(1.5, Number(prefs.scaleFactor) || 1)),
    pageWidthMm: prefs.pageWidthMm && prefs.pageWidthMm > 10 ? Number(prefs.pageWidthMm) : null,
    pageHeightMm: prefs.pageHeightMm && prefs.pageHeightMm > 10 ? Number(prefs.pageHeightMm) : null,
    colorMode: prefs.colorMode === 'color' ? 'color' : 'grayscale',
    shouldPrintBackgrounds: true,
  };

  const bytes = await invoke('render_webview_print_preview_pdf', { options });
  const uint8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (!uint8.length) return null;

  // Count pages from PDF structure (/Type /Page excluding /Type /Pages)
  let pageCount = 1;
  try {
    const text = new TextDecoder('latin1').decode(uint8);
    const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
    if (matches && matches.length > 0) {
      pageCount = matches.length;
    }
  } catch {
    pageCount = 1;
  }

  const blob = new Blob([uint8], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  return { url, pageCount };
}

export async function printWebviewSilent(prefs = loadPrintPrefs()) {
  if (!isTauriNativePrintSupported()) {
    throw new Error('Chỉ hỗ trợ in trực tiếp trên ứng dụng Desktop (Tauri).');
  }
  const { invoke } = await import('@tauri-apps/api/core');

  const options = {
    printerName: prefs.printerName || null,
    copies: Math.max(1, Math.min(99, Number(prefs.copies) || 1)),
    landscape: Boolean(prefs.landscape),
    scaleFactor: Math.max(0.5, Math.min(1.5, Number(prefs.scaleFactor) || 1)),
    pageWidthMm: prefs.pageWidthMm && prefs.pageWidthMm > 10 ? Number(prefs.pageWidthMm) : null,
    pageHeightMm: prefs.pageHeightMm && prefs.pageHeightMm > 10 ? Number(prefs.pageHeightMm) : null,
    colorMode: prefs.colorMode === 'color' ? 'color' : 'grayscale',
    shouldPrintBackgrounds: true,
  };

  await invoke('print_webview_silent', { options });
}

export function triggerSystemBrowserPrint() {
  if (typeof window === 'undefined') return;
  if (typeof window.__nativeBrowserPrint === 'function') {
    window.__nativeBrowserPrint();
  } else {
    window.print();
  }
}
