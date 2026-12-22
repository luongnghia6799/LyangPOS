import { useSyncExternalStore } from 'react';

/**
 * Convert a hex (#rgb / #rrggbb) or rgb(...) color string into rgba(r, g, b, alpha).
 */
export const colorToRgba = (color, alpha = 1) => {
    if (!color || typeof color !== 'string') return `rgba(45, 80, 22, ${alpha})`;
    const trimmed = color.trim();

    if (trimmed.startsWith('rgb')) {
        const nums = trimmed.match(/[\d.]+/g);
        if (nums && nums.length >= 3) {
            return `rgba(${nums[0]}, ${nums[1]}, ${nums[2]}, ${alpha})`;
        }
    }

    let hex = trimmed.replace('#', '');
    if (hex.length === 3) {
        hex = hex.split('').map((c) => c + c).join('');
    }
    if (hex.length !== 6) return `rgba(45, 80, 22, ${alpha})`;

    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
        return `rgba(45, 80, 22, ${alpha})`;
    }
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

/**
 * Create a smooth vertical Chart.js canvas gradient from top to bottom of chartArea.
 * Safe on initial layout pass when chartArea is not yet computed.
 */
export const createVerticalGradient = (context, color, topAlpha = 0.24, bottomAlpha = 0.0) => {
    const chart = context?.chart;
    if (!chart) return colorToRgba(color, topAlpha * 0.6);
    const { ctx, chartArea } = chart;
    if (!ctx || !chartArea) return colorToRgba(color, topAlpha * 0.6);
    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    gradient.addColorStop(0, colorToRgba(color, topAlpha));
    gradient.addColorStop(1, colorToRgba(color, bottomAlpha));
    return gradient;
};

/**
 * Create a horizontal Chart.js canvas gradient (for horizontal bar charts).
 */
export const createHorizontalGradient = (context, color, startAlpha = 0.55, endAlpha = 0.95) => {
    const chart = context?.chart;
    if (!chart) return colorToRgba(color, endAlpha);
    const { ctx, chartArea } = chart;
    if (!ctx || !chartArea) return colorToRgba(color, endAlpha);
    const gradient = ctx.createLinearGradient(chartArea.left, 0, chartArea.right, 0);
    gradient.addColorStop(0, colorToRgba(color, startAlpha));
    gradient.addColorStop(1, colorToRgba(color, endAlpha));
    return gradient;
};

export const getAppFontFamily = () => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('theme-luxury')) {
        return '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
    }
    const saved = typeof window !== 'undefined' ? localStorage.getItem('app_font_family') : null;
    const safeSaved = saved ? saved.replace(/["'<>]/g, '') : '';
    return safeSaved ? `"${safeSaved}", "Be Vietnam Pro", sans-serif` : '"Be Vietnam Pro", sans-serif';
};

const readCssVar = (name, fallback) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
    const val = getComputedStyle(document.documentElement).getPropertyValue(name)?.trim();
    return val || fallback;
};

/**
 * Compute the full live chart theme palette from the active DOM theme
 * (Light/Dark + Botanical Agri + Custom Accent Color).
 */
export const getChartTheme = () => {
    const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const isGlass = typeof document !== 'undefined' && document.documentElement.classList.contains('theme-glass');
    const isLuxury = typeof document !== 'undefined' && document.documentElement.classList.contains('theme-luxury');
    const isManga = typeof document !== 'undefined' && document.documentElement.classList.contains('theme-manga');

    const hasCustomPalette = typeof document !== 'undefined' && document.documentElement.hasAttribute('data-app-palette');

    const primary = readCssVar('--primary-color', isDark ? '#4ade80' : '#2d5016');
    const primaryHover = readCssVar('--primary-hover', isDark ? '#22c55e' : '#1e3a0f');
    const leafGreen = hasCustomPalette
        ? readCssVar('--leaf-green', isDark ? '#34d399' : '#4a7c59')
        : (isDark ? '#34d399' : readCssVar('--leaf-green', '#4a7c59'));
    const gold = hasCustomPalette
        ? readCssVar('--chart-gold-color', isDark ? '#e2b783' : '#c68f4e')
        : (isDark ? '#e2b783' : '#c68f4e');
    const terracotta = hasCustomPalette
        ? readCssVar('--accent-color', isDark ? '#e6985e' : '#c26b2d')
        : (isDark ? '#e6985e' : '#c26b2d');
    const earth = hasCustomPalette
        ? readCssVar('--secondary-color', isDark ? '#b89f7d' : '#8b6f47')
        : (isDark ? '#b89f7d' : readCssVar('--secondary-color', '#8b6f47'));
    const danger = isLuxury
        ? (isDark ? '#d96b68' : '#7a2c2b')
        : (isDark ? '#f07167' : '#b84a39');

    // Harmonious botanical & earth-tone (or Quiet Luxury editorial) multi-series palette
    const paletteHexes = isLuxury
        ? (isDark
            ? ['#dec292', '#c5a267', '#8fa684', '#d49a8b', '#e7cfa3', '#d96b68', '#a9a293', '#b8945c']
            : ['#1c231e', '#c5a267', '#4e5b47', '#b37a6b', '#7a2c2b', '#9c7c46', '#5a6056', '#8b7355'])
        : (isDark
            ? [primary, terracotta, '#5eead4', '#e2b783', '#d8b4fe', '#f07167', '#93c5fd', '#bef264']
            : [primary, terracotta, '#2f6f68', '#b9833a', '#7c4d6e', '#b84a39', '#4a6b82', '#657a30']);

    const seriesPalette = paletteHexes.map((hex) => ({
        hex,
        bg: colorToRgba(hex, isDark ? 0.16 : 0.11),
        bar: colorToRgba(hex, isDark ? 0.85 : 0.84),
        barLight: colorToRgba(hex, isDark ? 0.38 : 0.34),
        barHover: hex,
    }));

    return {
        isDark,
        isGlass,
        isLuxury,
        isManga,
        fontFamily: getAppFontFamily(),

        // Semantic chart colors
        primary,
        primaryHover,
        leafGreen,
        gold,
        terracotta,
        earth,
        danger,

        // Inventory Import / Export semantic pair (harmonious with active theme)
        importColor: primary,
        exportColor: isLuxury ? (isDark ? '#c5a267' : '#b37a6b') : terracotta,
        stockColor: earth,

        // Revenue / Profit semantic pair
        revenueColor: primary,
        profitColor: gold,

        // Debt semantic pair
        receivableColor: primary,
        payableColor: danger,

        // Canvas & chrome colors
        pointBorder: isLuxury ? (isDark ? '#141915' : '#fcfaf6') : (isDark ? '#0f170f' : '#ffffff'),
        gridColor: isLuxury
            ? (isDark ? 'rgba(197, 162, 103, 0.13)' : 'rgba(197, 162, 103, 0.16)')
            : (isDark ? 'rgba(212, 165, 116, 0.10)' : 'rgba(139, 111, 71, 0.11)'),
        tickColor: isLuxury ? (isDark ? '#a9a293' : '#5a6056') : (isDark ? '#c4b092' : '#7b6340'),
        tickStrongColor: isLuxury ? (isDark ? '#f7f3ec' : '#141915') : (isDark ? '#e6dccb' : '#4a3b26'),
        legendColor: isLuxury ? (isDark ? '#dec292' : '#4e5b47') : (isDark ? '#d6c5ab' : '#6b5538'),
        surfaceSubtle: isLuxury
            ? (isDark ? 'rgba(197, 162, 103, 0.08)' : 'rgba(197, 162, 103, 0.10)')
            : (isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(139, 111, 71, 0.08)'),

        // Multi-series palettes
        seriesPalette,
        brandPalette: isLuxury
            ? (isDark
                ? ['#dec292', '#c5a267', '#8fa684', '#d49a8b', '#e7cfa3', '#a9a293', '#5a6056']
                : ['#1c231e', '#c5a267', '#4e5b47', '#b37a6b', '#7a2c2b', '#9c7c46', '#8b7355'])
            : (isDark
                ? [primary, '#34d399', '#e2b783', '#e6985e', '#5eead4', '#b89f7d', '#64748b']
                : [primary, '#4a7c59', '#c68f4e', '#c26b2d', '#2f6f68', '#8b6f47', '#94a3b8']),
        rankPalette: isLuxury
            ? (isDark
                ? ['#dec292', '#c5a267', '#8fa684', '#d49a8b', '#a9a293']
                : ['#1c231e', '#9c7c46', '#c5a267', '#4e5b47', '#b37a6b'])
            : (isDark
                ? [primary, '#34d399', '#e2b783', '#e6985e', '#b89f7d']
                : [primary, '#4a7c59', '#b8864b', '#d4a574', '#8b6f47']),
    };
};

// Shared singleton subscription hub so all chart components react immediately
// to light/dark toggle, custom accent color changes, or font changes.
let cachedTheme = getChartTheme();
let cachedSignature = JSON.stringify(cachedTheme);
const listeners = new Set();
let hubInitialized = false;

const refreshTheme = () => {
    const next = getChartTheme();
    const sig = JSON.stringify(next);
    if (sig !== cachedSignature) {
        cachedTheme = next;
        cachedSignature = sig;
        listeners.forEach((cb) => cb());
    }
};

const ensureChartThemeHub = () => {
    if (hubInitialized || typeof window === 'undefined') return;
    hubInitialized = true;

    let scheduled = false;
    const scheduleRefresh = () => {
        if (scheduled) return;
        scheduled = true;
        queueMicrotask(() => {
            scheduled = false;
            refreshTheme();
        });
    };

    window.addEventListener('storage', scheduleRefresh);
    window.addEventListener('glass_theme_changed', scheduleRefresh);
    window.addEventListener('luxury_theme_changed', scheduleRefresh);
    window.addEventListener('manga_theme_changed', scheduleRefresh);
    window.addEventListener('lyang-card-glass-changed', scheduleRefresh);

    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
        const observer = new MutationObserver(scheduleRefresh);
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['class', 'style', 'data-theme', 'data-app-palette'],
        });
    }
};

const subscribeChartTheme = (cb) => {
    ensureChartThemeHub();
    listeners.add(cb);
    return () => listeners.delete(cb);
};

export const useChartTheme = () => {
    return useSyncExternalStore(
        subscribeChartTheme,
        () => {
            ensureChartThemeHub();
            return cachedTheme;
        },
        () => cachedTheme
    );
};
