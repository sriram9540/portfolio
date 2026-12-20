import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Check, Copy, ExternalLink, Github, Linkedin, Sparkles, Terminal } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { ContributionDay, SocialLink } from '../types';
import { buildContributionHeatmap } from '../utils/portfolioLogic';

interface SocialPopoverRowProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
}

const HEATMAP_COLORS = [
  'rgba(20, 20, 20, 0.08)',
  'rgba(var(--red-rgb), 0.28)',
  'rgba(var(--red-rgb), 0.52)',
  'rgba(var(--red-rgb), 0.78)',
  'var(--red)',
];

function getIcon(platform: SocialLink['platform']) {
  switch (platform) {
    case 'github':
      return Github;
    case 'linkedin':
      return Linkedin;
    case 'kaggle':
      return Award;
    case 'huggingface':
      return Sparkles;
    case 'x':
    default:
      return Terminal;
  }
}

export function SocialPopoverRow({ variant = 'light', compact = false }: SocialPopoverRowProps) {
  const { profile, activePortraitUrl, socials, showToast } = usePortfolio();
  const [copied, setCopied] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hoveredCell, setHoveredCell] = useState<ContributionDay | null>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);

  const heatmap = useMemo(() => buildContributionHeatmap(9540, '2026-12-19'), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleCopyEmail = () => {
    navigator.clipboard?.writeText(profile.email).catch(() => {});
    setCopied(true);
    showToast('Email copied to clipboard.');
    window.setTimeout(() => setCopied(false), 2000);
  };

  const scheduleOpen = (id: string) => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    openTimer.current = window.setTimeout(() => setActiveId(id), 80);
  };

  const scheduleClose = () => {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    closeTimer.current = window.setTimeout(() => {
      setActiveId(null);
      setHoveredCell(null);
    }, 150);
  };

  const isDark = variant === 'dark';

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {/* Dark Copy Email Pill */}
      <button
        type="button"
        onClick={handleCopyEmail}
        className={`inline-flex items-center gap-2 rounded-full font-mono-code text-[11px] uppercase tracking-[0.1em] transition-all duration-200 ${
          compact ? 'px-3.5 py-2' : 'px-4 py-2.5'
        } ${
          copied
            ? 'bg-[var(--red)] text-white'
            : isDark
              ? 'bg-[#F7F5F0] text-[#141414] hover:bg-[var(--red)] hover:text-white'
              : 'bg-[#141414] text-[#F7F5F0] dark:bg-[#F7F5F0] dark:text-[#141414] hover:bg-[var(--red)] hover:text-white'
        }`}
      >
        {copied ? <Check size={13} /> : <Copy size={13} />}
        <span>{copied ? 'Copied' : 'Copy my email'}</span>
      </button>

      {/* Social Icons with Spring Popovers */}
      <div className="flex items-center gap-1.5 relative">
        {socials.map((item) => {
          const Icon = getIcon(item.platform);
          const isOpen = activeId === item.id;
          const isDimmed = activeId !== null && !isOpen;
          return (
            <div
              key={item.id}
              className="relative"
              onMouseEnter={() => scheduleOpen(item.id)}
              onMouseLeave={scheduleClose}
              onFocus={() => scheduleOpen(item.id)}
              onBlur={scheduleClose}
            >
              <button
                type="button"
                aria-label={`${item.label} preview`}
                aria-expanded={isOpen}
                onClick={() => setActiveId((prev) => (prev === item.id ? null : item.id))}
                className={`w-9 h-9 rounded-full border flex items-center justify-center transition-all duration-200 ${
                  isOpen
                    ? 'border-[var(--red)] bg-[var(--red)] text-white scale-105'
                    : isDark
                      ? 'border-white/20 text-[#F7F5F0] hover:border-[var(--red)]'
                      : 'border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--red)]'
                } ${isDimmed ? 'opacity-40' : 'opacity-100'}`}
              >
                <Icon size={15} />
              </button>

              {/* Hover Bridge + Popover Card */}
              {isOpen && (
                <div
                  className="absolute bottom-full left-1/2 -translate-x-1/2 pb-3 z-50 w-[min(310px,84vw)]"
                  onMouseEnter={() => {
                    if (closeTimer.current) window.clearTimeout(closeTimer.current);
                  }}
                  onMouseLeave={scheduleClose}
                >
                  <div
                    className="paper-card rounded-xl p-4 text-[#141414] bg-[#F7F5F0] border border-[#E4E1DA] shadow-2xl origin-bottom transition-all duration-200"
                    style={{ transform: 'rotate(-1deg)' }}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.platform === 'linkedin' || item.platform === 'github' ? (
                          <img
                            src={activePortraitUrl}
                            alt={profile.firstName}
                            className="w-9 h-9 rounded-full object-cover object-top border border-[#E4E1DA] bg-white shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#141414] text-[#F7F5F0] flex items-center justify-center shrink-0">
                            <Icon size={15} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-bold tracking-tight truncate">{item.label}</p>
                            {item.platform === 'linkedin' && (
                              <span className="w-2 h-2 rounded-full bg-[var(--red)]" title="Open to work" />
                            )}
                          </div>
                          <p className="font-mono-code text-[10px] text-[#6C6C66] truncate">{item.handle}</p>
                        </div>
                      </div>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono-code text-[10px] uppercase tracking-wider text-[var(--red)] hover:underline shrink-0"
                      >
                        Open
                        <ExternalLink size={11} />
                      </a>
                    </div>

                    {item.platform === 'github' ? (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <p className="font-mono-code text-[10px] text-[#141414] font-medium">
                            {heatmap.total} contributions in the last year*
                          </p>
                        </div>
                        <div
                          className="grid grid-flow-col gap-[2px] overflow-x-auto pb-1"
                          style={{ gridTemplateRows: 'repeat(7, minmax(0, 1fr))' }}
                        >
                          {heatmap.weeks.flat().slice(-210).map((cell) => (
                            <button
                              key={cell.date}
                              type="button"
                              onMouseEnter={() => setHoveredCell(cell)}
                              onFocus={() => setHoveredCell(cell)}
                              aria-label={`${cell.count} contribution${cell.count === 1 ? '' : 's'} - ${cell.label}`}
                              className="w-[7px] h-[7px] rounded-[1.5px] transition-transform hover:scale-125"
                              style={{ backgroundColor: HEATMAP_COLORS[cell.level] }}
                            />
                          ))}
                        </div>
                        <div className="flex items-center justify-between mt-1.5 min-h-[16px]">
                          <p className="font-mono-code text-[10px] text-[#6C6C66]">
                            {hoveredCell
                              ? `${hoveredCell.count} contribution${hoveredCell.count === 1 ? '' : 's'} — ${hoveredCell.label}`
                              : '*Sample rhythm preview'}
                          </p>
                          <div className="flex items-center gap-0.5">
                            {HEATMAP_COLORS.map((c) => (
                              <span key={c} className="w-2 h-2 rounded-[1px]" style={{ backgroundColor: c }} />
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : item.platform === 'linkedin' ? (
                      <div className="space-y-2">
                        <p className="text-[11px] leading-snug text-[#141414]/85">{item.bio}</p>
                        <p className="font-mono-code text-[10px] text-[#6C6C66]">
                          <span className="text-[var(--red)] font-semibold">Open to work</span> · {item.statSecondary}
                        </p>
                        {item.skills && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {item.skills.map((sk) => (
                              <span
                                key={sk}
                                className="px-2 py-0.5 text-[10px] font-mono-code bg-[#EFECE5] border border-[#E4E1DA] rounded-full text-[#141414]"
                              >
                                {sk}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : item.platform === 'x' ? (
                      <div className="space-y-1.5">
                        <p className="micro-label text-[var(--red)]">{item.statPrimary}</p>
                        <p className="text-[11px] leading-relaxed text-[#141414]/85">
                          {item.latestPost || item.bio}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <p className="text-[11px] font-medium text-[#141414]">{item.statPrimary}</p>
                        <p className="font-mono-code text-[10px] text-[#6C6C66]">{item.statSecondary}</p>
                        <p className="text-[11px] leading-snug text-[#6C6C66] pt-1">{item.bio}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
