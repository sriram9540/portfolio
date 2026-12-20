import { usePortfolio } from '../context/PortfolioContext';

export function PageWipe() {
  const { wipePhase } = usePortfolio();
  if (wipePhase === 'idle') return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[90] bg-[var(--red)] pointer-events-none ${
        wipePhase === 'enter' ? 'wipe-enter' : 'wipe-exit'
      }`}
    />
  );
}
