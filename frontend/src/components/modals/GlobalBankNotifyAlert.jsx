import React, { useState, useEffect, useCallback } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { X, ArrowDownLeft, ArrowUpRight, Volume2, User, Wallet } from 'lucide-react';
import Portal from '../widgets/Portal';
import { formatCurrency, speakCurrencySpliced, precacheQuickPhrase, cn } from '../../lib/utils';
import { playToneFrequency } from '../../lib/reminderSound';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';
import { extractBankSenderName, extractBankBalanceAfter } from '../../utils/bankNotifyParser';

const VOICE_PREF_KEY = 'lyang_bank_notify_voice_enabled';
const SOUND_PREF_KEY = 'lyang_bank_notify_sound_enabled';
const VOICE_TEMPLATE_KEY = 'lyang_bank_notify_voice_template';
export const DEFAULT_BANK_VOICE_TEMPLATE = 'Đã nhận {amount} đồng';

export function getBankNotifyVoiceTemplate() {
    try {
        const v = localStorage.getItem(VOICE_TEMPLATE_KEY);
        if (v && v.trim() && v.includes('{amount}')) return v.trim();
        return DEFAULT_BANK_VOICE_TEMPLATE;
    } catch {
        return DEFAULT_BANK_VOICE_TEMPLATE;
    }
}

function precacheTemplateParts(template) {
    const parts = String(template || '').split('{amount}');
    const prefix = (parts[0] || '').trim();
    if (prefix) precacheQuickPhrase(prefix);

    const rawSuffix = (parts[1] || '').trim();
    if (rawSuffix) {
        const unitMatch = rawSuffix.match(/^(?:đồng|vnd|vnđ)\b[\s,.;:!–—-]*(.*)$/i);
        const tail = unitMatch
            ? (unitMatch[1] || '').trim()
            : (rawSuffix.replace(/^[\s,.;:!–—-]+/, '').split(/\s+/).length >= 2
                ? rawSuffix.replace(/^[\s,.;:!–—-]+/, '').trim()
                : '');
        if (tail) precacheQuickPhrase(tail);
    }
}

export function setBankNotifyVoiceTemplate(template) {
    try {
        const clean = String(template || '').trim();
        const normalized = clean
            ? (clean.includes('{amount}') ? clean : `${clean} {amount} đồng`)
            : DEFAULT_BANK_VOICE_TEMPLATE;
        localStorage.setItem(VOICE_TEMPLATE_KEY, normalized);
        precacheTemplateParts(normalized);
        return normalized;
    } catch {
        return DEFAULT_BANK_VOICE_TEMPLATE;
    }
}

export function getBankNotifyVoiceEnabled() {
    try {
        const v = localStorage.getItem(VOICE_PREF_KEY);
        return v === null ? true : v === 'true';
    } catch {
        return true;
    }
}

export function setBankNotifyVoiceEnabled(enabled) {
    try {
        localStorage.setItem(VOICE_PREF_KEY, enabled ? 'true' : 'false');
    } catch {}
}

export function getBankNotifySoundEnabled() {
    try {
        const v = localStorage.getItem(SOUND_PREF_KEY);
        return v === null ? true : v === 'true';
    } catch {
        return true;
    }
}

export function setBankNotifySoundEnabled(enabled) {
    try {
        localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
    } catch {}
}

let bankAudioCtx = null;

function playTingTingChime(isIncoming = true) {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!bankAudioCtx) bankAudioCtx = new AudioCtx();
        if (bankAudioCtx.state === 'suspended') bankAudioCtx.resume();

        const now = bankAudioCtx.currentTime;
        if (isIncoming) {
            playToneFrequency(bankAudioCtx, 1046.5, now, 0.22, 0.28, 'sine');
            playToneFrequency(bankAudioCtx, 1318.5, now + 0.11, 0.28, 0.30, 'sine');
            playToneFrequency(bankAudioCtx, 1568.0, now + 0.22, 0.65, 0.32, 'sine');
            playToneFrequency(bankAudioCtx, 2093.0, now + 0.22, 0.55, 0.14, 'triangle');
        } else {
            playToneFrequency(bankAudioCtx, 659.25, now, 0.25, 0.22, 'sine');
            playToneFrequency(bankAudioCtx, 523.25, now + 0.15, 0.4, 0.22, 'sine');
        }
    } catch {}
}

const readDocThemeSnapshot = () => {
    if (typeof document === 'undefined') {
        return { isDark: false, isGpuDisabled: false, blurPx: 16 };
    }
    const root = document.documentElement;
    const savedBlur = parseInt(localStorage.getItem('ui_dashboard_card_glass_blur') || '16', 10);
    return {
        isDark: root.classList.contains('dark'),
        isGpuDisabled: root.classList.contains('gpu-disabled') || root.classList.contains('gpu-disabled-mode'),
        blurPx: Number.isFinite(savedBlur) ? Math.max(6, Math.min(28, savedBlur)) : 16,
    };
};

export default function GlobalBankNotifyAlert() {
    const [alerts, setAlerts] = useState([]);
    const isGlassTheme = useGlassTheme();
    const cardGlassStyle = useCardGlassStyle({ opacityScale: 1.6, includeGlow: true });
    const [themeState, setThemeState] = useState(readDocThemeSnapshot);

    // Stay reactively synced with Dark/Light mode, App Palette, and Glass blur changes
    useEffect(() => {
        if (typeof document === 'undefined') return;
        const sync = () => setThemeState(readDocThemeSnapshot());
        const observer = new MutationObserver(sync);
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['class', 'style', 'data-app-palette'],
        });
        window.addEventListener('lyang-card-glass-changed', sync);
        window.addEventListener('glass_theme_changed', sync);
        window.addEventListener('storage', sync);
        return () => {
            observer.disconnect();
            window.removeEventListener('lyang-card-glass-changed', sync);
            window.removeEventListener('glass_theme_changed', sync);
            window.removeEventListener('storage', sync);
        };
    }, []);

    const dismissAlert = useCallback((id) => {
        setAlerts((prev) => prev.filter((item) => item._uid !== id));
    }, []);

    // Warm up the configured prefix & tail clips into the shared TTS cache on mount
    useEffect(() => {
        const timer = setTimeout(() => {
            if (getBankNotifyVoiceEnabled()) {
                precacheTemplateParts(getBankNotifyVoiceTemplate());
            }
        }, 1500);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        const handleBankNotify = (e) => {
            const data = e?.detail;
            if (!data) return;

            const uid = `${data.id || Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const isIncoming = String(data.direction || 'IN').toUpperCase() !== 'OUT';
            const amount = Number(data.amount) || 0;

            setAlerts((prev) => [{ ...data, _uid: uid, _isIncoming: isIncoming }, ...prev].slice(0, 4));

            if (getBankNotifySoundEnabled()) {
                playTingTingChime(isIncoming);
            }

            if (getBankNotifyVoiceEnabled() && amount > 0) {
                const template = isIncoming ? getBankNotifyVoiceTemplate() : 'Đã chi {amount} đồng';
                setTimeout(() => {
                    try {
                        speakCurrencySpliced(amount, template);
                    } catch (err) {
                        console.warn('Bank notify TTS error:', err);
                    }
                }, 180);
            }

            setTimeout(() => {
                setAlerts((prev) => prev.filter((item) => item._uid !== uid));
            }, 14000);
        };

        window.addEventListener('pos_bank_notify', handleBankNotify);
        return () => window.removeEventListener('pos_bank_notify', handleBankNotify);
    }, []);

    const handleReplayVoice = useCallback((item) => {
        const amount = Number(item?.amount) || 0;
        if (amount <= 0) return;
        const tpl = item._isIncoming ? getBankNotifyVoiceTemplate() : 'Đã chi {amount} đồng';
        try {
            speakCurrencySpliced(amount, tpl);
        } catch {}
    }, []);

    if (alerts.length === 0) return null;

    const { isDark, isGpuDisabled, blurPx } = themeState;

    const getCardStyle = (isIn) => {
        if (isGlassTheme) {
            return {
                ...cardGlassStyle,
                backgroundColor: isDark
                    ? 'color-mix(in srgb, var(--bg-color, #111613) 92%, transparent)'
                    : 'rgba(255, 255, 255, 0.94)',
                borderColor: isIn
                    ? (cardGlassStyle.borderColor || 'color-mix(in srgb, var(--primary-color, #2d5016) 28%, transparent)')
                    : 'rgba(244, 63, 94, 0.36)',
                backdropFilter: isGpuDisabled ? 'none' : `blur(${Math.max(blurPx, 20)}px) saturate(180%)`,
                WebkitBackdropFilter: isGpuDisabled ? 'none' : `blur(${Math.max(blurPx, 20)}px) saturate(180%)`,
            };
        }

        // Solid / Non-Glass theme — fully respects Light/Dark + active App Palette CSS variables
        return {
            backgroundColor: isDark ? 'var(--card-bg, #141916)' : 'var(--card-bg, #ffffff)',
            borderColor: isIn
                ? 'color-mix(in srgb, var(--primary-color, #2d5016) 32%, transparent)'
                : 'rgba(244, 63, 94, 0.35)',
            boxShadow: isDark
                ? '0 18px 42px -12px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255, 255, 255, 0.05)'
                : isIn
                    ? '0 16px 38px -12px color-mix(in srgb, var(--primary-color, #2d5016) 22%, transparent), 0 4px 12px -4px rgba(0, 0, 0, 0.06)'
                    : '0 16px 38px -12px rgba(244, 63, 94, 0.20), 0 4px 12px -4px rgba(0, 0, 0, 0.06)',
        };
    };

    return (
        <Portal zIndex={1300000}>
            <div className="fixed top-4 right-4 z-[1300000] flex flex-col gap-2.5 w-[312px] max-w-[calc(100vw-2rem)] pointer-events-none no-print">
                <AnimatePresence>
                    {alerts.map((item) => {
                        const isIn = item._isIncoming;
                        const senderName = extractBankSenderName(item);
                        const balanceAfter = extractBankBalanceAfter(item);

                        return (
                            <m.div
                                key={item._uid}
                                layout
                                initial={{ opacity: 0, x: 48, y: -6, scale: 0.94 }}
                                animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                                exit={{ opacity: 0, x: 44, scale: 0.94, transition: { duration: 0.16 } }}
                                transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                                style={getCardStyle(isIn)}
                                className={cn(
                                    'pointer-events-auto border relative overflow-hidden select-none',
                                    isGlassTheme ? 'rounded-[20px]' : 'rounded-2xl'
                                )}
                            >
                                {/* Subtle palette-synced ambient corner glow */}
                                <div
                                    aria-hidden="true"
                                    style={{
                                        background: isIn
                                            ? 'radial-gradient(circle, color-mix(in srgb, var(--primary-color, #2d5016) 22%, transparent) 0%, transparent 70%)'
                                            : 'radial-gradient(circle, rgba(244, 63, 94, 0.20) 0%, transparent 70%)',
                                    }}
                                    className="absolute -top-8 -right-8 w-28 h-28 rounded-full pointer-events-none"
                                />

                                <div className="relative z-10 px-3.5 py-2.5 space-y-2">
                                    {/* Main Row: Icon + Amount + Quick Actions */}
                                    <div className="flex items-center gap-2.5">
                                        <div
                                            style={{
                                                backgroundImage: isIn
                                                    ? 'var(--button-gradient, linear-gradient(135deg, var(--primary-color, #2d5016), var(--primary-hover, #1e3a0f)))'
                                                    : 'linear-gradient(135deg, #f43f5e 0%, #e11d48 100%)',
                                                boxShadow: isIn
                                                    ? '0 6px 14px -4px color-mix(in srgb, var(--primary-color, #2d5016) 44%, transparent)'
                                                    : '0 6px 14px -4px rgba(244, 63, 94, 0.40)',
                                            }}
                                            className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                                        >
                                            {isIn ? (
                                                <ArrowDownLeft size={19} strokeWidth={2.7} />
                                            ) : (
                                                <ArrowUpRight size={19} strokeWidth={2.7} />
                                            )}
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5">
                                                <div
                                                    style={{
                                                        color: isIn ? 'var(--primary-color, #2d5016)' : undefined,
                                                    }}
                                                    className={cn(
                                                        'text-[20px] font-black tabular-nums tracking-tight leading-none truncate',
                                                        !isIn && 'text-rose-600 dark:text-rose-400'
                                                    )}
                                                >
                                                    {item.amount > 0
                                                        ? `${isIn ? '+' : '-'}${formatCurrency(item.amount)}`
                                                        : (item.raw_title || 'Biến động số dư')}
                                                </div>
                                                {item.is_test && (
                                                    <span className="text-[8.5px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 shrink-0">
                                                        TEST
                                                    </span>
                                                )}
                                            </div>

                                            {/* Sender Name */}
                                            {senderName && (
                                                <div
                                                    style={{ color: 'var(--text-main)' }}
                                                    className="mt-1 flex items-center gap-1 text-[12px] font-extrabold tracking-tight leading-tight text-slate-800 dark:text-slate-100"
                                                    title={senderName}
                                                >
                                                    <User
                                                        size={11}
                                                        strokeWidth={2.5}
                                                        style={{ color: isIn ? 'var(--primary-color)' : undefined }}
                                                        className={cn('shrink-0 opacity-80', !isIn && 'text-rose-500')}
                                                    />
                                                    <span className="truncate">{senderName}</span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0 self-start">
                                            {item.amount > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleReplayVoice(item)}
                                                    style={{
                                                        color: isIn ? 'var(--primary-color)' : undefined,
                                                        backgroundColor: isIn
                                                            ? 'color-mix(in srgb, var(--primary-color, #2d5016) 12%, transparent)'
                                                            : 'rgba(244, 63, 94, 0.10)',
                                                    }}
                                                    className={cn(
                                                        'w-6 h-6 rounded-lg flex items-center justify-center transition-opacity hover:opacity-80 cursor-pointer',
                                                        !isIn && 'text-rose-600 dark:text-rose-400'
                                                    )}
                                                    title="Đọc lại số tiền"
                                                >
                                                    <Volume2 size={12} strokeWidth={2.4} />
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => dismissAlert(item._uid)}
                                                className="w-6 h-6 rounded-lg bg-black/[0.05] dark:bg-white/[0.08] hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
                                                title="Đóng thông báo"
                                            >
                                                <X size={12} strokeWidth={2.6} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Compact Ending Balance Strip */}
                                    {balanceAfter !== null && (
                                        <div
                                            style={{
                                                backgroundColor: isDark
                                                    ? 'color-mix(in srgb, var(--primary-color, #4ade80) 8%, rgba(255, 255, 255, 0.04))'
                                                    : 'color-mix(in srgb, var(--primary-color, #2d5016) 7%, transparent)',
                                                borderColor: isDark
                                                    ? 'color-mix(in srgb, var(--primary-color, #4ade80) 18%, rgba(255, 255, 255, 0.06))'
                                                    : 'color-mix(in srgb, var(--primary-color, #2d5016) 14%, transparent)',
                                            }}
                                            className="px-2.5 py-1 rounded-xl border flex items-center justify-between gap-2 text-[11px]"
                                        >
                                            <span
                                                style={{ color: 'var(--text-muted)' }}
                                                className="font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1 shrink-0"
                                            >
                                                <Wallet size={11} strokeWidth={2.3} className="opacity-75" />
                                                Số dư cuối
                                            </span>
                                            <span
                                                style={{ color: 'var(--text-main)' }}
                                                className="font-black tabular-nums text-slate-800 dark:text-white truncate"
                                            >
                                                {formatCurrency(balanceAfter)}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Smooth 14s auto-dismiss progress bar synced to palette */}
                                <div className="h-[2.5px] w-full bg-black/[0.05] dark:bg-white/[0.06] overflow-hidden">
                                    <m.div
                                        initial={{ scaleX: 1 }}
                                        animate={{ scaleX: 0 }}
                                        transition={{ duration: 14, ease: 'linear' }}
                                        style={{
                                            transformOrigin: 'left',
                                            backgroundImage: isIn
                                                ? 'var(--button-gradient, linear-gradient(90deg, var(--primary-color, #2d5016), var(--accent-color, #d4a574)))'
                                                : 'linear-gradient(90deg, #f43f5e, #fb7185)',
                                        }}
                                        className="h-full w-full"
                                    />
                                </div>
                            </m.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </Portal>
    );
}
