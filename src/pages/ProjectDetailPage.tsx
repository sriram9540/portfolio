import { ArrowLeft, ArrowUpRight, ExternalLink, Github } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { usePortfolio } from '../context/PortfolioContext';

export function ProjectDetailPage({ slug }: { slug: string }) {
  const { projects, navigate, profile } = usePortfolio();
  const project = projects.find((p) => p.slug === slug);

  if (!project) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-5">
        <p className="micro-label text-[var(--red)]">404 / Project</p>
        <h1 className="font-display text-4xl uppercase">Project not found.</h1>
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="inline-flex items-center gap-2 rounded-full bg-[#141414] text-[#F7F5F0] px-5 py-2.5 micro-label"
        >
          <ArrowLeft size={13} />
          Back to Projects
        </button>
      </div>
    );
  }

  const nextProject = projects[(projects.findIndex((p) => p.id === project.id) + 1) % projects.length];

  return (
    <div className="paper-grain">
      <SeoHead
        title={`${project.title} — ${profile.firstName} ${profile.lastName}`}
        description={project.summary}
      />

      <article className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-12 lg:py-16 space-y-12">
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="inline-flex items-center gap-2 micro-label text-[var(--muted)] hover:text-[var(--red)] transition-colors"
        >
          <ArrowLeft size={13} />
          <span>All Projects</span>
        </button>

        <header className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 space-y-5">
            <p className="micro-label text-[var(--red)]">
              {project.status} <span className="text-[var(--muted)]">/</span> {project.year}
            </p>
            <h1 className="font-display text-[clamp(2.6rem,6.5vw,5.2rem)] uppercase tracking-[-0.04em] leading-[0.9] text-[var(--ink)]">
              {project.title}
            </h1>
            <span className="red-rule" />
            <p className="text-lg text-[var(--muted)] leading-relaxed">{project.description}</p>

            <div className="flex flex-wrap gap-3 pt-2">
              {project.liveUrl && (
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--red)] text-white px-5 py-2.5 micro-label hover:bg-[var(--red-dark)] transition-colors"
                >
                  <span>Visit Live App</span>
                  <ExternalLink size={13} />
                </a>
              )}
              {project.repoUrl && (
                <a
                  href={project.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--ink)] text-[var(--ink)] px-5 py-2.5 micro-label hover:border-[var(--red)] hover:text-[var(--red)] transition-colors"
                >
                  <Github size={13} />
                  <span>View Repository</span>
                </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="paper-card rounded-2xl overflow-hidden bg-[#EFECE5]">
              <img
                src={project.coverUrl}
                alt={project.title}
                className="w-full aspect-[4/5] object-cover"
              />
            </div>
          </div>
        </header>

        {/* Metadata Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-y border-[var(--hairline)] py-6">
          <div>
            <p className="micro-label text-[var(--muted)] mb-1">Role</p>
            <p className="text-sm font-medium text-[var(--ink)]">{project.role}</p>
          </div>
          <div>
            <p className="micro-label text-[var(--muted)] mb-1">Year</p>
            <p className="text-sm font-medium text-[var(--ink)]">{project.year}</p>
          </div>
          <div>
            <p className="micro-label text-[var(--muted)] mb-1">Stack & Process</p>
            <p className="text-sm font-medium text-[var(--ink)]">{project.stack.join(' · ')}</p>
          </div>
        </div>

        {/* Case Study Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { num: '01', title: 'Problem', copy: project.problem },
            { num: '02', title: 'Approach', copy: project.approach },
            { num: '03', title: 'Outcome', copy: project.outcome },
          ].map((block) => (
            <div key={block.num} className="paper-card rounded-2xl p-6 space-y-3">
              <p className="micro-label text-[var(--red)]">{block.num} / {block.title}</p>
              <p className="text-sm leading-relaxed text-[var(--ink)]/85">{block.copy}</p>
            </div>
          ))}
        </div>

        {/* Next Project */}
        {nextProject && nextProject.id !== project.id && (
          <div className="pt-8 border-t border-[var(--hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="micro-label text-[var(--muted)]">Next Project</p>
              <p className="font-display text-3xl uppercase text-[var(--ink)]">
                {nextProject.title}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/projects/${nextProject.slug}`)}
              className="group inline-flex items-center gap-3 rounded-full bg-[var(--ink)] text-[var(--bg)] pl-5 pr-1.5 py-1.5 micro-label hover:bg-[var(--red)] hover:text-white transition-colors self-start sm:self-auto"
            >
              <span>Explore next</span>
              <span className="w-8 h-8 rounded-full bg-[var(--red)] text-white flex items-center justify-center">
                <ArrowUpRight size={14} />
              </span>
            </button>
          </div>
        )}
      </article>
    </div>
  );
}
