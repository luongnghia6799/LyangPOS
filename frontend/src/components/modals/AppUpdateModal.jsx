import React, { useEffect, useState, useCallback, useRef } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import {
    Download,
    RefreshCw,
    CheckCircle2,
    AlertCircle,
    Sparkles,
    X,
    ExternalLink,
    ShieldCheck,
    ArrowRight,
    Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Portal from '../widgets/Portal';
import {
    BACKDROP_MOTION,
    MODAL_CARD_MOTION,
    BACKDROP_STYLE,
    MODAL_CARD_STYLE,
} from '../../lib/modalMotion';
import {
    UPDATE_MODAL_EVENT,
    UPDATE_STATUS_EVENT,
    isTauriDesktop,
    checkAppUpdate,
    downloadAndInstallUpdate,
    getAppVersion,
    formatBytes,
} from '../../lib/appUpdater';

const SKIPPED_VERSION_KEY = 'lyangpos_skipped_update_version';

export default function AppUpdateModal() {
    const [isOpen, setIsOpen] = useState(false);
    const [status, setStatus] = useState('idle'); // idle | checking | available | up-to-date | downloading | installing | error
    const [currentVersion, setCurrentVersion] = useState('');
    const [updateInfo, setUpdateInfo] = useState(null);
    const [errorMsg, setErrorMsg] = useState('');
    const [progress, setProgress] = useState({
        downloaded: 0,
        total: 0,
        percent: 0,
        message: '',
    });

    const isInstallingRef = useRef(false);

    const broadcastStatus = useCallback((payload) => {
        window.dispatchEvent(new CustomEvent(UPDATE_STATUS_EVENT, { detail: payload }));
    }, []);

    const runCheck = useCallback(async ({ silent = false } = {}) => {
        if (!isTauriDesktop()) {
            if (!silent) {
                setStatus('error');
                setErrorMsg('Tính năng tự động cập nhật chỉ hỗ trợ trên ứng dụng Desktop Windows.');
                setIsOpen(true);
            }
            return null;
        }

        setStatus('checking');
        setErrorMsg('');
        broadcastStatus({ status: 'checking' });

        try {
            const result = await checkAppUpdate();
            setCurrentVersion(result.currentVersion || '');
            setUpdateInfo(result);

            if (result.hasUpdate) {
                setStatus('available');
                broadcastStatus({ status: 'available', updateInfo: result });

                if (silent) {
                    const skipped = localStorage.getItem(SKIPPED_VERSION_KEY);
                    const releaseKey = `${result.latestVersion || ''}@${result.assetDigest || result.publishedAt || ''}`;
                    if (skipped !== releaseKey && skipped !== result.latestVersion) {
                        setIsOpen(true);
                    }
                } else {
                    setIsOpen(true);
                }
            } else {
                setStatus('up-to-date');
                broadcastStatus({ status: 'up-to-date', updateInfo: result });
                if (!silent) {
                    setIsOpen(true);
                }
            }
            return result;
        } catch (err) {
            const msg = typeof err === 'string' ? err : err?.message || 'Không thể kiểm tra cập nhật.';
            setStatus('error');
            setErrorMsg(msg);
            broadcastStatus({ status: 'error', error: msg });
            if (!silent) {
                setIsOpen(true);
            }
            return null;
        }
    }, [broadcastStatus]);

    // Load current version & do a silent startup check once on desktop
    useEffect(() => {
        if (!isTauriDesktop()) return;

        getAppVersion().then((v) => {
            if (v) setCurrentVersion(v);
        });

        const timer = setTimeout(() => {
            runCheck({ silent: true });
        }, 8000);

        return () => clearTimeout(timer);
    }, [runCheck]);

    // Listen for manual open trigger from Settings / anywhere
    useEffect(() => {
        const handleOpen = (e) => {
            const autoCheck = e?.detail?.autoCheck !== false;
            setIsOpen(true);
            if (autoCheck && !isInstallingRef.current) {
                runCheck({ silent: false });
            }
        };
        window.addEventListener(UPDATE_MODAL_EVENT, handleOpen);
        return () => window.removeEventListener(UPDATE_MODAL_EVENT, handleOpen);
    }, [runCheck]);

    // Listen to Rust download/install progress events
    useEffect(() => {
        if (!isTauriDesktop()) return;
        let unlisten = null;
        let mounted = true;

        import('@tauri-apps/api/event')
            .then(({ listen }) =>
                listen('app-update-progress', (event) => {
                    if (!mounted) return;
                    const payload = event.payload || {};
                    setProgress({
                        downloaded: payload.downloaded || 0,
                        total: payload.total || 0,
                        percent: payload.percent || 0,
                        message: payload.message || '',
                    });
                    if (payload.stage === 'installing') {
                        setStatus('installing');
                    } else if (payload.stage === 'downloading') {
                        setStatus('downloading');
                    }
                })
            )
            .then((fn) => {
                if (mounted) {
                    unlisten = fn;
                } else if (typeof fn === 'function') {
                    fn();
                }
            })
            .catch((err) => {
                console.error('[AppUpdater] Failed to subscribe progress event:', err);
            });

        return () => {
            mounted = false;
            if (typeof unlisten === 'function') unlisten();
        };
    }, []);

    const handleDownloadAndInstall = async () => {
        if (!updateInfo?.downloadUrl) {
            setStatus('error');
            setErrorMsg('Không tìm thấy liên kết tải file cài đặt (.exe) trong bản phát hành.');
            return;
        }

        isInstallingRef.current = true;
        setStatus('downloading');
        setErrorMsg('');
        setProgress({
            downloaded: 0,
            total: updateInfo.assetSize || 0,
            percent: 0,
            message: 'Đang chuẩn bị tải xuống...',
        });

        try {
            await downloadAndInstallUpdate(
                updateInfo.downloadUrl,
                updateInfo.latestVersion,
                updateInfo.assetDigest,
                updateInfo.assetUpdatedAt
            );
            setStatus('installing');
        } catch (err) {
            isInstallingRef.current = false;
            const msg = typeof err === 'string' ? err : err?.message || 'Cập nhật thất bại.';
            setStatus('error');
            setErrorMsg(msg);
            toast.error(`Lỗi cập nhật: ${msg}`);
        }
    };

    const handleOpenReleasePage = async () => {
        const url = updateInfo?.releaseUrl || 'https://github.com/luongnghia6799/LyangPOS/releases';
        try {
            if (isTauriDesktop()) {
                const { open } = await import('@tauri-apps/plugin-shell');
                await open(url);
            } else {
                window.open(url, '_blank', 'noopener,noreferrer');
            }
        } catch {
            window.open(url, '_blank', 'noopener,noreferrer');
        }
    };

    const handleSkipVersion = () => {
        if (updateInfo?.latestVersion) {
            const releaseKey = `${updateInfo.latestVersion}@${updateInfo.assetDigest || updateInfo.publishedAt || ''}`;
            localStorage.setItem(SKIPPED_VERSION_KEY, releaseKey);
        }
        setIsOpen(false);
    };

    const canClose = status !== 'downloading' && status !== 'installing';

    // Close modal on Escape key when allowed
    useEffect(() => {
        if (!isOpen || !canClose) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setIsOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown, true);
        return () => window.removeEventListener('keydown', handleKeyDown, true);
    }, [isOpen, canClose]);

    const publishedDateStr = updateInfo?.publishedAt
        ? new Date(updateInfo.publishedAt).toLocaleString('vi-VN', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
        : '';

    return (
        <Portal>
            <AnimatePresence>
                {isOpen && (
                    <div
                        key="app-update-modal-wrapper"
                        className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
                    >
                        <m.div
                            key="app-update-modal-backdrop"
                            {...BACKDROP_MOTION}
                            style={BACKDROP_STYLE}
                            className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm transform-gpu"
                            onClick={() => canClose && setIsOpen(false)}
                        />
                        <m.div
                            key="app-update-modal-card"
                            {...MODAL_CARD_MOTION}
                            style={MODAL_CARD_STYLE}
                            className="relative z-10 w-full max-w-lg rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-primary/20 dark:border-emerald-500/25 shadow-2xl overflow-hidden transform-gpu"
                            onClick={(e) => e.stopPropagation()}
                        >
                {/* Header */}
                <div className="px-6 py-4 bg-gradient-to-r from-primary/12 via-emerald-500/10 to-transparent dark:from-emerald-500/15 dark:via-emerald-900/10 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-primary/15 dark:bg-emerald-500/20 text-primary dark:text-emerald-300 flex items-center justify-center border border-primary/20">
                            {status === 'checking' || status === 'downloading' || status === 'installing' ? (
                                <RefreshCw size={20} className="animate-spin" />
                            ) : status === 'available' ? (
                                <Sparkles size={20} />
                            ) : status === 'up-to-date' ? (
                                <CheckCircle2 size={20} />
                            ) : (
                                <AlertCircle size={20} className="text-rose-500" />
                            )}
                        </div>
                        <div>
                            <h3 className="text-sm font-black uppercase tracking-wide text-slate-900 dark:text-white">
                                Cập nhật phần mềm LyangPOS
                            </h3>
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                {currentVersion ? `Phiên bản hiện tại: v${currentVersion}` : 'Kiểm tra từ GitHub Releases'}
                            </p>
                        </div>
                    </div>
                    {canClose && (
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Đóng"
                        >
                            <X size={18} />
                        </button>
                    )}
                </div>

                {/* Body */}
                <div className="p-6 space-y-4">
                    {status === 'checking' && (
                        <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
                            <Loader2 size={36} className="text-primary dark:text-emerald-400 animate-spin" />
                            <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                                Đang kiểm tra phiên bản mới nhất...
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                                Đang kết nối máy chủ phát hành GitHub Releases
                            </div>
                        </div>
                    )}

                    {status === 'up-to-date' && (
                        <div className="py-5 flex flex-col items-center justify-center text-center space-y-3">
                            <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/25">
                                <ShieldCheck size={30} />
                            </div>
                            <div className="text-base font-black text-slate-800 dark:text-white">
                                Bạn đang dùng phiên bản mới nhất!
                            </div>
                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 max-w-sm">
                                Phiên bản hiện tại <span className="font-bold text-primary dark:text-emerald-300">v{updateInfo?.currentVersion || currentVersion}</span> đã là bản phát hành mới nhất trên hệ thống.
                            </p>
                        </div>
                    )}

                    {status === 'available' && updateInfo && (
                        <div className="space-y-4">
                            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-500/25 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <span className="px-2.5 py-1 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-black">
                                        v{updateInfo.currentVersion}
                                    </span>
                                    <ArrowRight size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    <span className="px-2.5 py-1 rounded-lg bg-primary text-white dark:bg-emerald-500 dark:text-slate-950 text-xs font-black shadow-xs">
                                        v{updateInfo.latestVersion}
                                        {updateInfo.assetDigest && (
                                            <span className="ml-1.5 opacity-80 font-mono text-[10px]">
                                                ({updateInfo.assetDigest.replace(/^sha256:/i, '').slice(0, 7)})
                                            </span>
                                        )}
                                    </span>
                                </div>
                                <div className="text-right text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                                    {updateInfo.assetSize > 0 && <div>{formatBytes(updateInfo.assetSize)}</div>}
                                    {publishedDateStr && <div className="text-[10px] opacity-80">{publishedDateStr}</div>}
                                </div>
                            </div>

                            {updateInfo.releaseNotes && (
                                <div className="space-y-1.5">
                                    <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        Nội dung bản cập nhật
                                    </div>
                                    <div className="max-h-44 overflow-y-auto custom-scrollbar p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                                        {updateInfo.releaseNotes}
                                    </div>
                                </div>
                            )}

                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 leading-relaxed">
                                Ứng dụng sẽ tự động tải bộ cài mới, cài đặt ngầm và khởi động lại ngay sau khi hoàn tất. Dữ liệu bán hàng của bạn được giữ nguyên an toàn.
                            </p>
                        </div>
                    )}

                    {(status === 'downloading' || status === 'installing') && (
                        <div className="py-4 space-y-4">
                            <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-slate-700 dark:text-slate-200">
                                    {status === 'installing'
                                        ? 'Đang cài đặt và khởi động lại ứng dụng...'
                                        : progress.message || 'Đang tải bản cập nhật...'}
                                </span>
                                <span className="text-primary dark:text-emerald-400 font-black tabular-nums">
                                    {status === 'installing' ? '100%' : `${Math.round(progress.percent)}%`}
                                </span>
                            </div>

                            <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden p-0.5">
                                <div
                                    className="h-full rounded-full bg-gradient-to-r from-primary to-emerald-500 transition-all duration-200"
                                    style={{ width: `${status === 'installing' ? 100 : Math.max(4, progress.percent)}%` }}
                                />
                            </div>

                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                                <span>
                                    {status === 'installing'
                                        ? 'Vui lòng chờ vài giây, ứng dụng sẽ tự mở lại...'
                                        : progress.total > 0
                                        ? `${formatBytes(progress.downloaded)} / ${formatBytes(progress.total)}`
                                        : formatBytes(progress.downloaded)}
                                </span>
                                <span>{updateInfo?.assetName || 'LyangPOS_byLyang.exe'}</span>
                            </div>
                        </div>
                    )}

                    {status === 'error' && (
                        <div className="py-4 space-y-3">
                            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2.5">
                                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                                <div className="leading-relaxed">{errorMsg || 'Đã xảy ra lỗi khi kiểm tra cập nhật.'}</div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer Actions */}
                <div className="px-6 py-4 bg-slate-50/80 dark:bg-slate-950/50 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                    <button
                        type="button"
                        onClick={handleOpenReleasePage}
                        className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-primary dark:text-slate-400 dark:hover:text-emerald-300 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                        <ExternalLink size={13} />
                        <span>Trang GitHub</span>
                    </button>

                    <div className="flex items-center gap-2">
                        {status === 'available' && (
                            <>
                                <button
                                    type="button"
                                    onClick={handleSkipVersion}
                                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                >
                                    Để sau
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDownloadAndInstall}
                                    className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 text-xs font-black uppercase tracking-wide shadow-sm flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                                >
                                    <Download size={14} />
                                    <span>Tải & Cài đặt ngay</span>
                                </button>
                            </>
                        )}

                        {(status === 'up-to-date' || status === 'error') && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => runCheck({ silent: false })}
                                    className="px-3.5 py-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary dark:text-emerald-300 text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                    <RefreshCw size={13} />
                                    <span>Kiểm tra lại</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsOpen(false)}
                                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-bold transition-colors cursor-pointer"
                                >
                                    Đóng
                                </button>
                            </>
                        )}
                    </div>
                </div>
                        </m.div>
                    </div>
                )}
            </AnimatePresence>
        </Portal>
    );
}
