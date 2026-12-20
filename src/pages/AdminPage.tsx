import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Download,
  Eye,
  FileSpreadsheet,
  Inbox,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { SeoHead } from '../components/SeoHead';
import { usePortfolio } from '../context/PortfolioContext';
import { ADMIN_EMAIL } from '../data/seed';
import { ProjectItem, UpdateCategory, UpdateEntry } from '../types';
import {
  buildPortfolioViewExcelRows,
  buildResumeDownloadExcelRows,
  formatDisplayDate,
  slugify,
  validateUpdateDraft,
} from '../utils/portfolioLogic';

type AdminTab =
  | 'quick'
  | 'profile'
  | 'projects'
  | 'updates'
  | 'socials'
  | 'inbox'
  | 'downloads'
  | 'viewers';

export function AdminPage() {
  const {
    authReady,
    user,
    isAdmin,
    signInAsAdmin,
    signOutAdmin,
    profile,
    projects,
    updates,
    socials,
    messages,
    resumeDownloads,
    portfolioViews,
    saveProfile,
    saveProject,
    deleteProject,
    saveUpdate,
    deleteUpdate,
    saveSocial,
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

  // New project form
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjSub, setNewProjSub] = useState('');
  const [newProjUrl, setNewProjUrl] = useState('');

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

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newProjTitle.trim().length < 2) return;
    const slug = slugify(newProjTitle) || `proj-${Date.now()}`;
    const item: ProjectItem = {
      id: slug,
      slug,
      title: newProjTitle.trim(),
      subtitle: newProjSub.trim() || 'AI-assisted project',
      summary: newProjSub.trim() || 'Describe this project.',
      description: newProjSub.trim() || 'Add full case study notes.',
      problem: 'Define problem statement.',
      approach: 'Describe build approach.',
      outcome: 'Document shipped results.',
      tags: ['AI', 'Build'],
      year: new Date().getFullYear().toString(),
      status: 'Live Demo',
      coverUrl: '/src/assets/images/achievement_ai_lab_1797740281202.jpg',
      liveUrl: newProjUrl.trim() || undefined,
      pinned: true,
      order: projects.length + 1,
      role: 'Builder',
      stack: ['Python', 'AI'],
    };
    await saveProject(item);
    setNewProjTitle('');
    setNewProjSub('');
    setNewProjUrl('');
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
          <div className="w-12 h-12 rounded-full bg-[#F0352A]/12 text-[#F0352A] mx-auto flex items-center justify-center">
            <ShieldCheck size={22} />
          </div>
          <div className="space-y-2">
            <p className="micro-label text-[#F0352A]">Private Owner CMS</p>
            <h1 className="font-display text-3xl uppercase text-[var(--ink)]">Sign in to manage</h1>
            <p className="text-sm text-[var(--muted)]">
              Editing is strictly restricted to <span className="font-mono-code text-xs text-[var(--ink)]">{ADMIN_EMAIL}</span>.
            </p>
          </div>
          {user && !isAdmin && (
            <p className="text-xs text-[#F0352A] bg-[#F0352A]/10 rounded-lg p-3">
              Signed in as {user.email}, which does not have owner permissions.
            </p>
          )}
          <div className="space-y-3">
            <button
              type="button"
              onClick={signInAsAdmin}
              className="w-full rounded-full bg-[#141414] text-[#F7F5F0] dark:bg-[#F7F5F0] dark:text-[#141414] py-3 micro-label font-semibold hover:bg-[#F0352A] hover:text-white transition-colors"
            >
              Sign in with Google
            </button>
            {user && (
              <button
                type="button"
                onClick={signOutAdmin}
                className="w-full py-2 micro-label text-[var(--muted)] hover:text-[#F0352A]"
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
            <p className="micro-label text-[#F0352A]">Owner CMS · {user?.email}</p>
            <h1 className="font-display text-3xl sm:text-4xl uppercase text-[var(--ink)]">
              Portfolio Control
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={seedInitialDataToCloud}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--hairline)] micro-label hover:border-[#F0352A]"
            >
              <CloudUpload size={13} /> Sync to Cloud
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#F0352A] text-[#F0352A] micro-label hover:bg-[#F0352A] hover:text-white transition-colors"
            >
              <FileSpreadsheet size={13} /> Export Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--hairline)] micro-label hover:border-[#F0352A]"
            >
              <Download size={13} /> Backup JSON
            </button>
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="px-3.5 py-2 rounded-full bg-[#141414] text-[#F7F5F0] micro-label hover:bg-[#F0352A]"
            >
              Edit Roadmap →
            </button>
            <button
              type="button"
              onClick={signOutAdmin}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-full text-[var(--muted)] micro-label hover:text-[#F0352A]"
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
              { id: 'projects', label: `Projects (${projects.length})` },
              { id: 'updates', label: `Updates (${updates.length})` },
              { id: 'socials', label: 'Socials' },
              { id: 'inbox', label: `Inbox (${unreadCount})` },
              { id: 'downloads', label: `Downloads (${resumeDownloads.length})` },
              { id: 'viewers', label: `Viewers (${portfolioViews.length})` },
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
                  ? 'bg-[#F0352A] border-[#F0352A] text-white'
                  : 'border-[var(--hairline)] text-[var(--muted)] hover:border-[#F0352A]'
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
                className="accent-[#F0352A]"
              />
              <span>Feature in Achievement Deck</span>
            </label>
            {qpError && <p className="text-xs text-[#F0352A]">{qpError}</p>}
            <button
              type="submit"
              className="px-6 py-2.5 rounded-full bg-[#F0352A] text-white micro-label font-semibold"
            >
              Publish Update
            </button>
          </form>
        )}

        {tab === 'profile' && (
          <div className="paper-card rounded-2xl p-6 sm:p-8 space-y-4 max-w-2xl">
            <h2 className="font-display text-2xl uppercase">Profile & Hero Copy</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="micro-label text-[var(--muted)]">Status Label</span>
                <input
                  value={profDraft.statusLabel}
                  onChange={(e) => setProfDraft({ ...profDraft, statusLabel: e.target.value })}
                  className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="micro-label text-[var(--muted)]">Phone</span>
                <input
                  value={profDraft.phone}
                  onChange={(e) =>
                    setProfDraft({ ...profDraft, phone: e.target.value, phoneIsPlaceholder: false })
                  }
                  className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="micro-label text-[var(--muted)]">Hero Headline</span>
              <input
                value={profDraft.headline}
                onChange={(e) => setProfDraft({ ...profDraft, headline: e.target.value })}
                className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="micro-label text-[var(--muted)]">Short Bio</span>
              <textarea
                rows={3}
                value={profDraft.shortBio}
                onChange={(e) => setProfDraft({ ...profDraft, shortBio: e.target.value })}
                className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={() => saveProfile(profDraft)}
              className="px-6 py-2.5 rounded-full bg-[#F0352A] text-white micro-label font-semibold"
            >
              Save Profile
            </button>
          </div>
        )}

        {tab === 'projects' && (
          <div className="space-y-6">
            <form onSubmit={handleAddProject} className="paper-card rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <input
                placeholder="New project title"
                value={newProjTitle}
                onChange={(e) => setNewProjTitle(e.target.value)}
                className="rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
              <input
                placeholder="Short subtitle"
                value={newProjSub}
                onChange={(e) => setNewProjSub(e.target.value)}
                className="rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
              <input
                placeholder="Live URL (optional)"
                value={newProjUrl}
                onChange={(e) => setNewProjUrl(e.target.value)}
                className="rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#F0352A] text-white micro-label"
              >
                <Plus size={13} /> Add Project
              </button>
            </form>

            <div className="space-y-3">
              {projects.map((p) => (
                <div key={p.id} className="paper-card rounded-xl p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{p.title}</p>
                    <p className="text-xs text-[var(--muted)] truncate">{p.subtitle}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => saveProject({ ...p, pinned: !p.pinned })}
                      className={`px-3 py-1 rounded-full micro-label border ${
                        p.pinned ? 'border-[#F0352A] text-[#F0352A]' : 'border-[var(--hairline)] text-[var(--muted)]'
                      }`}
                    >
                      {p.pinned ? 'Pinned' : 'Pin'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProject(p.id)}
                      className="p-2 text-[var(--muted)] hover:text-[#F0352A]"
                      aria-label={`Delete ${p.title}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'updates' && (
          <div className="space-y-3">
            {updates.map((u) => (
              <div key={u.id} className="paper-card rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="micro-label text-[#F0352A]">
                    {u.category} · {formatDisplayDate(u.date)}
                  </p>
                  <p className="font-bold text-sm truncate">{u.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteUpdate(u.id)}
                  className="p-2 text-[var(--muted)] hover:text-[#F0352A] shrink-0"
                  aria-label={`Delete ${u.title}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === 'socials' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {socials.map((soc) => (
              <SocialEditorCard key={soc.id} social={soc} onSave={saveSocial} />
            ))}
          </div>
        )}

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
                    !msg.read ? 'border-l-4 border-l-[#F0352A]' : ''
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
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[var(--hairline)] micro-label hover:border-[#F0352A]"
                      >
                        <CheckCircle2 size={12} /> {msg.read ? 'Read' : 'Mark read'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMessage(msg.id)}
                        className="p-2 text-[var(--muted)] hover:text-[#F0352A]"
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
      </div>
    </div>
  );
}

function SocialEditorCard({
  social,
  onSave,
}: {
  social: ReturnType<typeof usePortfolio>['socials'][number];
  onSave: ReturnType<typeof usePortfolio>['saveSocial'];
}) {
  const [draft, setDraft] = useState(social);
  return (
    <div className="paper-card rounded-xl p-5 space-y-3">
      <p className="micro-label text-[#F0352A]">{social.label}</p>
      <input
        value={draft.handle}
        onChange={(e) => setDraft({ ...draft, handle: e.target.value, isPlaceholder: false })}
        placeholder="Handle"
        className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-xs"
      />
      <input
        value={draft.url}
        onChange={(e) => setDraft({ ...draft, url: e.target.value, isPlaceholder: false })}
        placeholder="Profile URL"
        className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-xs"
      />
      <button
        type="button"
        onClick={() => onSave(draft)}
        className="px-4 py-1.5 rounded-full bg-[#141414] text-[#F7F5F0] micro-label hover:bg-[#F0352A]"
      >
        Save {social.label}
      </button>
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
            <p className="font-mono-code text-xs font-semibold text-[#F0352A] mt-2 truncate">
              {topPurpose}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onExportExcel}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#141414] text-[#F7F5F0] hover:bg-[#F0352A] micro-label transition-colors shrink-0"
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
            <table className="w-full text-left border-collapse min-w-[720px]">
              <thead>
                <tr className="border-b border-[var(--hairline)] bg-[var(--bg)]/60">
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Date</th>
                  <th className="py-3 px-4 micro-label text-[var(--muted)]">Email</th>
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
                    <td className="py-3 px-4 text-xs text-[var(--muted)]">{r.name || '—'}</td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2.5 py-1 rounded-full bg-[#F0352A]/10 text-[#F0352A] font-mono-code text-[10px] uppercase tracking-[0.06em] whitespace-nowrap">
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
                        className="p-2 text-[var(--muted)] hover:text-[#F0352A]"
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
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#141414] text-[#F7F5F0] hover:bg-[#F0352A] micro-label transition-colors shrink-0"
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
                        className="p-2 text-[var(--muted)] hover:text-[#F0352A]"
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
