/**
 * On-demand Theme Stylesheet Loader (Vite ?inline lazy chunks).
 *
 * - Inactive themes are NEVER downloaded, parsed, or kept in <head>.
 * - Switching a theme off removes its <style> tag completely (0 leftover rules).
 * - Once fetched, the CSS string is cached in memory so re-enabling is 0ms sync.
 */

const cssCache = new Map();
const desiredState = new Map();

function mountStyle(id, cssText) {
  if (typeof document === 'undefined') return;
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('style');
    el.id = id;
    el.setAttribute('data-lyang-theme-css', id);
    document.head.appendChild(el);
  }
  if (el.textContent !== cssText) {
    el.textContent = cssText;
  }
}

function unmountStyle(id) {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el) el.remove();
}

function syncThemeStylesheet(id, enabled, loader) {
  desiredState.set(id, Boolean(enabled));
  if (!enabled) {
    unmountStyle(id);
    return;
  }
  const cached = cssCache.get(id);
  if (cached !== undefined) {
    mountStyle(id, cached);
    return;
  }
  loader()
    .then((mod) => {
      const cssText = typeof mod === 'string' ? mod : mod?.default || '';
      cssCache.set(id, cssText);
      if (desiredState.get(id)) {
        mountStyle(id, cssText);
      }
    })
    .catch((err) => {
      console.warn(`[themeCssLoader] Failed to load ${id}:`, err);
    });
}

export function syncGlassThemeCss(enabled) {
  syncThemeStylesheet(
    'lyang-theme-glass-css',
    enabled,
    () => import('../styles/theme-glass.css?inline')
  );
}

export function syncMangaThemeCss(enabled) {
  syncThemeStylesheet(
    'lyang-theme-manga-css',
    enabled,
    () => import('../styles/theme-manga.css?inline')
  );
}
