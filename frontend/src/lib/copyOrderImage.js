import { formatCurrency, formatDate, formatNumber, normalizeUOM } from './utils';
import { getAppPaletteById } from '../utils/appPalettes';
import { colorToRgba } from '../utils/chartTheme';

/**
 * Launch or bring Zalo Desktop to the foreground (uses Tauri Rust command `open_zalo`).
 */
export async function openZaloDesktop() {
    try {
        if (typeof window !== 'undefined' && window.__TAURI_INTERNALS__?.invoke) {
            await window.__TAURI_INTERNALS__.invoke('open_zalo');
            return true;
        }
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('open_zalo');
        return true;
    } catch {
        return false;
    }
}

function getActiveAppFont() {
    try {
        const rootVar = window.getComputedStyle(document.documentElement).getPropertyValue('--app-global-font')?.trim();
        const bodyFont = window.getComputedStyle(document.body).fontFamily?.trim();
        if (bodyFont && bodyFont !== 'inherit') return bodyFont;
        if (rootVar) return rootVar;
    } catch {}
    return '"Be Vietnam Pro", "Segoe UI", system-ui, sans-serif';
}

/**
 * Resolve the active Full-App Palette's customer-safe Light tokens
 * so exported PNGs reflect the live UI theme while staying crisp & readable on Zalo/print.
 */
function getExportThemePalette() {
    let paletteId = 'default';
    let isDark = false;
    let rootPrimary = '';

    try {
        const root = document.documentElement;
        isDark = root.classList.contains('dark');
        paletteId =
            root.getAttribute('data-app-palette') ||
            localStorage.getItem('app_palette') ||
            'default';
        if (!isDark) {
            rootPrimary = window.getComputedStyle(root).getPropertyValue('--primary-color')?.trim() || '';
        }
    } catch {}

    const resolvedId = (paletteId === 'default' && typeof document !== 'undefined' && document.documentElement.classList.contains('theme-luxury'))
        ? 'luxury'
        : paletteId;
    const palette = getAppPaletteById(resolvedId);
    const light = palette?.light || {};
    const primary = (resolvedId === 'default' && rootPrimary) ? rootPrimary : (light.primary || '#2d5016');
    const leaf = light.leaf || primary;

    return {
        bg: light.bg || '#faf8f3',
        surface2: light.surface2 || '#f4efe6',
        primary,
        leaf,
        secondary: light.secondary || '#8b6f47',
        accent: light.accent || '#c26b2d',
        textMain: light.textMain || '#0f172a',
        textMuted: light.textMuted || '#64748b',
        border: colorToRgba(primary, 0.14),
        borderStrong: colorToRgba(primary, 0.26),
        softTint: colorToRgba(primary, 0.06),
        pillBg: colorToRgba(primary, 0.12),
        heroStart: colorToRgba(primary, 0.13),
    };
}

function drawRoundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
    const str = String(text || '').trim();
    if (!str) return [''];
    const words = str.split(/\s+/);
    const lines = [];
    let current = '';

    for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width <= maxWidth) {
            current = test;
        } else {
            if (current) lines.push(current);
            if (ctx.measureText(word).width > maxWidth) {
                let chunk = '';
                for (const ch of word) {
                    if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
                        lines.push(chunk);
                        chunk = ch;
                    } else {
                        chunk += ch;
                    }
                }
                current = chunk;
            } else {
                current = word;
            }
        }
    }
    if (current) lines.push(current);
    return lines.length > 0 ? lines : [''];
}

function drawDocumentIcon(ctx, cx, cy, color = '#2d5016') {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const x = cx - 8;
    const y = cy - 9.5;
    ctx.beginPath();
    ctx.moveTo(x + 2, y);
    ctx.lineTo(x + 10.5, y);
    ctx.lineTo(x + 16, y + 5.5);
    ctx.lineTo(x + 16, y + 17);
    ctx.arcTo(x + 16, y + 19, x + 14, y + 19, 2);
    ctx.lineTo(x + 2, y + 19);
    ctx.arcTo(x, y + 19, x, y + 17, 2);
    ctx.lineTo(x, y + 2);
    ctx.arcTo(x, y, x + 2, y, 2);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 10.5, y);
    ctx.lineTo(x + 10.5, y + 5.5);
    ctx.lineTo(x + 16, y + 5.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 4, y + 9.5);
    ctx.lineTo(x + 8, y + 9.5);
    ctx.moveTo(x + 4, y + 12.8);
    ctx.lineTo(x + 12, y + 12.8);
    ctx.moveTo(x + 4, y + 16);
    ctx.lineTo(x + 12, y + 16);
    ctx.stroke();
    ctx.restore();
}

function drawCoinsIcon(ctx, cx, cy, color = '#ffffff') {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Back coin
    ctx.beginPath();
    ctx.arc(cx + 3.5, cy - 2.5, 6.2, -Math.PI * 0.72, Math.PI * 0.45);
    ctx.stroke();
    // Front coin
    ctx.beginPath();
    ctx.arc(cx - 2.8, cy + 2.2, 6.4, 0, Math.PI * 2);
    ctx.stroke();
    // Coin center line
    ctx.beginPath();
    ctx.moveTo(cx - 2.8, cy - 0.6);
    ctx.lineTo(cx - 2.8, cy + 5.0);
    ctx.stroke();
    ctx.restore();
}

function drawPackageIcon(ctx, cx, cy, color = '#2d5016') {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const r = 9;
    // Hexagon outline
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.88, cy - r * 0.48);
    ctx.lineTo(cx + r * 0.88, cy + r * 0.48);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.88, cy + r * 0.48);
    ctx.lineTo(cx - r * 0.88, cy - r * 0.48);
    ctx.closePath();
    ctx.stroke();
    // Inner Y seams
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.88, cy - r * 0.48);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + r * 0.88, cy - r * 0.48);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();
    ctx.restore();
}

function drawUserIcon(ctx, x, cy, color = '#2d5016') {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(x + 5.5, cy - 2.8, 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 5.5, cy + 5.4, 4.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
}

/**
 * Render a pixel-perfect, customer-safe PNG of an order directly on HiDPI Canvas 2D
 * aligned with the new executive UI & active full-app palette.
 */
export async function copyOrderImageToClipboard(order, { partner = null, orderType = null } = {}) {
    if (!order) throw new Error('Không có dữ liệu hóa đơn');

    if (document.fonts && document.fonts.ready) {
        try {
            await document.fonts.ready;
        } catch {}
    }

    const fontFamily = getActiveAppFont();
    const theme = getExportThemePalette();
    const type = orderType || order.type || 'Sale';
    const isPurchase = type === 'Purchase';
    const partnerName = String(
        order.partner_name ||
        order.partner?.name ||
        partner?.name ||
        (isPurchase ? 'NCC VÃNG LAI' : 'KHÁCH LẺ')
    ).toUpperCase();
    const partnerPhone = order.partner_phone || order.partner?.phone || partner?.phone || '';

    const timeStr = order.date
        ? new Date(order.date).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
        : '--:--';
    const dateStr = order.date
        ? new Date(order.date).toLocaleDateString('vi-VN')
        : '';
    const fullDateStr = order.date ? formatDate(order.date) : 'Hôm nay';

    const pmLabel =
        order.payment_method === 'Debt'
            ? 'GHI NỢ'
            : order.payment_method === 'Transfer'
                ? 'CHUYỂN KHOẢN'
                : 'TIỀN MẶT';
    const pmColors =
        order.payment_method === 'Debt'
            ? { bg: 'rgba(244, 63, 94, 0.12)', text: '#e11d48' }
            : order.payment_method === 'Transfer'
                ? { bg: 'rgba(59, 130, 246, 0.12)', text: '#2563eb' }
                : { bg: theme.pillBg, text: theme.primary };

    const details = Array.isArray(order.details) ? order.details : [];
    const totalQty = details.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
    const hasPartialDebt =
        order.payment_method === 'Debt' && (Number(order.amount_paid) || 0) > 0;
    const amountPaid = Number(order.amount_paid) || 0;
    const remainingDebt = Math.max(0, (Number(order.total_amount) || 0) - amountPaid);

    // Layout metrics
    const W = 780;
    const PAD = 24;
    const INNER_W = W - PAD * 2;
    const TOP_BAR_H = 5;
    const HEADER_H = 74;
    const STRIP_COL_W = INNER_W / 4;

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');

    // Measure partner name inside column 1 of unified metadata strip
    mCtx.font = `800 12.5px ${fontFamily}`;
    const partnerLines = wrapText(mCtx, partnerName, STRIP_COL_W - 28).slice(0, 2);
    const STRIP_H = Math.max(66, 26 + partnerLines.length * 16 + (partnerPhone ? 15 : 0) + 12);

    // Table column layout
    const colX = {
        idx: PAD + 16,
        name: PAD + 48,
        unit: PAD + 412,       // center
        qty: PAD + 494,        // right (pill center-right)
        price: PAD + 602,      // right
        total: PAD + INNER_W - 16 // right
    };
    const nameMaxW = 328;
    const TABLE_HEADER_H = 38;

    mCtx.font = `800 12.5px ${fontFamily}`;
    const preparedRows = details.map((item, idx) => {
        const qty = item.quantity || 1;
        const unitPrice = item.price !== undefined ? item.price : (item.unit_price || 0);
        const lineTotal = qty * unitPrice;
        const name = item.product_name || item.product?.name || 'Sản phẩm';
        const unit = item.unit || item.product_unit || item.product?.unit || 'Cái';
        const lines = wrapText(mCtx, name, nameMaxW);
        const rowH = Math.max(42, lines.length * 17 + 20);
        return {
            idx: idx + 1,
            lines,
            unit,
            qty: String(formatNumber(qty)),
            unitPriceStr: formatCurrency(unitPrice),
            lineTotalStr: formatCurrency(lineTotal),
            rowH
        };
    });

    const tableBodyH = preparedRows.reduce((sum, r) => sum + r.rowH, 0) || 46;
    const TABLE_H = TABLE_HEADER_H + tableBodyH;

    // Optional note height
    let noteLines = [];
    let NOTE_H = 0;
    if (order.note && String(order.note).trim()) {
        mCtx.font = `italic 600 12px ${fontFamily}`;
        noteLines = wrapText(mCtx, `GHI CHÚ: ${order.note}`, INNER_W - 32);
        NOTE_H = noteLines.length * 18 + 22;
    }

    const SUMMARY_H = hasPartialDebt ? 94 : 84;
    const FOOTER_H = 26;
    const H =
        TOP_BAR_H +
        HEADER_H +
        16 + // gap after header
        STRIP_H +
        14 + // gap before table
        TABLE_H +
        (NOTE_H > 0 ? 12 + NOTE_H : 0) +
        14 + // gap before hero summary
        SUMMARY_H +
        10 +
        FOOTER_H +
        14;

    // Clamp scale so very long invoices stay safe on canvas limits
    const MAX_CANVAS_PX = 14000;
    const SCALE = Math.min(2.5, Math.max(1.25, MAX_CANVAS_PX / H));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * SCALE);
    canvas.height = Math.round(H * SCALE);
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);

    // 1. Tinted warm/theme paper background
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    // Top accent gradient bar
    const topGrad = ctx.createLinearGradient(0, 0, W, 0);
    topGrad.addColorStop(0, theme.primary);
    topGrad.addColorStop(1, theme.leaf);
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, TOP_BAR_H);

    // 2. Modern Header
    const headerTop = TOP_BAR_H;
    // Icon tile
    drawRoundRect(ctx, PAD, headerTop + 16, 42, 42, 14);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    drawDocumentIcon(ctx, PAD + 21, headerTop + 37, theme.primary);

    // Title
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 16px ${fontFamily}`;
    const titleText = `${isPurchase ? 'CHI TIẾT ĐƠN NHẬP HÀNG' : 'CHI TIẾT HÓA ĐƠN'} #${order.display_id || order.id}`;
    ctx.fillText(titleText, PAD + 54, headerTop + 29);

    // Status pill right next to title
    const titleW = ctx.measureText(titleText).width;
    const badgeLabel = isPurchase ? 'NHẬP HÀNG' : 'HÓA ĐƠN';
    ctx.font = `800 9.5px ${fontFamily}`;
    const badgeW = ctx.measureText(badgeLabel).width + 16;
    const badgeX = PAD + 54 + titleW + 10;
    const badgeY = headerTop + 19;
    drawRoundRect(ctx, badgeX, badgeY, badgeW, 20, 10);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    ctx.fillStyle = theme.primary;
    ctx.textAlign = 'center';
    ctx.fillText(badgeLabel, badgeX + badgeW / 2, badgeY + 10.5);

    // Date subtitle
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = `600 11px ${fontFamily}`;
    ctx.fillText(String(fullDateStr), PAD + 54, headerTop + 49);

    // Right subtle brand tag
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 10.5px ${fontFamily}`;
    ctx.fillText('LyangPOS', PAD + INNER_W, headerTop + 37);

    // Header bottom divider
    ctx.beginPath();
    ctx.moveTo(0, headerTop + HEADER_H);
    ctx.lineTo(W, headerTop + HEADER_H);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 3. Compact Unified 4-Column Metadata Strip
    let curY = headerTop + HEADER_H + 16;
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.04)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    drawRoundRect(ctx, PAD, curY, INNER_W, STRIP_H, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    drawRoundRect(ctx, PAD, curY, INNER_W, STRIP_H, 16);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const stripLabels = [
        isPurchase ? 'NHÀ CUNG CẤP' : 'KHÁCH HÀNG',
        'THỜI GIAN LẬP',
        'PHƯƠNG THỨC',
        'NGƯỜI TẠO'
    ];

    for (let i = 0; i < 4; i++) {
        const colLeft = PAD + i * STRIP_COL_W;
        if (i > 0) {
            ctx.beginPath();
            ctx.moveTo(colLeft, curY + 12);
            ctx.lineTo(colLeft, curY + STRIP_H - 12);
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.07)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#94a3b8';
        ctx.font = `800 9px ${fontFamily}`;
        ctx.fillText(stripLabels[i], colLeft + 14, curY + 18);
    }

    // Col 1: Partner
    const c1x = PAD;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0f172a';
    ctx.font = `800 12.5px ${fontFamily}`;
    partnerLines.forEach((line, idx) => {
        ctx.fillText(line, c1x + 14, curY + 36 + idx * 16);
    });
    if (partnerPhone) {
        ctx.fillStyle = '#64748b';
        ctx.font = `600 10.5px ${fontFamily}`;
        ctx.fillText(partnerPhone, c1x + 14, curY + 36 + partnerLines.length * 16);
    }

    // Col 2: Time & Date
    const c2x = PAD + STRIP_COL_W;
    ctx.fillStyle = '#0f172a';
    ctx.font = `800 12.5px ${fontFamily}`;
    ctx.fillText(timeStr, c2x + 14, curY + 36);
    const timeW = ctx.measureText(timeStr).width;
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 10.5px ${fontFamily}`;
    ctx.fillText(dateStr, c2x + 14 + timeW + 6, curY + 36.5);

    // Col 3: Payment Method Pill (rounded-full)
    const c3x = PAD + 2 * STRIP_COL_W;
    ctx.font = `800 10px ${fontFamily}`;
    const pillTextW = ctx.measureText(pmLabel).width;
    const pillW = pillTextW + 20;
    const pillH = 22;
    const pillX = c3x + 14;
    const pillY = curY + 27;
    drawRoundRect(ctx, pillX, pillY, pillW, pillH, 11);
    ctx.fillStyle = pmColors.bg;
    ctx.fill();
    ctx.fillStyle = pmColors.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pmLabel, pillX + pillW / 2, pillY + pillH / 2 + 0.5);

    // Col 4: Creator
    const c4x = PAD + 3 * STRIP_COL_W;
    drawUserIcon(ctx, c4x + 14, curY + 36, theme.primary);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.primary;
    ctx.font = `800 12px ${fontFamily}`;
    const creatorName = String(order.created_by || 'ADMIN').toUpperCase();
    const creatorFitted = wrapText(ctx, creatorName, STRIP_COL_W - 44)[0];
    ctx.fillText(creatorFitted, c4x + 29, curY + 36);

    curY += STRIP_H + 14;

    // 4. Modern Items Table
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.04)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    drawRoundRect(ctx, PAD, curY, INNER_W, TABLE_H, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundRect(ctx, PAD, curY, INNER_W, TABLE_H, 16);
    ctx.clip();

    // Table header bg
    ctx.fillStyle = theme.softTint;
    ctx.fillRect(PAD, curY, INNER_W, TABLE_HEADER_H);

    // Table header labels
    const thMidY = curY + TABLE_HEADER_H / 2 + 0.5;
    ctx.fillStyle = '#64748b';
    ctx.font = `800 9.5px ${fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('#', colX.idx, thMidY);
    ctx.fillText('SẢN PHẨM', colX.name, thMidY);
    ctx.textAlign = 'center';
    ctx.fillText('ĐVT', colX.unit, thMidY);
    ctx.textAlign = 'right';
    ctx.fillText('SL', colX.qty, thMidY);
    ctx.fillText('ĐƠN GIÁ', colX.price, thMidY);
    ctx.fillText('THÀNH TIỀN', colX.total, thMidY);

    // Header bottom divider
    ctx.beginPath();
    ctx.moveTo(PAD, curY + TABLE_HEADER_H);
    ctx.lineTo(PAD + INNER_W, curY + TABLE_HEADER_H);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Body rows
    let rowY = curY + TABLE_HEADER_H;
    preparedRows.forEach((row, idx) => {
        if (idx % 2 === 1) {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.012)';
            ctx.fillRect(PAD, rowY, INNER_W, row.rowH);
        }

        const midY = rowY + row.rowH / 2 + 0.5;

        // #
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#94a3b8';
        ctx.font = `700 10.5px ${fontFamily}`;
        ctx.fillText(String(row.idx), colX.idx, midY);

        // Product name
        ctx.fillStyle = '#0f172a';
        ctx.font = `800 12.5px ${fontFamily}`;
        const blockH = (row.lines.length - 1) * 17;
        const firstLineY = midY - blockH / 2;
        row.lines.forEach((line, lIdx) => {
            ctx.fillText(line, colX.name, firstLineY + lIdx * 17);
        });

        // Unit
        ctx.textAlign = 'center';
        ctx.fillStyle = '#64748b';
        ctx.font = `600 11.5px ${fontFamily}`;
        ctx.fillText(row.unit, colX.unit, midY);

        // Qty pill badge (matching DailyOrderHistoryModal)
        ctx.font = `900 11.5px ${fontFamily}`;
        const qtyTextW = ctx.measureText(row.qty).width;
        const qPillW = Math.max(28, qtyTextW + 14);
        const qPillH = 22;
        const qPillX = colX.qty - qPillW;
        const qPillY = midY - qPillH / 2 - 0.5;
        drawRoundRect(ctx, qPillX, qPillY, qPillW, qPillH, 7);
        ctx.fillStyle = theme.pillBg;
        ctx.fill();
        ctx.fillStyle = theme.primary;
        ctx.textAlign = 'center';
        ctx.fillText(row.qty, qPillX + qPillW / 2, midY);

        // Unit price
        ctx.textAlign = 'right';
        ctx.fillStyle = '#475569';
        ctx.font = `600 12px ${fontFamily}`;
        ctx.fillText(row.unitPriceStr, colX.price, midY);

        // Line total
        ctx.fillStyle = '#0f172a';
        ctx.font = `800 12.5px ${fontFamily}`;
        ctx.fillText(row.lineTotalStr, colX.total, midY);

        rowY += row.rowH;
        if (idx < preparedRows.length - 1) {
            ctx.beginPath();
            ctx.moveTo(PAD, rowY);
            ctx.lineTo(PAD + INNER_W, rowY);
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.055)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    });

    ctx.restore();

    // Table outer border
    drawRoundRect(ctx, PAD, curY, INNER_W, TABLE_H, 16);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    curY += TABLE_H;

    // 5. Optional Note
    if (NOTE_H > 0) {
        curY += 12;
        drawRoundRect(ctx, PAD, curY, INNER_W, NOTE_H, 14);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.10)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#92400e';
        ctx.font = `italic 600 12px ${fontFamily}`;
        noteLines.forEach((line, idx) => {
            ctx.fillText(line, PAD + 16, curY + 20 + idx * 18);
        });
        curY += NOTE_H;
    }

    // 6. Executive Grand Total Hero Card (matching DailyOrderHistoryModal)
    curY += 14;
    ctx.save();
    ctx.shadowColor = colorToRgba(theme.primary, 0.12);
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    drawRoundRect(ctx, PAD, curY, INNER_W, SUMMARY_H, 20);
    const heroGrad = ctx.createLinearGradient(PAD, curY, PAD + INNER_W, curY + SUMMARY_H);
    heroGrad.addColorStop(0, theme.heroStart);
    heroGrad.addColorStop(0.55, '#ffffff');
    heroGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = heroGrad;
    ctx.fill();
    ctx.restore();

    drawRoundRect(ctx, PAD, curY, INNER_W, SUMMARY_H, 20);
    ctx.strokeStyle = theme.borderStrong;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Left: Solid primary icon tile + label + big grand total
    const iconBoxY = curY + (SUMMARY_H - 44) / 2;
    drawRoundRect(ctx, PAD + 18, iconBoxY, 44, 44, 14);
    ctx.fillStyle = theme.primary;
    ctx.fill();
    drawCoinsIcon(ctx, PAD + 40, iconBoxY + 22, '#ffffff');

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.primary;
    ctx.font = `800 10px ${fontFamily}`;
    ctx.fillText(
        isPurchase ? 'TỔNG TIỀN NHẬP HÀNG' : 'TỔNG TIỀN THANH TOÁN',
        PAD + 76,
        curY + (hasPartialDebt ? 28 : 26)
    );

    ctx.fillStyle = '#0f172a';
    ctx.font = `900 26px ${fontFamily}`;
    ctx.fillText(formatCurrency(order.total_amount), PAD + 76, curY + (hasPartialDebt ? 58 : 55));

    // Right: Two sleek pill badges (items count & qty count)
    const pillRowY = hasPartialDebt ? curY + 22 : curY + (SUMMARY_H - 26) / 2;
    const qtyBadgeText = `${formatNumber(totalQty)} món`;
    const itemsBadgeText = `${details.length} mặt hàng`;

    ctx.font = `900 11px ${fontFamily}`;
    const qtyBadgeW = ctx.measureText(qtyBadgeText).width + 20;
    const qtyBadgeX = PAD + INNER_W - 18 - qtyBadgeW;
    drawRoundRect(ctx, qtyBadgeX, pillRowY, qtyBadgeW, 26, 13);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    ctx.fillStyle = theme.primary;
    ctx.textAlign = 'center';
    ctx.fillText(qtyBadgeText, qtyBadgeX + qtyBadgeW / 2, pillRowY + 13.5);

    ctx.font = `800 11px ${fontFamily}`;
    const itemsBadgeW = ctx.measureText(itemsBadgeText).width + 20;
    const itemsBadgeX = qtyBadgeX - 8 - itemsBadgeW;
    drawRoundRect(ctx, itemsBadgeX, pillRowY, itemsBadgeW, 26, 13);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.fillText(itemsBadgeText, itemsBadgeX + itemsBadgeW / 2, pillRowY + 13.5);

    // Optional partial debt payment breakdown
    if (hasPartialDebt) {
        const debtY = pillRowY + 42;
        ctx.textAlign = 'right';
        ctx.font = `800 11px ${fontFamily}`;
        const remText = formatCurrency(remainingDebt);
        ctx.fillStyle = '#e11d48';
        ctx.fillText(remText, PAD + INNER_W - 18, debtY);
        const remW = ctx.measureText(remText).width;

        ctx.font = `600 11px ${fontFamily}`;
        const midLabel = ' • Còn nợ ';
        ctx.fillStyle = '#64748b';
        ctx.fillText(midLabel, PAD + INNER_W - 18 - remW, debtY);
        const midW = ctx.measureText(midLabel).width;

        ctx.font = `800 11px ${fontFamily}`;
        const paidText = formatCurrency(amountPaid);
        ctx.fillStyle = '#0f172a';
        ctx.fillText(paidText, PAD + INNER_W - 18 - remW - midW, debtY);
        const paidW = ctx.measureText(paidText).width;

        ctx.font = `600 11px ${fontFamily}`;
        ctx.fillStyle = '#64748b';
        ctx.fillText('Đã trả ', PAD + INNER_W - 18 - remW - midW - paidW, debtY);
    }

    // 7. Subtle bottom footer
    curY += SUMMARY_H + 10;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 10px ${fontFamily}`;
    ctx.fillText(
        `LyangPOS • ${isPurchase ? 'Phiếu nhập hàng' : 'Hóa đơn bán hàng'} #${order.display_id || order.id}`,
        W / 2,
        curY + FOOTER_H / 2
    );

    // Export PNG Blob & copy to clipboard
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Không tạo được ảnh PNG');

    if (navigator.clipboard && window.ClipboardItem) {
        try {
            await navigator.clipboard.write([
                new window.ClipboardItem({ 'image/png': blob })
            ]);
            setTimeout(() => { openZaloDesktop(); }, 120);
            return { ok: true, mode: 'clipboard' };
        } catch (clipErr) {
            console.warn('Clipboard write failed, falling back to PNG download:', clipErr);
        }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hoa-don-${String(order.display_id || order.id).replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, mode: 'download' };
}

/**
 * Render a pixel-perfect HiDPI Canvas 2D for Purchase Order Slip ("Phiếu đặt hàng nhà cung cấp")
 * aligned with the new executive UI & active full-app palette.
 */
export async function renderPurchaseOrderCanvas({
    cart = [],
    partner = null,
    note = '',
    settings = {},
    currentDateStr = ''
}) {
    if (document.fonts && document.fonts.ready) {
        try {
            await document.fonts.ready;
        } catch {}
    }

    const fontFamily = getActiveAppFont();
    const theme = getExportThemePalette();
    const shopName = String(settings.shop_name || 'CỬA HÀNG VẬT TƯ').toUpperCase();
    const shopAddress = settings.shop_address || '';
    const shopPhone = settings.shop_phone || '';
    const dateLabel = currentDateStr || formatDate(new Date(), 'DD/MM/YYYY HH:mm');

    const partnerName = String(partner ? partner.name : 'NHÀ CUNG CẤP').toUpperCase();
    const partnerPhone = partner?.phone || '';
    const partnerAddress = partner?.address || '';

    const totalQty = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const totalLines = cart.length;

    // Layout metrics
    const W = 780;
    const PAD = 24;
    const INNER_W = W - PAD * 2;
    const TOP_BAR_H = 5;

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');

    // Measure shop header card height
    mCtx.font = `600 11.5px ${fontFamily}`;
    const shopSubParts = [];
    if (shopAddress) shopSubParts.push(shopAddress);
    if (shopPhone) shopSubParts.push(`Hotline: ${shopPhone}`);
    const shopSubText = shopSubParts.join('  •  ');
    const shopSubLines = shopSubText ? wrapText(mCtx, shopSubText, INNER_W - 250) : [];
    const HEADER_CARD_H = Math.max(76, 36 + shopSubLines.length * 16 + 16);

    // Measure partner card height
    mCtx.font = `900 15.5px ${fontFamily}`;
    const partnerNameLines = wrapText(mCtx, partnerName, INNER_W - 230);
    const partnerContactParts = [];
    if (partnerPhone) partnerContactParts.push(`SĐT: ${partnerPhone}`);
    if (partnerAddress) partnerContactParts.push(`ĐC: ${partnerAddress}`);
    const partnerContactText = partnerContactParts.join('  •  ');
    mCtx.font = `600 11.5px ${fontFamily}`;
    const partnerContactLines = partnerContactText ? wrapText(mCtx, partnerContactText, INNER_W - 54) : [];
    const PARTNER_CARD_H = Math.max(
        72,
        28 + partnerNameLines.length * 20 + (partnerContactLines.length > 0 ? 4 + partnerContactLines.length * 16 : 0) + 14
    );

    // Optional note card height
    let noteLines = [];
    let NOTE_H = 0;
    if (note && String(note).trim()) {
        mCtx.font = `italic 600 12px ${fontFamily}`;
        noteLines = wrapText(mCtx, `GHI CHÚ ĐẶT HÀNG: ${String(note).trim()}`, INNER_W - 32);
        NOTE_H = noteLines.length * 18 + 22;
    }

    // Table columns: # (44), Name (auto), Spec (142), Unit (74), Qty (94)
    const cW = { stt: 44, spec: 142, unit: 74, qty: 94 };
    cW.name = INNER_W - cW.stt - cW.spec - cW.unit - cW.qty;
    const colStart = {
        stt: PAD,
        name: PAD + cW.stt,
        spec: PAD + cW.stt + cW.name,
        unit: PAD + cW.stt + cW.name + cW.spec,
        qty: PAD + cW.stt + cW.name + cW.spec + cW.unit
    };

    const TH_H = 38;

    const preparedRows = cart.map((item, idx) => {
        const prodName = item.product_name || item.name || 'Sản phẩm';
        const unit = normalizeUOM(item.unit || 'Cái');
        const secUnit = item.secondary_unit;
        const mult = item.multiplier || 1;
        const secQty = item.secondary_qty;

        let specText = '—';
        if (secUnit && mult > 1) {
            specText = `${formatNumber(secQty || (item.quantity / mult))} ${normalizeUOM(secUnit)} (x${mult})`;
        }

        mCtx.font = `800 12.5px ${fontFamily}`;
        const nameLines = wrapText(mCtx, prodName, cW.name - 20);
        let aiLines = [];
        if (item.active_ingredient) {
            mCtx.font = `italic 500 11px ${fontFamily}`;
            aiLines = wrapText(mCtx, item.active_ingredient, cW.name - 20);
        }

        const contentH = nameLines.length * 17 + (aiLines.length > 0 ? 3 + aiLines.length * 14 : 0);
        const rowH = Math.max(44, contentH + 20);

        return {
            stt: String(idx + 1),
            nameLines,
            aiLines,
            specText,
            unit: unit.toUpperCase(),
            qty: formatNumber(item.quantity),
            rowH
        };
    });

    const bodyH = preparedRows.length > 0
        ? preparedRows.reduce((sum, r) => sum + r.rowH, 0)
        : 60;
    const TABLE_H = TH_H + bodyH;
    const SUMMARY_H = 80;
    const FOOTER_H = 26;

    const H =
        TOP_BAR_H +
        20 +
        HEADER_CARD_H +
        14 +
        PARTNER_CARD_H +
        (NOTE_H > 0 ? 12 + NOTE_H : 0) +
        14 +
        TABLE_H +
        14 +
        SUMMARY_H +
        10 +
        FOOTER_H +
        14;

    const MAX_CANVAS_PX = 14000;
    const SCALE = Math.min(2.5, Math.max(1.25, MAX_CANVAS_PX / H));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * SCALE);
    canvas.height = Math.round(H * SCALE);
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);

    // 1. Theme-tinted paper background + top accent bar
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    const topGrad = ctx.createLinearGradient(0, 0, W, 0);
    topGrad.addColorStop(0, theme.primary);
    topGrad.addColorStop(1, theme.leaf);
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, TOP_BAR_H);

    let y = TOP_BAR_H + 20;

    // 2. Shop Header Card
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.04)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    drawRoundRect(ctx, PAD, y, INNER_W, HEADER_CARD_H, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    drawRoundRect(ctx, PAD, y, INNER_W, HEADER_CARD_H, 16);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Left: Icon tile + Shop name + address/phone
    const iconY = y + (HEADER_CARD_H - 42) / 2;
    drawRoundRect(ctx, PAD + 16, iconY, 42, 42, 14);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    drawPackageIcon(ctx, PAD + 37, iconY + 21, theme.primary);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 16px ${fontFamily}`;
    ctx.fillText(shopName, PAD + 70, y + 26);

    if (shopSubLines.length > 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = `600 11.5px ${fontFamily}`;
        shopSubLines.forEach((line, i) => {
            ctx.fillText(line, PAD + 70, y + 46 + i * 16);
        });
    }

    // Right: PO Badge + Date
    const poTag = 'PHIẾU ĐẶT HÀNG NCC';
    ctx.font = `800 10px ${fontFamily}`;
    const poTagW = ctx.measureText(poTag).width + 20;
    const poTagX = PAD + INNER_W - 16 - poTagW;
    const poTagY = y + 15;
    drawRoundRect(ctx, poTagX, poTagY, poTagW, 22, 11);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    ctx.fillStyle = theme.primary;
    ctx.textAlign = 'center';
    ctx.fillText(poTag, poTagX + poTagW / 2, poTagY + 11.5);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748b';
    ctx.font = `600 11px ${fontFamily}`;
    ctx.fillText(`Ngày: ${dateLabel}`, PAD + INNER_W - 16, y + 51);

    y += HEADER_CARD_H + 14;

    // 3. Partner Info Card (with inset pill-shaped vertical accent bar)
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.04)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    drawRoundRect(ctx, PAD, y, INNER_W, PARTNER_CARD_H, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    drawRoundRect(ctx, PAD, y, INNER_W, PARTNER_CARD_H, 16);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Inset rounded-full vertical accent bar
    const pillBarW = 4;
    const pillBarX = PAD + 14;
    const pillBarY = y + 14;
    const pillBarH = Math.max(24, PARTNER_CARD_H - 28);
    drawRoundRect(ctx, pillBarX, pillBarY, pillBarW, pillBarH, pillBarW / 2);
    ctx.fillStyle = theme.primary;
    ctx.fill();

    const partnerTextX = PAD + 30;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `800 9.5px ${fontFamily}`;
    ctx.fillText('KÍNH GỬI NHÀ CUNG CẤP', partnerTextX, y + 20);

    // Right subtle subtitle
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `italic 600 10.5px ${fontFamily}`;
    ctx.fillText('Đặt theo số lượng & quy cách', PAD + INNER_W - 16, y + 20);

    // Partner Name
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.primary;
    ctx.font = `900 15.5px ${fontFamily}`;
    let pY = y + 40;
    partnerNameLines.forEach((line) => {
        ctx.fillText(line, partnerTextX, pY);
        pY += 20;
    });

    if (partnerContactLines.length > 0) {
        pY += 2;
        ctx.fillStyle = '#475569';
        ctx.font = `600 11.5px ${fontFamily}`;
        partnerContactLines.forEach((line) => {
            ctx.fillText(line, partnerTextX, pY);
            pY += 16;
        });
    }

    y += PARTNER_CARD_H;

    // Optional Note Card
    if (NOTE_H > 0) {
        y += 12;
        drawRoundRect(ctx, PAD, y, INNER_W, NOTE_H, 14);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.10)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#92400e';
        ctx.font = `italic 600 12px ${fontFamily}`;
        noteLines.forEach((line, idx) => {
            ctx.fillText(line, PAD + 16, y + 20 + idx * 18);
        });
        y += NOTE_H;
    }

    y += 14;

    // 4. Modern Products Table
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.04)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    drawRoundRect(ctx, PAD, y, INNER_W, TABLE_H, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundRect(ctx, PAD, y, INNER_W, TABLE_H, 16);
    ctx.clip();

    // Header row
    ctx.fillStyle = theme.softTint;
    ctx.fillRect(PAD, y, INNER_W, TH_H);

    const thMidY = y + TH_H / 2 + 0.5;
    ctx.textBaseline = 'middle';
    ctx.font = `800 9.5px ${fontFamily}`;
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'center';
    ctx.fillText('#', colStart.stt + cW.stt / 2, thMidY);
    ctx.textAlign = 'left';
    ctx.fillText('TÊN SẢN PHẨM / HOẠT CHẤT', colStart.name + 10, thMidY);
    ctx.textAlign = 'center';
    ctx.fillText('QUY CÁCH', colStart.spec + cW.spec / 2, thMidY);
    ctx.fillText('ĐVT', colStart.unit + cW.unit / 2, thMidY);
    ctx.fillText('SỐ LƯỢNG', colStart.qty + cW.qty / 2, thMidY);

    // Header bottom divider
    ctx.beginPath();
    ctx.moveTo(PAD, y + TH_H);
    ctx.lineTo(PAD + INNER_W, y + TH_H);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Body rows
    let rowY = y + TH_H;
    if (preparedRows.length === 0) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#94a3b8';
        ctx.font = `italic 500 12px ${fontFamily}`;
        ctx.fillText('Chưa có sản phẩm nào trong giỏ hàng', W / 2, rowY + bodyH / 2);
        rowY += bodyH;
    } else {
        preparedRows.forEach((row, idx) => {
            if (idx % 2 === 1) {
                ctx.fillStyle = 'rgba(15, 23, 42, 0.012)';
                ctx.fillRect(PAD, rowY, INNER_W, row.rowH);
            }

            const midY = rowY + row.rowH / 2 + 0.5;

            // #
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#94a3b8';
            ctx.font = `700 11px ${fontFamily}`;
            ctx.fillText(row.stt, colStart.stt + cW.stt / 2, midY);

            // Product name + active ingredient
            const totalTextH = row.nameLines.length * 17 + (row.aiLines.length > 0 ? 3 + row.aiLines.length * 14 : 0);
            let textY = rowY + (row.rowH - totalTextH) / 2 + 8.5;
            ctx.textAlign = 'left';
            ctx.fillStyle = '#0f172a';
            ctx.font = `800 12.5px ${fontFamily}`;
            row.nameLines.forEach((line) => {
                ctx.fillText(line, colStart.name + 10, textY);
                textY += 17;
            });
            if (row.aiLines.length > 0) {
                textY += 2;
                ctx.fillStyle = '#64748b';
                ctx.font = `italic 500 11px ${fontFamily}`;
                row.aiLines.forEach((line) => {
                    ctx.fillText(line, colStart.name + 10, textY);
                    textY += 14;
                });
            }

            // Spec
            ctx.textAlign = 'center';
            ctx.fillStyle = row.specText === '—' ? '#cbd5e1' : '#475569';
            ctx.font = `600 11.5px ${fontFamily}`;
            ctx.fillText(row.specText, colStart.spec + cW.spec / 2, midY);

            // Unit pill
            ctx.font = `800 10.5px ${fontFamily}`;
            const uW = Math.min(cW.unit - 10, Math.max(36, ctx.measureText(row.unit).width + 14));
            const uH = 22;
            const uX = colStart.unit + (cW.unit - uW) / 2;
            const uY = midY - uH / 2 - 0.5;
            drawRoundRect(ctx, uX, uY, uW, uH, 7);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.045)';
            ctx.fill();
            ctx.fillStyle = '#334155';
            ctx.fillText(row.unit, colStart.unit + cW.unit / 2, midY);

            // Qty pill badge (prominent primary tint)
            ctx.font = `900 14px ${fontFamily}`;
            const qW = Math.min(cW.qty - 12, Math.max(40, ctx.measureText(row.qty).width + 18));
            const qH = 26;
            const qX = colStart.qty + (cW.qty - qW) / 2;
            const qY = midY - qH / 2 - 0.5;
            drawRoundRect(ctx, qX, qY, qW, qH, 8);
            ctx.fillStyle = theme.pillBg;
            ctx.fill();
            ctx.fillStyle = theme.primary;
            ctx.fillText(row.qty, colStart.qty + cW.qty / 2, midY);

            rowY += row.rowH;
            if (idx < preparedRows.length - 1) {
                ctx.beginPath();
                ctx.moveTo(PAD, rowY);
                ctx.lineTo(PAD + INNER_W, rowY);
                ctx.strokeStyle = 'rgba(15, 23, 42, 0.055)';
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        });
    }

    ctx.restore();

    // Table outer border
    drawRoundRect(ctx, PAD, y, INNER_W, TABLE_H, 16);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    y += TABLE_H + 14;

    // 5. Executive Summary Hero Card
    ctx.save();
    ctx.shadowColor = colorToRgba(theme.primary, 0.12);
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    drawRoundRect(ctx, PAD, y, INNER_W, SUMMARY_H, 20);
    const sumGrad = ctx.createLinearGradient(PAD, y, PAD + INNER_W, y + SUMMARY_H);
    sumGrad.addColorStop(0, theme.heroStart);
    sumGrad.addColorStop(0.55, '#ffffff');
    sumGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = sumGrad;
    ctx.fill();
    ctx.restore();

    drawRoundRect(ctx, PAD, y, INNER_W, SUMMARY_H, 20);
    ctx.strokeStyle = theme.borderStrong;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Left: Solid primary icon tile + label
    const sumIconY = y + (SUMMARY_H - 42) / 2;
    drawRoundRect(ctx, PAD + 18, sumIconY, 42, 42, 14);
    ctx.fillStyle = theme.primary;
    ctx.fill();
    drawPackageIcon(ctx, PAD + 39, sumIconY + 21, '#ffffff');

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.primary;
    ctx.font = `800 10px ${fontFamily}`;
    ctx.fillText('TỔNG CỘNG SỐ LƯỢNG ĐẶT HÀNG', PAD + 74, y + 27);

    ctx.fillStyle = '#334155';
    ctx.font = `800 13.5px ${fontFamily}`;
    ctx.fillText(`${totalLines} mặt hàng trong đơn đặt`, PAD + 74, y + 51);

    // Right: Total quantity big number + pill
    const unitBadge = 'SỐ LƯỢNG';
    ctx.font = `800 9.5px ${fontFamily}`;
    const unitBadgeW = ctx.measureText(unitBadge).width + 18;
    const unitBadgeX = PAD + INNER_W - 18 - unitBadgeW;
    const unitBadgeY = y + (SUMMARY_H - 24) / 2;
    drawRoundRect(ctx, unitBadgeX, unitBadgeY, unitBadgeW, 24, 12);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    ctx.fillStyle = theme.primary;
    ctx.textAlign = 'center';
    ctx.fillText(unitBadge, unitBadgeX + unitBadgeW / 2, unitBadgeY + 12.5);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 26px ${fontFamily}`;
    ctx.fillText(formatNumber(totalQty), unitBadgeX - 12, y + SUMMARY_H / 2 + 1);

    // 6. Subtle footer
    y += SUMMARY_H + 10;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 10px ${fontFamily}`;
    ctx.fillText(`LyangPOS • Phiếu đặt hàng nhà cung cấp • ${dateLabel}`, W / 2, y + FOOTER_H / 2);

    return canvas;
}
