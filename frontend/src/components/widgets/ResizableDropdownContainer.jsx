import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { motion as x } from "framer-motion";
import { Sliders, RotateCcw } from "lucide-react";

/**
 * ResizableDropdownContainer
 * - Auto-animates height smoothly when search results change (Raycast / Spotlight style)
 * - Allows dragging bottom edge, right edge, or corner to resize width & height
 * - Remembers user's custom size preference in localStorage
 * - Double-click or button to reset to default
 */
function ResizableDropdownContainer({
  id,
  storageKey = "pos_product_dropdown_size",
  coords, // { top, left, width } for fixed position, or null for absolute
  defaultWidth = 720,
  defaultMaxHeight = 480,
  className = "",
  style = {},
  scrollRef, // ref attached to scrollable list element for arrow navigation
  children,
  itemCount = 0,
  dropdownKey = "resizable-dropdown",
}) {
  // Load saved dimensions
  const [customSize, setCustomSize] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          width: typeof parsed.width === "number" ? parsed.width : defaultWidth,
          maxHeight: typeof parsed.maxHeight === "number" ? parsed.maxHeight : defaultMaxHeight,
        };
      }
    } catch {
      // fallback
    }
    return {
      width: defaultWidth,
      maxHeight: defaultMaxHeight,
    };
  });

  const [isDragging, setIsDragging] = useState(false);
  const [dragDirection, setDragDirection] = useState(null);

  // Compute effective width constrained to screen bounds
  const getEffectiveWidth = useCallback(() => {
    const screenMaxW =
      typeof window !== "undefined"
        ? Math.max(window.innerWidth - (coords?.left || 0) - 12, 200)
        : 1920;
    const requestedW = customSize.width || defaultWidth;
    return Math.min(Math.max(requestedW, 200), screenMaxW);
  }, [coords?.left, customSize.width, defaultWidth]);

  // Handle Drag to Resize
  const startDrag = useCallback(
    (e, direction) => {
      e.preventDefault();
      e.stopPropagation();

      const startX = e.clientX;
      const startY = e.clientY;
      const initialW = getEffectiveWidth();
      const initialH = customSize.maxHeight;

      setIsDragging(true);
      setDragDirection(direction);

      document.body.style.userSelect = "none";
      if (direction === "both") document.body.style.cursor = "nwse-resize";
      else if (direction === "height") document.body.style.cursor = "ns-resize";
      else if (direction === "width") document.body.style.cursor = "ew-resize";

      let latestW = initialW;
      let latestH = initialH;

      const onPointerMove = (ev) => {
        ev.preventDefault();
        const deltaX = ev.clientX - startX;
        const deltaY = ev.clientY - startY;

        if (direction === "both" || direction === "width") {
          const minW = 200; // Tự do co nhỏ từ 200px
          const maxW = Math.max(window.innerWidth - (coords?.left || 0) - 12, 260);
          latestW = Math.min(Math.max(initialW + deltaX, minW), maxW);
        }

        if (direction === "both" || direction === "height") {
          const minH = 100; // Tự do co nhỏ từ 100px
          const maxH = Math.max(window.innerHeight - (coords?.top || 0) - 20, 140);
          latestH = Math.min(Math.max(initialH + deltaY, minH), maxH);
        }

        setCustomSize({
          width: Math.round(latestW),
          maxHeight: Math.round(latestH),
        });
      };

      const onPointerUp = () => {
        setIsDragging(false);
        setDragDirection(null);
        document.body.style.userSelect = "";
        document.body.style.cursor = "";
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);

        try {
          localStorage.setItem(
            storageKey,
            JSON.stringify({
              width: Math.round(latestW),
              maxHeight: Math.round(latestH),
            })
          );
        } catch (err) {
          console.warn("Could not save dropdown size preference", err);
        }
      };

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
    },
    [coords?.left, coords?.top, customSize.maxHeight, getEffectiveWidth, storageKey]
  );

  // Reset to default dimensions
  const resetSize = useCallback(
    (type = "both") => {
      setCustomSize((prev) => {
        const next = {
          width: type === "height" ? prev.width : defaultWidth,
          maxHeight: type === "width" ? prev.maxHeight : defaultMaxHeight,
        };
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [defaultWidth, defaultMaxHeight, storageKey]
  );

  const effectiveWidth = getEffectiveWidth();
  const isCustomized =
    customSize.width !== defaultWidth || customSize.maxHeight !== defaultMaxHeight;

  const isFixed = Boolean(coords);

  return (
    <x.div
      id={id}
      initial={{ opacity: 0, y: -14 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
      }}
      exit={{
        opacity: 0,
        y: -10,
        transition: { duration: 0.13, ease: [0.4, 0, 1, 1] },
      }}
      className={`${
        isFixed ? "fixed" : "absolute top-full left-0 mt-2"
      } !z-[400000] !overflow-visible flex flex-col transform-gpu`}
      style={{
        ...(isFixed
          ? {
              top: coords.top,
              left: coords.left,
            }
          : {}),
        width: effectiveWidth,
        transformOrigin: "top center",
        willChange: "transform, opacity",
        backfaceVisibility: "hidden",
        ...style,
      }}
    >
      {/* Main card body with frosted-glass, rounded-2xl, and overflow-hidden */}
      <div className={`manga-dropdown w-full flex-1 frosted-glass rounded-2xl overflow-hidden flex flex-col border border-black/10 dark:border-white/10 shadow-2xl relative ${className || ""}`}>
        {/* Right Edge Resize Handle */}
        <div
          onPointerDown={(e) => startDrag(e, "width")}
          onDoubleClick={() => resetSize("width")}
          className="absolute top-0 right-0 w-3 h-full cursor-ew-resize hover:bg-primary/15 transition-colors z-30 flex items-center justify-center group/sidehandle"
          title="Kéo mép phải để đổi chiều rộng (Nhấp đúp để đặt lại)"
        >
          <div className="w-0.5 h-8 rounded-full bg-slate-300/40 dark:bg-slate-700/40 group-hover/sidehandle:bg-primary group-hover/sidehandle:scale-y-125 transition-all" />
        </div>

        {/* Scrollable list container - inset padding for floating Spotlight rows */}
        <div
          ref={scrollRef}
          className="overflow-y-auto overscroll-contain no-scrollbar flex-1 p-1.5 space-y-0.5"
          style={{
            maxHeight: customSize.maxHeight,
            contain: "layout style",
          }}
        >
          {children}
        </div>

        {/* Sleek Theme-Aware Footer Bar with Keyboard Hints & Resize Handles */}
        <div className="pos-search-footer relative shrink-0 h-7 bg-primary/[0.03] dark:bg-white/[0.025] border-t border-primary/10 dark:border-white/10 flex items-center justify-between px-3 select-none">
          {/* Left: Keyboard hints + reset button when customized */}
          <div className="flex items-center gap-2 text-[9.5px] font-bold text-slate-400 dark:text-slate-500">
            <span className="hidden sm:inline-flex items-center gap-1">
              <kbd className="pos-search-kbd px-1 py-0.2 rounded bg-primary/[0.08] dark:bg-white/10 text-primary dark:text-emerald-300 font-mono text-[8.5px] font-black">↑↓</kbd>
              <span>Chọn</span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1">
              <kbd className="pos-search-kbd px-1 py-0.2 rounded bg-primary/[0.08] dark:bg-white/10 text-primary dark:text-emerald-300 font-mono text-[8.5px] font-black">↵</kbd>
              <span>Thêm</span>
            </span>
            {isCustomized && (
              <button
                onClick={() => resetSize("both")}
                type="button"
                className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-primary dark:text-emerald-400 hover:opacity-75 transition-all cursor-pointer bg-transparent border-0 p-0 shadow-none ml-1"
                title="Đặt lại kích thước mặc định"
              >
                <RotateCcw size={9} strokeWidth={2.5} />
                <span>Đặt lại</span>
              </button>
            )}
          </div>

          {/* Center: bottom handle pill for height resize */}
          <div
            onPointerDown={(e) => startDrag(e, "height")}
            onDoubleClick={() => resetSize("height")}
            className="group/handle py-1.5 px-6 cursor-ns-resize flex items-center justify-center"
            title="Kéo để chỉnh chiều cao (Nhấp đúp để đặt lại)"
          >
            <div className="w-9 h-1 rounded-full bg-primary/20 dark:bg-white/20 group-hover/handle:bg-primary dark:group-hover/handle:bg-emerald-400 group-hover/handle:scale-x-110 transition-all" />
          </div>

          {/* Right: Item count + Corner diagonal grip */}
          <div className="flex items-center gap-2">
            {itemCount > 0 && (
              <span className="text-[9.5px] font-extrabold text-slate-400 dark:text-slate-500 tabular-nums">
                {itemCount} kết quả
              </span>
            )}
            <div
              onPointerDown={(e) => startDrag(e, "both")}
              onDoubleClick={() => resetSize("both")}
              className="group/corner -mr-1 p-1 cursor-nwse-resize text-slate-400 dark:text-slate-500 hover:text-primary dark:hover:text-emerald-400 transition-colors flex items-center justify-center"
              title="Kéo góc để chỉnh rộng + cao (Nhấp đúp để đặt lại)"
            >
              <svg
                width="11"
                height="11"
                viewBox="0 0 12 12"
                fill="none"
                className="opacity-65 group-hover/corner:opacity-100 group-hover/corner:scale-110 transition-all"
              >
                <path
                  d="M10 2L2 10M10 6L6 10M10 10L10 10.01"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Dimension Badge while dragging */}
      {isDragging && (
        <div className="absolute top-3 right-4 z-40 pointer-events-none flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/85 dark:bg-black/95 text-white font-mono text-xs font-black shadow-2xl border border-white/20 backdrop-blur-md animate-in fade-in zoom-in-95 duration-100 select-none">
          <Sliders size={12} className="text-primary" />
          <span>
            {Math.round(effectiveWidth)} × {Math.round(customSize.maxHeight)} px
          </span>
        </div>
      )}
    </x.div>
  );
}

export default React.memo(ResizableDropdownContainer);
