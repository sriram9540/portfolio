import { useEffect, useRef, useState } from 'react';

export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const hoveredRef = useRef(false);
  const visibleRef = useRef(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const isFine = window.matchMedia?.('(pointer: fine)').matches;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!isFine || reduced) return;

    setEnabled(true);
    document.body.classList.add('has-custom-cursor');

    let targetX = -100;
    let targetY = -100;
    let currX = -100;
    let currY = -100;
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      visibleRef.current = true;
      const el = e.target as HTMLElement | null;
      hoveredRef.current = Boolean(
        el?.closest('a, button, input, textarea, select, [role="button"], [data-cursor="expand"]'),
      );
    };

    const onLeave = () => {
      visibleRef.current = false;
    };

    const tick = () => {
      currX += (targetX - currX) * 0.22;
      currY += (targetY - currY) * 0.22;
      const node = dotRef.current;
      if (node) {
        const isHov = hoveredRef.current;
        const size = isHov ? 32 : 10;
        node.style.width = `${size}px`;
        node.style.height = `${size}px`;
        node.style.opacity = visibleRef.current ? '1' : '0';
        node.style.backgroundColor = isHov ? 'rgba(240, 53, 42, 0.14)' : '#F0352A';
        node.style.border = isHov ? '1.5px solid #F0352A' : 'none';
        node.style.transform = `translate3d(${currX - size / 2}px, ${currY - size / 2}px, 0)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      document.body.classList.remove('has-custom-cursor');
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={dotRef}
      aria-hidden="true"
      className="fixed top-0 left-0 z-[120] pointer-events-none rounded-full transition-[width,height,background-color,opacity,border-color] duration-150 ease-out"
      style={{ width: 10, height: 10, opacity: 0 }}
    />
  );
}
