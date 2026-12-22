// Helper service for LyangPOS Desktop Auto-Updater (Tauri v2 + GitHub Releases)

export const UPDATE_MODAL_EVENT = 'lyangpos:open-update-modal';
export const UPDATE_STATUS_EVENT = 'lyangpos:update-status-changed';

export const isTauriDesktop = () => {
    return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);
};

export async function getAppVersion() {
    if (!isTauriDesktop()) return null;
    try {
        const { invoke } = await import('@tauri-apps/api/core');
        return await invoke('get_app_version');
    } catch (err) {
        console.error('[AppUpdater] get_app_version failed:', err);
        return null;
    }
}

export async function checkAppUpdate() {
    if (!isTauriDesktop()) {
        throw new Error('Tính năng kiểm tra cập nhật tự động chỉ hoạt động trên ứng dụng Desktop (Windows).');
    }
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke('check_app_update');
}

export async function downloadAndInstallUpdate(downloadUrl, latestVersion, assetDigest = '', assetUpdatedAt = '') {
    if (!isTauriDesktop()) {
        throw new Error('Tính năng tự động cài đặt chỉ hoạt động trên ứng dụng Desktop (Windows).');
    }
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke('download_and_install_update', {
        downloadUrl,
        latestVersion,
        assetDigest: assetDigest || null,
        assetUpdatedAt: assetUpdatedAt || null,
    });
}

export function openUpdateModal({ autoCheck = true } = {}) {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(UPDATE_MODAL_EVENT, { detail: { autoCheck } }));
    }
}

export function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 MB';
    const mb = bytes / (1024 * 1024);
    if (mb >= 1) return `${mb.toFixed(1)} MB`;
    const kb = bytes / 1024;
    return `${kb.toFixed(0)} KB`;
}
