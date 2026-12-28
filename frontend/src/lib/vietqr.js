import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { QRCodeCanvas } from 'qrcode.react';
import axios from 'axios';
import { formatCurrency } from './utils';
import { colorToRgba } from '../utils/chartTheme';

const INCLUDE_QR_STORAGE_KEY = 'lyang_invoice_export_include_qr';

/**
 * Comprehensive NAPAS 247 Vietnamese Bank directory (VietQR standard).
 * Matches official short names, codes, abbreviations, Vietnamese & English full names.
 */
export const VIETQR_BANKS = [
    { bin: '970436', code: 'VCB', short: 'Vietcombank', name: 'NH TMCP Ngoại Thương Việt Nam', aliases: ['vcb', 'vietcombank', 'ngoaithuong', 'nhngoaithuong'] },
    { bin: '970415', code: 'ICB', short: 'VietinBank', name: 'NH TMCP Công Thương Việt Nam', aliases: ['icb', 'vietinbank', 'viettinbank', 'vietin', 'congthuong', 'ctg'] },
    { bin: '970418', code: 'BIDV', short: 'BIDV', name: 'NH TMCP Đầu Tư và Phát Triển Việt Nam', aliases: ['bidv', 'dautuvaphattrien', 'dautuphattrien'] },
    { bin: '970405', code: 'VBA', short: 'Agribank', name: 'NH Nông Nghiệp và Phát Triển Nông Thôn', aliases: ['vba', 'agribank', 'agri', 'nongnghiep'] },
    { bin: '970422', code: 'MB', short: 'MB Bank', name: 'NH TMCP Quân Đội', aliases: ['mb', 'mbbank', 'quandoi', 'mbq'] },
    { bin: '970407', code: 'TCB', short: 'Techcombank', name: 'NH TMCP Kỹ Thương Việt Nam', aliases: ['tcb', 'techcombank', 'techcom', 'kythuong'] },
    { bin: '970416', code: 'ACB', short: 'ACB', name: 'NH TMCP Á Châu', aliases: ['acb', 'achau'] },
    { bin: '970432', code: 'VPB', short: 'VPBank', name: 'NH TMCP Việt Nam Thịnh Vượng', aliases: ['vpb', 'vpbank', 'vietnamthinhvuong', 'thinhvuong'] },
    { bin: '970423', code: 'TPB', short: 'TPBank', name: 'NH TMCP Tiên Phong', aliases: ['tpb', 'tpbank', 'tienphong'] },
    { bin: '970403', code: 'STB', short: 'Sacombank', name: 'NH TMCP Sài Gòn Thương Tín', aliases: ['stb', 'sacombank', 'sacom', 'saigonthuongtin'] },
    { bin: '970437', code: 'HDB', short: 'HDBank', name: 'NH TMCP Phát Triển TP.HCM', aliases: ['hdb', 'hdbank', 'phattrientphcm'] },
    { bin: '970441', code: 'VIB', short: 'VIB', name: 'NH TMCP Quốc Tế Việt Nam', aliases: ['vib', 'quocte'] },
    { bin: '970443', code: 'SHB', short: 'SHB', name: 'NH TMCP Sài Gòn - Hà Nội', aliases: ['shb', 'saigonhanoi'] },
    { bin: '970426', code: 'MSB', short: 'MSB', name: 'NH TMCP Hàng Hải Việt Nam', aliases: ['msb', 'maritimebank', 'hanghai'] },
    { bin: '970448', code: 'OCB', short: 'OCB', name: 'NH TMCP Phương Đông', aliases: ['ocb', 'phuongdong'] },
    { bin: '970449', code: 'LPB', short: 'LPBank', name: 'NH TMCP Lộc Phát Việt Nam (LienVietPostBank)', aliases: ['lpb', 'lpbank', 'lienvietpostbank', 'lienviet', 'locphat', 'buudienlienviet'] },
    { bin: '970440', code: 'SEAB', short: 'SeABank', name: 'NH TMCP Đông Nam Á', aliases: ['seab', 'seabank', 'dongnama'] },
    { bin: '970431', code: 'EIB', short: 'Eximbank', name: 'NH TMCP Xuất Nhập Khẩu Việt Nam', aliases: ['eib', 'eximbank', 'exim', 'xuatnhapkhau'] },
    { bin: '970428', code: 'NAB', short: 'Nam A Bank', name: 'NH TMCP Nam Á', aliases: ['nab', 'namabank', 'nama'] },
    { bin: '970409', code: 'BAB', short: 'Bac A Bank', name: 'NH TMCP Bắc Á', aliases: ['bab', 'bacabank', 'baca'] },
    { bin: '970429', code: 'SCB', short: 'SCB', name: 'NH TMCP Sài Gòn', aliases: ['scb', 'saigoncommercial', 'thuongmaicophansaigon'] },
    { bin: '970412', code: 'PVCB', short: 'PVcomBank', name: 'NH TMCP Đại Chúng Việt Nam', aliases: ['pvcb', 'pvcombank', 'daichung'] },
    { bin: '970425', code: 'ABB', short: 'ABBank', name: 'NH TMCP An Bình', aliases: ['abb', 'abbank', 'anbinh'] },
    { bin: '970427', code: 'VAB', short: 'VietABank', name: 'NH TMCP Việt Á', aliases: ['vab', 'vietabank', 'vieta'] },
    { bin: '970419', code: 'NCB', short: 'NCB', name: 'NH TMCP Quốc Dân', aliases: ['ncb', 'quocdan'] },
    { bin: '970454', code: 'BVB', short: 'BVBank', name: 'NH TMCP Bản Việt (VietCapitalBank)', aliases: ['bvb', 'bvbank', 'vietcapitalbank', 'vietcapital', 'banviet'] },
    { bin: '970430', code: 'PGB', short: 'PGBank', name: 'NH TMCP Thịnh Vượng và Phát Triển', aliases: ['pgb', 'pgbank', 'xangdau', 'petrolimex'] },
    { bin: '970452', code: 'KLB', short: 'KienlongBank', name: 'NH TMCP Kiên Long', aliases: ['klb', 'kienlongbank', 'kienlong'] },
    { bin: '970400', code: 'SGB', short: 'Saigonbank', name: 'NH TMCP Sài Gòn Công Thương', aliases: ['sgb', 'saigonbank', 'saigoncongthuong'] },
    { bin: '970433', code: 'VIETBANK', short: 'VietBank', name: 'NH TMCP Việt Nam Thương Tín', aliases: ['vietbank', 'vietnamthuongtin'] },
    { bin: '970438', code: 'BVBK', short: 'BaoVietBank', name: 'NH TMCP Bảo Việt', aliases: ['bvbk', 'baovietbank', 'baoviet'] },
    { bin: '970446', code: 'COOPBANK', short: 'Co-opBank', name: 'NH Hợp Tác Xã Việt Nam', aliases: ['coopbank', 'coop', 'hoptacxa'] },
    { bin: '970406', code: 'VIKKI', short: 'Vikki Bank', name: 'NH Số Vikki (Đông Á Bank)', aliases: ['dob', 'dongabank', 'donga', 'vikki', 'vikkibank'] },
    { bin: '970414', code: 'MBV', short: 'MBV', name: 'NH TNHH MTV Việt Nam Hiện Đại (OceanBank)', aliases: ['oceanbank', 'mbv', 'daiduong'] },
    { bin: '970408', code: 'GPB', short: 'GPBank', name: 'NH TM TNHH MTV Dầu Khí Toàn Cầu', aliases: ['gpb', 'gpbank', 'daukhi'] },
    { bin: '970444', code: 'VCBNEO', short: 'VCBNeo (CBBank)', name: 'NH TM TNHH MTV Xây Dựng Việt Nam', aliases: ['cbb', 'cbbank', 'xaydung', 'vcbneo'] },
    { bin: '546034', code: 'CAKE', short: 'CAKE by VPBank', name: 'NH Số CAKE by VPBank', aliases: ['cake', 'cakebyvpbank'] },
    { bin: '546035', code: 'UBANK', short: 'Ubank by VPBank', name: 'NH Số Ubank by VPBank', aliases: ['ubank'] },
    { bin: '963388', code: 'TIMO', short: 'Timo', name: 'NH Số Timo by BVBank', aliases: ['timo', 'timobybvbank'] },
    { bin: '970424', code: 'SHBVN', short: 'Shinhan Bank', name: 'NH TNHH MTV Shinhan Việt Nam', aliases: ['shbvn', 'shinhan', 'shinhanbank'] },
    { bin: '970457', code: 'WVN', short: 'Woori Bank', name: 'NH TNHH MTV Woori Việt Nam', aliases: ['woori', 'wooribank', 'wvn'] },
    { bin: '970458', code: 'UOB', short: 'UOB', name: 'NH TNHH MTV UOB Việt Nam', aliases: ['uob', 'uobvietnam'] },
    { bin: '458761', code: 'HSBC', short: 'HSBC', name: 'NH TNHH MTV HSBC Việt Nam', aliases: ['hsbc'] },
    { bin: '970410', code: 'SCVN', short: 'Standard Chartered', name: 'NH TNHH MTV Standard Chartered Việt Nam', aliases: ['scvn', 'standardchartered'] },
    { bin: '970439', code: 'PBVN', short: 'Public Bank', name: 'NH TNHH MTV Public Việt Nam', aliases: ['pbvn', 'publicbank'] },
    { bin: '970442', code: 'HLBVN', short: 'Hong Leong Bank', name: 'NH TNHH MTV Hong Leong Việt Nam', aliases: ['hlbvn', 'hongleong'] },
    { bin: '422589', code: 'CIMB', short: 'CIMB', name: 'NH TNHH MTV CIMB Việt Nam', aliases: ['cimb'] },
    { bin: '970434', code: 'IVB', short: 'Indovina Bank', name: 'NH TNHH Indovina', aliases: ['ivb', 'indovina'] },
    { bin: '970421', code: 'VRB', short: 'VRB', name: 'NH Liên Doanh Việt - Nga', aliases: ['vrb', 'vietnga'] },
];

export function stripVietnameseDiacritics(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D');
}

function normalizeBankKey(str) {
    return stripVietnameseDiacritics(str)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
}

/**
 * Find the matching VIETQR_BANKS entry from a bank name, code, alias, or 6-digit BIN.
 */
export function findVietQrBank(bankName) {
    const raw = String(bankName || '').trim();
    if (!raw) return null;

    const digitsOnly = raw.replace(/\s+/g, '');
    if (/^\d{6}$/.test(digitsOnly)) {
        return VIETQR_BANKS.find((b) => b.bin === digitsOnly) || null;
    }

    const key = normalizeBankKey(raw);
    if (!key) return null;

    // 1. Exact alias / code / short match
    for (const bank of VIETQR_BANKS) {
        if (
            bank.aliases.includes(key) ||
            normalizeBankKey(bank.short) === key ||
            normalizeBankKey(bank.code) === key
        ) {
            return bank;
        }
    }

    // 2. Substring match (prefer longest alias match)
    let bestBank = null;
    let bestLen = 0;
    for (const bank of VIETQR_BANKS) {
        for (const alias of bank.aliases) {
            if (alias.length >= 3 && (key.includes(alias) || alias.includes(key))) {
                if (alias.length > bestLen) {
                    bestLen = alias.length;
                    bestBank = bank;
                }
            }
        }
    }
    return bestBank;
}

/**
 * Resolve a free-text Vietnamese bank name (or 6-digit BIN) to its NAPAS 6-digit BIN.
 */
export function resolveBankBin(bankName) {
    const raw = String(bankName || '').trim();
    if (!raw) return null;

    const digitsOnly = raw.replace(/\s+/g, '');
    if (/^\d{6}$/.test(digitsOnly)) {
        return digitsOnly;
    }

    return findVietQrBank(raw)?.bin || null;
}

function tlv(id, value) {
    const str = String(value);
    const len = String(str.length).padStart(2, '0');
    return `${id}${len}${str}`;
}

/**
 * CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) required by EMVCo / VietQR tag 63.
 */
export function crc16CcittFalse(str) {
    let crc = 0xffff;
    for (let i = 0; i < str.length; i++) {
        crc ^= str.charCodeAt(i) << 8;
        for (let j = 0; j < 8; j++) {
            if ((crc & 0x8000) !== 0) {
                crc = ((crc << 1) ^ 0x1021) & 0xffff;
            } else {
                crc = (crc << 1) & 0xffff;
            }
        }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Sanitize transfer description to ASCII-safe text accepted by all Vietnamese bank apps.
 */
export function sanitizeVietQrNote(note, maxLen = 50) {
    return stripVietnameseDiacritics(note)
        .replace(/[^a-zA-Z0-9\s\-_./]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLen);
}

const RETAIL_PARTNER_KEYS = new Set([
    '',
    'khach le',
    'khach ban le',
    'khach vang lai',
    'khach may tram',
    'ncc vang lai',
]);

/**
 * Build default VietQR transfer note:
 * - Named partner: "<TEN DOI TAC> TT HD <orderId>" (ASCII-safe, max 50 chars)
 * - Retail customer (Khách lẻ): "" (empty so bank apps auto-fill sender's name)
 */
export function buildDefaultVietQrNote({ partner = null, partnerName = '', orderId = null } = {}) {
    const rawName = String(partner?.name || partnerName || '').trim();
    const normalizedKey = stripVietnameseDiacritics(rawName)
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();

    if (RETAIL_PARTNER_KEYS.has(normalizedKey)) {
        return '';
    }

    const cleanOrderId = orderId && String(orderId).trim().toUpperCase() !== 'TAM'
        ? String(orderId).trim()
        : '';
    const suffix = cleanOrderId ? `TT HD ${cleanOrderId}` : 'TT HOA DON';
    const maxNameLen = Math.max(8, 50 - suffix.length - 1);
    const cleanName = sanitizeVietQrNote(rawName, maxNameLen).toUpperCase();
    if (!cleanName) return '';
    return sanitizeVietQrNote(`${cleanName} ${suffix}`, 50);
}

/**
 * Build an offline, 100% EMVCo / NAPAS 247 compliant VietQR payload string.
 * Returns null if bank BIN or account number cannot be resolved.
 */
export function buildVietQrPayload({ bankName, accountNo, amount = 0, addInfo = '' }) {
    const bin = resolveBankBin(bankName);
    const cleanAccount = String(accountNo || '').replace(/\s+/g, '').trim();
    if (!bin || !cleanAccount) return null;

    const cleanAmount = Math.round(Number(amount) || 0);
    const hasAmount = cleanAmount > 0;

    // Tag 38: NAPAS 247 Merchant Account Information
    const beneficiaryOrg = tlv('00', bin) + tlv('01', cleanAccount);
    const merchantInfo =
        tlv('00', 'A000000727') +
        tlv('01', beneficiaryOrg) +
        tlv('02', 'QRIBFTTA');

    let payload = '';
    payload += tlv('00', '01'); // Payload Format Indicator
    payload += tlv('01', hasAmount ? '12' : '11'); // 12 = Dynamic (with amount), 11 = Static
    payload += tlv('38', merchantInfo);
    payload += tlv('53', '704'); // VND currency
    if (hasAmount) {
        payload += tlv('54', String(cleanAmount));
    }
    payload += tlv('58', 'VN');

    const cleanNote = sanitizeVietQrNote(addInfo, 50);
    if (cleanNote) {
        payload += tlv('62', tlv('08', cleanNote));
    }

    // Tag 63: CRC16
    const withCrcPrefix = `${payload}6304`;
    const crc = crc16CcittFalse(withCrcPrefix);
    return `${withCrcPrefix}${crc}`;
}

/**
 * Render a QR code string onto an offscreen <canvas> synchronously using qrcode.react.
 * Zero network calls, zero CORS issues, crisp HiDPI modules.
 */
export function renderQrToCanvas(value, size = 256) {
    if (!value || typeof document === 'undefined') return null;

    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '-99999px';
    container.style.top = '-99999px';
    container.style.visibility = 'hidden';
    document.body.appendChild(container);

    const root = createRoot(container);
    try {
        flushSync(() => {
            root.render(
                React.createElement(QRCodeCanvas, {
                    value,
                    size,
                    level: 'M',
                    bgColor: '#ffffff',
                    fgColor: '#0f172a',
                    marginSize: 0,
                })
            );
        });

        const srcCanvas = container.querySelector('canvas');
        if (!srcCanvas) return null;

        // Copy to a standalone canvas before unmounting React root
        const outCanvas = document.createElement('canvas');
        outCanvas.width = srcCanvas.width;
        outCanvas.height = srcCanvas.height;
        const outCtx = outCanvas.getContext('2d');
        outCtx.imageSmoothingEnabled = false;
        outCtx.drawImage(srcCanvas, 0, 0);
        return outCanvas;
    } catch (err) {
        console.warn('renderQrToCanvas failed:', err);
        return null;
    } finally {
        try {
            root.unmount();
        } catch {}
        container.remove();
    }
}

// Short in-memory cache for /api/settings bank fields
let cachedBankSettings = null;
let cachedBankSettingsAt = 0;
const BANK_CACHE_TTL_MS = 5000;

export function invalidateBankSettingsCache() {
    cachedBankSettings = null;
    cachedBankSettingsAt = 0;
}

export async function fetchBankSettings({ force = false } = {}) {
    const now = Date.now();
    if (!force && cachedBankSettings && now - cachedBankSettingsAt < BANK_CACHE_TTL_MS) {
        return cachedBankSettings;
    }
    try {
        const res = await axios.get('/api/settings', { timeout: 3500 });
        const d = res?.data || {};
        cachedBankSettings = {
            shop_bank: String(d.shop_bank || '').trim(),
            shop_bank_account: String(d.shop_bank_account || '').trim(),
            shop_bank_user: String(d.shop_bank_user || '').trim(),
            shop_name: String(d.shop_name || '').trim(),
        };
        cachedBankSettingsAt = Date.now();
        return cachedBankSettings;
    } catch {
        return cachedBankSettings || {
            shop_bank: '',
            shop_bank_account: '',
            shop_bank_user: '',
            shop_name: '',
        };
    }
}

export function hasConfiguredBankInfo(bankSettings) {
    if (!bankSettings) return false;
    return Boolean(String(bankSettings.shop_bank_account || '').trim());
}

export function getIncludeBankQrPreference() {
    try {
        const saved = localStorage.getItem(INCLUDE_QR_STORAGE_KEY);
        if (saved === null) return true; // Default ON when bank info is configured
        return saved === 'true';
    } catch {
        return true;
    }
}

export function setIncludeBankQrPreference(enabled) {
    try {
        localStorage.setItem(INCLUDE_QR_STORAGE_KEY, enabled ? 'true' : 'false');
    } catch {}
}

/**
 * Format bank account number gently for readability (groups of 4 if pure digits >= 8 chars).
 */
export function formatBankAccountDisplay(accountNo) {
    const clean = String(accountNo || '').replace(/\s+/g, '').trim();
    if (/^\d{8,20}$/.test(clean)) {
        return clean.replace(/(\d{4})(?=\d)/g, '$1 ');
    }
    return clean;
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
 * Prepare VietQR canvas + metadata for an export.
 * Returns null if bank info is not configured.
 */
export async function prepareBankQrExportData({
    includeBankQr = null,
    bankSettings = null,
    amount = 0,
    transferNote = '',
} = {}) {
    const shouldInclude = includeBankQr === null ? getIncludeBankQrPreference() : Boolean(includeBankQr);
    if (!shouldInclude) return null;

    const settings = bankSettings || (await fetchBankSettings());
    if (!hasConfiguredBankInfo(settings)) return null;

    const cleanAmount = Math.max(0, Math.round(Number(amount) || 0));
    const cleanNote = sanitizeVietQrNote(transferNote, 45);
    const payload = buildVietQrPayload({
        bankName: settings.shop_bank,
        accountNo: settings.shop_bank_account,
        amount: cleanAmount,
        addInfo: cleanNote,
    });

    const qrCanvas = payload ? renderQrToCanvas(payload, 320) : null;

    return {
        bankName: settings.shop_bank || 'Chuyển khoản ngân hàng',
        accountNo: settings.shop_bank_account,
        accountDisplay: formatBankAccountDisplay(settings.shop_bank_account),
        accountUser: settings.shop_bank_user || '',
        amount: cleanAmount,
        transferNote: cleanNote,
        qrCanvas,
        hasQr: Boolean(qrCanvas),
    };
}

/**
 * Draw a frosted-glass Bank STK & VietQR payment card on Canvas 2D.
 * Placed cleanly at the bottom of exported Sales Invoices / Customer Ledgers
 * with the scannable VietQR pinned in the right corner for instant Zalo transfer.
 */
export function drawBankQrPaymentCard(ctx, {
    x,
    y,
    w,
    h = 132,
    theme,
    fontFamily,
    qrData,
    drawCardSurface,
    drawCardBorder,
}) {
    if (!qrData) return;

    drawCardSurface(ctx, x, y, w, h, 16, theme, {
        elevated: false,
        tint: 'rgba(255, 255, 255, 0.86)',
    });

    const qrBoxSize = qrData.hasQr ? 108 : 0;
    const qrPadRight = 14;
    const qrBoxX = x + w - qrPadRight - qrBoxSize;
    const qrBoxY = y + (h - qrBoxSize) / 2;

    // Left text block
    const textX = x + 18;
    const maxTextW = qrData.hasQr ? (qrBoxX - textX - 18) : (w - 36);

    // Top badge pill: CHUYỂN KHOẢN NHANH • VIETQR
    const badgeLabel = qrData.hasQr ? 'QUÉT MÃ VIETQR • CHUYỂN KHOẢN NHANH' : 'THÔNG TIN CHUYỂN KHOẢN';
    ctx.font = `800 9px ${fontFamily}`;
    const badgeW = Math.min(maxTextW, ctx.measureText(badgeLabel).width + 18);
    const badgeY = y + 14;
    drawRoundRect(ctx, textX, badgeY, badgeW, 19, 9.5);
    ctx.fillStyle = theme.primarySoft;
    ctx.fill();
    ctx.strokeStyle = theme.primaryBorder;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.primary;
    ctx.fillText(badgeLabel, textX + 9, badgeY + 10);

    // Bank Name
    ctx.fillStyle = theme.textMuted;
    ctx.font = `800 11px ${fontFamily}`;
    ctx.fillText(String(qrData.bankName || '').toUpperCase(), textX, y + 48);

    // Big crisp Account Number (STK)
    ctx.fillStyle = theme.textMain;
    ctx.font = `900 19px ${fontFamily}`;
    ctx.fillText(qrData.accountDisplay, textX, y + 71);

    // Account Holder
    let nextY = y + 93;
    if (qrData.accountUser) {
        ctx.fillStyle = theme.textSecondary;
        ctx.font = `800 11.5px ${fontFamily}`;
        ctx.fillText(`Chủ TK: ${String(qrData.accountUser).toUpperCase()}`, textX, nextY);
        nextY += 18;
    }

    // Transfer note & amount hint
    const hintParts = [];
    if (qrData.amount > 0) hintParts.push(`Số tiền: ${formatCurrency(qrData.amount)}`);
    if (qrData.transferNote) hintParts.push(`ND: ${qrData.transferNote}`);
    if (hintParts.length > 0) {
        ctx.fillStyle = theme.textMuted;
        ctx.font = `600 10.5px ${fontFamily}`;
        let hintText = hintParts.join('  •  ');
        while (hintText.length > 12 && ctx.measureText(hintText).width > maxTextW) {
            hintText = `${hintText.slice(0, -4)}...`;
        }
        ctx.fillText(hintText, textX, nextY);
    }

    // Right corner: Crisp white QR box with quiet zone
    if (qrData.hasQr && qrData.qrCanvas) {
        ctx.save();
        drawRoundRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 12);
        ctx.shadowColor = colorToRgba(theme.primary, 0.12);
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 3;
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.restore();

        drawRoundRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 12);
        ctx.strokeStyle = theme.primaryBorderStrong || theme.primaryBorder;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        const quietZone = 7;
        const innerQrSize = qrBoxSize - quietZone * 2;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
            qrData.qrCanvas,
            qrBoxX + quietZone,
            qrBoxY + quietZone,
            innerQrSize,
            innerQrSize
        );
        ctx.restore();
    }

    drawCardBorder(ctx, x, y, w, h, 16, theme);
}
