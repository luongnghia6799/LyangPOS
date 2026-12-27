import { formatNumber, formatDebt } from './utils';
import { openZaloDesktop } from './copyOrderImage';
import { getAppPaletteById } from '../utils/appPalettes';
import { colorToRgba } from '../utils/chartTheme';
import { prepareBankQrExportData, drawBankQrPaymentCard } from './vietqr';

function getActiveAppFont() {
    try {
        const rootVar = window.getComputedStyle(document.documentElement).getPropertyValue('--app-global-font')?.trim();
        const bodyFont = window.getComputedStyle(document.body).fontFamily?.trim();
        if (bodyFont && bodyFont !== 'inherit') return bodyFont;
        if (rootVar) return rootVar;
    } catch {}
    return '"Be Vietnam Pro", "Segoe UI", system-ui, sans-serif';
}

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
        primarySoft: colorToRgba(primary, 0.08),
        primaryBorder: colorToRgba(primary, 0.16),
        primaryLine: colorToRgba(primary, 0.10),
        primaryShadow: colorToRgba(primary, 0.12),
        accentGlow: colorToRgba(accent, 0.14),
        leafGlow: colorToRgba(leaf, 0.11),
        glassBg: 'rgba(255, 255, 255, 0.78)',
        glassHeaderBand: 'rgba(246, 241, 230, 0.42)',
        glassTableHead: 'rgba(246, 241, 230, 0.62)',
        glassSubRowAlt: 'rgba(246, 241, 230, 0.24)',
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
 * Draw ambient Botanical Frosted Glass backdrop with soft organic radial glows.
 */
function drawGlassBackdrop(ctx, width, height, theme) {
    const baseGrad = ctx.createLinearGradient(0, 0, width, height);
    baseGrad.addColorStop(0, '#eef3ec');
    baseGrad.addColorStop(0.5, theme.bgBase);
    baseGrad.addColorStop(1, theme.bgWarm);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // Top-left botanical glow
    const orb1 = ctx.createRadialGradient(width * 0.08, 60, 10, width * 0.08, 60, 420);
    orb1.addColorStop(0, colorToRgba(theme.primary, 0.13));
    orb1.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, width, Math.min(height, 560));

    // Top-right warm accent glow
    const orb2 = ctx.createRadialGradient(width * 0.92, 140, 10, width * 0.92, 140, 380);
    orb2.addColorStop(0, colorToRgba(theme.accent, 0.18));
    orb2.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = orb2;
    ctx.fillRect(0, 0, width, Math.min(height, 600));

    // Periodic subtle ambient orbs down tall documents
    for (let oy = 520; oy < height; oy += 540) {
        const leftSide = ((Math.floor(oy / 540)) % 2 === 1);
        const cx = leftSide ? width * 0.14 : width * 0.86;
        const orb = ctx.createRadialGradient(cx, oy, 10, cx, oy, 360);
        orb.addColorStop(0, leftSide ? colorToRgba(theme.leaf, 0.10) : colorToRgba(theme.accent, 0.12));
        orb.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = orb;
        ctx.fillRect(0, Math.max(0, oy - 380), width, 760);
    }
}

/**
 * Draw a frosted glass card surface matching theme-glass.css (no side/top stripes):
 * - Soft diffused botanical shadow
 * - Translucent frosted white fill + subtle dual corner radial sheen
 * - Crisp top inner specular highlight + soft glass rim border
 */
function drawGlassCardSurface(ctx, x, y, w, h, r, theme, { elevated = false, tint = null } = {}) {
    // Soft diffused drop shadow
    ctx.save();
    drawRoundRect(ctx, x, y, w, h, r);
    ctx.shadowColor = elevated ? colorToRgba(theme.primary, 0.16) : theme.primaryShadow;
    ctx.shadowBlur = elevated ? 26 : 18;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = elevated ? 10 : 6;
    ctx.fillStyle = tint || theme.glassBg;
    ctx.fill();
    ctx.restore();

    // Inner clipped frosted sheen
    ctx.save();
    drawRoundRect(ctx, x, y, w, h, r);
    ctx.clip();

    // Corner 1: subtle primary mist at top-left
    const sheen1 = ctx.createRadialGradient(x, y, 0, x, y, Math.max(w, h) * 0.58);
    sheen1.addColorStop(0, colorToRgba(theme.primary, elevated ? 0.09 : 0.055));
    sheen1.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen1;
    ctx.fillRect(x, y, w, h);

    // Corner 2: subtle warm accent mist at bottom-right
    const sheen2 = ctx.createRadialGradient(x + w, y + h, 0, x + w, y + h, Math.max(w, h) * 0.55);
    sheen2.addColorStop(0, colorToRgba(theme.accent, elevated ? 0.12 : 0.08));
    sheen2.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen2;
    ctx.fillRect(x, y, w, h);

    // Specular top inner rim highlight (inset 0 1px 0 rgba(255,255,255,0.92))
    ctx.beginPath();
    ctx.moveTo(x + r, y + 1);
    ctx.lineTo(x + w - r, y + 1);
    ctx.strokeStyle = theme.glassInnerHighlight;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
}

function drawGlassCardBorder(ctx, x, y, w, h, r, theme, { elevated = false } = {}) {
    // Inner white crisp rim
    drawRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, Math.max(2, r - 0.75));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Outer soft botanical glass border
    drawRoundRect(ctx, x, y, w, h, r);
    ctx.strokeStyle = elevated ? colorToRgba(theme.primary, 0.22) : theme.primaryBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
}

function drawPill(ctx, x, y, text, { font, bg, color, border = null, padX = 8, h = 19, radius = 999 }) {
    ctx.font = font;
    const tw = ctx.measureText(text).width;
    const w = tw + padX * 2;
    drawRoundRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = bg;
    ctx.fill();
    if (border) {
        ctx.strokeStyle = border;
        ctx.lineWidth = 0.85;
        ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + padX, y + h / 2 + 0.5);
    return w;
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

const translateType = (type) => {
    if (!type) return '';
    const map = {
        order: 'Hóa đơn',
        voucher: 'Phiếu thu/chi',
        bank: 'Ngân hàng',
        system: 'Số dư đầu kỳ',
        purchase: 'Nhập hàng',
        sale: 'Bán hàng',
    };
    return map[String(type).toLowerCase()] || type;
};

const translateMethod = (method) => {
    if (!method) return '';
    const map = {
        debt: 'Ghi nợ',
        cash: 'Tiền mặt',
        bank: 'Chuyển khoản',
    };
    return map[String(method).toLowerCase()] || method;
};

const formatSignedVnd = (amount, sign) => {
    const num = Number(amount) || 0;
    if (num === 0) return '0 đ';
    return `${sign}${formatNumber(Math.abs(num))} đ`;
};

function buildRowBadges(row, mainDesc) {
    const badges = [];
    const refStr = row.ref_id ? `#${row.ref_id}` : '';
    if (refStr && !mainDesc.includes(String(row.ref_id))) {
        badges.push({ text: refStr, kind: 'ref' });
    }
    const typeLabel = translateType(row.type);
    if (typeLabel) {
        badges.push({ text: typeLabel, kind: 'type' });
    }
    const methodLabel = translateMethod(row.payment_method);
    if (methodLabel) {
        badges.push({
            text: methodLabel,
            kind: String(row.payment_method || '').toLowerCase() === 'debt' ? 'debt' : 'method',
        });
    }
    return badges;
}

/**
 * Render the Partner Profile transaction ledger onto a crisp HiDPI Canvas 2D
 * with Botanical Frosted Glass aesthetic (ascending chronological order: oldest -> newest).
 */
export async function renderPartnerLedgerCanvas({
    partner,
    ledger = [],
    summary = {},
    currentBalance = 0,
    filterLabel = 'Toàn bộ lịch sử',
    includeDetails = false,
    includeBankQr = null,
    bankSettings = null,
}) {
    if (!partner) throw new Error('Chưa chọn đối tác');

    if (document.fonts && document.fonts.ready) {
        try {
            await document.fonts.ready;
        } catch {}
    }

    const fontFamily = getActiveAppFont();
    const theme = getExportGlassTheme();
    const WIDTH = 920;
    const PAD = 28;
    const INNER_W = WIDTH - PAD * 2; // 864px

    const scratch = document.createElement('canvas');
    const mctx = scratch.getContext('2d');

    const orderedLedger = [...ledger].reverse();

    // Layout constants
    const HEADER_H = 98;
    const KPI_H = 76;
    const SECTION_TITLE_H = 30;
    const CARD_GAP = 12;
    const EMPTY_H = 86;
    const GRAND_TOTAL_H = 66;
    const FOOTER_NOTE_H = 32;

    // Product sub-table column layout inside each glass detail card
    const prodCol = {
        sttW: 36,
        qtyW: 102,
        priceW: 120,
        totalW: 132,
        padL: 18,
        padR: 18,
    };
    const prodNameMaxW = INNER_W - prodCol.padL - prodCol.padR - prodCol.sttW - prodCol.qtyW - prodCol.priceW - prodCol.totalW - 18;

    // Compact table column widths (used when includeDetails = false)
    const cW = {
        date: 112,
        desc: 344,
        inc: 130,
        dec: 130,
        bal: 148,
    };
    const colX = {
        date: PAD,
        desc: PAD + cW.date,
        inc: PAD + cW.date + cW.desc,
        dec: PAD + cW.date + cW.desc + cW.inc,
        bal: PAD + cW.date + cW.desc + cW.inc + cW.dec,
    };

    const preparedRows = orderedLedger.map((row, idx) => {
        const d = row.date ? new Date(row.date) : null;
        const dateStr = d ? d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '--/--/----';
        const timeStr = d ? d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';

        const mainDesc = (row.desc && row.desc.trim())
            ? row.desc.trim()
            : (row.decrease > 0 ? 'Thanh toán công nợ' : row.increase > 0 ? 'Ghi nhận công nợ' : translateType(row.type));

        const badges = buildRowBadges(row, mainDesc);

        const incVal = Number(row.increase) || 0;
        const decVal = Number(row.decrease) || 0;

        if (includeDetails) {
            const rightMetricW = (incVal > 0 && decVal > 0) ? 430 : 326;
            const leftDescMaxW = INNER_W - 18 - rightMetricW - 24;
            mctx.font = `800 13.5px ${fontFamily}`;
            const descLines = wrapText(mctx, mainDesc, leftDescMaxW);
            const cardHeaderH = Math.max(64, 35 + descLines.length * 18 + 12);

            let detailRows = [];
            let detailSectionH = 0;
            if (Array.isArray(row.details) && row.details.length > 0) {
                mctx.font = `600 12px ${fontFamily}`;
                detailRows = row.details.map((item, itemIdx) => {
                    const name = item.product_name || 'Sản phẩm';
                    const qtyUnit = `${item.quantity ?? 0} ${item.unit || ''}`.trim();
                    const unitPrice = `${formatNumber(item.unit_price || 0)} đ`;
                    const totalPrice = `${formatNumber(item.total_price || 0)} đ`;
                    const nameLines = wrapText(mctx, name, prodNameMaxW);
                    const rowH = Math.max(29, nameLines.length * 16 + 13);
                    return {
                        stt: String(itemIdx + 1),
                        nameLines,
                        qtyUnit,
                        unitPrice,
                        totalPrice,
                        h: rowH,
                    };
                });
                const subTheadH = 27;
                detailSectionH = subTheadH + detailRows.reduce((s, dr) => s + dr.h, 0) + 4;
            }

            return {
                index: idx + 1,
                row,
                dateStr,
                timeStr,
                mainDesc,
                descLines,
                badges,
                cardHeaderH,
                detailRows,
                detailSectionH,
                totalH: cardHeaderH + detailSectionH,
            };
        } else {
            mctx.font = `700 13px ${fontFamily}`;
            const descLines = wrapText(mctx, mainDesc, cW.desc - 24);
            const rowH = Math.max(54, 14 + descLines.length * 17 + 26);

            return {
                index: idx + 1,
                row,
                dateStr,
                timeStr,
                mainDesc,
                descLines,
                badges,
                totalH: rowH,
            };
        }
    });

    // Compute exact total height and smart PDF page break points
    const breakPoints = [];
    const subBreakPoints = [];
    let calcY = PAD + HEADER_H + 14;
    breakPoints.push(calcY - 7);
    calcY += KPI_H + 18;
    breakPoints.push(calcY - 9);
    calcY += SECTION_TITLE_H;

    const THEAD_H = 38;
    if (preparedRows.length === 0) {
        calcY += EMPTY_H;
    } else if (includeDetails) {
        preparedRows.forEach((item, idx) => {
            if (idx > 0) {
                breakPoints.push(calcY - CARD_GAP / 2);
            }
            if (item.detailRows && item.detailRows.length > 0) {
                let subY = calcY + item.cardHeaderH + 27;
                item.detailRows.forEach((dr) => {
                    subY += dr.h;
                    subBreakPoints.push(subY);
                });
            }
            calcY += item.totalH + (idx < preparedRows.length - 1 ? CARD_GAP : 0);
        });
        calcY += 14;
        breakPoints.push(calcY - 7);
        calcY += GRAND_TOTAL_H;
    } else {
        calcY += THEAD_H;
        preparedRows.forEach((item, idx) => {
            if (idx > 0) {
                breakPoints.push(calcY);
            }
            calcY += item.totalH;
        });
        breakPoints.push(calcY);
        calcY += GRAND_TOTAL_H;
    }

    const isSupplier = String(partner.type || '').toLowerCase() === 'supplier';
    const closingBalForQr = Math.max(0, Number(summary.closingBalance ?? currentBalance ?? 0));
    const qrData = !isSupplier
        ? await prepareBankQrExportData({
            includeBankQr,
            bankSettings,
            amount: closingBalForQr,
            transferNote: `TT CONG NO ${partner.name || ''}`,
        })
        : null;
    const BANK_QR_H = qrData ? 132 : 0;

    if (BANK_QR_H > 0) {
        calcY += 14;
        breakPoints.push(calcY - 7);
        calcY += BANK_QR_H;
    }

    const TOTAL_H = calcY + FOOTER_NOTE_H + PAD;

    const MAX_CANVAS_PX = 14000;
    const SCALE = Math.min(2, Math.max(1, MAX_CANVAS_PX / TOTAL_H));

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(WIDTH * SCALE);
    canvas.height = Math.round(TOTAL_H * SCALE);
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);

    // 1. Ambient Botanical Frosted Glass Backdrop
    drawGlassBackdrop(ctx, WIDTH, TOTAL_H, theme);

    // 2. Header Glass Card
    let y = PAD;
    drawGlassCardSurface(ctx, PAD, y, INNER_W, HEADER_H, 16, theme, { elevated: true });

    drawPill(
        ctx,
        PAD + 20,
        y + 14,
        includeDetails ? 'SỔ CHI TIẾT GIAO DỊCH  •  KÈM HÀNG HÓA' : 'SỔ CHI TIẾT GIAO DỊCH & CÔNG NỢ',
        {
            font: `800 9.5px ${fontFamily}`,
            bg: theme.primarySoft,
            color: theme.primary,
            border: theme.primaryBorder,
            padX: 10,
            h: 21,
            radius: 999,
        }
    );

    const partnerName = String(partner.name || 'ĐỐI TÁC').toUpperCase();
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.textMain;
    ctx.font = `900 20px ${fontFamily}`;
    ctx.fillText(partnerName, PAD + 20, y + 42);

    const contactParts = [];
    if (partner.phone) contactParts.push(`SĐT: ${partner.phone}`);
    if (partner.address) contactParts.push(`ĐC: ${partner.address}`);
    const contactText = contactParts.join('   •   ') || `Mã đối tác: #${partner.id}`;
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 11.5px ${fontFamily}`;
    ctx.fillText(contactText.slice(0, 84), PAD + 20, y + 70);

    // Right metadata
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.primary;
    ctx.font = `800 11.5px ${fontFamily}`;
    ctx.fillText(`Kỳ xem: ${filterLabel}`, PAD + INNER_W - 20, y + 19);

    const nowStr = new Date().toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
    ctx.fillStyle = theme.textFaint;
    ctx.font = `600 11px ${fontFamily}`;
    ctx.fillText(`Xuất lúc: ${nowStr}`, PAD + INNER_W - 20, y + 40);

    ctx.fillStyle = theme.textMuted;
    ctx.font = `800 11px ${fontFamily}`;
    ctx.fillText('LyangPOS', PAD + INNER_W - 20, y + 69);

    drawGlassCardBorder(ctx, PAD, y, INNER_W, HEADER_H, 16, theme, { elevated: true });

    y += HEADER_H + 14;

    // 3. 4-Card Frosted Glass KPI Strip (no side stripes!)
    const kpiGap = 11;
    const kpiW = (INNER_W - kpiGap * 3) / 4;
    const balVal = Number(currentBalance) || 0;
    const totalInc = Number(summary.totalIncrease) || 0;
    const totalDec = Number(summary.totalDecrease) || 0;

    const kpis = [
        {
            label: 'DƯ NỢ HIỆN TẠI',
            value: balVal === 0 ? '0 đ' : `${formatDebt(balVal)} đ`,
            sub: balVal > 0 ? 'Khách đang nợ' : balVal < 0 ? 'Trả thừa / Nợ NCC' : 'Đã hết nợ',
            color: balVal > 0 ? '#1d4ed8' : balVal < 0 ? '#be123c' : '#047857',
            dot: balVal > 0 ? '#3b82f6' : balVal < 0 ? '#f43f5e' : '#10b981',
        },
        {
            label: 'GHI NỢ TRONG KỲ (+)',
            value: formatSignedVnd(totalInc, '+'),
            sub: `${summary.orderCount || 0} hóa đơn`,
            color: totalInc > 0 ? '#1d4ed8' : '#64748b',
            dot: '#3b82f6',
        },
        {
            label: 'ĐÃ THANH TOÁN (-)',
            value: formatSignedVnd(totalDec, '-'),
            sub: `${summary.paymentCount || 0} lần thu/trả`,
            color: totalDec > 0 ? '#047857' : '#64748b',
            dot: '#10b981',
        },
        {
            label: 'TỔNG GIAO DỊCH',
            value: `${ledger.length} giao dịch`,
            sub: includeDetails ? 'Chế độ kèm hàng hóa' : 'Chế độ tóm tắt',
            color: theme.textMain,
            dot: theme.primary,
        },
    ];

    kpis.forEach((k, i) => {
        const kx = PAD + i * (kpiW + kpiGap);
        drawGlassCardSurface(ctx, kx, y, kpiW, KPI_H, 14, theme);

        // Soft glowing status dot next to label (clean glass aesthetic, no stripe)
        ctx.beginPath();
        ctx.arc(kx + 18, y + 17.5, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = k.dot;
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = theme.textMuted;
        ctx.font = `800 9.5px ${fontFamily}`;
        ctx.fillText(k.label, kx + 27, y + 12.5);

        ctx.fillStyle = k.color;
        ctx.font = `900 16px ${fontFamily}`;
        ctx.fillText(k.value, kx + 15, y + 30);

        ctx.fillStyle = theme.textFaint;
        ctx.font = `600 10px ${fontFamily}`;
        ctx.fillText(k.sub, kx + 15, y + 53);

        drawGlassCardBorder(ctx, kx, y, kpiW, KPI_H, 14, theme);
    });

    y += KPI_H + 18;

    // 4. Section Title Header (clean frosted style)
    ctx.beginPath();
    ctx.arc(PAD + 6, y + 12, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = theme.primary;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.textMain;
    ctx.font = `900 12px ${fontFamily}`;
    ctx.fillText('CHI TIẾT GIAO DỊCH', PAD + 16, y + 12);

    ctx.textAlign = 'right';
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 10.5px ${fontFamily}`;
    ctx.fillText('Thứ tự: Cũ → Mới', PAD + INNER_W - 4, y + 12);

    y += SECTION_TITLE_H;

    // 5. Transaction Details Body
    if (preparedRows.length === 0) {
        drawGlassCardSurface(ctx, PAD, y, INNER_W, EMPTY_H, 15, theme);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = theme.textMuted;
        ctx.font = `700 13px ${fontFamily}`;
        ctx.fillText('Không có giao dịch nào trong phạm vi lọc này', PAD + INNER_W / 2, y + EMPTY_H / 2);
        drawGlassCardBorder(ctx, PAD, y, INNER_W, EMPTY_H, 15, theme);
        y += EMPTY_H;
    } else if (includeDetails) {
        // ============================================================
        // LAYOUT A: FROSTED GLASS TRANSACTION CARDS + PRODUCT SUB-TABLE
        // ============================================================
        preparedRows.forEach((item, idx) => {
            const {
                index,
                row,
                dateStr,
                timeStr,
                descLines,
                badges,
                cardHeaderH,
                detailRows,
                totalH,
            } = item;
            const hasDetails = detailRows.length > 0;
            const incVal = Number(row.increase) || 0;
            const decVal = Number(row.decrease) || 0;
            const rBal = Number(row.running_balance) || 0;

            drawGlassCardSurface(ctx, PAD, y, INNER_W, totalH, 15, theme);

            ctx.save();
            drawRoundRect(ctx, PAD, y, INNER_W, totalH, 15);
            ctx.clip();

            // Subtle frosted header band tint when card contains items
            if (hasDetails) {
                ctx.fillStyle = theme.glassHeaderBand;
                ctx.fillRect(PAD, y, INNER_W, cardHeaderH);
            }

            // --- Card Header Left: Index Pill + Date/Time + Glass Badges + Description ---
            let bx = PAD + 18;
            const topMetaY = y + 12;

            const idxText = String(index).padStart(2, '0');
            bx += drawPill(ctx, bx, topMetaY, idxText, {
                font: `800 10px ${fontFamily}`,
                bg: 'rgba(255, 255, 255, 0.82)',
                color: theme.primary,
                border: theme.primaryBorder,
                padX: 7,
                h: 20,
                radius: 999,
            }) + 8;

            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#1e293b';
            ctx.font = `800 11.5px ${fontFamily}`;
            ctx.fillText(dateStr, bx, topMetaY + 10.5);
            bx += ctx.measureText(dateStr).width + 6;

            if (timeStr) {
                ctx.fillStyle = theme.textFaint;
                ctx.font = `600 11px ${fontFamily}`;
                ctx.fillText(timeStr, bx, topMetaY + 10.5);
                bx += ctx.measureText(timeStr).width + 10;
            } else {
                bx += 4;
            }

            badges.forEach((b) => {
                let style = { bg: 'rgba(255, 255, 255, 0.72)', color: '#475569', border: 'rgba(148, 163, 184, 0.28)' };
                if (b.kind === 'debt') {
                    style = { bg: 'rgba(239, 246, 255, 0.85)', color: '#1d4ed8', border: 'rgba(59, 130, 246, 0.24)' };
                } else if (b.kind === 'method') {
                    style = { bg: 'rgba(236, 253, 245, 0.85)', color: '#047857', border: 'rgba(16, 185, 129, 0.25)' };
                } else if (b.kind === 'ref') {
                    style = { bg: theme.primarySoft, color: theme.primary, border: theme.primaryBorder };
                }
                bx += drawPill(ctx, bx, topMetaY, b.text, {
                    font: `700 9.5px ${fontFamily}`,
                    bg: style.bg,
                    color: style.color,
                    border: style.border,
                    padX: 8,
                    h: 20,
                    radius: 999,
                }) + 6;
            });

            // Main Transaction Title
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillStyle = theme.textMain;
            ctx.font = `800 13.5px ${fontFamily}`;
            descLines.forEach((line, li) => {
                ctx.fillText(line, PAD + 18, y + 38 + li * 18);
            });

            // --- Card Header Right: Clearly Labeled Amount + Frosted Running Balance Pill ---
            const balBoxW = 152;
            const balBoxH = 44;
            const balBoxX = PAD + INNER_W - 16 - balBoxW;
            const balBoxY = y + Math.round((cardHeaderH - balBoxH) / 2);

            drawRoundRect(ctx, balBoxX, balBoxY, balBoxW, balBoxH, 10);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.76)';
            ctx.fill();
            ctx.strokeStyle = theme.primaryBorder;
            ctx.lineWidth = 0.9;
            ctx.stroke();

            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.fillStyle = theme.textMuted;
            ctx.font = `800 8.5px ${fontFamily}`;
            ctx.fillText('DƯ NỢ SAU GD', balBoxX + balBoxW - 11, balBoxY + 7);

            ctx.fillStyle = rBal > 0 ? '#1d4ed8' : rBal < 0 ? '#be123c' : '#047857';
            ctx.font = `900 13px ${fontFamily}`;
            ctx.fillText(`${formatNumber(rBal)} đ`, balBoxX + balBoxW - 11, balBoxY + 21);

            let amountRightX = balBoxX - 16;
            const amountTopY = balBoxY + 6;

            if (decVal > 0) {
                ctx.textAlign = 'right';
                ctx.textBaseline = 'top';
                ctx.fillStyle = '#059669';
                ctx.font = `800 8.5px ${fontFamily}`;
                ctx.fillText('THANH TOÁN (-)', amountRightX, amountTopY);

                ctx.fillStyle = '#047857';
                ctx.font = `900 14px ${fontFamily}`;
                ctx.fillText(`-${formatNumber(decVal)} đ`, amountRightX, amountTopY + 14);
                amountRightX -= 132;
            }

            if (incVal > 0) {
                ctx.textAlign = 'right';
                ctx.textBaseline = 'top';
                ctx.fillStyle = '#2563eb';
                ctx.font = `800 8.5px ${fontFamily}`;
                ctx.fillText('GHI NỢ (+)', amountRightX, amountTopY);

                ctx.fillStyle = '#1d4ed8';
                ctx.font = `900 14px ${fontFamily}`;
                ctx.fillText(`+${formatNumber(incVal)} đ`, amountRightX, amountTopY + 14);
            }

            // --- Dedicated Frosted Product Sub-Table ---
            if (hasDetails) {
                let dy = y + cardHeaderH;

                ctx.beginPath();
                ctx.moveTo(PAD, dy);
                ctx.lineTo(PAD + INNER_W, dy);
                ctx.strokeStyle = theme.primaryLine;
                ctx.lineWidth = 1;
                ctx.stroke();

                const subTheadH = 27;
                ctx.fillStyle = theme.glassTableHead;
                ctx.fillRect(PAD, dy, INNER_W, subTheadH);

                const pX = {
                    stt: PAD + prodCol.padL,
                    name: PAD + prodCol.padL + prodCol.sttW,
                    qtyRight: PAD + INNER_W - prodCol.padR - prodCol.totalW - prodCol.priceW - 10,
                    priceRight: PAD + INNER_W - prodCol.padR - prodCol.totalW - 6,
                    totalRight: PAD + INNER_W - prodCol.padR,
                };

                const thMid = dy + subTheadH / 2 + 0.5;
                ctx.textBaseline = 'middle';
                ctx.font = `800 9px ${fontFamily}`;
                ctx.fillStyle = theme.textMuted;

                ctx.textAlign = 'left';
                ctx.fillText('STT', pX.stt, thMid);
                ctx.fillText(`TÊN HÀNG HÓA (${detailRows.length} MẶT HÀNG)`, pX.name, thMid);

                ctx.textAlign = 'right';
                ctx.fillText('SL', pX.qtyRight, thMid);
                ctx.fillText('ĐƠN GIÁ', pX.priceRight, thMid);
                ctx.fillText('THÀNH TIỀN', pX.totalRight, thMid);

                dy += subTheadH;

                ctx.beginPath();
                ctx.moveTo(PAD, dy);
                ctx.lineTo(PAD + INNER_W, dy);
                ctx.strokeStyle = theme.primaryLine;
                ctx.lineWidth = 0.8;
                ctx.stroke();

                detailRows.forEach((dr, dIdx) => {
                    if (dIdx % 2 === 1) {
                        ctx.fillStyle = theme.glassSubRowAlt;
                        ctx.fillRect(PAD, dy, INNER_W, dr.h);
                    }

                    const textTop = dy + 7.5;
                    ctx.textBaseline = 'top';

                    ctx.textAlign = 'left';
                    ctx.fillStyle = theme.textFaint;
                    ctx.font = `700 11px ${fontFamily}`;
                    ctx.fillText(dr.stt, pX.stt + 2, textTop);

                    ctx.fillStyle = '#1e293b';
                    ctx.font = `600 12px ${fontFamily}`;
                    dr.nameLines.forEach((nl, nli) => {
                        ctx.fillText(nl, pX.name, textTop + nli * 16);
                    });

                    ctx.textAlign = 'right';
                    ctx.fillStyle = '#334155';
                    ctx.font = `700 11.5px ${fontFamily}`;
                    ctx.fillText(dr.qtyUnit, pX.qtyRight, textTop);

                    ctx.fillStyle = theme.textMuted;
                    ctx.font = `600 11.5px ${fontFamily}`;
                    ctx.fillText(dr.unitPrice, pX.priceRight, textTop);

                    ctx.fillStyle = theme.textMain;
                    ctx.font = `800 12px ${fontFamily}`;
                    ctx.fillText(dr.totalPrice, pX.totalRight, textTop);

                    dy += dr.h;

                    if (dIdx < detailRows.length - 1) {
                        ctx.beginPath();
                        ctx.moveTo(PAD + prodCol.padL, dy);
                        ctx.lineTo(PAD + INNER_W - prodCol.padR, dy);
                        ctx.strokeStyle = colorToRgba(theme.primary, 0.07);
                        ctx.lineWidth = 0.8;
                        ctx.stroke();
                    }
                });
            }

            ctx.restore();

            drawGlassCardBorder(ctx, PAD, y, INNER_W, totalH, 15, theme);

            y += totalH + (idx < preparedRows.length - 1 ? CARD_GAP : 0);
        });

        y += 14;

        // Executive Frosted Glass Grand Total Card
        drawGlassGrandTotalBar(ctx, PAD, y, INNER_W, GRAND_TOTAL_H, {
            fontFamily,
            theme,
            ledgerCount: ledger.length,
            filterLabel,
            totalInc,
            totalDec,
            closingBal: Number(summary.closingBalance ?? currentBalance ?? 0),
        });
        y += GRAND_TOTAL_H;
    } else {
        // ============================================================
        // LAYOUT B: FROSTED GLASS COMPACT LEDGER TABLE (SUMMARY MODE)
        // ============================================================
        const bodyH = preparedRows.reduce((s, r) => s + r.totalH, 0);
        const TABLE_H = THEAD_H + bodyH + GRAND_TOTAL_H;

        drawGlassCardSurface(ctx, PAD, y, INNER_W, TABLE_H, 15, theme);

        ctx.save();
        drawRoundRect(ctx, PAD, y, INNER_W, TABLE_H, 15);
        ctx.clip();

        // Translucent Table Header
        ctx.fillStyle = theme.glassTableHead;
        ctx.fillRect(PAD, y, INNER_W, THEAD_H);

        ctx.textBaseline = 'middle';
        const thMidY = y + THEAD_H / 2 + 0.5;
        ctx.font = `800 10px ${fontFamily}`;

        ctx.textAlign = 'left';
        ctx.fillStyle = theme.textSecondary;
        ctx.fillText('NGÀY / GIỜ', colX.date + 18, thMidY);
        ctx.fillText('NỘI DUNG GIAO DỊCH', colX.desc + 10, thMidY);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#1d4ed8';
        ctx.fillText('GHI NỢ (+)', colX.inc + cW.inc - 10, thMidY);
        ctx.fillStyle = '#047857';
        ctx.fillText('THANH TOÁN (-)', colX.dec + cW.dec - 10, thMidY);
        ctx.fillStyle = '#334155';
        ctx.fillText('DƯ NỢ SAU GD', colX.bal + cW.bal - 16, thMidY);

        let rowY = y + THEAD_H;
        ctx.beginPath();
        ctx.moveTo(PAD, rowY);
        ctx.lineTo(PAD + INNER_W, rowY);
        ctx.strokeStyle = theme.primaryLine;
        ctx.lineWidth = 1;
        ctx.stroke();

        preparedRows.forEach((item, idx) => {
            const { row, dateStr, timeStr, descLines, badges, totalH } = item;

            if (idx % 2 === 1) {
                ctx.fillStyle = theme.glassSubRowAlt;
                ctx.fillRect(PAD, rowY, INNER_W, totalH);
            }

            // Date & Time
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillStyle = '#1e293b';
            ctx.font = `800 12px ${fontFamily}`;
            ctx.fillText(dateStr, colX.date + 18, rowY + 12);

            ctx.fillStyle = theme.textFaint;
            ctx.font = `600 10.5px ${fontFamily}`;
            ctx.fillText(timeStr, colX.date + 18, rowY + 29);

            // Description + Pill Badges
            ctx.fillStyle = theme.textMain;
            ctx.font = `700 13px ${fontFamily}`;
            descLines.forEach((line, li) => {
                ctx.fillText(line, colX.desc + 10, rowY + 10 + li * 17);
            });

            let bx = colX.desc + 10;
            const badgeY = rowY + 12 + descLines.length * 17;
            badges.forEach((b) => {
                let style = { bg: 'rgba(255, 255, 255, 0.72)', color: '#475569', border: 'rgba(148, 163, 184, 0.28)' };
                if (b.kind === 'debt') {
                    style = { bg: 'rgba(239, 246, 255, 0.85)', color: '#1d4ed8', border: 'rgba(59, 130, 246, 0.24)' };
                } else if (b.kind === 'method') {
                    style = { bg: 'rgba(236, 253, 245, 0.85)', color: '#047857', border: 'rgba(16, 185, 129, 0.25)' };
                } else if (b.kind === 'ref') {
                    style = { bg: theme.primarySoft, color: theme.primary, border: theme.primaryBorder };
                }
                bx += drawPill(ctx, bx, badgeY, b.text, {
                    font: `700 9px ${fontFamily}`,
                    bg: style.bg,
                    color: style.color,
                    border: style.border,
                    padX: 7,
                    h: 17,
                    radius: 999,
                }) + 5;
            });

            // Numeric Columns
            const numMidY = rowY + totalH / 2;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';

            if (row.increase > 0) {
                ctx.fillStyle = '#1d4ed8';
                ctx.font = `800 12.5px ${fontFamily}`;
                ctx.fillText(`+${formatNumber(row.increase)} đ`, colX.inc + cW.inc - 10, numMidY);
            } else {
                ctx.fillStyle = '#cbd5e1';
                ctx.font = `600 12px ${fontFamily}`;
                ctx.fillText('—', colX.inc + cW.inc - 10, numMidY);
            }

            if (row.decrease > 0) {
                ctx.fillStyle = '#047857';
                ctx.font = `800 12.5px ${fontFamily}`;
                ctx.fillText(`-${formatNumber(row.decrease)} đ`, colX.dec + cW.dec - 10, numMidY);
            } else {
                ctx.fillStyle = '#cbd5e1';
                ctx.font = `600 12px ${fontFamily}`;
                ctx.fillText('—', colX.dec + cW.dec - 10, numMidY);
            }

            const rBal = Number(row.running_balance) || 0;
            ctx.fillStyle = rBal > 0 ? '#1d4ed8' : rBal < 0 ? '#be123c' : '#047857';
            ctx.font = `800 12.5px ${fontFamily}`;
            ctx.fillText(`${formatNumber(rBal)} đ`, colX.bal + cW.bal - 16, numMidY);

            rowY += totalH;

            if (idx < preparedRows.length - 1) {
                ctx.beginPath();
                ctx.moveTo(PAD + 14, rowY);
                ctx.lineTo(PAD + INNER_W - 14, rowY);
                ctx.strokeStyle = colorToRgba(theme.primary, 0.08);
                ctx.lineWidth = 0.9;
                ctx.stroke();
            }
        });

        drawGlassGrandTotalBar(ctx, PAD, rowY, INNER_W, GRAND_TOTAL_H, {
            fontFamily,
            theme,
            ledgerCount: ledger.length,
            filterLabel,
            totalInc,
            totalDec,
            closingBal: Number(summary.closingBalance ?? currentBalance ?? 0),
            isEmbedded: true,
        });

        ctx.restore();

        drawGlassCardBorder(ctx, PAD, y, INNER_W, TABLE_H, 15, theme);

        y += TABLE_H;
    }

    // 5.5 Optional Bank STK & VietQR Payment Card (right-corner QR for instant Zalo transfer)
    if (BANK_QR_H > 0 && qrData) {
        y += 14;
        drawBankQrPaymentCard(ctx, {
            x: PAD,
            y,
            w: INNER_W,
            h: BANK_QR_H,
            theme,
            fontFamily,
            qrData,
            drawCardSurface: drawGlassCardSurface,
            drawCardBorder: drawGlassCardBorder,
        });
        y += BANK_QR_H;
    }

    // 6. Bottom Subtle Footer Note
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 10.5px ${fontFamily}`;
    ctx.fillText(
        `Đối soát công nợ • ${partnerName} • ${ledger.length} giao dịch • LyangPOS`,
        WIDTH / 2,
        y + FOOTER_NOTE_H / 2 + 5
    );

    canvas._pdfMeta = {
        scale: SCALE,
        bg: theme.bgBase,
        breakPoints,
        subBreakPoints,
    };

    return canvas;
}

function drawGlassGrandTotalBar(ctx, x, y, w, h, {
    fontFamily,
    theme,
    ledgerCount,
    filterLabel,
    totalInc,
    totalDec,
    closingBal,
    isEmbedded = false,
}) {
    if (isEmbedded) {
        ctx.fillStyle = 'rgba(246, 241, 230, 0.68)';
        ctx.fillRect(x, y, w, h);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + w, y);
        ctx.strokeStyle = theme.primaryBorder;
        ctx.lineWidth = 1.2;
        ctx.stroke();
    } else {
        drawGlassCardSurface(ctx, x, y, w, h, 15, theme, {
            elevated: true,
            tint: 'rgba(255, 255, 255, 0.82)',
        });
    }

    // Left title
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = theme.primary;
    ctx.font = `900 12px ${fontFamily}`;
    ctx.fillText('TỔNG PHÁT SINH KỲ ĐANG XEM', x + 20, y + 16);

    const subText = `${ledgerCount} giao dịch  •  ${filterLabel}`;
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 10.5px ${fontFamily}`;
    ctx.fillText(subText.length > 48 ? `${subText.slice(0, 47)}…` : subText, x + 20, y + 36);

    // Right 3 structured summary columns
    const balPillW = 162;
    const balPillH = 44;
    const balPillX = x + w - 16 - balPillW;
    const balPillY = y + Math.round((h - balPillH) / 2);

    drawRoundRect(ctx, balPillX, balPillY, balPillW, balPillH, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.fill();
    ctx.strokeStyle = theme.primaryBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = theme.textMuted;
    ctx.font = `800 8.5px ${fontFamily}`;
    ctx.fillText('DƯ NỢ CUỐI KỲ', balPillX + balPillW - 11, balPillY + 7);

    ctx.fillStyle = closingBal > 0 ? '#1d4ed8' : closingBal < 0 ? '#be123c' : '#047857';
    ctx.font = `900 14px ${fontFamily}`;
    ctx.fillText(`${formatNumber(closingBal)} đ`, balPillX + balPillW - 11, balPillY + 21);

    const decRightX = balPillX - 18;
    ctx.fillStyle = '#059669';
    ctx.font = `800 8.5px ${fontFamily}`;
    ctx.fillText('TỔNG THANH TOÁN (-)', decRightX, balPillY + 7);

    ctx.fillStyle = totalDec > 0 ? '#047857' : theme.textMuted;
    ctx.font = `900 13.5px ${fontFamily}`;
    ctx.fillText(formatSignedVnd(totalDec, '-'), decRightX, balPillY + 21);

    const incRightX = decRightX - 142;
    ctx.fillStyle = '#2563eb';
    ctx.font = `800 8.5px ${fontFamily}`;
    ctx.fillText('TỔNG GHI NỢ (+)', incRightX, balPillY + 7);

    ctx.fillStyle = totalInc > 0 ? '#1d4ed8' : theme.textMuted;
    ctx.font = `900 13.5px ${fontFamily}`;
    ctx.fillText(formatSignedVnd(totalInc, '+'), incRightX, balPillY + 21);

    if (!isEmbedded) {
        drawGlassCardBorder(ctx, x, y, w, h, 15, theme, { elevated: true });
    }
}

/**
 * Render Partner Profile transaction ledger as a crisp HiDPI PNG and copy to clipboard.
 */
export async function copyPartnerLedgerImageToClipboard(params) {
    const canvas = await renderPartnerLedgerCanvas(params);
    const { partner } = params;

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Không tạo được ảnh PNG');

    if (navigator.clipboard && window.ClipboardItem) {
        try {
            await navigator.clipboard.write([
                new window.ClipboardItem({ 'image/png': blob }),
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
    a.download = `so_giao_dich_${(partner?.name || 'doi_tac').replace(/\s+/g, '_')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, mode: 'download' };
}

/**
 * Export Partner Profile transaction ledger as a multi-page A4 PDF (ascending date order)
 * with crisp Vietnamese typography and smart card/row-aware page breaks.
 */
export async function exportPartnerLedgerPdf(params) {
    const canvas = await renderPartnerLedgerCanvas(params);
    const { partner, includeDetails = false } = params;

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
    const CONTENT_W = PAGE_W - MARGIN * 2; // 194mm
    const CONTENT_H = PAGE_H - MARGIN * 2; // 281mm

    const pxPerMm = canvas.width / CONTENT_W;
    const maxPageSlicePx = Math.floor(CONTENT_H * pxPerMm);

    const meta = canvas._pdfMeta || {};
    const scale = meta.scale || 1;
    const bgColor = meta.bg || '#f3f5f1';
    const primaryBreaks = (meta.breakPoints || []).map((bp) => Math.round(bp * scale)).sort((a, b) => a - b);
    const secondaryBreaks = (meta.subBreakPoints || []).map((bp) => Math.round(bp * scale)).sort((a, b) => a - b);

    const pickNextCut = (startY) => {
        const hardEnd = Math.min(startY + maxPageSlicePx, canvas.height);
        if (hardEnd >= canvas.height) return canvas.height;

        const minY = startY + Math.floor(maxPageSlicePx * 0.35);
        let best = -1;
        for (const bp of primaryBreaks) {
            if (bp >= minY && bp <= hardEnd) best = bp;
        }
        if (best > startY) return best;

        for (const bp of secondaryBreaks) {
            if (bp >= minY && bp <= hardEnd) best = bp;
        }
        if (best > startY) return best;

        return hardEnd;
    };

    let offsetY = 0;
    let pageIdx = 0;

    while (offsetY < canvas.height) {
        const nextY = pickNextCut(offsetY);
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

    const safeName = (partner?.name || 'doi_tac').trim().replace(/\s+/g, '_');
    const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = includeDetails ? 'chi_tiet' : 'tom_tat';
    const fileName = `so_cong_no_${safeName}_${suffix}_${dateTag}.pdf`;

    const pdfBlob = pdf.output('blob');
    await saveOrOpenFile(pdfBlob, fileName);
    return { ok: true, fileName };
}
