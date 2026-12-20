import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, RotateCcw } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';

type PackState = 'idle' | 'downloading' | 'done';

export function ResumeDownloadPack() {
  const { profile, education, skills, experience, showToast } = usePortfolio();
  const [packState, setPackState] = useState<PackState>('idle');
  const [hovered, setHovered] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const triggerRealPdfDownload = () => {
    const a = document.createElement('a');
    a.href = profile.resumePdfUrl;
    a.download = 'Tulasiram_Cheedella_Resume.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleStartDownload = () => {
    if (packState === 'downloading') return;
    if (packState === 'done') {
      // Undo lifts clip & resets cleanly
      setPackState('idle');
      setProgress(0);
      return;
    }

    setPackState('downloading');
    setProgress(0);

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setProgress(100);
      setPackState('done');
      triggerRealPdfDownload();
      showToast('Resume PDF download started.');
      return;
    }

    const duration = 2300;
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // Ease out cubic for lively progress fill
      const eased = 1 - Math.pow(1 - t, 3);
      setProgress(Math.round(eased * 100));
      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        setPackState('done');
        triggerRealPdfDownload();
        showToast('Resume PDF ready — download started.');
      }
    };
    rafRef.current = window.requestAnimationFrame(step);
  };

  const merged = packState === 'downloading' || packState === 'done';

  return (
    <div
      className="relative rounded-[28px] bg-[#0F0F0F] text-[#F7F5F0] border border-white/10 p-6 sm:p-8 lg:p-10 overflow-hidden shadow-2xl"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Subtle architectural corner marks */}
      <div className="flex items-center justify-between mb-6">
        <span className="micro-label text-[#8A8A85]">
          Curriculum Vitae <span className="text-[#F0352A]">/</span> Official Pack
        </span>
        <span className="micro-label text-[#F7F5F0]/60">PDF · {profile.resumePageCount} Pages</span>
      </div>

      {/* Stage holding the two live paper previews */}
      <div className="relative h-[250px] sm:h-[290px] flex items-center justify-center my-4">
        {/* Binder clip dropping from top-left when merged */}
        <svg
          width="48"
          height="52"
          viewBox="0 0 48 52"
          aria-hidden="true"
          className="absolute z-30 pointer-events-none transition-all duration-500"
          style={{
            top: merged ? '6px' : '-56px',
            left: 'calc(50% - 92px)',
            opacity: merged ? 1 : 0,
            transform: merged ? 'rotate(-14deg) scale(1)' : 'rotate(-28deg) scale(0.8)',
            transitionTimingFunction: 'cubic-bezier(.22,1,.36,1)',
          }}
        >
          <path
            d="M15 22 L10 8 C10 4 19 4 19 8 L22 22"
            fill="none"
            stroke="#F7F5F0"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M27 22 L30 8 C30 4 39 4 39 8 L34 22"
            fill="none"
            stroke="#F7F5F0"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect x="8" y="20" width="32" height="24" rx="4" fill="#F0352A" stroke="#0F0F0F" strokeWidth="2" />
          <rect x="13" y="26" width="22" height="4" rx="2" fill="#0F0F0F" opacity="0.25" />
        </svg>

        {/* Sheet 2 (back / right) */}
        <div
          className="absolute w-[180px] sm:w-[205px] h-[235px] sm:h-[268px] rounded-md bg-[#EFECE5] text-[#141414] border border-[#D8D4CA] p-3.5 shadow-xl transition-all duration-500 select-none overflow-hidden"
          style={{
            transform: merged
              ? 'translateX(6px) translateY(6px) rotate(3.5deg)'
              : hovered
                ? 'translateX(108px) translateY(4px) rotate(6deg)'
                : 'translateX(88px) translateY(8px) rotate(2.5deg)',
            zIndex: 10,
            transitionTimingFunction: 'cubic-bezier(.22,1,.36,1)',
          }}
        >
          <p className="font-mono-code text-[7px] uppercase tracking-widest text-[#F0352A] mb-1">
            Page 02 / Experience
          </p>
          <div className="h-[1px] bg-[#141414]/15 mb-2" />
          <div className="space-y-2">
            {experience.slice(0, 3).map((exp) => (
              <div key={exp.id}>
                <p className="text-[8px] font-bold leading-tight">{exp.role}</p>
                <p className="text-[7px] text-[#6C6C66]">{exp.org} · {exp.period}</p>
              </div>
            ))}
          </div>
          <p className="font-mono-code text-[7px] uppercase tracking-widest text-[#F0352A] mt-3 mb-1">
            Core Skills
          </p>
          <div className="flex flex-wrap gap-1">
            {skills.slice(0, 3).flatMap((g) => g.items.slice(0, 2)).map((item) => (
              <span
                key={item}
                className="px-1.5 py-0.5 text-[6px] font-mono-code bg-white border border-[#D8D4CA] rounded"
              >
                {item}
              </span>
            ))}
          </div>
        </div>

        {/* Sheet 1 (front / left) */}
        <div
          className="absolute w-[180px] sm:w-[205px] h-[235px] sm:h-[268px] rounded-md bg-[#F7F5F0] text-[#141414] border border-[#D8D4CA] p-3.5 shadow-2xl transition-all duration-500 select-none overflow-hidden"
          style={{
            transform: merged
              ? 'translateX(-4px) translateY(0px) rotate(-1.5deg)'
              : hovered
                ? 'translateX(-108px) translateY(-6px) rotate(-6deg)'
                : 'translateX(-88px) translateY(0px) rotate(-2deg)',
            zIndex: 20,
            transitionTimingFunction: 'cubic-bezier(.22,1,.36,1)',
          }}
        >
          <p className="font-display text-[12px] uppercase tracking-tight leading-none">
            {profile.firstName}
          </p>
          <p className="font-display text-[12px] uppercase tracking-tight leading-none text-[#F0352A] mb-1">
            {profile.lastName}
          </p>
          <p className="font-mono-code text-[6.5px] text-[#6C6C66] mb-2">
            B.Tech AI & ML · Marwadi University
          </p>
          <div className="h-[1px] bg-[#141414]/15 mb-2" />
          <p className="text-[7px] leading-snug text-[#141414]/80 line-clamp-4 mb-2.5">
            {profile.shortBio}
          </p>
          <p className="font-mono-code text-[7px] uppercase tracking-widest text-[#F0352A] mb-1">
            Education
          </p>
          <div className="space-y-1.5">
            {education.slice(0, 2).map((ed) => (
              <div key={ed.id}>
                <p className="text-[7.5px] font-bold leading-tight">{ed.institution}</p>
                <p className="text-[6.5px] text-[#6C6C66]">{ed.grade} · {ed.period}</p>
              </div>
            ))}
          </div>
          <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between border-t border-[#141414]/10 pt-1.5">
            <span className="font-mono-code text-[6px] text-[#6C6C66]">01 / {profile.resumePageCount}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#F0352A]" />
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="mt-4 pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm sm:text-base font-medium text-[#F7F5F0]">
            {profile.firstName.charAt(0) + profile.firstName.slice(1).toLowerCase()}{' '}
            {profile.lastName.charAt(0) + profile.lastName.slice(1).toLowerCase()} — CV pack
          </p>
          <p className="font-mono-code text-[11px] text-[#8A8A85]">
            PDF resume · {profile.resumePageCount} pages · verified certificates on About
          </p>
        </div>

        <button
          type="button"
          onClick={handleStartDownload}
          className="relative overflow-hidden inline-flex items-center justify-center gap-2 rounded-full bg-[#F7F5F0] text-[#141414] px-6 py-3 font-mono-code text-xs uppercase tracking-[0.12em] font-semibold min-w-[168px] transition-transform active:scale-95"
        >
          {/* Red progress fill left -> right */}
          {packState === 'downloading' && (
            <span
              className="absolute inset-y-0 left-0 bg-[#F0352A] transition-[width] duration-75"
              style={{ width: `${progress}%` }}
              aria-hidden="true"
            />
          )}
          <span
            className={`relative z-10 inline-flex items-center gap-2 ${
              packState === 'downloading' ? 'mix-blend-difference text-white' : ''
            }`}
          >
            {packState === 'idle' && (
              <>
                <ArrowDownToLine size={14} />
                <span>Download</span>
              </>
            )}
            {packState === 'downloading' && <span>{progress}% Packing…</span>}
            {packState === 'done' && (
              <>
                <RotateCcw size={14} />
                <span>Undo</span>
              </>
            )}
          </span>
        </button>
      </div>
    </div>
  );
}
