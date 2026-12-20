import { useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { AchievementDeck } from '../components/AchievementDeck';
import { SeoHead } from '../components/SeoHead';
import { usePortfolio } from '../context/PortfolioContext';
import { UpdateCategory } from '../types';
import { filterAndGroupUpdates, formatDisplayDate } from '../utils/portfolioLogic';

const CATEGORIES: ('All' | UpdateCategory)[] = [
  'All',
  'Achievement',
  'Certificate',
  'Project',
  'Learning',
  'Update',
  'Publication',
  'Talk',
];

export function UpdatesPage() {
  const { updates, roadmapNodes, navigate, profile } = usePortfolio();
  const [category, setCategory] = useState<'All' | UpdateCategory>('All');
  const [query, setQuery] = useState('');

  const grouped = useMemo(
    () => filterAndGroupUpdates(updates, category, query),
    [updates, category, query],
  );

  return (
    <div className="paper-grain">
      <SeoHead
        title={`Updates & Achievements — ${profile.firstName} ${profile.lastName}`}
        description="Chronological log of verified certificates, shipped AI projects, campus leadership, and learning milestones."
      />

      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10 py-14 lg:py-20 space-y-14">
        <header className="space-y-4">
          <p className="micro-label text-[var(--red)]">
            Journal <span className="text-[var(--muted)]">/</span> {updates.length} Entries
          </p>
          <h1 className="font-display text-[clamp(2.8rem,7vw,5.8rem)] uppercase tracking-[-0.04em] leading-[0.9] text-[var(--ink)]">
            Updates &<br />
            <span className="text-[var(--red)]">Achievements.</span>
          </h1>
          <span className="red-rule" />
        </header>

        {/* Interactive Stacked Showcase */}
        <AchievementDeck />

        {/* Filter Chips & Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-y border-[var(--hairline)] py-5">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full micro-label border transition-colors ${
                  category === cat
                    ? 'bg-[var(--red)] border-[var(--red)] text-white'
                    : 'border-[var(--hairline)] text-[var(--muted)] hover:border-[var(--red)] hover:text-[var(--ink)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-64 shrink-0">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search log…"
              className="w-full rounded-full bg-[var(--surface)] border border-[var(--hairline)] pl-9 pr-4 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--red)] focus:outline-none"
            />
          </div>
        </div>

        {/* Year-grouped Feed */}
        {grouped.length === 0 ? (
          <div className="paper-card rounded-2xl p-12 text-center">
            <p className="font-display text-2xl uppercase mb-2">No matching entries</p>
            <p className="text-sm text-[var(--muted)]">Try clearing your search or switching filters.</p>
          </div>
        ) : (
          <div className="space-y-14">
            {grouped.map(({ year, items }) => (
              <section key={year} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-2">
                  <p className="font-display text-5xl text-[var(--ink)]/25 lg:sticky lg:top-24">
                    {year}
                  </p>
                </div>

                <div className="lg:col-span-10 space-y-5">
                  {items.map((item) => {
                    const isHighlight = item.category === 'Achievement';
                    const linkedNode = item.roadmapNodeId
                      ? roadmapNodes.find((n) => n.id === item.roadmapNodeId)
                      : null;

                    return (
                      <article
                        key={item.id}
                        className={`paper-card rounded-2xl p-6 sm:p-7 transition-all hover:-translate-y-0.5 ${
                          isHighlight ? 'border-l-4 border-l-[var(--red)]' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span
                              className={`px-2.5 py-0.5 rounded-full micro-label ${
                                isHighlight
                                  ? 'bg-[var(--red)] text-white'
                                  : 'bg-[var(--surface-alt)] text-[var(--ink)] border border-[var(--hairline)]'
                              }`}
                            >
                              {item.category}
                            </span>
                            <span className="font-mono-code text-[11px] text-[var(--muted)]">
                              {formatDisplayDate(item.date)}
                            </span>
                          </div>

                          {linkedNode && (
                            <button
                              type="button"
                              onClick={() => navigate('/roadmap')}
                              className="micro-label text-[var(--red)] hover:underline"
                            >
                              Roadmap: {linkedNode.title}
                            </button>
                          )}
                        </div>

                        <h2 className="font-display text-2xl sm:text-3xl uppercase tracking-[-0.03em] text-[var(--ink)] mb-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/updates/${item.slug}`)}
                            className="text-left hover:text-[var(--red)] transition-colors"
                          >
                            {item.title}
                          </button>
                        </h2>

                        <p className="text-sm sm:text-[15px] text-[var(--muted)] leading-relaxed mb-4">
                          {item.excerpt}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--hairline)]">
                          <button
                            type="button"
                            onClick={() => navigate(`/updates/${item.slug}`)}
                            className="inline-flex items-center gap-1.5 micro-label text-[var(--ink)] hover:text-[var(--red)]"
                          >
                            <span>Read entry</span>
                            <ArrowUpRight size={13} className="text-[var(--red)]" />
                          </button>
                          <div className="flex flex-wrap gap-2">
                            {item.tags.slice(0, 3).map((tag) => (
                              <span key={tag} className="font-mono-code text-[10px] text-[var(--muted)]">
                                #{tag.toLowerCase().replace(/\s+/g, '')}
                              </span>
                            ))}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
