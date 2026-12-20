import { useEffect, useState } from 'react';
import { usePortfolio } from '../context/PortfolioContext';

export function SplashScreen() {
  const { splashVisible, dismissSplash, profile } = usePortfolio();
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!splashVisible) return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      dismissSplash();
      return;
    }
    const t1 = window.setTimeout(() => setExiting(true), 1050);
    const t2 = window.setTimeout(() => dismissSplash(), 1880);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [splashVisible, dismissSplash]);

  if (!splashVisible) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] bg-[#0F0F0F] flex flex-col items-center justify-center px-6 select-none ${
        exiting ? 'splash-exit' : ''
      }`}
      aria-label="Opening intro"
      onClick={() => {
        setExiting(true);
        window.setTimeout(dismissSplash, 500);
      }}
    >
      <p className="micro-label text-[#8A8A85] mb-6 tracking-[0.2em]">
        {profile.eyebrow.join(' / ')}
      </p>
      <div className="flex flex-col items-center leading-[0.86]">
        <div className="font-display text-[clamp(3.2rem,12vw,9.5rem)] uppercase tracking-[-0.04em] text-[var(--red)]">
          {profile.firstName}
        </div>
        <div
          className="font-display text-[clamp(3.2rem,12vw,9.5rem)] uppercase tracking-[-0.04em] text-[#F7F5F0]"
          style={{ WebkitTextStroke: '1px rgba(247,245,240,0.35)' }}
        >
          {profile.lastName}
        </div>
      </div>
      <div className="mt-8 flex items-center gap-3">
        <span className="w-8 h-[2px] bg-[var(--red)]" />
        <span className="micro-label text-[#F7F5F0]/60">Click to skip</span>
      </div>
    </div>
  );
}
