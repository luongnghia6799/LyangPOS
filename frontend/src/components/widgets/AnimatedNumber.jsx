import React, { useEffect, useRef, useState } from "react";
import { formatNumber } from "@/lib/utils";

/**
 * Smooth 60fps rolling number counter for POS totals & debt metrics.
 * Retargets seamlessly from mid-flight values during rapid barcode scans.
 */
const AnimatedNumber = React.memo(function AnimatedNumber({
  value = 0,
  duration = 260,
  formatter = (n) => formatNumber(Math.round(n)),
  className = "",
}) {
  const numericTarget = Number(value) || 0;
  const [displayValue, setDisplayValue] = useState(numericTarget);
  const [pulseDir, setPulseDir] = useState(0); // 1 = up, -1 = down, 0 = idle

  const currentValRef = useRef(numericTarget);
  const rafRef = useRef(null);
  const pulseTimerRef = useRef(null);

  useEffect(() => {
    const startVal = currentValRef.current;
    const diff = numericTarget - startVal;

    if (Math.abs(diff) < 0.5) {
      currentValRef.current = numericTarget;
      setDisplayValue(numericTarget);
      return;
    }

    // Subtle directional pop
    setPulseDir(diff > 0 ? 1 : -1);
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = setTimeout(() => setPulseDir(0), 180);

    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const startTime = performance.now();
    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Ease-out expo: fast snappy start, silky settle
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const nextVal = startVal + diff * eased;

      currentValRef.current = nextVal;
      setDisplayValue(nextVal);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        currentValRef.current = numericTarget;
        setDisplayValue(numericTarget);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, [numericTarget, duration]);

  return (
    <span
      className={className}
      style={{
        display: "inline-block",
        transition: "transform 160ms cubic-bezier(0.22, 1, 0.36, 1)",
        transform:
          pulseDir === 1
            ? "translateY(-1.5px) scale(1.03)"
            : pulseDir === -1
              ? "translateY(1.5px) scale(0.985)"
              : "translateY(0) scale(1)",
      }}
    >
      {formatter(displayValue)}
    </span>
  );
});

export default AnimatedNumber;
