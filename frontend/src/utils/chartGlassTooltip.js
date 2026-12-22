/**
 * Premium frosted-glass external tooltip handler for Chart.js.
 * Smoothly glides between data points with GPU-accelerated transforms,
 * auto-adapts to light/dark mode, and flips near viewport edges.
 */

const getFontFamily = () => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('theme-luxury')) {
        return "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif";
    }
    const saved = typeof window !== 'undefined' ? localStorage.getItem('app_font_family') : null;
    const safeSaved = saved ? saved.replace(/["'<>]/g, '') : '';
    return safeSaved ? `'${safeSaved}', 'Be Vietnam Pro', sans-serif` : "'Be Vietnam Pro', sans-serif";
};

const escapeHtml = (str) =>
    String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const activeTooltips = new Set();
const boundCanvases = new WeakSet();
let globalGuardsAttached = false;

const hideTooltipEl = (el) => {
    if (!el) return;
    el.style.opacity = '0';
    el.style.visibility = 'hidden';
    el._activeCanvas = null;
    activeTooltips.delete(el);
};

export const hideAllGlassTooltips = () => {
    activeTooltips.forEach((el) => {
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
        el._activeCanvas = null;
    });
    activeTooltips.clear();
};

const ensureGlobalGuards = () => {
    if (globalGuardsAttached || typeof window === 'undefined') return;
    globalGuardsAttached = true;

    const checkBoundsOrHide = (e) => {
        if (activeTooltips.size === 0) return;
        const cx = e?.clientX;
        const cy = e?.clientY;
        activeTooltips.forEach((el) => {
            const canvas = el._activeCanvas;
            if (!canvas || !canvas.isConnected || canvas.offsetParent === null) {
                hideTooltipEl(el);
                return;
            }
            if (typeof cx === 'number' && typeof cy === 'number') {
                const r = canvas.getBoundingClientRect();
                if (r.width === 0 || r.height === 0 || cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) {
                    hideTooltipEl(el);
                }
            }
        });
    };

    window.addEventListener('pointermove', checkBoundsOrHide, { passive: true });
    window.addEventListener('pointerdown', hideAllGlassTooltips, { capture: true, passive: true });
    window.addEventListener('scroll', hideAllGlassTooltips, { capture: true, passive: true });
    window.addEventListener('blur', hideAllGlassTooltips);
    window.addEventListener('popstate', hideAllGlassTooltips);
    window.addEventListener('hashchange', hideAllGlassTooltips);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) hideAllGlassTooltips();
    });
};

const getOrCreateTooltipEl = (id) => {
    ensureGlobalGuards();
    let el = document.getElementById(id);
    if (!el) {
        el = document.createElement('div');
        el.id = id;
        el.style.position = 'fixed';
        el.style.top = '0px';
        el.style.left = '0px';
        el.style.pointerEvents = 'none';
        el.style.zIndex = '9999999';
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
        el.style.willChange = 'transform, opacity';
        el.style.transition = 'transform 130ms cubic-bezier(0.22, 1, 0.36, 1), opacity 120ms ease';
        document.body.appendChild(el);
    }
    return el;
};

/**
 * @param {object} config
 * @param {string} [config.id] - Unique DOM id for the tooltip container
 * @param {(context: any) => { badge?: string, title: string, subtitle?: string }} config.getHeader
 * @param {(context: any) => Array<{ label: string, value: string, color?: string, highlight?: boolean }>} config.getRows
 * @param {(context: any) => string | null} [config.getFooter]
 */
export function createGlassTooltip({
    id = 'lyang-glass-chart-tooltip',
    getHeader,
    getRows,
    getFooter,
}) {
    return (context) => {
        const { chart, tooltip } = context;
        const el = getOrCreateTooltipEl(id);

        if (
            tooltip.opacity === 0 ||
            !tooltip.dataPoints ||
            tooltip.dataPoints.length === 0 ||
            !chart?.canvas ||
            !chart.canvas.isConnected ||
            chart.canvas.offsetParent === null
        ) {
            hideTooltipEl(el);
            return;
        }

        if (!boundCanvases.has(chart.canvas)) {
            boundCanvases.add(chart.canvas);
            chart.canvas.addEventListener('mouseleave', () => hideTooltipEl(el));
            chart.canvas.addEventListener('pointerleave', () => hideTooltipEl(el));
        }
        el._activeCanvas = chart.canvas;
        activeTooltips.add(el);

        const isDark = document.documentElement.classList.contains('dark');
        const isLuxury = document.documentElement.classList.contains('theme-luxury');
        const font = getFontFamily();
        const rootStyle = getComputedStyle(document.documentElement);
        const livePrimary = rootStyle.getPropertyValue('--primary-color')?.trim() || (isDark ? '#4ade80' : '#2d5016');

        const header = getHeader ? getHeader(context) : { title: tooltip.title?.[0] || '' };
        const rows = getRows ? getRows(context) : [];
        const footer = getFooter ? getFooter(context) : null;

        const bg = isLuxury
            ? (isDark ? 'rgba(20, 25, 21, 0.95)' : 'rgba(252, 250, 246, 0.97)')
            : (isDark ? 'rgba(13, 20, 14, 0.94)' : 'rgba(253, 250, 244, 0.96)');
        const border = isLuxury
            ? 'rgba(197, 162, 103, 0.44)'
            : (isDark ? 'rgba(212, 165, 116, 0.28)' : 'rgba(139, 111, 71, 0.22)');
        const shadow = isLuxury
            ? (isDark
                ? '0 26px 58px -12px rgba(0, 0, 0, 0.82), 0 0 28px -12px rgba(197, 162, 103, 0.22), inset 0 1px 0 rgba(222, 194, 146, 0.18)'
                : '0 24px 52px -14px rgba(20, 25, 21, 0.18), 0 6px 18px -4px rgba(197, 162, 103, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.95)')
            : (isDark
                ? '0 24px 55px -12px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255,255,255,0.06) inset'
                : '0 20px 46px -12px rgba(45, 80, 22, 0.20), 0 8px 18px -4px rgba(107, 68, 35, 0.08)');
        const titleColor = isLuxury
            ? (isDark ? '#f7f3ec' : '#141915')
            : (isDark ? '#f5f1e8' : '#262018');
        const mutedColor = isLuxury
            ? (isDark ? '#a9a293' : '#5a6056')
            : (isDark ? '#b8a993' : '#7b6340');
        const dividerColor = isLuxury
            ? (isDark ? 'rgba(197, 162, 103, 0.20)' : 'rgba(197, 162, 103, 0.24)')
            : (isDark ? 'rgba(212, 165, 116, 0.14)' : 'rgba(139, 111, 71, 0.14)');
        const accentColor = isLuxury ? (isDark ? '#dec292' : '#9c7c46') : livePrimary;

        const rowsHtml = rows
            .map((r) => {
                const dotColor = r.color || accentColor;
                const valColor = r.highlight ? accentColor : titleColor;
                return `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:18px;padding:3px 0;">
                        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                            <span style="width:8px;height:8px;border-radius:9999px;background:${escapeHtml(dotColor)};box-shadow:0 0 0 3px ${escapeHtml(dotColor)}22;flex-shrink:0;"></span>
                            <span style="font-size:11.5px;font-weight:700;color:${mutedColor};white-space:nowrap;">${escapeHtml(r.label)}</span>
                        </div>
                        <span style="font-size:${r.highlight ? '13.5px' : '12.5px'};font-weight:900;color:${valColor};font-variant-numeric:tabular-nums;white-space:nowrap;">${escapeHtml(r.value)}</span>
                    </div>
                `;
            })
            .join('');

        el.innerHTML = `
            <div style="
                font-family:${font};
                min-width:210px;
                max-width:320px;
                background:${bg};
                backdrop-filter:blur(16px) saturate(160%);
                -webkit-backdrop-filter:blur(16px) saturate(160%);
                border:1px solid ${border};
                border-radius:16px;
                box-shadow:${shadow};
                padding:12px 14px;
                color:${titleColor};
            ">
                ${
                    header?.badge
                        ? `<div style="font-size:9.5px;font-weight:900;letter-spacing:0.12em;text-transform:uppercase;color:${accentColor};margin-bottom:3px;">${escapeHtml(header.badge)}</div>`
                        : ''
                }
                <div style="${isLuxury ? "font-family:'Cormorant Garamond','Playfair Display',Georgia,serif;font-size:15px;font-weight:600;letter-spacing:0.02em;" : 'font-size:13px;font-weight:900;'}color:${titleColor};line-height:1.3;word-break:break-word;">
                    ${escapeHtml(header?.title || '')}
                </div>
                ${
                    header?.subtitle
                        ? `<div style="font-size:10.5px;font-weight:700;color:${mutedColor};margin-top:2px;">${escapeHtml(header.subtitle)}</div>`
                        : ''
                }
                ${
                    rowsHtml
                        ? `<div style="margin-top:9px;padding-top:8px;border-top:1px solid ${dividerColor};display:flex;flex-direction:column;gap:2px;">${rowsHtml}</div>`
                        : ''
                }
                ${
                    footer
                        ? `<div style="margin-top:8px;padding-top:7px;border-top:1px dashed ${dividerColor};font-size:10px;font-weight:800;color:${accentColor};display:flex;align-items:center;justify-content:space-between;opacity:0.85;">${escapeHtml(footer)}</div>`
                        : ''
                }
            </div>
        `;

        // Measure & position smartly within viewport
        const rect = chart.canvas.getBoundingClientRect();
        const tipW = el.offsetWidth || 230;
        const tipH = el.offsetHeight || 100;
        const pad = 14;

        let x = rect.left + tooltip.caretX + 16;
        let y = rect.top + tooltip.caretY - tipH / 2;

        // Flip to left if overflowing right edge
        if (x + tipW > window.innerWidth - pad) {
            x = rect.left + tooltip.caretX - tipW - 16;
        }
        if (x < pad) x = pad;

        // Clamp vertically
        if (y < pad) y = pad;
        if (y + tipH > window.innerHeight - pad) {
            y = window.innerHeight - tipH - pad;
        }

        el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
        el.style.visibility = 'visible';
        el.style.opacity = '1';
    };
}
