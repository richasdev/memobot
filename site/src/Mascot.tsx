import { useEffect, useRef } from "react";
import { animate } from "animejs";

/** Memo, o mascote do app, no mesmo traço do ícone. `blink` pisca de vez em quando. */
export function Mascot({ size = 22, blink = false, stroke = 1.6 }: { size?: number; blink?: boolean; stroke?: number }) {
  const eyes = useRef<SVGGElement>(null);
  useEffect(() => {
    if (!blink || !eyes.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a = animate(eyes.current, { scaleY: [1, 0.1, 1], duration: 260, ease: "inOutQuad", loop: true, loopDelay: 3800 });
    return () => { a.revert(); };
  }, [blink]);
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="4.5" y="7.5" width="23" height="22" rx="6.5" stroke="currentColor" strokeWidth={stroke} />
      <path d="M10 10V5.6M14 10V5.6M18 10V5.6M22 10V5.6" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" />
      <path d="M22.40 10.70L23.19 12.51L25.16 12.70L23.68 14.02L24.10 15.95L22.40 14.95L20.70 15.95L21.12 14.02L19.64 12.70L21.61 12.51Z" fill="currentColor" />
      <g ref={eyes} style={{ transformOrigin: "16px 20.2px", transformBox: "view-box" }} fill="currentColor">
        <ellipse cx="12.2" cy="20.2" rx="1.75" ry="2.7" />
        <ellipse cx="19.8" cy="20.2" rx="1.75" ry="2.7" />
      </g>
    </svg>
  );
}
