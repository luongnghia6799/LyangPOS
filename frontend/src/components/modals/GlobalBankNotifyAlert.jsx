import React, { useState, useEffect, useCallback } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { Landmark, X, ArrowDownLeft, ArrowUpRight, Volume2, ReceiptText } from 'lucide-react';
import Portal from '../widgets/Portal';
import { formatCurrency, speakCurrencySpliced, precacheQuickPhrase, cn } from '../../lib/utils';
import { playToneFrequency } from '../../lib/reminderSound';

const VOICE_PREF_KEY = 'lyang_bank_notify_voice_enabled';
const SOUND_PREF_KEY = 'lyang_bank_notify_sound_enabled';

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

    const dismissAlert = useCallback((id) => {
        setAlerts((prev) => prev.filter((item) => item._uid !== id));
    }, []);

    // Warm up the "Đã nhận được" prefix clip into the shared TTS cache on mount
    useEffect(() => {
        const timer = setTimeout(() => {
            if (getBankNotifyVoiceEnabled()) {
                precacheQuickPhrase('Đã nhận được');
            }
        }, 2500);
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
                const template = isIncoming ? 'Đã nhận được {amount} đồng' : 'Đã chi {amount} đồng';
                setTimeout(() => {
                    try {
                        speakCurrencySpliced(amount, template);
                    } catch (err) {
                        console.warn('Bank notify TTS error:', err);
                    }
                }, 420);
            }

            setTimeout(() => {
                setAlerts((prev) => prev.filter((item) => item._uid !== uid));
            }, 14000);
        };

        window.addEventListener('pos_bank_notify', handleBankNotify);
        return () => window.removeEventListener('pos_bank_notify', handleBankNotify);
    }, []);

    if (alerts.length === 0) return null;

    return (
        <Portal zIndex={1300000}>
            <div className="fixed top-4 right-4 z-[1300000] flex flex-col gap-2.5 w-[350px] max-w-[calc(100vw-2rem)] pointer-events-none no-print">
                <AnimatePresence>
                    {alerts.map((item) => {
                        const isIn = item._isIncoming;
                        return (
                            <m.div
                                key={item._uid}
                                initial={{ opacity: 0, x: 48, scale: 0.94 }}
                                animate={{ opacity: 1, x: 0, scale: 1 }}
                                exit={{ opacity: 0, x: 40, scale: 0.95 }}
                                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                className={cn(
                                    'pointer-events-auto rounded-2xl border p-3.5 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.28)] backdrop-blur-xl relative overflow-hidden',
                                    isIn
                                        ? 'bg-white/95 dark:bg-slate-900/95 border-emerald-500/35'
                                        : 'bg-white/95 dark:bg-slate-900/95 border-rose-500/35'
                                )}
                            >
                                <div className="flex items-start gap-3">
                                    <div
                                        className={cn(
                                            'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs',
                                            isIn
                                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                        )}
                                    >
                                        {isIn ? <ArrowDownLeft size={20} strokeWidth={2.6} /> : <ArrowUpRight size={20} strokeWidth={2.6} />}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span
                                                className={cn(
                                                    'text-[9.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-1',
                                                    isIn
                                                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                                        : 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                                                )}
                                            >
                                                <Landmark size={10} />
                                                {item.bank_name || 'Ngân hàng'}
                                            </span>
                                            {item.matched_order_id && (
                                                <span className="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full bg-primary/12 text-primary flex items-center gap-1">
                                                    <ReceiptText size={10} />
                                                    HĐ #{item.matched_order_id}
                                                </span>
                                            )}
                                            {item.is_test && (
                                                <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                                                    TEST
                                                </span>
                                            )}
                                        </div>

                                        <div
                                            className={cn(
                                                'text-xl font-black tabular-nums tracking-tight leading-tight mt-1',
                                                isIn ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                                            )}
                                        >
                                            {item.amount > 0
                                                ? `${isIn ? '+' : '-'}${formatCurrency(item.amount)}`
                                                : (item.raw_title || 'Biến động số dư')}
                                        </div>

                                        {item.content && (
                                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mt-1 line-clamp-2 leading-snug">
                                                {item.content}
                                            </p>
                                        )}

                                        <div className="flex items-center justify-between mt-1.5 text-[10px] font-semibold text-slate-400">
                                            <span className="flex items-center gap-1">
                                                <Volume2 size={11} className="text-emerald-500" />
                                                {item.device_name || 'LyangNotify'}
                                            </span>
                                            <span className="tabular-nums">
                                                {item.created_at ? String(item.created_at).slice(11, 16) : 'Vừa xong'}
                                            </span>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => dismissAlert(item._uid)}
                                        className="w-6 h-6 rounded-lg bg-black/[0.04] dark:bg-white/[0.07] hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                                    >
                                        <X size={13} strokeWidth={2.5} />
                                    </button>
                                </div>
                            </m.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </Portal>
    );
}
