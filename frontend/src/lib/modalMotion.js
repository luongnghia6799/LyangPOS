/**
 * Shared GPU-composited motion presets for modals and side panels.
 * Animates only compositor properties (transform, opacity) with lightweight backdrop blur
 * to prevent WebView2/Chromium GPU readback frame drops.
 */

export const BACKDROP_MOTION = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
};

export const MODAL_CARD_MOTION = {
    initial: { opacity: 0, scale: 0.94, y: 18 },
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: {
        opacity: 0,
        scale: 0.96,
        y: 10,
        transition: { duration: 0.14, ease: [0.4, 0, 1, 1] }
    },
    transition: {
        type: 'spring',
        stiffness: 460,
        damping: 34,
        mass: 0.72,
        opacity: { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
    }
};

export const DRAWER_RIGHT_MOTION = {
    initial: { opacity: 0, x: 44, y: -10, scale: 0.94 },
    animate: { opacity: 1, x: 0, y: 0, scale: 1 },
    exit: {
        opacity: 0,
        x: 32,
        y: -6,
        scale: 0.955,
        transition: { duration: 0.16, ease: [0.4, 0, 1, 1] }
    },
    transition: {
        type: 'spring',
        stiffness: 420,
        damping: 32,
        mass: 0.85
    }
};

export const BACKDROP_STYLE = { willChange: 'opacity' };
export const MODAL_CARD_STYLE = { willChange: 'transform, opacity', contain: 'layout paint style' };
export const DRAWER_STYLE = {
    transformOrigin: 'top right',
    willChange: 'transform, opacity',
    backfaceVisibility: 'hidden',
    contain: 'layout paint style'
};
