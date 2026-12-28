import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { QRCodeCanvas } from 'qrcode.react';
import {
    Smartphone, RefreshCw, Copy, Check, BellRing, Volume2, VolumeX,
    KeyRound, ArrowDownLeft, ArrowUpRight, Loader2, Wifi, Sparkles, Trash2, Play
} from 'lucide-react';
import { cn, formatCurrency, speakCurrencySpliced } from '../../lib/utils';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';
import {
    getBankNotifySoundEnabled,
    setBankNotifySoundEnabled,
    getBankNotifyVoiceEnabled,
    setBankNotifyVoiceEnabled,
    getBankNotifyVoiceTemplate,
    setBankNotifyVoiceTemplate,
} from '../modals/GlobalBankNotifyAlert';

const VOICE_TEMPLATE_PRESETS = [
    { label: 'Đã nhận + tiền', value: 'Đã nhận {amount} đồng' },
    { label: 'Đã nhận được + tiền', value: 'Đã nhận được {amount} đồng' },
    { label: 'Ting ting + tiền', value: 'Ting ting, đã nhận {amount} đồng' },
    { label: 'Khách CK + tiền', value: 'Khách chuyển khoản {amount} đồng' },
];

export default function BankNotifySettingsCard() {
    const isGlassTheme = useGlassTheme();
    const cardGlass = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });
    const [config, setConfig] = useState(null);
    const [selectedIp, setSelectedIp] = useState('');
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [testing, setTesting] = useState(false);
    const [clearingTests, setClearingTests] = useState(false);
    const [regenerating, setRegenerating] = useState(false);
    const [copiedField, setCopiedField] = useState('');
    const [soundOn, setSoundOn] = useState(() => getBankNotifySoundEnabled());
    const [voiceOn, setVoiceOn] = useState(() => getBankNotifyVoiceEnabled());
    const [voiceTemplate, setVoiceTemplate] = useState(() => getBankNotifyVoiceTemplate());
    const [voiceSaved, setVoiceSaved] = useState(false);

    const fetchAll = useCallback(async () => {
        try {
            const [cfgRes, logsRes] = await Promise.all([
                axios.get('/api/bank-notify/config'),
                axios.get('/api/bank-notify/logs?limit=8'),
            ]);
            const cfg = cfgRes.data || {};
            setConfig(cfg);
            setSelectedIp((prev) => prev || cfg.local_ip || '');
            setLogs(Array.isArray(logsRes.data) ? logsRes.data : []);
        } catch (err) {
            console.warn('Failed to load bank-notify config:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAll();
        const onNotify = () => {
            axios.get('/api/bank-notify/logs?limit=8')
                .then((res) => setLogs(Array.isArray(res.data) ? res.data : []))
                .catch(() => {});
        };
        window.addEventListener('pos_bank_notify', onNotify);
        return () => window.removeEventListener('pos_bank_notify', onNotify);
    }, [fetchAll]);

    const activeWebhookUrl = useMemo(() => {
        if (!config) return '';
        const ip = selectedIp || config.local_ip || '127.0.0.1';
        const port = config.port || 3579;
        return `http://${ip}:${port}/api/bank-notify/webhook`;
    }, [config, selectedIp]);

    const qrPayload = useMemo(() => {
        if (!config?.secret_token || !activeWebhookUrl) return '';
        return JSON.stringify({
            app: 'LyangNotify',
            v: 1,
            url: activeWebhookUrl,
            token: config.secret_token,
        });
    }, [config, activeWebhookUrl]);

    const handleCopy = async (key, text) => {
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            setCopiedField(key);
            setTimeout(() => setCopiedField(''), 1800);
        } catch {}
    };

    const handleRegenerateSecret = async () => {
        if (regenerating) return;
        setRegenerating(true);
        try {
            const res = await axios.post('/api/bank-notify/regenerate-secret');
            if (res.data?.secret_token) {
                setConfig((prev) => ({ ...(prev || {}), secret_token: res.data.secret_token }));
            }
        } catch (err) {
            console.error('Regenerate secret failed:', err);
        } finally {
            setRegenerating(false);
        }
    };

    const handleTestNotify = async () => {
        if (testing) return;
        setTesting(true);
        try {
            await axios.post('/api/bank-notify/test');
        } catch (err) {
            console.error('Test bank notify failed:', err);
        } finally {
            setTimeout(() => setTesting(false), 600);
        }
    };

    const handleClearTestLogs = async () => {
        if (clearingTests) return;
        setClearingTests(true);
        try {
            await axios.delete('/api/bank-notify/logs?only_test=true');
            setLogs((prev) => prev.filter((item) => !item.is_test));
        } catch (err) {
            console.error('Clear test bank logs failed:', err);
        } finally {
            setClearingTests(false);
        }
    };

    const handleDeleteLog = async (id) => {
        try {
            await axios.delete(`/api/bank-notify/logs/${id}`);
            setLogs((prev) => prev.filter((item) => item.id !== id));
        } catch (err) {
            console.error('Delete bank log failed:', err);
        }
    };

    const hasTestLogs = useMemo(() => logs.some((l) => l.is_test), [logs]);

    const toggleSound = () => {
        setSoundOn((prev) => {
            const next = !prev;
            setBankNotifySoundEnabled(next);
            return next;
        });
    };

    const toggleVoice = () => {
        setVoiceOn((prev) => {
            const next = !prev;
            setBankNotifyVoiceEnabled(next);
            return next;
        });
    };

    const handleSaveVoiceTemplate = (tpl = voiceTemplate) => {
        const saved = setBankNotifyVoiceTemplate(tpl);
        setVoiceTemplate(saved);
        setVoiceSaved(true);
        setTimeout(() => setVoiceSaved(false), 1600);
        return saved;
    };

    const handlePreviewVoice = () => {
        const saved = handleSaveVoiceTemplate(voiceTemplate);
        try {
            speakCurrencySpliced(250000, saved);
        } catch {}
    };

    if (loading) {
        return (
            <div
                style={isGlassTheme ? cardGlass : undefined}
                className="py-12 rounded-2xl border border-border bg-white/75 dark:bg-slate-900/50 flex items-center justify-center gap-2 text-xs font-bold text-slate-400"
            >
                <Loader2 size={16} className="animate-spin text-primary" />
                <span>Đang tải cấu hình kết nối LyangNotify...</span>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* COLUMN 1: QR Pairing & LAN Connection */}
            <div
                style={isGlassTheme ? cardGlass : undefined}
                className="lg:col-span-4 p-4 rounded-2xl border border-border bg-white/80 dark:bg-slate-900/55 flex flex-col justify-between gap-3.5"
            >
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                            <Smartphone size={16} />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white truncate">
                                Kết nối LyangNotify
                            </h3>
                            <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                Quét QR bằng app Android • Wi-Fi LAN 0đ
                            </p>
                        </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[9.5px] font-black uppercase shrink-0">
                        LAN
                    </span>
                </div>

                {/* Centered QR */}
                <div className="flex flex-col items-center justify-center py-2">
                    <div className="p-2.5 bg-white rounded-2xl border border-border shadow-xs">
                        {qrPayload ? (
                            <QRCodeCanvas value={qrPayload} size={136} level="M" includeMargin={false} />
                        ) : (
                            <div className="w-[136px] h-[136px] flex items-center justify-center text-xs text-slate-400">
                                Không tạo được QR
                            </div>
                        )}
                    </div>
                    <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 mt-2 text-center">
                        Cùng Wi-Fi → mở app <strong>LyangNotify</strong> → bấm <strong>Quét QR kết nối</strong>
                    </p>
                </div>

                {/* LAN IP + Webhook + Token */}
                <div className="space-y-2 pt-2.5 border-t border-border/70">
                    {Array.isArray(config?.all_ips) && config.all_ips.length > 1 && (
                        <div className="space-y-1">
                            <label className="text-[9.5px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                <Wifi size={10} className="text-primary" />
                                IP mạng LAN máy tính
                            </label>
                            <div className="flex flex-wrap gap-1">
                                {config.all_ips.map((ip) => (
                                    <button
                                        key={ip}
                                        type="button"
                                        onClick={() => setSelectedIp(ip)}
                                        className={cn(
                                            'px-2 py-0.5 rounded-lg text-[10.5px] font-mono font-bold border transition-all cursor-pointer',
                                            selectedIp === ip
                                                ? 'bg-primary text-white border-primary'
                                                : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 border-transparent hover:border-primary/40'
                                        )}
                                    >
                                        {ip}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="space-y-1">
                        <label className="text-[9.5px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                            Webhook URL
                        </label>
                        <div className="flex items-center gap-1.5">
                            <input
                                readOnly
                                value={activeWebhookUrl}
                                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] border border-border font-mono text-[10.5px] font-bold text-slate-700 dark:text-slate-200 outline-none"
                            />
                            <button
                                type="button"
                                onClick={() => handleCopy('url', activeWebhookUrl)}
                                className="w-7 h-7 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/15 text-slate-600 dark:text-slate-300 hover:text-primary flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                title="Sao chép URL"
                            >
                                {copiedField === 'url' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                            </button>
                        </div>
                    </div>

                    <div className="space-y-1">
                        <label className="text-[9.5px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                            <KeyRound size={10} className="text-amber-600" />
                            Mã bảo mật (Token)
                        </label>
                        <div className="flex items-center gap-1.5">
                            <input
                                readOnly
                                value={config?.secret_token || ''}
                                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] border border-border font-mono text-[10.5px] font-black tracking-wider text-primary dark:text-emerald-300 outline-none"
                            />
                            <button
                                type="button"
                                onClick={() => handleCopy('token', config?.secret_token)}
                                className="w-7 h-7 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/15 text-slate-600 dark:text-slate-300 hover:text-primary flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                title="Sao chép Token"
                            >
                                {copiedField === 'token' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                            </button>
                            <button
                                type="button"
                                onClick={handleRegenerateSecret}
                                disabled={regenerating}
                                className="w-7 h-7 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-amber-500/15 text-slate-600 dark:text-slate-300 hover:text-amber-600 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                title="Tạo mã bảo mật mới"
                            >
                                <RefreshCw size={13} className={regenerating ? 'animate-spin' : ''} />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* COLUMN 2: Sound & Voice Announcement Settings */}
            <div
                style={isGlassTheme ? cardGlass : undefined}
                className="lg:col-span-4 p-4 rounded-2xl border border-border bg-white/80 dark:bg-slate-900/55 flex flex-col justify-between gap-3.5"
            >
                <div className="space-y-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                            <Volume2 size={16} />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white truncate">
                                Âm báo &amp; Giọng đọc tiền
                            </h3>
                            <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                Tùy chỉnh âm thanh khi có tiền chuyển khoản về
                            </p>
                        </div>
                    </div>

                    {/* Clean Toggle Switches */}
                    <div className="space-y-2">
                        <button
                            type="button"
                            onClick={toggleSound}
                            className="w-full px-3 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-border/80 hover:border-primary/40 flex items-center justify-between gap-3 transition-all cursor-pointer"
                        >
                            <div className="flex items-center gap-2.5 text-left min-w-0">
                                <BellRing size={15} className={soundOn ? 'text-primary shrink-0' : 'text-slate-400 shrink-0'} />
                                <div className="min-w-0">
                                    <div className="text-xs font-extrabold text-slate-800 dark:text-white leading-tight">
                                        Âm thanh Ting-ting
                                    </div>
                                    <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                        Phát chuông báo ngay khi nhận tiền
                                    </div>
                                </div>
                            </div>
                            <span className={cn(
                                'w-9 h-5 rounded-full transition-colors relative shrink-0',
                                soundOn ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-700'
                            )}>
                                <span className={cn(
                                    'absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform',
                                    soundOn ? 'translate-x-4' : 'translate-x-0'
                                )} />
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={toggleVoice}
                            className="w-full px-3 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-border/80 hover:border-primary/40 flex items-center justify-between gap-3 transition-all cursor-pointer"
                        >
                            <div className="flex items-center gap-2.5 text-left min-w-0">
                                {voiceOn
                                    ? <Volume2 size={15} className="text-primary shrink-0" />
                                    : <VolumeX size={15} className="text-slate-400 shrink-0" />}
                                <div className="min-w-0">
                                    <div className="text-xs font-extrabold text-slate-800 dark:text-white leading-tight">
                                        Đọc số tiền bằng giọng nói
                                    </div>
                                    <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                        Tự động đọc to số tiền vừa chuyển về
                                    </div>
                                </div>
                            </div>
                            <span className={cn(
                                'w-9 h-5 rounded-full transition-colors relative shrink-0',
                                voiceOn ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-700'
                            )}>
                                <span className={cn(
                                    'absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform',
                                    voiceOn ? 'translate-x-4' : 'translate-x-0'
                                )} />
                            </span>
                        </button>
                    </div>

                    {/* Voice Template Editor */}
                    <div className="space-y-1.5 pt-2 border-t border-border/70">
                        <div className="flex items-center justify-between gap-2">
                            <label className="text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                                Mẫu câu đọc tiền
                            </label>
                            <span className="text-[9.5px] font-bold text-slate-400">
                                Dùng <code className="px-1 py-0.2 rounded bg-primary/10 text-primary font-black">{'{amount}'}</code> cho số tiền
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <input
                                type="text"
                                value={voiceTemplate}
                                onChange={(e) => setVoiceTemplate(e.target.value)}
                                onBlur={() => handleSaveVoiceTemplate(voiceTemplate)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handlePreviewVoice();
                                    }
                                }}
                                placeholder="Đã nhận {amount} đồng"
                                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] border border-border text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-primary"
                            />
                            <button
                                type="button"
                                onClick={handlePreviewVoice}
                                className="h-9 px-3 rounded-xl bg-primary/12 hover:bg-primary hover:text-white text-primary font-extrabold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                                title="Lưu & nghe thử câu đọc"
                            >
                                {voiceSaved ? <Check size={13} /> : <Play size={13} />}
                                <span>Nghe thử</span>
                            </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                            {VOICE_TEMPLATE_PRESETS.map((p) => (
                                <button
                                    key={p.value}
                                    type="button"
                                    onClick={() => {
                                        handleSaveVoiceTemplate(p.value);
                                        try {
                                            speakCurrencySpliced(250000, p.value);
                                        } catch {}
                                    }}
                                    className={cn(
                                        'px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer',
                                        voiceTemplate === p.value
                                            ? 'bg-primary text-white border-primary shadow-2xs'
                                            : 'bg-black/[0.035] dark:bg-white/[0.05] border-transparent text-slate-600 dark:text-slate-300 hover:border-primary/40'
                                    )}
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Test Trigger Button */}
                <button
                    type="button"
                    onClick={handleTestNotify}
                    disabled={testing}
                    className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary/90 active:scale-[0.99] text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                    {testing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    <span>Test báo tiền về ngay</span>
                </button>
            </div>

            {/* COLUMN 3: Recent Live Logs */}
            <div
                style={isGlassTheme ? cardGlass : undefined}
                className="lg:col-span-4 p-4 rounded-2xl border border-border bg-white/80 dark:bg-slate-900/55 flex flex-col gap-3"
            >
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <ArrowDownLeft size={16} />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white truncate">
                                Tín hiệu gần nhất
                            </h3>
                            <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                Kiểm tra nhanh kết nối từ điện thoại
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {hasTestLogs && (
                            <button
                                type="button"
                                onClick={handleClearTestLogs}
                                disabled={clearingTests}
                                className="px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-[10px] font-extrabold text-rose-600 dark:text-rose-400 flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
                                title="Xóa tất cả thông báo thử nghiệm (Test)"
                            >
                                <Trash2 size={11} />
                                <span>Xóa test</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={fetchAll}
                            className="w-7 h-7 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/15 text-slate-600 dark:text-slate-300 hover:text-primary flex items-center justify-center cursor-pointer transition-colors"
                            title="Làm mới"
                        >
                            <RefreshCw size={13} />
                        </button>
                    </div>
                </div>

                {logs.length === 0 ? (
                    <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center px-4 text-xs font-semibold text-slate-400 gap-1.5">
                        <BellRing size={26} className="opacity-35" />
                        <span>Chưa có tín hiệu nào. Bấm <strong>Test báo tiền về ngay</strong> để kiểm tra!</span>
                    </div>
                ) : (
                    <div className="flex-1 space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar pr-0.5">
                        {logs.map((log) => {
                            const isIn = log.direction !== 'OUT';
                            return (
                                <div
                                    key={log.id}
                                    className="group p-2.5 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] border border-border/70 hover:border-primary/30 flex items-start gap-2.5 transition-colors"
                                >
                                    <div
                                        className={cn(
                                            'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5',
                                            isIn
                                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                        )}
                                    >
                                        {isIn ? <ArrowDownLeft size={14} /> : <ArrowUpRight size={14} />}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-1.5">
                                            <span className="text-[11px] font-black text-slate-800 dark:text-slate-100 truncate flex items-center gap-1.5">
                                                <span className="truncate">
                                                    {log.bank_name}
                                                    {log.matched_order_id ? ` • HĐ #${log.matched_order_id}` : ''}
                                                </span>
                                                {log.is_test && (
                                                    <span className="text-[8.5px] font-black px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                                                        TEST
                                                    </span>
                                                )}
                                            </span>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <span
                                                    className={cn(
                                                        'text-xs font-black tabular-nums',
                                                        isIn ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                                                    )}
                                                >
                                                    {log.amount > 0 ? `${isIn ? '+' : '-'}${formatCurrency(log.amount)}` : '—'}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteLog(log.id)}
                                                    className="opacity-0 group-hover:opacity-100 w-5 h-5 rounded-md hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 flex items-center justify-center transition-all cursor-pointer"
                                                    title="Xóa dòng này"
                                                >
                                                    <Trash2 size={11} />
                                                </button>
                                            </div>
                                        </div>
                                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                            {log.content || log.raw_text}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
