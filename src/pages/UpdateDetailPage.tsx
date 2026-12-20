import { ArrowLeft, ExternalLink } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { usePortfolio } from '../context/PortfolioContext';
import { formatDisplayDate } from '../utils/portfolioLogic';

export function UpdateDetailPage({ slug }: { slug: string }) {
  const { updates, roadmapNodes, navigate, profile } = usePortfolio();
  const entry = updates.find((u) => u.slug === slug);

  if (!entry) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-5">
        <p className="micro-label text-[var(--red)]">404 / Journal</p>
        <h1 className="font-display text-4xl uppercase">Entry not found.</h1>
        <button
          type="button"
          onClick={() => navigate('/updates')}
          className="inline-flex items-center gap-2 rounded-full bg-[#141414] text-[#F7F5F0] px-5 py-2.5 micro-label"
        >
          <ArrowLeft size={13} />
          Back to Updates
        </button>
      </div>
    );
  }

  const linkedNode = entry.roadmapNodeId
    ? roadmapNodes.find((n) => n.id === entry.roadmapNodeId)
    : null;

  return (
    <div className="paper-grain">
      <SeoHead
        title={`${entry.title} — ${profile.firstName} ${profile.lastName}`}
        description={entry.excerpt}
      />

      <article className="max-w-3xl mx-auto px-5 sm:px-8 py-14 lg:py-20 space-y-8">
        <button
          type="button"
          onClick={() => navigate('/updates')}
          className="inline-flex items-center gap-2 micro-label text-[var(--muted)] hover:text-[var(--red)]"
        >
          <ArrowLeft size={13} />
          <span>All Updates</span>
        </button>

        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-3 py-1 rounded-full bg-[var(--red)] text-white micro-label">
              {entry.category}
            </span>
            <span className="font-mono-code text-xs text-[var(--muted)]">
              {formatDisplayDate(entry.date)}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-[-0.04em] leading-[0.95] text-[var(--ink)]">
            {entry.title}
          </h1>
          <span className="red-rule" />
        </header>

        {entry.imageUrl && (
          <div className="paper-card rounded-2xl overflow-hidden">
            <img src={entry.imageUrl} alt={entry.title} className="w-full aspect-[16/10] object-cover" />
          </div>
        )}

        <div className="space-y-4 text-base leading-relaxed text-[var(--ink)]/90 whitespace-pre-line">
          {entry.body}
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-6 border-t border-[var(--hairline)]">
          {entry.linkUrl && (
            <a
              href={entry.linkUrl}
              target={entry.linkUrl.startsWith('/') && !entry.linkUrl.endsWith('.pdf') ? undefined : '_blank'}
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#141414] text-[#F7F5F0] dark:bg-[#F7F5F0] dark:text-[#141414] px-5 py-2.5 micro-label hover:bg-[var(--red)] hover:text-white transition-colors"
            >
              <span>{entry.linkLabel || 'Open attachment'}</span>
              <ExternalLink size={13} />
            </a>
          )}
          {linkedNode && (
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="micro-label text-[var(--red)] hover:underline"
            >
              Connected Roadmap Milestone: {linkedNode.title} →
            </button>
          )}
        </div>
      </article>
    </div>
  );
}
