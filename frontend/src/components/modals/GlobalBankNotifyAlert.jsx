import React, { useState, useEffect, useCallback } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { Landmark, X, ArrowDownLeft, ArrowUpRight, Volume2, ReceiptText, CheckCircle2 } from 'lucide-react';
import Portal from '../widgets/Portal';
import { formatCurrency, speakCurrencySpliced, precacheQuickPhrase, cn } from '../../lib/utils';
import { playToneFrequency } from '../../lib/reminderSound';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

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
            // Crisp cash-register "Ting-Ting!" harmonic bell
            playToneFrequency(bankAudioCtx, 1046.5, now, 0.22, 0.28, 'sine');        // C6
            playToneFrequency(bankAudioCtx, 1318.5, now + 0.11, 0.28, 0.30, 'sine'); // E6
            playToneFrequency(bankAudioCtx, 1568.0, now + 0.22, 0.65, 0.32, 'sine'); // G6
            playToneFrequency(bankAudioCtx, 2093.0, now + 0.22, 0.55, 0.14, 'triangle'); // C7 sparkle
        } else {
            playToneFrequency(bankAudioCtx, 659.25, now, 0.25, 0.22, 'sine');
            playToneFrequency(bankAudioCtx, 523.25, now + 0.15, 0.4, 0.22, 'sine');
        }
    } catch {}
}

export default function GlobalBankNotifyAlert() {
    const [alerts, setAlerts] = useState([]);
    const isGlassTheme = useGlassTheme();
    const rawGlassStyle = useCardGlassStyle({ opacityScale: 1.5, includeGlow: true });
    const isDarkDoc = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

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

    const glassSurfaceStyle = isGlassTheme
        ? {
            ...rawGlassStyle,
            backgroundColor: isDarkDoc ? 'rgba(14, 24, 19, 0.86)' : 'rgba(255, 255, 255, 0.84)',
            backdropFilter: 'blur(22px) saturate(170%)',
            WebkitBackdropFilter: 'blur(22px) saturate(170%)',
            boxShadow: isDarkDoc
                ? '0 24px 60px -14px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.12)'
                : '0 24px 60px -14px rgba(16,185,129,0.26), inset 0 1px 0 rgba(255,255,255,0.95)',
        }
        : undefined;

    return (
        <Portal zIndex={1300000}>
            <div className="fixed top-4 right-4 z-[1300000] flex flex-col gap-3 w-[388px] max-w-[calc(100vw-2rem)] pointer-events-none no-print">
                <AnimatePresence>
                    {alerts.map((item) => {
                        const isIn = item._isIncoming;
                        return (
                            <m.div
                                key={item._uid}
                                layout
                                initial={{ opacity: 0, x: 56, y: -6, scale: 0.92 }}
                                animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                                exit={{ opacity: 0, x: 48, scale: 0.94, transition: { duration: 0.18 } }}
                                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                                style={glassSurfaceStyle}
                                className={cn(
                                    'pointer-events-auto rounded-[24px] border relative overflow-hidden',
                                    isGlassTheme
                                        ? (isIn ? 'frosted-glass border-emerald-500/35' : 'frosted-glass border-rose-500/35')
                                        : isIn
                                            ? 'bg-white dark:bg-[#0f1d16] border-emerald-500/35 shadow-[0_24px_60px_-14px_rgba(16,185,129,0.3)]'
                                            : 'bg-white dark:bg-[#1d1114] border-rose-500/35 shadow-[0_24px_60px_-14px_rgba(244,63,94,0.28)]'
                                )}
                            >
                                {/* Ambient corner glow */}
                                <div
                                    aria-hidden="true"
                                    className={cn(
                                        'absolute -top-12 -right-12 w-36 h-36 rounded-full blur-2xl pointer-events-none',
                                        isIn ? 'bg-emerald-400/25 dark:bg-emerald-400/18' : 'bg-rose-400/22 dark:bg-rose-400/15'
                                    )}
                                />

                                <div className="relative z-10 p-4 space-y-3">
                                    {/* Top status bar */}
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className="relative flex h-2.5 w-2.5 shrink-0">
                                                <span
                                                    className={cn(
                                                        'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75',
                                                        isIn ? 'bg-emerald-400' : 'bg-rose-400'
                                                    )}
                                                />
                                                <span
                                                    className={cn(
                                                        'relative inline-flex rounded-full h-2.5 w-2.5',
                                                        isIn ? 'bg-emerald-500' : 'bg-rose-500'
                                                    )}
                                                />
                                            </span>
                                            <span
                                                className={cn(
                                                    'text-[10px] font-black uppercase tracking-[0.14em]',
                                                    isIn ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
                                                )}
                                            >
                                                {isIn ? 'Tiền vào tài khoản' : 'Biến động chi'}
                                            </span>
                                            {item.is_test && (
                                                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                                                    TEST
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span className="text-[10.5px] font-bold tabular-nums text-slate-400 dark:text-slate-500">
                                                {item.created_at ? String(item.created_at).slice(11, 16) : 'Vừa xong'}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => dismissAlert(item._uid)}
                                                className="w-6 h-6 rounded-full bg-black/[0.05] dark:bg-white/[0.08] hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
                                                title="Đóng thông báo"
                                            >
                                                <X size={13} strokeWidth={2.6} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Hero Amount + Medallion */}
                                    <div className="flex items-center gap-3.5">
                                        <div className="relative shrink-0">
                                            <div
                                                className={cn(
                                                    'w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg',
                                                    isIn
                                                        ? 'bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-600 shadow-emerald-600/30'
                                                        : 'bg-gradient-to-br from-rose-500 via-rose-600 to-pink-600 shadow-rose-600/30'
                                                )}
                                            >
                                                {isIn ? (
                                                    <ArrowDownLeft size={23} strokeWidth={2.7} />
                                                ) : (
                                                    <ArrowUpRight size={23} strokeWidth={2.7} />
                                                )}
                                            </div>
                                            {isIn && (
                                                <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-slate-900 flex items-center justify-center shadow-xs">
                                                    <CheckCircle2 size={15} className="text-emerald-500" strokeWidth={2.6} />
                                                </div>
                                            )}
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <div
                                                className={cn(
                                                    'text-[26px] font-black tabular-nums tracking-tight leading-none',
                                                    isIn
                                                        ? 'text-emerald-600 dark:text-emerald-400'
                                                        : 'text-rose-600 dark:text-rose-400'
                                                )}
                                            >
                                                {item.amount > 0
                                                    ? `${isIn ? '+' : '-'}${formatCurrency(item.amount)}`
                                                    : (item.raw_title || 'Biến động số dư')}
                                            </div>

                                            <div className="flex items-center gap-1.5 flex-wrap mt-2">
                                                <span
                                                    className={cn(
                                                        'text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border flex items-center gap-1',
                                                        isIn
                                                            ? 'bg-white/85 dark:bg-emerald-500/15 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                                                            : 'bg-white/85 dark:bg-rose-500/15 border-rose-500/25 text-rose-700 dark:text-rose-300'
                                                    )}
                                                >
                                                    <Landmark size={10} />
                                                    {item.bank_name || 'Ngân hàng'}
                                                </span>
                                                {item.matched_order_id && (
                                                    <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-primary/12 dark:bg-primary/25 border border-primary/20 text-primary dark:text-emerald-200 flex items-center gap-1">
                                                        <ReceiptText size={10} />
                                                        HĐ #{item.matched_order_id}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Frosted Transfer Note Box */}
                                    {item.content && (
                                        <div className="px-3 py-2 rounded-xl bg-white/75 dark:bg-black/25 border border-black/[0.05] dark:border-white/[0.07] text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 leading-snug line-clamp-2">
                                            {item.content}
                                        </div>
                                    )}

                                    {/* Footer meta + Replay voice button */}
                                    <div className="flex items-center justify-between pt-0.5 text-[10px] font-bold text-slate-400 dark:text-slate-500">
                                        <span className="truncate">
                                            Nguồn: <strong className="text-slate-600 dark:text-slate-300">{item.device_name || 'LyangNotify'}</strong>
                                        </span>
                                        {item.amount > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => handleReplayVoice(item)}
                                                className="px-2 py-0.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center gap-1 transition-colors cursor-pointer"
                                                title="Đọc lại số tiền"
                                            >
                                                <Volume2 size={11} />
                                                <span>Đọc lại</span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Smooth 14s auto-dismiss progress bar */}
                                <div className="h-[3px] w-full bg-black/[0.05] dark:bg-white/[0.06] overflow-hidden">
                                    <m.div
                                        initial={{ scaleX: 1 }}
                                        animate={{ scaleX: 0 }}
                                        transition={{ duration: 14, ease: 'linear' }}
                                        style={{ transformOrigin: 'left' }}
                                        className={cn(
                                            'h-full w-full',
                                            isIn
                                                ? 'bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-400'
                                                : 'bg-gradient-to-r from-rose-500 to-pink-400'
                                        )}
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
