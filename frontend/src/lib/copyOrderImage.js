import { formatCurrency, formatDate, formatNumber, normalizeUOM } from './utils';
import { getAppPaletteById } from '../utils/appPalettes';
import { colorToRgba } from '../utils/chartTheme';
import { prepareBankQrExportData, drawBankQrPaymentCard, buildDefaultVietQrNote } from './vietqr';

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
 * Resolve Botanical Frosted Glass tokens synced with the active Full-App Palette
 * so exported PNGs match theme-glass.css while staying crisp on Zalo & print.
 */
function getExportGlassTheme() {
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

    const palette = getAppPaletteById(paletteId);
    const light = palette?.light || {};
    const primary = (paletteId === 'default' && rootPrimary) ? rootPrimary : (light.primary || '#2d5016');
    const leaf = light.leaf || '#4a7c59';
    const accent = light.accent || '#d4a574';

    return {
        bgBase: '#f3f5f1',
        bgWarm: '#f7f4ec',
        primary,
        leaf,
        accent,
        primarySoft: colorToRgba(primary, 0.09),
        primaryBorder: colorToRgba(primary, 0.16),
        primaryBorderStrong: colorToRgba(primary, 0.24),
        primaryLine: colorToRgba(primary, 0.10),
        primaryShadow: colorToRgba(primary, 0.12),
        pillBg: colorToRgba(primary, 0.11),
        glassBg: 'rgba(255, 255, 255, 0.78)',
        glassTableHead: 'rgba(246, 241, 230, 0.62)',
        glassRowAlt: 'rgba(246, 241, 230, 0.24)',
        glassInnerHighlight: 'rgba(255, 255, 255, 0.94)',
        textMain: '#0f172a',
        textSecondary: '#475569',
        textMuted: '#64748b',
        textFaint: '#94a3b8',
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

/**
 * Ambient Botanical Frosted Glass backdrop with soft organic radial glows (no top stripe bar).
 */
function drawGlassBackdrop(ctx, width, height, theme) {
    const baseGrad = ctx.createLinearGradient(0, 0, width, height);
    baseGrad.addColorStop(0, '#eef3ec');
    baseGrad.addColorStop(0.5, theme.bgBase);
    baseGrad.addColorStop(1, theme.bgWarm);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // Top-left botanical glow
    const orb1 = ctx.createRadialGradient(width * 0.08, 60, 10, width * 0.08, 60, 390);
    orb1.addColorStop(0, colorToRgba(theme.primary, 0.13));
    orb1.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, width, Math.min(height, 520));

    // Top-right warm accent glow
    const orb2 = ctx.createRadialGradient(width * 0.92, 140, 10, width * 0.92, 140, 360);
    orb2.addColorStop(0, colorToRgba(theme.accent, 0.18));
    orb2.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = orb2;
    ctx.fillRect(0, 0, width, Math.min(height, 560));

    // Periodic subtle ambient orbs down tall receipts
    for (let oy = 480; oy < height; oy += 500) {
        const leftSide = ((Math.floor(oy / 500)) % 2 === 1);
        const cx = leftSide ? width * 0.14 : width * 0.86;
        const orb = ctx.createRadialGradient(cx, oy, 10, cx, oy, 340);
        orb.addColorStop(0, leftSide ? colorToRgba(theme.leaf, 0.10) : colorToRgba(theme.accent, 0.13));
        orb.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = orb;
        ctx.fillRect(0, Math.max(0, oy - 360), width, 720);
    }
}

/**
 * Frosted glass card surface matching theme-glass.css (no side/top stripes).
 */
function drawGlassCardSurface(ctx, x, y, w, h, r, theme, { elevated = false, tint = null } = {}) {
    ctx.save();
    drawRoundRect(ctx, x, y, w, h, r);
    ctx.shadowColor = elevated ? colorToRgba(theme.primary, 0.16) : theme.primaryShadow;
    ctx.shadowBlur = elevated ? 26 : 18;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = elevated ? 10 : 6;
    ctx.fillStyle = tint || theme.glassBg;
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundRect(ctx, x, y, w, h, r);
    ctx.clip();

    const sheen1 = ctx.createRadialGradient(x, y, 0, x, y, Math.max(w, h) * 0.58);
    sheen1.addColorStop(0, colorToRgba(theme.primary, elevated ? 0.10 : 0.055));
    sheen1.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen1;
    ctx.fillRect(x, y, w, h);

    const sheen2 = ctx.createRadialGradient(x + w, y + h, 0, x + w, y + h, Math.max(w, h) * 0.55);
    sheen2.addColorStop(0, colorToRgba(theme.accent, elevated ? 0.13 : 0.08));
    sheen2.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen2;
    ctx.fillRect(x, y, w, h);

    // Specular top inner rim highlight
    ctx.beginPath();
    ctx.moveTo(x + r, y + 1);
    ctx.lineTo(x + w - r, y + 1);
    ctx.strokeStyle = theme.glassInnerHighlight;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
}

function drawGlassCardBorder(ctx, x, y, w, h, r, theme, { elevated = false } = {}) {
    drawRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, Math.max(2, r - 0.75));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1;
    ctx.stroke();

    drawRoundRect(ctx, x, y, w, h, r);
    ctx.strokeStyle = elevated ? theme.primaryBorderStrong : theme.primaryBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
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
    ctx.beginPath();
    ctx.arc(cx + 3.5, cy - 2.5, 6.2, -Math.PI * 0.72, Math.PI * 0.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 2.8, cy + 2.2, 6.4, 0, Math.PI * 2);
    ctx.stroke();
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
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.88, cy - r * 0.48);
    ctx.lineTo(cx + r * 0.88, cy + r * 0.48);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.88, cy + r * 0.48);
    ctx.lineTo(cx - r * 0.88, cy - r * 0.48);
    ctx.closePath();
    ctx.stroke();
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
 * Render a pixel-perfect, customer-safe HiDPI Canvas 2D of a Sale or Purchase order
 * with Botanical Frosted Glass aesthetic and optional Bank STK + VietQR payment card.
 */
export async function renderOrderCanvas(
    order,
    { partner = null, orderType = null, includeBankQr = null, bankSettings = null } = {}
) {
    if (!order) throw new Error('Không có dữ liệu hóa đơn');

    if (document.fonts && document.fonts.ready) {
        try {
            await document.fonts.ready;
        } catch {}
    }

    const fontFamily = getActiveAppFont();
    const theme = getExportGlassTheme();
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
            ? { bg: 'rgba(255, 241, 242, 0.88)', text: '#e11d48', border: 'rgba(244, 63, 94, 0.25)' }
            : order.payment_method === 'Transfer'
                ? { bg: 'rgba(239, 246, 255, 0.88)', text: '#1d4ed8', border: 'rgba(59, 130, 246, 0.25)' }
                : { bg: theme.primarySoft, text: theme.primary, border: theme.primaryBorder };

    const details = Array.isArray(order.details) ? order.details : [];
    const totalQty = details.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
    const hasPartialDebt =
        order.payment_method === 'Debt' && (Number(order.amount_paid) || 0) > 0;
    const amountPaid = Number(order.amount_paid) || 0;
    const remainingDebt = Math.max(0, (Number(order.total_amount) || 0) - amountPaid);

    // Prepare optional Bank STK + VietQR payment card for Sale invoices
    const qrTransferAmount = hasPartialDebt ? remainingDebt : (Number(order.total_amount) || 0);
    const qrData = !isPurchase
        ? await prepareBankQrExportData({
            includeBankQr,
            bankSettings,
            amount: qrTransferAmount,
            transferNote: buildDefaultVietQrNote({
                partner: partner || order?.partner || null,
                partnerName,
                orderId: order.display_id || order.id,
            }),
        })
        : null;
    const BANK_QR_H = qrData ? 132 : 0;

    // Layout metrics
    const W = 780;
    const PAD = 26;
    const INNER_W = W - PAD * 2;
    const HEADER_H = 78;
    const STRIP_COL_W = INNER_W / 4;

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');

    mCtx.font = `800 12.5px ${fontFamily}`;
    const partnerLines = wrapText(mCtx, partnerName, STRIP_COL_W - 28).slice(0, 2);
    const STRIP_H = Math.max(68, 28 + partnerLines.length * 16 + (partnerPhone ? 15 : 0) + 12);

    // Table column layout
    const colX = {
        idx: PAD + 18,
        name: PAD + 50,
        unit: PAD + 412,
        qty: PAD + 494,
        price: PAD + 602,
        total: PAD + INNER_W - 18
    };
    const nameMaxW = 326;
    const TABLE_HEADER_H = 38;

    mCtx.font = `800 12.5px ${fontFamily}`;
    const preparedRows = details.map((item, idx) => {
        const qty = item.quantity || 1;
        const unitPrice = item.price !== undefined ? item.price : (item.unit_price || 0);
        const lineTotal = qty * unitPrice;
        const name = item.product_name || item.product?.name || 'Sản phẩm';
        const unit = item.unit || item.product_unit || item.product?.unit || 'Cái';
        const lines = wrapText(mCtx, name, nameMaxW);
        const rowH = Math.max(43, lines.length * 17 + 20);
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

    let noteLines = [];
    let NOTE_H = 0;
    if (order.note && String(order.note).trim()) {
        mCtx.font = `italic 600 12px ${fontFamily}`;
        noteLines = wrapText(mCtx, `GHI CHÚ: ${order.note}`, INNER_W - 36);
        NOTE_H = noteLines.length * 18 + 24;
    }

    const SUMMARY_H = hasPartialDebt ? 98 : 86;
    const FOOTER_H = 26;
    const H =
        PAD +
        HEADER_H +
        14 +
        STRIP_H +
        14 +
        TABLE_H +
        (NOTE_H > 0 ? 12 + NOTE_H : 0) +
        14 +
        SUMMARY_H +
        (BANK_QR_H > 0 ? 12 + BANK_QR_H : 0) +
        12 +
        FOOTER_H +
        14;

    const MAX_CANVAS_PX = 14000;
    const SCALE = Math.min(2.5, Math.max(1.25, MAX_CANVAS_PX / H));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * SCALE);
    canvas.height = Math.round(H * SCALE);
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);

    // 1. Ambient Botanical Frosted Glass Backdrop
    drawGlassBackdrop(ctx, W, H, theme);

    // 2. Header Glass Card
    let curY = PAD;
    drawGlassCardSurface(ctx, PAD, curY, INNER_W, HEADER_H, 16, theme, { elevated: true });

    // Frosted icon tile
    const hIconY = curY + (HEADER_H - 44) / 2;
    drawRoundRect(ctx, PAD + 18, hIconY, 44, 44, 14);
    ctx.fillStyle = theme.primarySoft;
    ctx.fill();
    ctx.strokeStyle = theme.primaryBorder;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    drawDocumentIcon(ctx, PAD + 40, hIconY + 22, theme.primary);

    // Title
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.textMain;
    ctx.font = `900 16px ${fontFamily}`;
    const titleText = `${isPurchase ? 'CHI TIẾT ĐƠN NHẬP HÀNG' : 'CHI TIẾT HÓA ĐƠN'} #${order.display_id || order.id}`;
    ctx.fillText(titleText, PAD + 74, curY + 29);

    // Glass status pill next to title
    const titleW = ctx.measureText(titleText).width;
    const badgeLabel = isPurchase ? 'NHẬP HÀNG' : 'BÁN HÀNG';
    ctx.font = `800 9.5px ${fontFamily}`;
    const badgeW = ctx.measureText(badgeLabel).width + 18;
    const badgeX = PAD + 74 + titleW + 10;
    const badgeY = curY + 19;
    drawRoundRect(ctx, badgeX, badgeY, badgeW, 20, 10);
    ctx.fillStyle = theme.primarySoft;
    ctx.fill();
    ctx.strokeStyle = theme.primaryBorder;
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.fillStyle = theme.primary;
    ctx.textAlign = 'center';
    ctx.fillText(badgeLabel, badgeX + badgeW / 2, badgeY + 10.5);

    // Date subtitle
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 11px ${fontFamily}`;
    ctx.fillText(String(fullDateStr), PAD + 74, curY + 51);

    // Right subtle brand mark
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.textMuted;
    ctx.font = `800 11px ${fontFamily}`;
    ctx.fillText('LyangPOS', PAD + INNER_W - 18, curY + HEADER_H / 2);

    drawGlassCardBorder(ctx, PAD, curY, INNER_W, HEADER_H, 16, theme, { elevated: true });

    // 3. 4-Column Frosted Glass Metadata Strip
    curY += HEADER_H + 14;
    drawGlassCardSurface(ctx, PAD, curY, INNER_W, STRIP_H, 15, theme);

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
            ctx.moveTo(colLeft, curY + 14);
            ctx.lineTo(colLeft, curY + STRIP_H - 14);
            ctx.strokeStyle = theme.primaryLine;
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = theme.textFaint;
        ctx.font = `800 9px ${fontFamily}`;
        ctx.fillText(stripLabels[i], colLeft + 15, curY + 19);
    }

    // Col 1: Partner
    const c1x = PAD;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.textMain;
    ctx.font = `800 12.5px ${fontFamily}`;
    partnerLines.forEach((line, idx) => {
        ctx.fillText(line, c1x + 15, curY + 38 + idx * 16);
    });
    if (partnerPhone) {
        ctx.fillStyle = theme.textMuted;
        ctx.font = `600 10.5px ${fontFamily}`;
        ctx.fillText(partnerPhone, c1x + 15, curY + 38 + partnerLines.length * 16);
    }

    // Col 2: Time & Date
    const c2x = PAD + STRIP_COL_W;
    ctx.fillStyle = theme.textMain;
    ctx.font = `800 12.5px ${fontFamily}`;
    ctx.fillText(timeStr, c2x + 15, curY + 38);
    const timeW = ctx.measureText(timeStr).width;
    ctx.fillStyle = theme.textFaint;
    ctx.font = `600 10.5px ${fontFamily}`;
    ctx.fillText(dateStr, c2x + 15 + timeW + 6, curY + 38.5);

    // Col 3: Payment Method Glass Pill
    const c3x = PAD + 2 * STRIP_COL_W;
    ctx.font = `800 10px ${fontFamily}`;
    const pillTextW = ctx.measureText(pmLabel).width;
    const pillW = pillTextW + 20;
    const pillH = 22;
    const pillX = c3x + 15;
    const pillY = curY + 28;
    drawRoundRect(ctx, pillX, pillY, pillW, pillH, 11);
    ctx.fillStyle = pmColors.bg;
    ctx.fill();
    ctx.strokeStyle = pmColors.border;
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.fillStyle = pmColors.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pmLabel, pillX + pillW / 2, pillY + pillH / 2 + 0.5);

    // Col 4: Creator
    const c4x = PAD + 3 * STRIP_COL_W;
    drawUserIcon(ctx, c4x + 15, curY + 38, theme.primary);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.primary;
    ctx.font = `800 12px ${fontFamily}`;
    const creatorName = String(order.created_by || 'ADMIN').toUpperCase();
    const creatorFitted = wrapText(ctx, creatorName, STRIP_COL_W - 44)[0];
    ctx.fillText(creatorFitted, c4x + 30, curY + 38);

    drawGlassCardBorder(ctx, PAD, curY, INNER_W, STRIP_H, 15, theme);

    curY += STRIP_H + 14;

    // 4. Frosted Glass Items Table
    drawGlassCardSurface(ctx, PAD, curY, INNER_W, TABLE_H, 16, theme);

    ctx.save();
    drawRoundRect(ctx, PAD, curY, INNER_W, TABLE_H, 16);
    ctx.clip();

    // Translucent botanical header row
    ctx.fillStyle = theme.glassTableHead;
    ctx.fillRect(PAD, curY, INNER_W, TABLE_HEADER_H);

    const thMidY = curY + TABLE_HEADER_H / 2 + 0.5;
    ctx.fillStyle = theme.textMuted;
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

    ctx.beginPath();
    ctx.moveTo(PAD, curY + TABLE_HEADER_H);
    ctx.lineTo(PAD + INNER_W, curY + TABLE_HEADER_H);
    ctx.strokeStyle = theme.primaryLine;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Body rows
    let rowY = curY + TABLE_HEADER_H;
    preparedRows.forEach((row, idx) => {
        if (idx % 2 === 1) {
            ctx.fillStyle = theme.glassRowAlt;
            ctx.fillRect(PAD, rowY, INNER_W, row.rowH);
        }

        const midY = rowY + row.rowH / 2 + 0.5;

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = theme.textFaint;
        ctx.font = `700 10.5px ${fontFamily}`;
        ctx.fillText(String(row.idx), colX.idx, midY);

        ctx.fillStyle = theme.textMain;
        ctx.font = `800 12.5px ${fontFamily}`;
        const blockH = (row.lines.length - 1) * 17;
        const firstLineY = midY - blockH / 2;
        row.lines.forEach((line, lIdx) => {
            ctx.fillText(line, colX.name, firstLineY + lIdx * 17);
        });

        ctx.textAlign = 'center';
        ctx.fillStyle = theme.textMuted;
        ctx.font = `600 11.5px ${fontFamily}`;
        ctx.fillText(row.unit, colX.unit, midY);

        // Glass Qty Pill
        ctx.font = `900 11.5px ${fontFamily}`;
        const qtyTextW = ctx.measureText(row.qty).width;
        const qPillW = Math.max(28, qtyTextW + 14);
        const qPillH = 22;
        const qPillX = colX.qty - qPillW;
        const qPillY = midY - qPillH / 2 - 0.5;
        drawRoundRect(ctx, qPillX, qPillY, qPillW, qPillH, 8);
        ctx.fillStyle = theme.primarySoft;
        ctx.fill();
        ctx.strokeStyle = theme.primaryBorder;
        ctx.lineWidth = 0.75;
        ctx.stroke();
        ctx.fillStyle = theme.primary;
        ctx.textAlign = 'center';
        ctx.fillText(row.qty, qPillX + qPillW / 2, midY);

        ctx.textAlign = 'right';
        ctx.fillStyle = theme.textSecondary;
        ctx.font = `600 12px ${fontFamily}`;
        ctx.fillText(row.unitPriceStr, colX.price, midY);

        ctx.fillStyle = theme.textMain;
        ctx.font = `800 12.5px ${fontFamily}`;
        ctx.fillText(row.lineTotalStr, colX.total, midY);

        rowY += row.rowH;
        if (idx < preparedRows.length - 1) {
            ctx.beginPath();
            ctx.moveTo(PAD + 14, rowY);
            ctx.lineTo(PAD + INNER_W - 14, rowY);
            ctx.strokeStyle = colorToRgba(theme.primary, 0.075);
            ctx.lineWidth = 0.9;
            ctx.stroke();
        }
    });

    ctx.restore();

    drawGlassCardBorder(ctx, PAD, curY, INNER_W, TABLE_H, 16, theme);

    curY += TABLE_H;

    // 5. Optional Note Frosted Amber Card
    if (NOTE_H > 0) {
        curY += 12;
        drawRoundRect(ctx, PAD, curY, INNER_W, NOTE_H, 14);
        ctx.fillStyle = 'rgba(254, 243, 199, 0.55)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#92400e';
        ctx.font = `italic 600 12px ${fontFamily}`;
        noteLines.forEach((line, idx) => {
            ctx.fillText(line, PAD + 18, curY + 21 + idx * 18);
        });
        curY += NOTE_H;
    }

    // 6. Executive Frosted Glass Grand Total Hero Card
    curY += 14;
    drawGlassCardSurface(ctx, PAD, curY, INNER_W, SUMMARY_H, 18, theme, {
        elevated: true,
        tint: 'rgba(255, 255, 255, 0.84)',
    });

    // Left: Primary gradient icon tile + label + big grand total
    const iconBoxY = curY + (SUMMARY_H - 44) / 2;
    const iconGrad = ctx.createLinearGradient(PAD + 18, iconBoxY, PAD + 62, iconBoxY + 44);
    iconGrad.addColorStop(0, theme.primary);
    iconGrad.addColorStop(1, theme.leaf);
    drawRoundRect(ctx, PAD + 18, iconBoxY, 44, 44, 14);
    ctx.fillStyle = iconGrad;
    ctx.fill();
    drawCoinsIcon(ctx, PAD + 40, iconBoxY + 22, '#ffffff');

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.primary;
    ctx.font = `800 10px ${fontFamily}`;
    ctx.fillText(
        isPurchase ? 'TỔNG TIỀN NHẬP HÀNG' : 'TỔNG TIỀN THANH TOÁN',
        PAD + 76,
        curY + (hasPartialDebt ? 29 : 27)
    );

    ctx.fillStyle = theme.textMain;
    ctx.font = `900 26px ${fontFamily}`;
    ctx.fillText(formatCurrency(order.total_amount), PAD + 76, curY + (hasPartialDebt ? 60 : 56));

    // Right: Two sleek frosted glass pill badges
    const pillRowY = hasPartialDebt ? curY + 22 : curY + (SUMMARY_H - 26) / 2;
    const qtyBadgeText = `${formatNumber(totalQty)} món`;
    const itemsBadgeText = `${details.length} mặt hàng`;

    ctx.font = `900 11px ${fontFamily}`;
    const qtyBadgeW = ctx.measureText(qtyBadgeText).width + 22;
    const qtyBadgeX = PAD + INNER_W - 18 - qtyBadgeW;
    drawRoundRect(ctx, qtyBadgeX, pillRowY, qtyBadgeW, 26, 13);
    ctx.fillStyle = theme.primarySoft;
    ctx.fill();
    ctx.strokeStyle = theme.primaryBorder;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = theme.primary;
    ctx.textAlign = 'center';
    ctx.fillText(qtyBadgeText, qtyBadgeX + qtyBadgeW / 2, pillRowY + 13.5);

    ctx.font = `800 11px ${fontFamily}`;
    const itemsBadgeW = ctx.measureText(itemsBadgeText).width + 22;
    const itemsBadgeX = qtyBadgeX - 8 - itemsBadgeW;
    drawRoundRect(ctx, itemsBadgeX, pillRowY, itemsBadgeW, 26, 13);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
    ctx.strokeStyle = theme.primaryBorder;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.fillText(itemsBadgeText, itemsBadgeX + itemsBadgeW / 2, pillRowY + 13.5);

    if (hasPartialDebt) {
        const debtY = pillRowY + 44;
        ctx.textAlign = 'right';
        ctx.font = `800 11px ${fontFamily}`;
        const remText = formatCurrency(remainingDebt);
        ctx.fillStyle = '#e11d48';
        ctx.fillText(remText, PAD + INNER_W - 18, debtY);
        const remW = ctx.measureText(remText).width;

        ctx.font = `600 11px ${fontFamily}`;
        const midLabel = ' • Còn nợ ';
        ctx.fillStyle = theme.textMuted;
        ctx.fillText(midLabel, PAD + INNER_W - 18 - remW, debtY);
        const midW = ctx.measureText(midLabel).width;

        ctx.font = `800 11px ${fontFamily}`;
        const paidText = formatCurrency(amountPaid);
        ctx.fillStyle = theme.textMain;
        ctx.fillText(paidText, PAD + INNER_W - 18 - remW - midW, debtY);
        const paidW = ctx.measureText(paidText).width;

        ctx.font = `600 11px ${fontFamily}`;
        ctx.fillStyle = theme.textMuted;
        ctx.fillText('Đã trả ', PAD + INNER_W - 18 - remW - midW - paidW, debtY);
    }

    drawGlassCardBorder(ctx, PAD, curY, INNER_W, SUMMARY_H, 18, theme, { elevated: true });

    // 6.5 Optional Bank STK & VietQR Payment Card (bottom-right QR for instant Zalo transfer)
    curY += SUMMARY_H;
    if (BANK_QR_H > 0 && qrData) {
        curY += 12;
        drawBankQrPaymentCard(ctx, {
            x: PAD,
            y: curY,
            w: INNER_W,
            h: BANK_QR_H,
            theme,
            fontFamily,
            qrData,
            drawCardSurface: drawGlassCardSurface,
            drawCardBorder: drawGlassCardBorder,
        });
        curY += BANK_QR_H;
    }

    // 7. Subtle bottom footer
    curY += 12;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 10px ${fontFamily}`;
    ctx.fillText(
        `LyangPOS • ${isPurchase ? 'Phiếu nhập hàng' : 'Hóa đơn bán hàng'} #${order.display_id || order.id}`,
        W / 2,
        curY + FOOTER_H / 2
    );

    canvas._pdfMeta = {
        scale: SCALE,
        bg: theme.bgBase,
    };
    return canvas;
}

/**
 * Copy a pixel-perfect PNG of a Sale or Purchase order to clipboard (and open Zalo Desktop),
 * or download PNG as fallback.
 */
export async function copyOrderImageToClipboard(order, options = {}) {
    const canvas = await renderOrderCanvas(order, options);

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
 * Export a Sale or Purchase order as a crisp A4 PDF (with optional Bank STK & VietQR card).
 */
export async function exportOrderPdf(order, options = {}) {
    const canvas = await renderOrderCanvas(order, options);
    const { jsPDF } = await import('jspdf');
    const { saveOrOpenFile } = await import('../utils/downloadHelper');

    const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
    });

    const PAGE_W = 210;
    const PAGE_H = 297;
    const MARGIN = 8;
    const CONTENT_W = PAGE_W - MARGIN * 2;
    const CONTENT_H = PAGE_H - MARGIN * 2;

    const pxPerMm = canvas.width / CONTENT_W;
    const maxPageSlicePx = Math.floor(CONTENT_H * pxPerMm);
    const bgColor = canvas._pdfMeta?.bg || '#f3f5f1';

    let offsetY = 0;
    let pageIdx = 0;

    while (offsetY < canvas.height) {
        const nextY = Math.min(offsetY + maxPageSlicePx, canvas.height);
        const sliceH = Math.max(1, nextY - offsetY);

        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceH;
        const pctx = pageCanvas.getContext('2d');
        pctx.fillStyle = bgColor;
        pctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        pctx.drawImage(canvas, 0, offsetY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

        const imgData = pageCanvas.toDataURL('image/png');
        const renderedH = sliceH / pxPerMm;

        if (pageIdx > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', MARGIN, MARGIN, CONTENT_W, renderedH);

        offsetY = nextY;
        pageIdx += 1;
    }

    const type = options.orderType || order.type || 'Sale';
    const prefix = type === 'Purchase' ? 'phieu_nhap' : 'hoa_don';
    const safeId = String(order.display_id || order.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `${prefix}_${safeId}.pdf`;

    const pdfBlob = pdf.output('blob');
    await saveOrOpenFile(pdfBlob, fileName);
    return { ok: true, fileName };
}

/**
 * Render a pixel-perfect HiDPI Canvas 2D for Purchase Order Slip ("Phiếu đặt hàng nhà cung cấp")
 * with Botanical Frosted Glass aesthetic (no edge/top stripes).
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
    const theme = getExportGlassTheme();
    const shopName = String(settings.shop_name || 'CỬA HÀNG VẬT TƯ').toUpperCase();
    const shopAddress = settings.shop_address || '';
    const shopPhone = settings.shop_phone || '';
    const dateLabel = currentDateStr || formatDate(new Date(), 'DD/MM/YYYY HH:mm');

    const partnerName = String(partner ? partner.name : 'NHÀ CUNG CẤP').toUpperCase();
    const partnerPhone = partner?.phone || '';
    const partnerAddress = partner?.address || '';

    const totalQty = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const totalLines = cart.length;

    const W = 780;
    const PAD = 26;
    const INNER_W = W - PAD * 2;

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');

    mCtx.font = `600 11.5px ${fontFamily}`;
    const shopSubParts = [];
    if (shopAddress) shopSubParts.push(shopAddress);
    if (shopPhone) shopSubParts.push(`Hotline: ${shopPhone}`);
    const shopSubText = shopSubParts.join('  •  ');
    const shopSubLines = shopSubText ? wrapText(mCtx, shopSubText, INNER_W - 250) : [];
    const HEADER_CARD_H = Math.max(78, 38 + shopSubLines.length * 16 + 16);

    mCtx.font = `900 15.5px ${fontFamily}`;
    const partnerNameLines = wrapText(mCtx, partnerName, INNER_W - 230);
    const partnerContactParts = [];
    if (partnerPhone) partnerContactParts.push(`SĐT: ${partnerPhone}`);
    if (partnerAddress) partnerContactParts.push(`ĐC: ${partnerAddress}`);
    const partnerContactText = partnerContactParts.join('  •  ');
    mCtx.font = `600 11.5px ${fontFamily}`;
    const partnerContactLines = partnerContactText ? wrapText(mCtx, partnerContactText, INNER_W - 48) : [];
    const PARTNER_CARD_H = Math.max(
        74,
        30 + partnerNameLines.length * 20 + (partnerContactLines.length > 0 ? 4 + partnerContactLines.length * 16 : 0) + 14
    );

    let noteLines = [];
    let NOTE_H = 0;
    if (note && String(note).trim()) {
        mCtx.font = `italic 600 12px ${fontFamily}`;
        noteLines = wrapText(mCtx, `GHI CHÚ ĐẶT HÀNG: ${String(note).trim()}`, INNER_W - 36);
        NOTE_H = noteLines.length * 18 + 24;
    }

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
    const SUMMARY_H = 82;
    const FOOTER_H = 26;

    const H =
        PAD +
        HEADER_CARD_H +
        14 +
        PARTNER_CARD_H +
        (NOTE_H > 0 ? 12 + NOTE_H : 0) +
        14 +
        TABLE_H +
        14 +
        SUMMARY_H +
        12 +
        FOOTER_H +
        14;

    const MAX_CANVAS_PX = 14000;
    const SCALE = Math.min(2.5, Math.max(1.25, MAX_CANVAS_PX / H));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * SCALE);
    canvas.height = Math.round(H * SCALE);
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);

    // 1. Ambient Botanical Frosted Glass Backdrop
    drawGlassBackdrop(ctx, W, H, theme);

    let y = PAD;

    // 2. Shop Header Glass Card
    drawGlassCardSurface(ctx, PAD, y, INNER_W, HEADER_CARD_H, 16, theme, { elevated: true });

    const iconY = y + (HEADER_CARD_H - 44) / 2;
    drawRoundRect(ctx, PAD + 18, iconY, 44, 44, 14);
    ctx.fillStyle = theme.primarySoft;
    ctx.fill();
    ctx.strokeStyle = theme.primaryBorder;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    drawPackageIcon(ctx, PAD + 40, iconY + 22, theme.primary);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.textMain;
    ctx.font = `900 16px ${fontFamily}`;
    ctx.fillText(shopName, PAD + 74, y + 27);

    if (shopSubLines.length > 0) {
        ctx.fillStyle = theme.textMuted;
        ctx.font = `600 11.5px ${fontFamily}`;
        shopSubLines.forEach((line, i) => {
            ctx.fillText(line, PAD + 74, y + 48 + i * 16);
        });
    }

    // Right: PO Glass Pill + Date
    const poTag = 'PHIẾU ĐẶT HÀNG NCC';
    ctx.font = `800 10px ${fontFamily}`;
    const poTagW = ctx.measureText(poTag).width + 20;
    const poTagX = PAD + INNER_W - 18 - poTagW;
    const poTagY = y + 16;
    drawRoundRect(ctx, poTagX, poTagY, poTagW, 22, 11);
    ctx.fillStyle = theme.primarySoft;
    ctx.fill();
    ctx.strokeStyle = theme.primaryBorder;
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.fillStyle = theme.primary;
    ctx.textAlign = 'center';
    ctx.fillText(poTag, poTagX + poTagW / 2, poTagY + 11.5);

    ctx.textAlign = 'right';
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 11px ${fontFamily}`;
    ctx.fillText(`Ngày: ${dateLabel}`, PAD + INNER_W - 18, y + 52);

    drawGlassCardBorder(ctx, PAD, y, INNER_W, HEADER_CARD_H, 16, theme, { elevated: true });

    y += HEADER_CARD_H + 14;

    // 3. Supplier Info Glass Card (clean glowing dot, NO side stripe)
    drawGlassCardSurface(ctx, PAD, y, INNER_W, PARTNER_CARD_H, 15, theme);

    ctx.beginPath();
    ctx.arc(PAD + 22, y + 21, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = theme.primary;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.textFaint;
    ctx.font = `800 9.5px ${fontFamily}`;
    ctx.fillText('KÍNH GỬI NHÀ CUNG CẤP', PAD + 31, y + 21);

    ctx.textAlign = 'right';
    ctx.fillStyle = theme.textFaint;
    ctx.font = `italic 600 10.5px ${fontFamily}`;
    ctx.fillText('Đặt theo số lượng & quy cách', PAD + INNER_W - 18, y + 21);

    ctx.textAlign = 'left';
    ctx.fillStyle = theme.primary;
    ctx.font = `900 15.5px ${fontFamily}`;
    let pY = y + 42;
    partnerNameLines.forEach((line) => {
        ctx.fillText(line, PAD + 18, pY);
        pY += 20;
    });

    if (partnerContactLines.length > 0) {
        pY += 2;
        ctx.fillStyle = theme.textSecondary;
        ctx.font = `600 11.5px ${fontFamily}`;
        partnerContactLines.forEach((line) => {
            ctx.fillText(line, PAD + 18, pY);
            pY += 16;
        });
    }

    drawGlassCardBorder(ctx, PAD, y, INNER_W, PARTNER_CARD_H, 15, theme);

    y += PARTNER_CARD_H;

    // Optional Note Card
    if (NOTE_H > 0) {
        y += 12;
        drawRoundRect(ctx, PAD, y, INNER_W, NOTE_H, 14);
        ctx.fillStyle = 'rgba(254, 243, 199, 0.55)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#92400e';
        ctx.font = `italic 600 12px ${fontFamily}`;
        noteLines.forEach((line, idx) => {
            ctx.fillText(line, PAD + 18, y + 21 + idx * 18);
        });
        y += NOTE_H;
    }

    y += 14;

    // 4. Frosted Glass Products Table
    drawGlassCardSurface(ctx, PAD, y, INNER_W, TABLE_H, 16, theme);

    ctx.save();
    drawRoundRect(ctx, PAD, y, INNER_W, TABLE_H, 16);
    ctx.clip();

    ctx.fillStyle = theme.glassTableHead;
    ctx.fillRect(PAD, y, INNER_W, TH_H);

    const thMidY = y + TH_H / 2 + 0.5;
    ctx.textBaseline = 'middle';
    ctx.font = `800 9.5px ${fontFamily}`;
    ctx.fillStyle = theme.textMuted;
    ctx.textAlign = 'center';
    ctx.fillText('#', colStart.stt + cW.stt / 2, thMidY);
    ctx.textAlign = 'left';
    ctx.fillText('TÊN SẢN PHẨM / HOẠT CHẤT', colStart.name + 10, thMidY);
    ctx.textAlign = 'center';
    ctx.fillText('QUY CÁCH', colStart.spec + cW.spec / 2, thMidY);
    ctx.fillText('ĐVT', colStart.unit + cW.unit / 2, thMidY);
    ctx.fillText('SỐ LƯỢNG', colStart.qty + cW.qty / 2, thMidY);

    ctx.beginPath();
    ctx.moveTo(PAD, y + TH_H);
    ctx.lineTo(PAD + INNER_W, y + TH_H);
    ctx.strokeStyle = theme.primaryLine;
    ctx.lineWidth = 1;
    ctx.stroke();

    let rowY = y + TH_H;
    if (preparedRows.length === 0) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = theme.textFaint;
        ctx.font = `italic 500 12px ${fontFamily}`;
        ctx.fillText('Chưa có sản phẩm nào trong giỏ hàng', W / 2, rowY + bodyH / 2);
        rowY += bodyH;
    } else {
        preparedRows.forEach((row, idx) => {
            if (idx % 2 === 1) {
                ctx.fillStyle = theme.glassRowAlt;
                ctx.fillRect(PAD, rowY, INNER_W, row.rowH);
            }

            const midY = rowY + row.rowH / 2 + 0.5;

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = theme.textFaint;
            ctx.font = `700 11px ${fontFamily}`;
            ctx.fillText(row.stt, colStart.stt + cW.stt / 2, midY);

            const totalTextH = row.nameLines.length * 17 + (row.aiLines.length > 0 ? 3 + row.aiLines.length * 14 : 0);
            let textY = rowY + (row.rowH - totalTextH) / 2 + 8.5;
            ctx.textAlign = 'left';
            ctx.fillStyle = theme.textMain;
            ctx.font = `800 12.5px ${fontFamily}`;
            row.nameLines.forEach((line) => {
                ctx.fillText(line, colStart.name + 10, textY);
                textY += 17;
            });
            if (row.aiLines.length > 0) {
                textY += 2;
                ctx.fillStyle = theme.textMuted;
                ctx.font = `italic 500 11px ${fontFamily}`;
                row.aiLines.forEach((line) => {
                    ctx.fillText(line, colStart.name + 10, textY);
                    textY += 14;
                });
            }

            ctx.textAlign = 'center';
            ctx.fillStyle = row.specText === '—' ? '#cbd5e1' : theme.textSecondary;
            ctx.font = `600 11.5px ${fontFamily}`;
            ctx.fillText(row.specText, colStart.spec + cW.spec / 2, midY);

            // Glass Unit Pill
            ctx.font = `800 10.5px ${fontFamily}`;
            const uW = Math.min(cW.unit - 10, Math.max(36, ctx.measureText(row.unit).width + 14));
            const uH = 22;
            const uX = colStart.unit + (cW.unit - uW) / 2;
            const uY = midY - uH / 2 - 0.5;
            drawRoundRect(ctx, uX, uY, uW, uH, 8);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
            ctx.lineWidth = 0.8;
            ctx.stroke();
            ctx.fillStyle = '#334155';
            ctx.fillText(row.unit, colStart.unit + cW.unit / 2, midY);

            // Glass Qty Pill
            ctx.font = `900 14px ${fontFamily}`;
            const qW = Math.min(cW.qty - 12, Math.max(40, ctx.measureText(row.qty).width + 18));
            const qH = 26;
            const qX = colStart.qty + (cW.qty - qW) / 2;
            const qY = midY - qH / 2 - 0.5;
            drawRoundRect(ctx, qX, qY, qW, qH, 9);
            ctx.fillStyle = theme.primarySoft;
            ctx.fill();
            ctx.strokeStyle = theme.primaryBorder;
            ctx.lineWidth = 0.85;
            ctx.stroke();
            ctx.fillStyle = theme.primary;
            ctx.fillText(row.qty, colStart.qty + cW.qty / 2, midY);

            rowY += row.rowH;
            if (idx < preparedRows.length - 1) {
                ctx.beginPath();
                ctx.moveTo(PAD + 14, rowY);
                ctx.lineTo(PAD + INNER_W - 14, rowY);
                ctx.strokeStyle = colorToRgba(theme.primary, 0.075);
                ctx.lineWidth = 0.9;
                ctx.stroke();
            }
        });
    }

    ctx.restore();

    drawGlassCardBorder(ctx, PAD, y, INNER_W, TABLE_H, 16, theme);

    y += TABLE_H + 14;

    // 5. Executive Frosted Glass Summary Hero Card
    drawGlassCardSurface(ctx, PAD, y, INNER_W, SUMMARY_H, 18, theme, {
        elevated: true,
        tint: 'rgba(255, 255, 255, 0.84)',
    });

    const sumIconY = y + (SUMMARY_H - 44) / 2;
    const sumIconGrad = ctx.createLinearGradient(PAD + 18, sumIconY, PAD + 62, sumIconY + 44);
    sumIconGrad.addColorStop(0, theme.primary);
    sumIconGrad.addColorStop(1, theme.leaf);
    drawRoundRect(ctx, PAD + 18, sumIconY, 44, 44, 14);
    ctx.fillStyle = sumIconGrad;
    ctx.fill();
    drawPackageIcon(ctx, PAD + 40, sumIconY + 22, '#ffffff');

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.primary;
    ctx.font = `800 10px ${fontFamily}`;
    ctx.fillText('TỔNG CỘNG SỐ LƯỢNG ĐẶT HÀNG', PAD + 76, y + 28);

    ctx.fillStyle = '#334155';
    ctx.font = `800 13.5px ${fontFamily}`;
    ctx.fillText(`${totalLines} mặt hàng trong đơn đặt`, PAD + 76, y + 52);

    const unitBadge = 'SỐ LƯỢNG';
    ctx.font = `800 9.5px ${fontFamily}`;
    const unitBadgeW = ctx.measureText(unitBadge).width + 20;
    const unitBadgeX = PAD + INNER_W - 18 - unitBadgeW;
    const unitBadgeY = y + (SUMMARY_H - 24) / 2;
    drawRoundRect(ctx, unitBadgeX, unitBadgeY, unitBadgeW, 24, 12);
    ctx.fillStyle = theme.primarySoft;
    ctx.fill();
    ctx.strokeStyle = theme.primaryBorder;
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.fillStyle = theme.primary;
    ctx.textAlign = 'center';
    ctx.fillText(unitBadge, unitBadgeX + unitBadgeW / 2, unitBadgeY + 12.5);

    ctx.textAlign = 'right';
    ctx.fillStyle = theme.textMain;
    ctx.font = `900 26px ${fontFamily}`;
    ctx.fillText(formatNumber(totalQty), unitBadgeX - 12, y + SUMMARY_H / 2 + 1);

    drawGlassCardBorder(ctx, PAD, y, INNER_W, SUMMARY_H, 18, theme, { elevated: true });

    // 6. Subtle footer
    y += SUMMARY_H + 12;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 10px ${fontFamily}`;
    ctx.fillText(`LyangPOS • Phiếu đặt hàng nhà cung cấp • ${dateLabel}`, W / 2, y + FOOTER_H / 2);

    return canvas;
}
