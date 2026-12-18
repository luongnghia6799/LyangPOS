import { formatNumber, formatDebt } from './utils';
import { openZaloDesktop } from './copyOrderImage';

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
    if (!method) return '—';
    const map = {
        debt: 'Ghi nợ',
        cash: 'Tiền mặt',
        bank: 'Chuyển khoản',
    };
    return map[String(method).toLowerCase()] || method;
};

/**
 * Internal helper: render the Partner Profile transaction ledger onto a crisp HiDPI Canvas 2D
 * in ascending chronological order (oldest -> newest).
 */
export async function renderPartnerLedgerCanvas({
    partner,
    ledger = [],
    summary = {},
    currentBalance = 0,
    filterLabel = 'Toàn bộ lịch sử',
    includeDetails = false,
}) {
    if (!partner) throw new Error('Chưa chọn đối tác');

    if (document.fonts && document.fonts.ready) {
        try {
            await document.fonts.ready;
        } catch {}
    }

    const fontFamily = getActiveAppFont();
    const WIDTH = 920;
    const PAD = 28;
    const INNER_W = WIDTH - PAD * 2;

    // Column widths inside INNER_W (864px)
    const cW = {
        date: 108,
        desc: 344,
        inc: 132,
        dec: 132,
        bal: 148,
    };
    const colX = {
        date: PAD,
        desc: PAD + cW.date,
        inc: PAD + cW.date + cW.desc,
        dec: PAD + cW.date + cW.desc + cW.inc,
        bal: PAD + cW.date + cW.desc + cW.inc + cW.dec,
    };

    // Measure text on a scratch canvas first so total height is exact
    const scratch = document.createElement('canvas');
    const mctx = scratch.getContext('2d');

    // Order transactions ascending (oldest -> newest) so dates and running balance read chronologically
    const orderedLedger = [...ledger].reverse();
    const preparedRows = orderedLedger.map((row) => {
        const d = row.date ? new Date(row.date) : null;
        const dateStr = d ? d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '--/--/----';
        const timeStr = d ? d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';

        const mainDesc = (row.desc && row.desc.trim())
            ? row.desc.trim()
            : (row.decrease > 0 ? 'Thanh toán công nợ' : row.increase > 0 ? 'Ghi nhận công nợ' : translateType(row.type));

        const subParts = [];
        if (row.ref_id) subParts.push(`#${row.ref_id}`);
        subParts.push(translateType(row.type));
        subParts.push(translateMethod(row.payment_method));
        const subLine = subParts.join(' • ');

        mctx.font = `700 13px ${fontFamily}`;
        const descLines = wrapText(mctx, mainDesc, cW.desc - 20);
        const mainH = Math.max(46, 16 + descLines.length * 17 + 16);

        let detailLines = [];
        let detailBlockH = 0;
        if (includeDetails && Array.isArray(row.details) && row.details.length > 0) {
            mctx.font = `600 11.5px ${fontFamily}`;
            detailLines = row.details.map((item) => {
                const name = item.product_name || 'Sản phẩm';
                const qtyUnit = `${item.quantity ?? 0} ${item.unit || ''}`.trim();
                const unitPrice = formatNumber(item.unit_price || 0);
                const totalPrice = formatNumber(item.total_price || 0);
                const nameWrapped = wrapText(mctx, `• ${name}`, cW.desc + cW.inc - 60);
                return {
                    nameLines: nameWrapped,
                    qtyText: `${qtyUnit} × ${unitPrice}`,
                    totalText: `${totalPrice} đ`,
                    h: Math.max(20, nameWrapped.length * 15 + 5),
                };
            });
            detailBlockH = 10 + detailLines.reduce((s, dl) => s + dl.h, 0) + 6;
        }

        return {
            row,
            dateStr,
            timeStr,
            descLines,
            subLine,
            mainH,
            detailLines,
            detailBlockH,
            totalH: mainH + detailBlockH,
        };
    });

    // Compute layout heights
    const HEADER_H = 92;
    const KPI_H = 68;
    const THEAD_H = 38;
    const EMPTY_H = 72;
    const TFOOT_H = 44;
    const FOOTER_NOTE_H = 30;

    const bodyH = preparedRows.length > 0
        ? preparedRows.reduce((s, r) => s + r.totalH, 0)
        : EMPTY_H;

    const TABLE_H = THEAD_H + bodyH + (preparedRows.length > 0 ? TFOOT_H : 0);
    const TOTAL_H = PAD + HEADER_H + 14 + KPI_H + 16 + TABLE_H + FOOTER_NOTE_H + PAD;

    // Clamp HiDPI scale so very tall ledgers never hit browser max canvas pixel limit (~16000px)
    const MAX_CANVAS_PX = 14000;
    const SCALE = Math.min(2, Math.max(1, MAX_CANVAS_PX / TOTAL_H));

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(WIDTH * SCALE);
    canvas.height = Math.round(TOTAL_H * SCALE);
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);

    // 1. Clean warm-white background
    ctx.fillStyle = '#fcfbf8';
    ctx.fillRect(0, 0, WIDTH, TOTAL_H);

    // Top accent bar
    const grad = ctx.createLinearGradient(0, 0, WIDTH, 0);
    grad.addColorStop(0, '#2d5016');
    grad.addColorStop(1, '#4a7c59');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WIDTH, 5);

    // 2. Header Card
    let y = PAD;
    drawRoundRect(ctx, PAD, y, INNER_W, HEADER_H, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#e5e0d5';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Left: Title + Partner Name + Contact
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4a7c59';
    ctx.font = `800 10.5px ${fontFamily}`;
    ctx.fillText(
        includeDetails ? 'SỔ CHI TIẾT GIAO DỊCH (KÈM HÀNG HÓA)' : 'SỔ CHI TIẾT GIAO DỊCH & CÔNG NỢ',
        PAD + 18,
        y + 14
    );

    const partnerName = String(partner.name || 'ĐỐI TÁC').toUpperCase();
    ctx.fillStyle = '#111827';
    ctx.font = `900 20px ${fontFamily}`;
    ctx.fillText(partnerName, PAD + 18, y + 32);

    const contactParts = [];
    if (partner.phone) contactParts.push(`SĐT: ${partner.phone}`);
    if (partner.address) contactParts.push(`ĐC: ${partner.address}`);
    const contactText = contactParts.join('   •   ') || `Mã đối tác: #${partner.id}`;
    ctx.fillStyle = '#64748b';
    ctx.font = `600 11.5px ${fontFamily}`;
    ctx.fillText(contactText.slice(0, 88), PAD + 18, y + 62);

    // Right: Filter scope & Export time
    ctx.textAlign = 'right';
    ctx.fillStyle = '#2d5016';
    ctx.font = `800 11.5px ${fontFamily}`;
    ctx.fillText(`Kỳ xem: ${filterLabel}`, PAD + INNER_W - 18, y + 18);

    const nowStr = new Date().toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 11px ${fontFamily}`;
    ctx.fillText(`Xuất lúc: ${nowStr}`, PAD + INNER_W - 18, y + 38);

    ctx.fillStyle = '#64748b';
    ctx.font = `700 10.5px ${fontFamily}`;
    ctx.fillText('LyangPOS', PAD + INNER_W - 18, y + 62);

    y += HEADER_H + 14;

    // 3. 4-Column Unified KPI Strip
    drawRoundRect(ctx, PAD, y, INNER_W, KPI_H, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#e5e0d5';
    ctx.lineWidth = 1;
    ctx.stroke();

    const kpiW = INNER_W / 4;
    const balVal = Number(currentBalance) || 0;
    const kpis = [
        {
            label: 'DƯ NỢ HIỆN TẠI',
            value: formatDebt(balVal),
            sub: balVal > 0 ? 'Khách đang nợ' : balVal < 0 ? 'Trả thừa / Nợ NCC' : 'Đã hết nợ',
            color: balVal > 0 ? '#2563eb' : balVal < 0 ? '#e11d48' : '#059669',
        },
        {
            label: 'GHI NỢ TRONG KỲ (+)',
            value: `+${formatNumber(summary.totalIncrease || 0)} đ`,
            sub: `${summary.orderCount || 0} hóa đơn`,
            color: '#2563eb',
        },
        {
            label: 'ĐÃ THANH TOÁN (-)',
            value: `-${formatNumber(summary.totalDecrease || 0)} đ`,
            sub: `${summary.paymentCount || 0} lần thu/trả`,
            color: '#059669',
        },
        {
            label: 'TỔNG GIAO DỊCH',
            value: `${ledger.length} giao dịch`,
            sub: includeDetails ? 'Chế độ đầy đủ SP' : 'Chế độ tóm tắt',
            color: '#1e293b',
        },
    ];

    kpis.forEach((k, i) => {
        const kx = PAD + i * kpiW;
        if (i > 0) {
            ctx.beginPath();
            ctx.moveTo(kx, y + 12);
            ctx.lineTo(kx, y + KPI_H - 12);
            ctx.strokeStyle = '#ece8df';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#64748b';
        ctx.font = `800 9.5px ${fontFamily}`;
        ctx.fillText(k.label, kx + 16, y + 11);

        ctx.fillStyle = k.color;
        ctx.font = `900 16px ${fontFamily}`;
        ctx.fillText(k.value, kx + 16, y + 26);

        ctx.fillStyle = '#94a3b8';
        ctx.font = `600 10px ${fontFamily}`;
        ctx.fillText(k.sub, kx + 16, y + 48);
    });

    y += KPI_H + 16;

    // 4. Ledger Table
    ctx.save();
    drawRoundRect(ctx, PAD, y, INNER_W, TABLE_H, 14);
    ctx.clip();

    // Table background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(PAD, y, INNER_W, TABLE_H);

    // Table header
    ctx.fillStyle = '#f4f1ea';
    ctx.fillRect(PAD, y, INNER_W, THEAD_H);

    ctx.textBaseline = 'middle';
    const thMidY = y + THEAD_H / 2 + 0.5;
    ctx.font = `800 10.5px ${fontFamily}`;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.fillText('NGÀY / GIỜ', colX.date + 14, thMidY);
    ctx.fillText('NỘI DUNG GIAO DỊCH', colX.desc + 10, thMidY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#2563eb';
    ctx.fillText('GHI NỢ (+)', colX.inc + cW.inc - 10, thMidY);
    ctx.fillStyle = '#059669';
    ctx.fillText('THANH TOÁN (-)', colX.dec + cW.dec - 10, thMidY);
    ctx.fillStyle = '#334155';
    ctx.fillText('DƯ NỢ SAU GD', colX.bal + cW.bal - 14, thMidY);

    let rowY = y + THEAD_H;
    ctx.beginPath();
    ctx.moveTo(PAD, rowY);
    ctx.lineTo(PAD + INNER_W, rowY);
    ctx.strokeStyle = '#dfd9cc';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (preparedRows.length === 0) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#94a3b8';
        ctx.font = `700 13px ${fontFamily}`;
        ctx.fillText('Không có giao dịch nào trong phạm vi lọc này', PAD + INNER_W / 2, rowY + EMPTY_H / 2);
        rowY += EMPTY_H;
    } else {
        preparedRows.forEach((item, idx) => {
            const { row, dateStr, timeStr, descLines, subLine, mainH, detailLines, detailBlockH } = item;

            // Subtle zebra tint
            if (idx % 2 === 1) {
                ctx.fillStyle = '#faf9f5';
                ctx.fillRect(PAD, rowY, INNER_W, mainH + detailBlockH);
            }

            // Date & Time
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillStyle = '#1e293b';
            ctx.font = `800 12px ${fontFamily}`;
            ctx.fillText(dateStr, colX.date + 14, rowY + 10);

            ctx.fillStyle = '#94a3b8';
            ctx.font = `600 10.5px ${fontFamily}`;
            ctx.fillText(timeStr, colX.date + 14, rowY + 26);

            // Description
            ctx.fillStyle = '#0f172a';
            ctx.font = `700 13px ${fontFamily}`;
            descLines.forEach((line, li) => {
                ctx.fillText(line, colX.desc + 10, rowY + 9 + li * 17);
            });

            ctx.fillStyle = '#64748b';
            ctx.font = `600 10.5px ${fontFamily}`;
            ctx.fillText(subLine, colX.desc + 10, rowY + 11 + descLines.length * 17);

            // Numeric columns (vertically centered in mainH)
            const numMidY = rowY + mainH / 2;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';

            // Increase (+)
            if (row.increase > 0) {
                ctx.fillStyle = '#2563eb';
                ctx.font = `800 12.5px ${fontFamily}`;
                ctx.fillText(`+${formatNumber(row.increase)} đ`, colX.inc + cW.inc - 10, numMidY);
            } else {
                ctx.fillStyle = '#cbd5e1';
                ctx.font = `600 12px ${fontFamily}`;
                ctx.fillText('—', colX.inc + cW.inc - 10, numMidY);
            }

            // Decrease (-)
            if (row.decrease > 0) {
                ctx.fillStyle = '#059669';
                ctx.font = `800 12.5px ${fontFamily}`;
                ctx.fillText(`-${formatNumber(row.decrease)} đ`, colX.dec + cW.dec - 10, numMidY);
            } else {
                ctx.fillStyle = '#cbd5e1';
                ctx.font = `600 12px ${fontFamily}`;
                ctx.fillText('—', colX.dec + cW.dec - 10, numMidY);
            }

            // Running Balance
            const rBal = Number(row.running_balance) || 0;
            ctx.fillStyle = rBal > 0 ? '#2563eb' : rBal < 0 ? '#e11d48' : '#059669';
            ctx.font = `800 12.5px ${fontFamily}`;
            ctx.fillText(`${formatNumber(rBal)} đ`, colX.bal + cW.bal - 14, numMidY);

            // Optional item details sub-block
            if (detailLines.length > 0) {
                const boxX = colX.desc + 10;
                const boxY = rowY + mainH + 2;
                const boxW = INNER_W - (colX.desc - PAD) - 24;
                const boxH = detailBlockH - 8;

                drawRoundRect(ctx, boxX, boxY, boxW, boxH, 8);
                ctx.fillStyle = '#f3f6f1';
                ctx.fill();
                ctx.strokeStyle = '#dce5d8';
                ctx.lineWidth = 0.8;
                ctx.stroke();

                let dy = boxY + 5;
                detailLines.forEach((dl) => {
                    ctx.textBaseline = 'top';
                    ctx.textAlign = 'left';
                    ctx.fillStyle = '#334155';
                    ctx.font = `600 11.5px ${fontFamily}`;
                    dl.nameLines.forEach((nl, nli) => {
                        ctx.fillText(nl, boxX + 10, dy + nli * 15);
                    });

                    ctx.textAlign = 'right';
                    ctx.fillStyle = '#64748b';
                    ctx.font = `600 11px ${fontFamily}`;
                    ctx.fillText(dl.qtyText, boxX + boxW - 110, dy);

                    ctx.fillStyle = '#0f172a';
                    ctx.font = `800 11.5px ${fontFamily}`;
                    ctx.fillText(dl.totalText, boxX + boxW - 10, dy);

                    dy += dl.h;
                });
            }

            rowY += mainH + detailBlockH;

            if (idx < preparedRows.length - 1) {
                ctx.beginPath();
                ctx.moveTo(PAD, rowY);
                ctx.lineTo(PAD + INNER_W, rowY);
                ctx.strokeStyle = '#eeeae0';
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        });

        // Table Footer Summary
        ctx.fillStyle = '#f4f1ea';
        ctx.fillRect(PAD, rowY, INNER_W, TFOOT_H);

        ctx.beginPath();
        ctx.moveTo(PAD, rowY);
        ctx.lineTo(PAD + INNER_W, rowY);
        ctx.strokeStyle = '#2d5016';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const tfY = rowY + TFOOT_H / 2 + 0.5;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'right';

        ctx.fillStyle = '#334155';
        ctx.font = `800 11px ${fontFamily}`;
        ctx.fillText('TỔNG PHÁT SINH KỲ ĐANG XEM:', colX.inc - 12, tfY);

        ctx.fillStyle = '#2563eb';
        ctx.font = `900 13px ${fontFamily}`;
        ctx.fillText(`+${formatNumber(summary.totalIncrease || 0)} đ`, colX.inc + cW.inc - 10, tfY);

        ctx.fillStyle = '#059669';
        ctx.font = `900 13px ${fontFamily}`;
        ctx.fillText(`-${formatNumber(summary.totalDecrease || 0)} đ`, colX.dec + cW.dec - 10, tfY);

        ctx.fillStyle = '#111827';
        ctx.font = `900 14px ${fontFamily}`;
        ctx.fillText(`${formatNumber(summary.closingBalance ?? currentBalance ?? 0)} đ`, colX.bal + cW.bal - 14, tfY);
    }

    ctx.restore();

    // Table outer border
    drawRoundRect(ctx, PAD, y, INNER_W, TABLE_H, 14);
    ctx.strokeStyle = '#dfd9cc';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Bottom subtle note
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 10.5px ${fontFamily}`;
    ctx.fillText(
        `Đối soát công nợ • ${partnerName} • ${ledger.length} giao dịch`,
        WIDTH / 2,
        y + TABLE_H + FOOTER_NOTE_H / 2 + 2
    );

    return canvas;
}

/**
 * Render Partner Profile transaction ledger as a crisp HiDPI PNG and copy to clipboard.
 */
export async function copyPartnerLedgerImageToClipboard(params) {
    const canvas = await renderPartnerLedgerCanvas(params);
    const { partner } = params;

    // Export PNG & copy to clipboard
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
 * with crisp Vietnamese typography via HiDPI canvas slicing.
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

    // Slice the tall HiDPI canvas cleanly into A4 page chunks
    const pxPerMm = canvas.width / CONTENT_W;
    const pageSlicePx = Math.floor(CONTENT_H * pxPerMm);

    let offsetY = 0;
    let pageIdx = 0;

    while (offsetY < canvas.height) {
        const sliceH = Math.min(pageSlicePx, canvas.height - offsetY);
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceH;
        const pctx = pageCanvas.getContext('2d');
        pctx.fillStyle = '#fcfbf8';
        pctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        pctx.drawImage(canvas, 0, offsetY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

        const imgData = pageCanvas.toDataURL('image/png');
        const renderedH = sliceH / pxPerMm;

        if (pageIdx > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', MARGIN, MARGIN, CONTENT_W, renderedH);

        offsetY += sliceH;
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
