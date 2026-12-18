import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import axios from "axios"

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

export const removeAccents = (str) => {
  if (!str) return '';
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
};

export const formatCurrency = (value, maxDecimals = 1) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: maxDecimals }).format(value);
}

export const formatNumber = (value, maxDecimals = 1) => {
  if (value === undefined || value === null || isNaN(value)) return "0";
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: maxDecimals }).format(value);
}

export const formatDebt = (debt, maxDecimals = 1) => {
  if (debt === undefined || debt === null || debt === 0) return "0";
  return (debt > 0 ? "+" : "") + formatNumber(debt, maxDecimals);
}

export const isNearExpiry = (dateStr, days = 60) => {
  if (!dateStr || dateStr === '...') return false;
  try {
    let expiryDate;
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      if (parts.length !== 3) return false;
      expiryDate = new Date(parts[2], parts[1] - 1, parts[0]);
    } else if (dateStr.includes('-')) {
      // YYYY-MM-DD
      expiryDate = new Date(dateStr);
    } else {
      return false;
    }

    const today = new Date();
    // Reset hours
    today.setHours(0, 0, 0, 0);

    const diffTime = expiryDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= days;
  } catch (e) {
    return false;
  }
}

export const isExpired = (dateStr) => {
  if (!dateStr || dateStr === '...') return false;
  try {
    let expiryDate;
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      if (parts.length !== 3) return false;
      expiryDate = new Date(parts[2], parts[1] - 1, parts[0]);
    } else if (dateStr.includes('-')) {
      // YYYY-MM-DD
      expiryDate = new Date(dateStr);
    } else {
      return false;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return expiryDate < today;
  } catch (e) {
    return false;
  }
}

export const getLocalDateString = (dateInput = new Date()) => {
  if (!dateInput) return '';
  try {
    const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    if (isNaN(date.getTime())) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  } catch (e) {
    return '';
  }
};

export const formatDate = (dateInput) => {
  if (!dateInput) return '-';
  try {
    const date = new Date(dateInput);
    if (isNaN(date.getTime())) return '-';

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');

    return `${hours}:${minutes}:${seconds} ${day}/${month}/${year}`;
  } catch (e) {
    return '-';
  }
}

export const formatRelativePurchaseDate = (dateInput) => {
  if (!dateInput) return '';
  try {
    let normalizedDateStr = typeof dateInput === 'string' ? dateInput.trim().replace(' ', 'T') : dateInput;
    const date = new Date(normalizedDateStr);
    if (isNaN(date.getTime())) return '';

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  } catch (e) {
    return '';
  }
};
export const normalizeUOM = (uom) => {
  if (!uom || typeof uom !== 'string') return uom;

  // 1. Trim & Lowercase
  const clean = uom.trim().toLowerCase();
  if (!clean) return '';

  // 2. Mapping table (Sync with BRIEF)
  const UOM_MAP = {
    'kg': 'Kg', 'ki': 'Kg', 'kilogram': 'Kg', 'kilo': 'Kg',
    'l': 'Lít', 'lit': 'Lít',
    'm': 'Mét', 'met': 'Mét',
    'cai': 'Cái', 'chiec': 'Cái',
    'thung': 'Thg', 'thg': 'Thg',
    'hop': 'Hộp',
    'chai': 'Chai', 'lo': 'Chai',
    'goi': 'Gói',
    'vien': 'Viên', 'vi': 'Vỉ',
    'tui': 'Túi',
    'cuon': 'Cuộn'
  };


  const noAccent = removeAccents(clean);

  // 4. Look up in map (original or no accent)
  if (UOM_MAP[clean]) return UOM_MAP[clean];
  if (UOM_MAP[noAccent]) return UOM_MAP[noAccent];

  // 5. Default: Capitalize first letter
  return clean.charAt(0).toUpperCase() + clean.slice(1);
};

export const UOM_PRIORITY = {
  'bao': 100, 'banh': 100, 'bành': 100, 'phuy': 100, 'phi': 100,
  'xo': 90, 'xô': 90,
  'thung': 80, 'thùng': 80, 'thg': 80, 'can': 80, 'ket': 80, 'két': 80,
  'tam': 70, 'tấm': 70, 'cuon': 70, 'cuộn': 70,
  'tui': 60, 'túi': 60, 'bich': 60, 'bịch': 60, 'bo': 60, 'bó': 60,
  'binh': 50, 'bình': 50,
  'chai': 40, 'hu': 40, 'hũ': 40, 'lo': 30, 'lọ': 30, 'hop': 30, 'hộp': 30,
  'tip': 20, 'tuyp': 20, 'tuýp': 20, 'vien': 20, 'viên': 20,
  'goi': 10, 'gói': 10, 'cai': 10, 'cái': 10, 'chiec': 10, 'chiếc': 10, 'vi': 10, 'vỉ': 10
};

export const getUomPriority = (uom) => {
  if (!uom) return 0;
  const raw = String(uom).toLowerCase().trim();
  const clean = removeAccents(raw);
  return UOM_PRIORITY[clean] || UOM_PRIORITY[raw] || 0;
};

export const isComboItem = (item) => {
  if (!item) return false;
  return Boolean(
    item.is_combo ||
    item.product?.is_combo ||
    (Array.isArray(item.combo_items) && item.combo_items.length > 0) ||
    (Array.isArray(item.product?.combo_items) && item.product.combo_items.length > 0) ||
    item.type === 'combo' ||
    item.product_type === 'combo'
  );
};

export const smartSortItems = (items) => {
  if (!items || !Array.isArray(items)) return items;
  return [...items].sort((a, b) => {
    // 1. Combo products ALWAYS placed at the top of the list
    const isComboA = isComboItem(a);
    const isComboB = isComboItem(b);
    if (isComboA !== isComboB) {
      return isComboA ? -1 : 1;
    }

    // 2. Unit priority (Thùng, Bao, Can, Chai, Hộp, etc.)
    const uomA = a.unit || a.product_unit || a.product?.unit;
    const uomB = b.unit || b.product_unit || b.product?.unit;
    const priorityA = getUomPriority(uomA);
    const priorityB = getUomPriority(uomB);
    if (priorityA !== priorityB) {
      return priorityB - priorityA; // Descending
    }

    // 3. Alphabetical by product name
    const nameA = a.product_name || a.name || a.product?.name || '';
    const nameB = b.product_name || b.name || b.product?.name || '';
    return nameA.localeCompare(nameB, 'vi');
  });
};

export const playSuccessSound = (profileOverride) => {
  if (localStorage.getItem('pos_lite_sounds_muted') === 'true') return;
  if (localStorage.getItem('pos_notifications_muted') === 'true') return;
  const profile = profileOverride || localStorage.getItem('pos_sound_theme_success') || 'chime';
  if (profile === 'off') return;

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const ctx = audioCtx;
    const now = ctx.currentTime;

    const playTone = (freq, time, duration, volume = 0.25, type = 'sine') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(volume, time + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
      osc.start(time);
      osc.stop(time + duration);
    };

    if (profile === 'cash_register') {
      // Crisp bell "Cha-ching"
      playTone(987.77, now, 0.1, 0.25, 'triangle'); // B5
      playTone(1318.51, now + 0.08, 0.45, 0.3, 'sine'); // E6
      playTone(2637.02, now + 0.09, 0.35, 0.15, 'sine'); // E7 harmonic
    } else if (profile === 'digital_pos') {
      // Two crisp modern high beeps
      playTone(1760, now, 0.08, 0.25, 'sine'); // A6
      playTone(2349.32, now + 0.09, 0.15, 0.3, 'sine'); // D7
    } else if (profile === 'mario') {
      // 8-bit Coin power-up
      playTone(987.77, now, 0.08, 0.2, 'square'); // B5
      playTone(1318.51, now + 0.08, 0.35, 0.25, 'square'); // E6
    } else if (profile === 'subtle_wood') {
      // Organic marimba double tap
      playTone(523.25, now, 0.12, 0.3, 'triangle');
      playTone(783.99, now + 0.1, 0.2, 0.25, 'triangle');
    } else if (profile === 'fanfare') {
      // 4-note victory arpeggio: C5 -> E5 -> G5 -> C6
      playTone(523.25, now, 0.1, 0.2, 'triangle');
      playTone(659.25, now + 0.08, 0.1, 0.22, 'triangle');
      playTone(783.99, now + 0.16, 0.12, 0.25, 'triangle');
      playTone(1046.50, now + 0.26, 0.5, 0.3, 'sine');
    } else if (profile === 'zen_bell') {
      // Resonant singing bell with long decay
      playTone(880, now, 0.8, 0.25, 'sine');
      playTone(1760, now, 0.6, 0.12, 'sine');
      playTone(2640, now, 0.4, 0.06, 'sine');
    } else if (profile === 'coin_clink') {
      // Golden coin clink
      playTone(3200, now, 0.06, 0.2, 'sine');
      playTone(4000, now + 0.04, 0.15, 0.25, 'triangle');
      playTone(2800, now + 0.07, 0.2, 0.15, 'sine');
    } else if (profile === 'tibetan_bowl') {
      // Chuông xoay Tây Tạng 432Hz (Healing / Zen tone)
      playTone(432, now, 1.2, 0.25, 'sine');
      playTone(864, now + 0.02, 0.9, 0.08, 'sine');
      playTone(1296, now + 0.05, 0.6, 0.03, 'sine');
    } else if (profile === 'lofi_chord') {
      // Hợp âm Lofi Jazz ấm cúng (Fmaj7 chord)
      playTone(349.23, now, 0.6, 0.16, 'triangle'); // F4
      playTone(440.00, now + 0.02, 0.6, 0.15, 'triangle'); // A4
      playTone(523.25, now + 0.04, 0.6, 0.15, 'triangle'); // C5
      playTone(659.25, now + 0.06, 0.7, 0.18, 'sine');     // E5
    } else if (profile === 'crystal_harp') {
      // Rải đàn Hạc cầm êm mượt (Pentatonic harp arpeggio)
      playTone(523.25, now, 0.45, 0.16, 'sine');        // C5
      playTone(659.25, now + 0.05, 0.45, 0.16, 'sine'); // E5
      playTone(783.99, now + 0.10, 0.5, 0.18, 'sine');  // G5
      playTone(987.77, now + 0.15, 0.6, 0.2, 'sine');   // B5
      playTone(1046.50, now + 0.22, 0.7, 0.22, 'sine'); // C6
    } else if (profile === 'gentle_chime') {
      // Chuông gió thanh tịnh êm dịu
      playTone(1318.51, now, 0.7, 0.18, 'sine');        // E6
      playTone(1760.00, now + 0.08, 0.8, 0.2, 'sine');   // A6
      playTone(2093.00, now + 0.16, 0.85, 0.15, 'sine'); // C7
    } else {
      // Default: Warmer triad chime (C5 -> E5 -> G5)
      playTone(523.25, now, 0.5, 0.22, 'sine');
      playTone(659.25, now + 0.12, 0.5, 0.2, 'sine');
      playTone(783.99, now + 0.24, 0.7, 0.22, 'sine');
    }
  } catch (e) { console.error("Audio success sound failed", e); }
};

export const playAddToCartSound = (profileOverride) => {
  if (localStorage.getItem('pos_lite_sounds_muted') === 'true') return;
  if (localStorage.getItem('pos_notifications_muted') === 'true') return;
  const profile = profileOverride || localStorage.getItem('pos_sound_theme_cart_add') || 'barcode_beep';
  if (profile === 'off') return;

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const ctx = audioCtx;
    const now = ctx.currentTime;

    const playTone = (freq, time, duration, volume = 0.25, type = 'sine') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(volume, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
      osc.start(time);
      osc.stop(time + duration);
    };

    if (profile === 'bubble_drop') {
      // Gentle water droplet pop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.05);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.25, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (profile === 'laser_blip') {
      // Futuristic laser blip
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(2400, now);
      osc.frequency.exponentialRampToValueAtTime(400, now + 0.04);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (profile === 'bell_ding') {
      // Crystal clear ding
      playTone(1760, now, 0.12, 0.22, 'triangle'); // A6
    } else if (profile === 'wood_click') {
      // Warm wooden block tap
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(750, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.04);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.25, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (profile === 'coin_drop') {
      // Short coin bounce
      playTone(2800, now, 0.04, 0.22, 'sine');
      playTone(3600, now + 0.03, 0.08, 0.25, 'triangle');
    } else if (profile === 'cyber_pop') {
      // Crisp cyber micro pop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'square';
      osc.frequency.setValueAtTime(1400, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.03);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.start(now);
      osc.stop(now + 0.03);
    } else if (profile === 'dew_drop') {
      // Giọt sương mai trong vắt
      playTone(1174.66, now, 0.09, 0.18, 'sine'); // D6
      playTone(2349.32, now + 0.015, 0.07, 0.08, 'sine'); // D7 harmonic
    } else if (profile === 'zen_bamboo') {
      // Ống tre vườn Nhật ấm mộc
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(170, now + 0.06);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
      playTone(680, now, 0.04, 0.06, 'sine');
    } else if (profile === 'kalimba_pop') {
      // Phím đàn Kalimba gảy ngón tay
      playTone(659.25, now, 0.08, 0.2, 'triangle'); // E5
      playTone(783.99, now + 0.04, 0.14, 0.22, 'sine'); // G5
    } else if (profile === 'soft_bubble') {
      // Bong bóng êm dịu
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.05);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
    } else {
      // Default: barcode_beep (Crisp scanner beep: 2093Hz C7)
      playTone(2093, now, 0.055, 0.22, 'sine');
    }
  } catch (e) { }
};

export const playTickSound = () => {
  if (localStorage.getItem('pos_lite_sounds_muted') === 'true') return;
  if (localStorage.getItem('pos_notifications_muted') === 'true') return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const ctx = audioCtx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(450, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.03);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    osc.start(now);
    osc.stop(now + 0.03);
  } catch (e) { }
};

export const playPopSound = (profileOverride) => {
  if (localStorage.getItem('pos_lite_sounds_muted') === 'true') return;
  if (localStorage.getItem('pos_notifications_muted') === 'true') return;
  const profile = profileOverride || localStorage.getItem('pos_sound_theme_action') || 'pop_bubble';
  if (profile === 'off') return;

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const ctx = audioCtx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (profile === 'click_switch') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.03);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.start(now);
      osc.stop(now + 0.03);
    } else if (profile === 'tap_wooden') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(650, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.04);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.25, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (profile === 'beep_soft') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1046.50, now); // C6
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (profile === 'whoosh_subtle') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.04);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (profile === 'camera_snap') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1800, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.025);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.001);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      osc.start(now);
      osc.stop(now + 0.025);
    } else if (profile === 'soft_pebble') {
      // Gõ đá cuội Zen êm
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.035);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.start(now);
      osc.stop(now + 0.035);
    } else if (profile === 'water_ripple') {
      // Gợn sóng nước lăn tăn
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.05);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (profile === 'paper_turn') {
      // Lật trang sổ giấy mịn
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(700, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.03);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.001);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.start(now);
      osc.stop(now + 0.03);
    } else {
      // Default: pop_bubble
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.25, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.07);
    }
  } catch (e) { }
};

export const playNotificationSound = () => {
  if (localStorage.getItem('pos_lite_sounds_muted') === 'true') return;
  if (localStorage.getItem('pos_notifications_muted') === 'true') return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const ctx = audioCtx;
    const playTone = (freq, time, duration, volume = 0.25) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(volume, time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
      osc.start(time);
      osc.stop(time + duration);
    };
    const now = ctx.currentTime;
    playTone(440.00, now, 0.5, 0.25);
    playTone(349.23, now + 0.35, 0.8, 0.22);
  } catch (e) { }
};

export const playErrorSound = (profileOverride) => {
  if (localStorage.getItem('pos_lite_sounds_muted') === 'true') return;
  if (localStorage.getItem('pos_notifications_muted') === 'true') return;
  const profile = profileOverride || localStorage.getItem('pos_sound_theme_error') || 'buzz_low';
  if (profile === 'off') return;

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const ctx = audioCtx;
    const now = ctx.currentTime;

    const playTone = (freq, time, duration, volume = 0.25, type = 'sawtooth') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(volume, time + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
      osc.start(time);
      osc.stop(time + duration);
    };

    if (profile === 'glass_bonk') {
      playTone(350, now, 0.12, 0.25, 'triangle');
      playTone(180, now + 0.04, 0.15, 0.2, 'sine');
    } else if (profile === 'chord_warn') {
      playTone(311.13, now, 0.25, 0.2, 'sawtooth'); // Eb4
      playTone(261.63, now, 0.25, 0.2, 'sawtooth'); // C4
    } else {
      // Default: buzz_low
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.15);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  } catch (e) { }
};

export const playTabSound = () => {
  if (localStorage.getItem('pos_lite_sounds_muted') === 'true') return;
  if (localStorage.getItem('pos_notifications_muted') === 'true') return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const ctx = audioCtx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(950, now);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.25, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.start(now);
    osc.stop(now + 0.045);
  } catch (e) { }
};

export const playTypingSound = (profileOverride) => {
  if (localStorage.getItem('pos_lite_sounds_muted') === 'true') return;
  if (localStorage.getItem('pos_notifications_muted') === 'true') return;
  if (localStorage.getItem('pos_typing_sound_enabled') === 'false') return;
  const profile = profileOverride || localStorage.getItem('pos_sound_theme_typing') || 'mechanical';
  if (profile === 'off') return;

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const ctx = audioCtx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (profile === 'typewriter') {
      // Vintage typewriter mechanical strike
      const pitch = 2200 + Math.random() * 600;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.02);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.001);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
      osc.start(now);
      osc.stop(now + 0.02);
    } else if (profile === 'soft_click') {
      // Subtle membrane / bubble tap
      const pitch = 850 + Math.random() * 200;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.03);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.start(now);
      osc.stop(now + 0.03);
    } else if (profile === 'thock_deep') {
      // Deep thocky switch (Gateron Oil King / Ink Black feel)
      const pitch = 500 + Math.random() * 150;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.04);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (profile === 'bubble_typing') {
      // Water bubble droplet typing
      const pitch = 700 + Math.random() * 400;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 1.5, now + 0.02);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.001);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
      osc.start(now);
      osc.stop(now + 0.02);
    } else if (profile === 'retro_beep') {
      // 8-bit retro computer key
      const pitch = 900 + Math.random() * 200;
      osc.type = 'square';
      osc.frequency.setValueAtTime(pitch, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.001);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
      osc.start(now);
      osc.stop(now + 0.02);
    } else {
      // Default: mechanical blue / brown switch crisp click
      const pitch = 1700 + Math.random() * 500;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.025);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.001);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      osc.start(now);
      osc.stop(now + 0.025);
    }
  } catch (e) { }
};


// Bounded LRU in-memory cache for audio buffers (0ms TTS delay without unbounded RAM growth)
const MAX_TTS_RAM_ENTRIES = 80;
const ttsAudioCache = {};
const setTtsCacheEntry = (key, value) => {
  if (key in ttsAudioCache) {
    delete ttsAudioCache[key];
  }
  ttsAudioCache[key] = value;
  const keys = Object.keys(ttsAudioCache);
  if (keys.length > MAX_TTS_RAM_ENTRIES) {
    const excess = keys.length - MAX_TTS_RAM_ENTRIES;
    for (let i = 0; i < excess; i++) {
      delete ttsAudioCache[keys[i]];
    }
  }
};
let audioCtx = null;
const activeBufferSources = new Set();
let activeTraditionalAudio = null;

export const stopAllTTS = () => {
  try {
    currentSequenceId++;
    activeBufferSources.forEach(src => {
      try {
        src.stop(0);
        src.disconnect();
      } catch { }
    });
    activeBufferSources.clear();

    if (activeTraditionalAudio) {
      try {
        activeTraditionalAudio.pause();
        activeTraditionalAudio.currentTime = 0;
      } catch { }
      activeTraditionalAudio = null;
    }

    if (typeof window !== 'undefined' && window.currentTtsSequence) {
      try { window.currentTtsSequence.audio1?.pause(); } catch { }
      try { window.currentTtsSequence.audio2?.pause(); } catch { }
      window.currentTtsSequence = null;
    }
  } catch (e) {
    console.error("stopAllTTS error:", e);
  }
};

const getAudioContext = () => {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    try {
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'none';
      }
    } catch { }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
};

// Play an AudioBuffer via Web Audio API for zero latency
// Note: Speed rate is already natively synthesized into the audio file by Edge-TTS SSML,
// so Web Audio playbackRate must be 1.0 to avoid double-speed distortion and clipped endings.
const playAudioBuffer = (audioBuffer, rate = 1.0) => {
  try {
    const ctx = getAudioContext();
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.playbackRate.value = 1.0;
    source.connect(ctx.destination);
    activeBufferSources.add(source);
    source.onended = () => {
      activeBufferSources.delete(source);
    };
    source.start(0);
    return source;
  } catch (e) {
    console.error("playAudioBuffer failed", e);
    return null;
  }
};

export const getActiveTtsVoiceConfig = () => {
  if (typeof localStorage === 'undefined') {
    return {
      mode: 'female',
      voiceParam: 'edge-vi-female',
      citVoiceId: '',
      isCit: false,
      citUrl: 'http://127.0.0.1:8001',
      citKey: '',
      citTemp: 0.8,
      activeRate: 1.4
    };
  }
  const mode = localStorage.getItem('pos_tts_mode') || 'female';
  const citUrl = (localStorage.getItem('pos_cit_base_url') || 'http://127.0.0.1:8001').trim() || 'http://127.0.0.1:8001';
  const citKey = (localStorage.getItem('pos_cit_api_key') || '').trim();
  const citTemp = parseFloat(localStorage.getItem('pos_cit_temperature') || '0.8') || 0.8;
  const selectedVoice = localStorage.getItem('pos_selected_voice') || '';

  if (mode === 'cit' || selectedVoice.startsWith('cit:')) {
    const citVoiceId = selectedVoice.startsWith('cit:')
      ? selectedVoice.slice(4).trim()
      : (localStorage.getItem('pos_cit_voice_id') || 'Hải Đăng').trim();
    const finalVoiceId = citVoiceId || 'Hải Đăng';
    const citRate = parseFloat(localStorage.getItem('pos_cit_speech_rate') || '1.0') || 1.0;
    return {
      mode: 'cit',
      voiceParam: `cit:${finalVoiceId}`,
      citVoiceId: finalVoiceId,
      isCit: true,
      citUrl,
      citKey,
      citTemp,
      activeRate: citRate
    };
  }

  const isMale = mode === 'male' || selectedVoice === 'edge-vi-male';
  const edgeRate = parseFloat(localStorage.getItem('pos_speech_rate') || '1.4') || 1.4;
  return {
    mode: isMale ? 'male' : 'female',
    voiceParam: isMale ? 'edge-vi-male' : 'edge-vi-female',
    citVoiceId: '',
    isCit: false,
    citUrl,
    citKey,
    citTemp,
    activeRate: edgeRate
  };
};

export const buildTtsAudioUrl = ({ baseUrl, text, voiceParam, rate, pitch, temp, category }) => {
  const cleanBase = (baseUrl || getDynamicBaseUrl()).replace(/\/+$/, '');
  const isCit = typeof voiceParam === 'string' && voiceParam.startsWith('cit:');
  const effectivePitch = isCit ? '0' : (pitch ?? '0');
  const catParam = category ? `&category=${encodeURIComponent(category)}` : '';
  let extraCitParams = '';
  if (isCit && typeof localStorage !== 'undefined') {
    const citUrl = (localStorage.getItem('pos_cit_base_url') || 'http://127.0.0.1:8001').trim();
    const citKey = (localStorage.getItem('pos_cit_api_key') || '').trim();
    const citTemp = temp ?? (parseFloat(localStorage.getItem('pos_cit_temperature') || '0.8') || 0.8);
    extraCitParams += `&temp=${encodeURIComponent(citTemp)}`;
    if (citUrl && citUrl !== 'http://127.0.0.1:8001') {
      extraCitParams += `&cit_url=${encodeURIComponent(citUrl)}`;
    }
    if (citKey) {
      extraCitParams += `&cit_key=${encodeURIComponent(citKey)}`;
    }
  }
  return `${cleanBase}/api/tts?text=${encodeURIComponent(text)}&voice=${encodeURIComponent(voiceParam)}&rate=${encodeURIComponent(rate)}&pitch=${encodeURIComponent(effectivePitch)}${catParam}${extraCitParams}`;
};

const getCacheName = (voiceParam = '') => {
  if (voiceParam && typeof voiceParam === 'string') {
    if (voiceParam.startsWith('cit:')) {
      const voicePart = voiceParam.split('_')[0].slice(4);
      const slug = removeAccents(voicePart).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'default';
      return `lyang-tts-audio-cache-cit-${slug}-v1`;
    }
    if (voiceParam.includes('male') && !voiceParam.includes('female')) return 'lyang-tts-audio-cache-male-v2';
    if (voiceParam.includes('female')) return 'lyang-tts-audio-cache-female-v2';
  }
  const { voiceParam: activeVoice, isCit } = getActiveTtsVoiceConfig();
  if (isCit) {
    const slug = removeAccents(activeVoice.slice(4)).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'default';
    return `lyang-tts-audio-cache-cit-${slug}-v1`;
  }
  return activeVoice === 'edge-vi-male' ? 'lyang-tts-audio-cache-male-v2' : 'lyang-tts-audio-cache-female-v2';
};

const loadAndCacheAudio = async (audioUrl, cacheKey, priority = 'auto') => {
  try {
    const currentCacheName = getCacheName(cacheKey);

    // For low-priority background precaching, write directly to disk cache
    // and skip memory-heavy decoding to prevent RAM ballooning when AudioContext resumes
    if (priority === 'low') {
      let cacheObj = null;
      if (typeof caches !== 'undefined') {
        try {
          cacheObj = await caches.open(currentCacheName);
          const cachedResponse = await cacheObj.match(audioUrl);
          if (cachedResponse) {
            return true;
          }
        } catch (err) {
          cacheObj = null;
        }
      }
      const resAxios = await axios.get(audioUrl, { responseType: 'arraybuffer' });
      if (resAxios.data && resAxios.data.byteLength >= 100) {
        if (cacheObj) {
          try {
            const responseObj = new Response(resAxios.data, {
              headers: { 'Content-Type': 'audio/mpeg' }
            });
            await cacheObj.put(audioUrl, responseObj);
          } catch (err) {
            console.warn("Low-priority Cache API write failed:", err);
          }
        }
        return true;
      }
      throw new Error("Empty audio response");
    }

    if (ttsAudioCache[cacheKey]) {
      return ttsAudioCache[cacheKey];
    }

    const loadPromise = (async () => {
      let arrayBuffer = null;
      let cachedResponse = null;

      // 1. Try to read from browser's Cache API first
      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(currentCacheName);
          cachedResponse = await cache.match(audioUrl);
          if (cachedResponse) {
            const buf = await cachedResponse.arrayBuffer();
            if (buf && buf.byteLength >= 100) {
              arrayBuffer = buf;
            } else {
              // Delete corrupted / 0-byte cache entry from Cache API
              await cache.delete(audioUrl);
              cachedResponse = null;
            }
          }
        } catch (err) {
          console.warn("Cache API matching failed:", err);
        }
      }

      if (!arrayBuffer) {
        // 2. If not in Cache API, fetch from backend via Axios (bypasses Tauri CORS/Mixed Content)
        const resAxios = await axios.get(audioUrl, { responseType: 'arraybuffer' });
        arrayBuffer = resAxios.data;

        // Save to browser cache for future page loads only if valid
        if (typeof caches !== 'undefined' && arrayBuffer && arrayBuffer.byteLength >= 100) {
          try {
            const cache = await caches.open(currentCacheName);
            const responseObj = new Response(arrayBuffer, {
              headers: { 'Content-Type': 'audio/mpeg' }
            });
            await cache.put(audioUrl, responseObj);
          } catch (err) {
            console.warn("Cache API writing failed:", err);
          }
        }
      }

      if (!arrayBuffer || arrayBuffer.byteLength < 100) {
        return null;
      }

      const ctx = getAudioContext();
      const rawAudioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
      const audioBuffer = trimAudioBuffer(ctx, rawAudioBuffer);
      setTtsCacheEntry(cacheKey, audioBuffer);
      return audioBuffer;
    })();

    setTtsCacheEntry(cacheKey, loadPromise);
    return await loadPromise;
  } catch (e) {
    console.error("loadAndCacheAudio failed", e);
    delete ttsAudioCache[cacheKey];
    if (priority === 'low') {
      throw e;
    }
    return null;
  }
};

/**
 * Trim leading and trailing silence from AudioBuffer (Edge-TTS adds ~150-300ms silence padding)
 */
const trimAudioBuffer = (ctx, buffer) => {
  try {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const length = buffer.length;
    // -50dB threshold to detect gentle word endings (t, c, p, ch, n, nh)
    const threshold = 0.003;

    let start = 0;
    let end = length - 1;

    // Find first non-silent sample across channels
    outerStart: for (let i = 0; i < length; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        if (Math.abs(buffer.getChannelData(ch)[i]) > threshold) {
          start = Math.max(0, i - Math.floor(sampleRate * 0.04)); // keep 40ms attack margin
          break outerStart;
        }
      }
    }

    // Find last non-silent sample across channels
    outerEnd: for (let i = length - 1; i >= 0; i--) {
      for (let ch = 0; ch < numChannels; ch++) {
        if (Math.abs(buffer.getChannelData(ch)[i]) > threshold) {
          end = Math.min(length - 1, i + Math.floor(sampleRate * 0.08)); // keep 80ms release margin so word tail is complete
          break outerEnd;
        }
      }
    }

    const trimmedLength = end - start + 1;
    if (trimmedLength <= 0 || (start === 0 && end === length - 1)) {
      return buffer;
    }

    const trimmedBuffer = ctx.createBuffer(numChannels, trimmedLength, sampleRate);
    for (let ch = 0; ch < numChannels; ch++) {
      const channelData = buffer.getChannelData(ch).subarray(start, end + 1);
      trimmedBuffer.copyToChannel(channelData, ch);
    }
    return trimmedBuffer;
  } catch (err) {
    return buffer;
  }
};

const getDynamicBaseUrl = () => {
  const defaultPort = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_BACKEND_PORT) || ((typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV) ? '3579' : '3579');
  let baseUrl = axios.defaults.baseURL || `http://localhost:${defaultPort}`;
  if (baseUrl.includes('localhost') && typeof window !== 'undefined' && window.location && window.location.hostname && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' && !window.location.hostname.includes('tauri')) {
    baseUrl = baseUrl.replace('localhost', window.location.hostname);
  }
  return baseUrl;
};

export const cleanNumberToViText = (numIn) => {
  let n = Math.round(numIn);
  if (n === 0) return "không";

  const convertNumber = (val) => {
    let num = Math.round(val);
    const units = ["", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
    if (num === 0) return "không";
    if (num < 0) return "âm " + convertNumber(Math.abs(num));

    let text = "";
    if (num >= 1000000000) {
      text += convertNumber(Math.floor(num / 1000000000)) + " tỷ ";
      num %= 1000000000;
    }
    if (num >= 1000000) {
      text += convertNumber(Math.floor(num / 1000000)) + " triệu ";
      num %= 1000000;
    }
    if (num >= 1000) {
      text += convertNumber(Math.floor(num / 1000)) + " nghìn ";
      num %= 1000;
    }
    if (num >= 100) {
      text += units[Math.floor(num / 100)] + " trăm ";
      num %= 100;
      if (num > 0 && num < 10) {
        text += "lẻ ";
      }
    }
    if (num >= 10) {
      const ten = Math.floor(num / 10);
      const unit = num % 10;
      if (ten === 1) {
        text += "mười ";
      } else {
        text += units[ten] + " mươi ";
      }
      if (unit === 1) {
        text += ten === 1 ? "một" : "mốt";
      } else if (unit === 5) {
        text += "lăm";
      } else if (unit > 0) {
        text += units[unit];
      }
    } else if (num > 0) {
      text += units[num];
    }
    return text.trim();
  };

  const raw = convertNumber(n);
  return raw || "không";
};

export const numberToViText = (numIn) => {
  return cleanNumberToViText(numIn);
};

let activePrecacheSessionId = 0;

export const cancelPrecacheCommonTTS = () => {
  activePrecacheSessionId++;
  if (typeof window !== 'undefined') {
    window.ttsPrecacheProgress = { completed: 0, total: 0, active: false, cancelled: true };
    window.dispatchEvent(new CustomEvent('tts-precache-progress', {
      detail: { completed: 0, total: 0, active: false, cancelled: true }
    }));
  }
};

export const clearTTSAudioCache = async () => {
  try {
    cancelPrecacheCommonTTS();

    // 1. Clear in-memory AudioBuffer cache
    Object.keys(ttsAudioCache).forEach(k => delete ttsAudioCache[k]);

    // 2. Clear Browser Cache API
    if (typeof caches !== 'undefined') {
      try {
        const cacheNames = await caches.keys();
        for (const name of cacheNames) {
          if (name.includes('tts') || name.includes('lyang-tts')) {
            await caches.delete(name);
          }
        }
      } catch (e) {
        console.warn("Failed to clear Cache API:", e);
      }
    }

    // 3. Clear Backend disk cache
    const baseUrl = getDynamicBaseUrl();
    await axios.post(`${baseUrl.replace(/\/+$/, '')}/api/tts/clear`).catch(() => null);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pos-notify', {
        detail: { message: "Đã xóa toàn bộ bộ nhớ đệm âm thanh thành công!", type: 'success' }
      }));
    }
    return true;
  } catch (err) {
    console.error("clearTTSAudioCache error:", err);
    return false;
  }
};

export const decomposeCurrencyToCachedTokens = (numIn, template = "dạ {amount} đồng", partnerDisplay = "") => {
  const n = Math.round(Number(numIn) || 0);
  if (n <= 0) return [];

  const units = ["", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
  const threeDigitsToTokens = (val) => {
    const out = [];
    let rem = Math.round(val);
    if (rem >= 100) {
      const h = Math.floor(rem / 100);
      out.push(`${units[h]} trăm`);
      rem %= 100;
      if (rem > 0 && rem < 10) {
        out.push("lẻ");
      }
    }
    if (rem > 0) {
      out.push(cleanNumberToViText(rem));
    }
    return out;
  };

  const numTokens = [];
  let rem = n;
  if (rem >= 1000000000) {
    const b = Math.floor(rem / 1000000000);
    numTokens.push(...threeDigitsToTokens(b), "tỷ");
    rem %= 1000000000;
  }
  if (rem >= 1000000) {
    const m = Math.floor(rem / 1000000);
    numTokens.push(...threeDigitsToTokens(m), "triệu");
    rem %= 1000000;
  }
  if (rem >= 1000) {
    const k = Math.floor(rem / 1000);
    numTokens.push(...threeDigitsToTokens(k), "nghìn");
    rem %= 1000;
  }
  if (rem > 0) {
    numTokens.push(...threeDigitsToTokens(rem));
  }

  const parts = (template || "dạ {amount} đồng").split("{amount}");
  const replacePartner = (s) =>
    (s || "")
      .replace(/{partner}/gi, partnerDisplay || "quý khách")
      .replace(/{customer}/gi, partnerDisplay || "quý khách")
      .trim();

  const prefix = replacePartner(parts[0]);
  const suffix = replacePartner(parts[1]);

  const seq = [];
  if (prefix) seq.push({ text: prefix, gap: 0.03 });
  numTokens.forEach((tok) => {
    seq.push({ text: tok, gap: 0.025 });
  });
  if (suffix) seq.push({ text: suffix, gap: 0.025 });
  return seq;
};

export const precacheCommonTTS = (products = [], options = {}) => {
  try {
    if (localStorage.getItem('pos_tts_mode') === 'off') return;
    const { voiceParam: activeVoice, isCit, citVoiceId, citTemp, activeRate: rate } = getActiveTtsVoiceConfig();

    // When CIT Voice Studio is selected, do not automatically fire hundreds of local AI requests
    // on POS page mount unless explicitly triggered by the user in Settings (or options.force = true).
    if (isCit && options.isAutoInit && !options.force) {
      return;
    }

    const currentSessionId = ++activePrecacheSessionId;
    const pitch = isCit ? `t_${citTemp}` : (localStorage.getItem("pos_speech_pitch") || "0");
    const baseUrl = getDynamicBaseUrl();

    // For CIT Voice Studio, only precache the currently selected CIT voice sequentially.
    // For Edge-TTS, precache active voice first, then secondary voice.
    const secondaryVoice = activeVoice === 'edge-vi-female' ? 'edge-vi-male' : 'edge-vi-female';
    const voicesToCache = options.voice
      ? [options.voice]
      : (isCit ? [activeVoice] : [activeVoice, secondaryVoice]);

    // 1. Basic numbers (Default for CIT: saved pos_cit_precache_limit or 100; Default for Edge: 1000)
    const defaultLimit = isCit
      ? (parseInt(localStorage.getItem("pos_cit_precache_limit") || "100", 10) || 100)
      : 1000;
    const maxNumbers = options.limitNumbers || defaultLimit;
    const qtyTexts = [];
    for (let i = 1; i <= maxNumbers; i++) {
      qtyTexts.push(numberToViText(i));
    }

    // Add currency & number building blocks so total invoice amounts can be spliced 100% offline even when CIT Voice Studio is closed
    const currencyBuildingBlocks = [
      "không", "lẻ", "nghìn", "triệu", "tỷ", "đồng", "dạ",
      "một trăm", "hai trăm", "ba trăm", "bốn trăm", "năm trăm",
      "sáu trăm", "bảy trăm", "tám trăm", "chín trăm"
    ];
    currencyBuildingBlocks.forEach(tok => {
      if (!qtyTexts.includes(tok)) {
        qtyTexts.push(tok);
      }
    });

    // Common system phrases for POS & Packing
    const systemTexts = [];
    const curTpl = (localStorage.getItem("pos_tts_currency_template") || "dạ {amount} đồng").split("{amount}");
    const commonPhrases = [
      localStorage.getItem("pos_tts_thankyou_template") || "Cảm ơn quý khách",
      "Cảm ơn quý khách",
      "Đã xóa",
      "Đã soạn",
      "Soạn hàng",
      "Đã soạn xong",
      "Trả hàng",
      "số tiền của quý khách là",
      (curTpl[0] || "").replace(/{partner}|{customer}/gi, "quý khách").trim(),
      (curTpl[1] || "").replace(/{partner}|{customer}/gi, "quý khách").trim()
    ];
    commonPhrases.forEach(phrase => {
      if (phrase && !systemTexts.includes(phrase) && !qtyTexts.includes(phrase)) {
        systemTexts.push(phrase);
      }
    });

    // 2. Pre-cache raw alias and unique units for active products
    const aliasTexts = [];
    if (products && Array.isArray(products)) {
      products.forEach(p => {
        if (p.alias && p.alias.trim()) {
          const alias = p.alias.trim();
          if (!aliasTexts.includes(alias)) {
            aliasTexts.push(alias);
          }
        }
        const unit = (p.unit || p.product_unit || "").trim();
        if (unit && !aliasTexts.includes(unit)) {
          aliasTexts.push(unit);
        }
      });
    }

    // Build combination list: for CIT put product aliases & system phrases FIRST (most important), then numbers!
    const queueItems = [];
    voicesToCache.forEach(voiceParam => {
      if (isCit) {
        systemTexts.forEach(text => {
          queueItems.push({ voiceParam, text, category: 'he_thong' });
        });
        aliasTexts.forEach(text => {
          queueItems.push({ voiceParam, text, category: 'alias' });
        });
        qtyTexts.forEach(text => {
          queueItems.push({ voiceParam, text, category: 'so_luong' });
        });
      } else {
        qtyTexts.forEach(text => {
          queueItems.push({ voiceParam, text, category: 'so_luong' });
        });
        aliasTexts.forEach(text => {
          queueItems.push({ voiceParam, text, category: 'alias' });
        });
        systemTexts.forEach(text => {
          queueItems.push({ voiceParam, text, category: 'he_thong' });
        });
      }
    });

    // Helper to dispatch progress events
    const dispatchProgress = (completed, total, active, currentText = "", error = "") => {
      if (typeof window !== 'undefined') {
        window.ttsPrecacheProgress = { completed, total, active, currentText, error };
        window.dispatchEvent(new CustomEvent('tts-precache-progress', {
          detail: { completed, total, active, currentText, error }
        }));
      }
    };

    // 3. Queue audio requests with concurrency limit (CIT Voice Studio processes 1 request at a time)
    let index = 0;
    let completedCount = 0;
    let consecutiveErrors = 0;
    const totalCount = queueItems.length;
    if (totalCount === 0) return;
    const maxConcurrency = isCit ? 1 : 4;

    dispatchProgress(0, totalCount, true);

    const loadNext = async () => {
      if (currentSessionId !== activePrecacheSessionId) {
        return; // Session was cancelled or replaced
      }
      if (index >= totalCount) {
        if (completedCount >= totalCount) {
          dispatchProgress(completedCount, totalCount, false);
          if (typeof window !== 'undefined') {
            const voiceLabel = isCit ? `CIT Voice (${citVoiceId})` : 'Edge Neural AI';
            window.dispatchEvent(new CustomEvent('pos-notify', {
              detail: { message: `Đã tải xong ${totalCount} file âm thanh Offline cho ${voiceLabel}!`, type: 'success' }
            }));
          }
        }
        return;
      }

      const item = queueItems[index++];
      const { voiceParam, text, category } = item;
      const cacheKey = `${voiceParam}_${rate}_${pitch}_${text}`;
      const audioUrl = buildTtsAudioUrl({ baseUrl, text, voiceParam, rate, pitch, category });

      try {
        await loadAndCacheAudio(audioUrl, cacheKey, 'low');
        consecutiveErrors = 0;
      } catch (err) {
        consecutiveErrors++;
        console.error("Failed to load/decode audio for precaching:", text, err);
        if (isCit && consecutiveErrors >= 3) {
          activePrecacheSessionId++;
          const errMsg = "Không kết nối được CIT Voice Studio (127.0.0.1:8001). Vui lòng mở CIT Voice Studio trước khi tải Cache!";
          dispatchProgress(completedCount, totalCount, false, "", errMsg);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('pos-notify', {
              detail: { message: errMsg, type: 'error' }
            }));
          }
          return;
        }
      }

      if (currentSessionId !== activePrecacheSessionId) return;

      completedCount++;
      dispatchProgress(completedCount, totalCount, true, text);

      if (completedCount >= totalCount) {
        dispatchProgress(completedCount, totalCount, false);
        if (typeof window !== 'undefined') {
          const voiceLabel = isCit ? `CIT Voice (${citVoiceId})` : 'Edge Neural AI';
          window.dispatchEvent(new CustomEvent('pos-notify', {
            detail: { message: `Đã tải xong ${totalCount} file âm thanh Offline cho ${voiceLabel}!`, type: 'success' }
          }));
        }
      } else {
        setTimeout(loadNext, isCit ? 5 : 15);
      }
    };

    // Run initial batch
    for (let i = 0; i < Math.min(maxConcurrency, totalCount); i++) {
      loadNext();
    }
  } catch (e) {
    console.error("Precache TTS failed", e);
  }
};

export const checkMissingTTSCache = (products = []) => {
  return { missingCount: 0, totalNeeded: 0, details: [] };
};

export const precacheAmounts = (totalAmount, partnerName = "") => {
  try {
    const { voiceParam, isCit, citTemp, activeRate: rate } = getActiveTtsVoiceConfig();
    const pitch = isCit ? `t_${citTemp}` : (localStorage.getItem("pos_speech_pitch") || "0");
    const baseUrl = getDynamicBaseUrl();

    // Clean up old dynamic entries in ttsAudioCache to prevent memory leak (RAM overflow)
    Object.keys(ttsAudioCache).forEach(key => {
      if (key.includes("số tiền của") || key.includes("dạ ")) {
        delete ttsAudioCache[key];
      }
    });

    const cleanPartner = (partnerName || "").trim();
    const isRealPartner = cleanPartner &&
      cleanPartner.toLowerCase() !== "khách lẻ" &&
      cleanPartner.toLowerCase() !== "khách vãng lai" &&
      cleanPartner.toLowerCase() !== "ncc vãng lai";
    const partnerDisplay = isRealPartner ? cleanPartner : "";

    const textsToCache = [];
    const finalAmount = Math.round(Number(totalAmount) || 0);
    if (finalAmount <= 0) return;

    // Total Amount Text
    const disablePartnerTemplate = localStorage.getItem("pos_tts_disable_partner_template") === "true";
    const finalPartnerDisplay = disablePartnerTemplate ? "" : partnerDisplay;
    const totalTemplate = finalPartnerDisplay
      ? (localStorage.getItem("pos_tts_currency_partner_template") || "dạ {amount} đồng")
      : (localStorage.getItem("pos_tts_currency_template") || "dạ {amount} đồng");
    const totalViText = totalTemplate
      .replace("{amount}", cleanNumberToViText(finalAmount))
      .replace(/{partner}/gi, finalPartnerDisplay || "quý khách")
      .replace(/{customer}/gi, finalPartnerDisplay || "quý khách");
    textsToCache.push(totalViText);

    textsToCache.forEach(text => {
      const cacheKey = `${voiceParam}_${rate}_${pitch}_${text}`;
      if (!ttsAudioCache[cacheKey]) {
        const audioUrl = buildTtsAudioUrl({ baseUrl, text, voiceParam, rate, pitch, category: 'so_tien' });
        loadAndCacheAudio(audioUrl, cacheKey, 'high');
      }
    });

  } catch (e) {
    console.error("Precache amounts TTS failed", e);
  }
};

export const fallbackBrowserSpeech = (text) => {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'vi-VN';
      utterance.rate = 1.0;
      const voices = window.speechSynthesis.getVoices() || [];
      const viVoice = voices.find(v => v.lang && v.lang.toLowerCase().replace('_', '-').includes('vi'));
      if (viVoice) utterance.voice = viVoice;
      window.speechSynthesis.speak(utterance);
    }
  } catch (e) {
    console.warn("Browser SpeechSynthesis fallback failed:", e);
  }
};


let lastSpokenText = "";
let lastSpokenTime = 0;

export const speakNumber = (num, isCurrency = false, partnerName = "", customTemplate = "") => {
  if (localStorage.getItem('pos_tts_mode') === 'off') return;
  if (localStorage.getItem('pos_lite_sounds_muted') === 'true') return;
  if (localStorage.getItem('pos_notifications_muted') === 'true') return;
  try {
    // Clean partner name: ignore defaults like "Khách lẻ"
    const cleanPartner = (partnerName || "").trim();
    const isRealPartner = cleanPartner &&
      cleanPartner.toLowerCase() !== "khách lẻ" &&
      cleanPartner.toLowerCase() !== "khách vãng lai" &&
      cleanPartner.toLowerCase() !== "ncc vãng lai";
    const partnerDisplay = isRealPartner ? cleanPartner : "";

    let viText = "";
    let usedCurrencyTemplate = "";
    let finalPartnerDisplayForCurrency = "";
    if (typeof num === "string" && isNaN(Number(num))) {
      viText = num;
      if (partnerDisplay) {
        if (viText.includes("{partner}")) {
          viText = viText.replace(/{partner}/gi, partnerDisplay);
        } else if (viText.includes("{customer}")) {
          viText = viText.replace(/{customer}/gi, partnerDisplay);
        } else {
          viText = viText.replace(/quý khách/gi, partnerDisplay);
        }
      } else {
        viText = viText.replace(/\{partner\}/g, "quý khách").replace(/\{customer\}/g, "quý khách");
      }
    } else {
      if (isCurrency) {
        viText = cleanNumberToViText(num);
        const disablePartnerTemplate = localStorage.getItem("pos_tts_disable_partner_template") === "true";
        finalPartnerDisplayForCurrency = disablePartnerTemplate ? "" : partnerDisplay;
        usedCurrencyTemplate = customTemplate
          ? customTemplate
          : (finalPartnerDisplayForCurrency
            ? (localStorage.getItem("pos_tts_currency_partner_template") || "dạ {amount} đồng")
            : (localStorage.getItem("pos_tts_currency_template") || "dạ {amount} đồng"));

        viText = usedCurrencyTemplate
          .replace("{amount}", viText)
          .replace(/{partner}/gi, finalPartnerDisplayForCurrency || "quý khách")
          .replace(/{customer}/gi, finalPartnerDisplayForCurrency || "quý khách");
      } else {
        viText = numberToViText(num);
      }
    }

    const now = Date.now();
    if (viText === lastSpokenText && now - lastSpokenTime < 500) {
      return;
    }
    lastSpokenText = viText;
    lastSpokenTime = now;

    const { voiceParam, isCit, citTemp, activeRate: rate } = getActiveTtsVoiceConfig();
    const pitch = isCit ? `t_${citTemp}` : (localStorage.getItem("pos_speech_pitch") || "0");
    const baseUrl = getDynamicBaseUrl();

    const cacheKey = `${voiceParam}_${rate}_${pitch}_${viText}`;
    const cat = isCurrency ? 'so_tien' : (typeof num === 'number' || !isNaN(Number(num)) ? 'so_luong' : 'he_thong');
    const audioUrl = buildTtsAudioUrl({ baseUrl, text: viText, voiceParam, rate, pitch, temp: citTemp, category: cat });

    const tryOfflineCitCurrencyFallback = () => {
      if (isCit && isCurrency && !isNaN(Number(num)) && Number(num) > 0) {
        const tokens = decomposeCurrencyToCachedTokens(num, usedCurrencyTemplate, finalPartnerDisplayForCurrency);
        if (tokens.length > 0) {
          speakAudioSequence(tokens);
          return true;
        }
      }
      return false;
    };

    const playWithTraditionalAudio = async () => {
      try {
        const resBlob = await axios.get(audioUrl, { responseType: 'blob' });
        const blobUrl = URL.createObjectURL(resBlob.data);
        const audio = new Audio(blobUrl);
        activeTraditionalAudio = audio;
        try {
          if ('mediaSession' in navigator) {
            navigator.mediaSession.playbackState = 'none';
          }
        } catch { }
        audio.playbackRate = 1.0;
        audio.onended = () => {
          if (activeTraditionalAudio === audio) activeTraditionalAudio = null;
          try {
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
          } catch { }
          URL.revokeObjectURL(blobUrl);
        };
        audio.play().catch(err => {
          if (activeTraditionalAudio === audio) activeTraditionalAudio = null;
          console.error("Local backend TTS play failed...", err);
          URL.revokeObjectURL(blobUrl);
        });
      } catch (err) {
        if (!tryOfflineCitCurrencyFallback()) {
          console.error("Traditional Audio playback failed:", err);
        }
      }
    };

    const cached = ttsAudioCache[cacheKey];
    if (cached) {
      if (cached instanceof Promise) {
        return cached.then(buffer => {
          if (buffer) {
            return playAudioBuffer(buffer, 1.0);
          } else {
            return playWithTraditionalAudio();
          }
        }).catch(() => {
          return playWithTraditionalAudio();
        });
      } else {
        return playAudioBuffer(cached, 1.0);
      }
    } else {
      return loadAndCacheAudio(audioUrl, cacheKey, 'high').then(buffer => {
        if (buffer) {
          return playAudioBuffer(buffer, 1.0);
        } else {
          return playWithTraditionalAudio();
        }
      }).catch(() => {
        return playWithTraditionalAudio();
      });
    }

  } catch (e) {
    console.error("Speech synthesis failed", e);
  }
};

/**
 * Play a sequence of phrases sequentially (e.g. [product_alias, quantity])
 * ensuring each item hits precache independently and plays one after another with 0 latency.
 */
let currentSequenceId = 0;

export const speakAudioSequence = async (items = []) => {
  if (localStorage.getItem('pos_tts_mode') === 'off') return;
  if (localStorage.getItem('pos_lite_sounds_muted') === 'true') return;
  if (localStorage.getItem('pos_notifications_muted') === 'true') return;

  const validItems = items.filter(it => it !== null && it !== undefined && it !== "");
  if (validItems.length === 0) return;

  const seqId = ++currentSequenceId;
  const { voiceParam, isCit, citTemp, activeRate: rate } = getActiveTtsVoiceConfig();
  const pitch = isCit ? `t_${citTemp}` : (localStorage.getItem("pos_speech_pitch") || "0");
  const baseUrl = getDynamicBaseUrl();

  // Pre-resolve all texts and buffers in parallel with gap metadata
  const parsedItems = validItems.map((item, idx) => {
    let text = "";
    let customGap = undefined;
    let isNumeric = false;

    if (typeof item === "object" && item !== null && "text" in item) {
      text = typeof item.text === "number" || !isNaN(Number(item.text)) ? numberToViText(item.text) : item.text.toString().trim();
      customGap = item.gap;
      isNumeric = typeof item.text === "number" || !isNaN(Number(item.text));
    } else if (typeof item === "number" || !isNaN(Number(item))) {
      text = numberToViText(item);
      isNumeric = true;
    } else {
      text = item.toString().trim();
    }
    return { text, customGap, isNumeric };
  }).filter(it => Boolean(it.text));

  if (parsedItems.length === 0) return;

  const resolveSingleItem = async (item) => {
    const { text, customGap, isNumeric } = item;
    const cat = isNumeric ? 'so_luong' : 'alias';
    const cacheKey = `${voiceParam}_${rate}_${pitch}_${text}`;
    const audioUrl = buildTtsAudioUrl({ baseUrl, text, voiceParam, rate, pitch, category: cat });

    let buffer = ttsAudioCache[cacheKey];
    if (buffer instanceof Promise) {
      buffer = await buffer.catch(() => null);
    }
    if (!buffer) {
      buffer = await loadAndCacheAudio(audioUrl, cacheKey, 'high').catch(() => null);
    }
    return { text, customGap, isNumeric, buffer, audioUrl };
  };

  let buffers = [];
  if (isCit) {
    // Resolve sequentially when CIT Voice Studio is active (in case it needs to synthesize uncached items on-demand)
    for (const item of parsedItems) {
      buffers.push(await resolveSingleItem(item));
    }
  } else {
    buffers = await Promise.all(parsedItems.map(resolveSingleItem));
  }

  if (seqId !== currentSequenceId) return;

  // Check if all items are successfully decoded as AudioBuffers for continuous Web Audio scheduling
  const allBuffered = buffers.every(b => b.buffer);

  const rawGap = parseFloat(localStorage.getItem("pos_speech_gap") || "150");
  const defaultGapSeconds = (isNaN(rawGap) ? 150 : Math.max(0, rawGap)) / 1000;

  if (allBuffered) {
    const ctx = getAudioContext();
    let startTime = ctx.currentTime + 0.01;

    return new Promise((resolve) => {
      let completedCount = 0;
      for (let i = 0; i < buffers.length; i++) {
        if (seqId !== currentSequenceId) {
          resolve();
          return;
        }
        const { buffer, customGap, isNumeric } = buffers[i];
        const nextItem = buffers[i + 1];

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = 1.0;
        source.connect(ctx.destination);
        activeBufferSources.add(source);
        source.onended = () => {
          activeBufferSources.delete(source);
          completedCount++;
          if (completedCount >= buffers.length) {
            resolve();
          }
        };
        source.start(startTime);

        // Gap calculation: If current item is a number and next item is a unit/noun, make transition tight (20ms)
        let stepGap = defaultGapSeconds;
        if (customGap !== undefined) {
          stepGap = customGap;
        } else if (isNumeric && nextItem && !nextItem.isNumeric) {
          // Tight transition between quantity and unit (20ms instead of 150ms)
          stepGap = 0.02;
        }

        const duration = buffer.duration;
        startTime += duration + stepGap;
      }
    });
  } else {
    // Fallback: sequential playback
    for (const { text, buffer, audioUrl } of buffers) {
      if (seqId !== currentSequenceId) break;

      if (buffer) {
        await new Promise((resolve) => {
          try {
            const ctx = getAudioContext();
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.playbackRate.value = 1.0;
            source.connect(ctx.destination);
            activeBufferSources.add(source);
            source.onended = () => {
              activeBufferSources.delete(source);
              resolve();
            };
            source.start(0);
          } catch (err) {
            resolve();
          }
        });
      } else {
        await new Promise((resolve) => {
          try {
            const audio = new Audio(audioUrl);
            activeTraditionalAudio = audio;
            audio.playbackRate = 1.0;
            audio.onended = () => {
              if (activeTraditionalAudio === audio) activeTraditionalAudio = null;
              resolve();
            };
            audio.onerror = () => {
              if (activeTraditionalAudio === audio) activeTraditionalAudio = null;
              resolve();
            };
            audio.play().catch(() => resolve());
          } catch (e) {
            resolve();
          }
        });
      }
    }
  }
};

export const speakVi = (text) => speakNumber(text);

/**
 * Checks if a product or cart item is a fertilizer (phân bón, NPK, đạm, lân, kali, hữu cơ, etc.)
 */
export const isFertilizerProduct = (product) => {
  if (!product) return false;
  // Category id 2 is "Phân bón"
  if (product.category_id === 2 || product.category_id === '2') return true;

  // Category name check
  const catName = removeAccents(String(product.category_name || product.category || '')).toLowerCase();
  if (catName.includes('phan bon') || catName.includes('phan')) return true;

  // Name and alias check
  const text = removeAccents(String(`${product.name || product.product_name || ''} ${product.alias || ''}`)).toLowerCase();
  const fertRegex = /\b(phan|bon\s*la|npk|dam|lan|kali|dap|ure|huu\s*co|vi\s*luong|humic|dau\s*trau|yara|canxi\s*bo|phu\s*my)\b/i;
  return fertRegex.test(text);
};

/**
 * Filters and returns all fertilizer items currently in the cart
 */
export const getFertilizerItemsInCart = (cart = [], products = []) => {
  if (!Array.isArray(cart) || cart.length === 0) return [];
  return cart.filter((item) => {
    const prod = products?.find(p => p.id === (item.product_id || item.id));
    return isFertilizerProduct(prod) || isFertilizerProduct(item);
  });
};



