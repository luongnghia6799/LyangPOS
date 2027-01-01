import React, { useEffect, useRef, useState } from "react";
import { formatNumber } from "@/lib/utils";

/**
 * Smooth 60fps rolling number counter for POS totals & debt metrics.
 * Retargets seamlessly from mid-flight values during rapid barcode scans.
 */
const AnimatedNumber = React.memo(function AnimatedNumber({
  value = 0,
  duration = 140,
  formatter = (n) => formatNumber(Math.round(n)),
  className = "",
}) {
  const numericTarget = Number(value) || 0;
  const [displayValue, setDisplayValue] = useState(numericTarget);

  const currentValRef = useRef(numericTarget);
  const rafRef = useRef(null);

  useEffect(() => {
    const startVal = currentValRef.current;
    const diff = numericTarget - startVal;

    if (Math.abs(diff) < 0.5) {
      currentValRef.current = numericTarget;
      setDisplayValue(numericTarget);
      return;
    }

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
    };
  }, [numericTarget, duration]);

  const targetFormatted = formatter(numericTarget);

  return (
    <span
      className={className}
      style={{
        display: "inline-grid",
        verticalAlign: "baseline",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <span
        aria-hidden="true"
        style={{ gridArea: "1 / 1", visibility: "hidden", pointerEvents: "none" }}
      >
        {targetFormatted}
      </span>
      <span style={{ gridArea: "1 / 1", textAlign: "right" }}>
        {formatter(displayValue)}
      </span>
    </span>
  );
});

export default AnimatedNumber;
