import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Compass, Pause, Play } from 'lucide-react';
import { AchievementDeck } from '../components/AchievementDeck';
import { ResumeDownloadPack } from '../components/ResumeDownloadPack';
import { SeoHead } from '../components/SeoHead';
import { SocialPopoverRow } from '../components/SocialPopoverRow';
import { usePortfolio } from '../context/PortfolioContext';
import {
  buildRoadmapSvgPath,
  calculateOverallRoadmapProgress,
  formatDisplayDate,
} from '../utils/portfolioLogic';

export function HomePage() {
  const {
    profile,
    activePortraitUrl,
    portraitOverride,
    projects,
    updates,
    roadmapNodes,
    roadmapMeta,
    navigate,
  } = usePortfolio();

  // Pinned projects for top-right auto-cycling Featured Project card
  const pinnedProjects = useMemo(
    () => projects.filter((p) => p.pinned).sort((a, b) => a.order - b.order).slice(0, 4),
    [projects],
  );
  const [featuredIdx, setFeaturedIdx] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);

  useEffect(() => {
    if (carouselPaused || pinnedProjects.length <= 1) return;
    const id = window.setInterval(() => {
      setFeaturedIdx((i) => (i + 1) % pinnedProjects.length);
    }, 4000);
    return () => window.clearInterval(id);
  }, [carouselPaused, pinnedProjects.length]);

  const activeProject = pinnedProjects[featuredIdx] || pinnedProjects[0];

  // Latest 4 updates for "Today's log" typewriter card
  const logEntries = useMemo(() => updates.slice(0, 4), [updates]);
  const [logIdx, setLogIdx] = useState(0);
  const [typedLen, setTypedLen] = useState(0);
  const [sealPhase, setSealPhase] = useState<'writing' | 'sealing' | 'sliding'>('writing');

  const activeLog = logEntries[logIdx] || logEntries[0];
  const fullLogText = activeLog ? `${activeLog.title} — ${activeLog.excerpt}` : '';

  useEffect(() => {
    if (sealPhase !== 'writing' || !fullLogText) return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setTypedLen(fullLogText.length);
      return;
    }
    if (typedLen >= fullLogText.length) return;
    const t = window.setTimeout(() => setTypedLen((n) => Math.min(fullLogText.length, n + 1)), 28);
    return () => window.clearTimeout(t);
  }, [fullLogText, sealPhase, typedLen]);

  const handleSealAndSend = () => {
    if (sealPhase !== 'writing' || logEntries.length === 0) return;
    setSealPhase('sealing');
    window.setTimeout(() => {
      setSealPhase('sliding');
      window.setTimeout(() => {
        setLogIdx((i) => (i + 1) % logEntries.length);
        setTypedLen(0);
        setSealPhase('writing');
      }, 520);
    }, 680);
  };

  // Roadmap teaser metrics
  const overallProgress = useMemo(
    () => calculateOverallRoadmapProgress(roadmapNodes),
    [roadmapNodes],
  );
  const miniPath = useMemo(() => buildRoadmapSvgPath(roadmapNodes), [roadmapNodes]);
  const currentNode =
    roadmapNodes.find((n) => n.id === roadmapMeta.currentNodeId) || roadmapNodes[0];

  // Interactive hero portrait parallax, counter-depth letters & big-radius outline proximity
  const heroRef = useRef<HTMLElement | null>(null);
  const portraitMotionRef = useRef<HTMLDivElement | null>(null);
  const nameLayerRef = useRef<HTMLDivElement | null>(null);
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let targetX = 0; // normalized -1..1
    let targetY = 0;
    let currX = 0;
    let currY = 0;
    let mouseClientX = -9999;
    let mouseClientY = -9999;
    let inside = false;
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      const rect = hero.getBoundingClientRect();
      targetX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      targetY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      mouseClientX = e.clientX;
      mouseClientY = e.clientY;
      inside = true;
    };

    const onLeave = () => {
      targetX = 0;
      targetY = 0;
      inside = false;
      letterRefs.current.forEach((el) => el?.classList.remove('is-outlined'));
    };

    const animate = (t: number) => {
      // Snappy parallax interpolation
      currX += (targetX - currX) * 0.14;
      currY += (targetY - currY) * 0.14;

      // Subtle continuous breathing float on the cutout portrait
      const floatY = Math.sin(t * 0.0014) * 7;
      const portraitEl = portraitMotionRef.current;
      if (portraitEl) {
        const px = currX * 26;
        const py = currY * 14 + floatY;
        const rot = currX * 2.4;
        portraitEl.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      }

      // Opposite depth parallax on giant background name
      const nameEl = nameLayerRef.current;
      if (nameEl) {
        const nx = currX * -14;
        const ny = currY * -8;
        nameEl.style.transform = `translate3d(${nx.toFixed(2)}px, ${ny.toFixed(2)}px, 0)`;
      }

      // Large 165px proximity radius outline effect across letters
      if (inside) {
        const radius = 165;
        for (const el of letterRefs.current) {
          if (!el) continue;
          const r = el.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const dist = Math.hypot(mouseClientX - cx, mouseClientY - cy);
          el.classList.toggle('is-outlined', dist < radius);
        }
      }

      rafId = window.requestAnimationFrame(animate);
    };

    hero.addEventListener('mousemove', onMove, { passive: true });
    hero.addEventListener('mouseleave', onLeave);
    rafId = window.requestAnimationFrame(animate);

    return () => {
      hero.removeEventListener('mousemove', onMove);
      hero.removeEventListener('mouseleave', onLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <>
      <SeoHead
        title={`${profile.firstName.charAt(0) + profile.firstName.slice(1).toLowerCase()} ${
          profile.lastName.charAt(0) + profile.lastName.slice(1).toLowerCase()
        } — AI Engineer Portfolio`}
        description={profile.shortBio}
      />

      {/* ================= MASTER HERO ================= */}
      <section
        ref={heroRef}
        className="relative paper-grain overflow-hidden border-b border-[var(--hairline)]"
      >
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 pt-5 pb-12 lg:pt-8 lg:pb-0 lg:min-h-[calc(100vh-4rem)] flex flex-col justify-between relative">
          {/* Top-left Status Line */}
          <div className="relative z-30 flex items-center justify-between gap-4 mb-6 lg:mb-2">
            <div className="inline-flex items-center gap-2.5 micro-label text-[var(--muted)]">
              <span className="w-2 h-2 rounded-full bg-[var(--red)]" />
              <span>
                {profile.statusLabel.split('/').map((part, idx) => (
                  <span key={part}>
                    {idx > 0 && <span className="text-[var(--red)] mx-1.5">/</span>}
                    {part.trim()}
                  </span>
                ))}
              </span>
            </div>
            <p className="hidden sm:block micro-label text-[var(--muted)]">
              {profile.university} <span className="text-[var(--red)]">/</span> 9.6 GPA
            </p>
          </div>

          {/* Center Layered Typographic + Portrait Stage */}
          <div className="relative flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-4 items-center">
            {/* Giant Name Layer (BEHIND portrait on desktop) */}
            <div
              ref={nameLayerRef}
              className="lg:col-span-12 pointer-events-none lg:pointer-events-auto lg:absolute lg:inset-x-0 lg:top-[8%] z-10 select-none will-change-transform"
              aria-label={`${profile.firstName} ${profile.lastName}`}
            >
              {/* First Name: Giant Signal Red */}
              <div className="font-display uppercase tracking-[-0.045em] leading-[0.83] text-[clamp(3rem,10.2vw,9.2rem)] text-left lg:pl-[0.5%]">
                {profile.firstName.split('').map((ch, idx) => (
                  <span
                    key={`fn-${idx}`}
                    ref={(el) => {
                      letterRefs.current[idx] = el;
                    }}
                    className="hero-letter hero-letter-red pointer-events-auto"
                  >
                    {ch}
                  </span>
                ))}
              </div>
              {/* Surname: Giant Ink, Right-Aligned */}
              <div className="font-display uppercase tracking-[-0.045em] leading-[0.84] text-[clamp(2.8rem,9.9vw,8.9rem)] text-right lg:pr-[0.5%] mt-2 sm:mt-3">
                {profile.lastName.split('').map((ch, idx) => (
                  <span
                    key={`ln-${idx}`}
                    ref={(el) => {
                      letterRefs.current[profile.firstName.length + idx] = el;
                    }}
                    className="hero-letter hero-letter-ink pointer-events-auto"
                  >
                    {ch}
                  </span>
                ))}
              </div>
            </div>

            {/* Left Column: Bio & Social Links */}
            <div className="lg:col-span-4 relative z-30 lg:self-end lg:pb-12 order-3 lg:order-1 space-y-5">
              <p className="micro-label text-[var(--ink)]">
                {profile.eyebrow.map((seg, i) => (
                  <span key={seg}>
                    {i > 0 && <span className="text-[var(--red)] mx-1.5">/</span>}
                    {seg}
                  </span>
                ))}
              </p>

              <h1 className="font-display text-2xl sm:text-[28px] lg:text-[31px] leading-[1.06] tracking-[-0.03em] text-[var(--ink)] max-w-[340px]">
                {profile.headline}
              </h1>

              <span className="red-rule" />

              <p className="text-[14px] leading-relaxed text-[var(--muted)] max-w-[320px]">
                {profile.shortBio}
              </p>

              <div className="pt-2">
                <SocialPopoverRow compact />
              </div>

              <div className="flex flex-wrap items-center gap-3 micro-label text-[var(--muted)] pt-1">
                <a
                  href="https://github.com/sriram9540"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--red)] transition-colors"
                >
                  GitHub
                </a>
                <span className="text-[var(--red)]">/</span>
                <a
                  href="https://linkedin.com/in/tulasiram-cheedella-29746638b"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--red)] transition-colors"
                >
                  LinkedIn
                </a>
                <span className="text-[var(--red)]">/</span>
                <button
                  type="button"
                  onClick={() => navigate('/about')}
                  className="hover:text-[var(--red)] transition-colors"
                >
                  Resume
                </button>
              </div>
            </div>

            {/* Center Cutout Portrait Layer (IN FRONT of giant name) */}
            <div className="lg:col-span-4 relative z-20 flex justify-center items-end self-end order-2 lg:h-[600px] xl:h-[650px] pointer-events-none translate-y-8">
              <div
                ref={portraitMotionRef}
                className="relative w-[290px] sm:w-[370px] lg:w-[440px] xl:w-[500px] aspect-[3/4] flex items-end justify-center will-change-transform hero-portrait-entrance"
              >
                <img
                  src={activePortraitUrl}
                  alt="Tulasiram Cheedella portrait"
                  className="w-full h-full object-contain object-bottom drop-shadow-[0_22px_38px_rgba(0,0,0,0.22)]"
                  style={{
                    transform: `translate3d(0, ${portraitOverride?.offsetY ?? 0}px, 0) scale(${
                      portraitOverride?.scale ?? 1.04
                    })`,
                  }}
                />
              </div>
            </div>

            {/* Right Column: Featured Project Tile + Today's Log Paper Card */}
            <div className="lg:col-span-4 relative z-30 flex flex-col justify-between gap-6 lg:self-stretch lg:py-8 order-4 lg:order-3 items-stretch lg:items-end">
              {/* Top-Right Featured Project Auto-Cycling Tile */}
              {activeProject && (
                <div
                  className="w-full max-w-[300px] paper-card rounded-xl p-3.5 transition-all duration-300 hover:-translate-y-1"
                  onMouseEnter={() => setCarouselPaused(true)}
                  onMouseLeave={() => setCarouselPaused(false)}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="micro-label text-[var(--muted)]">Featured Project</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCarouselPaused((p) => !p)}
                        className="text-[var(--muted)] hover:text-[var(--red)] p-0.5"
                        aria-label={carouselPaused ? 'Play rotation' : 'Pause rotation'}
                      >
                        {carouselPaused ? <Play size={11} /> : <Pause size={11} />}
                      </button>
                      <span className="font-mono-code text-[10px] text-[var(--muted)]">
                        {String(featuredIdx + 1).padStart(2, '0')}/{String(pinnedProjects.length).padStart(2, '0')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      onClick={() => navigate(`/projects/${activeProject.slug}`)}
                      className="relative w-20 h-24 rounded-md overflow-hidden border border-[var(--hairline)] bg-[#EFECE5] shrink-0 shadow-md transition-transform duration-500 hover:rotate-0"
                      style={{ transform: 'rotate(-4deg) perspective(400px) rotateY(-12deg)' }}
                      aria-label={`View ${activeProject.title}`}
                    >
                      <img
                        key={activeProject.id}
                        src={activeProject.coverUrl}
                        alt={activeProject.title}
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <h2 className="font-display text-lg uppercase leading-tight truncate text-[var(--ink)]">
                        {activeProject.title}
                      </h2>
                      <p className="text-[11px] leading-snug text-[var(--muted)] line-clamp-2">
                        {activeProject.subtitle}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-mono-code text-[10px] text-[var(--muted)] truncate max-w-[115px]">
                          {activeProject.tags.slice(0, 2).join(' / ')}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate(`/projects/${activeProject.slug}`)}
                          aria-label={`Open ${activeProject.title} case study`}
                          className="w-7 h-7 rounded-full bg-[var(--red)] text-white flex items-center justify-center shrink-0 hover:scale-110 transition-transform"
                        >
                          <ArrowUpRight size={13} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Cycling progress dots */}
                  <div className="flex items-center gap-1.5 mt-3 pt-2 border-t border-[var(--hairline)]">
                    {pinnedProjects.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setFeaturedIdx(idx)}
                        aria-label={`Show project ${p.title}`}
                        className={`h-1 rounded-full transition-all duration-300 ${
                          idx === featuredIdx ? 'w-6 bg-[var(--red)]' : 'w-2 bg-[var(--hairline)]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Bottom-Right "Today's log" Paper Card with Typewriter + Red Seal Stamp */}
              {activeLog && (
                <div className="relative w-full max-w-[330px] min-h-[195px]">
                  {sealPhase === 'sealing' || sealPhase === 'sliding' ? (
                    <div
                      className={`paper-card rounded-lg p-6 flex flex-col items-center justify-center min-h-[195px] bg-[#EFECE5] text-[#141414] border border-[#D8D4CA] ${
                        sealPhase === 'sliding' ? 'animate-envelope-out' : 'animate-envelope-in'
                      }`}
                    >
                      <svg viewBox="0 0 220 110" className="w-44 h-24 mb-2" aria-hidden="true">
                        <rect x="4" y="4" width="212" height="102" rx="6" fill="#F7F5F0" stroke="#D8D4CA" strokeWidth="2" />
                        <path d="M4 4 L110 64 L216 4" fill="#E4E1DA" stroke="#D8D4CA" strokeWidth="2" />
                        <circle cx="110" cy="60" r="18" fill="var(--red)" />
                        <text
                          x="110"
                          y="65"
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="14"
                          fontWeight="900"
                          fontFamily="Archivo, sans-serif"
                        >
                          TC
                        </text>
                      </svg>
                      <p className="micro-label text-[#6C6C66]">
                        Sealed · {formatDisplayDate(activeLog.date)}
                      </p>
                    </div>
                  ) : (
                    <div
                      className="paper-card rounded-lg p-5 sm:p-6 min-h-[195px] flex flex-col justify-between transition-transform duration-300 hover:rotate-0"
                      style={{ transform: 'rotate(1.8deg)' }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="micro-label text-[var(--muted)] mb-1">
                            Today’s Log <span className="text-[var(--red)]">/</span> {activeLog.category}
                          </p>
                          <p className="font-mono-code text-[10px] text-[var(--muted)]">
                            {formatDisplayDate(activeLog.date)}
                          </p>
                        </div>

                        {/* Circular Red Seal & Send Stamp */}
                        <button
                          type="button"
                          onClick={handleSealAndSend}
                          className="group w-14 h-14 rounded-full border-2 border-[var(--red)] text-[var(--red)] flex flex-col items-center justify-center shrink-0 hover:bg-[var(--red)] hover:text-white transition-all duration-200 -rotate-12 hover:rotate-0"
                          aria-label="Seal and cycle to next log entry"
                        >
                          <span className="font-mono-code text-[8px] font-semibold leading-tight uppercase tracking-wider text-center">
                            Seal &<br />Send
                          </span>
                        </button>
                      </div>

                      <div className="my-3 font-mono-code text-[12.5px] leading-relaxed text-[var(--ink)] min-h-[68px]">
                        <span>{fullLogText.slice(0, typedLen)}</span>
                        <span
                          className="inline-block w-[7px] h-[14px] bg-[var(--red)] ml-0.5 align-middle caret-blink"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[var(--hairline)]">
                        <span className="micro-label text-[var(--muted)]">
                          LOG {String(logIdx + 1).padStart(2, '0')} /{' '}
                          {String(logEntries.length).padStart(2, '0')}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate(`/updates/${activeLog.slug}`)}
                          className="micro-label text-[var(--red)] hover:underline"
                        >
                          Read full →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ================= ROADMAP TEASER BAND ================= */}
      <section className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-8">
          <div className="lg:col-span-7">
            <p className="micro-label text-[var(--red)] mb-2">
              Live Progress <span className="text-[var(--muted)]">/</span> 2025 → 2029
            </p>
            <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl uppercase tracking-[-0.04em] text-[var(--ink)]">
              AI Engineer Roadmap
            </h2>
          </div>
          <div className="lg:col-span-5 lg:text-right">
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="group inline-flex items-center gap-3 rounded-full bg-[#141414] text-[#F7F5F0] dark:bg-[#F7F5F0] dark:text-[#141414] pl-5 pr-1.5 py-1.5 micro-label hover:bg-[var(--red)] hover:text-white transition-colors"
            >
              <span>Open Full Dashboard</span>
              <span className="w-8 h-8 rounded-full bg-[var(--red)] text-white flex items-center justify-center group-hover:rotate-12 transition-transform">
                <Compass size={15} />
              </span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/roadmap')}
          className="group w-full text-left rounded-[28px] bg-[#0F0F0F] text-[#F7F5F0] border border-white/10 p-6 sm:p-9 overflow-hidden relative shadow-2xl hover:border-[var(--red)]/60 transition-colors"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-4 space-y-4">
              <p className="micro-label text-[#8A8A85]">Current Station</p>
              <p className="font-display text-3xl sm:text-4xl uppercase leading-[0.95] text-[#F7F5F0]">
                {currentNode?.title || 'Foundations'}
              </p>
              <div className="flex items-center gap-4">
                <div>
                  <p className="font-display text-4xl text-[var(--red)]">{overallProgress}%</p>
                  <p className="micro-label text-[#8A8A85]">Overall Journey</p>
                </div>
                <div className="h-10 w-[1px] bg-white/15" />
                <div>
                  <p className="font-display text-4xl text-[#F7F5F0]">{roadmapNodes.length}</p>
                  <p className="micro-label text-[#8A8A85]">Milestones</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-8">
              <svg viewBox="0 0 1000 380" className="w-full h-auto" aria-hidden="true">
                <path
                  d={miniPath}
                  fill="none"
                  stroke="rgba(247,245,240,0.16)"
                  strokeWidth="3"
                  strokeDasharray="6 8"
                />
                <path
                  d={miniPath}
                  fill="none"
                  stroke="var(--red)"
                  strokeWidth="3.5"
                  opacity="0.8"
                  strokeLinecap="round"
                />
                {roadmapNodes.map((n) => (
                  <circle
                    key={n.id}
                    cx={n.x}
                    cy={Math.min(350, n.y)}
                    r={n.id === roadmapMeta.currentNodeId ? 9 : 5.5}
                    fill={
                      n.status === 'done'
                        ? 'var(--red)'
                        : n.status === 'in_progress'
                          ? '#F7F5F0'
                          : '#262626'
                    }
                    stroke={n.status === 'upcoming' ? 'rgba(247,245,240,0.35)' : 'var(--red)'}
                    strokeWidth="2.5"
                  />
                ))}
                <circle
                  cx={roadmapMeta.markerX}
                  cy={Math.min(350, roadmapMeta.markerY)}
                  r="14"
                  fill="var(--red)"
                  opacity="0.3"
                  className="pulse-ring"
                />
              </svg>
            </div>
          </div>
        </button>
      </section>

      {/* ================= LATEST ACHIEVEMENTS DECK ================= */}
      <section className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-10 lg:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="micro-label text-[var(--red)] mb-2">
              Milestones <span className="text-[var(--muted)]">/</span> Verified Highlights
            </p>
            <h2 className="font-display text-4xl sm:text-5xl uppercase tracking-[-0.04em] text-[var(--ink)]">
              Recent Achievements
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/updates')}
            className="micro-label text-[var(--ink)] hover:text-[var(--red)] underline underline-offset-4 self-start sm:self-auto"
          >
            View all updates →
          </button>
        </div>

        <AchievementDeck />
      </section>

      {/* ================= RESUME DOWNLOAD PACK ================= */}
      <section className="max-w-[1100px] mx-auto px-5 sm:px-8 lg:px-10 py-16 lg:py-24">
        <div className="text-center mb-10">
          <p className="micro-label text-[var(--red)] mb-2">Download CV</p>
          <h2 className="font-display text-3xl sm:text-5xl uppercase tracking-[-0.04em] text-[var(--ink)]">
            Take the full resume.
          </h2>
        </div>
        <ResumeDownloadPack />
      </section>
    </>
  );
}
