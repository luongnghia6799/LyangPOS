import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { m, AnimatePresence } from 'framer-motion';
import {
    Sun, Moon, ShoppingCart, ChevronDown, SlidersHorizontal,
    TrendingUp, Tags, ListChecks, Package, Users, ClipboardList,
    BookOpen, Sparkles
} from './SolarIcons';
import MobileBottomNav from './MobileBottomNav';
import MobileMenu from './MobileMenu';
import useMobileNative from '../../hooks/useMobileNative';
import axios from 'axios';
import { cn } from '../../lib/utils';

const ROUTE_META = {
    '/mobile-dashboard': { title: 'Tổng Quan', icon: TrendingUp },
    '/mobile-pos': { title: 'Bán Hàng POS', icon: ShoppingCart },
    '/mobile-products': { title: 'Sản Phẩm', icon: Tags },
    '/mobile-orders': { title: 'Soạn Đơn', icon: ListChecks },
    '/mobile-purchase': { title: 'Nhập Hàng', icon: Package },
    '/mobile-partners': { title: 'Đối Tác', icon: Users },
    '/mobile-inventory': { title: 'Kiểm Kho', icon: ClipboardList },
    '/mobile-history': { title: 'Lịch Sử', icon: BookOpen },
    '/mobile-settings': { title: 'Cài Đặt', icon: SlidersHorizontal },
    '/mobile-ai-consultant': { title: 'AI Tư Vấn', icon: Sparkles },
};

export default function MobileLayout({ children }) {
    const location = useLocation();
    const navigate = useNavigate();
    const { triggerHaptic, setStatusBarColor } = useMobileNative();

    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isDarkMode, setIsDarkMode] = useState(() => {
        return document.documentElement.classList.contains('dark');
    });

    const currentRoute = ROUTE_META[location.pathname] || { title: 'LyangPOS', icon: Sparkles };
    const pageTitle = currentRoute.title;
    const PageIcon = currentRoute.icon;

    const toggleDarkMode = () => {
        triggerHaptic('light');
        const nextDark = !isDarkMode;
        setIsDarkMode(nextDark);
        if (nextDark) {
            document.documentElement.classList.add('dark');
            localStorage.setItem('theme', 'dark');
            setStatusBarColor('#000000');
        } else {
            document.documentElement.classList.remove('dark');
            localStorage.setItem('theme', 'light');
            setStatusBarColor('#f6f7f5');
        }
    };

    useEffect(() => {
        setStatusBarColor(isDarkMode ? '#000000' : '#f6f7f5');
    }, [isDarkMode, setStatusBarColor]);

    // Sync saved mobile font size scale to root <html> font-size
    useEffect(() => {
        const applyMobileFontSize = () => {
            try {
                const saved = localStorage.getItem('mobile_font_size');
                if (saved) {
                    const px = parseInt(saved, 10);
                    if (px >= 13 && px <= 20) {
                        document.documentElement.style.fontSize = `${px}px`;
                        return;
                    }
                }
                document.documentElement.style.fontSize = '';
            } catch {}
        };
        applyMobileFontSize();
        window.addEventListener('mobile_font_size_changed', applyMobileFontSize);
        return () => {
            window.removeEventListener('mobile_font_size_changed', applyMobileFontSize);
            document.documentElement.style.fontSize = '';
        };
    }, []);

    const [reminderCount, setReminderCount] = useState(0);

    useEffect(() => {
        const fetchCounts = async () => {
            try {
                const res = await axios.get('/api/reminders/counts');
                if (res.data) setReminderCount(res.data.today || res.data.pending || 0);
            } catch (e) {}
        };
        fetchCounts();
        const timer = setInterval(fetchCounts, 10000);
        const handleReminderEvent = () => fetchCounts();
        window.addEventListener('pos_reminder_event', handleReminderEvent);
        return () => {
            clearInterval(timer);
            window.removeEventListener('pos_reminder_event', handleReminderEvent);
        };
    }, []);

    const isPOSPage = location.pathname === '/mobile-pos';
    const isDashboardPage = location.pathname === '/mobile-dashboard';
    const isFullHeightPage = location.pathname === '/mobile-ai-consultant';

    const capsuleGradientStyle = {
        backgroundImage:
            'radial-gradient(circle at 0% 0%, rgba(45, 80, 22, 0.11) 0%, transparent 62%), radial-gradient(circle at 100% 100%, rgba(212, 165, 116, 0.16) 0%, transparent 62%)',
    };

    return (
        <div className="h-[100dvh] w-full bg-[#f6f7f5] dark:bg-black text-slate-800 dark:text-slate-100 flex flex-col overflow-hidden android-webview selection:bg-primary/20">
            {/* Seamless Top App Bar with Sleek Dual Pill Capsules */}
            <header className="shrink-0 z-40 bg-[#f6f7f5] dark:bg-black safe-area-pt transition-colors">
                <div className="flex items-center justify-between h-14 px-3.5 max-w-md mx-auto gap-2">
                    {/* Left: Interactive Page Switcher Capsule */}
                    <button
                        type="button"
                        onClick={() => {
                            triggerHaptic('light');
                            setIsMenuOpen(true);
                        }}
                        style={capsuleGradientStyle}
                        className="flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-full bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border border-[#2d5016]/15 dark:border-emerald-500/20 shadow-[0_4px_14px_-6px_rgba(45,80,22,0.16)] active:scale-95 transition-all android-touchable min-w-0"
                    >
                        <div className="w-7 h-7 rounded-full bg-primary/12 dark:bg-emerald-500/15 text-primary dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <PageIcon size={16} />
                        </div>
                        <span className="font-black text-[13.5px] tracking-tight text-slate-900 dark:text-slate-100 truncate">
                            {pageTitle}
                        </span>
                        <span className={cn(
                            "w-5 h-5 rounded-full bg-[#2d5016]/8 dark:bg-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0 transition-transform duration-200",
                            isMenuOpen && "rotate-180"
                        )}>
                            <ChevronDown size={13} />
                        </span>
                    </button>

                    {/* Right: Unified Quick Action Capsule */}
                    <div
                        style={capsuleGradientStyle}
                        className="flex items-center gap-0.5 p-1 rounded-full bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border border-[#2d5016]/15 dark:border-emerald-500/20 shadow-[0_4px_14px_-6px_rgba(45,80,22,0.16)] shrink-0"
                    >
                        {(isPOSPage || isDashboardPage) && (
                            <button
                                type="button"
                                onClick={() => {
                                    triggerHaptic('light');
                                    window.dispatchEvent(new CustomEvent(isPOSPage ? 'mobile_pos_open_settings' : 'mobile_dashboard_open_settings'));
                                }}
                                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 transition-all android-touchable"
                                aria-label={isPOSPage ? 'Cài đặt hiển thị POS' : 'Cài đặt font & cỡ chữ'}
                                title={isPOSPage ? 'Cài đặt hiển thị POS' : 'Cài đặt font & cỡ chữ'}
                            >
                                <SlidersHorizontal size={17} />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={toggleDarkMode}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-90 transition-all android-touchable"
                            aria-label="Toggle Theme"
                        >
                            <AnimatePresence mode="wait" initial={false}>
                                <m.span
                                    key={isDarkMode ? 'sun' : 'moon'}
                                    initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
                                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                                    exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
                                    transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
                                    className="flex items-center justify-center"
                                >
                                    {isDarkMode ? <Sun size={18} className="text-amber-400" /> : <Moon size={17} className="text-slate-600" />}
                                </m.span>
                            </AnimatePresence>
                        </button>

                        {!isPOSPage && (
                            <button
                                type="button"
                                onClick={() => {
                                    triggerHaptic('light');
                                    navigate('/mobile-pos');
                                }}
                                className="w-8 h-8 rounded-full flex items-center justify-center text-white bg-primary dark:bg-emerald-600 active:scale-90 transition-all android-touchable"
                                aria-label="Mở Bán Hàng POS"
                                title="Mở Bán Hàng POS"
                            >
                                <ShoppingCart size={16} />
                            </button>
                        )}
                    </div>
                </div>
            </header>

            {/* Main WebView Content Area */}
            <main
                className={cn(
                    "flex-1 min-h-0 w-full max-w-md mx-auto overflow-x-hidden",
                    isFullHeightPage
                        ? "overflow-hidden flex flex-col pb-0"
                        : "pb-6 overflow-y-auto overscroll-y-contain touch-pan-y"
                )}
                style={isFullHeightPage ? undefined : { WebkitOverflowScrolling: 'touch' }}
            >
                <m.div
                    key={location.pathname}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className={isFullHeightPage ? 'flex-1 min-h-0 flex flex-col h-full' : 'min-h-full'}
                    style={{ willChange: 'transform, opacity' }}
                >
                    {children}
                </m.div>
            </main>

            {/* Material 3 Bottom Sheet Menu Drawer */}
            <MobileMenu isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />
        </div>
    );
}
