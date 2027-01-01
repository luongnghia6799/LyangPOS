/**
 * Shared parsers for Vietnamese bank balance notification payloads
 * (LPBank, Vietcombank, MB, Techcombank, BIDV, ACB, VPBank, Agribank, VietinBank, MoMo, etc.)
 */

const BANK_NOISE_TOKENS = new Set([
    'LPBANK', 'LPB', 'MBVCB', 'VCB', 'VIETCOMBANK', 'MB', 'MBBANK', 'TCB', 'TECHCOMBANK',
    'BIDV', 'ACB', 'VPB', 'VPBANK', 'VIETINBANK', 'VTB', 'CTG', 'AGRIBANK', 'AGR',
    'SACOMBANK', 'STB', 'TPB', 'TPBANK', 'VIB', 'OCB', 'MSB', 'SHB', 'HDB', 'HDBANK',
    'EXB', 'EXIMBANK', 'NAB', 'NAMABANK', 'SCB', 'SEABANK', 'CAKE', 'TIMO', 'UBANK',
    'MOMO', 'ZALOPAY', 'VNPAY', 'SHOPEEPAY', 'VIETTELPAY', 'VNPTPAY',
    'QR', 'QRPAY', 'VIETQR', 'IBFT', 'NAPAS', 'CITAD', 'FAST', 'SWIFT', 'POS', 'ATM',
    'CT', 'GD', 'CK', 'TT', 'ND', 'SD', 'TK', 'REM', 'REF', 'INFO', 'TRACE', 'MSG',
    'FT', 'TF', 'TX', 'ID', 'VND', 'VN', 'CHUYEN', 'KHOAN',
]);

const extractMemoSegment = (raw) => {
    const text = String(raw || '').trim();
    if (!text) return '';
    // Match "Nội dung: ...", "Noi dung: ...", "ND: ..."
    const memoMatch = text.match(/(?:nội\s*dung|noi\s*dung|\bnd)\s*[:=\-]?\s*(.+)$/i);
    return (memoMatch ? memoMatch[1] : text).trim();
};

const isCleanNameWord = (word) => {
    if (!word) return false;
    // Reject anything with digits (account numbers, LPBLOA033473, FT2636..., trace IDs)
    if (/\d/.test(word)) return false;
    // Must be letters only (supports Vietnamese Unicode letters)
    if (!/^[\p{L}]+$/u.test(word)) return false;
    const upper = word
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'D')
        .toUpperCase();
    if (BANK_NOISE_TOKENS.has(upper)) return false;
    if (word.length < 2 && upper !== 'A' && upper !== 'Y') return false;
    return true;
};

const extractTrailingName = (segment) => {
    const tokens = String(segment || '')
        .replace(/[|•·,.;:()[\]{}<>/_-]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    const picked = [];
    for (let i = tokens.length - 1; i >= 0; i--) {
        const w = tokens[i];
        if (isCleanNameWord(w)) {
            picked.unshift(w);
            if (picked.length >= 6) break;
        } else if (picked.length > 0) {
            break;
        }
    }

    if (picked.length >= 2) {
        return picked.join(' ').trim();
    }
    return '';
};

/**
 * Extract the sender's name (tên người chuyển khoản) from a bank notification item.
 * Returns empty string if no clear sender name can be extracted.
 */
export function extractBankSenderName(item) {
    const rawText = String(item?.raw_text || item?.content || '').trim();
    if (!rawText) return '';

    const memo = extractMemoSegment(rawText);

    // 1. Explicit interbank pattern: "CT tu <acct> <NAME> toi ..." or "tu <acct> <NAME> toi ..."
    const ctTuMatch = memo.match(/\b(?:ct\s+)?(?:từ|tu)\s+(?:\d{6,20}\s+)?([\p{L}][\p{L}\s]{2,48}?)(?:\s+(?:tới|toi|đến|den|tại|tai|chuyen|chuyển)\b|[.,|]|$)/iu);
    if (ctTuMatch) {
        const candidate = extractTrailingName(ctTuMatch[1]);
        if (candidate) return candidate;
    }

    // 2. Most common VN bank memo pattern: "... <NAME> chuyen tien / chuyen khoan / ck ..."
    const beforeChuyenMatch = memo.match(/^(.*?)\s+(?:chuyển\s*tiền|chuyen\s*tien|chuyển\s*khoản|chuyen\s*khoan|chuyen\s*khoan\s*nhanh|gui\s*tien|gửi\s*tiền)\b/iu);
    if (beforeChuyenMatch) {
        const candidate = extractTrailingName(beforeChuyenMatch[1]);
        if (candidate) return candidate;
    }

    // 3. E-wallet pattern: "nhận được 150.000đ từ NGUYEN VAN A. Lời nhắn:..."
    const walletFromMatch = rawText.match(/(?:nhận(?:\s*được)?|nhan(?:\s*duoc)?|chuyển(?:\s*tiền)?|chuyen(?:\s*tien)?)\s+[^.\n]*?\b(?:từ|tu)\s+([\p{L}][\p{L}\s]{2,48}?)(?:\s*[.,|:\n]|\s+(?:lời\s*nhắn|loi\s*nhan|nội\s*dung|noi\s*dung|tới|toi)\b|$)/iu);
    if (walletFromMatch) {
        const candidate = extractTrailingName(walletFromMatch[1]);
        if (candidate) return candidate;
    }

    // 4. Short QR/transfer note like "QR - TT A LIEU" -> strip leading codes & prefixes
    const cleaned = memo
        .replace(/\b(?:LPBLOA\w*|LPY\w*|MBVCB|IBFT|LPBank|VietQR|QR\s*-?|FT\d+\w*)\b/gi, ' ')
        .replace(/\b\d{6,}\b/g, ' ')
        .replace(/^[\s\-–—:|/]+|[\s\-–—:|/]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    if (cleaned) {
        // Strip leading "TT " (Thanh toán) if followed by a short customer label like "A LIEU"
        const afterTT = cleaned.replace(/^TT\s+/i, '').trim();
        if (
            afterTT &&
            !/^(?:hoa\s*don|hóa\s*đơn|don\s*hang|đơn\s*hàng|khach\s*ban\s*le|khách\s*bán\s*lẻ|hd\b)/i.test(afterTT)
        ) {
            return afterTT.slice(0, 42);
        }
        return cleaned.slice(0, 42);
    }

    return '';
}

/**
 * Extract ending balance (số dư cuối) from a bank notification item.
 */
export function extractBankBalanceAfter(item) {
    if (item?.balance_after !== null && item?.balance_after !== undefined && item?.balance_after !== '') {
        const num = Number(item.balance_after);
        if (Number.isFinite(num)) return num;
    }
    const text = String(item?.raw_text || item?.content || '');
    const m = text.match(
        /(?:số\s*dư(?:\s*(?:khả\s*dụng|hiện\s*tại|cuối|tk))?|so\s*du(?:\s*(?:kha\s*dung|hien\s*tai|cuoi|tk))?|sd(?:\s*(?:hien\s*tai|tk))?)\s*[:=\-]?\s*([0-9][0-9.,]*)/i
    );
    if (!m) return null;
    const digits = m[1].replace(/[.,]/g, '');
    const num = Number(digits);
    return Number.isFinite(num) && digits.length > 0 ? num : null;
}
