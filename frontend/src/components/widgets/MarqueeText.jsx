import React, { useRef, useLayoutEffect, useEffect, memo } from 'react';

/**
 * MarqueeText - Zero-thrashing, high-performance marquee text.
 * Measures overflow cleanly and updates CSS custom properties directly on the DOM,
 * avoiding double re-render flashes, layout thrashing, and lag during rapid keyboard navigation or hovering.
 */
export const MarqueeText = memo(({
  text,
  className = "",
  style,
  isActive = false,
  active = false,
  onClick,
  onDoubleClick,
  onContextMenu,
  title
}) => {
  const containerRef = useRef(null);
  const textRef = useRef(null);
  const measuredForTextRef = useRef(null);
  const isCurrentlyActive = Boolean(isActive || active);

  const measure = () => {
    const container = containerRef.current;
    const textEl = textRef.current;
    if (!container || !textEl) return;
    const containerW = container.clientWidth;
    if (containerW <= 0) return;
    const textW = textEl.scrollWidth;
    const isOverflow = textW > containerW + 2;

    if (isOverflow) {
      const dist = textW - containerW;
      const duration = Math.max(2.8, Math.min(9, (dist / 30) + 1.8));
      textEl.style.setProperty('--marquee-scroll', `-${dist + 16}px`);
      textEl.style.setProperty('--marquee-duration', `${duration}s`);
      if (!textEl.classList.contains('is-overflowing')) {
        textEl.classList.add('animate-marquee-on-hover', 'is-overflowing');
        textEl.classList.remove('truncate', 'max-w-full');
      }
    } else {
      textEl.style.removeProperty('--marquee-scroll');
      textEl.style.removeProperty('--marquee-duration');
      if (textEl.classList.contains('is-overflowing')) {
        textEl.classList.remove('animate-marquee-on-hover', 'is-overflowing');
        textEl.classList.add('truncate', 'max-w-full');
      }
    }
    measuredForTextRef.current = text;
  };

  // Reset measurement cache when text changes
  useEffect(() => {
    measuredForTextRef.current = null;
    const textEl = textRef.current;
    if (textEl && textEl.classList.contains('is-overflowing')) {
      textEl.classList.remove('animate-marquee-on-hover', 'is-overflowing');
      textEl.classList.add('truncate', 'max-w-full');
    }
  }, [text]);

  // Only measure on-demand when the item actually becomes active (eliminates N forced reflows & ResizeObservers on dropdown open/type)
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    if (isCurrentlyActive) {
      el.classList.add('is-active');
      if (measuredForTextRef.current !== text) {
        const rafId = requestAnimationFrame(measure);
        return () => cancelAnimationFrame(rafId);
      }
    } else {
      el.classList.remove('is-active');
    }
  }, [isCurrentlyActive, text]);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => {
        if (measuredForTextRef.current !== text) {
          requestAnimationFrame(measure);
        }
      }}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
      title={title !== undefined ? title : text}
      style={style}
      className={`w-full overflow-hidden whitespace-nowrap relative select-none flex items-center leading-normal ${className}`}
    >
      <span
        ref={textRef}
        className={`block whitespace-nowrap leading-normal truncate max-w-full ${
          isCurrentlyActive ? 'is-active' : ''
        }`}
      >
        {text}
      </span>
    </div>
  );
});

export default MarqueeText;



