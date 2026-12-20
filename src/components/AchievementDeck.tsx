import { useState } from 'react';
import { ArrowUpRight, Layers } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { formatDisplayDate } from '../utils/portfolioLogic';

/**
 * Interactive stacked achievement deck adapted from the reference showcase:
 * Starts as a stacked pile of tilted frames; clicking spreads it into a
 * left thumbnail rail + middle editorial caption + large right featured image.
 */
export function AchievementDeck() {
  const { updates, navigate } = usePortfolio();
  const items = updates.filter((u) => u.featured).slice(0, 5);
  const [spread, setSpread] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  if (items.length === 0) return null;

  const current = items[activeIndex] || items[0];
  const fallbackImage = '/src/assets/images/achievement_ai_lab_1797740281202.jpg';

  return (
    <div className="paper-card rounded-[24px] p-5 sm:p-8 overflow-hidden transition-all duration-500">
      {!spread ? (
        <div className="flex flex-col items-center py-8 sm:py-12">
          <button
            type="button"
            onClick={() => setSpread(true)}
            className="group relative w-[240px] sm:w-[290px] h-[300px] sm:h-[340px] focus:outline-none"
            aria-label="Click to spread recent achievements deck"
          >
            {items
              .slice()
              .reverse()
              .map((item, revIdx) => {
                const idx = items.length - 1 - revIdx;
                const rotations = [-1, 3.5, -4, 6, -6];
                const offsets = [0, 8, -10, 14, -14];
                return (
                  <div
                    key={item.id}
                    className="absolute inset-0 rounded-2xl overflow-hidden border border-[var(--hairline)] bg-[#141414] shadow-xl transition-transform duration-500 group-hover:scale-[1.03]"
                    style={{
                      transform: `translate(${offsets[idx] || 0}px, ${idx * 3}px) rotate(${rotations[idx] || 0}deg)`,
                      zIndex: items.length - idx,
                      transitionTimingFunction: 'cubic-bezier(.22,1,.36,1)',
                    }}
                  >
                    <img
                      src={item.imageUrl || fallbackImage}
                      alt={item.title}
                      className="w-full h-full object-cover opacity-90"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F0F0F] via-[#0F0F0F]/82 to-transparent p-5 text-left text-[#F7F5F0]">
                      <p className="micro-label text-[var(--red)] mb-1.5">{item.category}</p>
                      <p className="font-display text-[17px] uppercase tracking-[-0.015em] leading-[1.12] line-clamp-2">
                        {item.title}
                      </p>
                    </div>
                  </div>
                );
              })}
          </button>

          <button
            type="button"
            onClick={() => setSpread(true)}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#141414] text-[#F7F5F0] dark:bg-[#F7F5F0] dark:text-[#141414] px-5 py-2.5 micro-label hover:bg-[var(--red)] hover:text-white transition-colors"
          >
            <Layers size={13} />
            <span>Click stack to spread ({items.length} highlights)</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[88px_1fr_1.15fr] gap-6 lg:gap-8 items-center">
          {/* Left Thumbnail Rail */}
          <div className="flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
            <p className="hidden lg:block micro-label text-[var(--muted)] mb-1">
              {String(activeIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
            </p>
            {items.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Select achievement ${item.title}`}
                  className={`relative w-16 h-16 lg:w-[74px] lg:h-[74px] rounded-xl overflow-hidden shrink-0 border-2 transition-all duration-300 ${
                    active
                      ? 'border-[var(--red)] scale-105 shadow-md'
                      : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <img
                    src={item.imageUrl || fallbackImage}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>

          {/* Middle Editorial Caption */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="micro-label text-[var(--red)]">
                {current.category} <span className="text-[var(--muted)]">/</span>{' '}
                {formatDisplayDate(current.date)}
              </p>
              <button
                type="button"
                onClick={() => setSpread(false)}
                className="micro-label text-[var(--muted)] hover:text-[var(--red)] transition-colors"
              >
                Stack again
              </button>
            </div>

            <h3 className="font-display text-3xl sm:text-4xl uppercase tracking-[-0.03em] leading-[0.95] text-[var(--ink)]">
              {current.title}
            </h3>
            <span className="red-rule" />
            <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--muted)]">
              {current.excerpt}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate(`/updates/${current.slug}`)}
                className="group inline-flex items-center gap-2.5 rounded-full bg-[var(--ink)] text-[var(--bg)] pl-4 pr-1.5 py-1.5 micro-label hover:bg-[var(--red)] hover:text-white transition-colors"
              >
                <span>Read entry</span>
                <span className="w-6 h-6 rounded-full bg-[var(--red)] text-white group-hover:bg-white group-hover:text-[var(--red)] flex items-center justify-center transition-colors">
                  <ArrowUpRight size={13} />
                </span>
              </button>
              {current.linkUrl && (
                <a
                  href={current.linkUrl}
                  target={current.linkUrl.startsWith('http') || current.linkUrl.endsWith('.pdf') ? '_blank' : undefined}
                  rel="noreferrer"
                  className="micro-label text-[var(--ink)] hover:text-[var(--red)] underline underline-offset-4"
                >
                  {current.linkLabel || 'Open link'}
                </a>
              )}
            </div>
          </div>

          {/* Right Large Featured Frame */}
          <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#141414] border border-[var(--hairline)] shadow-lg">
            <img
              key={current.id}
              src={current.imageUrl || fallbackImage}
              alt={current.title}
              className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
            />
            <div className="absolute top-4 right-4 px-2.5 py-1 rounded-full bg-[#0F0F0F]/80 text-[#F7F5F0] micro-label backdrop-blur-sm">
              {String(activeIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
