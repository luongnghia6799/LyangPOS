import React, { useEffect, useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import { getLucideIconComponent } from '../../lib/iconConfig';
import { preloadIconNode } from '../../lib/customIcon';
import { getMangaTheme } from '../../lib/sakugaVfx';
import { getLuxuryTheme } from '../../utils/cardGlassStyle';

const hexToRgba = (hex, alpha = 1) => {
  if (!hex || typeof hex !== 'string') return `rgba(16, 185, 129, ${alpha})`;
  let c = hex.trim().replace('#', '');
  if (c.length === 3) {
    c = c.split('').map(x => x + x).join('');
  }
  if (c.length !== 6) return `rgba(16, 185, 129, ${alpha})`;
  const num = parseInt(c, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const CustomCursor = () => {
  const [isHovering, setIsHovering] = useState(false);
  const [isHoveringColor, setIsHoveringColor] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [isMangaTheme, setIsMangaTheme] = useState(() => getMangaTheme());
  const [isLuxuryTheme, setIsLuxuryTheme] = useState(() => getLuxuryTheme());
  const [isMobile, setIsMobile] = useState(false);
  const [gpuDisabled, setGpuDisabled] = useState(() => {
    return localStorage.getItem("pos_gpu_disabled") === "true";
  });
  const [cursorDisabled, setCursorDisabled] = useState(() => {
    return localStorage.getItem("pos_cursor_disabled") === "true";
  });
  const [cursorColor, setCursorColor] = useState(() => {
    return localStorage.getItem("pos_cursor_color") || "#10b981";
  });
  const [cursorIcon, setCursorIcon] = useState(() => {
    return localStorage.getItem("pos_cursor_icon") || "";
  });
  const [cursorIconSize, setCursorIconSize] = useState(() => {
    return parseInt(localStorage.getItem("pos_cursor_icon_size") || "24", 10);
  });
  const [cursorRingDisabled, setCursorRingDisabled] = useState(() => {
    return localStorage.getItem("pos_cursor_ring_disabled") === "true";
  });
  const [cursorGlowDisabled, setCursorGlowDisabled] = useState(() => {
    return localStorage.getItem("pos_cursor_glow_disabled") === "true";
  });

  const isVisibleRef = useRef(false);
  const isHoveringRef = useRef(false);
  const isHoveringColorRef = useRef(false);
  const lastTargetRef = useRef(null);

  // Settings listener
  useEffect(() => {
    const checkSettings = () => {
      setGpuDisabled(localStorage.getItem("pos_gpu_disabled") === "true");
      setCursorDisabled(localStorage.getItem("pos_cursor_disabled") === "true");
      setCursorColor(localStorage.getItem("pos_cursor_color") || "#10b981");
      setCursorIcon(localStorage.getItem("pos_cursor_icon") || "");
      setCursorIconSize(parseInt(localStorage.getItem("pos_cursor_icon_size") || "24", 10));
      setCursorRingDisabled(localStorage.getItem("pos_cursor_ring_disabled") === "true");
      setCursorGlowDisabled(localStorage.getItem("pos_cursor_glow_disabled") === "true");
    };
    const checkMangaTheme = () => {
      setIsMangaTheme(getMangaTheme());
    };
    const checkLuxuryTheme = () => {
      setIsLuxuryTheme(getLuxuryTheme());
    };
    window.addEventListener("manga_theme_changed", checkMangaTheme);
    window.addEventListener("luxury_theme_changed", checkLuxuryTheme);
    window.addEventListener("gpu_state_changed", checkSettings);
    window.addEventListener("liteThemeChange", checkSettings);
    window.addEventListener("storage", checkSettings);
    window.addEventListener("cursor_color_changed", checkSettings);
    window.addEventListener("cursor_icon_changed", checkSettings);
    window.addEventListener("cursor_ring_changed", checkSettings);
    window.addEventListener("cursor_glow_changed", checkSettings);
    return () => {
      window.removeEventListener("manga_theme_changed", checkMangaTheme);
      window.removeEventListener("luxury_theme_changed", checkLuxuryTheme);
      window.removeEventListener("gpu_state_changed", checkSettings);
      window.removeEventListener("liteThemeChange", checkSettings);
      window.removeEventListener("storage", checkSettings);
      window.removeEventListener("cursor_color_changed", checkSettings);
      window.removeEventListener("cursor_icon_changed", checkSettings);
      window.removeEventListener("cursor_ring_changed", checkSettings);
      window.removeEventListener("cursor_glow_changed", checkSettings);
    };
  }, []);

  // Motion values for smooth 144Hz tracking without React re-renders
  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  // Spring configuration for follower ring (critically damped: zero overshoot, zero jitter)
  const springConfig = { damping: 36, stiffness: 380, mass: 0.2 };
  const followerX = useSpring(mouseX, springConfig);
  const followerY = useSpring(mouseY, springConfig);

  const IconComponent = useMemo(() => {
    return cursorIcon ? getLucideIconComponent(cursorIcon) : null;
  }, [cursorIcon]);

  useEffect(() => {
    if (cursorIcon) {
      preloadIconNode(cursorIcon);
    }
  }, [cursorIcon]);

  // Mobile detection
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 1024);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const [routeStr, setRouteStr] = useState(() =>
    typeof window !== 'undefined' ? `${window.location.pathname}${window.location.hash}` : ''
  );

  useEffect(() => {
    const syncRoute = () => setRouteStr(`${window.location.pathname}${window.location.hash}`);
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const isLite = routeStr.includes('lite');
  const isPosOrPurchaseRoute = /\/(pos|purchase)(-lite)?(\/|$|\?)/i.test(routeStr);
  const shouldDisable = isMobile || gpuDisabled || cursorDisabled || isLite || isPosOrPurchaseRoute;

  // Toggle global class on <html> ONCE per setting change (prevents flickering native cursor)
  useEffect(() => {
    if (!shouldDisable) {
      document.documentElement.classList.add('custom-cursor-active');
    } else {
      document.documentElement.classList.remove('custom-cursor-active');
    }

    return () => {
      document.documentElement.classList.remove('custom-cursor-active');
    };
  }, [shouldDisable]);

  // Mouse movement & hover listener (strictly skipped when disabled -> 0% CPU/GPU)
  useEffect(() => {
    if (shouldDisable) return;

    const handleMouseMove = (e) => {
      if (!isVisibleRef.current) {
        isVisibleRef.current = true;
        setIsVisible(true);
      }
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
    };

    const handleMouseLeave = () => {
      if (isVisibleRef.current) {
        isVisibleRef.current = false;
        setIsVisible(false);
      }
    };

    const handleMouseEnter = () => {
      if (!isVisibleRef.current) {
        isVisibleRef.current = true;
        setIsVisible(true);
      }
    };

    const handleOver = (e) => {
      const target = e.target;
      if (!target || !(target instanceof HTMLElement) || target === lastTargetRef.current) return;
      lastTargetRef.current = target;

      const isClickable = Boolean(
        target.tagName === 'BUTTON' ||
        target.tagName === 'A' ||
        target.tagName === 'INPUT' ||
        target.tagName === 'SELECT' ||
        target.tagName === 'TEXTAREA' ||
        target.getAttribute('role') === 'button' ||
        target.classList.contains('cursor-pointer') ||
        target.closest('button, a, .cursor-pointer, [role="button"]')
      );

      const isColorTarget = Boolean(
        target.type === 'color' ||
        target.closest('input[type="color"], .color-swatch, [data-color-picker], [data-color], .cursor-color-btn') ||
        ((target.getAttribute('title') || target.getAttribute('data-native-title'))?.startsWith('#') ?? false)
      );

      if (isClickable !== isHoveringRef.current) {
        isHoveringRef.current = isClickable;
        setIsHovering(isClickable);
      }
      if (isColorTarget !== isHoveringColorRef.current) {
        isHoveringColorRef.current = isColorTarget;
        setIsHoveringColor(isColorTarget);
      }
    };

    const handleMouseDown = () => setIsPressed(true);
    const handleMouseUp = () => setIsPressed(false);

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseleave', handleMouseLeave, { passive: true });
    window.addEventListener('mouseenter', handleMouseEnter, { passive: true });
    window.addEventListener('mouseover', handleOver, { passive: true });
    window.addEventListener('mousedown', handleMouseDown, { passive: true });
    window.addEventListener('mouseup', handleMouseUp, { passive: true });

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
      window.removeEventListener('mouseenter', handleMouseEnter);
      window.removeEventListener('mouseover', handleOver);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [shouldDisable, mouseX, mouseY]);

  if (shouldDisable) return null;

  const followerBorderColor = isHovering ? hexToRgba(cursorColor, 0.75) : hexToRgba(cursorColor, 0.45);
  const followerShadow = isHovering
    ? `0 0 14px ${hexToRgba(cursorColor, 0.35)}`
    : `0 0 8px ${hexToRgba(cursorColor, 0.2)}`;

  if (typeof document === 'undefined' || !document.body) return null;

  const halfIcon = cursorIconSize / 2;

  return createPortal(
    <>
      {/* Follower Ring — Pure GPU translate3d (NO left/top layout thrash!) */}
      {!cursorRingDisabled && (
        <motion.div
          className={isMangaTheme
            ? "cursor-follower manga-cursor-ring fixed top-0 left-0 pointer-events-none select-none will-change-transform"
            : isLuxuryTheme
              ? "cursor-follower luxury-cursor-ring fixed top-0 left-0 pointer-events-none select-none will-change-transform flex items-center justify-center"
              : "cursor-follower fixed top-0 left-0 pointer-events-none select-none will-change-transform"
          }
          style={isMangaTheme ? {
            top: 0,
            left: 0,
            x: followerX,
            y: followerY,
            marginLeft: -17,
            marginTop: -17,
            borderStyle: 'dashed',
            borderWidth: '2px',
            boxShadow: 'none',
            zIndex: 2147483646,
            opacity: isVisible ? (isHoveringColor ? 0 : 0.78) : 0,
          } : isLuxuryTheme ? {
            top: 0,
            left: 0,
            x: followerX,
            y: followerY,
            marginLeft: -17,
            marginTop: -17,
            borderColor: isHovering ? 'rgba(222, 194, 146, 0.95)' : 'rgba(197, 162, 103, 0.78)',
            backgroundColor: isHovering ? 'rgba(222, 194, 146, 0.12)' : 'transparent',
            boxShadow: (cursorGlowDisabled || isHoveringColor)
              ? 'none'
              : (isHovering ? '0 0 22px rgba(222, 194, 146, 0.28)' : '0 0 14px rgba(197, 162, 103, 0.16)'),
            zIndex: 2147483646,
            opacity: isVisible ? (isHoveringColor ? 0 : 0.92) : 0,
          } : {
            top: 0,
            left: 0,
            x: followerX,
            y: followerY,
            marginLeft: -17,
            marginTop: -17,
            borderColor: followerBorderColor,
            boxShadow: (cursorGlowDisabled || isHoveringColor) ? 'none' : followerShadow,
            zIndex: 2147483646,
            opacity: isVisible ? (isHoveringColor ? 0 : 0.8) : 0,
          }}
          animate={isMangaTheme ? {
            scale: isHoveringColor ? 0 : (isHovering ? 1.45 : 1),
            rotate: isHovering ? 45 : 0,
          } : isLuxuryTheme ? {
            scale: isHoveringColor ? 0 : (isPressed ? 0.82 : (isHovering ? 1.48 : 1)),
            rotate: isHovering ? 18 : 0,
          } : {
            scale: isHoveringColor ? 0 : (isHovering ? 1.55 : 1),
          }}
          transition={{ type: "spring", stiffness: 360, damping: 28 }}
        >
          {isLuxuryTheme && isHovering && !isHoveringColor && (
            <span
              className="w-[74%] h-[74%] rounded-full border border-dashed border-[#dec292]/60 pointer-events-none"
            />
          )}
        </motion.div>
      )}

      {/* Core: Custom Icon, Cel-Shaded Anime Pointer (when Manga enabled), or Default Dot */}
      {IconComponent ? (
        <motion.div
          className="cursor-icon fixed top-0 left-0 pointer-events-none flex items-center justify-center select-none will-change-transform"
          style={{
            top: 0,
            left: 0,
            x: mouseX,
            y: mouseY,
            marginLeft: -halfIcon,
            marginTop: -halfIcon,
            width: cursorIconSize,
            height: cursorIconSize,
            color: cursorColor,
            zIndex: 2147483647,
            opacity: isVisible ? 1 : 0,
            filter: cursorGlowDisabled
              ? 'none'
              : `drop-shadow(0 0 4px ${hexToRgba(cursorColor, 0.65)})`,
          }}
          animate={{
            scale: isHovering ? 1.25 : 1,
            rotate: isHovering ? 8 : 0,
          }}
          transition={{ type: "spring", stiffness: 450, damping: 24 }}
        >
          <IconComponent size={cursorIconSize} strokeWidth={2.4} color={cursorColor} stroke={cursorColor} className="shrink-0" />
        </motion.div>
      ) : isMangaTheme ? (
        <motion.div
          className="manga-cursor-pointer fixed top-0 left-0 pointer-events-none select-none will-change-transform"
          style={{
            top: 0,
            left: 0,
            x: mouseX,
            y: mouseY,
            marginLeft: -2,
            marginTop: -2,
            width: 28,
            height: 28,
            zIndex: 2147483647,
            opacity: isVisible ? 1 : 0,
            transformOrigin: '2px 2px',
          }}
          animate={{
            scale: isPressed ? 0.84 : (isHovering ? 1.15 : 1),
            rotate: isHovering ? -6 : 0,
          }}
          transition={{ type: "spring", stiffness: 520, damping: 24 }}
        >
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path
              d="M5 4.5L25.5 14.2L16.2 17.2L12.8 26.5L5 4.5Z"
              fill="#111111"
            />
            <path
              d="M3 2.5L23.5 12.2L14.2 15.2L10.8 24.5L3 2.5Z"
              fill={isHovering ? "#10b981" : "#facc15"}
              stroke="#111111"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M6.2 6.2L11.4 12.1L8.9 14.3L6.2 6.2Z"
              fill="#ffffff"
              opacity="0.88"
            />
            {isHovering && (
              <path
                d="M22.5 2.5L23.6 5.2L26.2 6.2L23.6 7.2L22.5 9.8L21.5 7.2L18.8 6.2L21.5 5.2L22.5 2.5Z"
                fill="#facc15"
                stroke="#111111"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            )}
          </svg>
        </motion.div>
      ) : isLuxuryTheme ? (
        <motion.div
          className="cursor-dot luxury-cursor-dot fixed top-0 left-0 pointer-events-none flex items-center justify-center rounded-full select-none will-change-transform"
          style={{
            top: 0,
            left: 0,
            x: mouseX,
            y: mouseY,
            marginLeft: -4,
            marginTop: -4,
            width: 8,
            height: 8,
            backgroundColor: '#dec292',
            border: '1px solid rgba(20, 25, 21, 0.45)',
            boxShadow: (cursorGlowDisabled || isHoveringColor)
              ? 'none'
              : '0 0 10px rgba(222, 194, 146, 0.85)',
            zIndex: 2147483647,
            opacity: isVisible ? 1 : 0,
          }}
          animate={{
            scale: isPressed ? 0.8 : (isHovering ? 0.72 : 1),
          }}
          transition={{ type: "spring", stiffness: 450, damping: 24 }}
        />
      ) : (
        <motion.div
          className="cursor-dot fixed top-0 left-0 pointer-events-none flex items-center justify-center rounded-full select-none will-change-transform"
          style={{
            top: 0,
            left: 0,
            x: mouseX,
            y: mouseY,
            marginLeft: -4,
            marginTop: -4,
            width: 8,
            height: 8,
            backgroundColor: cursorColor,
            boxShadow: (cursorGlowDisabled || isHoveringColor)
              ? 'none'
              : `0 0 10px ${hexToRgba(cursorColor, 0.75)}`,
            zIndex: 2147483647,
            opacity: isVisible ? 1 : 0,
          }}
          animate={{
            scale: isHovering ? 1.55 : 1,
          }}
          transition={{ type: "spring", stiffness: 450, damping: 24 }}
        />
      )}
    </>,
    document.body
  );
};

export default CustomCursor;

