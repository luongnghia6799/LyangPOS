import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';

const EXCLUDED_CLOSEST_SELECTOR = [
  '.pos-manga-cart-frame',
  '[data-cart-frame="true"]',
  '.no-scrollbar-on-empty',
  '.no-scrollbar',
  '.manga-left-sidebar',
  '[data-flyout="true"]',
  '[role="dialog"]',
  '.lyang-portal-root',
  '.manga-dropdown',
  '.luxury-popover-surface',
  '.dropdown-frosted-glass',
  '#print-template',
  '.typing-practice-root',
  '.manga-screensaver',
].join(', ');

const SCROLLABLE_QUERY = [
  '[class*="overflow-y-auto"]',
  '[class*="overflow-auto"]',
  '[class*="overflow-y-scroll"]',
  '.custom-scrollbar',
].join(', ');

function isExcludedElement(el) {
  if (!el || el === document.body || el === document.documentElement) return true;
  if (!(el instanceof HTMLElement)) return true;
  return Boolean(el.closest(EXCLUDED_CLOSEST_SELECTOR));
}

function isEligibleScrollable(el) {
  if (!(el instanceof HTMLElement)) return false;
  if (isExcludedElement(el)) return false;
  if (el.clientHeight < 220 || el.clientWidth < 240) return false;
  if (el.scrollHeight - el.clientHeight <= 28) return false;
  const ov = window.getComputedStyle(el).overflowY;
  return ov === 'auto' || ov === 'scroll' || ov === 'overlay';
}

function findPrimaryScrollable() {
  const mainRoot = document.getElementById('main-content');
  if (!mainRoot) return null;

  const mainDirect = mainRoot.firstElementChild;
  if (mainDirect instanceof HTMLElement && isEligibleScrollable(mainDirect)) {
    return mainDirect;
  }

  const candidates = mainRoot.querySelectorAll(SCROLLABLE_QUERY);
  let best = null;
  let bestArea = 0;

  for (let i = 0; i < candidates.length; i += 1) {
    const el = candidates[i];
    if (!isEligibleScrollable(el)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    const area = rect.width * rect.height;
    if (area > bestArea) {
      bestArea = area;
      best = el;
    }
  }

  return best;
}

/**
 * Interactive floating Couture Scroll Rail for Theme Luxury (Quiet Luxury).
 * Tracks the active main-page scroll container directly via DOM refs for 60fps
 * zero-rerender scrubbing. Excludes POS/Purchase cart tables, sidebar, modals,
 * dropdowns, and print templates.
 */
const LuxuryScrollRail = () => {
  const location = useLocation();

  const targetRef = useRef(null);
  const trackRef = useRef(null);
  const fillRef = useRef(null);
  const thumbRef = useRef(null);
  const idleTimerRef = useRef(null);
  const rafRef = useRef(0);
  const draggingRef = useRef(false);
  const targetObserverRef = useRef(null);
  const visibleRef = useRef(false);

  const [visible, setVisible] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const bumpActivity = useCallback(() => {
    setIsActive(true);
    clearIdleTimer();
    idleTimerRef.current = setTimeout(() => {
      if (!draggingRef.current) {
        setIsActive(false);
      }
    }, 1100);
  }, [clearIdleTimer]);

  const setVisibleSafe = useCallback((next) => {
    if (visibleRef.current !== next) {
      visibleRef.current = next;
      setVisible(next);
    }
  }, []);

  const syncVisuals = useCallback(() => {
    const el = targetRef.current;
    if (!el || !document.body.contains(el)) {
      setVisibleSafe(false);
      return;
    }

    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    const shouldShow = maxScroll > 28 && !isExcludedElement(el);
    setVisibleSafe(shouldShow);

    if (!shouldShow) return;

    const pct = maxScroll > 0 ? Math.min(1, Math.max(0, el.scrollTop / maxScroll)) : 0;
    const pctStr = `${(pct * 100).toFixed(2)}%`;

    if (fillRef.current) fillRef.current.style.height = pctStr;
    if (thumbRef.current) thumbRef.current.style.top = pctStr;
  }, [setVisibleSafe]);

  const scheduleSync = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      syncVisuals();
    });
  }, [syncVisuals]);

  const attachTarget = useCallback((nextEl) => {
    const prevEl = targetRef.current;
    if (prevEl === nextEl) return;

    if (prevEl) {
      prevEl.removeAttribute('data-luxury-rail-active');
      if (targetObserverRef.current) {
        try {
          targetObserverRef.current.unobserve(prevEl);
        } catch {
          // ignore stale element
        }
      }
    }

    targetRef.current = nextEl;

    if (nextEl) {
      nextEl.setAttribute('data-luxury-rail-active', 'true');
      if (targetObserverRef.current) {
        try {
          targetObserverRef.current.observe(nextEl);
        } catch {
          // ignore observe failure
        }
      }
    }
  }, []);

  const refreshPrimaryTarget = useCallback(() => {
    const current = targetRef.current;
    if (current && document.body.contains(current) && isEligibleScrollable(current)) {
      syncVisuals();
      return;
    }
    const found = findPrimaryScrollable();
    attachTarget(found);
    syncVisuals();
  }, [attachTarget, syncVisuals]);

  const scrubToClientY = useCallback(
    (clientY) => {
      const track = trackRef.current;
      const el = targetRef.current;
      if (!track || !el) return;

      const rect = track.getBoundingClientRect();
      if (rect.height <= 0) return;

      const pct = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      el.scrollTop = pct * maxScroll;
      syncVisuals();
    },
    [syncVisuals]
  );

  // Capture-phase scroll listener + resize + observers
  useEffect(() => {
    const onScroll = (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;
      const mainRoot = document.getElementById('main-content');
      if (!mainRoot || !mainRoot.contains(t)) return;
      if (!isEligibleScrollable(t)) return;

      if (targetRef.current !== t) {
        attachTarget(t);
      }
      scheduleSync();
      bumpActivity();
    };

    const onResize = () => {
      refreshPrimaryTarget();
    };

    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        refreshPrimaryTarget();
      });
      targetObserverRef.current = resizeObserver;
      const mainRoot = document.getElementById('main-content');
      if (mainRoot) resizeObserver.observe(mainRoot);
    }

    let mutationTimer = null;
    let mutationObserver = null;
    const mainRoot = document.getElementById('main-content');
    if (mainRoot && typeof MutationObserver !== 'undefined') {
      mutationObserver = new MutationObserver(() => {
        if (mutationTimer) return;
        mutationTimer = setTimeout(() => {
          mutationTimer = null;
          refreshPrimaryTarget();
        }, 250);
      });
      mutationObserver.observe(mainRoot, { childList: true, subtree: true });
    }

    refreshPrimaryTarget();

    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onResize);
      if (resizeObserver) resizeObserver.disconnect();
      targetObserverRef.current = null;
      if (mutationObserver) mutationObserver.disconnect();
      if (mutationTimer) clearTimeout(mutationTimer);
      clearIdleTimer();
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      if (targetRef.current) {
        targetRef.current.removeAttribute('data-luxury-rail-active');
        targetRef.current = null;
      }
    };
  }, [attachTarget, bumpActivity, clearIdleTimer, refreshPrimaryTarget, scheduleSync]);

  // Re-detect scrollable target on route change (including delayed async loads)
  useEffect(() => {
    attachTarget(findPrimaryScrollable());
    syncVisuals();

    const t1 = setTimeout(() => {
      const next = findPrimaryScrollable();
      attachTarget(next);
      syncVisuals();
    }, 120);

    const t2 = setTimeout(() => {
      const next = findPrimaryScrollable();
      attachTarget(next);
      syncVisuals();
    }, 450);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [location.pathname, attachTarget, syncVisuals]);

  const handleTrackPointerDown = (e) => {
    e.preventDefault();
    draggingRef.current = true;
    setIsDragging(true);
    setIsActive(true);
    clearIdleTimer();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    scrubToClientY(e.clientY);
  };

  const handleTrackPointerMove = (e) => {
    if (!draggingRef.current) return;
    scrubToClientY(e.clientY);
  };

  const endDrag = (e) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore release failure
    }
    bumpActivity();
  };

  const scrollToTop = () => {
    const el = targetRef.current;
    if (!el) return;
    el.scrollTo({ top: 0, behavior: 'smooth' });
    bumpActivity();
  };

  const scrollToBottom = () => {
    const el = targetRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    bumpActivity();
  };

  const railClassName = [
    'luxury-custom-scroll-rail',
    visible ? 'is-visible' : '',
    isActive ? 'is-active' : '',
    isDragging ? 'is-dragging' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <aside
      className={railClassName}
      aria-label="Thanh cuộn tùy chỉnh"
      onMouseEnter={() => {
        clearIdleTimer();
        setIsActive(true);
      }}
      onMouseLeave={() => {
        if (!draggingRef.current) {
          bumpActivity();
        }
      }}
    >
      <button
        type="button"
        className="luxury-scroll-btn"
        onClick={scrollToTop}
        aria-label="Cuộn lên đầu trang"
        title="Đầu trang"
      >
        <svg width="8" height="8" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path
            d="M2.5 7.5L6 4L9.5 7.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <div
        ref={trackRef}
        className="luxury-scroll-track"
        onPointerDown={handleTrackPointerDown}
        onPointerMove={handleTrackPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="luxury-scroll-spine" aria-hidden="true" />
        <div ref={fillRef} className="luxury-scroll-fill" aria-hidden="true" />
        <div ref={thumbRef} className="luxury-scroll-diamond" aria-hidden="true" />
      </div>

      <button
        type="button"
        className="luxury-scroll-btn"
        onClick={scrollToBottom}
        aria-label="Cuộn xuống cuối trang"
        title="Cuối trang"
      >
        <svg width="8" height="8" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path
            d="M2.5 4.5L6 8L9.5 4.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </aside>
  );
};

export default LuxuryScrollRail;
