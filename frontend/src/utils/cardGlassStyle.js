import { useSyncExternalStore } from "react";
import { MANGA_THEME_HIDDEN } from "../lib/sakugaVfx";

const GLASS_THEME_KEY = "lyang_glass_theme";
const LUXURY_THEME_KEY = "lyang_luxury_theme";
const MANGA_THEME_KEY = "lyang_manga_theme";

const hexToRgba = (hex, alpha) => {
  if (!hex) return `rgba(16, 185, 129, ${alpha})`;
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(16, 185, 129, ${alpha})`;
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export function getLuxuryTheme() {
  if (typeof window === "undefined") return false;
  try {
    if (!MANGA_THEME_HIDDEN && localStorage.getItem(MANGA_THEME_KEY) === "true") return false;
    return localStorage.getItem(LUXURY_THEME_KEY) === "true";
  } catch {
    return false;
  }
}

export function applyLuxuryThemeClass(enabled) {
  if (typeof document === "undefined") return;
  if (enabled) {
    document.documentElement.classList.add("theme-luxury");
  } else {
    document.documentElement.classList.remove("theme-luxury");
  }
}

export function getGlassTheme() {
  if (typeof window === "undefined") return false;
  try {
    if (!MANGA_THEME_HIDDEN && localStorage.getItem(MANGA_THEME_KEY) === "true") return false;
    if (localStorage.getItem(LUXURY_THEME_KEY) === "true") return false;
    const saved = localStorage.getItem(GLASS_THEME_KEY);
    // Default to Glass theme if user hasn't explicitly chosen Blur, Luxury, or Manga
    return saved === null ? true : saved === "true";
  } catch {
    return false;
  }
}

export function syncGlassCssVars() {
  if (typeof document === "undefined") return;
  try {
    const savedOpacity = localStorage.getItem("ui_dashboard_card_glass_opacity");
    const opacityNum = savedOpacity !== null ? parseInt(savedOpacity, 10) : 40;
    const savedBlur = localStorage.getItem("ui_dashboard_card_glass_blur");
    const blurNum = savedBlur !== null ? parseInt(savedBlur, 10) : 16;
    const opacity = Math.max(0.08, Math.min(0.95, (Number.isFinite(opacityNum) ? opacityNum : 40) / 100));
    const blur = Math.max(0, Math.min(32, Number.isFinite(blurNum) ? blurNum : 16));
    document.documentElement.style.setProperty("--glass-opacity", String(opacity));
    document.documentElement.style.setProperty("--glass-blur", `${blur}px`);
  } catch {
    // ignore
  }
}

export function applyGlassThemeClass(enabled) {
  if (typeof document === "undefined") return;
  syncGlassCssVars();
  if (enabled) {
    document.documentElement.classList.add("theme-glass");
  } else {
    document.documentElement.classList.remove("theme-glass");
  }
}

export function setGlassTheme(enabled) {
  const val = Boolean(enabled);
  try {
    localStorage.setItem(GLASS_THEME_KEY, val ? "true" : "false");
    if (val) {
      localStorage.setItem(LUXURY_THEME_KEY, "false");
    }
  } catch {
    // ignore
  }
  applyGlassThemeClass(val);
  if (val) {
    applyLuxuryThemeClass(false);
  }
  if (typeof window !== "undefined") {
    if (val) {
      window.dispatchEvent(new CustomEvent("luxury_theme_changed", { detail: { enabled: false } }));
    }
    window.dispatchEvent(new CustomEvent("glass_theme_changed", { detail: { enabled: val } }));
    window.dispatchEvent(new Event("lyang-card-glass-changed"));
  }
}

export function setLuxuryTheme(enabled) {
  const val = Boolean(enabled);
  try {
    localStorage.setItem(LUXURY_THEME_KEY, val ? "true" : "false");
    if (val) {
      localStorage.setItem(GLASS_THEME_KEY, "false");
    }
  } catch {
    // ignore
  }
  applyLuxuryThemeClass(val);
  if (val) {
    applyGlassThemeClass(false);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("luxury_theme_changed", { detail: { enabled: val } }));
    if (val) {
      window.dispatchEvent(new CustomEvent("glass_theme_changed", { detail: { enabled: false } }));
    }
    window.dispatchEvent(new Event("lyang-card-glass-changed"));
  }
}

/**
 * Perform a silky-smooth, zero-jank theme switch using the GPU compositor.
 * - Suspends per-element CSS transitions during the synchronous class flip
 *   so cards do not re-rasterize border-radius/box-shadow/font mid-frame.
 * - Uses document.startViewTransition (240ms GPU opacity cross-fade) when
 *   supported and not in eco/GPU-disabled/reduced-motion mode.
 */
export function runThemeTransition(applyFn) {
  if (typeof document === "undefined") {
    applyFn();
    return;
  }

  const root = document.documentElement;
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ecoOrNoGpu =
    root.classList.contains("gpu-disabled") ||
    root.classList.contains("gpu-disabled-mode") ||
    root.classList.contains("lite-eco-mode");

  const runInstant = () => {
    root.classList.add("theme-switching");
    try {
      applyFn();
    } finally {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          root.classList.remove("theme-switching");
        });
      });
    }
  };

  if (typeof document.startViewTransition !== "function" || reducedMotion || ecoOrNoGpu) {
    runInstant();
    return;
  }

  root.classList.add("theme-switching", "theme-view-transition");
  try {
    const transition = document.startViewTransition(() => {
      applyFn();
    });
    const cleanup = () => {
      root.classList.remove("theme-switching", "theme-view-transition");
    };
    if (transition?.finished) {
      transition.finished.then(cleanup, cleanup);
    } else {
      requestAnimationFrame(cleanup);
    }
  } catch {
    root.classList.remove("theme-view-transition");
    runInstant();
  }
}

// Auto-apply saved Glass & Luxury theme classes on module import
if (typeof window !== "undefined") {
  applyLuxuryThemeClass(getLuxuryTheme());
  applyGlassThemeClass(getGlassTheme());
  window.addEventListener("lyang-card-glass-changed", syncGlassCssVars);
}

// Shared singleton observer + event hub for all glass/luxury theme & card surface consumers
// (Replaces N duplicate MutationObservers + 4*N window listeners with 1 shared instance)
let glassRevision = 0;
let cachedGlassTheme = getGlassTheme();
let cachedLuxuryTheme = getLuxuryTheme();
const styleSnapshotCache = new Map();
const glassListeners = new Set();
let glassHubInitialized = false;

const bumpGlassHub = () => {
  const nextGlass = getGlassTheme();
  const nextLuxury = getLuxuryTheme();
  cachedGlassTheme = nextGlass;
  cachedLuxuryTheme = nextLuxury;

  let anyChanged = false;
  styleSnapshotCache.forEach((entry, key) => {
    const nextStyle = getDashboardCardGlassStyle(entry.options);
    const nextJson = JSON.stringify(nextStyle);
    if (nextJson !== entry.json) {
      entry.style = nextStyle;
      entry.json = nextJson;
      anyChanged = true;
    }
  });

  if (anyChanged || styleSnapshotCache.size === 0) {
    glassRevision += 1;
    glassListeners.forEach((cb) => cb());
  } else {
    // Still notify if only isGlass boolean changed
    glassRevision += 1;
    glassListeners.forEach((cb) => cb());
  }
};

const ensureGlassHub = () => {
  if (glassHubInitialized || typeof window === "undefined") return;
  glassHubInitialized = true;

  let scheduled = false;
  const scheduleBump = () => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      bumpGlassHub();
    });
  };

  window.addEventListener("lyang-card-glass-changed", scheduleBump);
  window.addEventListener("glass_theme_changed", scheduleBump);
  window.addEventListener("luxury_theme_changed", scheduleBump);
  window.addEventListener("manga_theme_changed", scheduleBump);
  window.addEventListener("storage", scheduleBump);

  if (typeof MutationObserver !== "undefined" && typeof document !== "undefined") {
    const observer = new MutationObserver(scheduleBump);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-app-palette"],
    });
  }
};

const subscribeGlassHub = (cb) => {
  ensureGlassHub();
  glassListeners.add(cb);
  return () => glassListeners.delete(cb);
};

export const useGlassTheme = () => {
  return useSyncExternalStore(
    subscribeGlassHub,
    () => {
      ensureGlassHub();
      return cachedGlassTheme;
    },
    () => false
  );
};

export const useLuxuryTheme = () => {
  return useSyncExternalStore(
    subscribeGlassHub,
    () => {
      ensureGlassHub();
      return cachedLuxuryTheme;
    },
    () => false
  );
};

/**
 * Mirrors Dashboard's getCardGlassStyle() when Theme Glass or Theme Luxury is active.
 * Returns {} when in Theme Blur (Original) or Theme Manga so original styles apply cleanly.
 */
export const getDashboardCardGlassStyle = ({ opacityScale = 1, includeGlow = true, force = false } = {}) => {
  if (typeof document === "undefined") return {};
  const isLuxury = getLuxuryTheme();
  const isGlass = getGlassTheme();
  if (!force && !isGlass && !isLuxury) return {};

  const isDark = document.documentElement.classList.contains("dark");
  const hasWallpaper = document.documentElement.classList.contains("has-wallpaper");
  const isGpuDisabled =
    document.documentElement.classList.contains("gpu-disabled") ||
    document.documentElement.classList.contains("gpu-disabled-mode");
  const cardGlassEnabled = localStorage.getItem("ui_dashboard_card_glass") !== "false";

  const savedOpacity = localStorage.getItem("ui_dashboard_card_glass_opacity");
  const cardGlassOpacity = savedOpacity !== null ? parseInt(savedOpacity, 10) : 40;

  const savedBlur = localStorage.getItem("ui_dashboard_card_glass_blur");
  const cardGlassBlur = savedBlur !== null ? parseInt(savedBlur, 10) : 16;

  const opacity = Math.min(0.96, ((Number.isFinite(cardGlassOpacity) ? cardGlassOpacity : 40) / 100) * opacityScale);
  const blur = Number.isFinite(cardGlassBlur) ? cardGlassBlur : 16;
  const isModalSurface = opacityScale >= 1.4;

  const useLuxurySurface = isLuxury && !(force && isGlass);

  const style = useLuxurySurface
    ? isModalSurface
      ? {
          backgroundColor: isDark ? "rgba(20, 25, 21, 0.94)" : "rgba(252, 250, 246, 0.96)",
          backgroundImage: isDark
            ? "radial-gradient(115% 85% at 50% 0%, rgba(197, 162, 103, 0.13) 0%, transparent 56%), linear-gradient(160deg, rgba(29, 36, 30, 0.96) 0%, rgba(17, 22, 18, 0.95) 100%)"
            : "radial-gradient(115% 85% at 50% 0%, rgba(255, 255, 255, 0.92) 0%, transparent 58%), radial-gradient(100% 85% at 50% 100%, rgba(197, 162, 103, 0.11) 0%, transparent 58%), linear-gradient(160deg, rgba(253, 250, 244, 0.98) 0%, rgba(247, 243, 236, 0.96) 100%)",
          borderColor: isDark ? "rgba(197, 162, 103, 0.28)" : "rgba(197, 162, 103, 0.36)",
          borderWidth: "1px",
          borderRadius: "8px",
          boxShadow: hasWallpaper
            ? isDark
              ? "0 30px 76px -18px rgba(0, 0, 0, 0.82), 0 0 42px -16px rgba(197, 162, 103, 0.18), inset 0 1px 0 rgba(222, 194, 146, 0.16)"
              : "0 28px 72px -18px rgba(20, 25, 21, 0.24), 0 0 0 1px rgba(197, 162, 103, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.96)"
            : isDark
              ? "0 36px 90px -18px rgba(0, 0, 0, 0.86), 0 0 44px -16px rgba(197, 162, 103, 0.22), inset 0 0 0 3.5px #141915, inset 0 0 0 4.25px rgba(197, 162, 103, 0.22)"
              : "0 32px 84px -18px rgba(20, 25, 21, 0.30), inset 0 0 0 3.5px #fcfaf6, inset 0 0 0 4.25px rgba(197, 162, 103, 0.26)",
        }
      : {
          backgroundColor: isDark ? "rgba(20, 25, 21, 0.90)" : "rgba(252, 250, 246, 0.94)",
          backgroundImage: isDark
            ? "radial-gradient(circle at 0% 0%, rgba(197, 162, 103, 0.11) 0%, transparent 52%), radial-gradient(circle at 100% 100%, rgba(78, 91, 71, 0.10) 0%, transparent 54%)"
            : "radial-gradient(circle at 0% 0%, rgba(255, 255, 255, 0.90) 0%, transparent 52%), radial-gradient(circle at 100% 100%, rgba(197, 162, 103, 0.10) 0%, transparent 54%)",
          borderColor: isDark ? "rgba(197, 162, 103, 0.22)" : "rgba(197, 162, 103, 0.30)",
          borderWidth: "1px",
          borderRadius: "6px",
          boxShadow: hasWallpaper
            ? isDark
              ? "0 20px 48px -18px rgba(0, 0, 0, 0.74), inset 0 1px 0 rgba(222, 194, 146, 0.13)"
              : "0 18px 44px -18px rgba(20, 25, 21, 0.10), 0 2px 8px -2px rgba(197, 162, 103, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.95)"
            : isDark
              ? "0 22px 52px -18px rgba(0, 0, 0, 0.76), inset 0 1px 0 rgba(222, 194, 146, 0.14), inset 0 0 0 2.5px rgba(20, 25, 21, 0.85), inset 0 0 0 3.25px rgba(197, 162, 103, 0.14)"
              : "0 20px 50px -20px rgba(20, 25, 21, 0.11), inset 0 1px 0 rgba(255, 255, 255, 0.96), inset 0 0 0 2.5px rgba(252, 250, 246, 0.85), inset 0 0 0 3.25px rgba(197, 162, 103, 0.16)",
        }
    : isModalSurface
    ? {
        backgroundColor: isDark ? "rgba(14, 20, 17, 0.88)" : "rgba(255, 255, 255, 0.88)",
        backgroundImage: isDark
          ? "radial-gradient(115% 85% at 0% 0%, color-mix(in srgb, var(--primary-color, #4ade80) 18%, transparent) 0%, transparent 56%), radial-gradient(100% 85% at 100% 100%, color-mix(in srgb, var(--accent-color, #d4a574) 14%, transparent) 0%, transparent 58%), linear-gradient(145deg, rgba(22, 30, 26, 0.92) 0%, rgba(12, 18, 15, 0.90) 55%, rgba(16, 24, 20, 0.92) 100%)"
          : "radial-gradient(115% 85% at 0% 0%, color-mix(in srgb, var(--primary-color, #2d5016) 13%, transparent) 0%, transparent 56%), radial-gradient(100% 85% at 100% 100%, color-mix(in srgb, var(--accent-color, #d4a574) 18%, transparent) 0%, transparent 58%), linear-gradient(145deg, rgba(255, 255, 255, 0.92) 0%, color-mix(in srgb, var(--bg-color, #faf8f3) 86%, white 14%) 52%, rgba(255, 255, 255, 0.86) 100%)",
        borderColor: isDark
          ? "color-mix(in srgb, var(--primary-color, #4ade80) 22%, rgba(255, 255, 255, 0.12))"
          : "color-mix(in srgb, var(--primary-color, #2d5016) 16%, rgba(255, 255, 255, 0.72))",
        boxShadow: isDark
          ? "0 28px 72px -18px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255, 255, 255, 0.1)"
          : "0 24px 64px -16px rgba(var(--primary-rgb, 45, 80, 22), 0.18), 0 8px 24px -8px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.96)",
      }
    : {
        backgroundColor: isDark ? "rgba(14, 19, 16, 0.76)" : "rgba(255, 255, 255, 0.72)",
        backgroundImage: isDark
          ? "radial-gradient(circle at 0% 0%, rgba(var(--primary-rgb, 74, 222, 128), 0.12) 0%, transparent 48%), radial-gradient(circle at 100% 100%, color-mix(in srgb, var(--accent-color, #d4a574) 10%, transparent) 0%, transparent 52%)"
          : "radial-gradient(circle at 0% 0%, rgba(var(--primary-rgb, 45, 80, 22), 0.09) 0%, transparent 48%), radial-gradient(circle at 100% 100%, color-mix(in srgb, var(--accent-color, #d4a574) 14%, transparent) 0%, transparent 52%)",
        borderColor: isDark
          ? "rgba(var(--primary-rgb, 74, 222, 128), 0.18)"
          : "rgba(var(--primary-rgb, 45, 80, 22), 0.14)",
        boxShadow: isDark
          ? "0 18px 40px -16px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.08)"
          : "0 14px 34px -14px rgba(var(--primary-rgb, 45, 80, 22), 0.15), 0 2px 8px -2px rgba(0, 0, 0, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.92)",
      };

  if (cardGlassEnabled && !isGpuDisabled) {
    if (hasWallpaper && !isModalSurface) {
      style.backgroundColor = useLuxurySurface
        ? isDark
          ? `rgba(20, 25, 21, ${Math.min(1, opacity * 0.92)})`
          : `rgba(252, 250, 246, ${opacity})`
        : isDark
          ? `rgba(14, 19, 16, ${Math.min(1, opacity * 0.9)})`
          : `rgba(255, 255, 255, ${opacity})`;
    } else if (hasWallpaper && isModalSurface) {
      style.backgroundColor = useLuxurySurface
        ? isDark
          ? `rgba(20, 25, 21, ${Math.max(0.84, Math.min(0.96, opacity))})`
          : `rgba(252, 250, 246, ${Math.max(0.86, Math.min(0.96, opacity))})`
        : isDark
          ? `rgba(14, 20, 17, ${Math.max(0.82, Math.min(0.95, opacity))})`
          : `rgba(255, 255, 255, ${Math.max(0.84, Math.min(0.95, opacity))})`;
    }
    if (blur > 0) {
      style.backdropFilter = `blur(${blur}px) saturate(150%)`;
      style.WebkitBackdropFilter = `blur(${blur}px) saturate(150%)`;
    }
  }

  if (includeGlow) {
    const glowEnabled = localStorage.getItem("ui_dashboard_card_glow_enabled") === "true";
    const glowSize = parseInt(localStorage.getItem("ui_dashboard_card_glow_size") || "0", 10);
    if (glowEnabled && glowSize > 0) {
      const glowOpacity = parseInt(localStorage.getItem("ui_dashboard_card_glow_opacity") || "50", 10) / 100;
      const glowColor = localStorage.getItem("ui_dashboard_card_glow_color") || "#10b981";
      style.boxShadow = `0 0 ${glowSize}px ${Math.round(glowSize * 0.25)}px ${hexToRgba(glowColor, glowOpacity)}, 0 10px 30px rgba(0,0,0,0.08)`;
      style.borderColor = hexToRgba(glowColor, Math.min(1, glowOpacity + 0.3));
    }
  }

  return style;
};

export const useCardGlassStyle = (options = {}) => {
  const { opacityScale = 1, includeGlow = true, force = false } = options;
  const key = `${opacityScale}|${includeGlow ? 1 : 0}|${force ? 1 : 0}`;

  const getSnapshot = () => {
    ensureGlassHub();
    let entry = styleSnapshotCache.get(key);
    if (!entry) {
      const normalized = { opacityScale, includeGlow, force };
      const style = getDashboardCardGlassStyle(normalized);
      entry = { options: normalized, style, json: JSON.stringify(style) };
      styleSnapshotCache.set(key, entry);
    }
    return entry.style;
  };

  // Subscribe to shared glass hub; snapshot reference only changes when computed style actually changes
  void glassRevision;
  return useSyncExternalStore(subscribeGlassHub, getSnapshot, getSnapshot);
};
