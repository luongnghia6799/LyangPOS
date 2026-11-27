import React, { useEffect, useState, useMemo, useCallback } from 'react';
import axios from 'axios';
import { m, AnimatePresence } from 'framer-motion';
import {
  TrendingUp,
  TrendingDown,
  ShoppingCart,
  Truck,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ListChecks,
  ClipboardList,
  Store,
  Eye,
  EyeOff,
  RefreshCw,
  ChevronRight,
  Edit3,
  Users,
  Wallet,
  Package,
  BarChart3,
  SlidersHorizontal,
  X,
  Check
} from '../../components/mobile/SolarIcons';
import { formatNumber, cn } from '../../lib/utils';
import { applyGlobalAppFont } from '../../lib/googleFonts';
import { useNavigate } from 'react-router-dom';
import MobileMenu from '../../components/mobile/MobileMenu';
import { checkIsAdmin } from '../../lib/auth';
import useMobileNative from '../../hooks/useMobileNative';

export default function MobileDashboard() {
  const navigate = useNavigate();
  const { triggerHaptic } = useMobileNative();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const currentUser = useMemo(() => {
    try {
      const saved = sessionStorage.getItem('user');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  }, []);

  const isAdmin = checkIsAdmin(currentUser?.role);

  const [hideFigures, setHideFigures] = useState(() => {
    try {
      return localStorage.getItem('mobile_dashboard_hide_figures') === '1';
    } catch {
      return false;
    }
  });

  const toggleHideFigures = () => {
    triggerHaptic('light');
    setHideFigures(prev => {
      const next = !prev;
      try {
        localStorage.setItem('mobile_dashboard_hide_figures', next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  const [stats, setStats] = useState({
    revenue: 0,
    cash_revenue: 0,
    profit: 0,
    customer_debt: 0,
    supplier_debt: 0,
    expiry: { near: 0, expired: 0 },
    low_stock: 0,
  });
  const [todayPurchases, setTodayPurchases] = useState(0);
  const [recentOrders, setRecentOrders] = useState([]);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [selectedDayIdx, setSelectedDayIdx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(() => new Date());

  // Font & Font Size Settings Sheet
  const [isFontSettingsOpen, setIsFontSettingsOpen] = useState(false);
  const [selectedFont, setSelectedFont] = useState(() => localStorage.getItem('app_font_family') || 'Be Vietnam Pro');
  const [fontSizePx, setFontSizePx] = useState(() => {
    const saved = parseInt(localStorage.getItem('mobile_font_size') || '16', 10);
    return saved >= 13 && saved <= 20 ? saved : 16;
  });

  useEffect(() => {
    const handleOpenSettings = () => setIsFontSettingsOpen(true);
    window.addEventListener('mobile_dashboard_open_settings', handleOpenSettings);
    return () => window.removeEventListener('mobile_dashboard_open_settings', handleOpenSettings);
  }, []);

  const handleSelectFont = (fontName) => {
    triggerHaptic('light');
    setSelectedFont(fontName);
    try {
      localStorage.setItem('app_font_family', fontName);
    } catch {}
    applyGlobalAppFont(fontName);
    window.dispatchEvent(new CustomEvent('app_font_changed', { detail: { font: fontName } }));
  };

  const handleSelectFontSize = (px) => {
    triggerHaptic('light');
    setFontSizePx(px);
    try {
      localStorage.setItem('mobile_font_size', String(px));
    } catch {}
    document.documentElement.style.fontSize = `${px}px`;
    window.dispatchEvent(new CustomEvent('mobile_font_size_changed'));
  };

  const FONT_CHOICES = [
    { name: 'Be Vietnam Pro', desc: 'Mặc định • Sắc nét' },
    { name: 'Inter', desc: 'Hiện đại • Tối giản' },
    { name: 'Lexend Deca', desc: 'Dễ đọc • Rộng thoáng' },
    { name: 'Comfortaa', desc: 'Bo tròn • Mềm mại' },
    { name: 'Lora', desc: 'Có chân • Thanh lịch' },
    { name: 'Merriweather', desc: 'Cổ điển • Rõ ràng' },
    { name: 'Space Mono', desc: 'Số liệu • Kỹ thuật' },
  ];

  const FONT_SIZES = [
    { px: 14, label: 'Nhỏ' },
    { px: 15, label: 'Vừa' },
    { px: 16, label: 'Chuẩn' },
    { px: 17, label: 'Lớn' },
    { px: 18, label: 'Rất lớn' },
  ];

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');

      const requests = [
        axios.get('/api/orders?limit=5&page=1'),
        axios.get('/api/products?filterType=warning&limit=5&page=1'),
      ];

      if (isAdmin) {
        const end = new Date();
        const start = new Date();
        start.setDate(end.getDate() - 6);
        const startStr = start.toISOString().split('T')[0];
        const endStr = end.toISOString().split('T')[0];

        requests.push(
          axios.get(`/api/dashboard-stats?year=${year}&month=${month}&day=${day}`),
          axios.get(`/api/orders?type=Purchase&year=${year}&month=${month}&day=${day}&limit=50&page=1`),
          axios.get(`/api/reports/sales-chart?start_date=${startStr}&end_date=${endStr}`)
        );
      }

      const results = await Promise.allSettled(requests);
      const [ordersRes, productsRes, statsRes, purchasesRes, chartRes] = results;

      if (ordersRes?.status === 'fulfilled') {
        const list = (ordersRes.value.data.items || ordersRes.value.data || []).filter(
          o => o.display_id !== 'NODAU' && o.display_id !== '#NODAU'
        );
        setRecentOrders(list);
      }

      if (productsRes?.status === 'fulfilled') {
        setLowStockProducts(productsRes.value.data.items || productsRes.value.data || []);
      }

      if (isAdmin) {
        if (statsRes?.status === 'fulfilled' && statsRes.value.data) {
          setStats(statsRes.value.data);
        }
        if (purchasesRes?.status === 'fulfilled') {
          const items = purchasesRes.value.data.items || purchasesRes.value.data || [];
          setTodayPurchases(items.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0));
        }
        if (chartRes?.status === 'fulfilled') {
          const data = chartRes.value.data || [];
          setChartData(data);
          setSelectedDayIdx(data.length > 0 ? data.length - 1 : null);
        }
      }
    } catch (error) {
      console.error('Failed to fetch dashboard stats for mobile', error);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    fetchData();
    const syncChannel = new BroadcastChannel('pos_data_sync');
    syncChannel.onmessage = (e) => {
      if (e.data.type === 'PARTNER_UPDATED' || e.data.type === 'ORDER_CREATED') {
        fetchData();
      }
    };
    return () => syncChannel.close();
  }, [fetchData]);

  const greetingText = useMemo(() => {
    const hour = currentTime.getHours();
    if (hour < 5) return 'Chúc ngủ ngon';
    if (hour < 11) return 'Chào buổi sáng';
    if (hour < 14) return 'Chào buổi trưa';
    if (hour < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
  }, [currentTime]);

  const formatMoney = (val) => (hideFigures ? '••••••' : `${formatNumber(Math.round(Number(val) || 0))}đ`);

  const maxChartRev = useMemo(() => {
    if (!chartData || chartData.length === 0) return 100000;
    return Math.max(...chartData.map(d => Number(d.revenue) || 0), 100000);
  }, [chartData]);

  const activeDay = selectedDayIdx !== null && chartData[selectedDayIdx] ? chartData[selectedDayIdx] : null;

  const quickActions = [
    {
      label: 'Bán hàng',
      path: '/mobile-pos',
      icon: ShoppingCart,
      bg: 'bg-primary text-white dark:bg-emerald-600 shadow-md shadow-primary/25',
    },
    {
      label: 'Soạn đơn',
      path: '/mobile-orders',
      icon: ListChecks,
      bg: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200/70 dark:border-blue-800/60',
    },
    {
      label: 'Nhập hàng',
      path: '/mobile-purchase',
      icon: Truck,
      bg: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200/70 dark:border-rose-800/60',
    },
    {
      label: 'Kiểm kho',
      path: '/mobile-inventory',
      icon: ClipboardList,
      bg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/60',
    },
    {
      label: 'Lịch sử',
      path: '/mobile-history',
      icon: BookOpen,
      bg: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800/60',
    },
  ];

  return (
    <div className="px-3.5 pt-1 pb-10 space-y-3 no-print font-sans">
      <MobileMenu isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

      {/* 1. COMPACT MINIMAL OVERVIEW CARD (Welcome-style soft botanical gradient) */}
      <m.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl p-4 border border-[#2d5016]/15 dark:border-emerald-500/20 relative overflow-hidden bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl shadow-[0_8px_28px_-12px_rgba(45,80,22,0.14)]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 0% 0%, rgba(45, 80, 22, 0.13) 0%, transparent 55%), radial-gradient(circle at 100% 100%, rgba(212, 165, 116, 0.18) 0%, transparent 55%)',
        }}
      >
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#2d5016]/25 dark:via-emerald-400/25 to-transparent pointer-events-none" />
        {/* Top Row: Greeting + Controls */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
              {greetingText},{' '}
              <span className="text-slate-800 dark:text-slate-200">
                {currentUser?.display_name || currentUser?.name || currentUser?.username || (isAdmin ? 'Quản trị viên' : 'Nhân viên')}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={toggleHideFigures}
                aria-label={hideFigures ? 'Hiện số tiền' : 'Ẩn số tiền'}
                className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 active:scale-90 transition-all flex items-center justify-center"
              >
                {hideFigures ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                fetchData();
              }}
              aria-label="Làm mới"
              className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 active:scale-90 transition-all flex items-center justify-center"
            >
              <RefreshCw size={14} className={cn(loading && 'animate-spin')} />
            </button>
          </div>
        </div>

        {/* Main Metrics */}
        {isAdmin ? (
          <>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div>
                <span className="text-[11px] font-semibold text-slate-400 block">Doanh thu hôm nay</span>
                <div className="text-xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums mt-0.5 truncate">
                  {formatMoney(stats.revenue)}
                </div>
              </div>
              <div className="border-l border-slate-100 dark:border-slate-800 pl-3">
                <span className="text-[11px] font-semibold text-slate-400 block">Lợi nhuận</span>
                <div
                  className={cn(
                    'text-xl font-black tracking-tight tabular-nums mt-0.5 truncate',
                    (stats.profit || 0) < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  )}
                >
                  {formatMoney(stats.profit)}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 min-w-0">
                <Wallet size={13} className="text-emerald-500 shrink-0" />
                <span>Thực thu:</span>
                <span className="font-extrabold text-slate-800 dark:text-slate-200 tabular-nums truncate">
                  {formatMoney(stats.cash_revenue ?? stats.revenue)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 min-w-0">
                <Truck size={13} className="text-rose-500 shrink-0" />
                <span>Nhập:</span>
                <span className="font-extrabold text-slate-800 dark:text-slate-200 tabular-nums truncate">
                  {formatMoney(todayPurchases)}
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <Store size={16} className="text-primary dark:text-emerald-400" />
              <span className="text-xs font-bold">Sẵn sàng bán hàng</span>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                navigate('/mobile-pos');
              }}
              className="px-3.5 py-2 rounded-xl bg-primary dark:bg-emerald-600 text-white font-bold text-xs flex items-center gap-1 active:scale-95 transition-transform"
            >
              <span>Mở POS</span>
              <ArrowRight size={14} />
            </button>
          </div>
        )}
      </m.div>

      {/* 2. QUICK ACTIONS ICON DOCK */}
      <div className="grid grid-cols-5 gap-1.5 py-0.5">
        {quickActions.map((item) => {
          const IconComp = item.icon;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                navigate(item.path);
              }}
              className="flex flex-col items-center gap-1 active:scale-92 transition-transform"
            >
              <div className={cn('w-11 h-11 rounded-2xl flex items-center justify-center', item.bg)}>
                <IconComp size={18} strokeWidth={2.2} />
              </div>
              <span className="text-[10.5px] font-bold text-slate-600 dark:text-slate-400 leading-tight text-center">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. DEBT SUMMARY STRIP (Admin Only) */}
      {isAdmin && (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              navigate('/mobile-partners');
            }}
            className="text-left bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl px-3.5 py-3 border border-blue-500/15 dark:border-blue-400/15 active:scale-[0.98] transition-transform flex items-center justify-between gap-2 relative overflow-hidden shadow-[0_6px_20px_-10px_rgba(37,99,235,0.14)]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 0% 0%, rgba(59, 130, 246, 0.11) 0%, transparent 60%), radial-gradient(circle at 100% 100%, rgba(212, 165, 116, 0.10) 0%, transparent 60%)',
            }}
          >
            <div className="min-w-0">
              <span className="text-[10.5px] font-semibold text-slate-400 block">Khách nợ</span>
              <span className="text-sm font-black text-slate-900 dark:text-white tabular-nums truncate block mt-0.5">
                {formatMoney(stats.customer_debt)}
              </span>
            </div>
            <ChevronRight size={15} className="text-slate-300 dark:text-slate-600 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              navigate('/mobile-partners');
            }}
            className="text-left bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl px-3.5 py-3 border border-amber-500/20 dark:border-amber-400/15 active:scale-[0.98] transition-transform flex items-center justify-between gap-2 relative overflow-hidden shadow-[0_6px_20px_-10px_rgba(217,119,6,0.14)]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 0% 0%, rgba(245, 158, 11, 0.12) 0%, transparent 60%), radial-gradient(circle at 100% 100%, rgba(212, 165, 116, 0.12) 0%, transparent 60%)',
            }}
          >
            <div className="min-w-0">
              <span className="text-[10.5px] font-semibold text-slate-400 block">Nợ NCC</span>
              <span className="text-sm font-black text-slate-900 dark:text-white tabular-nums truncate block mt-0.5">
                {formatMoney(stats.supplier_debt)}
              </span>
            </div>
            <ChevronRight size={15} className="text-slate-300 dark:text-slate-600 shrink-0" />
          </button>
        </div>
      )}

      {/* 4. INTERACTIVE 7-DAY REVENUE BAR CHART (Admin Only) */}
      {isAdmin && (
        <div
          className="bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-3.5 border border-[#2d5016]/12 dark:border-emerald-500/15 relative overflow-hidden shadow-[0_8px_24px_-12px_rgba(45,80,22,0.12)]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 100% 0%, rgba(45, 80, 22, 0.10) 0%, transparent 55%), radial-gradient(circle at 0% 100%, rgba(212, 165, 116, 0.13) 0%, transparent 55%)',
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-1.5">
              <BarChart3 size={15} className="text-primary dark:text-emerald-400" />
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                Doanh thu 7 ngày
              </span>
            </div>
            {activeDay && (
              <div className="text-right">
                <span className="text-[10px] font-bold text-slate-400 mr-1.5">
                  {activeDay.date.split('-').reverse().slice(0, 2).join('/')}
                </span>
                <span className="text-xs font-black text-primary dark:text-emerald-400 tabular-nums">
                  {formatMoney(activeDay.revenue)}
                </span>
              </div>
            )}
          </div>

          {loading && chartData.length === 0 ? (
            <div className="h-20 flex items-center justify-center text-xs font-bold text-slate-400 animate-pulse">
              Đang tải biểu đồ...
            </div>
          ) : chartData.length === 0 ? (
            <div className="h-20 flex items-center justify-center text-xs text-slate-400 italic">
              Chưa có dữ liệu 7 ngày qua
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-1">
              {chartData.map((d, idx) => {
                const rev = Number(d.revenue) || 0;
                const pct = Math.max(8, Math.round((rev / maxChartRev) * 100));
                const isSelected = idx === selectedDayIdx;
                const dayNum = (d.date || '').split('-')[2] || '';
                return (
                  <button
                    key={d.date || idx}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setSelectedDayIdx(idx);
                    }}
                    className="flex flex-col items-center justify-end h-full gap-1.5 group"
                  >
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={cn(
                          'w-full max-w-[26px] rounded-t-lg rounded-b-sm transition-all duration-300',
                          isSelected
                            ? 'bg-primary dark:bg-emerald-500 shadow-sm shadow-primary/30'
                            : 'bg-slate-200/90 dark:bg-slate-800'
                        )}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span
                      className={cn(
                        'text-[10px] font-extrabold leading-none',
                        isSelected
                          ? 'text-primary dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-500'
                      )}
                    >
                      {dayNum}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. RECENT ORDERS FEED (Tap to Edit directly in MobilePOS / MobilePurchase) */}
      <div
        className="bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-4 border border-[#2d5016]/12 dark:border-emerald-500/15 relative overflow-hidden shadow-[0_8px_24px_-12px_rgba(45,80,22,0.12)]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 0% 0%, rgba(212, 165, 116, 0.14) 0%, transparent 50%), radial-gradient(circle at 100% 100%, rgba(45, 80, 22, 0.09) 0%, transparent 50%)',
        }}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5">
            <Users size={15} className="text-primary dark:text-emerald-400" />
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Đơn hàng gần đây
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              navigate('/mobile-history');
            }}
            className="text-[11px] font-extrabold text-primary dark:text-emerald-400 flex items-center gap-0.5"
          >
            <span>Tất cả</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="space-y-2">
          {loading && recentOrders.length === 0 ? (
            <div className="text-center py-4 text-xs font-bold text-slate-400 animate-pulse">
              Đang tải đơn gần đây...
            </div>
          ) : recentOrders.length === 0 ? (
            <div className="text-center py-4 text-xs text-slate-400">Chưa có giao dịch nào</div>
          ) : (
            recentOrders.slice(0, 4).map((order) => {
              const isSale = order.type === 'Sale';
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    navigate(isSale ? '/mobile-pos' : '/mobile-purchase', {
                      state: { editOrder: order },
                    });
                  }}
                  className="w-full text-left flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 active:scale-[0.98] transition-transform"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={cn(
                        'w-8 h-8 rounded-xl flex items-center justify-center shrink-0',
                        isSale
                          ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                          : 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'
                      )}
                    >
                      {isSale ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                        {order.partner_name || (isSale ? 'Khách lẻ' : 'Nhà cung cấp')}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-400 mt-0.5 flex items-center gap-1">
                        <span>#{order.display_id || order.id}</span>
                        <span>•</span>
                        <span>
                          {new Date(order.date).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={cn(
                        'text-xs font-black',
                        isSale
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      )}
                    >
                      {isSale ? '+' : '-'}
                      {formatMoney(order.total_amount)}
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-amber-600 dark:text-amber-400 uppercase">
                      <Edit3 size={9} /> Sửa
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* 6. LOW STOCK ALERT CARD */}
      <div
        className="bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-4 border border-amber-500/20 dark:border-amber-500/15 relative overflow-hidden shadow-[0_8px_24px_-12px_rgba(217,119,6,0.14)]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 100% 0%, rgba(245, 158, 11, 0.13) 0%, transparent 55%), radial-gradient(circle at 0% 100%, rgba(244, 63, 94, 0.08) 0%, transparent 55%)',
        }}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
            <AlertTriangle size={15} />
            <span className="text-xs font-extrabold">Sắp hết hàng</span>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              navigate('/mobile-inventory');
            }}
            className="text-[11px] font-extrabold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-lg border border-amber-200/70 dark:border-amber-800/60"
          >
            {stats.low_stock || lowStockProducts.length || 0} SP
          </button>
        </div>

        <div className="space-y-2">
          {loading && lowStockProducts.length === 0 ? (
            <div className="text-center py-3 text-xs font-bold text-slate-400">
              Đang kiểm tra tồn kho...
            </div>
          ) : lowStockProducts.length === 0 ? (
            <div className="text-center py-3 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-center gap-1.5">
              <Package size={14} />
              <span>Kho hàng ổn định, chưa có món sắp hết</span>
            </div>
          ) : (
            lowStockProducts.map((p) => (
              <div
                key={p.id}
                className="flex justify-between items-center py-2 px-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/60 dark:border-slate-700/60"
              >
                <div className="min-w-0 pr-3">
                  <div className="font-bold text-xs text-slate-800 dark:text-slate-100 truncate">
                    {p.name}
                  </div>
                  <div className="text-[10px] font-medium text-slate-400 mt-0.5">
                    Mã: {p.sku || p.code || '---'}
                  </div>
                </div>
                <span className="font-extrabold text-[11px] text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2 py-1 rounded-lg shrink-0">
                  Còn {p.stock ?? p.current_stock ?? 0} {p.unit}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
      {/* 7. FONT & FONT SIZE SETTINGS BOTTOM SHEET */}
      <AnimatePresence>
        {isFontSettingsOpen && (
          <div
            className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 backdrop-blur-sm android-webview"
            onClick={() => setIsFontSettingsOpen(false)}
          >
            <m.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 350 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundImage:
                  'radial-gradient(circle at 0% 0%, rgba(45, 80, 22, 0.13) 0%, transparent 45%), radial-gradient(circle at 100% 100%, rgba(212, 165, 116, 0.18) 0%, transparent 50%)',
              }}
              className="bg-[#f6f7f5]/95 dark:bg-black/95 backdrop-blur-2xl rounded-t-[28px] max-h-[85dvh] flex flex-col overflow-hidden border-t border-[#2d5016]/15 dark:border-emerald-500/20 shadow-2xl safe-area-pb"
            >
              <div className="w-full flex justify-center pt-2.5 pb-1 shrink-0">
                <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full" />
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal size={17} className="text-primary dark:text-emerald-400" />
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-slate-100">
                    Font chữ & Cỡ chữ Mobile
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFontSettingsOpen(false)}
                  className="p-1.5 rounded-full text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-3.5 pb-5 space-y-3.5">
                {/* Font Size Selector */}
                <div className="bg-white/85 dark:bg-slate-900/80 rounded-2xl p-3.5 border border-[#2d5016]/12 dark:border-emerald-500/15 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">Cỡ chữ hiển thị</span>
                    <span className="text-[11px] font-black text-primary dark:text-emerald-400 tabular-nums">{fontSizePx}px</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {FONT_SIZES.map((sz) => {
                      const active = fontSizePx === sz.px;
                      return (
                        <button
                          key={sz.px}
                          type="button"
                          onClick={() => handleSelectFontSize(sz.px)}
                          className={cn(
                            'py-2 rounded-xl text-[11px] font-extrabold transition-all active:scale-95',
                            active
                              ? 'bg-primary dark:bg-emerald-600 text-white shadow-xs'
                              : 'bg-[#f6f7f5] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          )}
                        >
                          {sz.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Font Family Selector */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 pl-1">
                    Chọn phông chữ
                  </div>
                  <div className="bg-white/85 dark:bg-slate-900/80 rounded-2xl border border-[#2d5016]/12 dark:border-emerald-500/15 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
                    {FONT_CHOICES.map((f) => {
                      const active = selectedFont === f.name;
                      return (
                        <button
                          key={f.name}
                          type="button"
                          onClick={() => handleSelectFont(f.name)}
                          className={cn(
                            'w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors',
                            active
                              ? 'bg-primary/8 dark:bg-emerald-500/12'
                              : 'active:bg-slate-50 dark:active:bg-slate-800/60'
                          )}
                        >
                          <div className="min-w-0">
                            <div
                              className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate"
                              style={{ fontFamily: `"${f.name}", sans-serif` }}
                            >
                              {f.name}
                            </div>
                            <div className="text-[10.5px] text-slate-400">{f.desc}</div>
                          </div>
                          {active && <Check size={17} className="text-primary dark:text-emerald-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    handleSelectFont('Be Vietnam Pro');
                    handleSelectFontSize(16);
                  }}
                  className="w-full py-2.5 rounded-xl bg-white/85 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-400 active:scale-98 transition-transform"
                >
                  Khôi phục mặc định
                </button>
              </div>
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
