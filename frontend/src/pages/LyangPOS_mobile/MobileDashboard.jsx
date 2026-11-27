import React, { useEffect, useState, useMemo, useCallback } from 'react';
import axios from 'axios';
import { m } from 'framer-motion';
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
  BarChart3
} from 'lucide-react';
import { formatNumber, cn } from '../../lib/utils';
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

  const formatMoney = (val) => (hideFigures ? '••••••' : `${formatNumber(val || 0)}đ`);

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
    <div className="p-3.5 space-y-4 no-print font-sans pb-10">
      <MobileMenu isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

      {/* 1. HERO FINANCIAL / SHIFT COMMAND CARD */}
      <m.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-[1.75rem] p-5 text-white relative overflow-hidden shadow-xl shadow-primary/20 bg-gradient-to-br from-[#234212] via-[#2d5016] to-[#3f6b25] dark:from-[#0b1f15] dark:via-[#102c1e] dark:to-[#173b29] border border-white/10"
      >
        {/* Subtle Decorative Radial Glow */}
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-amber-300/15 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-44 h-44 rounded-full bg-emerald-300/10 blur-2xl pointer-events-none" />

        <div className="relative z-10">
          {/* Top Greeting & Controls */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                {greetingText} • {currentTime.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
              </p>
              <h2 className="text-base font-black tracking-tight truncate mt-0.5">
                {currentUser?.display_name || currentUser?.name || currentUser?.username || (isAdmin ? 'Quản trị viên' : 'Nhân viên')}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {isAdmin && (
                <button
                  type="button"
                  onClick={toggleHideFigures}
                  aria-label={hideFigures ? 'Hiện số tiền' : 'Ẩn số tiền'}
                  className="w-8 h-8 rounded-full bg-white/12 active:scale-90 transition-transform flex items-center justify-center backdrop-blur-sm"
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
                className="w-8 h-8 rounded-full bg-white/12 active:scale-90 transition-transform flex items-center justify-center backdrop-blur-sm"
              >
                <RefreshCw size={14} className={cn(loading && 'animate-spin')} />
              </button>
            </div>
          </div>

          {/* Main KPI or Staff CTA */}
          {isAdmin ? (
            <div className="mt-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/70 block">
                    Doanh thu hôm nay
                  </span>
                  <div className="text-[28px] font-black tracking-tight leading-none mt-1">
                    {formatMoney(stats.revenue)}
                  </div>
                </div>

                <div className="text-right px-3 py-1.5 rounded-2xl bg-white/12 backdrop-blur-sm border border-white/10 shrink-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200 block">
                    Lợi nhuận
                  </span>
                  <span className="text-sm font-black text-white">
                    {formatMoney(stats.profit)}
                  </span>
                </div>
              </div>

              {/* Cash vs Purchase Micro Strip */}
              <div className="grid grid-cols-2 gap-2 mt-4 pt-3.5 border-t border-white/15">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-xl bg-white/12 flex items-center justify-center shrink-0">
                    <Wallet size={14} className="text-emerald-200" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold text-white/65 block">Thực thu</span>
                    <span className="text-xs font-extrabold truncate block">
                      {formatMoney(stats.cash_revenue ?? stats.revenue)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-xl bg-white/12 flex items-center justify-center shrink-0">
                    <Truck size={14} className="text-amber-200" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold text-white/65 block">Nhập hôm nay</span>
                    <span className="text-xs font-extrabold truncate block">
                      {formatMoney(todayPurchases)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 pt-3.5 border-t border-white/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Store size={18} className="text-emerald-200" />
                <span className="text-xs font-bold text-white/90">Sẵn sàng bán hàng</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('medium');
                  navigate('/mobile-pos');
                }}
                className="px-3.5 py-2 rounded-xl bg-white text-[#2d5016] font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md active:scale-95 transition-transform"
              >
                <span>Mở POS</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      </m.div>

      {/* 2. QUICK ACTIONS ICON DOCK */}
      <div className="grid grid-cols-5 gap-2">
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
              className="flex flex-col items-center gap-1.5 active:scale-92 transition-transform"
            >
              <div className={cn('w-12 h-12 rounded-2xl flex items-center justify-center', item.bg)}>
                <IconComp size={20} strokeWidth={2.2} />
              </div>
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 leading-tight text-center">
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
            className="text-left bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200/80 dark:border-slate-800 shadow-xs active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <TrendingUp size={16} />
              </div>
              <ChevronRight size={15} className="text-slate-300 dark:text-slate-600" />
            </div>
            <div className="mt-2.5">
              <span className="text-[11px] font-bold text-slate-400 block">Khách nợ</span>
              <span className="text-sm font-black text-slate-900 dark:text-white truncate block mt-0.5">
                {formatMoney(stats.customer_debt)}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              navigate('/mobile-partners');
            }}
            className="text-left bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200/80 dark:border-slate-800 shadow-xs active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <TrendingDown size={16} />
              </div>
              <ChevronRight size={15} className="text-slate-300 dark:text-slate-600" />
            </div>
            <div className="mt-2.5">
              <span className="text-[11px] font-bold text-slate-400 block">Nợ nhà cung cấp</span>
              <span className="text-sm font-black text-slate-900 dark:text-white truncate block mt-0.5">
                {formatMoney(stats.supplier_debt)}
              </span>
            </div>
          </button>
        </div>
      )}

      {/* 4. INTERACTIVE 7-DAY REVENUE BAR CHART (Admin Only) */}
      {isAdmin && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-1.5">
              <BarChart3 size={16} className="text-primary dark:text-emerald-400" />
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                Doanh thu 7 ngày
              </span>
            </div>
            {activeDay && (
              <div className="text-right">
                <span className="text-[10px] font-bold text-slate-400 mr-1.5">
                  {activeDay.date.split('-').reverse().slice(0, 2).join('/')}
                </span>
                <span className="text-xs font-black text-primary dark:text-emerald-400">
                  {formatMoney(activeDay.revenue)}
                </span>
              </div>
            )}
          </div>

          {loading && chartData.length === 0 ? (
            <div className="h-28 flex items-center justify-center text-xs font-bold text-slate-400 animate-pulse">
              Đang tải biểu đồ...
            </div>
          ) : chartData.length === 0 ? (
            <div className="h-24 flex items-center justify-center text-xs text-slate-400 italic">
              Chưa có dữ liệu 7 ngày qua
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1.5 items-end h-28 pt-2">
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
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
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
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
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
    </div>
  );
}
