import { formatCurrency, formatDate, formatNumber, normalizeUOM } from './utils';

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
            // Break overly long single word if needed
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

function drawDocumentIcon(ctx, cx, cy, color = '#8b6f47') {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const x = cx - 8;
    const y = cy - 9.5;
    // Page outline with folded corner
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

    // Folded corner
    ctx.beginPath();
    ctx.moveTo(x + 10.5, y);
    ctx.lineTo(x + 10.5, y + 5.5);
    ctx.lineTo(x + 16, y + 5.5);
    ctx.stroke();

    // Text lines inside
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

function drawUserIcon(ctx, x, cy, color = '#059669') {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(x + 5.5, cy - 2.6, 2.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 5.5, cy + 5.2, 4.4, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
}

/**
 * Render a pixel-perfect, customer-safe PNG of an order directly on HiDPI Canvas 2D
 * using the app's exact loaded font (zero html2canvas text-drop, zero outer border).
 */
export async function copyOrderImageToClipboard(order, { partner = null, orderType = null } = {}) {
    if (!order) throw new Error('Không có dữ liệu hóa đơn');

    if (document.fonts && document.fonts.ready) {
        try {
            await document.fonts.ready;
        } catch {}
    }

    const fontFamily = getActiveAppFont();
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
            ? { bg: 'rgba(244,63,94,0.12)', text: '#e11d48', border: 'rgba(244,63,94,0.32)' }
            : order.payment_method === 'Transfer'
                ? { bg: 'rgba(59,130,246,0.12)', text: '#2563eb', border: 'rgba(59,130,246,0.32)' }
                : { bg: 'rgba(16,185,129,0.12)', text: '#059669', border: 'rgba(16,185,129,0.32)' };

    const details = Array.isArray(order.details) ? order.details : [];
    const totalQty = details.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);

    // Layout metrics
    const W = 760;
    const PAD = 24;
    const INNER_W = W - PAD * 2;
    const HEADER_H = 74;
    const CARDS_GAP = 10;
    const CARD_W = (INNER_W - CARDS_GAP * 3) / 4;

    // Measure dynamic heights using a scratch canvas
    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');

    // Measure partner name lines inside card 1
    mCtx.font = `800 12.5px ${fontFamily}`;
    const partnerLines = wrapText(mCtx, partnerName, CARD_W - 24).slice(0, 2);
    const CARDS_H = Math.max(78, 34 + partnerLines.length * 16 + (partnerPhone ? 16 : 0) + 12);

    // Table column layout
    const colX = {
        idx: PAD + 14,
        name: PAD + 48,
        unit: PAD + 402,     // center
        qty: PAD + 486,      // right
        price: PAD + 592,    // right
        total: PAD + INNER_W - 14 // right
    };
    const nameMaxW = 320;
    const TABLE_HEADER_H = 38;

    mCtx.font = `800 12.5px ${fontFamily}`;
    const preparedRows = details.map((item, idx) => {
        const qty = item.quantity || 1;
        const unitPrice = item.price !== undefined ? item.price : (item.unit_price || 0);
        const lineTotal = qty * unitPrice;
        const name = item.product_name || item.product?.name || 'Sản phẩm';
        const unit = item.unit || item.product_unit || item.product?.unit || 'Cái';
        const lines = wrapText(mCtx, name, nameMaxW);
        const rowH = Math.max(42, lines.length * 17 + 22);
        return {
            idx: idx + 1,
            lines,
            unit,
            qty: String(qty),
            unitPriceStr: formatCurrency(unitPrice),
            lineTotalStr: formatCurrency(lineTotal),
            rowH
        };
    });

    const tableBodyH = preparedRows.reduce((sum, r) => sum + r.rowH, 0) || 44;
    const TABLE_H = TABLE_HEADER_H + tableBodyH;

    // Optional note height
    let noteLines = [];
    let NOTE_H = 0;
    if (order.note && String(order.note).trim()) {
        mCtx.font = `italic 600 12px ${fontFamily}`;
        noteLines = wrapText(mCtx, `GHI CHÚ: ${order.note}`, INNER_W - 28);
        NOTE_H = noteLines.length * 18 + 22;
    }

    const SUMMARY_H = 82;
    const H =
        HEADER_H +
        20 + // top body gap
        CARDS_H +
        16 + // gap before table
        TABLE_H +
        (NOTE_H > 0 ? 14 + NOTE_H : 0) +
        16 + // gap before summary
        SUMMARY_H +
        24; // bottom pad

    // Create actual HiDPI canvas
    const SCALE = 2.5;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * SCALE);
    canvas.height = Math.round(H * SCALE);
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);

    // 1. Full-bleed background (no outer border / square corners)
    ctx.fillStyle = '#fbf9f4';
    ctx.fillRect(0, 0, W, H);

    // 2. Header
    // Icon box
    drawRoundRect(ctx, PAD, 17, 40, 40, 14);
    ctx.fillStyle = 'rgba(139,111,71,0.10)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(139,111,71,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    drawDocumentIcon(ctx, PAD + 20, 37, '#8b6f47');

    // Header Title & Date
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2d5016';
    ctx.font = `900 16px ${fontFamily}`;
    const titleText = `${isPurchase ? 'CHI TIẾT ĐƠN NHẬP HÀNG' : 'CHI TIẾT HÓA ĐƠN'} #${order.display_id || order.id}`;
    ctx.fillText(titleText, PAD + 52, 30);

    ctx.fillStyle = 'rgba(139,111,71,0.75)';
    ctx.font = `700 10.5px ${fontFamily}`;
    ctx.fillText(String(fullDateStr).toUpperCase(), PAD + 52, 48);

    // Header bottom divider
    ctx.beginPath();
    ctx.moveTo(0, HEADER_H);
    ctx.lineTo(W, HEADER_H);
    ctx.strokeStyle = 'rgba(139,111,71,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 3. Four Info Cards
    let curY = HEADER_H + 20;
    const cardLabels = [
        isPurchase ? 'NHÀ CUNG CẤP' : 'KHÁCH HÀNG',
        'THỜI GIAN LẬP',
        'PHƯƠNG THỨC',
        'NGƯỜI TẠO'
    ];

    for (let i = 0; i < 4; i++) {
        const cx = PAD + i * (CARD_W + CARDS_GAP);
        drawRoundRect(ctx, cx, curY, CARD_W, CARDS_H, 16);
        ctx.fillStyle = 'rgba(0,0,0,0.022)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(139,111,71,0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(139,111,71,0.75)';
        ctx.font = `800 9.5px ${fontFamily}`;
        ctx.fillText(cardLabels[i], cx + 13, curY + 20);
    }

    // Card 1: Partner
    const c1x = PAD;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0f172a';
    ctx.font = `800 12.5px ${fontFamily}`;
    partnerLines.forEach((line, idx) => {
        ctx.fillText(line, c1x + 13, curY + 41 + idx * 16);
    });
    if (partnerPhone) {
        ctx.fillStyle = '#64748b';
        ctx.font = `700 10.5px ${fontFamily}`;
        ctx.fillText(partnerPhone, c1x + 13, curY + 41 + partnerLines.length * 16);
    }

    // Card 2: Time & Date
    const c2x = PAD + (CARD_W + CARDS_GAP);
    ctx.fillStyle = '#0f172a';
    ctx.font = `800 12.5px ${fontFamily}`;
    ctx.fillText(timeStr, c2x + 13, curY + 41);
    ctx.fillStyle = '#64748b';
    ctx.font = `700 10.5px ${fontFamily}`;
    ctx.fillText(dateStr, c2x + 13, curY + 58);

    // Card 3: Payment Method Pill (perfectly centered!)
    const c3x = PAD + 2 * (CARD_W + CARDS_GAP);
    ctx.font = `800 10px ${fontFamily}`;
    const pillTextW = ctx.measureText(pmLabel).width;
    const pillW = pillTextW + 20;
    const pillH = 22;
    const pillX = c3x + 13;
    const pillY = curY + 34;
    drawRoundRect(ctx, pillX, pillY, pillW, pillH, 8);
    ctx.fillStyle = pmColors.bg;
    ctx.fill();
    ctx.strokeStyle = pmColors.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pmColors.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pmLabel, pillX + pillW / 2, pillY + pillH / 2 + 0.5);

    // Card 4: Creator
    const c4x = PAD + 3 * (CARD_W + CARDS_GAP);
    drawUserIcon(ctx, c4x + 13, curY + 41, '#059669');
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#059669';
    ctx.font = `800 12.5px ${fontFamily}`;
    ctx.fillText(String(order.created_by || 'ADMIN').toUpperCase(), c4x + 28, curY + 41);

    curY += CARDS_H + 16;

    // 4. Items Table
    ctx.save();
    drawRoundRect(ctx, PAD, curY, INNER_W, TABLE_H, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();

    // Table header bg
    ctx.fillStyle = 'rgba(139,111,71,0.065)';
    ctx.fillRect(PAD, curY, INNER_W, TABLE_HEADER_H);

    // Table header labels
    const thMidY = curY + TABLE_HEADER_H / 2 + 0.5;
    ctx.fillStyle = '#8b6f47';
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

    // Header bottom line
    ctx.beginPath();
    ctx.moveTo(PAD, curY + TABLE_HEADER_H);
    ctx.lineTo(PAD + INNER_W, curY + TABLE_HEADER_H);
    ctx.strokeStyle = 'rgba(139,111,71,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Body rows
    let rowY = curY + TABLE_HEADER_H;
    preparedRows.forEach((row, idx) => {
        const midY = rowY + row.rowH / 2 + 0.5;

        // #
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#94a3b8';
        ctx.font = `700 11px ${fontFamily}`;
        ctx.fillText(String(row.idx), colX.idx, midY);

        // Product name (1 or more lines centered vertically)
        ctx.fillStyle = '#0f172a';
        ctx.font = `800 12.5px ${fontFamily}`;
        const blockH = (row.lines.length - 1) * 17;
        const firstLineY = midY - blockH / 2;
        row.lines.forEach((line, lIdx) => {
            ctx.fillText(line, colX.name, firstLineY + lIdx * 17);
        });

        // Unit
        ctx.textAlign = 'center';
        ctx.fillStyle = '#475569';
        ctx.font = `700 11.5px ${fontFamily}`;
        ctx.fillText(row.unit, colX.unit, midY);

        // Qty
        ctx.textAlign = 'right';
        ctx.fillStyle = '#2d5016';
        ctx.font = `800 12.5px ${fontFamily}`;
        ctx.fillText(row.qty, colX.qty, midY);

        // Unit price
        ctx.fillStyle = '#334155';
        ctx.font = `700 12.5px ${fontFamily}`;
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
            ctx.strokeStyle = 'rgba(139,111,71,0.12)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    });

    ctx.restore();

    // Table outer border
    drawRoundRect(ctx, PAD, curY, INNER_W, TABLE_H, 16);
    ctx.strokeStyle = 'rgba(139,111,71,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    curY += TABLE_H;

    // 5. Optional Note
    if (NOTE_H > 0) {
        curY += 14;
        drawRoundRect(ctx, PAD, curY, INNER_W, NOTE_H, 14);
        ctx.fillStyle = 'rgba(245,158,11,0.10)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(245,158,11,0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#b45309';
        ctx.font = `italic 600 12px ${fontFamily}`;
        noteLines.forEach((line, idx) => {
            ctx.fillText(line, PAD + 14, curY + 20 + idx * 18);
        });
        curY += NOTE_H;
    }

    // 6. Total Summary Box
    curY += 16;
    drawRoundRect(ctx, PAD, curY, INNER_W, SUMMARY_H, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.022)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(139,111,71,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Left: Total amount
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8b6f47';
    ctx.font = `800 10px ${fontFamily}`;
    ctx.fillText(
        isPurchase ? 'TỔNG TIỀN NHẬP HÀNG' : 'TỔNG TIỀN THANH TOÁN',
        PAD + 20,
        curY + 25
    );

    ctx.fillStyle = '#0f172a';
    ctx.font = `900 24px ${fontFamily}`;
    ctx.fillText(formatCurrency(order.total_amount), PAD + 20, curY + 54);

    // Right: Total items & quantity
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(139,111,71,0.75)';
    ctx.font = `800 10px ${fontFamily}`;
    ctx.fillText('TỔNG SỐ LƯỢNG', PAD + INNER_W - 20, curY + 26);

    const qtySuffix = ` (${totalQty} món)`;
    const itemsText = `${details.length} mặt hàng`;
    ctx.font = `700 13.5px ${fontFamily}`;
    const suffixW = ctx.measureText(qtySuffix).width;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(qtySuffix, PAD + INNER_W - 20, curY + 51);

    ctx.fillStyle = '#334155';
    ctx.font = `800 13.5px ${fontFamily}`;
    ctx.fillText(itemsText, PAD + INNER_W - 20 - suffixW, curY + 51);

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
 * using the app's exact loaded font (zero html2canvas text-drop, zero outer border).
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
    const shopName = String(settings.shop_name || 'CỬA HÀNG VẬT TƯ').toUpperCase();
    const shopAddress = settings.shop_address || '';
    const shopPhone = settings.shop_phone || '';
    const dateLabel = currentDateStr || formatDate(new Date(), 'DD/MM/YYYY HH:mm');

    const partnerName = String(partner ? partner.name : 'Nhà cung cấp').toUpperCase();
    const partnerPhone = partner?.phone || '';
    const partnerAddress = partner?.address || '';

    const totalQty = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const totalLines = cart.length;

    // Layout metrics
    const W = 720;
    const PAD_X = 30;
    const PAD_Y = 26;
    const INNER_W = W - PAD_X * 2;

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');

    // Measure shop header height
    mCtx.font = `600 12px ${fontFamily}`;
    const addrLines = shopAddress ? wrapText(mCtx, shopAddress, INNER_W - 180) : [];
    const headerContentH = 24 + (addrLines.length * 16) + (shopPhone ? 17 : 0);
    const HEADER_H = Math.max(46, headerContentH) + 14;

    // Title section
    const TITLE_H = 56;

    // Info box rows
    const LABEL_W = 122;
    const VALUE_W = INNER_W - 32 - LABEL_W;
    const infoRows = [];
    mCtx.font = `800 13.5px ${fontFamily}`;
    infoRows.push({
        label: 'Kính gửi NCC:',
        lines: wrapText(mCtx, partnerName, VALUE_W),
        color: '#064e3b',
        font: `800 13.5px ${fontFamily}`,
        lineH: 18
    });
    if (partnerPhone) {
        mCtx.font = `600 12px ${fontFamily}`;
        infoRows.push({
            label: 'Số điện thoại:',
            lines: [partnerPhone],
            color: '#1e293b',
            font: `600 12px ${fontFamily}`,
            lineH: 17
        });
    }
    if (partnerAddress) {
        mCtx.font = `500 12px ${fontFamily}`;
        infoRows.push({
            label: 'Địa chỉ:',
            lines: wrapText(mCtx, partnerAddress, VALUE_W),
            color: '#1e293b',
            font: `500 12px ${fontFamily}`,
            lineH: 17
        });
    }
    if (note && String(note).trim()) {
        mCtx.font = `italic 700 12px ${fontFamily}`;
        infoRows.push({
            label: 'Ghi chú đặt hàng:',
            lines: wrapText(mCtx, String(note).trim(), VALUE_W),
            color: '#78350f',
            font: `italic 700 12px ${fontFamily}`,
            lineH: 17,
            hasTopDivider: true
        });
    }

    const INFO_BOX_H = infoRows.reduce((sum, r) => sum + r.lines.length * r.lineH + (r.hasTopDivider ? 12 : 6), 24);

    // Table columns: STT (44), Name (auto), Spec (125), Unit (64), Qty (88)
    const cW = { stt: 44, spec: 128, unit: 66, qty: 92 };
    cW.name = INNER_W - cW.stt - cW.spec - cW.unit - cW.qty;
    const colStart = {
        stt: PAD_X,
        name: PAD_X + cW.stt,
        spec: PAD_X + cW.stt + cW.name,
        unit: PAD_X + cW.stt + cW.name + cW.spec,
        qty: PAD_X + cW.stt + cW.name + cW.spec + cW.unit
    };

    const TH_H = 40;
    const TFOOT_H = 44;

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
            mCtx.font = `italic 400 11px ${fontFamily}`;
            aiLines = wrapText(mCtx, item.active_ingredient, cW.name - 20);
        }

        const contentH = nameLines.length * 17 + (aiLines.length > 0 ? 3 + aiLines.length * 14 : 0);
        const rowH = Math.max(42, contentH + 20);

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
    const TABLE_H = TH_H + bodyH + TFOOT_H;

    const H = PAD_Y + HEADER_H + 10 + TITLE_H + 12 + INFO_BOX_H + 16 + TABLE_H + PAD_Y;

    const SCALE = 2.5;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * SCALE);
    canvas.height = Math.round(H * SCALE);
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);

    // 1. Clean full-bleed white background (no outer border/square corners)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    let y = PAD_Y;

    // 2. Shop Header
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 18px ${fontFamily}`;
    ctx.fillText(shopName, PAD_X, y + 12);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#475569';
    ctx.font = `700 11.5px ${fontFamily}`;
    ctx.fillText(`Ngày: ${dateLabel}`, PAD_X + INNER_W, y + 12);

    let subY = y + 30;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = `500 12px ${fontFamily}`;
    addrLines.forEach((line) => {
        ctx.fillText(line, PAD_X, subY);
        subY += 16;
    });
    if (shopPhone) {
        ctx.font = `600 12px ${fontFamily}`;
        ctx.fillText(`Hotline: ${shopPhone}`, PAD_X, subY);
    }

    y += HEADER_H;
    ctx.beginPath();
    ctx.moveTo(PAD_X, y);
    ctx.lineTo(PAD_X + INNER_W, y);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3. Title
    y += 10;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#065f46';
    ctx.font = `900 20px ${fontFamily}`;
    ctx.fillText('PHIẾU ĐẶT HÀNG NHÀ CUNG CẤP', W / 2, y + 20);

    ctx.fillStyle = '#64748b';
    ctx.font = `italic 600 11.5px ${fontFamily}`;
    ctx.fillText('(Gửi đơn đặt sản phẩm theo số lượng và quy cách)', W / 2, y + 42);

    y += TITLE_H + 12;

    // 4. Partner & Note Info Box
    drawRoundRect(ctx, PAD_X, y, INNER_W, INFO_BOX_H, 12);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.stroke();

    let infoY = y + 14;
    infoRows.forEach((row) => {
        if (row.hasTopDivider) {
            ctx.beginPath();
            ctx.moveTo(PAD_X + 16, infoY - 2);
            ctx.lineTo(PAD_X + INNER_W - 16, infoY - 2);
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 1;
            ctx.stroke();
            infoY += 6;
        }
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#475569';
        ctx.font = `700 12px ${fontFamily}`;
        ctx.fillText(row.label, PAD_X + 16, infoY + row.lineH / 2);

        ctx.fillStyle = row.color;
        ctx.font = row.font;
        row.lines.forEach((line, idx) => {
            ctx.fillText(line, PAD_X + 16 + LABEL_W, infoY + row.lineH / 2 + idx * row.lineH);
        });

        infoY += row.lines.length * row.lineH + 6;
    });

    y += INFO_BOX_H + 16;

    // 5. Products Table
    ctx.save();
    drawRoundRect(ctx, PAD_X, y, INNER_W, TABLE_H, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();

    // Header row background (uniform across all columns)
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(PAD_X, y, INNER_W, TH_H);

    // Header labels
    const thMidY = y + TH_H / 2 + 0.5;
    ctx.textBaseline = 'middle';
    ctx.font = `800 11px ${fontFamily}`;
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText('STT', colStart.stt + cW.stt / 2, thMidY);
    ctx.textAlign = 'left';
    ctx.fillText('TÊN SẢN PHẨM / HOẠT CHẤT', colStart.name + 10, thMidY);
    ctx.textAlign = 'center';
    ctx.fillText('QUY CÁCH', colStart.spec + cW.spec / 2, thMidY);
    ctx.fillText('ĐVT', colStart.unit + cW.unit / 2, thMidY);
    ctx.fillText('SỐ LƯỢNG', colStart.qty + cW.qty / 2, thMidY);

    // Header bottom border
    ctx.beginPath();
    ctx.moveTo(PAD_X, y + TH_H);
    ctx.lineTo(PAD_X + INNER_W, y + TH_H);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Vertical column dividers in header + body
    const vCols = [colStart.name, colStart.spec, colStart.unit, colStart.qty];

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
            const midY = rowY + row.rowH / 2 + 0.5;

            // STT
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#475569';
            ctx.font = `700 12px ${fontFamily}`;
            ctx.fillText(row.stt, colStart.stt + cW.stt / 2, midY);

            // Product name + active ingredient centered vertically as a block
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
                ctx.font = `italic 400 11px ${fontFamily}`;
                row.aiLines.forEach((line) => {
                    ctx.fillText(line, colStart.name + 10, textY);
                    textY += 14;
                });
            }

            // Spec
            ctx.textAlign = 'center';
            ctx.fillStyle = '#334155';
            ctx.font = `600 11.5px ${fontFamily}`;
            ctx.fillText(row.specText, colStart.spec + cW.spec / 2, midY);

            // Unit
            ctx.fillStyle = '#1e293b';
            ctx.font = `800 11.5px ${fontFamily}`;
            ctx.fillText(row.unit, colStart.unit + cW.unit / 2, midY);

            // Qty
            ctx.fillStyle = '#047857';
            ctx.font = `900 15px ${fontFamily}`;
            ctx.fillText(row.qty, colStart.qty + cW.qty / 2, midY);

            rowY += row.rowH;
            if (idx < preparedRows.length - 1) {
                ctx.beginPath();
                ctx.moveTo(PAD_X, rowY);
                ctx.lineTo(PAD_X + INNER_W, rowY);
                ctx.strokeStyle = '#e2e8f0';
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        });
    }

    // Subtle vertical dividers across header & body
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    vCols.forEach((vx) => {
        ctx.beginPath();
        ctx.moveTo(vx, y);
        ctx.lineTo(vx, rowY);
        ctx.stroke();
    });

    // Footer row (uniform background across all columns)
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(PAD_X, rowY, INNER_W, TFOOT_H);

    // Footer top border
    ctx.beginPath();
    ctx.moveTo(PAD_X, rowY);
    ctx.lineTo(PAD_X + INNER_W, rowY);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Vertical divider before total qty
    ctx.beginPath();
    ctx.moveTo(colStart.qty, rowY);
    ctx.lineTo(colStart.qty, rowY + TFOOT_H);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();

    const tfMidY = rowY + TFOOT_H / 2 + 0.5;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 12px ${fontFamily}`;
    ctx.fillText(`TỔNG CỘNG SỐ LƯỢNG (${totalLines} mặt hàng):`, colStart.qty - 14, tfMidY);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 16px ${fontFamily}`;
    ctx.fillText(formatNumber(totalQty), colStart.qty + cW.qty / 2, tfMidY);

    ctx.restore();

    // Table outer border
    drawRoundRect(ctx, PAD_X, y, INNER_W, TABLE_H, 12);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    return canvas;
}
