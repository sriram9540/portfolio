import { useEffect, useRef, useState } from 'react';

export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const auraRef = useRef<HTMLDivElement | null>(null);
  const hoveredRef = useRef(false);
  const visibleRef = useRef(false);
  const downRef = useRef(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const isFine = window.matchMedia?.('(pointer: fine)').matches;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!isFine || reduced) return;

    setEnabled(true);
    document.body.classList.add('has-custom-cursor');

    let targetX = -300;
    let targetY = -300;
    let ringX = -300;
    let ringY = -300;
    let auraX = -300;
    let auraY = -300;
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      const el = e.target as HTMLElement | null;
      const overBrushCanvas = Boolean(el?.closest('[data-hide-custom-cursor="true"]'));
      visibleRef.current = !overBrushCanvas;
      hoveredRef.current = Boolean(
        !overBrushCanvas &&
          el?.closest(
            'a, button, input, textarea, select, [role="button"], [data-cursor="expand"], .hero-letter',
          ),
      );
    };

    const onDown = () => {
      downRef.current = true;
    };

    const onUp = () => {
      downRef.current = false;
    };

    const onLeave = () => {
      visibleRef.current = false;
    };

    const tick = () => {
      // Snappy outer ring & wide ambient aura
      ringX += (targetX - ringX) * 0.46;
      ringY += (targetY - ringY) * 0.46;
      auraX += (targetX - auraX) * 0.3;
      auraY += (targetY - auraY) * 0.3;

      const vis = visibleRef.current;
      const isHov = hoveredRef.current;
      const isDown = downRef.current;

      // Instant center dot (zero lag)
      const dot = dotRef.current;
      if (dot) {
        const dotSize = isDown ? 8 : isHov ? 12 : 10;
        dot.style.width = `${dotSize}px`;
        dot.style.height = `${dotSize}px`;
        dot.style.opacity = vis ? '1' : '0';
        dot.style.transform = `translate3d(${targetX - dotSize / 2}px, ${targetY - dotSize / 2}px, 0)`;
      }

      // Large responsive ring (44px idle -> 92px interactive)
      const ring = ringRef.current;
      if (ring) {
        const ringSize = isDown ? 56 : isHov ? 92 : 44;
        ring.style.width = `${ringSize}px`;
        ring.style.height = `${ringSize}px`;
        ring.style.opacity = vis ? '1' : '0';
        ring.style.backgroundColor = isHov
          ? 'rgba(var(--red-rgb), 0.14)'
          : 'rgba(var(--red-rgb), 0.04)';
        ring.style.borderWidth = isHov ? '1.5px' : '1px';
        ring.style.borderColor = isHov
          ? 'rgba(var(--red-rgb), 0.85)'
          : 'rgba(var(--red-rgb), 0.45)';
        ring.style.transform = `translate3d(${ringX - ringSize / 2}px, ${ringY - ringSize / 2}px, 0)`;
      }

      // Wide ambient red spotlight radius (280px idle -> 340px interactive)
      const aura = auraRef.current;
      if (aura) {
        const auraSize = isHov ? 340 : 280;
        aura.style.width = `${auraSize}px`;
        aura.style.height = `${auraSize}px`;
        aura.style.opacity = vis ? '1' : '0';
        aura.style.transform = `translate3d(${auraX - auraSize / 2}px, ${auraY - auraSize / 2}px, 0)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown, { passive: true });
    window.addEventListener('mouseup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      document.body.classList.remove('has-custom-cursor');
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.removeEventListener('mouseleave', onLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (!enabled) return null;

  return (
    <>
      <div
        ref={auraRef}
        aria-hidden="true"
        className="fixed top-0 left-0 z-[9997] pointer-events-none rounded-full transition-[width,height,opacity] duration-200 ease-out"
        style={{
          width: 280,
          height: 280,
          opacity: 0,
          background:
            'radial-gradient(circle, rgba(var(--red-rgb), 0.14) 0%, rgba(var(--red-rgb), 0.05) 45%, rgba(var(--red-rgb), 0) 72%)',
        }}
      />
      <div
        ref={ringRef}
        aria-hidden="true"
        className="fixed top-0 left-0 z-[9998] pointer-events-none rounded-full border transition-[width,height,background-color,opacity,border-color] duration-150 ease-out"
        style={{
          width: 44,
          height: 44,
          opacity: 0,
          borderStyle: 'solid',
          borderColor: 'rgba(var(--red-rgb), 0.45)',
        }}
      />
      <div
        ref={dotRef}
        aria-hidden="true"
        className="fixed top-0 left-0 z-[9999] pointer-events-none rounded-full bg-[var(--red)] transition-[width,height,opacity] duration-100 ease-out"
        style={{ width: 10, height: 10, opacity: 0 }}
      />
    </>
  );
}
