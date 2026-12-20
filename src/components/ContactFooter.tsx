import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Check, Copy, Send } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { formatLocalTime, validateContactForm } from '../utils/portfolioLogic';
import { SocialPopoverRow } from './SocialPopoverRow';

export function ContactFooter() {
  const { profile, submitContactMessage, navigate, showToast } = usePortfolio();
  const [localTime, setLocalTime] = useState(() => formatLocalTime(profile.timezone));
  const [emailCopied, setEmailCopied] = useState(false);
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);

  // Contact form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Live IST clock
  useEffect(() => {
    const id = window.setInterval(() => {
      setLocalTime(formatLocalTime(profile.timezone));
    }, 30000);
    return () => window.clearInterval(id);
  }, [profile.timezone]);

  // Subtle animated signal-red particle stream canvas
  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const particles = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random(),
      y: 0.25 + Math.random() * 0.65,
      vx: 0.0005 + Math.random() * 0.0012,
      r: 1 + Math.random() * 2,
      phase: i * 0.6,
    }));

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (t: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const rgb =
        getComputedStyle(document.documentElement).getPropertyValue('--red-rgb').trim() ||
        '240, 53, 42';
      for (const p of particles) {
        p.x = (p.x + p.vx) % 1;
        const px = p.x * w;
        const py = p.y * h + Math.sin(t * 0.001 + p.phase) * 14;
        const alpha = Math.sin(p.x * Math.PI) * 0.55;
        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = footerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setMouseOffset({ x: nx * -16, y: ny * -10 });
  };

  const handleCopyEmail = () => {
    navigator.clipboard?.writeText(profile.email).catch(() => {});
    setEmailCopied(true);
    showToast('Email copied to clipboard.');
    window.setTimeout(() => setEmailCopied(false), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateContactForm({ name, email, subject, message, honeypot });
    if (!res.valid) {
      setErrors(res.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await submitContactMessage({ name, email, subject, message, source: 'footer' });
      setSubmitted(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      showToast('Message sent — thank you for reaching out.');
    } catch {
      setErrors({ form: 'Could not send message right now. You can also email me directly.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer
      ref={footerRef}
      onMouseMove={handleMouseMove}
      className="relative bg-[#0F0F0F] text-[#F7F5F0] overflow-hidden border-t border-white/10"
    >
      {/* Parallax Upscaled Coder-at-Desk Red-Duotone Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <img
          src={profile.footerImageUrl}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover opacity-35 transition-transform duration-500 ease-out scale-105"
          style={{
            transform: `translate3d(${mouseOffset.x}px, ${mouseOffset.y}px, 0) scale(1.06)`,
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(15,15,15,0.92) 0%, rgba(15,15,15,0.78) 45%, rgba(15,15,15,0.96) 100%)',
          }}
        />
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      </div>

      <div className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pt-20 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-start">
          {/* Left Column: Giant Headline + Details + Social Row */}
          <div className="lg:col-span-7 space-y-8">
            <div>
              <p className="micro-label text-[#8A8A85] mb-4">
                Start a conversation <span className="text-[var(--red)]">/</span>{' '}
                {profile.availability}
              </p>
              <h2 className="font-display text-[clamp(2.8rem,7.2vw,6.4rem)] uppercase tracking-[-0.04em] leading-[0.88]">
                <span className="block text-[#F7F5F0]">LET’S BUILD</span>
                <span className="block text-[var(--red)]">SOMETHING.</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-white/10">
              <div>
                <p className="micro-label text-[#8A8A85] mb-1.5">Email</p>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex items-center gap-2 text-sm sm:text-base font-medium text-[#F7F5F0] hover:text-[var(--red)] transition-colors break-all text-left"
                >
                  <span>{profile.email}</span>
                  {emailCopied ? <Check size={14} className="text-[var(--red)]" /> : <Copy size={14} className="text-[#8A8A85]" />}
                </button>
              </div>
              <div>
                <p className="micro-label text-[#8A8A85] mb-1.5">Phone</p>
                <p className="text-sm font-mono-code text-[#F7F5F0]/70">{profile.phone}</p>
              </div>
              <div>
                <p className="micro-label text-[#8A8A85] mb-1.5">Location & Local Time</p>
                <p className="text-sm text-[#F7F5F0]">
                  {profile.location} ·{' '}
                  <span className="font-mono-code text-[var(--red)]">{localTime} IST</span>
                </p>
              </div>
              <div>
                <p className="micro-label text-[#8A8A85] mb-1.5">Resume</p>
                <button
                  type="button"
                  onClick={() => navigate('/about#resume-pack')}
                  className="text-sm text-[#F7F5F0] underline underline-offset-4 hover:text-[var(--red)] transition-colors"
                >
                  Download CV Pack ({profile.resumePageCount} pages)
                </button>
              </div>
            </div>

            <div className="pt-2">
              <SocialPopoverRow variant="dark" />
            </div>
          </div>

          {/* Right Column: Working Validated Contact Form */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-[#161616]/90 backdrop-blur-md border border-white/10 p-6 sm:p-7 shadow-2xl">
              <div className="flex items-center justify-between mb-5">
                <p className="micro-label text-[var(--red)]">Send a note</p>
                <span className="w-2 h-2 rounded-full bg-[var(--red)]" />
              </div>

              {submitted ? (
                <div className="py-8 space-y-3">
                  <p className="font-display text-2xl uppercase text-[#F7F5F0]">Received.</p>
                  <span className="red-rule" />
                  <p className="text-sm text-[#A3A39C]">
                    Thanks for writing in! I will read your note and reply to your email soon.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="mt-3 micro-label text-[var(--red)] hover:underline"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  {/* Honeypot field */}
                  <input
                    type="text"
                    name="company_website"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    className="hidden"
                    aria-hidden="true"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="cf-name" className="sr-only">
                        Name
                      </label>
                      <input
                        id="cf-name"
                        type="text"
                        placeholder="Your name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full rounded-lg bg-white/5 border border-white/12 px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-[#8A8A85] focus:border-[var(--red)] focus:outline-none"
                      />
                      {errors.name && <p className="mt-1 text-[11px] text-[#FF6B62]">{errors.name}</p>}
                    </div>
                    <div>
                      <label htmlFor="cf-email" className="sr-only">
                        Email
                      </label>
                      <input
                        id="cf-email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-lg bg-white/5 border border-white/12 px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-[#8A8A85] focus:border-[var(--red)] focus:outline-none"
                      />
                      {errors.email && <p className="mt-1 text-[11px] text-[#FF6B62]">{errors.email}</p>}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="cf-subject" className="sr-only">
                      Subject
                    </label>
                    <input
                      id="cf-subject"
                      type="text"
                      placeholder="Subject (internship, project, collaboration…)"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full rounded-lg bg-white/5 border border-white/12 px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-[#8A8A85] focus:border-[var(--red)] focus:outline-none"
                    />
                    {errors.subject && <p className="mt-1 text-[11px] text-[#FF6B62]">{errors.subject}</p>}
                  </div>

                  <div>
                    <label htmlFor="cf-message" className="sr-only">
                      Message
                    </label>
                    <textarea
                      id="cf-message"
                      rows={4}
                      placeholder="Write your message…"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="w-full rounded-lg bg-white/5 border border-white/12 px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-[#8A8A85] focus:border-[var(--red)] focus:outline-none resize-none"
                    />
                    {errors.message && <p className="mt-1 text-[11px] text-[#FF6B62]">{errors.message}</p>}
                  </div>

                  {errors.form && <p className="text-xs text-[#FF6B62]">{errors.form}</p>}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="group w-full inline-flex items-center justify-between rounded-full bg-[#F7F5F0] text-[#141414] pl-5 pr-1.5 py-1.5 micro-label font-semibold hover:bg-[var(--red)] hover:text-white transition-colors disabled:opacity-60"
                  >
                    <span>{submitting ? 'Sending…' : 'Send message'}</span>
                    <span className="w-8 h-8 rounded-full bg-[var(--red)] text-white group-hover:bg-white group-hover:text-[var(--red)] flex items-center justify-center transition-colors">
                      <Send size={13} />
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Copyright Row */}
        <div className="mt-16 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-[11px] font-mono-code text-[#8A8A85]">
          <p>© {new Date().getFullYear()} {profile.fullLegalName}. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => navigate('/admin')} className="hover:text-[var(--red)] transition-colors">
              Admin
            </button>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-1.5 text-[#F7F5F0] hover:text-[var(--red)] transition-colors"
            >
              <span>Back to top</span>
              <ArrowUp size={13} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
