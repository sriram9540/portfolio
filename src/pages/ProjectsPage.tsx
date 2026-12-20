import { useMemo, useState } from 'react';
import { ArrowUpRight, ExternalLink, Github } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { usePortfolio } from '../context/PortfolioContext';

export function ProjectsPage() {
  const { projects, navigate, profile } = usePortfolio();
  const [selectedTag, setSelectedTag] = useState<string>('All');

  const tags = useMemo(() => {
    const set = new Set<string>(['All']);
    projects.forEach((p) => p.tags.forEach((t) => set.add(t)));
    return Array.from(set);
  }, [projects]);

  const filtered = useMemo(
    () =>
      projects
        .filter((p) => (selectedTag === 'All' ? true : p.tags.includes(selectedTag)))
        .sort((a, b) => a.order - b.order),
    [projects, selectedTag],
  );

  return (
    <div className="paper-grain">
      <SeoHead
        title={`Projects — ${profile.firstName} ${profile.lastName}`}
        description="Selected AI-assisted software builds including MediBook, TripCraft, and WinStore Billing App."
      />

      <div className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-14 lg:py-20 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3">
            <p className="micro-label text-[var(--red)]">
              Selected Works <span className="text-[var(--muted)]">/</span> {projects.length} Builds
            </p>
            <h1 className="font-display text-[clamp(2.8rem,7vw,5.8rem)] uppercase tracking-[-0.04em] leading-[0.9] text-[var(--ink)]">
              Projects
            </h1>
            <span className="red-rule" />
          </div>

          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`px-3.5 py-1.5 rounded-full micro-label border transition-colors ${
                  selectedTag === tag
                    ? 'bg-[var(--red)] border-[var(--red)] text-white'
                    : 'border-[var(--hairline)] text-[var(--muted)] hover:border-[var(--red)] hover:text-[var(--ink)]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {filtered.map((project, idx) => (
            <article
              key={project.id}
              className="paper-card rounded-2xl overflow-hidden group flex flex-col justify-between transition-all duration-300 hover:-translate-y-1"
            >
              <div>
                <button
                  type="button"
                  onClick={() => navigate(`/projects/${project.slug}`)}
                  className="block w-full relative aspect-[4/3] overflow-hidden bg-[#EFECE5] border-b border-[var(--hairline)]"
                >
                  <img
                    src={project.coverUrl}
                    alt={project.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute top-4 left-4 px-2.5 py-1 rounded-full bg-[#0F0F0F]/80 text-[#F7F5F0] micro-label backdrop-blur-sm">
                    {String(idx + 1).padStart(2, '0')} · {project.year}
                  </div>
                  {project.isPlaceholder && (
                    <div className="absolute top-4 right-4 px-2.5 py-1 rounded-full bg-[var(--red)] text-white micro-label">
                      Placeholder Slot
                    </div>
                  )}
                </button>

                <div className="p-6 sm:p-7 space-y-3">
                  <p className="micro-label text-[var(--red)]">
                    {project.tags.join(' / ')}
                  </p>
                  <h2 className="font-display text-3xl uppercase tracking-[-0.03em] text-[var(--ink)]">
                    <button
                      type="button"
                      onClick={() => navigate(`/projects/${project.slug}`)}
                      className="text-left hover:text-[var(--red)] transition-colors"
                    >
                      {project.title}
                    </button>
                  </h2>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">{project.summary}</p>
                </div>
              </div>

              <div className="px-6 sm:px-7 py-4 border-t border-[var(--hairline)] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/projects/${project.slug}`)}
                  className="group/btn inline-flex items-center gap-2 micro-label text-[var(--ink)] hover:text-[var(--red)] transition-colors"
                >
                  <span>Case Study</span>
                  <ArrowUpRight
                    size={14}
                    className="text-[var(--red)] group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform"
                  />
                </button>

                <div className="flex items-center gap-4">
                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 micro-label text-[var(--red)] hover:underline"
                    >
                      <span>Live Demo</span>
                      <ExternalLink size={11} />
                    </a>
                  )}
                  {project.repoUrl && (
                    <a
                      href={project.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 micro-label text-[var(--muted)] hover:text-[var(--red)]"
                    >
                      <Github size={12} />
                      <span>Source</span>
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
