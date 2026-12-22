import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion as m, AnimatePresence } from 'framer-motion';
import {
    ArrowLeft,
    ArrowRight,
    RotateCcw,
    Moon,
    Sun,
    LogOut,
    LayoutDashboard,
    ShoppingCart,
    History,
    Maximize,
    Minimize,
    PackagePlus,
    TrendingUp,
    ChevronRight,
    Cloud,
    Landmark,
    Search,
    Copy
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { cn } from '../../lib/utils';
import { checkIsAdmin } from '../../lib/auth';
import { executeMisaAccountingSync } from '../../lib/misaSync';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

const MENU_CONTAINER_VARIANTS = {
    hidden: { opacity: 0, scale: 0.94, y: -8 },
    visible: {
        opacity: 1,
        scale: 1,
        y: 0,
        transition: {
            duration: 0.17,
            ease: [0.22, 1, 0.36, 1],
        },
    },
    exit: {
        opacity: 0,
        scale: 0.95,
        y: -6,
        transition: {
            duration: 0.14,
            delay: 0.09,
            ease: [0.4, 0, 1, 1],
        },
    },
};

const MENU_LIST_VARIANTS = {
    hidden: {},
    visible: {
        transition: {
            delayChildren: 0.02,
            staggerChildren: 0.022,
        },
    },
    exit: {
        transition: {
            staggerChildren: 0.014,
            staggerDirection: -1,
        },
    },
};

const WATERFALL_ITEM_VARIANTS = {
    hidden: { opacity: 0, y: -10, scale: 0.97 },
    visible: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: {
            duration: 0.18,
            ease: [0.22, 1, 0.36, 1],
        },
    },
    exit: {
        opacity: 0,
        y: -8,
        scale: 0.97,
        transition: {
            duration: 0.11,
            ease: [0.4, 0, 1, 1],
        },
    },
};

const WATERFALL_DIVIDER_VARIANTS = {
    hidden: { opacity: 0, scaleX: 0.4 },
    visible: {
        opacity: 1,
        scaleX: 1,
        transition: { duration: 0.15, ease: [0.22, 1, 0.36, 1] },
    },
    exit: {
        opacity: 0,
        scaleX: 0.4,
        transition: { duration: 0.09, ease: [0.4, 0, 1, 1] },
    },
};

const ContextMenu = () => {
    const isGlassTheme = useGlassTheme();
    const rawGlassStyle = useCardGlassStyle({ opacityScale: 1.5, includeGlow: false });

    const [isVisible, setIsVisible] = useState(false);
    const [position, setPosition] = useState({ x: 0, y: 0, origin: 'top left' });
    const [selectedText, setSelectedText] = useState('');
    const [isDarkMode, setIsDarkMode] = useState(document.documentElement.classList.contains('dark'));
    const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement);

    const menuRef = useRef(null);
    const navigate = useNavigate();
    const location = useLocation();

    const isPOS = location.pathname === '/pos';
    const isPurchase = location.pathname === '/purchase';
    const isAnalysis = location.pathname === '/analysis';
    const isDashboard = location.pathname === '/';
    const isHistory = location.pathname === '/history';
    const isAccounting = location.pathname.startsWith('/accounting');

    const [isSyncingMisa, setIsSyncingMisa] = useState(false);
    const [accountingEnabled, setAccountingEnabled] = useState(() => {
        if (import.meta.env.VITE_FEATURE_ACCOUNTING_ENABLED === 'false') return false;
        return localStorage.getItem('feature_accounting_enabled') !== 'false';
    });

    const handleQuickSyncMisa = async () => {
        setIsVisible(false);
        if (isSyncingMisa) return;

        setIsSyncingMisa(true);
        const toastId = toast.loading("Đang đồng bộ tồn kho từ MISA AMIS...");
        try {
            const res = await executeMisaAccountingSync();
            if (res.success) {
                toast.success(res.message, { id: toastId, duration: 5000 });
            } else {
                toast.error(res.message, { id: toastId, duration: 5000 });
            }
        } catch (err) {
            console.error("Right-click MISA sync error:", err);
            const msg = err.message || err.response?.data?.error || "Lỗi khi đồng bộ tồn kho từ MISA";
            toast.error(msg, { id: toastId, duration: 5000 });
        } finally {
            setIsSyncingMisa(false);
        }
    };

    const currentUser = React.useMemo(() => {
        try {
            return JSON.parse(sessionStorage.getItem('user') || '{}');
        } catch (e) {
            return {};
        }
    }, []);
    const isAdmin = checkIsAdmin(currentUser?.role);

    useEffect(() => {
        const handleAccountingUpdate = () => {
            if (import.meta.env.VITE_FEATURE_ACCOUNTING_ENABLED === 'false') {
                setAccountingEnabled(false);
            } else {
                setAccountingEnabled(localStorage.getItem('feature_accounting_enabled') !== 'false');
            }
        };
        window.addEventListener('storage', handleAccountingUpdate);
        window.addEventListener('settings_updated', handleAccountingUpdate);
        return () => {
            window.removeEventListener('storage', handleAccountingUpdate);
            window.removeEventListener('settings_updated', handleAccountingUpdate);
        };
    }, []);

    const handleContextMenu = useCallback((e) => {
        // Hold Shift for native browser context menu
        if (e.shiftKey) return;

        const target = e.target;
        if (!target || typeof target.closest !== 'function') return;

        if (target.closest('.group\\/btn-mascot') || target.closest('[data-no-button-mascot]')) {
            return;
        }

        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
            return;
        }

        e.preventDefault();

        // Capture any currently highlighted text for smart contextual actions
        const selection = (window.getSelection?.()?.toString() || '').trim();
        setSelectedText(selection);
        setIsDarkMode(document.documentElement.classList.contains('dark'));

        if (import.meta.env.VITE_FEATURE_ACCOUNTING_ENABLED === 'false') {
            setAccountingEnabled(false);
        } else {
            setAccountingEnabled(localStorage.getItem('feature_accounting_enabled') !== 'false');
        }

        const menuWidth = 264;
        const menuHeight = selection ? 460 : 410;
        let x = e.clientX;
        let y = e.clientY;
        let originX = 'left';
        let originY = 'top';

        if (x + menuWidth > window.innerWidth - 8) {
            x = Math.max(8, x - menuWidth);
            originX = 'right';
        }
        if (y + menuHeight > window.innerHeight - 8) {
            y = Math.max(8, window.innerHeight - menuHeight - 8);
            originY = 'bottom';
        }

        setPosition({ x: Math.max(8, x), y: Math.max(8, y), origin: `${originY} ${originX}` });
        setIsVisible(true);
    }, []);

    const handleClick = useCallback(() => {
        setIsVisible(false);
    }, []);

    useEffect(() => {
        window.addEventListener('contextmenu', handleContextMenu);
        window.addEventListener('click', handleClick);
        window.addEventListener('scroll', handleClick, true);

        const handleKeyDown = (e) => {
            if (e.key === 'Escape') setIsVisible(false);
            if (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'i')) {
                if (window.__TAURI__) {
                    window.__TAURI__.core.invoke('open_devtools').catch(console.error);
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);

        const handleFullscreenChange = () => {
            if (window.__TAURI__) {
                try {
                    window.__TAURI__.window.getCurrentWindow().isFullscreen()
                        .then(setIsFullscreen)
                        .catch(() => setIsFullscreen(prev => !prev));
                } catch (e) {
                    setIsFullscreen(prev => !prev);
                }
            } else {
                setIsFullscreen(!!document.fullscreenElement);
            }
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        window.addEventListener('tauri-fullscreenchange', handleFullscreenChange);

        return () => {
            window.removeEventListener('contextmenu', handleContextMenu);
            window.removeEventListener('click', handleClick);
            window.removeEventListener('scroll', handleClick, true);
            window.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            window.removeEventListener('tauri-fullscreenchange', handleFullscreenChange);
        };
    }, [handleContextMenu, handleClick]);

    const handleAction = (action) => {
        setIsVisible(false);
        switch (action) {
            case 'copy':
                if (selectedText) {
                    navigator.clipboard?.writeText(selectedText)
                        .then(() => toast.success(`Đã sao chép "${selectedText.slice(0, 28)}${selectedText.length > 28 ? '…' : ''}"`))
                        .catch(() => toast.error('Không thể sao chép'));
                }
                break;
            case 'global-search':
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
                break;
            case 'back': window.history.back(); break;
            case 'forward': window.history.forward(); break;
            case 'reload': window.location.reload(); break;
            case 'theme': {
                const isDark = document.documentElement.classList.toggle('dark');
                setIsDarkMode(isDark);
                localStorage.setItem('theme', isDark ? 'dark' : 'light');
                break;
            }
            case 'fullscreen':
                if (window.__TAURI__) {
                    window.__TAURI__.core.invoke('toggle_fullscreen')
                        .then(() => {
                            window.dispatchEvent(new CustomEvent('tauri-fullscreenchange'));
                        })
                        .catch(console.error);
                } else {
                    if (!document.fullscreenElement) {
                        document.documentElement.requestFullscreen();
                    } else {
                        document.exitFullscreen();
                    }
                }
                break;
            case 'dashboard': navigate('/'); break;
            case 'pos': navigate('/pos'); break;
            case 'purchase': navigate('/purchase'); break;
            case 'analysis': navigate('/analysis'); break;
            case 'history': navigate('/history'); break;
            case 'accounting': navigate('/accounting/inventory'); break;
            case 'logout':
                localStorage.removeItem('user');
                sessionStorage.removeItem('user');
                navigate('/welcome');
                break;
            default: break;
        }
    };

    const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const menuSurfaceStyle = {
        position: 'fixed',
        top: position.y,
        left: position.x,
        transformOrigin: position.origin || 'top left',
        willChange: 'transform, opacity',
        zIndex: 999999,
        ...(isGlassTheme
            ? {
                backgroundColor: rawGlassStyle.backgroundColor || (isDarkDoc ? 'rgba(14, 20, 17, 0.92)' : 'rgba(255, 255, 255, 0.9)'),
                ...(rawGlassStyle.backgroundImage ? { backgroundImage: rawGlassStyle.backgroundImage } : {}),
                borderColor: rawGlassStyle.borderColor || (isDarkDoc ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'),
            }
            : {})
    };

    return (
        <>
            {createPortal(
                <AnimatePresence>
                    {isVisible && (
                        <m.div
                            ref={menuRef}
                            variants={MENU_CONTAINER_VARIANTS}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            style={menuSurfaceStyle}
                            className={cn(
                                "manga-dropdown relative w-[264px] text-slate-800 dark:text-slate-100 rounded-2xl border shadow-[0_20px_50px_-12px_rgba(0,0,0,0.28)] dark:shadow-[0_25px_60px_rgba(0,0,0,0.7)] p-2 overflow-hidden select-none frosted-glass dropdown-frosted-glass",
                                !isGlassTheme && "border-black/[0.08] dark:border-white/[0.1]"
                            )}
                        >
                            {/* Content Layer - Waterfall Cascade */}
                            <m.div variants={MENU_LIST_VARIANTS} className="relative z-10 flex flex-col gap-0.5">
                                {/* Quick Utility Dock */}
                                <m.div
                                    variants={WATERFALL_ITEM_VARIANTS}
                                    className="flex items-center justify-between px-1.5 py-1 mb-1 bg-black/[0.035] dark:bg-white/[0.06] rounded-xl border border-black/[0.05] dark:border-white/[0.06]"
                                >
                                    <MenuIconButton icon={ArrowLeft} onClick={() => handleAction('back')} title="Quay lại" />
                                    <MenuIconButton icon={ArrowRight} onClick={() => handleAction('forward')} title="Tiến tới" />
                                    <MenuIconButton icon={RotateCcw} onClick={() => handleAction('reload')} title="Tải lại trang" />
                                    <div className="w-px h-4 bg-black/[0.08] dark:bg-white/[0.1]" />
                                    <MenuIconButton
                                        icon={isFullscreen ? Minimize : Maximize}
                                        onClick={() => handleAction('fullscreen')}
                                        title={isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}
                                    />
                                    <MenuIconButton
                                        icon={isDarkMode ? Sun : Moon}
                                        onClick={() => handleAction('theme')}
                                        title={isDarkMode ? "Chuyển sang chế độ Sáng" : "Chuyển sang chế độ Tối"}
                                        className="text-amber-500 dark:text-amber-400 hover:bg-amber-500/15"
                                    />
                                </m.div>

                                {/* Smart Contextual Actions (Selection + Global Search) */}
                                {selectedText && (
                                    <MenuItem
                                        icon={Copy}
                                        label={`Sao chép "${selectedText.slice(0, 18)}${selectedText.length > 18 ? '…' : ''}"`}
                                        accent
                                        onClick={() => handleAction('copy')}
                                    />
                                )}
                                <MenuItem
                                    icon={Search}
                                    label="Tìm kiếm nhanh"
                                    shortcut="Ctrl+K"
                                    onClick={() => handleAction('global-search')}
                                />

                                <m.div variants={WATERFALL_DIVIDER_VARIANTS} className="h-px bg-black/[0.06] dark:bg-white/[0.08] my-1 mx-1 origin-left" />

                                {/* Main Navigation */}
                                {isAdmin && (
                                    <MenuItem
                                        icon={LayoutDashboard}
                                        label="Tổng quan"
                                        active={isDashboard}
                                        onClick={() => handleAction('dashboard')}
                                    />
                                )}
                                <MenuItem
                                    icon={ShoppingCart}
                                    label="Bán hàng (POS)"
                                    active={isPOS}
                                    onClick={() => handleAction('pos')}
                                />
                                <MenuItem
                                    icon={PackagePlus}
                                    label="Nhập hàng"
                                    active={isPurchase}
                                    onClick={() => handleAction('purchase')}
                                />
                                {isAdmin && (
                                    <MenuItem
                                        icon={TrendingUp}
                                        label="Tổng hợp"
                                        active={isAnalysis}
                                        onClick={() => handleAction('analysis')}
                                    />
                                )}
                                <MenuItem
                                    icon={History}
                                    label="Lịch sử đơn"
                                    active={isHistory}
                                    onClick={() => handleAction('history')}
                                />

                                {/* Accounting & MISA */}
                                {accountingEnabled && (
                                    <>
                                        <m.div variants={WATERFALL_DIVIDER_VARIANTS} className="h-px bg-black/[0.06] dark:bg-white/[0.08] my-1 mx-1 origin-left" />
                                        <MenuItem
                                            icon={Cloud}
                                            label={isSyncingMisa ? "Đang đồng bộ MISA..." : "Đồng bộ nhanh MISA"}
                                            highlight
                                            badge="MISA"
                                            onClick={handleQuickSyncMisa}
                                            disabled={isSyncingMisa}
                                        />
                                        {isAdmin && (
                                            <MenuItem
                                                icon={Landmark}
                                                label="Sổ Kho Kế Toán"
                                                active={isAccounting}
                                                onClick={() => handleAction('accounting')}
                                            />
                                        )}
                                    </>
                                )}

                                <m.div variants={WATERFALL_DIVIDER_VARIANTS} className="h-px bg-black/[0.06] dark:bg-white/[0.08] my-1 mx-1 origin-left" />

                                <MenuItem
                                    icon={LogOut}
                                    label="Đăng xuất"
                                    danger
                                    onClick={() => handleAction('logout')}
                                />

                                {/* Minimal Theme Footer */}
                                <m.div
                                    variants={WATERFALL_ITEM_VARIANTS}
                                    className="mt-1 px-2.5 py-1.5 bg-black/[0.03] dark:bg-white/[0.05] rounded-xl flex items-center justify-between border border-black/[0.05] dark:border-white/[0.06]"
                                >
                                    <span className="text-[9px] font-black text-slate-400 tracking-[0.16em] uppercase">LyangPOS v4.0</span>
                                    <span className="text-[9px] font-bold text-slate-400/80">Shift+Click: Gốc</span>
                                </m.div>
                            </m.div>
                        </m.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </>
    );
};

const MenuItem = ({ icon: Icon, label, onClick, active, danger, highlight, accent, badge, shortcut, disabled }) => (
    <m.button
        type="button"
        variants={WATERFALL_ITEM_VARIANTS}
        onClick={onClick}
        disabled={disabled}
        className={cn(
            "w-full group flex items-center justify-between px-2.5 py-1.5 rounded-xl transition-colors font-semibold text-xs cursor-pointer disabled:opacity-50 disabled:pointer-events-none",
            active
                ? "bg-primary/14 text-primary font-black border border-primary/25"
                : accent
                    ? "bg-primary/10 hover:bg-primary/18 text-primary font-bold border border-primary/20"
                    : highlight
                        ? "bg-sky-500/10 hover:bg-sky-500/18 text-sky-700 dark:text-sky-300 font-bold border border-sky-500/20"
                        : danger
                            ? "text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-300"
                            : "text-slate-700 dark:text-slate-200 hover:bg-primary/[0.08] dark:hover:bg-white/[0.08] hover:text-slate-900 dark:hover:text-white"
        )}
    >
        <div className="flex items-center gap-2.5 min-w-0">
            <Icon size={15} className={cn(
                "shrink-0 transition-transform duration-150",
                active || accent ? "text-primary" :
                highlight ? "text-sky-600 dark:text-sky-400" :
                danger ? "text-rose-500 dark:text-rose-400" :
                "text-slate-400 dark:text-slate-400 group-hover:text-primary"
            )} />
            <span className="text-xs font-bold tracking-tight truncate">{label}</span>
        </div>
        {badge ? (
            <span className="text-[9px] font-black uppercase tracking-wider bg-sky-500/18 text-sky-600 dark:text-sky-300 px-1.5 py-0.5 rounded-md shrink-0">
                {badge}
            </span>
        ) : shortcut ? (
            <span className="text-[9.5px] font-bold text-slate-400 bg-black/[0.04] dark:bg-white/[0.08] px-1.5 py-0.5 rounded-md shrink-0 font-mono">
                {shortcut}
            </span>
        ) : (
            <ChevronRight size={13} className={cn(
                "opacity-0 -translate-x-1 group-hover:opacity-70 group-hover:translate-x-0 transition-all shrink-0",
                active ? "opacity-80 translate-x-0 text-primary" :
                highlight ? "opacity-70 translate-x-0 text-sky-600 dark:text-sky-400" :
                danger ? "text-rose-500" : "text-slate-400 group-hover:text-primary"
            )} />
        )}
    </m.button>
);

const MenuIconButton = ({ icon: Icon, onClick, title, className }) => (
    <button
        type="button"
        onClick={onClick}
        title={title}
        className={cn(
            "p-2 rounded-lg hover:bg-black/[0.06] dark:hover:bg-white/[0.1] text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-white transition-colors active:scale-95 cursor-pointer",
            className
        )}
    >
        <Icon size={15} />
    </button>
);

export default ContextMenu;
