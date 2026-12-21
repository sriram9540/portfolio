import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Download,
  Eye,
  FileSpreadsheet,
  Inbox,
  LogOut,
  Palette,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  CredentialsAdminTab,
  ProjectsAdminTab,
  SocialsAdminTab,
  UpdatesAdminTab,
} from '../components/AdminContentEditors';
import { PortraitCutoutStudio } from '../components/PortraitCutoutStudio';
import { SeoHead } from '../components/SeoHead';
import { usePortfolio } from '../context/PortfolioContext';
import { ADMIN_EMAIL } from '../data/seed';
import { SiteSettings, ThemeMode, UpdateCategory, UpdateEntry } from '../types';
import {
  DEFAULT_SITE_SETTINGS,
  THEME_PRESETS,
  buildPortfolioViewExcelRows,
  buildResumeDownloadExcelRows,
  isValidHexColor,
  slugify,
  validateUpdateDraft,
} from '../utils/portfolioLogic';

type AdminTab =
  | 'quick'
  | 'profile'
  | 'credentials'
  | 'projects'
  | 'updates'
  | 'socials'
  | 'inbox'
  | 'downloads'
  | 'viewers'
  | 'settings';

export function AdminPage() {
  const {
    authReady,
    user,
    isAdmin,
    signInAsAdmin,
    signOutAdmin,
    profile,
    projects,
    roadmapNodes,
    updates,
    socials,
    certifications,
    education,
    experience,
    skills,
    messages,
    resumeDownloads,
    portfolioViews,
    siteSettings,
    portraitOverride,
    activePortraitUrl,
    saveProfile,
    savePortraitOverride,
    resetPortraitOverride,
    saveProject,
    deleteProject,
    saveUpdate,
    deleteUpdate,
    saveSocial,
    saveCertifications,
    saveEducation,
    saveExperience,
    saveSkills,
    saveSiteSettings,
    previewSiteSettings,
    toggleMessageRead,
    deleteMessage,
    deleteResumeDownload,
    deletePortfolioView,
    seedInitialDataToCloud,
    loadMessages,
    loadResumeDownloads,
    loadPortfolioViews,
    exportBackupJson,
    navigate,
    showToast,
  } = usePortfolio();

  const [tab, setTab] = useState<AdminTab>('quick');

  // Quick-Post state (<30s post from phone)
  const [qpTitle, setQpTitle] = useState('');
  const [qpCategory, setQpCategory] = useState<UpdateCategory>('Achievement');
  const [qpExcerpt, setQpExcerpt] = useState('');
  const [qpBody, setQpBody] = useState('');
  const [qpDate, setQpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [qpFeatured, setQpFeatured] = useState(true);
  const [qpError, setQpError] = useState('');

  // Profile editor state
  const [profDraft, setProfDraft] = useState(profile);
  const [profBusy, setProfBusy] = useState(false);

  useEffect(() => {
    setProfDraft(profile);
  }, [profile]);

  const handleSaveProfile = async () => {
    if (profDraft.firstName.trim().length < 1 || profDraft.headline.trim().length < 2) {
      showToast('First name and headline are required.', 'error');
      return;
    }
    try {
      setProfBusy(true);
      await saveProfile(profDraft);
    } finally {
      setProfBusy(false);
    }
  };

  const setProf = <K extends keyof typeof profDraft>(key: K, value: (typeof profDraft)[K]) =>
    setProfDraft((prev) => ({ ...prev, [key]: value }));

  const handleQuickPost = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateUpdateDraft({
      title: qpTitle,
      excerpt: qpExcerpt,
      body: qpBody || qpExcerpt,
      date: qpDate,
    });
    if (!res.valid) {
      setQpError(Object.values(res.errors)[0] || 'Check form fields.');
      return;
    }
    setQpError('');
    const slug = slugify(qpTitle) || `entry-${Date.now()}`;
    const entry: UpdateEntry = {
      id: `upd-${Date.now()}`,
      slug,
      title: qpTitle.trim(),
      category: qpCategory,
      date: qpDate,
      year: qpDate.slice(0, 4),
      excerpt: qpExcerpt.trim(),
      body: (qpBody || qpExcerpt).trim(),
      featured: qpFeatured,
      tags: [qpCategory],
    };
    await saveUpdate(entry);
    setQpTitle('');
    setQpExcerpt('');
    setQpBody('');
  };

  const handleExportJson = () => {
    const blob = new Blob([exportBackupJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tulasiram-portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded.');
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const dlRows = buildResumeDownloadExcelRows(resumeDownloads);
    const dlSheet = XLSX.utils.json_to_sheet(
      dlRows.length > 0
        ? dlRows
        : [
            {
              Date: '',
              Email: '',
              Verified: '',
              'Name / Org': '',
              Purpose: '',
              Note: '',
              'Source Page': '',
            },
          ],
    );
    dlSheet['!cols'] = [
      { wch: 22 },
      { wch: 30 },
      { wch: 14 },
      { wch: 22 },
      { wch: 24 },
      { wch: 36 },
      { wch: 16 },
    ];
    XLSX.utils.book_append_sheet(wb, dlSheet, 'Resume Downloads');

    const viewRows = buildPortfolioViewExcelRows(portfolioViews);
    const viewSheet = XLSX.utils.json_to_sheet(
      viewRows.length > 0
        ? viewRows
        : [
            {
              Date: '',
              'Page Path': '',
              Device: '',
              Referrer: '',
            },
          ],
    );
    viewSheet['!cols'] = [{ wch: 22 }, { wch: 24 }, { wch: 12 }, { wch: 36 }];
    XLSX.utils.book_append_sheet(wb, viewSheet, 'Portfolio Viewers');

    const msgRows = messages.map((m) => ({
      Date: m.createdAt ? new Date(m.createdAt).toLocaleString('en-IN') : '',
      Name: m.name,
      Email: m.email,
      Subject: m.subject,
      Message: m.message,
      Status: m.read ? 'Read' : 'Unread',
      Source: m.source || 'portfolio',
    }));
    const msgSheet = XLSX.utils.json_to_sheet(
      msgRows.length > 0
        ? msgRows
        : [
            {
              Date: '',
              Name: '',
              Email: '',
              Subject: '',
              Message: '',
              Status: '',
              Source: '',
            },
          ],
    );
    msgSheet['!cols'] = [
      { wch: 22 },
      { wch: 20 },
      { wch: 28 },
      { wch: 26 },
      { wch: 44 },
      { wch: 10 },
      { wch: 14 },
    ];
    XLSX.utils.book_append_sheet(wb, msgSheet, 'Contact Messages');

    const filename = `tulasiram-portfolio-analytics-${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(wb, filename);
    showToast('Excel workbook (.xlsx) downloaded.');
  };

  if (!authReady) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="micro-label text-[var(--muted)]">Checking session…</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="paper-grain min-h-[70vh] flex items-center justify-center px-5 py-16">
        <SeoHead title="Admin CMS — Private" description="Owner-only content manager." />
        <div className="max-w-md w-full paper-card rounded-2xl p-8 space-y-6 text-center">
          <div className="w-12 h-12 rounded-full bg-[var(--red)]/12 text-[var(--red)] mx-auto flex items-center justify-center">
            <ShieldCheck size={22} />
          </div>
          <div className="space-y-2">
            <p className="micro-label text-[var(--red)]">Private Owner CMS</p>
            <h1 className="font-display text-3xl uppercase text-[var(--ink)]">Sign in to manage</h1>
            <p className="text-sm text-[var(--muted)]">
              Editing is strictly restricted to <span className="font-mono-code text-xs text-[var(--ink)]">{ADMIN_EMAIL}</span>.
            </p>
          </div>
          {user && !isAdmin && (
            <p className="text-xs text-[var(--red)] bg-[var(--red)]/10 rounded-lg p-3">
              Signed in as {user.email}, which does not have owner permissions.
            </p>
          )}
          <div className="space-y-3">
            <button
              type="button"
              onClick={signInAsAdmin}
              className="w-full rounded-full bg-[#141414] text-[#F7F5F0] dark:bg-[#F7F5F0] dark:text-[#141414] py-3 micro-label font-semibold hover:bg-[var(--red)] hover:text-white transition-colors"
            >
              Sign in with Google
            </button>
            {user && (
              <button
                type="button"
                onClick={signOutAdmin}
                className="w-full py-2 micro-label text-[var(--muted)] hover:text-[var(--red)]"
              >
                Sign out
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const unreadCount = messages.filter((m) => !m.read).length;

  return (
    <div className="paper-grain">
      <SeoHead title="Admin CMS — Tulasiram Portfolio" description="Manage portfolio content." />

      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10 py-10 lg:py-14 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--hairline)] pb-6">
          <div>
            <p className="micro-label text-[var(--red)]">Owner CMS · {user?.email}</p>
            <h1 className="font-display text-3xl sm:text-4xl uppercase text-[var(--ink)]">
              Portfolio Control
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={seedInitialDataToCloud}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--hairline)] micro-label hover:border-[var(--red)]"
            >
              <CloudUpload size={13} /> Sync to Cloud
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--red)] text-[var(--red)] micro-label hover:bg-[var(--red)] hover:text-white transition-colors"
            >
              <FileSpreadsheet size={13} /> Export Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--hairline)] micro-label hover:border-[var(--red)]"
            >
              <Download size={13} /> Backup JSON
            </button>
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="px-3.5 py-2 rounded-full bg-[#141414] text-[#F7F5F0] micro-label hover:bg-[var(--red)]"
            >
              Edit Roadmap →
            </button>
            <button
              type="button"
              onClick={signOutAdmin}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-full text-[var(--muted)] micro-label hover:text-[var(--red)]"
            >
              <LogOut size={13} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'quick', label: 'Quick Post' },
              { id: 'profile', label: 'Profile & Hero' },
              {
                id: 'credentials',
                label: `Credentials (${certifications.length + education.length + experience.length + skills.length})`,
              },
              { id: 'projects', label: `Projects (${projects.length})` },
              { id: 'updates', label: `Updates (${updates.length})` },
              { id: 'socials', label: 'Socials' },
              { id: 'inbox', label: `Inbox (${unreadCount})` },
              { id: 'downloads', label: `Downloads (${resumeDownloads.length})` },
              { id: 'viewers', label: `Viewers (${portfolioViews.length})` },
              { id: 'settings', label: 'Theme & Settings' },
            ] as { id: AdminTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                if (t.id === 'inbox') loadMessages().catch(() => {});
                if (t.id === 'downloads') loadResumeDownloads().catch(() => {});
                if (t.id === 'viewers') loadPortfolioViews().catch(() => {});
              }}
              className={`px-4 py-2 rounded-full micro-label border transition-colors ${
                tab === t.id
                  ? 'bg-[var(--red)] border-[var(--red)] text-white'
                  : 'border-[var(--hairline)] text-[var(--muted)] hover:border-[var(--red)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab Panels */}
        {tab === 'quick' && (
          <form onSubmit={handleQuickPost} className="paper-card rounded-2xl p-6 sm:p-8 space-y-4 max-w-2xl">
            <h2 className="font-display text-2xl uppercase">Quick-Post Update</h2>
            <p className="text-xs text-[var(--muted)]">
              Posts instantly appear in /updates and feed the Home “Today’s Log” typewriter card.
            </p>
            <input
              type="text"
              placeholder="Headline (e.g., Finished Kaggle Titanic Baseline)"
              value={qpTitle}
              onChange={(e) => setQpTitle(e.target.value)}
              className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={qpCategory}
                onChange={(e) => setQpCategory(e.target.value as UpdateCategory)}
                className="rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
              >
                <option>Achievement</option>
                <option>Update</option>
                <option>Project</option>
                <option>Certificate</option>
                <option>Learning</option>
                <option>Publication</option>
                <option>Talk</option>
              </select>
              <input
                type="date"
                value={qpDate}
                onChange={(e) => setQpDate(e.target.value)}
                className="rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
              />
            </div>
            <input
              type="text"
              placeholder="Short one-line excerpt (shown on Home card)"
              value={qpExcerpt}
              onChange={(e) => setQpExcerpt(e.target.value)}
              className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
            />
            <textarea
              rows={4}
              placeholder="Full notes (optional — defaults to excerpt)"
              value={qpBody}
              onChange={(e) => setQpBody(e.target.value)}
              className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
            />
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={qpFeatured}
                onChange={(e) => setQpFeatured(e.target.checked)}
                className="accent-[var(--red)]"
              />
              <span>Feature in Achievement Deck</span>
            </label>
            {qpError && <p className="text-xs text-[var(--red)]">{qpError}</p>}
            <button
              type="submit"
              className="px-6 py-2.5 rounded-full bg-[var(--red)] text-white micro-label font-semibold"
            >
              Publish Update
            </button>
          </form>
        )}

        {tab === 'profile' && (
          <div className="space-y-6">
            <PortraitCutoutStudio
              profile={profile}
              activePortraitUrl={activePortraitUrl}
              portraitOverride={portraitOverride}
              onSave={savePortraitOverride}
              onReset={resetPortraitOverride}
            />
            <div className="paper-card rounded-2xl p-6 sm:p-8 space-y-6">
              <div>
                <h2 className="font-display text-2xl uppercase">Profile & Hero Copy</h2>
                <p className="text-xs text-[var(--muted)] mt-1">
                  Every identity, contact, academic, biography, media, and resume field used across the site.
                </p>
              </div>

              <fieldset className="space-y-3">
                <legend className="micro-label text-[var(--red)]">Identity</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">First Name</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.firstName}
                      onChange={(e) => setProf('firstName', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">Last Name</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.lastName}
                      onChange={(e) => setProf('lastName', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">Full Legal Name</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.fullLegalName}
                      onChange={(e) => setProf('fullLegalName', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">Monogram</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.monogram}
                      onChange={(e) => setProf('monogram', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">Status Label</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.statusLabel}
                      onChange={(e) => setProf('statusLabel', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">Eyebrow Tags</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.eyebrow.join(', ')}
                      onChange={(e) =>
                        setProf(
                          'eyebrow',
                          e.target.value
                            .split(',')
                            .map((item) => item.trim())
                            .filter(Boolean),
                        )
                      }
                    />
                  </label>
                </div>
              </fieldset>

              <fieldset className="space-y-3">
                <legend className="micro-label text-[var(--red)]">Contact & Availability</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">Email</span>
                    <input
                      type="email"
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.email}
                      onChange={(e) => setProf('email', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">Phone</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.phone}
                      onChange={(e) =>
                        setProfDraft((prev) => ({ ...prev, phone: e.target.value, phoneIsPlaceholder: false }))
                      }
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">Location</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.location}
                      onChange={(e) => setProf('location', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">Timezone</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.timezone}
                      onChange={(e) => setProf('timezone', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="micro-label text-[var(--muted)]">Availability</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.availability}
                      onChange={(e) => setProf('availability', e.target.value)}
                    />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={profDraft.phoneIsPlaceholder}
                    onChange={(e) => setProf('phoneIsPlaceholder', e.target.checked)}
                    className="accent-[var(--red)]"
                  />
                  <span>Show phone as placeholder</span>
                </label>
              </fieldset>

              <fieldset className="space-y-3">
                <legend className="micro-label text-[var(--red)]">Academics</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">University</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.university}
                      onChange={(e) => setProf('university', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">Degree</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.degree}
                      onChange={(e) => setProf('degree', e.target.value)}
                    />
                  </label>
                </div>
              </fieldset>

              <fieldset className="space-y-3">
                <legend className="micro-label text-[var(--red)]">Hero & Biography</legend>
                <label className="block space-y-1">
                  <span className="micro-label text-[var(--muted)]">Hero Headline</span>
                  <input
                    className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                    value={profDraft.headline}
                    onChange={(e) => setProf('headline', e.target.value)}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="micro-label text-[var(--muted)]">Short Bio</span>
                  <textarea
                    rows={3}
                    className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                    value={profDraft.shortBio}
                    onChange={(e) => setProf('shortBio', e.target.value)}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="micro-label text-[var(--muted)]">Extended Bio</span>
                  <textarea
                    rows={4}
                    className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                    value={profDraft.extendedBio}
                    onChange={(e) => setProf('extendedBio', e.target.value)}
                  />
                </label>
              </fieldset>

              <fieldset className="space-y-3">
                <legend className="micro-label text-[var(--red)]">Media & Resume Links</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 sm:col-span-2">
                    <span className="micro-label text-[var(--muted)]">Portrait Image URL</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.portraitUrl}
                      onChange={(e) => setProf('portraitUrl', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="micro-label text-[var(--muted)]">Footer Image URL</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.footerImageUrl}
                      onChange={(e) => setProf('footerImageUrl', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">Resume PDF URL</span>
                    <input
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.resumePdfUrl}
                      onChange={(e) => setProf('resumePdfUrl', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="micro-label text-[var(--muted)]">Resume Page Count</span>
                    <input
                      type="number"
                      min={1}
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                      value={profDraft.resumePageCount}
                      onChange={(e) => setProf('resumePageCount', Number(e.target.value))}
                    />
                  </label>
                </div>
              </fieldset>

              <button
                type="button"
                disabled={profBusy}
                onClick={handleSaveProfile}
                className="px-6 py-2.5 rounded-full bg-[var(--red)] text-white micro-label font-semibold disabled:opacity-50"
              >
                {profBusy ? 'Saving…' : 'Save Profile'}
              </button>
            </div>
          </div>
        )}

        {tab === 'credentials' && (
          <CredentialsAdminTab
            certifications={certifications}
            education={education}
            experience={experience}
            skills={skills}
            onSaveCertifications={saveCertifications}
            onSaveEducation={saveEducation}
            onSaveExperience={saveExperience}
            onSaveSkills={saveSkills}
          />
        )}

        {tab === 'projects' && (
          <ProjectsAdminTab projects={projects} onSave={saveProject} onDelete={deleteProject} />
        )}

        {tab === 'updates' && (
          <UpdatesAdminTab
            updates={updates}
            roadmapNodes={roadmapNodes}
            onSave={saveUpdate}
            onDelete={deleteUpdate}
          />
        )}

        {tab === 'socials' && <SocialsAdminTab socials={socials} onSave={saveSocial} />}

        {tab === 'inbox' && (
          <div className="space-y-3">
            {messages.length === 0 ? (
              <div className="paper-card rounded-2xl p-10 text-center space-y-2">
                <Inbox size={24} className="mx-auto text-[var(--muted)]" />
                <p className="text-sm text-[var(--muted)]">No contact messages yet.</p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`paper-card rounded-xl p-5 space-y-2 ${
                    !msg.read ? 'border-l-4 border-l-[var(--red)]' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">{msg.subject}</p>
                      <p className="font-mono-code text-xs text-[var(--muted)]">
                        {msg.name} · {msg.email}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleMessageRead(msg.id, !msg.read)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[var(--hairline)] micro-label hover:border-[var(--red)]"
                      >
                        <CheckCircle2 size={12} /> {msg.read ? 'Read' : 'Mark read'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMessage(msg.id)}
                        className="p-2 text-[var(--muted)] hover:text-[var(--red)]"
                        aria-label="Delete message"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-[var(--ink)]/85">{msg.message}</p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'downloads' && (
          <ResumeDownloadsAdminTab
            records={resumeDownloads}
            onDelete={deleteResumeDownload}
            onExportExcel={handleExportExcel}
          />
        )}

        {tab === 'viewers' && (
          <PortfolioViewersAdminTab
            records={portfolioViews}
            onDelete={deletePortfolioView}
            onExportExcel={handleExportExcel}
          />
        )}

        {tab === 'settings' && (
          <ThemeAndSettingsAdminTab
            siteSettings={siteSettings}
            onPreview={previewSiteSettings}
            onSave={saveSiteSettings}
          />
        )}
      </div>
    </div>
  );
}

function ResumeDownloadsAdminTab({
  records,
  onDelete,
  onExportExcel,
}: {
  records: ReturnType<typeof usePortfolio>['resumeDownloads'];
  onDelete: ReturnType<typeof usePortfolio>['deleteResumeDownload'];
  onExportExcel: () => void;
}) {
  const uniqueEmails = new Set(records.map((r) => r.email.toLowerCase())).size;
  const purposeCounts = new Map<string, number>();
  records.forEach((r) => purposeCounts.set(r.purpose, (purposeCounts.get(r.purpose) || 0) + 1));
  const topPurpose =
    Array.from(purposeCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
          <div className="paper-card rounded-xl p-4">
            <p className="micro-label text-[var(--muted)]">Total Downloads</p>
            <p className="font-display text-3xl text-[var(--ink)] mt-1">{records.length}</p>
          </div>
          <div className="paper-card rounded-xl p-4">
            <p className="micro-label text-[var(--muted)]">Unique Emails</p>
            <p className="font-display text-3xl text-[var(--ink)] mt-1">{uniqueEmails}</p>
          </div>
          <div className="paper-card rounded-xl p-4">
            <p className="micro-label text-[var(--muted)]">Top Purpose</p>
            <p className="font-mono-code text-xs font-semibold text-[var(--red)] mt-2 truncate">
              {topPurpose}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onExportExcel}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#141414] text-[#F7F5F0] hover:bg-[var(--red)] micro-label transition-colors shrink-0"
        >
          <FileSpreadsheet size={14} /> Export Excel (.xlsx)
        </button>
      </div>

      {records.length === 0 ? (
        <div className="paper-card rounded-2xl p-10 text-center space-y-2">
          <Download size={24} className="mx-auto text-[var(--muted)]" />
          <p className="text-sm text-[var(--muted)]">
            No resume downloads recorded yet. Entries will appear here as visitors unlock your CV.
          </p>
        </div>
      ) : (
        <div className="paper-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-[var(--hairline)] bg-[var(--bg)]/60">
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Date</th>
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Email</th>
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Verified</th>
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Name / Org</th>
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Purpose</th>
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Note</th>
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Page</th>
                  <th className="py-3 px-4 text-right micro-label text-[var(--muted)]">Action</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-[var(--hairline)] last:border-b-0 hover:bg-[var(--bg)]/40"
                  >
                    <td className="py-3 px-4 font-mono-code text-xs text-[var(--muted)] whitespace-nowrap">
                      {r.createdAt ? new Date(r.createdAt).toLocaleString('en-IN') : '—'}
                    </td>
                    <td className="py-3 px-4 text-sm font-medium text-[var(--ink)]">{r.email}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {r.verified ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600/12 text-emerald-700 dark:text-emerald-400 font-mono-code text-[10px] uppercase tracking-[0.06em]">
                          <CheckCircle2 size={11} /> Google
                        </span>
                      ) : (
                        <span className="inline-block px-2.5 py-0.5 rounded-full border border-[var(--hairline)] text-[var(--muted)] font-mono-code text-[10px] uppercase tracking-[0.06em]">
                          Unverified
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--muted)]">{r.name || '—'}</td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2.5 py-1 rounded-full bg-[var(--red)]/10 text-[var(--red)] font-mono-code text-[10px] uppercase tracking-[0.06em] whitespace-nowrap">
                        {r.purpose}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--ink)]/80 max-w-[240px]">
                      {r.note || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono-code text-xs text-[var(--muted)]">
                      {r.sourcePage || '/'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDelete(r.id)}
                        className="p-2 text-[var(--muted)] hover:text-[var(--red)]"
                        aria-label={`Delete download record for ${r.email}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function PortfolioViewersAdminTab({
  records,
  onDelete,
  onExportExcel,
}: {
  records: ReturnType<typeof usePortfolio>['portfolioViews'];
  onDelete: ReturnType<typeof usePortfolio>['deletePortfolioView'];
  onExportExcel: () => void;
}) {
  const desktopCount = records.filter((v) => v.device === 'Desktop').length;
  const mobileTabletCount = records.filter((v) => v.device !== 'Desktop').length;
  const uniquePaths = new Set(records.map((v) => v.path)).size;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1">
          <div className="paper-card rounded-xl p-4">
            <p className="micro-label text-[var(--muted)]">Total Visits</p>
            <p className="font-display text-3xl text-[var(--ink)] mt-1">{records.length}</p>
          </div>
          <div className="paper-card rounded-xl p-4">
            <p className="micro-label text-[var(--muted)]">Desktop</p>
            <p className="font-display text-3xl text-[var(--ink)] mt-1">{desktopCount}</p>
          </div>
          <div className="paper-card rounded-xl p-4">
            <p className="micro-label text-[var(--muted)]">Mobile / Tablet</p>
            <p className="font-display text-3xl text-[var(--ink)] mt-1">{mobileTabletCount}</p>
          </div>
          <div className="paper-card rounded-xl p-4">
            <p className="micro-label text-[var(--muted)]">Unique Pages</p>
            <p className="font-display text-3xl text-[var(--ink)] mt-1">{uniquePaths}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onExportExcel}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#141414] text-[#F7F5F0] hover:bg-[var(--red)] micro-label transition-colors shrink-0"
        >
          <FileSpreadsheet size={14} /> Export Excel (.xlsx)
        </button>
      </div>

      {records.length === 0 ? (
        <div className="paper-card rounded-2xl p-10 text-center space-y-2">
          <Eye size={24} className="mx-auto text-[var(--muted)]" />
          <p className="text-sm text-[var(--muted)]">
            No portfolio visits logged yet. Anonymous session visits are recorded once per browser
            session (owner visits are skipped).
          </p>
        </div>
      ) : (
        <div className="paper-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-[var(--hairline)] bg-[var(--bg)]/60">
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Date</th>
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Page Path</th>
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Device</th>
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Referrer</th>
                  <th className="py-3 px-4 text-right micro-label text-[var(--muted)]">Action</th>
                </tr>
              </thead>
              <tbody>
                {records.map((v) => (
                  <tr
                    key={v.id}
                    className="border-b border-[var(--hairline)] last:border-b-0 hover:bg-[var(--bg)]/40"
                  >
                    <td className="py-3 px-4 font-mono-code text-xs text-[var(--muted)] whitespace-nowrap">
                      {v.createdAt ? new Date(v.createdAt).toLocaleString('en-IN') : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono-code text-xs font-semibold text-[var(--ink)]">
                      {v.path}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2.5 py-0.5 rounded-full border border-[var(--hairline)] font-mono-code text-[10px] uppercase text-[var(--muted)]">
                        {v.device}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--muted)] truncate max-w-[260px]">
                      {v.referrer || 'Direct'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDelete(v.id)}
                        className="p-2 text-[var(--muted)] hover:text-[var(--red)]"
                        aria-label="Delete viewer entry"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function ThemeAndSettingsAdminTab({
  siteSettings,
  onPreview,
  onSave,
}: {
  siteSettings: SiteSettings;
  onPreview: (next: SiteSettings) => void;
  onSave: (next: SiteSettings) => Promise<void>;
}) {
  const [draft, setDraft] = useState<SiteSettings>(siteSettings);
  const [saving, setSaving] = useState(false);

  const updateDraft = (patch: Partial<SiteSettings>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (
      isValidHexColor(next.accentColor) &&
      isValidHexColor(next.lightBg) &&
      isValidHexColor(next.darkBg)
    ) {
      onPreview(next);
    }
  };

  const applyPreset = (presetId: string) => {
    const preset = THEME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    updateDraft({
      themePreset: preset.id,
      accentColor: preset.accentColor,
      lightBg: preset.lightBg,
      darkBg: preset.darkBg,
    });
  };

  const handleSave = async () => {
    if (
      !isValidHexColor(draft.accentColor) ||
      !isValidHexColor(draft.lightBg) ||
      !isValidHexColor(draft.darkBg)
    ) {
      return;
    }
    setSaving(true);
    try {
      await onSave(draft);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    updateDraft({ ...DEFAULT_SITE_SETTINGS });
  };

  const hexInvalid =
    !isValidHexColor(draft.accentColor) ||
    !isValidHexColor(draft.lightBg) ||
    !isValidHexColor(draft.darkBg);

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Firebase Email Verification Policy */}
      <div className="paper-card rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-[var(--red)] micro-label">
              <ShieldCheck size={14} /> Firebase Security Control
            </div>
            <h2 className="font-display text-2xl uppercase text-[var(--ink)]">
              Email Verification for Resume Downloads
            </h2>
            <p className="text-xs text-[var(--muted)] max-w-xl">
              When enabled, visitors must verify their real email address using Firebase Google
              Sign-In before unlocking your resume PDF. Enforced directly in Firestore security rules.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.requireEmailVerification}
            onClick={() =>
              updateDraft({ requireEmailVerification: !draft.requireEmailVerification })
            }
            className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
              draft.requireEmailVerification
                ? 'bg-[var(--red)] border-[var(--red)]'
                : 'bg-[var(--hairline)] border-[var(--hairline)]'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                draft.requireEmailVerification ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
        <div className="rounded-xl border border-[var(--hairline)] bg-[var(--bg)]/70 px-4 py-3 text-xs text-[var(--muted)] flex items-center justify-between gap-3">
          <span>
            Status:{' '}
            <strong className={draft.requireEmailVerification ? 'text-emerald-700 dark:text-emerald-400' : 'text-[var(--ink)]'}>
              {draft.requireEmailVerification ? 'REQUIRED (Verified via Google Auth)' : 'OPTIONAL (Visitors can submit unverified)'}
            </strong>
          </span>
          <span className="font-mono-code text-[10px] uppercase">Enforced server-side</span>
        </div>
      </div>

      {/* Color Theme Studio */}
      <div className="paper-card rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-[var(--red)] micro-label">
              <Palette size={14} /> Live Theme Studio
            </div>
            <h2 className="font-display text-2xl uppercase text-[var(--ink)]">
              Portfolio Color Theme
            </h2>
            <p className="text-xs text-[var(--muted)]">
              Changes preview instantaneously across buttons, rules, cursor aura, heatmap, and
              footer canvas. Click Save to publish for all visitors.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--hairline)] micro-label text-[var(--muted)] hover:border-[var(--red)] hover:text-[var(--red)] transition-colors shrink-0"
          >
            <RotateCcw size={12} /> Reset Default
          </button>
        </div>

        {/* Presets Grid */}
        <div className="space-y-2.5">
          <p className="micro-label text-[var(--muted)]">Editorial Presets</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {THEME_PRESETS.map((preset) => {
              const active = draft.themePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className={`text-left rounded-xl p-4 border transition-all ${
                    active
                      ? 'border-[var(--red)] ring-2 ring-[var(--red)]/25 bg-[var(--bg)]'
                      : 'border-[var(--hairline)] hover:border-[var(--ink)]/40 bg-[var(--bg)]/50'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2.5">
                    <span
                      className="w-5 h-5 rounded-full border border-black/10"
                      style={{ backgroundColor: preset.accentColor }}
                    />
                    <span
                      className="w-5 h-5 rounded-full border border-black/15"
                      style={{ backgroundColor: preset.lightBg }}
                    />
                    <span
                      className="w-5 h-5 rounded-full border border-white/20"
                      style={{ backgroundColor: preset.darkBg }}
                    />
                    {active && (
                      <span className="ml-auto font-mono-code text-[10px] uppercase text-[var(--red)] font-semibold">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="font-bold text-sm text-[var(--ink)]">{preset.name}</p>
                  <p className="text-[11px] text-[var(--muted)] mt-0.5 leading-snug">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Color Pickers */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--hairline)]">
          <ColorPickerField
            label="Primary Accent"
            value={draft.accentColor}
            onChange={(val) => updateDraft({ accentColor: val, themePreset: 'custom' })}
          />
          <ColorPickerField
            label="Light Surface"
            value={draft.lightBg}
            onChange={(val) => updateDraft({ lightBg: val, themePreset: 'custom' })}
          />
          <ColorPickerField
            label="Dark Surface"
            value={draft.darkBg}
            onChange={(val) => updateDraft({ darkBg: val, themePreset: 'custom' })}
          />
        </div>

        {/* Default Mode */}
        <div className="space-y-2.5 pt-2 border-t border-[var(--hairline)]">
          <p className="micro-label text-[var(--muted)]">Default Visitor Mode</p>
          <div className="flex flex-wrap gap-2">
            {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updateDraft({ defaultMode: mode })}
                className={`px-4 py-2 rounded-full micro-label border transition-colors ${
                  draft.defaultMode === mode
                    ? 'bg-[#141414] text-[#F7F5F0] border-[#141414] dark:bg-[#F7F5F0] dark:text-[#141414]'
                    : 'border-[var(--hairline)] text-[var(--muted)] hover:border-[var(--red)]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Live Mini Preview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div
            className="rounded-xl p-5 border border-black/10 space-y-2"
            style={{ backgroundColor: isValidHexColor(draft.lightBg) ? draft.lightBg : '#F7F5F0' }}
          >
            <p className="font-mono-code text-[10px] uppercase tracking-[0.12em] text-[#8A8A85]">
              Light Preview
            </p>
            <p
              className="font-display text-2xl uppercase leading-none"
              style={{ color: isValidHexColor(draft.accentColor) ? draft.accentColor : '#F0352A' }}
            >
              Tulasiram
            </p>
            <p className="font-display text-xl uppercase leading-none text-[#141414]">Cheedella</p>
          </div>
          <div
            className="rounded-xl p-5 border border-white/10 space-y-2"
            style={{ backgroundColor: isValidHexColor(draft.darkBg) ? draft.darkBg : '#0F0F0F' }}
          >
            <p className="font-mono-code text-[10px] uppercase tracking-[0.12em] text-neutral-400">
              Dark Preview
            </p>
            <p
              className="font-display text-2xl uppercase leading-none"
              style={{ color: isValidHexColor(draft.accentColor) ? draft.accentColor : '#F0352A' }}
            >
              Tulasiram
            </p>
            <p className="font-display text-xl uppercase leading-none text-[#F7F5F0]">Cheedella</p>
          </div>
        </div>

        {hexInvalid && (
          <p className="text-xs text-[var(--red)]">
            Please enter valid 6-digit hex colors (for example, #F0352A).
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="text-[11px] text-[var(--muted)] font-mono-code">
            {siteSettings.updatedAt
              ? `Last saved: ${new Date(siteSettings.updatedAt).toLocaleString('en-IN')}`
              : 'Using default Signal Red palette'}
          </p>
          <button
            type="button"
            disabled={saving || hexInvalid}
            onClick={handleSave}
            className="px-6 py-2.5 rounded-full bg-[var(--red)] text-white micro-label font-semibold disabled:opacity-50 hover:bg-[var(--red-dark)] transition-colors"
          >
            {saving ? 'Saving…' : 'Save Settings to Cloud'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ColorPickerField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const valid = isValidHexColor(value);
  return (
    <label className="space-y-1.5 block">
      <span className="micro-label text-[var(--muted)]">{label}</span>
      <div className="flex items-center gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-2.5 py-1.5">
        <input
          type="color"
          value={valid ? value : '#F0352A'}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent p-0"
          aria-label={label}
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value.trim().toUpperCase())}
          placeholder="#F0352A"
          maxLength={7}
          className="w-full bg-transparent font-mono-code text-xs uppercase text-[var(--ink)] outline-none"
        />
      </div>
    </label>
  );
}
