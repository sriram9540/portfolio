import { useState } from 'react';
import { Award, ExternalLink, FileText, GraduationCap } from 'lucide-react';
import { ResumeDownloadPack } from '../components/ResumeDownloadPack';
import { SeoHead } from '../components/SeoHead';
import { SocialPopoverRow } from '../components/SocialPopoverRow';
import { usePortfolio } from '../context/PortfolioContext';
import { CertificationItem } from '../types';

const CERT_CATEGORIES: ('All' | CertificationItem['category'])[] = [
  'All',
  'AI & Tools',
  'Programming',
  'Data & DSA',
  'Communication',
];

export function AboutPage() {
  const { profile, activePortraitUrl, education, experience, skills, certifications } = usePortfolio();
  const [certFilter, setCertFilter] = useState<'All' | CertificationItem['category']>('All');

  const visibleCerts = certifications.filter((c) =>
    certFilter === 'All' ? true : c.category === certFilter,
  );

  return (
    <div className="paper-grain">
      <SeoHead
        title={`About — ${profile.firstName} ${profile.lastName}`}
        description={`Education, experience, skills, and verified certifications of ${profile.fullLegalName}.`}
      />

      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10 py-14 lg:py-20 space-y-20">
        {/* Hero Intro */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 space-y-6">
            <p className="micro-label text-[var(--red)]">
              About <span className="text-[var(--muted)]">/</span> {profile.fullLegalName}
            </p>
            <h1 className="font-display text-[clamp(2.8rem,7vw,6rem)] uppercase tracking-[-0.04em] leading-[0.9] text-[var(--ink)]">
              Curious builder.
              <br />
              <span className="text-[var(--red)]">Strong foundations.</span>
            </h1>
            <span className="red-rule" />
            <p className="text-base sm:text-lg leading-relaxed text-[var(--muted)] max-w-2xl">
              {profile.extendedBio}
            </p>
            <div className="pt-2">
              <SocialPopoverRow />
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="paper-card rounded-2xl overflow-hidden bg-[var(--surface-alt)]">
              <img
                src={activePortraitUrl}
                alt={profile.fullLegalName}
                className="w-full aspect-[3/4] object-contain object-bottom pt-4 px-2"
              />
              <div className="p-4 border-t border-[var(--hairline)] bg-[var(--surface)]">
                <p className="micro-label text-[var(--red)] mb-1">Marwadi University</p>
                <p className="text-sm font-medium text-[var(--ink)]">{profile.degree}</p>
                <p className="font-mono-code text-[11px] text-[var(--muted)] mt-1">
                  {profile.location}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Key Facts Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-y border-[var(--hairline)] py-8">
          <div>
            <p className="font-display text-4xl text-[var(--red)]">9.6/10</p>
            <p className="micro-label text-[var(--muted)] mt-1">B.Tech 1st Year GPA</p>
          </div>
          <div>
            <p className="font-display text-4xl text-[var(--ink)]">96.8%</p>
            <p className="micro-label text-[var(--muted)] mt-1">Class 12 PCM Score</p>
          </div>
          <div>
            <p className="font-display text-4xl text-[var(--ink)]">2×</p>
            <p className="micro-label text-[var(--muted)] mt-1">Campus Ambassador</p>
          </div>
          <div>
            <p className="font-display text-4xl text-[var(--ink)]">{certifications.length}</p>
            <p className="micro-label text-[var(--muted)] mt-1">Verified Certificates</p>
          </div>
        </section>

        {/* Experience & Leadership Timeline */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <p className="micro-label text-[var(--red)] mb-2">Timeline</p>
            <h2 className="font-display text-3xl sm:text-4xl uppercase tracking-[-0.03em] text-[var(--ink)]">
              Experience & Campus Roles
            </h2>
            <span className="red-rule mt-4" />
          </div>
          <div className="lg:col-span-8 space-y-6">
            {experience.map((exp) => (
              <div
                key={exp.id}
                className="paper-card rounded-2xl p-6 space-y-3 border-l-4 border-l-[var(--red)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="micro-label text-[var(--red)]">
                      {exp.type === 'leadership' ? 'Leadership' : 'Training'}
                    </p>
                    <h3 className="font-display text-xl sm:text-2xl uppercase tracking-tight text-[var(--ink)] mt-0.5">
                      {exp.role}
                    </h3>
                    <p className="text-sm font-medium text-[var(--muted)]">
                      {exp.org} · {exp.location}
                    </p>
                  </div>
                  <span className="font-mono-code text-xs text-[var(--muted)]">{exp.period}</span>
                </div>
                <ul className="space-y-1.5 text-sm text-[var(--ink)]/85 list-disc list-inside">
                  {exp.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
                {exp.certificateRef && (
                  <p className="font-mono-code text-[11px] text-[var(--muted)] pt-1">
                    Credential ID: {exp.certificateRef}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Education */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <p className="micro-label text-[var(--red)] mb-2">Academics</p>
            <h2 className="font-display text-3xl sm:text-4xl uppercase tracking-[-0.03em] text-[var(--ink)]">
              Education
            </h2>
            <span className="red-rule mt-4" />
          </div>
          <div className="lg:col-span-8 space-y-4">
            {education.map((ed) => (
              <div key={ed.id} className="paper-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[var(--red)]">
                    <GraduationCap size={16} />
                    <span className="micro-label">{ed.period}</span>
                  </div>
                  <h3 className="font-display text-xl uppercase text-[var(--ink)]">
                    {ed.institution}
                  </h3>
                  <p className="text-sm text-[var(--muted)]">{ed.program}</p>
                </div>
                <div className="sm:text-right shrink-0">
                  <p className="font-display text-2xl text-[var(--red)]">{ed.grade}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Skills Grouped */}
        <section className="space-y-8">
          <div>
            <p className="micro-label text-[var(--red)] mb-2">Capabilities</p>
            <h2 className="font-display text-3xl sm:text-4xl uppercase tracking-[-0.03em] text-[var(--ink)]">
              Skills & Languages
            </h2>
            <span className="red-rule mt-3" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {skills.map((grp) => (
              <div key={grp.group} className="paper-card rounded-2xl p-6 space-y-3">
                <p className="micro-label text-[var(--red)]">{grp.group}</p>
                <div className="flex flex-wrap gap-2">
                  {grp.items.map((item) => (
                    <span
                      key={item}
                      className="px-3 py-1.5 text-xs font-mono-code rounded-md bg-[var(--surface-alt)] border border-[var(--hairline)] text-[var(--ink)]"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Certifications with PDF Links */}
        <section className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="micro-label text-[var(--red)] mb-2">Credentials</p>
              <h2 className="font-display text-3xl sm:text-4xl uppercase tracking-[-0.03em] text-[var(--ink)]">
                Certifications ({certifications.length})
              </h2>
              <span className="red-rule mt-3" />
            </div>

            <div className="flex flex-wrap gap-2">
              {CERT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCertFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-full micro-label border transition-colors ${
                    certFilter === cat
                      ? 'bg-[var(--red)] border-[var(--red)] text-white'
                      : 'border-[var(--hairline)] text-[var(--muted)] hover:border-[var(--red)] hover:text-[var(--ink)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleCerts.map((cert) => (
              <div
                key={cert.id}
                className="paper-card rounded-xl p-5 flex items-start justify-between gap-4 hover:border-[var(--red)]/50 transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <Award size={14} className="text-[var(--red)] shrink-0" />
                    <span className="micro-label text-[var(--muted)]">{cert.date}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[var(--ink)] leading-snug">
                    {cert.title}
                  </h3>
                  <p className="text-xs text-[var(--muted)]">{cert.issuer}</p>
                  {cert.details && (
                    <p className="font-mono-code text-[11px] text-[var(--ink)]/75">{cert.details}</p>
                  )}
                  {cert.credentialId && (
                    <p className="font-mono-code text-[10px] text-[var(--muted)] break-all">
                      ID: {cert.credentialId}
                    </p>
                  )}
                </div>

                {cert.pdfUrl ? (
                  <a
                    href={cert.pdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 shrink-0 px-3 py-1.5 rounded-full border border-[var(--hairline)] micro-label text-[var(--ink)] hover:border-[var(--red)] hover:text-[var(--red)] transition-colors"
                  >
                    <FileText size={12} />
                    <span>PDF</span>
                    <ExternalLink size={10} />
                  </a>
                ) : (
                  <span className="micro-label text-[var(--muted)] shrink-0">On CV</span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Resume Download Pack */}
        <section id="resume-pack" className="pt-4">
          <ResumeDownloadPack />
        </section>
      </div>
    </div>
  );
}
