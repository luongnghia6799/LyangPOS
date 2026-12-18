import React, { useEffect, useRef } from 'react';
import { sakugaVfx, isSakugaActive } from '../../lib/sakugaVfx';

const SWITCH_SELECTOR = '.manga-switch-track, .w-9.h-5.rounded-full, .w-10.h-5.rounded-full, .w-10.h-6.rounded-full, .w-11.h-6.rounded-full, [role="switch"]';

/**
 * Single full-viewport shared Canvas overlay for Sakuga VFX (Anime/Manga theme).
 * Pointer-events: none; 0% idle GPU because RAF stops when no particles are active.
 * Also provides capture-phase click delegation for <sakuga-toggle> smear+splash & sidebar bursts.
 */
export default function SakugaVFXLayer() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    sakugaVfx.attachCanvas(canvas);

    const handleResize = () => sakugaVfx.resize();
    window.addEventListener('resize', handleResize);

    const handleDocumentClick = (e) => {
      if (!isSakugaActive()) return;
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;

      // 1. Toggle switch (<sakuga-toggle> smear + splash physics)
      const directTrack = target.closest(SWITCH_SELECTOR);
      const enclosingTrigger = target.closest('button, [role="switch"], label');
      const track = directTrack || enclosingTrigger?.querySelector?.(SWITCH_SELECTOR);

      if (track) {
        requestAnimationFrame(() => {
          const cls = typeof track.className === 'string' ? track.className : '';
          const isNowOn =
            cls.includes('justify-end') ||
            cls.includes('bg-emerald') ||
            cls.includes('bg-primary') ||
            track.getAttribute('aria-checked') === 'true';

          track.classList.remove('sakuga-switch-smear-on', 'sakuga-switch-smear-off');
          void track.offsetWidth;
          track.classList.add(isNowOn ? 'sakuga-switch-smear-on' : 'sakuga-switch-smear-off');

          setTimeout(() => {
            track.classList.remove('sakuga-switch-smear-on', 'sakuga-switch-smear-off');
          }, 380);

          const rect = track.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            sakugaVfx.smearSplash(
              rect.left + rect.width * 0.5,
              rect.top + rect.height * 0.5,
              isNowOn ? 1 : -1,
              isNowOn ? 'BẬT!' : 'TẮT!'
            );
          }
        });
        return;
      }

      // 2. Left sidebar nav & utility cluster click burst
      const sidebarItem = target.closest('.manga-left-sidebar .overflow-y-auto a, .manga-left-sidebar .overflow-y-auto button, .manga-sidebar-cluster button');
      if (sidebarItem) {
        const rect = sidebarItem.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          sakugaVfx.smokePuff(
            rect.left + rect.width * 0.5,
            rect.top + rect.height * 0.5,
            '',
            { accent: '#facc15' }
          );
        }
        return;
      }

      // 2b. Global Sakuga "!" impact burst on any button click
      const anyBtn = target.closest('button:not(:disabled)');
      if (anyBtn) {
        const rect = anyBtn.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          sakugaVfx.smokePuff(
            rect.left + rect.width * 0.5,
            rect.top + rect.height * 0.5,
            '',
            { accent: '#facc15', scale: 0.45, count: 3 }
          );
        }
      }
    };

    document.addEventListener('click', handleDocumentClick, true);

    // 3. Global <sakuga-slider> smoke puffs on range drag & crescent release
    const sliderTrackState = new WeakMap();
    let activeSliderEl = null;

    const computeThumbCoords = (el) => {
      const rect = el.getBoundingClientRect();
      const min = Number(el.min || 0);
      const max = Number(el.max || 100);
      const val = Number(el.value || 0);
      const ratio = max > min ? Math.max(0, Math.min(1, (val - min) / (max - min))) : 0;
      const pad = 10;
      const usableW = Math.max(1, rect.width - pad * 2);
      const thumbX = rect.left + pad + ratio * usableW;
      const thumbY = rect.top + rect.height * 0.5;
      return { thumbX, thumbY, ratio };
    };

    const handleSliderInput = (e) => {
      if (!isSakugaActive()) return;
      const el = e.target;
      if (!el || el.tagName !== 'INPUT' || el.type !== 'range') return;

      const now = performance.now();
      const { thumbX, thumbY } = computeThumbCoords(el);
      const prev = sliderTrackState.get(el) || { lastX: thumbX, lastTime: 0, lastDir: 1, lastPuffAt: 0 };
      const dx = thumbX - prev.lastX;
      const dir = Math.abs(dx) > 0.5 ? Math.sign(dx) : prev.lastDir;

      activeSliderEl = el;
      sliderTrackState.set(el, {
        lastX: thumbX,
        lastTime: now,
        lastDir: dir,
        lastPuffAt: now - prev.lastPuffAt >= 38 ? now : prev.lastPuffAt,
      });

      if (now - prev.lastPuffAt >= 38) {
        sakugaVfx.sliderTrailPuff(thumbX, thumbY, dx);
      }
    };

    const handleSliderRelease = (e) => {
      if (!activeSliderEl) return;
      const el = activeSliderEl;
      activeSliderEl = null;
      if (!isSakugaActive() || !el.isConnected) return;
      const state = sliderTrackState.get(el);
      const { thumbX, thumbY } = computeThumbCoords(el);
      sakugaVfx.sliderReleaseCrescent(thumbX, thumbY, state?.lastDir || 1);
    };

    document.addEventListener('input', handleSliderInput, true);
    window.addEventListener('pointerup', handleSliderRelease, true);
    window.addEventListener('touchend', handleSliderRelease, true);

    // 4. Global anime typing puffs on text/number inputs & textareas
    let lastTypePuffAt = 0;
    const handleTypingInput = (e) => {
      const target = e.target;
      if (!target || !(target instanceof HTMLElement)) return;
      const isTextInput =
        (target.tagName === 'INPUT' &&
          !['range', 'checkbox', 'radio', 'hidden', 'file', 'color'].includes(target.type)) ||
        target.tagName === 'TEXTAREA';
      if (!isTextInput) return;

      const now = performance.now();
      if (now - lastTypePuffAt < 45) return;
      lastTypePuffAt = now;

      const rect = target.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const charLen = (target.value || '').length;
      const x = rect.left + Math.min(Math.max(18, 16 + charLen * 7.5), rect.width - 14);
      const y = rect.top + rect.height * 0.5;
      sakugaVfx.smokePuff(x, y, '', { accent: '#facc15', scale: 0.5, count: 3 });
    };

    document.addEventListener('input', handleTypingInput, true);

    return () => {
      document.removeEventListener('click', handleDocumentClick, true);
      document.removeEventListener('input', handleSliderInput, true);
      document.removeEventListener('input', handleTypingInput, true);
      window.removeEventListener('pointerup', handleSliderRelease, true);
      window.removeEventListener('touchend', handleSliderRelease, true);
      window.removeEventListener('resize', handleResize);
      sakugaVfx.attachCanvas(null);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ display: 'none' }}
      className="sakuga-vfx-canvas fixed inset-0 w-screen h-screen pointer-events-none z-[99999] print:hidden no-print"
    />
  );
}

