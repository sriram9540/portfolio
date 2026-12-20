import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDownToLine, CheckCircle2, Lock, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { ResumeDownloadPurpose } from '../types';
import { RESUME_PURPOSES, validateResumeDownloadForm } from '../utils/portfolioLogic';

type PackState = 'idle' | 'downloading' | 'done';

export function ResumeDownloadPack() {
  const {
    profile,
    education,
    skills,
    experience,
    currentPath,
    siteSettings,
    user,
    verifyVisitorWithGoogle,
    signOutVisitor,
    recordResumeDownload,
    showToast,
  } = usePortfolio();
  const [packState, setPackState] = useState<PackState>('idle');
  const [hovered, setHovered] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);

  // Access gate modal state
  const [gateOpen, setGateOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState<ResumeDownloadPurpose>('Hiring / Recruiting');
  const [note, setNote] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const verifiedUser = user && user.emailVerified && user.email ? user : null;
  const verificationRequired = siteSettings.requireEmailVerification;

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    if (!gateOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setGateOpen(false);
      }
    };
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - html.clientWidth;

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }
    window.addEventListener('keydown', onKey);
    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.paddingRight = prevBodyPaddingRight;
      window.removeEventListener('keydown', onKey);
    };
  }, [gateOpen, submitting]);

  const triggerRealPdfDownload = () => {
    const a = document.createElement('a');
    a.href = profile.resumePdfUrl;
    a.download = 'Tulasiram_Cheedella_Resume.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const startPackAnimationAndDownload = () => {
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

  const handlePrimaryClick = () => {
    if (packState === 'downloading') return;
    if (packState === 'done') {
      // Undo lifts clip & resets cleanly
      setPackState('idle');
      setProgress(0);
      return;
    }
    setFormErrors({});
    setSubmitError('');
    setGateOpen(true);
  };

  const handleVerifyGoogle = async () => {
    setVerifying(true);
    setSubmitError('');
    try {
      const authed = await verifyVisitorWithGoogle();
      if (authed?.email) {
        setEmail(authed.email);
        if (!name.trim() && authed.displayName) setName(authed.displayName);
        setFormErrors((prev) => ({ ...prev, email: '' }));
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleGateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveEmail = verifiedUser?.email || email;
    if (verificationRequired && !verifiedUser) {
      setFormErrors({ email: 'Please verify your email with Firebase (Google) before downloading.' });
      return;
    }
    const validation = validateResumeDownloadForm({ email: effectiveEmail, name, purpose, note });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors({});
    setSubmitError('');
    setSubmitting(true);
    try {
      await recordResumeDownload({
        email: effectiveEmail,
        name: name || verifiedUser?.displayName || '',
        purpose,
        note,
        sourcePage: currentPath || '/',
      });
      setGateOpen(false);
      setNote('');
      startPackAnimationAndDownload();
    } catch {
      setSubmitError(
        verificationRequired
          ? 'Could not verify and save your request. Please make sure your Google email is verified and try again.'
          : 'Could not save your details right now. Please try again in a moment.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const merged = packState === 'downloading' || packState === 'done';

  return (
    <>
      <div
        className="relative rounded-[28px] bg-[#0F0F0F] text-[#F7F5F0] border border-white/10 p-6 sm:p-8 lg:p-10 overflow-hidden shadow-2xl"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Subtle architectural corner marks */}
        <div className="flex items-center justify-between mb-6">
          <span className="micro-label text-[#8A8A85]">
            Curriculum Vitae <span className="text-[var(--red)]">/</span> Official Pack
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
            <rect x="8" y="20" width="32" height="24" rx="4" fill="var(--red)" stroke="#0F0F0F" strokeWidth="2" />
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
            <p className="font-mono-code text-[7px] uppercase tracking-widest text-[var(--red)] mb-1">
              Page 02 / Experience
            </p>
            <div className="h-[1px] bg-[#141414]/15 mb-2" />
            <div className="space-y-2">
              {experience.slice(0, 3).map((exp) => (
                <div key={exp.id}>
                  <p className="text-[8px] font-bold leading-tight">{exp.role}</p>
                  <p className="text-[7px] text-[#6C6C66]">
                    {exp.org} · {exp.period}
                  </p>
                </div>
              ))}
            </div>
            <p className="font-mono-code text-[7px] uppercase tracking-widest text-[var(--red)] mt-3 mb-1">
              Core Skills
            </p>
            <div className="flex flex-wrap gap-1">
              {skills
                .slice(0, 3)
                .flatMap((g) => g.items.slice(0, 2))
                .map((item) => (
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
            <p className="font-display text-[12px] uppercase tracking-tight leading-none text-[var(--red)] mb-1">
              {profile.lastName}
            </p>
            <p className="font-mono-code text-[6.5px] text-[#6C6C66] mb-2">
              B.Tech AI & ML · Marwadi University
            </p>
            <div className="h-[1px] bg-[#141414]/15 mb-2" />
            <p className="text-[7px] leading-snug text-[#141414]/80 line-clamp-4 mb-2.5">
              {profile.shortBio}
            </p>
            <p className="font-mono-code text-[7px] uppercase tracking-widest text-[var(--red)] mb-1">
              Education
            </p>
            <div className="space-y-1.5">
              {education.slice(0, 2).map((ed) => (
                <div key={ed.id}>
                  <p className="text-[7.5px] font-bold leading-tight">{ed.institution}</p>
                  <p className="text-[6.5px] text-[#6C6C66]">
                    {ed.grade} · {ed.period}
                  </p>
                </div>
              ))}
            </div>
            <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between border-t border-[#141414]/10 pt-1.5">
              <span className="font-mono-code text-[6px] text-[#6C6C66]">
                01 / {profile.resumePageCount}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--red)]" />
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
              PDF resume · {profile.resumePageCount} pages · quick email &amp; purpose check
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrimaryClick}
            className="relative overflow-hidden inline-flex items-center justify-center gap-2 rounded-full bg-[#F7F5F0] text-[#141414] px-6 py-3 font-mono-code text-xs uppercase tracking-[0.12em] font-semibold min-w-[168px] transition-transform active:scale-95"
          >
            {/* Red progress fill left -> right */}
            {packState === 'downloading' && (
              <span
                className="absolute inset-y-0 left-0 bg-[var(--red)] transition-[width] duration-75"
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

      {/* Editorial Resume Access Gate Modal */}
      {gateOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 bg-[#0F0F0F]/75 backdrop-blur-sm overscroll-contain overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-labelledby="resume-gate-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !submitting) setGateOpen(false);
            }}
          >
          <div className="relative w-full max-w-lg rounded-[24px] bg-[var(--surface,#F7F5F0)] text-[var(--ink,#141414)] border border-[var(--hairline,#E4E1DA)] shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto overscroll-contain">
            <button
              type="button"
              onClick={() => !submitting && setGateOpen(false)}
              aria-label="Close download form"
              className="absolute top-5 right-5 w-9 h-9 rounded-full border border-[var(--hairline,#E4E1DA)] flex items-center justify-center text-[var(--muted)] hover:border-[var(--red)] hover:text-[var(--red)] transition-colors"
            >
              <X size={16} />
            </button>

            <div className="space-y-2 mb-6 pr-10">
              <p className="micro-label text-[var(--red)] inline-flex items-center gap-1.5">
                <Lock size={11} />
                <span>Resume Request</span>
                <span className="text-[var(--muted)]">/</span>
                <span className="text-[var(--muted)]">PDF · {profile.resumePageCount} Pages</span>
              </p>
              <h2
                id="resume-gate-title"
                className="font-display text-2xl sm:text-3xl uppercase tracking-tight leading-[0.95]"
              >
                Before you download
              </h2>
              <div className="w-10 h-[3px] bg-[var(--red)]" />
              <p className="text-sm text-[var(--muted)] pt-1">
                Share your email and how you plan to use this CV. Your PDF packs and downloads right
                away.
              </p>
            </div>

            <form onSubmit={handleGateSubmit} noValidate className="space-y-4">
              {/* Email + Firebase Verification */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="resume-gate-email"
                    className="micro-label text-[var(--ink)] block"
                  >
                    {verificationRequired ? 'Verified Email (Firebase)' : 'Work or Personal Email'}{' '}
                    <span className="text-[var(--red)]">*</span>
                  </label>
                  {verificationRequired && (
                    <span className="font-mono-code text-[10px] uppercase tracking-[0.08em] text-[var(--red)]">
                      Required
                    </span>
                  )}
                </div>

                {verifiedUser ? (
                  <div className="rounded-xl border border-emerald-600/35 bg-emerald-500/10 px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--ink)] truncate">
                          {verifiedUser.email}
                        </p>
                        <p className="font-mono-code text-[10px] uppercase tracking-[0.08em] text-emerald-700 dark:text-emerald-400">
                          Verified via Firebase Google Auth
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        signOutVisitor().catch(() => {});
                        setEmail('');
                      }}
                      className="font-mono-code text-[10px] uppercase tracking-[0.08em] text-[var(--muted)] hover:text-[var(--red)] shrink-0"
                    >
                      Switch
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {!verificationRequired && (
                      <input
                        id="resume-gate-email"
                        type="email"
                        required
                        autoFocus
                        autoComplete="email"
                        placeholder="you@company.com"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (formErrors.email) {
                            setFormErrors((prev) => ({ ...prev, email: '' }));
                          }
                        }}
                        className="w-full rounded-xl border border-[var(--hairline)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/60 focus:outline-none focus:border-[var(--red)] transition-colors"
                      />
                    )}
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={handleVerifyGoogle}
                      className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-mono-code text-xs uppercase tracking-[0.08em] transition-colors disabled:opacity-60 ${
                        verificationRequired
                          ? 'bg-[#141414] text-[#F7F5F0] dark:bg-[#F7F5F0] dark:text-[#141414] hover:bg-[var(--red)] hover:text-white'
                          : 'border border-[var(--hairline)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--red)]'
                      }`}
                    >
                      <ShieldCheck size={14} />
                      <span>
                        {verifying
                          ? 'Opening Firebase Google Sign-In…'
                          : verificationRequired
                            ? 'Verify Email with Google (Firebase)'
                            : 'Optional: Verify with Google'}
                      </span>
                    </button>
                  </div>
                )}

                {formErrors.email && (
                  <p className="text-xs text-[var(--red)]" role="alert">
                    {formErrors.email}
                  </p>
                )}
              </div>

              {/* Optional Name / Org */}
              <div className="space-y-1.5">
                <label htmlFor="resume-gate-name" className="micro-label text-[var(--muted)] block">
                  Name / Organization (Optional)
                </label>
                <input
                  id="resume-gate-name"
                  type="text"
                  autoComplete="name"
                  placeholder="e.g., Priya Nair · Acme AI"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={120}
                  className="w-full rounded-xl border border-[var(--hairline)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/60 focus:outline-none focus:border-[var(--red)] transition-colors"
                />
                {formErrors.name && <p className="text-xs text-[var(--red)]">{formErrors.name}</p>}
              </div>

              {/* Purpose Chips */}
              <div className="space-y-2">
                <span className="micro-label text-[var(--ink)] block">
                  Purpose of Downloading <span className="text-[var(--red)]">*</span>
                </span>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Download purpose">
                  {RESUME_PURPOSES.map((opt) => {
                    const active = purpose === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setPurpose(opt);
                          if (formErrors.purpose) {
                            setFormErrors((prev) => ({ ...prev, purpose: '' }));
                          }
                        }}
                        className={`px-3.5 py-2 rounded-full font-mono-code text-[11px] uppercase tracking-[0.06em] border transition-colors ${
                          active
                            ? 'bg-[var(--red)] border-[var(--red)] text-white'
                            : 'border-[var(--hairline)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--red)]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {formErrors.purpose && (
                  <p className="text-xs text-[var(--red)]" role="alert">
                    {formErrors.purpose}
                  </p>
                )}
              </div>

              {/* Optional Note */}
              <div className="space-y-1.5">
                <label htmlFor="resume-gate-note" className="micro-label text-[var(--muted)] block">
                  Short Note (Optional)
                </label>
                <textarea
                  id="resume-gate-note"
                  rows={2}
                  maxLength={500}
                  placeholder="Role title, project idea, or quick context…"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded-xl border border-[var(--hairline)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/60 focus:outline-none focus:border-[var(--red)] transition-colors resize-none"
                />
                {formErrors.note && <p className="text-xs text-[var(--red)]">{formErrors.note}</p>}
              </div>

              {submitError && (
                <p className="text-xs text-[var(--red)] bg-[var(--red)]/10 rounded-lg px-3.5 py-2.5" role="alert">
                  {submitError}
                </p>
              )}

              <p className="font-mono-code text-[10px] uppercase tracking-[0.08em] text-[var(--muted)]">
                Private log — shared only with Tulasiram Cheedella.
              </p>

              <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setGateOpen(false)}
                  className="px-5 py-2.5 rounded-full border border-[var(--hairline)] micro-label text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--ink)] transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#141414] text-[#F7F5F0] dark:bg-[#F7F5F0] dark:text-[#141414] hover:bg-[var(--red)] hover:text-white micro-label font-semibold transition-colors disabled:opacity-60"
                >
                  <ArrowDownToLine size={13} />
                  <span>{submitting ? 'Saving…' : 'Unlock & Download PDF'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
