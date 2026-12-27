import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { QRCodeCanvas } from 'qrcode.react';
import {
    Smartphone, RefreshCw, Copy, Check, BellRing, Volume2, VolumeX,
    KeyRound, ArrowDownLeft, ArrowUpRight, Loader2, Wifi, Sparkles, Trash2, Play
} from 'lucide-react';
import { cn, formatCurrency, speakCurrencySpliced } from '../../lib/utils';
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

    return (
        <div className="p-5 md:p-6 rounded-3xl border border-emerald-500/25 dark:border-emerald-500/30 bg-gradient-to-br from-emerald-500/[0.04] via-white/75 to-sky-500/[0.04] dark:from-slate-900/80 dark:via-slate-900/60 dark:to-emerald-950/30 shadow-xs space-y-4">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-emerald-500/15 dark:border-slate-800">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
                        <Smartphone size={20} />
                    </div>
                    <div>
                        <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-emerald-300 flex items-center gap-2 flex-wrap">
                            <span>Báo Biến Động Số Dư Tự Động (App LyangNotify)</span>
                            <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                                0đ • Wi-Fi LAN
                            </span>
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                            Cài app Android <strong>LyangNotify</strong> và quét mã QR bên dưới — khách chuyển khoản là máy tính tự báo &amp; đọc số tiền
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        type="button"
                        onClick={toggleSound}
                        className={cn(
                            'px-3 py-1.5 rounded-xl text-[11px] font-extrabold border flex items-center gap-1.5 transition-all cursor-pointer',
                            soundOn
                                ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                                : 'bg-stone-200/60 dark:bg-slate-800 border-transparent text-stone-500'
                        )}
                    >
                        <BellRing size={13} />
                        <span>Ting-ting: {soundOn ? 'Bật' : 'Tắt'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={toggleVoice}
                        className={cn(
                            'px-3 py-1.5 rounded-xl text-[11px] font-extrabold border flex items-center gap-1.5 transition-all cursor-pointer',
                            voiceOn
                                ? 'bg-sky-500/12 border-sky-500/30 text-sky-700 dark:text-sky-300'
                                : 'bg-stone-200/60 dark:bg-slate-800 border-transparent text-stone-500'
                        )}
                    >
                        {voiceOn ? <Volume2 size={13} /> : <VolumeX size={13} />}
                        <span>Đọc tiền: {voiceOn ? 'Bật' : 'Tắt'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleTestNotify}
                        disabled={testing}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                    >
                        {testing ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                        <span>Test báo tiền về</span>
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs font-bold text-slate-400">
                    <Loader2 size={16} className="animate-spin" />
                    <span>Đang tải cấu hình kết nối điện thoại...</span>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* Left: QR Pairing Card */}
                    <div className="lg:col-span-4 p-4 rounded-2xl bg-white/80 dark:bg-slate-950/50 border border-stone-200/80 dark:border-slate-800 flex flex-col items-center text-center gap-3">
                        <div className="p-2.5 bg-white rounded-2xl border border-emerald-500/25 shadow-sm">
                            {qrPayload ? (
                                <QRCodeCanvas value={qrPayload} size={148} level="M" includeMargin={false} />
                            ) : (
                                <div className="w-[148px] h-[148px] flex items-center justify-center text-xs text-slate-400">
                                    Không tạo được QR
                                </div>
                            )}
                        </div>
                        <div>
                            <p className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wide">
                                Quét bằng app LyangNotify
                            </p>
                            <p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                Điện thoại &amp; máy tính cùng mạng Wi-Fi → mở app → bấm <strong>Quét QR kết nối</strong>
                            </p>
                        </div>
                    </div>

                    {/* Middle: Connection Details */}
                    <div className="lg:col-span-4 space-y-3 p-4 rounded-2xl bg-white/80 dark:bg-slate-950/50 border border-stone-200/80 dark:border-slate-800">
                        {Array.isArray(config?.all_ips) && config.all_ips.length > 1 && (
                            <div className="space-y-1">
                                <label className="text-[10px] font-black text-stone-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                    <Wifi size={11} className="text-emerald-600" />
                                    Chọn IP mạng LAN máy tính
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    {config.all_ips.map((ip) => (
                                        <button
                                            key={ip}
                                            type="button"
                                            onClick={() => setSelectedIp(ip)}
                                            className={cn(
                                                'px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition-all cursor-pointer',
                                                selectedIp === ip
                                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                                    : 'bg-stone-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-transparent hover:border-emerald-500/40'
                                            )}
                                        >
                                            {ip}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-stone-500 dark:text-slate-400 uppercase tracking-wider">
                                Webhook URL (HTTP POST)
                            </label>
                            <div className="flex items-center gap-1.5">
                                <input
                                    readOnly
                                    value={activeWebhookUrl}
                                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-stone-100/90 dark:bg-slate-900 border border-stone-200 dark:border-slate-700 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 outline-none"
                                />
                                <button
                                    type="button"
                                    onClick={() => handleCopy('url', activeWebhookUrl)}
                                    className="w-8 h-8 rounded-xl bg-stone-200/70 dark:bg-slate-800 hover:bg-emerald-500/15 text-slate-600 dark:text-slate-300 hover:text-emerald-600 flex items-center justify-center shrink-0 cursor-pointer"
                                    title="Copy URL"
                                >
                                    {copiedField === 'url' ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                                </button>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-stone-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                <KeyRound size={11} className="text-amber-600" />
                                Mã bảo mật (X-Webhook-Token)
                            </label>
                            <div className="flex items-center gap-1.5">
                                <input
                                    readOnly
                                    value={config?.secret_token || ''}
                                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-stone-100/90 dark:bg-slate-900 border border-stone-200 dark:border-slate-700 font-mono text-[11px] font-black tracking-wider text-emerald-700 dark:text-emerald-300 outline-none"
                                />
                                <button
                                    type="button"
                                    onClick={() => handleCopy('token', config?.secret_token)}
                                    className="w-8 h-8 rounded-xl bg-stone-200/70 dark:bg-slate-800 hover:bg-emerald-500/15 text-slate-600 dark:text-slate-300 hover:text-emerald-600 flex items-center justify-center shrink-0 cursor-pointer"
                                    title="Copy Token"
                                >
                                    {copiedField === 'token' ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleRegenerateSecret}
                                    disabled={regenerating}
                                    className="w-8 h-8 rounded-xl bg-stone-200/70 dark:bg-slate-800 hover:bg-amber-500/15 text-slate-600 dark:text-slate-300 hover:text-amber-600 flex items-center justify-center shrink-0 cursor-pointer"
                                    title="Tạo mã mới"
                                >
                                    <RefreshCw size={14} className={regenerating ? 'animate-spin' : ''} />
                                </button>
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-stone-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                <Volume2 size={11} className="text-sky-600" />
                                Câu đọc khi tiền về (dùng <code className="text-primary">{'{amount}'}</code> cho số tiền)
                            </label>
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
                                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-stone-100/90 dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
                                />
                                <button
                                    type="button"
                                    onClick={handlePreviewVoice}
                                    className="h-8 px-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 font-extrabold text-[10.5px] flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                                    title="Lưu & nghe thử câu đọc"
                                >
                                    {voiceSaved ? <Check size={12} /> : <Play size={12} />}
                                    <span>Nghe thử</span>
                                </button>
                            </div>
                            <div className="flex flex-wrap gap-1 pt-0.5">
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
                                            'px-2 py-0.5 rounded-lg text-[9.5px] font-bold border transition-all cursor-pointer',
                                            voiceTemplate === p.value
                                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                                                : 'bg-stone-100 dark:bg-slate-800/80 border-transparent text-slate-500 dark:text-slate-400 hover:border-emerald-500/30'
                                        )}
                                    >
                                        {p.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Right: Recent Live Logs */}
                    <div className="lg:col-span-4 p-4 rounded-2xl bg-white/80 dark:bg-slate-950/50 border border-stone-200/80 dark:border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-black text-stone-500 dark:text-slate-400 uppercase tracking-wider">
                                Biến động gần nhất
                            </span>
                            <div className="flex items-center gap-2.5">
                                {hasTestLogs && (
                                    <button
                                        type="button"
                                        onClick={handleClearTestLogs}
                                        disabled={clearingTests}
                                        className="text-[10px] font-bold text-rose-500 hover:text-rose-600 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                        title="Xóa tất cả thông báo thử nghiệm (Test)"
                                    >
                                        <Trash2 size={11} />
                                        <span>Xóa test</span>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={fetchAll}
                                    className="text-[10px] font-bold text-emerald-600 hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                    <RefreshCw size={11} /> Làm mới
                                </button>
                            </div>
                        </div>

                        {logs.length === 0 ? (
                            <div className="py-6 text-center text-[11px] font-semibold text-slate-400">
                                Chưa có thông báo nào. Bấm <strong>Test báo tiền về</strong> để nghe thử!
                            </div>
                        ) : (
                            <div className="space-y-1.5 max-h-[190px] overflow-y-auto custom-scrollbar pr-0.5">
                                {logs.map((log) => {
                                    const isIn = log.direction !== 'OUT';
                                    return (
                                        <div
                                            key={log.id}
                                            className="group p-2 rounded-xl bg-stone-50 dark:bg-slate-900/70 border border-stone-200/60 dark:border-slate-800 flex items-start gap-2"
                                        >
                                            <div
                                                className={cn(
                                                    'w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5',
                                                    isIn
                                                        ? 'bg-emerald-500/15 text-emerald-600'
                                                        : 'bg-rose-500/15 text-rose-600'
                                                )}
                                            >
                                                {isIn ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center justify-between gap-1">
                                                    <span className="text-[10.5px] font-black text-slate-700 dark:text-slate-200 truncate flex items-center gap-1">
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
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <span
                                                            className={cn(
                                                                'text-[11px] font-black tabular-nums',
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
                                                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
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
            )}
        </div>
    );
}
