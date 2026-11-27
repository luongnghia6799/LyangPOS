import React, { useState, useEffect } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import {
    User, ArrowRight, ArrowLeft, Sparkles, LogIn,
    Sun, Moon, ShieldCheck, Wifi, X, Eye, EyeOff,
    Shield, ChevronRight, Palette, CheckCircle2, KeyRound,
    Delete, Keyboard, Grid3X3, Lock, Check
} from 'lucide-react';
import { cn } from '../../lib/utils';
import InteractiveMascotAvatar from '../widgets/InteractiveMascotAvatar';

export default function MobileWelcomeView({
    // Theme & appearance
    currentTheme,
    themeConfig,
    themeOptions,
    activeStyles,
    isDark,
    applyTheme,
    toggleDarkMode,
    // Header & status
    shopInfo,
    serverIp,
    timeGreeting,
    LiveClock,
    onOpenLanModal,
    // Auth state & handlers
    users,
    activeTab,
    setActiveTab,
    selectedUser,
    selectedUserLoading,
    handleSelectUser,
    getUserAvatar,
    // PIN pad
    quickPinInput,
    setQuickPinInput,
    handleQuickPinSubmit,
    handleNumpadPress,
    // Form
    isLogin,
    setIsLogin,
    formData,
    setFormData,
    showPassword,
    setShowPassword,
    isSecretAdminMode,
    setIsSecretAdminMode,
    rememberMe,
    setRememberMe,
    handleSubmit,
    loading,
    error,
    setError,
}) {
    const [showThemeSheet, setShowThemeSheet] = useState(false);
    // On mobile PIN pad, default to touch numpad for fast thumb entry,
    // with one-tap toggle to full keyboard for alphanumeric passwords
    const [mobileNumpadOpen, setMobileNumpadOpen] = useState(true);

    // Reset error when switching modes
    const switchTab = (tab) => {
        setError('');
        setActiveTab(tab);
    };

    // Compact hero when typing in form or entering PIN so mobile keyboard never crowds the screen
    const isCompactHero = activeTab === 'form' || activeTab === 'pinpad';
    const GreetingIcon = timeGreeting.icon;

    // Check if a user has a saved password for 1-tap badge
    const hasSavedPassword = (u) => {
        try {
            return Boolean(
                localStorage.getItem(`saved_pwd_${u.username}`) ||
                (localStorage.getItem('saved_username') === u.username && localStorage.getItem('saved_password'))
            );
        } catch {
            return false;
        }
    };

    // Auto-focus native input when switching to keyboard mode in pinpad
    useEffect(() => {
        if (activeTab === 'pinpad' && !mobileNumpadOpen) {
            const t = setTimeout(() => {
                document.getElementById('mobile-quick-pin-input')?.focus();
            }, 120);
            return () => clearTimeout(t);
        }
    }, [activeTab, mobileNumpadOpen]);

    return (
        <div className="w-full min-h-full flex flex-col justify-between relative z-20">
            {/* 1. TOP SAFE-AREA BAR */}
            <header className="w-full shrink-0 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2 z-30">
                {/* Left: Live Clock + Connection Pill */}
                <div
                    className={cn(
                        "h-10 px-3 rounded-full border backdrop-blur-xl flex items-center gap-2 shadow-xs",
                        activeStyles.borderClass,
                        isDark ? "bg-black/30" : "bg-white/65"
                    )}
                >
                    <span className="relative flex h-2 w-2 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-70" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                    <LiveClock />
                    {serverIp && (
                        <>
                            <span className="h-3 w-px bg-black/10 dark:bg-white/15" />
                            <span className="text-[10px] font-bold opacity-70 max-w-[82px] truncate">
                                {serverIp}
                            </span>
                        </>
                    )}
                </div>

                {/* Right: Compact Glass Action Pill */}
                <div
                    className={cn(
                        "h-10 px-1.5 rounded-full border backdrop-blur-xl flex items-center gap-0.5 shadow-xs",
                        activeStyles.borderClass,
                        isDark ? "bg-black/30" : "bg-white/65"
                    )}
                >
                    {/* Theme Swatch Button */}
                    <button
                        type="button"
                        onClick={() => setShowThemeSheet(true)}
                        aria-label="Đổi chủ đề"
                        className="w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
                    >
                        <span className="relative flex h-3.5 w-3.5 items-center justify-center">
                            <span
                                className="relative inline-flex rounded-full h-3.5 w-3.5 ring-2 ring-white/80 dark:ring-slate-900 shadow-xs"
                                style={{ backgroundColor: themeConfig.color }}
                            />
                        </span>
                    </button>

                    <div className="h-3.5 w-px bg-black/10 dark:bg-white/15 mx-0.5" />

                    {/* Dark / Light Toggle */}
                    <button
                        type="button"
                        onClick={toggleDarkMode}
                        aria-label={isDark ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'}
                        className="w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
                    >
                        {isDark ? (
                            <Sun size={16} className="text-amber-400" />
                        ) : (
                            <Moon size={16} className="text-slate-600" />
                        )}
                    </button>

                    <div className="h-3.5 w-px bg-black/10 dark:bg-white/15 mx-0.5" />

                    {/* LAN Config Button */}
                    <button
                        type="button"
                        onClick={onOpenLanModal}
                        aria-label="Cấu hình mạng LAN"
                        className="w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition-transform cursor-pointer relative"
                    >
                        <Wifi size={15} className="opacity-80" />
                        <span
                            className={cn(
                                "absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ring-1 ring-white dark:ring-slate-900",
                                serverIp ? "bg-blue-500" : "bg-emerald-500"
                            )}
                        />
                    </button>
                </div>
            </header>

            {/* 2. ADAPTIVE HERO BRAND STAGE (Expands on Accounts, Compacts cleanly on PIN/Form) */}
            <div className={cn(
                "w-full shrink-0 px-5 transition-all duration-300 z-20",
                isCompactHero ? "py-2" : "py-4"
            )}>
                <AnimatePresence mode="wait">
                    {isCompactHero ? (
                        <m.div
                            key="hero-compact"
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.22 }}
                            className="flex items-center justify-center gap-3"
                        >
                            <div
                                className="w-11 h-11 rounded-2xl p-[2px] shadow-md shrink-0"
                                style={{
                                    background: `linear-gradient(135deg, ${activeStyles.primaryColor} 0%, ${activeStyles.secondaryColor} 100%)`
                                }}
                            >
                                <div className="w-full h-full rounded-[14px] overflow-hidden bg-white/95 dark:bg-slate-900 flex items-center justify-center">
                                    <InteractiveMascotAvatar size="w-full h-full" shape="rounded" scale={1.22} />
                                </div>
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-lg font-black tracking-tight leading-tight truncate">
                                    <span className={cn("bg-gradient-to-r bg-clip-text text-transparent", activeStyles.brandGradient)}>
                                        {shopInfo.shop_name || 'LyangPOS'}
                                    </span>
                                </h1>
                                <p className="text-[11px] font-bold opacity-65 flex items-center gap-1">
                                    <GreetingIcon size={11} />
                                    <span>{timeGreeting.title}</span>
                                </p>
                            </div>
                        </m.div>
                    ) : (
                        <m.div
                            key="hero-full"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.28 }}
                            className="flex flex-col items-center text-center"
                        >
                            {/* Glowing Mascot Pedestal */}
                            <div className="relative mb-3">
                                <div
                                    className="absolute -inset-2.5 rounded-[1.75rem] blur-xl opacity-45 pointer-events-none"
                                    style={{
                                        background: `linear-gradient(135deg, ${activeStyles.primaryColor} 0%, ${activeStyles.secondaryColor} 100%)`
                                    }}
                                />
                                <div
                                    className="w-[76px] h-[76px] rounded-[1.5rem] p-[2.5px] shadow-xl relative z-10"
                                    style={{
                                        background: `linear-gradient(135deg, ${activeStyles.primaryColor} 0%, ${activeStyles.secondaryColor} 100%)`
                                    }}
                                >
                                    <div className="w-full h-full rounded-[21px] overflow-hidden bg-white/95 dark:bg-slate-900 flex items-center justify-center">
                                        <InteractiveMascotAvatar size="w-full h-full" shape="rounded" scale={1.24} />
                                    </div>
                                </div>
                            </div>

                            {/* Greeting Chip */}
                            <div
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border mb-2"
                                style={{
                                    backgroundColor: `${activeStyles.primaryColor}14`,
                                    borderColor: `${activeStyles.primaryColor}2E`,
                                    color: isDark ? '#f8fafc' : activeStyles.primaryColor
                                }}
                            >
                                <GreetingIcon size={12} />
                                <span>{timeGreeting.title}</span>
                            </div>

                            {/* Shop & Brand Title */}
                            <h1 className="text-[26px] font-black tracking-tight leading-tight max-w-[90%] truncate">
                                <span className={cn("bg-gradient-to-r bg-clip-text text-transparent", activeStyles.brandGradient)}>
                                    {shopInfo.shop_name || 'LyangPOS'}
                                </span>
                            </h1>
                            <p className="text-xs font-semibold opacity-65 mt-1 max-w-[290px] line-clamp-2 leading-relaxed">
                                {timeGreeting.sub}
                            </p>
                        </m.div>
                    )}
                </AnimatePresence>
            </div>

            {/* 3. BOTTOM-ANCHORED NATIVE GLASS SHEET */}
            <div className="w-full flex-1 flex flex-col justify-end px-3 pb-[max(1rem,env(safe-area-inset-bottom))] z-20">
                <div
                    className={cn(
                        "w-full max-w-md mx-auto flex flex-col rounded-[2rem] border backdrop-blur-2xl shadow-2xl relative",
                        activeStyles.borderClass,
                        isDark ? "bg-slate-950/75" : "bg-white/85"
                    )}
                >
                    {/* Subtle Top Sheet Handle */}
                    <div className="w-full pt-2.5 pb-1 flex justify-center shrink-0">
                        <div className="w-10 h-1 rounded-full bg-black/10 dark:bg-white/15" />
                    </div>

                    {/* Mode Segmented Switcher (Hidden in PIN pad for clean focus) */}
                    {activeTab !== 'pinpad' && (
                        <div className="px-4 pt-1 pb-2 shrink-0">
                            <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-black/[0.045] dark:bg-white/[0.06] border border-black/5 dark:border-white/10">
                                <button
                                    type="button"
                                    onClick={() => switchTab('accounts')}
                                    className={cn(
                                        "py-2.5 px-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5",
                                        activeTab === 'accounts'
                                            ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                                            : "opacity-60"
                                    )}
                                >
                                    <User size={14} />
                                    <span>Vào ca ({users.length})</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => switchTab('form')}
                                    className={cn(
                                        "py-2.5 px-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5",
                                        activeTab === 'form'
                                            ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                                            : "opacity-60"
                                    )}
                                >
                                    <KeyRound size={14} />
                                    <span>Đăng nhập khác</span>
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Sheet Body */}
                    <div className="px-4 pb-4 pt-1">
                        <AnimatePresence mode="wait">
                            {/* TAB 1: ACCOUNTS LIST */}
                            {activeTab === 'accounts' && (
                                <m.div
                                    key="mobile-accounts"
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    transition={{ duration: 0.2 }}
                                    className="space-y-2.5"
                                >
                                    <div className="flex items-center justify-between px-1">
                                        <span className="text-[11px] font-black uppercase tracking-wider opacity-60">
                                            Chọn nhân viên vào ca
                                        </span>
                                        <span className="text-[10px] font-bold opacity-50">
                                            Chạm để đăng nhập
                                        </span>
                                    </div>

                                    {users.length === 0 ? (
                                        <div className="py-8 text-center space-y-2">
                                            <p className="text-xs font-bold opacity-60">Chưa có tài khoản nào được tải</p>
                                            <button
                                                type="button"
                                                onClick={() => switchTab('form')}
                                                className={cn(
                                                    "px-4 py-2.5 rounded-xl text-xs font-black text-white uppercase tracking-wider shadow-md",
                                                    activeStyles.buttonGradient
                                                )}
                                            >
                                                Đăng nhập thủ công
                                            </button>
                                        </div>
                                    ) : (
                                        <div className={cn(
                                            users.length > 4 ? "grid grid-cols-2 gap-2.5" : "space-y-2.5"
                                        )}>
                                            {users.map((u, uIdx) => {
                                                const avatarSrc = getUserAvatar(u, uIdx);
                                                const isCurrentLoading = selectedUserLoading === u.username;
                                                const isOneTap = hasSavedPassword(u);

                                                if (users.length > 4) {
                                                    // Spacious 2-col card for 5+ users
                                                    return (
                                                        <m.button
                                                            key={u.id || u.username}
                                                            type="button"
                                                            whileTap={{ scale: 0.96 }}
                                                            onClick={() => handleSelectUser(u)}
                                                            disabled={loading}
                                                            className={cn(
                                                                "p-3 rounded-2xl border flex flex-col items-center text-center transition-all cursor-pointer relative overflow-hidden",
                                                                isDark
                                                                    ? "bg-white/[0.04] active:bg-white/[0.09] border-white/10"
                                                                    : "bg-black/[0.025] active:bg-black/[0.06] border-black/5"
                                                            )}
                                                        >
                                                            <div
                                                                className="w-12 h-12 rounded-full p-[2px] mb-2 shadow-xs"
                                                                style={{
                                                                    background: `linear-gradient(135deg, ${activeStyles.primaryColor} 0%, ${activeStyles.secondaryColor} 100%)`
                                                                }}
                                                            >
                                                                <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-slate-900 flex items-center justify-center font-black">
                                                                    {isCurrentLoading ? (
                                                                        <div
                                                                            className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin"
                                                                            style={{ borderColor: activeStyles.primaryColor, borderTopColor: 'transparent' }}
                                                                        />
                                                                    ) : (
                                                                        <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <span className="text-xs font-black truncate w-full">
                                                                {u.display_name || u.username}
                                                            </span>
                                                            <span className="text-[10px] font-bold opacity-55 truncate w-full">
                                                                @{u.username}
                                                            </span>
                                                        </m.button>
                                                    );
                                                }

                                                // Flagship full-width tactile list card (1-4 users)
                                                return (
                                                    <m.button
                                                        key={u.id || u.username}
                                                        type="button"
                                                        whileTap={{ scale: 0.98 }}
                                                        onClick={() => handleSelectUser(u)}
                                                        disabled={loading}
                                                        className={cn(
                                                            "w-full p-3 rounded-2xl border flex items-center gap-3 text-left transition-all cursor-pointer group",
                                                            isDark
                                                                ? "bg-white/[0.04] active:bg-white/[0.09] border-white/10"
                                                                : "bg-black/[0.02] active:bg-black/[0.06] border-black/[0.06]"
                                                        )}
                                                    >
                                                        {/* Avatar */}
                                                        <div
                                                            className="w-12 h-12 rounded-full p-[2px] shrink-0 shadow-xs"
                                                            style={{
                                                                background: `linear-gradient(135deg, ${activeStyles.primaryColor} 0%, ${activeStyles.secondaryColor} 100%)`
                                                            }}
                                                        >
                                                            <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-slate-900 flex items-center justify-center font-black text-base">
                                                                {isCurrentLoading ? (
                                                                    <div
                                                                        className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin"
                                                                        style={{ borderColor: activeStyles.primaryColor, borderTopColor: 'transparent' }}
                                                                    />
                                                                ) : (
                                                                    <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Info */}
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="text-sm font-black truncate">
                                                                    {u.display_name || u.username}
                                                                </span>
                                                                {isOneTap && (
                                                                    <span
                                                                        className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full shrink-0"
                                                                        style={{
                                                                            backgroundColor: `${activeStyles.primaryColor}1A`,
                                                                            color: isDark ? '#fff' : activeStyles.primaryColor
                                                                        }}
                                                                    >
                                                                        1 chạm
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-[11px] font-bold opacity-55 truncate">
                                                                @{u.username}
                                                            </p>
                                                        </div>

                                                        {/* Enter Pill */}
                                                        <div
                                                            className="h-9 px-3 rounded-xl flex items-center gap-1 text-[11px] font-black uppercase tracking-wider shrink-0"
                                                            style={{
                                                                backgroundColor: `${activeStyles.primaryColor}18`,
                                                                color: isDark ? '#f8fafc' : activeStyles.primaryColor
                                                            }}
                                                        >
                                                            <span>Vào</span>
                                                            <ChevronRight size={14} />
                                                        </div>
                                                    </m.button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </m.div>
                            )}

                            {/* TAB 2: MOBILE PIN / PASSWORD PAD */}
                            {activeTab === 'pinpad' && selectedUser && (
                                <m.div
                                    key="mobile-pinpad"
                                    initial={{ opacity: 0, x: 16 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -16 }}
                                    transition={{ duration: 0.2 }}
                                    className="space-y-3"
                                >
                                    {/* Top User Strip */}
                                    <div className="flex items-center gap-2.5">
                                        <button
                                            type="button"
                                            onClick={() => switchTab('accounts')}
                                            className="w-9 h-9 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center active:scale-90 transition-transform shrink-0 cursor-pointer"
                                            aria-label="Quay lại"
                                        >
                                            <ArrowLeft size={16} />
                                        </button>

                                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                            <div
                                                className="w-10 h-10 rounded-full p-[2px] shrink-0"
                                                style={{
                                                    background: `linear-gradient(135deg, ${activeStyles.primaryColor}, ${activeStyles.secondaryColor})`
                                                }}
                                            >
                                                <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-slate-900">
                                                    <img src={getUserAvatar(selectedUser)} alt="" className="w-full h-full object-cover" />
                                                </div>
                                            </div>
                                            <div className="min-w-0">
                                                <h3 className="text-sm font-black truncate leading-tight">
                                                    {selectedUser.display_name || selectedUser.username}
                                                </h3>
                                                <p className="text-[10px] font-bold opacity-55 truncate">
                                                    @{selectedUser.username}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Toggle Numpad / Full Keyboard */}
                                        <button
                                            type="button"
                                            onClick={() => setMobileNumpadOpen(!mobileNumpadOpen)}
                                            className={cn(
                                                "h-9 px-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border transition-all cursor-pointer shrink-0",
                                                isDark
                                                    ? "bg-white/[0.06] border-white/10"
                                                    : "bg-black/[0.03] border-black/10"
                                            )}
                                        >
                                            {mobileNumpadOpen ? <Keyboard size={14} /> : <Grid3X3 size={14} />}
                                            <span>{mobileNumpadOpen ? 'Chữ' : 'Số'}</span>
                                        </button>
                                    </div>

                                    <form onSubmit={handleQuickPinSubmit} className="space-y-3">
                                        {/* Password / PIN Input */}
                                        <div className="relative">
                                            <input
                                                id="mobile-quick-pin-input"
                                                type={showPassword ? 'text' : 'password'}
                                                value={quickPinInput}
                                                onChange={(e) => setQuickPinInput(e.target.value)}
                                                readOnly={mobileNumpadOpen}
                                                inputMode={mobileNumpadOpen ? 'none' : 'text'}
                                                placeholder={mobileNumpadOpen ? 'Chạm phím số bên dưới...' : 'Nhập mật khẩu...'}
                                                className={cn(
                                                    "w-full h-13 pl-4 pr-12 rounded-2xl border-2 font-black text-center text-base tracking-[0.22em] outline-none transition-all",
                                                    isDark
                                                        ? "bg-slate-900/80 border-white/10 focus:border-emerald-500 text-white"
                                                        : "bg-black/[0.035] border-transparent focus:border-black/20 focus:bg-white text-slate-900"
                                                )}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword(!showPassword)}
                                                className="absolute inset-y-0 right-0 pr-3.5 flex items-center opacity-55 active:opacity-100 cursor-pointer"
                                            >
                                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                            </button>
                                        </div>

                                        {error && (
                                            <p className="text-xs text-rose-500 font-bold text-center bg-rose-500/10 py-2 px-3 rounded-xl">
                                                {error}
                                            </p>
                                        )}

                                        {/* Tactile Touch Numpad */}
                                        {mobileNumpadOpen && (
                                            <div className="grid grid-cols-3 gap-2">
                                                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                                                    <button
                                                        key={num}
                                                        type="button"
                                                        onClick={() => handleNumpadPress(String(num))}
                                                        className={cn(
                                                            "h-12 rounded-2xl text-lg font-black active:scale-95 transition-all cursor-pointer border",
                                                            isDark
                                                                ? "bg-white/[0.06] active:bg-white/[0.14] border-white/5"
                                                                : "bg-black/[0.035] active:bg-black/[0.1] border-black/[0.04]"
                                                        )}
                                                    >
                                                        {num}
                                                    </button>
                                                ))}
                                                <button
                                                    type="button"
                                                    onClick={() => handleNumpadPress('clear')}
                                                    className="h-12 rounded-2xl text-[11px] font-black uppercase tracking-wider bg-rose-500/10 text-rose-500 active:bg-rose-500/20 active:scale-95 transition-all cursor-pointer"
                                                >
                                                    Xóa hết
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleNumpadPress('0')}
                                                    className={cn(
                                                        "h-12 rounded-2xl text-lg font-black active:scale-95 transition-all cursor-pointer border",
                                                        isDark
                                                            ? "bg-white/[0.06] active:bg-white/[0.14] border-white/5"
                                                            : "bg-black/[0.035] active:bg-black/[0.1] border-black/[0.04]"
                                                    )}
                                                >
                                                    0
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleNumpadPress('backspace')}
                                                    className={cn(
                                                        "h-12 rounded-2xl flex items-center justify-center active:scale-95 transition-all cursor-pointer border",
                                                        isDark
                                                            ? "bg-white/[0.06] active:bg-white/[0.14] border-white/5"
                                                            : "bg-black/[0.035] active:bg-black/[0.1] border-black/[0.04]"
                                                    )}
                                                    aria-label="Xóa 1 ký tự"
                                                >
                                                    <Delete size={19} />
                                                </button>
                                            </div>
                                        )}

                                        <button
                                            type="submit"
                                            disabled={loading || !quickPinInput}
                                            className={cn(
                                                "w-full h-13 rounded-2xl text-white font-black uppercase tracking-wider text-sm shadow-lg active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45 flex items-center justify-center gap-2",
                                                activeStyles.buttonGradient
                                            )}
                                        >
                                            {loading ? (
                                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            ) : (
                                                <>
                                                    <span>Xác nhận vào ca</span>
                                                    <ArrowRight size={16} />
                                                </>
                                            )}
                                        </button>
                                    </form>
                                </m.div>
                            )}

                            {/* TAB 3: FULL LOGIN / REGISTER FORM */}
                            {activeTab === 'form' && (
                                <m.div
                                    key="mobile-form"
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    transition={{ duration: 0.2 }}
                                    className="space-y-3.5"
                                >
                                    {/* Login / Register Sub-Toggle */}
                                    <div className="flex items-center justify-between px-1">
                                        <span className="text-[11px] font-black uppercase tracking-wider opacity-60">
                                            {isLogin ? 'Đăng nhập tài khoản' : 'Tạo tài khoản mới'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setIsLogin(!isLogin);
                                                setError('');
                                            }}
                                            className="text-[11px] font-black underline underline-offset-4 cursor-pointer"
                                            style={{ color: isDark ? activeStyles.secondaryColor : activeStyles.primaryColor }}
                                        >
                                            {isLogin ? 'Tạo tài khoản?' : 'Đã có tài khoản?'}
                                        </button>
                                    </div>

                                    <form onSubmit={handleSubmit} className="space-y-3">
                                        {!isLogin && (
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-black uppercase tracking-wider opacity-70 ml-1">
                                                    Tên hiển thị
                                                </label>
                                                <div className="relative">
                                                    <Sparkles size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-45 pointer-events-none" />
                                                    <input
                                                        type="text"
                                                        value={formData.display_name}
                                                        onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                                                        placeholder="Ví dụ: Nguyễn Văn A"
                                                        required={!isLogin}
                                                        className={cn(
                                                            "w-full h-12 pl-10 pr-4 rounded-2xl border-2 text-base font-bold outline-none transition-all",
                                                            isDark
                                                                ? "bg-slate-900/75 border-white/10 focus:border-emerald-500 text-white placeholder:text-slate-500"
                                                                : "bg-black/[0.03] border-transparent focus:border-black/20 focus:bg-white text-slate-900 placeholder:text-slate-400"
                                                        )}
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        <div className="space-y-1">
                                            <label className="text-[10px] font-black uppercase tracking-wider opacity-70 ml-1">
                                                Tên đăng nhập
                                            </label>
                                            <div className="relative">
                                                <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-45 pointer-events-none" />
                                                <input
                                                    type="text"
                                                    value={formData.username}
                                                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                                    placeholder="Nhập username..."
                                                    autoComplete="username"
                                                    required
                                                    className={cn(
                                                        "w-full h-12 pl-10 pr-4 rounded-2xl border-2 text-base font-bold outline-none transition-all",
                                                        isDark
                                                            ? "bg-slate-900/75 border-white/10 focus:border-emerald-500 text-white placeholder:text-slate-500"
                                                            : "bg-black/[0.03] border-transparent focus:border-black/20 focus:bg-white text-slate-900 placeholder:text-slate-400"
                                                    )}
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-1">
                                            <label className="text-[10px] font-black uppercase tracking-wider opacity-70 ml-1">
                                                Mật khẩu
                                            </label>
                                            <div className="relative">
                                                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-45 pointer-events-none" />
                                                <input
                                                    type={showPassword ? 'text' : 'password'}
                                                    value={formData.password}
                                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                                    placeholder="••••••••"
                                                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                                                    required
                                                    className={cn(
                                                        "w-full h-12 pl-10 pr-12 rounded-2xl border-2 text-base font-bold outline-none transition-all",
                                                        isDark
                                                            ? "bg-slate-900/75 border-white/10 focus:border-emerald-500 text-white placeholder:text-slate-500"
                                                            : "bg-black/[0.03] border-transparent focus:border-black/20 focus:bg-white text-slate-900 placeholder:text-slate-400"
                                                    )}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPassword(!showPassword)}
                                                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center opacity-55 active:opacity-100 cursor-pointer"
                                                >
                                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                                </button>
                                            </div>
                                        </div>

                                        {/* Secret Admin Code on Register */}
                                        {!isLogin && (
                                            <div className="pt-0.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setIsSecretAdminMode(!isSecretAdminMode)}
                                                    className="text-[11px] font-bold text-amber-500 flex items-center gap-1 cursor-pointer"
                                                >
                                                    <Shield size={13} />
                                                    <span>{isSecretAdminMode ? 'Ẩn mã Admin' : 'Đăng ký cấp quyền Admin?'}</span>
                                                </button>
                                                {isSecretAdminMode && (
                                                    <input
                                                        type="password"
                                                        value={formData.admin_secret}
                                                        onChange={(e) => setFormData({ ...formData, admin_secret: e.target.value })}
                                                        placeholder="Nhập mã bí mật Admin..."
                                                        className="w-full mt-2 h-11 px-4 rounded-2xl border-2 border-rose-300 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-300 text-base font-bold outline-none"
                                                    />
                                                )}
                                            </div>
                                        )}

                                        {/* iOS-Style Remember Me Switch */}
                                        {isLogin && (
                                            <button
                                                type="button"
                                                onClick={() => setRememberMe(!rememberMe)}
                                                className="w-full flex items-center justify-between py-1 px-1 cursor-pointer"
                                            >
                                                <span className="text-xs font-bold opacity-75">
                                                    Ghi nhớ đăng nhập trên điện thoại
                                                </span>
                                                <div
                                                    className={cn(
                                                        "w-10 h-6 rounded-full p-0.5 transition-colors flex items-center",
                                                        rememberMe ? "" : "bg-black/15 dark:bg-white/15"
                                                    )}
                                                    style={rememberMe ? { backgroundColor: activeStyles.primaryColor } : undefined}
                                                >
                                                    <div
                                                        className={cn(
                                                            "w-5 h-5 rounded-full bg-white shadow-sm transition-transform flex items-center justify-center",
                                                            rememberMe ? "translate-x-4" : "translate-x-0"
                                                        )}
                                                    >
                                                        {rememberMe && <Check size={11} style={{ color: activeStyles.primaryColor }} />}
                                                    </div>
                                                </div>
                                            </button>
                                        )}

                                        {error && (
                                            <p className="text-xs text-rose-500 font-bold text-center bg-rose-500/10 py-2 px-3 rounded-xl">
                                                {error}
                                            </p>
                                        )}

                                        <button
                                            type="submit"
                                            disabled={loading}
                                            className={cn(
                                                "w-full h-13 rounded-2xl text-white font-black uppercase tracking-wider text-sm shadow-lg active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2",
                                                activeStyles.buttonGradient
                                            )}
                                        >
                                            {loading ? (
                                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            ) : (
                                                <>
                                                    {isLogin ? <LogIn size={16} /> : <ShieldCheck size={16} />}
                                                    <span>{isLogin ? 'Đăng nhập vào ca' : 'Tạo tài khoản mới'}</span>
                                                </>
                                            )}
                                        </button>
                                    </form>
                                </m.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </div>

            {/* 4. BOTTOM-SHEET THEME PICKER (Thumb-Friendly) */}
            <AnimatePresence>
                {showThemeSheet && (
                    <div className="fixed inset-0 z-[90] flex items-end justify-center">
                        <m.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowThemeSheet(false)}
                            className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm"
                        />
                        <m.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                            className={cn(
                                "w-full max-w-md rounded-t-[2rem] border-t border-x p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] relative z-10 shadow-2xl",
                                activeStyles.borderClass,
                                isDark ? "bg-slate-900" : "bg-white"
                            )}
                        >
                            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mb-4" />
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                    <Palette size={16} style={{ color: activeStyles.primaryColor }} />
                                    <h3 className="text-sm font-black uppercase tracking-wider">Chọn Giao Diện</h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowThemeSheet(false)}
                                    className="w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center cursor-pointer"
                                >
                                    <X size={15} />
                                </button>
                            </div>

                            <div className="space-y-2">
                                {themeOptions.map((opt) => {
                                    const IconComp = opt.icon;
                                    const isSelected = currentTheme === opt.id;
                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => {
                                                applyTheme(opt.id);
                                                setShowThemeSheet(false);
                                            }}
                                            className={cn(
                                                "w-full p-3 rounded-2xl flex items-center gap-3 text-left transition-all cursor-pointer border",
                                                isSelected
                                                    ? (isDark ? "bg-white/10 border-white/20" : "bg-black/[0.04] border-black/15")
                                                    : (isDark ? "bg-white/[0.02] border-transparent" : "bg-transparent border-black/5")
                                            )}
                                        >
                                            <div
                                                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                                                style={{ backgroundColor: opt.color }}
                                            >
                                                <IconComp size={18} />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-sm font-black truncate">{opt.name}</span>
                                                    <span
                                                        className="text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase"
                                                        style={{
                                                            backgroundColor: `${opt.color}22`,
                                                            color: isDark ? '#f8fafc' : opt.color
                                                        }}
                                                    >
                                                        {opt.badgeText}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] opacity-60 truncate mt-0.5">{opt.description}</p>
                                            </div>
                                            {isSelected && <CheckCircle2 size={18} className="text-emerald-500 shrink-0" />}
                                        </button>
                                    );
                                })}
                            </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}

