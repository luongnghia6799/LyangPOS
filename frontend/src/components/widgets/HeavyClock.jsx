import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { 
  Clock, Calendar as CalendarIcon, ChevronLeft, ChevronRight, 
  X, Sparkles, Moon, Sun, Compass, ChevronsLeft, ChevronsRight
} from 'lucide-react';
import { Lunar, Solar } from 'lunar-javascript';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';
import { useDrawerMotion } from '../../lib/modalMotion';

// Vietnamese translations for GanZhi (Can Chi)
const CAN_MAP = {
  '甲': 'Giáp', '乙': 'Ất', '丙': 'Bính', '丁': 'Đinh', '戊': 'Mậu',
  '己': 'Kỷ', '庚': 'Canh', '辛': 'Tân', '壬': 'Nhâm', '癸': 'Quý'
};

const CHI_MAP = {
  '子': 'Tý', '丑': 'Sửu', '寅': 'Dần', '卯': 'Mão', '辰': 'Thìn', '巳': 'Tỵ',
  '午': 'Ngọ', '未': 'Mùi', '申': 'Thân', '酉': 'Dậu', '戌': 'Tuất', '亥': 'Hợi'
};

const SHENGXIAO_MAP = {
  '鼠': 'Chuột (Tý)', '牛': 'Trâu (Sửu)', '虎': 'Cọp (Dần)', '兔': 'Mèo (Mão)',
  '龙': 'Rồng (Thìn)', '蛇': 'Rắn (Tỵ)', '马': 'Ngựa (Ngọ)', '羊': 'Dê (Mùi)',
  '猴': 'Khỉ (Thân)', '鸡': 'Gà (Dậu)', '狗': 'Chó (Tuất)', '猪': 'Heo (Hợi)'
};

const JIEQI_MAP = {
  '立春': 'Lập Xuân', '雨水': 'Vũ Thủy', '惊蛰': 'Kinh Trập', '春分': 'Xuân Phân',
  '清明': 'Thanh Minh', '谷雨': 'Cốc Vũ', '立夏': 'Lập Hạ', '小满': 'Tiểu Mãn',
  '芒种': 'Mang Chủng', '夏至': 'Hạ Chí', '小暑': 'Tiểu Thử', '大暑': 'Đại Thử',
  '立秋': 'Lập Thu', '处暑': 'Xử Thử', '白露': 'Bạch Lộ', '秋分': 'Thu Phân',
  '寒露': 'Hàn Lộ', '霜降': 'Sương Giáng', '立冬': 'Lập Đông', '小雪': 'Tiểu Tuyết',
  '大雪': 'Đại Tuyết', '冬至': 'Đông Chí', '小寒': 'Tiểu Hàn', '大寒': 'Đại Hàn'
};

const LUNAR_HOLIDAYS = {
  '1-1': 'Tết Nguyên Đán (Mùng 1)',
  '1-2': 'Tết Nguyên Đán (Mùng 2)',
  '1-3': 'Tết Nguyên Đán (Mùng 3)',
  '1-15': 'Tết Nguyên Tiêu (Rằm T.Giêng)',
  '3-3': 'Tết Hàn Thực',
  '3-10': 'Giỗ Tổ Hùng Vương',
  '4-15': 'Lễ Phật Đản',
  '5-5': 'Tết Đoan Ngọ (Diệt sâu bọ)',
  '7-7': 'Lễ Thất Tịch',
  '7-15': 'Lễ Vu Lan & Xá tội vong nhân',
  '8-15': 'Tết Trung Thu',
  '9-9': 'Tết Trùng Cửu',
  '10-10': 'Tết Thường Tân',
  '10-15': 'Tết Hạ Nguyên',
  '12-23': 'Ông Táo Chầu Trời',
  '12-30': 'Đêm Giao Thừa (Tất Niên)',
};

const SOLAR_HOLIDAYS = {
  '1-1': 'Tết Dương Lịch',
  '14-2': 'Lễ Tình Nhân (Valentine)',
  '8-3': 'Quốc tế Phụ nữ',
  '30-4': 'Giải phóng Miền Nam',
  '1-5': 'Quốc tế Lao Động',
  '1-6': 'Quốc tế Thiếu Nhi',
  '2-9': 'Quốc khánh Việt Nam',
  '20-10': 'Phụ nữ Việt Nam',
  '20-11': 'Nhà giáo Việt Nam',
  '24-12': 'Lễ Giáng Sinh (Noel)',
};

function translateGanZhi(str) {
  if (!str) return '';
  return str.split('').map(c => CAN_MAP[c] || CHI_MAP[c] || c).join(' ');
}

function translateShengXiao(str) {
  if (!str) return '';
  return SHENGXIAO_MAP[str] || str;
}

function translateJieQi(str) {
  if (!str) return '';
  return JIEQI_MAP[str] || str;
}

// Color and Theme Helper utilities for Calendar Sidepanel
function hexToRgba(hex, alpha = 1) {
  if (!hex || typeof hex !== 'string') return `rgba(45, 80, 22, ${alpha})`;
  let clean = hex.replace('#', '');
  if (clean.length === 3) clean = clean.split('').map(c => c + c).join('');
  if (clean.length !== 6) return `rgba(45, 80, 22, ${alpha})`;
  const num = parseInt(clean, 16);
  return `rgba(${num >> 16}, ${(num >> 8) & 0xff}, ${num & 0xff}, ${alpha})`;
}

function adjustColor(hex, percent) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return hex;
  let clean = hex.replace('#', '');
  if (clean.length === 3) clean = clean.split('').map(c => c + c).join('');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  let r = (num >> 16) + Math.round(255 * (percent / 100));
  let g = ((num >> 8) & 0x00FF) + Math.round(255 * (percent / 100));
  let b = (num & 0x0000FF) + Math.round(255 * (percent / 100));
  r = Math.min(255, Math.max(0, r));
  g = Math.min(255, Math.max(0, g));
  b = Math.min(255, Math.max(0, b));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function getCalendarTheme(config, isDark = false) {
  const hasCustomAccent = Boolean(config?.accentColor && config.accentColor !== 'default');
  const hasCustomBorder = Boolean(config?.borderColor && config.borderColor !== 'default');
  const hasCustomHeader = Boolean(config?.headerBg && config.headerBg !== 'default');

  // Read active Full Palette CSS variables from <html> so Lịch Vạn Niên follows the selected palette
  let domPrimary = '';
  let domAccent = '';
  if (typeof document !== 'undefined') {
    try {
      const cs = getComputedStyle(document.documentElement);
      const p = cs.getPropertyValue('--primary-color').trim();
      const a = cs.getPropertyValue('--accent-color').trim();
      if (/^#[0-9a-fA-F]{3,6}$/.test(p)) domPrimary = p;
      if (/^#[0-9a-fA-F]{3,6}$/.test(a)) domAccent = a;
    } catch {
      // ignore
    }
  }

  // Base primary (explicit accentColor > active Full Palette --primary-color > default)
  let primary = hasCustomAccent ? config.accentColor : (domPrimary || (isDark ? '#10b981' : '#2d5016'));
  let secondary = hasCustomBorder 
    ? config.borderColor 
    : (domAccent || (hasCustomAccent ? adjustColor(primary, 24) : (isDark ? '#d4a574' : '#8b6f47')));
  let headerBg = hasCustomHeader ? config.headerBg : null;

  const primaryDark = adjustColor(primary, -22);
  const primaryLight = adjustColor(primary, 26);
  const secondaryDark = adjustColor(secondary, -20);
  const secondaryLight = adjustColor(secondary, 22);

  // Surface background tints based on theme
  let drawerBg = isDark ? '#071510' : '#f4efe6';
  let headerSurface = isDark ? '#040e0a' : '#ebe3d5';
  let cardBg = isDark 
    ? 'linear-gradient(135deg, #0a1f16 0%, #071510 50%, #040e0a 100%)' 
    : 'linear-gradient(135deg, #ebe4d6 0%, #e5dcce 50%, #dfd3c3 100%)';
  let cellBg = isDark ? '#0c241b' : '#f5ede0';
  let navBg = isDark ? '#040e0a' : '#ebe3d5';
  let navBtnBg = isDark ? '#0f2e21' : '#dfd5c4';

  if (hasCustomAccent) {
    if (isDark) {
      drawerBg = adjustColor(primary, -88);
      headerSurface = adjustColor(primary, -92);
      navBg = adjustColor(primary, -92);
      navBtnBg = adjustColor(primary, -78);
      cellBg = adjustColor(primary, -84);
      cardBg = `linear-gradient(135deg, ${adjustColor(primary, -85)} 0%, ${adjustColor(primary, -90)} 50%, ${adjustColor(primary, -94)} 100%)`;
    } else {
      drawerBg = adjustColor(primary, 93);
      headerSurface = adjustColor(primary, 86);
      navBg = adjustColor(primary, 86);
      navBtnBg = adjustColor(primary, 76);
      cellBg = adjustColor(primary, 95);
      cardBg = `linear-gradient(135deg, ${adjustColor(primary, 88)} 0%, ${adjustColor(primary, 84)} 50%, ${adjustColor(primary, 80)} 100%)`;
    }
  }

  return {
    primary,
    primaryDark,
    primaryLight,
    secondary,
    secondaryDark,
    secondaryLight,
    headerBg,
    drawerBg,
    headerSurface,
    cardBg,
    cellBg,
    navBg,
    navBtnBg,
    hasCustomAccent
  };
}

// Calendar Sidepanel Drawer Component (Theme-driven reactive)
const CalendarModal = ({ isOpen, onClose, initialDate, cartColorConfig: propConfig }) => {
  const { isFlatTheme, backdropMotion, drawerMotion } = useDrawerMotion();
  const [viewDate, setViewDate] = useState(() => new Date(initialDate || new Date()));
  const [selectedDate, setSelectedDate] = useState(() => new Date(initialDate || new Date()));
  const [liveTime, setLiveTime] = useState(new Date());

  const [cartColorConfig, setCartColorConfig] = useState(() => {
    if (propConfig) return propConfig;
    try {
      return JSON.parse(localStorage.getItem('pos_cart_color_config') || '{}');
    } catch {
      return {};
    }
  });

  const [isDark, setIsDark] = useState(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark') || localStorage.getItem('theme') === 'dark';
  });

  // Sync propConfig
  useEffect(() => {
    if (propConfig) setCartColorConfig(propConfig);
  }, [propConfig]);

  // Synchronize color config across tabs and broadcast events
  useEffect(() => {
    const handleSync = (e) => {
      if (e.data?.type === 'CART_COLOR_CONFIG_UPDATED' || (e.data?.type === 'UI_SETTING_UPDATED' && e.data?.key === 'pos_cart_color_config')) {
        try {
          const parsed = typeof e.data.value === 'string' ? JSON.parse(e.data.value) : (e.data.config || e.data.value);
          if (parsed) setCartColorConfig(parsed);
        } catch {}
      }
    };
    const handleStorage = (e) => {
      if (e.key === 'pos_cart_color_config') {
        try {
          setCartColorConfig(JSON.parse(e.newValue || '{}'));
        } catch {}
      }
    };
    window.addEventListener('storage', handleStorage);
    let chan;
    try {
      chan = new BroadcastChannel('pos_data_sync');
      chan.addEventListener('message', handleSync);
    } catch {}

    return () => {
      window.removeEventListener('storage', handleStorage);
      if (chan) chan.close();
    };
  }, []);

  // Monitor Dark mode & active Full Palette changes
  const [paletteTick, setPaletteTick] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const syncDom = () => {
      const dark = document.documentElement.classList.contains('dark') || localStorage.getItem('theme') === 'dark';
      setIsDark(dark);
      setPaletteTick((t) => t + 1);
    };
    syncDom();
    const observer = new MutationObserver(syncDom);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-app-palette'] });
    window.addEventListener('storage', syncDom);
    return () => {
      observer.disconnect();
      window.removeEventListener('storage', syncDom);
    };
  }, [isOpen]);

  const theme = useMemo(() => {
    void paletteTick;
    return getCalendarTheme(cartColorConfig, isDark);
  }, [cartColorConfig, isDark, paletteTick]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(() => setLiveTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  const viewYear = viewDate.getFullYear();
  const viewMonth = viewDate.getMonth();

  const handlePrevMonth = () => setViewDate(new Date(viewYear, viewMonth - 1, 1));
  const handleNextMonth = () => setViewDate(new Date(viewYear, viewMonth + 1, 1));
  const handlePrevYear = () => setViewDate(new Date(viewYear - 1, viewMonth, 1));
  const handleNextYear = () => setViewDate(new Date(viewYear + 1, viewMonth, 1));
  const handleToday = () => {
    const now = new Date();
    setViewDate(now);
    setSelectedDate(now);
  };

  // Generate 42 days grid (6 weeks)
  const calendarGrid = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    let dayOfWeek = firstDay.getDay();
    let offset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

    const startDate = new Date(viewYear, viewMonth, 1 - offset);
    const days = [];

    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const isCurrentMonth = d.getMonth() === viewMonth;
      const lunar = Lunar.fromDate(d);
      const rawMonth = lunar?.getMonth ? lunar.getMonth() : (d.getMonth() + 1);
      const isLeap = rawMonth < 0;
      const lunarMonth = Math.abs(rawMonth);
      const lunarDay = lunar?.getDay ? lunar.getDay() : d.getDate();
      const isMung1 = lunarDay === 1;
      const isRam = lunarDay === 15;

      const lunarKey = `${lunarMonth}-${lunarDay}`;
      const solarKey = `${d.getDate()}-${d.getMonth() + 1}`;
      const holiday = LUNAR_HOLIDAYS[lunarKey] || SOLAR_HOLIDAYS[solarKey] || null;

      days.push({
        date: d,
        dayNumber: d.getDate(),
        isCurrentMonth,
        isToday: d.toDateString() === new Date().toDateString(),
        isSelected: d.toDateString() === selectedDate.toDateString(),
        isWeekend: d.getDay() === 0 || d.getDay() === 6,
        lunarDay,
        lunarMonth,
        isLeap,
        isMung1,
        isRam,
        holiday,
        lunarDisplay: isMung1 ? `${lunarDay}/${lunarMonth}` : `${lunarDay}`
      });
    }
    return days;
  }, [viewYear, viewMonth, selectedDate]);

  // Selected date detailed info
  const selectedDetails = useMemo(() => {
    const lunar = Lunar.fromDate(selectedDate);
    const rawMonth = lunar?.getMonth ? lunar.getMonth() : (selectedDate.getMonth() + 1);
    const isLeap = rawMonth < 0;
    const lunarMonth = Math.abs(rawMonth);
    const lunarDay = lunar?.getDay ? lunar.getDay() : selectedDate.getDate();
    const lunarYear = lunar?.getYear ? lunar.getYear() : selectedDate.getFullYear();

    const yearGanZhi = translateGanZhi(lunar?.getYearInGanZhi ? lunar.getYearInGanZhi() : '');
    const monthGanZhi = translateGanZhi(lunar?.getMonthInGanZhi ? lunar.getMonthInGanZhi() : '');
    const dayGanZhi = translateGanZhi(lunar?.getDayInGanZhi ? lunar.getDayInGanZhi() : '');
    const timeGanZhi = translateGanZhi(lunar?.getTimeInGanZhi ? lunar.getTimeInGanZhi() : '');
    const shengXiao = translateShengXiao(lunar?.getYearShengXiao ? lunar.getYearShengXiao() : '');
    const jieQi = translateJieQi(lunar?.getJieQi ? lunar.getJieQi() : '');

    const lunarKey = `${lunarMonth}-${lunarDay}`;
    const solarKey = `${selectedDate.getDate()}-${selectedDate.getMonth() + 1}`;
    const holiday = LUNAR_HOLIDAYS[lunarKey] || SOLAR_HOLIDAYS[solarKey] || null;

    const weekdayStr = selectedDate.toLocaleDateString('vi-VN', { weekday: 'long' });

    return {
      weekdayStr,
      solarStr: `${selectedDate.getDate().toString().padStart(2, '0')}/${(selectedDate.getMonth() + 1).toString().padStart(2, '0')}/${selectedDate.getFullYear()}`,
      solarDay: selectedDate.getDate(),
      solarMonth: selectedDate.getMonth() + 1,
      solarYear: selectedDate.getFullYear(),
      lunarDay,
      lunarMonth,
      lunarYear,
      isLeap,
      yearGanZhi,
      monthGanZhi,
      dayGanZhi,
      timeGanZhi,
      shengXiao,
      jieQi,
      holiday
    };
  }, [selectedDate]);

  const botanicalDrawerBg = isDark
    ? `radial-gradient(circle at 0% 0%, ${hexToRgba(theme.primary, 0.16)} 0%, transparent 48%), radial-gradient(circle at 100% 100%, ${hexToRgba(theme.secondary, 0.14)} 0%, transparent 52%)`
    : `radial-gradient(circle at 0% 0%, ${hexToRgba(theme.primary, 0.12)} 0%, transparent 48%), radial-gradient(circle at 100% 100%, ${hexToRgba(theme.secondary, 0.17)} 0%, transparent 52%)`;

  const botanicalCardBg = isDark
    ? `radial-gradient(circle at 100% 0%, ${hexToRgba(theme.secondary, 0.11)} 0%, transparent 55%), radial-gradient(circle at 0% 100%, ${hexToRgba(theme.primary, 0.12)} 0%, transparent 55%)`
    : `radial-gradient(circle at 100% 0%, ${hexToRgba(theme.secondary, 0.13)} 0%, transparent 55%), radial-gradient(circle at 0% 100%, ${hexToRgba(theme.primary, 0.08)} 0%, transparent 55%)`;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="calendar-drawer-root"
          {...(isFlatTheme
            ? backdropMotion
            : {
                initial: { opacity: 0 },
                animate: { opacity: 1, transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] } },
                exit: { opacity: 0, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } },
              })}
          className="fixed inset-0 z-[500000] flex justify-end items-stretch p-2.5 sm:p-3.5 font-sans"
        >
          {/* Pure-opacity scrim (locked 60/120fps, zero full-screen blur jank) */}
          <div
            className="fixed inset-0 bg-slate-950/45 dark:bg-black/70"
            onClick={onClose}
          />

          {/* Floating Botanical Calendar Sheet — GPU-composited spring pop-in (instant in Flat mode) */}
          <motion.div
            {...(isFlatTheme
              ? drawerMotion
              : {
                  initial: { opacity: 0, x: 44, y: -10, scale: 0.94 },
                  animate: {
                    opacity: 1,
                    x: 0,
                    y: 0,
                    scale: 1,
                    transition: { type: "spring", stiffness: 420, damping: 32, mass: 0.85 },
                  },
                  exit: {
                    opacity: 0,
                    x: 32,
                    y: -6,
                    scale: 0.955,
                    transition: { duration: 0.16, ease: [0.4, 0, 1, 1] },
                  },
                })}
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundImage: botanicalDrawerBg,
              borderColor: hexToRgba(theme.primary, isDark ? 0.24 : 0.18),
              ...(isFlatTheme
                ? { contain: "layout paint style" }
                : {
                    transformOrigin: "top right",
                    willChange: "transform, opacity",
                    backfaceVisibility: "hidden",
                    contain: "layout paint style",
                  }),
            }}
            className={cn(
              "manga-calendar-drawer relative z-10 w-full max-w-[460px] sm:max-w-[500px] h-full rounded-[26px] border shadow-[0_24px_64px_-16px_rgba(0,0,0,0.32)] flex flex-col justify-between overflow-hidden transform-gpu",
              isDark ? "bg-[#0a0f0a] text-slate-100" : "bg-[#f6f7f5] text-slate-900"
            )}
          >
            {/* Seamless Top Header Bar */}
            <div className="flex items-center justify-between px-4 sm:px-5 pt-4 pb-2.5 shrink-0 gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  style={{
                    backgroundColor: hexToRgba(theme.primary, isDark ? 0.2 : 0.12),
                    color: isDark ? '#34d399' : theme.primary,
                  }}
                  className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border border-[#2d5016]/12 dark:border-emerald-500/20"
                >
                  <CalendarIcon size={19} strokeWidth={2.4} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[13.5px] sm:text-sm font-black tracking-tight flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                    <span className="truncate">Lịch Vạn Niên</span>
                    <span
                      style={{
                        backgroundColor: hexToRgba(theme.primary, isDark ? 0.22 : 0.1),
                        color: isDark ? '#6ee7b7' : theme.primary,
                      }}
                      className="text-[9.5px] font-extrabold px-2 py-0.5 rounded-full shrink-0"
                    >
                      Âm Lịch VN
                    </span>
                  </h3>
                  <p className="text-[10.5px] font-medium text-slate-400 dark:text-slate-400 truncate mt-0.5">
                    Dương lịch, Âm lịch, Can Chi & Tiết khí
                  </p>
                </div>
              </div>

              {/* Right Capsule: Live Clock + Close */}
              <div
                style={{ backgroundImage: botanicalCardBg }}
                className="manga-cal-clock-pill flex items-center gap-1 p-1 rounded-full bg-white/90 dark:bg-slate-900/90 border border-[#2d5016]/12 dark:border-emerald-500/20 shadow-[0_4px_14px_-6px_rgba(45,80,22,0.16)] shrink-0"
              >
                <div
                  style={{ color: isDark ? '#34d399' : theme.primary }}
                  className="hidden sm:flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 text-[11px] font-black tabular-nums"
                >
                  <Clock size={12} />
                  <span>{liveTime.toLocaleTimeString('vi-VN')}</span>
                </div>

                <button
                  onClick={onClose}
                  aria-label="Đóng lịch"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 hover:text-rose-500 transition-colors cursor-pointer active:scale-90"
                >
                  <X size={16} strokeWidth={2.5} />
                </button>
              </div>
            </div>

            {/* Sidepanel Body */}
            <div className="flex-1 px-4 sm:px-5 pb-3 pt-1 flex flex-col justify-between gap-2.5 overflow-y-auto custom-scrollbar min-h-0">
              {/* Unified Botanical Dual Hero Card */}
              <div
                style={{ backgroundImage: botanicalCardBg }}
                className="manga-cal-card bg-white/90 dark:bg-slate-900/85 border border-[#2d5016]/12 dark:border-emerald-500/15 rounded-[22px] p-3 shadow-[0_8px_24px_-12px_rgba(45,80,22,0.12)] relative overflow-hidden space-y-2.5 shrink-0"
              >
                {/* Top Section: Dual Date Highlights */}
                <div className="relative z-10 grid grid-cols-2 gap-2.5 items-stretch">
                  {/* Left: Dương Lịch Box */}
                  <div className="manga-cal-subbox flex items-center gap-2.5 p-2 rounded-2xl bg-[#f6f7f5]/85 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
                    <div
                      style={{
                        background: `linear-gradient(135deg, ${theme.primary}, ${theme.primaryDark})`,
                        boxShadow: `0 6px 14px -4px ${hexToRgba(theme.primary, 0.42)}`
                      }}
                      className="manga-cal-solar-badge w-12 h-12 rounded-[14px] text-white flex flex-col items-center justify-center shrink-0 px-0.5"
                    >
                      <span className="text-[7px] font-extrabold uppercase tracking-wider opacity-85 leading-none">Tháng {selectedDetails.solarMonth}</span>
                      <span className="text-xl font-black leading-none mt-1 tabular-nums">{selectedDetails.solarDay}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 mb-0.5">
                        <Sun size={11} className="text-amber-500 shrink-0" />
                        <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                          Dương lịch
                        </span>
                      </div>
                      <div className="text-[13px] font-black capitalize leading-tight truncate text-slate-900 dark:text-white">
                        {selectedDetails.weekdayStr}
                      </div>
                      <div className="text-[10.5px] font-bold text-slate-400 tabular-nums mt-0.5">
                        {selectedDetails.solarStr}
                      </div>
                    </div>
                  </div>

                  {/* Right: Âm Lịch Box */}
                  <div className="manga-cal-subbox flex items-center gap-2.5 p-2 rounded-2xl bg-[#f6f7f5]/85 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
                    <div
                      style={{
                        background: `linear-gradient(135deg, ${theme.secondary}, ${theme.secondaryDark})`,
                        boxShadow: `0 6px 14px -4px ${hexToRgba(theme.secondary, 0.38)}`
                      }}
                      className="manga-cal-lunar-badge w-12 h-12 rounded-[14px] text-white flex flex-col items-center justify-center shrink-0 px-0.5"
                    >
                      <span className="text-[7px] font-extrabold uppercase tracking-wider opacity-85 leading-none">
                        {selectedDetails.isLeap ? 'Nhuận' : 'Âm lịch'}
                      </span>
                      <span className="text-xl font-black leading-none mt-1 tabular-nums">{selectedDetails.lunarDay}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <div className="flex items-center gap-1">
                          <Moon size={11} style={{ color: isDark ? '#fcd34d' : theme.secondary }} className="shrink-0" />
                          <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                            Âm lịch
                          </span>
                        </div>
                        {selectedDetails.lunarDay === 1 && (
                          <span className="text-[8.5px] font-black px-1.5 py-0.5 rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-300 leading-none">
                            Mùng 1
                          </span>
                        )}
                        {selectedDetails.lunarDay === 15 && (
                          <span className="text-[8.5px] font-black px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 leading-none">
                            Rằm
                          </span>
                        )}
                      </div>
                      <div className="text-[11.5px] font-black truncate leading-tight text-slate-900 dark:text-amber-200">
                        Tháng {selectedDetails.lunarMonth} năm {selectedDetails.yearGanZhi}
                      </div>
                      <div className="text-[10px] font-bold text-slate-400 truncate mt-0.5">
                        {selectedDetails.shengXiao}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Can Chi & Tiết Khí Chips */}
                <div className="relative z-10 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2.5 py-1 rounded-full bg-[#f6f7f5] dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
                      Ngày <b className="text-slate-900 dark:text-white">{selectedDetails.dayGanZhi}</b>
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[#f6f7f5] dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
                      Tháng <b className="text-slate-900 dark:text-white">{selectedDetails.monthGanZhi}</b>
                    </span>
                    {selectedDetails.jieQi && (
                      <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 text-[10.5px] font-bold flex items-center gap-1">
                        <Sun size={10} className="text-amber-500" />
                        <span>Tiết: <b>{selectedDetails.jieQi}</b></span>
                      </span>
                    )}
                  </div>

                  {selectedDetails.holiday && (
                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-rose-600 to-amber-500 text-white text-[10.5px] font-black tracking-tight shadow-xs">
                      <Sparkles size={11} className="text-amber-200 shrink-0" />
                      <span className="leading-none">{selectedDetails.holiday}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Capsule Month Navigation */}
              <div
                style={{ backgroundImage: botanicalCardBg }}
                className="manga-cal-nav flex items-center justify-between bg-white/90 dark:bg-slate-900/85 border border-[#2d5016]/12 dark:border-emerald-500/15 rounded-full p-1.5 shadow-[0_4px_14px_-8px_rgba(45,80,22,0.12)] shrink-0"
              >
                <div className="flex items-center gap-1">
                  <button
                    onClick={handlePrevYear}
                    title="Năm trước"
                    className="w-8 h-8 rounded-full bg-[#f6f7f5] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center transition-all cursor-pointer active:scale-90"
                  >
                    <ChevronsLeft size={14} />
                  </button>
                  <button
                    onClick={handlePrevMonth}
                    title="Tháng trước"
                    className="w-8 h-8 rounded-full bg-[#f6f7f5] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center transition-all cursor-pointer active:scale-90"
                  >
                    <ChevronLeft size={14} />
                  </button>
                </div>

                {/* Month & Year Title */}
                <div className="flex items-center gap-1.5 px-2.5">
                  <CalendarIcon size={13} style={{ color: isDark ? '#34d399' : theme.primary }} />
                  <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-slate-100 tabular-nums">
                    Tháng {viewMonth + 1} / {viewYear}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={handleToday}
                    style={{
                      background: `linear-gradient(135deg, ${theme.primary}, ${theme.primaryDark})`,
                      boxShadow: `0 4px 12px -4px ${hexToRgba(theme.primary, 0.45)}`
                    }}
                    className="manga-cal-primary-btn px-3 h-8 rounded-full text-white text-[11px] font-black transition-all cursor-pointer active:scale-95 hover:brightness-110"
                  >
                    Hôm nay
                  </button>
                  <button
                    onClick={handleNextMonth}
                    title="Tháng sau"
                    className="w-8 h-8 rounded-full bg-[#f6f7f5] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center transition-all cursor-pointer active:scale-90"
                  >
                    <ChevronRight size={14} />
                  </button>
                  <button
                    onClick={handleNextYear}
                    title="Năm sau"
                    className="w-8 h-8 rounded-full bg-[#f6f7f5] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center transition-all cursor-pointer active:scale-90"
                  >
                    <ChevronsRight size={14} />
                  </button>
                </div>
              </div>

              {/* Minimal Botanical Calendar Grid Container */}
              <div
                style={{ backgroundImage: botanicalCardBg }}
                className="manga-cal-grid bg-white/90 dark:bg-slate-900/85 border border-[#2d5016]/12 dark:border-emerald-500/15 rounded-[22px] p-3 shadow-[0_8px_24px_-12px_rgba(45,80,22,0.12)] space-y-2 flex-1 min-h-0 flex flex-col justify-between"
              >
                {/* Weekday Header Track */}
                <div className="grid grid-cols-7 gap-1.5 px-1 pb-1 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
                  {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((day, idx) => (
                    <div
                      key={day}
                      className={cn(
                        "text-center py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider",
                        idx >= 5 ? "text-rose-500 dark:text-rose-400" : "text-slate-400 dark:text-slate-500"
                      )}
                    >
                      {day}
                    </div>
                  ))}
                </div>

                {/* Grid 42 Cells */}
                <div className="grid grid-cols-7 grid-rows-6 gap-1.5 flex-1 min-h-0 items-stretch">
                  {calendarGrid.map((item, idx) => {
                    const isCurrent = item.isCurrentMonth;
                    const isSelected = item.isSelected;
                    const isToday = item.isToday;
                    const isMung1 = item.isMung1;
                    const isRam = item.isRam;

                    let cellStyle = {};
                    if (isSelected) {
                      cellStyle = {
                        background: `linear-gradient(135deg, ${theme.primary}, ${theme.primaryDark})`,
                        borderColor: 'transparent',
                        boxShadow: `0 6px 16px -4px ${hexToRgba(theme.primary, 0.45)}`
                      };
                    } else if (isToday) {
                      cellStyle = {
                        backgroundColor: hexToRgba(theme.primary, isDark ? 0.2 : 0.1),
                        borderColor: theme.primary,
                      };
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedDate(item.date)}
                        style={cellStyle}
                        className={cn(
                          "manga-cal-cell relative overflow-hidden flex flex-col justify-between p-1.5 rounded-2xl transition-all duration-150 cursor-pointer select-none border text-left box-border h-full active:scale-95",
                          isSelected && "manga-cal-selected",
                          !isSelected && isToday && "manga-cal-today",
                          isCurrent && !isSelected && !isToday && "bg-[#f6f7f5]/85 dark:bg-slate-800/55 border-slate-200/55 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800 hover:border-primary/25 ",
                          !isCurrent && !isSelected && "bg-transparent border-transparent text-slate-400/45 dark:text-slate-600/60 opacity-45 hover:opacity-80",
                          isToday && !isSelected && "shadow-xs",
                          isSelected && "text-white scale-[1.02] z-10"
                        )}
                      >
                        {/* Top Row: Solar Day & Badges */}
                        <div className="w-full flex items-center justify-between leading-none">
                          <span className={cn(
                            "text-[12px] sm:text-[13px] font-black tabular-nums leading-none tracking-tight",
                            isSelected
                              ? "text-white"
                              : item.isWeekend
                                ? "text-rose-500 dark:text-rose-400"
                                : isCurrent
                                  ? "text-slate-800 dark:text-slate-100"
                                  : "text-slate-400 dark:text-slate-600"
                          )}>
                            {item.dayNumber}
                          </span>

                          <div className="flex items-center gap-1 shrink-0">
                            {isToday && (
                              <span
                                title="Hôm nay"
                                style={{ backgroundColor: isSelected ? '#fde047' : theme.primary }}
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                              />
                            )}
                            {item.holiday && !isToday && (
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" title={item.holiday} />
                            )}
                          </div>
                        </div>

                        {/* Bottom Row: Lunar Day Badge */}
                        <div className="w-full flex items-center justify-end leading-none mt-0.5">
                          <span
                            style={
                              isSelected ? {
                                color: '#fef08a',
                                backgroundColor: 'rgba(255,255,255,0.16)',
                              } : (isMung1 || isRam) ? {
                                color: isDark ? '#fda4af' : '#e11d48',
                                backgroundColor: isDark ? 'rgba(244,63,94,0.22)' : 'rgba(244,63,94,0.12)',
                              } : isCurrent ? {
                                color: isDark ? '#94a3b8' : '#64748b',
                              } : {
                                color: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.28)',
                              }
                            }
                            className={cn(
                              "tabular-nums tracking-tight px-1.5 py-0.5 rounded-full leading-none",
                              isSelected && "text-[9px] font-black",
                              !isSelected && (isMung1 || isRam) && "text-[9px] font-black",
                              !isSelected && !isMung1 && !isRam && "text-[9.5px] font-bold"
                            )}
                          >
                            {item.lunarDisplay}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Seamless Minimal Footer */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 shrink-0">
              <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex-wrap">
                <span className="flex items-center gap-1.5">
                  <span
                    style={{ backgroundColor: theme.primary }}
                    className="w-2 h-2 rounded-full"
                  />
                  <span>Dưới: <b className="text-slate-700 dark:text-slate-200">Âm lịch</b></span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  <b className="text-slate-700 dark:text-slate-200">Mùng 1 & Rằm</b>
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                style={{
                  background: `linear-gradient(135deg, ${theme.primary}, ${theme.primaryDark})`,
                  boxShadow: `0 6px 16px -4px ${hexToRgba(theme.primary, 0.42)}`
                }}
                className="manga-cal-primary-btn py-2 px-5 hover:brightness-110 text-white rounded-full font-extrabold text-xs uppercase tracking-wider transition-all active:scale-95 cursor-pointer shrink-0"
              >
                Đóng lịch
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

// Main Clock Component
const HeavyClock = ({ variant = 'posnew', gpuDisabled = false, className = '', embedded = false }) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [cartColorConfig, setCartColorConfig] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pos_cart_color_config') || '{}');
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const handleSync = (e) => {
      if (e.data?.type === 'CART_COLOR_CONFIG_UPDATED' || (e.data?.type === 'UI_SETTING_UPDATED' && e.data?.key === 'pos_cart_color_config')) {
        try {
          const parsed = typeof e.data.value === 'string' ? JSON.parse(e.data.value) : (e.data.config || e.data.value);
          if (parsed) setCartColorConfig(parsed);
        } catch {}
      }
    };
    const handleStorage = (e) => {
      if (e.key === 'pos_cart_color_config') {
        try {
          setCartColorConfig(JSON.parse(e.newValue || '{}'));
        } catch {}
      }
    };
    window.addEventListener('storage', handleStorage);
    let chan;
    try {
      chan = new BroadcastChannel('pos_data_sync');
      chan.addEventListener('message', handleSync);
    } catch {}

    return () => {
      window.removeEventListener('storage', handleStorage);
      if (chan) chan.close();
    };
  }, []);

  const hasCustomAccent = cartColorConfig?.accentColor && cartColorConfig.accentColor !== 'default';
  const customAccent = hasCustomAccent ? cartColorConfig.accentColor : undefined;

  useEffect(() => {
    // Clock badge only displays HH:MM — only trigger re-render when the minute actually changes (0% idle GPU)
    let timeoutId;
    const scheduleNextMinute = () => {
      const now = new Date();
      setCurrentTime((prev) =>
        prev.getMinutes() === now.getMinutes() && prev.getHours() === now.getHours() ? prev : now
      );
      const msToNextMin = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
      timeoutId = setTimeout(scheduleNextMinute, Math.max(1000, msToNextMin));
    };
    scheduleNextMinute();
    return () => clearTimeout(timeoutId);
  }, []);

  const handleOpenCalendar = useCallback((e) => {
    e.stopPropagation();
    setIsCalendarOpen(true);
  }, []);

  const handleCloseCalendar = useCallback(() => {
    setIsCalendarOpen(false);
  }, []);

  if (variant === 'purchase') {
    const lunarObj = Lunar.fromDate(currentTime);
    const rawMonth = lunarObj?.getMonth ? lunarObj.getMonth() : (currentTime.getMonth() + 1);
    const lunarMonth = Math.abs(rawMonth).toString().padStart(2, '0');
    const lunarDay = (lunarObj?.getDay ? lunarObj.getDay() : currentTime.getDate()).toString().padStart(2, '0');
    const weekday = currentTime.toLocaleDateString('vi-VN', { weekday: 'short' });
    const solarDate = currentTime.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
    const fullDateStr = `Dương lịch: ${currentTime.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })} | Âm lịch: Ngày ${lunarObj.getDay()} tháng ${lunarObj.getMonth()} năm ${lunarObj.getYearInGanZhi()} - Bấm để xem Lịch vạn niên`;

    const hours = currentTime.getHours().toString().padStart(2, '0');
    const minutes = currentTime.getMinutes().toString().padStart(2, '0');

    return (
      <>
        <div
          onClick={handleOpenCalendar}
          title={fullDateStr}
          style={!embedded && hasCustomAccent ? {
            background: `linear-gradient(to right, ${customAccent}, ${customAccent}dd)`,
            borderColor: `${customAccent}80`,
            boxShadow: `0 2px 10px ${customAccent}35`
          } : undefined}
          className={cn(
            "group/clock relative overflow-hidden flex items-center justify-between gap-2 select-none cursor-pointer transition-all duration-200 shrink-0 box-border",
            embedded
              ? "h-full px-3 hover:opacity-85"
              : cn(
                  "h-[26px] manga-clock-pill bg-primary dark:bg-primary/90",
                  "hover:brightness-110 active:scale-98",
                  "border border-primary/50 dark:border-primary/40",
                  "rounded-lg px-2.5 shadow-sm shadow-primary/20 "
                ),
            className
          )}
        >
          {/* Watermark Icon */}
          {!embedded && (
            <div className="absolute -right-1 -bottom-1 text-white/10 dark:text-emerald-400/10 pointer-events-none transition-transform duration-300 ">
              <Clock size={18} strokeWidth={2.3} />
            </div>
          )}

          {/* Left: Lịch Dương & Lịch Âm */}
          <div className="flex flex-col items-start justify-center leading-none min-w-0 relative z-10">
            <div className={cn(
              "flex items-center gap-0.5 text-[10px] font-black tracking-tight tabular-nums",
              embedded ? "text-primary dark:text-emerald-200" : "text-white"
            )}>
              <span className={cn(
                "uppercase text-[8.5px] font-extrabold mr-0.5",
                embedded ? "text-amber-600 dark:text-amber-400" : "text-amber-300 dark:text-amber-400"
              )}>{weekday}</span>
              <span>{solarDate}</span>
            </div>
            <div className="flex items-center gap-0.5 text-[7.5px] font-black tracking-wider uppercase mt-0.5">
              <span className={embedded ? "text-primary/70 dark:text-emerald-300/80" : "text-emerald-200/90 dark:text-emerald-300"}>ÂM</span>
              <span className={cn(
                "tabular-nums font-black",
                embedded ? "text-amber-600 dark:text-amber-300" : "text-amber-200 dark:text-amber-300"
              )}>
                {lunarDay}/{lunarMonth}
              </span>
            </div>
          </div>

          {/* Divider */}
          <div className={cn(
            "w-px h-4 shrink-0 relative z-10",
            embedded ? "bg-primary/15 dark:bg-white/15" : "bg-white/25 dark:bg-white/20 mx-0.5"
          )} />

          {/* Right: Time */}
          <div className={cn(
            "flex items-baseline font-black text-[13px] tabular-nums tracking-tight leading-none relative z-10",
            embedded ? "text-primary dark:text-emerald-200" : "text-white dark:text-emerald-200 "
          )}>
            <span>{hours}</span>
            <span className={cn("px-px font-black", embedded ? "text-amber-600 dark:text-amber-400" : "text-amber-300 dark:text-amber-400")}>:</span>
            <span>{minutes}</span>
          </div>
        </div>

        <CalendarModal 
          isOpen={isCalendarOpen} 
          onClose={handleCloseCalendar} 
          initialDate={currentTime} 
          cartColorConfig={cartColorConfig} 
        />
      </>
    );
  }

  if (variant === 'posnew') {
    const lunarObj = Lunar.fromDate(currentTime);
    const rawMonth = lunarObj?.getMonth ? lunarObj.getMonth() : (currentTime.getMonth() + 1);
    const lunarMonth = Math.abs(rawMonth).toString().padStart(2, '0');
    const lunarDay = (lunarObj?.getDay ? lunarObj.getDay() : currentTime.getDate()).toString().padStart(2, '0');

    return (
      <>
        <div 
          onClick={handleOpenCalendar}
          title="Bấm để xem lịch vạn niên & âm lịch chi tiết"
          className={cn(
            "manga-clock-pill flex items-center gap-2.5 bg-white/90 dark:bg-slate-900/90 rounded-2xl px-3 py-1.5 border border-primary/15 dark:border-primary/25 hover:border-primary/40 shadow-xs relative overflow-hidden group/clock transition-colors cursor-pointer active:scale-98",
            className
          )}
        >
          <div className="flex flex-col items-end leading-tight pr-2.5 border-r border-[#8b6f47]/20 dark:border-white/10">
            <div className="flex items-center gap-1">
              <span className="text-[9px] font-black text-primary dark:text-primary uppercase tracking-wider">{currentTime.toLocaleDateString("vi-VN", { weekday: "short" })}</span>
              <span className="text-[10px] font-black text-[#8b6f47] dark:text-[#d4a574] tabular-nums">{currentTime.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}</span>
            </div>
            <span className="text-[7.5px] font-extrabold text-[#8b6f47] dark:text-primary tracking-tight">ÂL {lunarDay}/{lunarMonth}</span>
          </div>
          <div className="flex items-baseline font-black text-lg tracking-tight tabular-nums gap-0.5">
            <span className="text-primary dark:text-white">{currentTime.getHours().toString().padStart(2, "0")}</span>
            <span className="text-[#8b6f47] dark:text-[#d4a574]">:</span>
            <span className="text-primary dark:text-white">{currentTime.getMinutes().toString().padStart(2, "0")}</span>
          </div>
        </div>

        <CalendarModal 
          isOpen={isCalendarOpen} 
          onClose={handleCloseCalendar} 
          initialDate={currentTime} 
          cartColorConfig={cartColorConfig} 
        />
      </>
    );
  }

  if (variant === 'pos') {
    return (
      <>
        <div 
          onClick={handleOpenCalendar}
          title="Bấm để xem lịch vạn niên & âm lịch"
          className={cn(
            "manga-clock-pill group/clock flex items-center gap-2.5 bg-[#8b6f47]/5 hover:bg-primary/10 dark:bg-slate-900/40 dark:hover:bg-slate-900/60 rounded-full px-3 py-1 border border-[#8b6f47]/20 dark:border-white/10 hover:border-primary/40 dark:hover:border-emerald-400/40 shadow-xs select-none cursor-pointer transition-all active:scale-98",
            className
          )}
        >
          <div className="flex flex-col items-end leading-none">
            <span className="text-[8.5px] font-black text-primary uppercase tracking-wider mb-0.5">
              {currentTime.toLocaleDateString("vi-VN", { weekday: "short" })}
            </span>
            <span className="text-[10px] font-black text-[#8b6f47] dark:text-[#d4a574] tabular-nums">
              {currentTime.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}
            </span>
          </div>

          <div className="w-px h-5 bg-[#8b6f47]/20 dark:bg-white/10" />

          <div className="flex items-baseline font-black text-lg tracking-tight tabular-nums gap-0.5">
            <span className="text-primary dark:text-white">
              {currentTime.getHours().toString().padStart(2, "0")}
            </span>
            <span className="text-[#8b6f47] dark:text-[#d4a574] font-bold">:</span>
            <span className="text-primary dark:text-white">
              {currentTime.getMinutes().toString().padStart(2, "0")}
            </span>
          </div>
        </div>

        <CalendarModal 
          isOpen={isCalendarOpen} 
          onClose={handleCloseCalendar} 
          initialDate={currentTime} 
          cartColorConfig={cartColorConfig} 
        />
      </>
    );
  }

  return null;
};

export default React.memo(HeavyClock);
