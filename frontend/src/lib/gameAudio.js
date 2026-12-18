let sharedCtx = null;

/**
 * Returns a single shared AudioContext instance for all mini-games.
 * Reusing one AudioContext prevents Chromium/WebView2 from hitting its
 * per-tab AudioContext limit (which silently mutes all game audio after ~50 sounds).
 */
export function getSharedAudioContext() {
    try {
        if (!sharedCtx || sharedCtx.state === 'closed') {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            sharedCtx = new AudioCtx();
        }
        if (sharedCtx.state === 'suspended') {
            sharedCtx.resume().catch(() => {});
        }
        return sharedCtx;
    } catch {
        return null;
    }
}
