import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  CertificationItem,
  EducationItem,
  ExperienceItem,
  ProjectItem,
  RoadmapNode,
  SkillGroup,
  SocialLink,
  UpdateCategory,
  UpdateEntry,
} from '../types';
import { slugify, validateUpdateDraft } from '../utils/portfolioLogic';

const inputCls =
  'w-full rounded-lg border border-[var(--hairline)] bg-[var(--bg)] px-3 py-2 text-sm';
const areaCls = `${inputCls} resize-y`;

const UPDATE_CATEGORIES: UpdateCategory[] = [
  'Achievement',
  'Update',
  'Project',
  'Certificate',
  'Publication',
  'Talk',
  'Learning',
];
const CERT_CATEGORIES: CertificationItem['category'][] = [
  'AI & Tools',
  'Programming',
  'Data & DSA',
  'Communication',
];

const toCsv = (items?: string[]) => (items || []).join(', ');
const fromCsv = (text: string) =>
  text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
const toLines = (items?: string[]) => (items || []).join('\n');
const fromLines = (text: string) =>
  text
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);

function Field({
  label,
  children,
  hint,
  className = '',
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <label className={`block space-y-1 ${className}`}>
      <span className="micro-label text-[var(--muted)]">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-[var(--muted)]">{hint}</span>}
    </label>
  );
}

function SectionHeader({
  title,
  description,
  count,
  onNew,
  newLabel,
}: {
  title: string;
  description: string;
  count?: number;
  onNew?: () => void;
  newLabel?: string;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-display text-2xl uppercase">
          {title}
          {typeof count === 'number' && (
            <span className="ml-2 font-sans text-sm text-[var(--muted)]">({count})</span>
          )}
        </h2>
        <p className="text-xs text-[var(--muted)] mt-1">{description}</p>
      </div>
      {onNew && (
        <button
          type="button"
          onClick={onNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--red)] text-white micro-label"
        >
          <Plus size={13} /> {newLabel || 'Add New'}
        </button>
      )}
    </div>
  );
}

export function ProjectsAdminTab({
  projects,
  onSave,
  onDelete,
}: {
  projects: ProjectItem[];
  onSave: (project: ProjectItem) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<ProjectItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const startNew = () => {
    const id = `proj-${Date.now()}`;
    setIsNew(true);
    setError('');
    setDraft({
      id,
      slug: '',
      title: '',
      subtitle: '',
      summary: '',
      description: '',
      problem: '',
      approach: '',
      outcome: '',
      tags: [],
      year: String(new Date().getFullYear()),
      status: 'In Progress',
      coverUrl: '',
      pinned: false,
      order: projects.length + 1,
      role: '',
      stack: [],
    });
  };

  const startEdit = (project: ProjectItem) => {
    setIsNew(false);
    setError('');
    setDraft({
      ...project,
      liveUrl: project.liveUrl || '',
      repoUrl: project.repoUrl || '',
      tags: project.tags || [],
      stack: project.stack || [],
    });
  };

  const set = <K extends keyof ProjectItem>(key: K, value: ProjectItem[K]) =>
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const title = draft.title.trim();
    const subtitle = draft.subtitle.trim();
    const summary = (draft.summary.trim() || subtitle).trim();
    const description = draft.description.trim() || summary;
    if (title.length < 2) {
      setError('Title must be at least 2 characters.');
      return;
    }
    if (summary.length > 600) {
      setError('Summary must be 600 characters or fewer.');
      return;
    }
    if (draft.status.trim().length > 40) {
      setError('Status must be 40 characters or fewer.');
      return;
    }
    if (draft.year.trim().length > 16) {
      setError('Year must be 16 characters or fewer.');
      return;
    }
    const slug = slugify(draft.slug || title);
    if (!slug) {
      setError('Slug could not be generated. Enter a short slug.');
      return;
    }
    if (projects.some((p) => p.id !== draft.id && p.slug === slug)) {
      setError('Another project already uses this slug.');
      return;
    }
    const item: ProjectItem = {
      id: draft.id,
      slug,
      title,
      subtitle,
      summary,
      description,
      problem: draft.problem.trim(),
      approach: draft.approach.trim(),
      outcome: draft.outcome.trim(),
      tags: fromCsv(toCsv(draft.tags)),
      year: draft.year.trim() || String(new Date().getFullYear()),
      status: draft.status.trim() || 'In Progress',
      coverUrl: draft.coverUrl.trim(),
      pinned: draft.pinned,
      order: Number.isFinite(Number(draft.order)) ? Number(draft.order) : projects.length + 1,
      role: draft.role.trim() || 'Builder',
      stack: fromCsv(toCsv(draft.stack)),
      ...(draft.liveUrl?.trim() ? { liveUrl: draft.liveUrl.trim() } : {}),
      ...(draft.repoUrl?.trim() ? { repoUrl: draft.repoUrl.trim() } : {}),
      ...(draft.isPlaceholder ? { isPlaceholder: true } : {}),
    };
    try {
      setBusyId(draft.id);
      await onSave(item);
      setDraft(null);
      setIsNew(false);
      setError('');
    } catch {
      setError('Save failed. Check admin permissions and try again.');
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete project "${title}"? This cannot be undone.`)) return;
    try {
      setBusyId(id);
      await onDelete(id);
      if (draft?.id === id) {
        setDraft(null);
        setIsNew(false);
      }
    } catch {
      setError('Delete failed. Check admin permissions and try again.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Projects"
        description="Every field on project cards and case-study pages is editable here."
        count={projects.length}
        onNew={startNew}
        newLabel="New Project"
      />

      {draft && (
        <form onSubmit={handleSave} className="paper-card rounded-2xl p-5 sm:p-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-xl uppercase">
              {isNew ? 'New Project' : `Edit: ${draft.title || 'Untitled'}`}
            </h3>
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setIsNew(false);
                setError('');
              }}
              className="p-2 text-[var(--muted)] hover:text-[var(--red)]"
              aria-label="Close project editor"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Title">
              <input className={inputCls} value={draft.title} onChange={(e) => set('title', e.target.value)} />
            </Field>
            <Field label="Subtitle">
              <input className={inputCls} value={draft.subtitle} onChange={(e) => set('subtitle', e.target.value)} />
            </Field>
            <Field label="Slug" hint="Leave blank to generate from the title.">
              <input className={inputCls} value={draft.slug} onChange={(e) => set('slug', e.target.value)} />
            </Field>
            <Field label="Role">
              <input className={inputCls} value={draft.role} onChange={(e) => set('role', e.target.value)} />
            </Field>
            <Field label="Year">
              <input className={inputCls} value={draft.year} onChange={(e) => set('year', e.target.value)} />
            </Field>
            <Field label="Status">
              <input className={inputCls} value={draft.status} onChange={(e) => set('status', e.target.value)} />
            </Field>
            <Field label="Order" hint="Lower numbers appear first.">
              <input
                type="number"
                className={inputCls}
                value={draft.order}
                onChange={(e) => set('order', Number(e.target.value))}
              />
            </Field>
            <Field label="Cover Image URL">
              <input className={inputCls} value={draft.coverUrl} onChange={(e) => set('coverUrl', e.target.value)} />
            </Field>
            <Field label="Live URL">
              <input
                className={inputCls}
                value={draft.liveUrl || ''}
                onChange={(e) => set('liveUrl', e.target.value)}
              />
            </Field>
            <Field label="Repository URL">
              <input
                className={inputCls}
                value={draft.repoUrl || ''}
                onChange={(e) => set('repoUrl', e.target.value)}
              />
            </Field>
            <Field label="Tags" hint="Comma-separated.">
              <input className={inputCls} value={toCsv(draft.tags)} onChange={(e) => set('tags', fromCsv(e.target.value))} />
            </Field>
            <Field label="Tech Stack" hint="Comma-separated.">
              <input
                className={inputCls}
                value={toCsv(draft.stack)}
                onChange={(e) => set('stack', fromCsv(e.target.value))}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <Field label="Summary" hint="Shown on project cards and previews (max 600 characters).">
              <textarea
                rows={2}
                className={areaCls}
                value={draft.summary}
                onChange={(e) => set('summary', e.target.value)}
              />
            </Field>
            <Field label="Full Description">
              <textarea
                rows={4}
                className={areaCls}
                value={draft.description}
                onChange={(e) => set('description', e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Problem">
              <textarea className={areaCls} rows={3} value={draft.problem} onChange={(e) => set('problem', e.target.value)} />
            </Field>
            <Field label="Approach">
              <textarea className={areaCls} rows={3} value={draft.approach} onChange={(e) => set('approach', e.target.value)} />
            </Field>
            <Field label="Outcome">
              <textarea className={areaCls} rows={3} value={draft.outcome} onChange={(e) => set('outcome', e.target.value)} />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={draft.pinned}
                onChange={(e) => set('pinned', e.target.checked)}
                className="accent-[var(--red)]"
              />
              <span>Pin to featured projects</span>
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={!!draft.isPlaceholder}
                onChange={(e) => set('isPlaceholder', e.target.checked)}
                className="accent-[var(--red)]"
              />
              <span>Placeholder entry</span>
            </label>
          </div>

          {error && <p role="alert" className="text-xs text-[var(--red)]">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busyId === draft.id}
              className="px-6 py-2.5 rounded-full bg-[var(--red)] text-white micro-label font-semibold disabled:opacity-50"
            >
              {busyId === draft.id ? 'Saving…' : 'Save Project'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setIsNew(false);
                setError('');
              }}
              className="px-5 py-2.5 rounded-full border border-[var(--hairline)] micro-label"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {draft && !isNew && <p className="text-[11px] text-[var(--muted)]">Editing the project card currently displayed on the site.</p>}

      <div className="grid grid-cols-1 gap-3">
        {projects.length === 0 && (
          <div className="paper-card rounded-2xl p-8 text-center text-sm text-[var(--muted)]">
            No projects yet. Add the first one to populate the portfolio.
          </div>
        )}
        {[...projects]
          .sort((a, b) => a.order - b.order)
          .map((project) => (
            <div
              key={project.id}
              className="paper-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-sm truncate">{project.title || 'Untitled project'}</p>
                  {project.pinned && (
                    <span className="px-2 py-0.5 rounded-full micro-label border border-[var(--red)] text-[var(--red)]">
                      Pinned
                    </span>
                  )}
                  {project.isPlaceholder && (
                    <span className="px-2 py-0.5 rounded-full micro-label border border-[var(--hairline)] text-[var(--muted)]">
                      Placeholder
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--muted)] truncate">
                  {project.subtitle} · {project.status} · {project.year} · order {project.order} · /{project.slug}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === project.id}
                  onClick={() => startEdit(project)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full micro-label border border-[var(--hairline)] hover:border-[var(--red)] disabled:opacity-50"
                >
                  <Pencil size={12} /> Edit
                </button>
                <button
                  type="button"
                  disabled={busyId === project.id}
                  onClick={async () => {
                    try {
                      setBusyId(project.id);
                      await onSave({ ...project, pinned: !project.pinned });
                    } catch {
                      setError('Could not update pin state.');
                    } finally {
                      setBusyId('');
                    }
                  }}
                  className={`px-3 py-1.5 rounded-full micro-label border disabled:opacity-50 ${
                    project.pinned
                      ? 'border-[var(--red)] text-[var(--red)]'
                      : 'border-[var(--hairline)] text-[var(--muted)]'
                  }`}
                >
                  {project.pinned ? 'Unpin' : 'Pin'}
                </button>
                <button
                  type="button"
                  disabled={busyId === project.id}
                  onClick={() => handleDelete(project.id, project.title)}
                  className="p-2 text-[var(--muted)] hover:text-[var(--red)] disabled:opacity-50"
                  aria-label={`Delete ${project.title}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}

function newUpdateDraft(): UpdateEntry {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: `upd-${Date.now()}`,
    slug: '',
    title: '',
    category: 'Update',
    date: today,
    year: today.slice(0, 4),
    excerpt: '',
    body: '',
    featured: false,
    tags: [],
  };
}

export function UpdatesAdminTab({
  updates,
  roadmapNodes,
  onSave,
  onDelete,
}: {
  updates: UpdateEntry[];
  roadmapNodes: RoadmapNode[];
  onSave: (entry: UpdateEntry) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<UpdateEntry | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const startNew = () => {
    setIsNew(true);
    setError('');
    setDraft(newUpdateDraft());
  };

  const startEdit = (entry: UpdateEntry) => {
    setIsNew(false);
    setError('');
    setDraft({
      ...entry,
      tags: entry.tags || [],
      imageUrl: entry.imageUrl || '',
      linkUrl: entry.linkUrl || '',
      linkLabel: entry.linkLabel || '',
      roadmapNodeId: entry.roadmapNodeId || '',
    });
  };

  const set = <K extends keyof UpdateEntry>(key: K, value: UpdateEntry[K]) =>
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const check = validateUpdateDraft({
      title: draft.title,
      excerpt: draft.excerpt,
      body: draft.body,
      date: draft.date,
    });
    if (!check.valid) {
      setError(Object.values(check.errors)[0] || 'Check the update fields.');
      return;
    }
    const slug = slugify(draft.slug || draft.title);
    if (!slug) {
      setError('Slug could not be generated.');
      return;
    }
    if (updates.some((u) => u.id !== draft.id && u.slug === slug)) {
      setError('Another update already uses this slug.');
      return;
    }
    const item: UpdateEntry = {
      id: draft.id,
      slug,
      title: draft.title.trim(),
      category: draft.category,
      date: draft.date.trim(),
      year: draft.date.trim().slice(0, 4) || draft.year || String(new Date().getFullYear()),
      excerpt: draft.excerpt.trim(),
      body: draft.body.trim(),
      featured: draft.featured,
      tags: fromCsv(toCsv(draft.tags)),
      ...(draft.imageUrl?.trim() ? { imageUrl: draft.imageUrl.trim() } : {}),
      ...(draft.linkUrl?.trim() ? { linkUrl: draft.linkUrl.trim() } : {}),
      ...(draft.linkLabel?.trim() ? { linkLabel: draft.linkLabel.trim() } : {}),
      ...(draft.roadmapNodeId?.trim() ? { roadmapNodeId: draft.roadmapNodeId.trim() } : {}),
      ...(draft.isPlaceholder ? { isPlaceholder: true } : {}),
    };
    try {
      setBusyId(draft.id);
      await onSave(item);
      setDraft(null);
      setIsNew(false);
      setError('');
    } catch {
      setError('Save failed. Check admin permissions and try again.');
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete update "${title}"? This cannot be undone.`)) return;
    try {
      setBusyId(id);
      await onDelete(id);
      if (draft?.id === id) {
        setDraft(null);
        setIsNew(false);
      }
    } catch {
      setError('Delete failed. Check admin permissions and try again.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Updates & Journal"
        description="Edit every field of the achievement journal, including images, links, tags, and roadmap links."
        count={updates.length}
        onNew={startNew}
        newLabel="New Update"
      />

      {draft && (
        <form onSubmit={handleSave} className="paper-card rounded-2xl p-5 sm:p-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-xl uppercase">
              {isNew ? 'New Update' : `Edit: ${draft.title || 'Untitled'}`}
            </h3>
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setIsNew(false);
                setError('');
              }}
              className="p-2 text-[var(--muted)] hover:text-[var(--red)]"
              aria-label="Close update editor"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Title" className="sm:col-span-2">
              <input className={inputCls} value={draft.title} onChange={(e) => set('title', e.target.value)} />
            </Field>
            <Field label="Slug" hint="Leave blank to generate from the title.">
              <input className={inputCls} value={draft.slug} onChange={(e) => set('slug', e.target.value)} />
            </Field>
            <Field label="Category">
              <select
                className={inputCls}
                value={draft.category}
                onChange={(e) => set('category', e.target.value as UpdateCategory)}
              >
                {UPDATE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Date">
              <input
                type="date"
                className={inputCls}
                value={draft.date}
                onChange={(e) => set('date', e.target.value)}
              />
            </Field>
            <Field label="Tags" hint="Comma-separated.">
              <input className={inputCls} value={toCsv(draft.tags)} onChange={(e) => set('tags', fromCsv(e.target.value))} />
            </Field>
            <Field label="Image URL">
              <input className={inputCls} value={draft.imageUrl || ''} onChange={(e) => set('imageUrl', e.target.value)} />
            </Field>
            <Field label="External Link URL">
              <input className={inputCls} value={draft.linkUrl || ''} onChange={(e) => set('linkUrl', e.target.value)} />
            </Field>
            <Field label="Link Label">
              <input className={inputCls} value={draft.linkLabel || ''} onChange={(e) => set('linkLabel', e.target.value)} />
            </Field>
            <Field label="Roadmap Node">
              <select
                className={inputCls}
                value={draft.roadmapNodeId || ''}
                onChange={(e) => set('roadmapNodeId', e.target.value)}
              >
                <option value="">None</option>
                {roadmapNodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.title}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Excerpt" hint="Short summary shown in lists (10–320 characters).">
            <textarea rows={2} className={areaCls} value={draft.excerpt} onChange={(e) => set('excerpt', e.target.value)} />
          </Field>
          <Field label="Body" hint="Full journal entry (10–8000 characters).">
            <textarea rows={7} className={areaCls} value={draft.body} onChange={(e) => set('body', e.target.value)} />
          </Field>

          <div className="flex flex-wrap items-center gap-5">
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={draft.featured}
                onChange={(e) => set('featured', e.target.checked)}
                className="accent-[var(--red)]"
              />
              <span>Feature on Home</span>
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={!!draft.isPlaceholder}
                onChange={(e) => set('isPlaceholder', e.target.checked)}
                className="accent-[var(--red)]"
              />
              <span>Placeholder entry</span>
            </label>
          </div>

          {draft.imageUrl?.trim() && (
            <div className="rounded-xl overflow-hidden border border-[var(--hairline)] max-w-xs">
              <img src={draft.imageUrl.trim()} alt="Update preview" className="w-full h-36 object-cover" />
            </div>
          )}

          {error && <p role="alert" className="text-xs text-[var(--red)]">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busyId === draft.id}
              className="px-6 py-2.5 rounded-full bg-[var(--red)] text-white micro-label font-semibold disabled:opacity-50"
            >
              {busyId === draft.id ? 'Saving…' : 'Save Update'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setIsNew(false);
                setError('');
              }}
              className="px-5 py-2.5 rounded-full border border-[var(--hairline)] micro-label"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-3">
        {updates.length === 0 && (
          <div className="paper-card rounded-2xl p-8 text-center text-sm text-[var(--muted)]">
            No updates yet. Publish the first entry from here or use Quick Post.
          </div>
        )}
        {updates.map((entry) => (
          <div
            key={entry.id}
            className="paper-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="micro-label text-[var(--red)]">
                  {entry.category} · {entry.date}
                </p>
                {entry.featured && (
                  <span className="px-2 py-0.5 rounded-full micro-label border border-[var(--red)] text-[var(--red)]">
                    Featured
                  </span>
                )}
                {entry.isPlaceholder && (
                  <span className="px-2 py-0.5 rounded-full micro-label border border-[var(--hairline)] text-[var(--muted)]">
                    Placeholder
                  </span>
                )}
              </div>
              <p className="font-bold text-sm truncate">{entry.title}</p>
              <p className="text-xs text-[var(--muted)] truncate">{entry.excerpt}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busyId === entry.id}
                onClick={() => startEdit(entry)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full micro-label border border-[var(--hairline)] hover:border-[var(--red)] disabled:opacity-50"
              >
                <Pencil size={12} /> Edit
              </button>
              <button
                type="button"
                disabled={busyId === entry.id}
                onClick={() => handleDelete(entry.id, entry.title)}
                className="p-2 text-[var(--muted)] hover:text-[var(--red)] disabled:opacity-50"
                aria-label={`Delete ${entry.title}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SocialsAdminTab({
  socials,
  onSave,
}: {
  socials: SocialLink[];
  onSave: (social: SocialLink) => Promise<void>;
}) {
  return (
    <div className="space-y-5">
      <SectionHeader
        title="Social Profiles"
        description="Edit labels, handles, URLs, stats, bios, skills, and latest-post copy for every social card."
        count={socials.length}
      />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {socials.map((social) => (
          <SocialEditorCard key={social.id} social={social} onSave={onSave} />
        ))}
      </div>
    </div>
  );
}

function SocialEditorCard({
  social,
  onSave,
}: {
  social: SocialLink;
  onSave: (social: SocialLink) => Promise<void>;
}) {
  const [draft, setDraft] = useState<SocialLink>({ ...social, skills: social.skills || [] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setDraft({ ...social, skills: social.skills || [] });
  }, [social]);

  const set = <K extends keyof SocialLink>(key: K, value: SocialLink[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.label.trim() || !draft.handle.trim() || !draft.url.trim()) {
      setError('Label, handle, and URL are required.');
      return;
    }
    setError('');
    const skills = fromCsv(toCsv(draft.skills));
    const item: SocialLink = {
      id: social.id,
      platform: social.platform,
      label: draft.label.trim(),
      handle: draft.handle.trim(),
      url: draft.url.trim(),
      statPrimary: draft.statPrimary.trim(),
      statSecondary: draft.statSecondary.trim(),
      bio: draft.bio.trim(),
      ...(skills.length ? { skills } : {}),
      ...(draft.latestPost?.trim() ? { latestPost: draft.latestPost.trim() } : {}),
      ...(draft.isPlaceholder ? { isPlaceholder: true } : {}),
    };
    try {
      setSaving(true);
      await onSave(item);
    } catch {
      setError('Save failed. Check admin permissions and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="paper-card rounded-2xl p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-xl uppercase">{social.label}</h3>
          <p className="micro-label text-[var(--muted)]">Platform: {social.platform}</p>
        </div>
        {social.isPlaceholder && (
          <span className="px-2 py-0.5 rounded-full micro-label border border-[var(--hairline)] text-[var(--muted)]">
            Placeholder
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Label">
          <input className={inputCls} value={draft.label} onChange={(e) => set('label', e.target.value)} />
        </Field>
        <Field label="Handle">
          <input className={inputCls} value={draft.handle} onChange={(e) => set('handle', e.target.value)} />
        </Field>
        <Field label="Profile URL" className="sm:col-span-2">
          <input className={inputCls} value={draft.url} onChange={(e) => set('url', e.target.value)} />
        </Field>
        <Field label="Primary Stat">
          <input
            className={inputCls}
            value={draft.statPrimary}
            onChange={(e) => set('statPrimary', e.target.value)}
          />
        </Field>
        <Field label="Secondary Stat">
          <input
            className={inputCls}
            value={draft.statSecondary}
            onChange={(e) => set('statSecondary', e.target.value)}
          />
        </Field>
        <Field label="Skills / Focus" hint="Comma-separated." className="sm:col-span-2">
          <input
            className={inputCls}
            value={toCsv(draft.skills)}
            onChange={(e) => set('skills', fromCsv(e.target.value))}
          />
        </Field>
        <Field label="Bio" className="sm:col-span-2">
          <textarea rows={3} className={areaCls} value={draft.bio} onChange={(e) => set('bio', e.target.value)} />
        </Field>
        <Field label="Latest Post / Highlight" className="sm:col-span-2">
          <input
            className={inputCls}
            value={draft.latestPost || ''}
            onChange={(e) => set('latestPost', e.target.value)}
          />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={!!draft.isPlaceholder}
          onChange={(e) => set('isPlaceholder', e.target.checked)}
          className="accent-[var(--red)]"
        />
        <span>Placeholder entry</span>
      </label>
      {error && <p role="alert" className="text-xs text-[var(--red)]">{error}</p>}
      <button
        type="submit"
        disabled={saving}
        className="px-5 py-2 rounded-full bg-[var(--red)] text-white micro-label font-semibold disabled:opacity-50"
      >
        {saving ? 'Saving…' : `Save ${social.label}`}
      </button>
    </form>
  );
}

export function CredentialsAdminTab({
  certifications,
  education,
  experience,
  skills,
  onSaveCertifications,
  onSaveEducation,
  onSaveExperience,
  onSaveSkills,
}: {
  certifications: CertificationItem[];
  education: EducationItem[];
  experience: ExperienceItem[];
  skills: SkillGroup[];
  onSaveCertifications: (items: CertificationItem[]) => Promise<void>;
  onSaveEducation: (items: EducationItem[]) => Promise<void>;
  onSaveExperience: (items: ExperienceItem[]) => Promise<void>;
  onSaveSkills: (items: SkillGroup[]) => Promise<void>;
}) {
  return (
    <div className="space-y-8">
      <div className="paper-card rounded-2xl p-5 text-sm text-[var(--muted)]">
        Everything on the About, Resume, and Credential sections is stored in Firestore and editable below.
      </div>
      <CertificationsEditor items={certifications} onSave={onSaveCertifications} />
      <EducationEditor items={education} onSave={onSaveEducation} />
      <ExperienceEditor items={experience} onSave={onSaveExperience} />
      <SkillsEditor items={skills} onSave={onSaveSkills} />
    </div>
  );
}

function CertificationsEditor({
  items,
  onSave,
}: {
  items: CertificationItem[];
  onSave: (items: CertificationItem[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState<CertificationItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const startNew = () => {
    setIsNew(true);
    setError('');
    setDraft({
      id: `cert-${Date.now()}`,
      title: '',
      issuer: '',
      date: '',
      credentialId: '',
      details: '',
      pdfUrl: '',
      category: 'AI & Tools',
    });
  };
  const startEdit = (item: CertificationItem) => {
    setIsNew(false);
    setError('');
    setDraft({
      ...item,
      credentialId: item.credentialId || '',
      details: item.details || '',
      pdfUrl: item.pdfUrl || '',
    });
  };
  const set = <K extends keyof CertificationItem>(key: K, value: CertificationItem[K]) =>
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (draft.title.trim().length < 2 || draft.issuer.trim().length < 2) {
      setError('Title and issuer are required.');
      return;
    }
    const item: CertificationItem = {
      id: draft.id,
      title: draft.title.trim(),
      issuer: draft.issuer.trim(),
      date: draft.date.trim(),
      category: draft.category,
      ...(draft.credentialId?.trim() ? { credentialId: draft.credentialId.trim() } : {}),
      ...(draft.details?.trim() ? { details: draft.details.trim() } : {}),
      ...(draft.pdfUrl?.trim() ? { pdfUrl: draft.pdfUrl.trim() } : {}),
    };
    const next = isNew ? [...items, item] : items.map((x) => (x.id === item.id ? item : x));
    try {
      setSaving(true);
      await onSave(next);
      setDraft(null);
      setIsNew(false);
    } catch {
      setError('Save failed. Check admin permissions and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete certification "${title}"?`)) return;
    try {
      setSaving(true);
      await onSave(items.filter((x) => x.id !== id));
      if (draft?.id === id) setDraft(null);
    } catch {
      setError('Delete failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4">
      <SectionHeader
        title="Certifications"
        description="Certificates, badges, credential IDs, detail notes, and PDF links."
        count={items.length}
        onNew={startNew}
        newLabel="Add Certification"
      />
      {draft && (
        <form onSubmit={handleSave} className="paper-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm uppercase">{isNew ? 'New Certification' : 'Edit Certification'}</h4>
            <button type="button" onClick={() => setDraft(null)} className="p-1.5 text-[var(--muted)]" aria-label="Close editor">
              <X size={15} />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Title">
              <input className={inputCls} value={draft.title} onChange={(e) => set('title', e.target.value)} />
            </Field>
            <Field label="Issuer">
              <input className={inputCls} value={draft.issuer} onChange={(e) => set('issuer', e.target.value)} />
            </Field>
            <Field label="Date">
              <input className={inputCls} value={draft.date} onChange={(e) => set('date', e.target.value)} />
            </Field>
            <Field label="Category">
              <select
                className={inputCls}
                value={draft.category}
                onChange={(e) => set('category', e.target.value as CertificationItem['category'])}
              >
                {CERT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Credential ID">
              <input
                className={inputCls}
                value={draft.credentialId || ''}
                onChange={(e) => set('credentialId', e.target.value)}
              />
            </Field>
            <Field label="PDF URL">
              <input className={inputCls} value={draft.pdfUrl || ''} onChange={(e) => set('pdfUrl', e.target.value)} />
            </Field>
            <Field label="Details" className="sm:col-span-2">
              <textarea rows={2} className={areaCls} value={draft.details || ''} onChange={(e) => set('details', e.target.value)} />
            </Field>
          </div>
          {error && <p role="alert" className="text-xs text-[var(--red)]">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-full bg-[var(--red)] text-white micro-label font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Certification'}
            </button>
            <button type="button" onClick={() => setDraft(null)} className="px-4 py-2 rounded-full border border-[var(--hairline)] micro-label">
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className="grid grid-cols-1 gap-2">
        {items.map((item) => (
          <div key={item.id} className="paper-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold text-sm">{item.title}</p>
              <p className="text-xs text-[var(--muted)]">
                {item.issuer} · {item.date} · {item.category}
                {item.credentialId ? ` · ID ${item.credentialId}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => startEdit(item)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full micro-label border border-[var(--hairline)] hover:border-[var(--red)]"
              >
                <Pencil size={12} /> Edit
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDelete(item.id, item.title)}
                className="p-2 text-[var(--muted)] hover:text-[var(--red)] disabled:opacity-50"
                aria-label={`Delete ${item.title}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function EducationEditor({
  items,
  onSave,
}: {
  items: EducationItem[];
  onSave: (items: EducationItem[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState<EducationItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const startNew = () => {
    setIsNew(true);
    setError('');
    setDraft({
      id: `edu-${Date.now()}`,
      institution: '',
      period: '',
      program: '',
      grade: '',
      highlights: [],
    });
  };
  const startEdit = (item: EducationItem) => {
    setIsNew(false);
    setError('');
    setDraft({ ...item, highlights: item.highlights || [] });
  };
  const set = <K extends keyof EducationItem>(key: K, value: EducationItem[K]) =>
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (draft.institution.trim().length < 2 || draft.program.trim().length < 2) {
      setError('Institution and program are required.');
      return;
    }
    const item: EducationItem = {
      id: draft.id,
      institution: draft.institution.trim(),
      period: draft.period.trim(),
      program: draft.program.trim(),
      grade: draft.grade.trim(),
      highlights: fromLines(toLines(draft.highlights)),
    };
    const next = isNew ? [...items, item] : items.map((x) => (x.id === item.id ? item : x));
    try {
      setSaving(true);
      await onSave(next);
      setDraft(null);
      setIsNew(false);
    } catch {
      setError('Save failed. Check admin permissions and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete education entry "${name}"?`)) return;
    try {
      setSaving(true);
      await onSave(items.filter((x) => x.id !== id));
      if (draft?.id === id) setDraft(null);
    } catch {
      setError('Delete failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4">
      <SectionHeader
        title="Education"
        description="Schools, degrees, periods, grades, and highlight lines."
        count={items.length}
        onNew={startNew}
        newLabel="Add Education"
      />
      {draft && (
        <form onSubmit={handleSave} className="paper-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm uppercase">{isNew ? 'New Education' : 'Edit Education'}</h4>
            <button type="button" onClick={() => setDraft(null)} className="p-1.5 text-[var(--muted)]" aria-label="Close editor">
              <X size={15} />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Institution">
              <input className={inputCls} value={draft.institution} onChange={(e) => set('institution', e.target.value)} />
            </Field>
            <Field label="Period">
              <input className={inputCls} value={draft.period} onChange={(e) => set('period', e.target.value)} />
            </Field>
            <Field label="Program">
              <input className={inputCls} value={draft.program} onChange={(e) => set('program', e.target.value)} />
            </Field>
            <Field label="Grade">
              <input className={inputCls} value={draft.grade} onChange={(e) => set('grade', e.target.value)} />
            </Field>
            <Field label="Highlights" hint="One per line." className="sm:col-span-2">
              <textarea
                rows={3}
                className={areaCls}
                value={toLines(draft.highlights)}
                onChange={(e) => set('highlights', fromLines(e.target.value))}
              />
            </Field>
          </div>
          {error && <p role="alert" className="text-xs text-[var(--red)]">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-full bg-[var(--red)] text-white micro-label font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Education'}
            </button>
            <button type="button" onClick={() => setDraft(null)} className="px-4 py-2 rounded-full border border-[var(--hairline)] micro-label">
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className="grid grid-cols-1 gap-2">
        {items.map((item) => (
          <div key={item.id} className="paper-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold text-sm">{item.institution}</p>
              <p className="text-xs text-[var(--muted)]">
                {item.program} · {item.period} · {item.grade}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => startEdit(item)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full micro-label border border-[var(--hairline)] hover:border-[var(--red)]"
              >
                <Pencil size={12} /> Edit
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDelete(item.id, item.institution)}
                className="p-2 text-[var(--muted)] hover:text-[var(--red)] disabled:opacity-50"
                aria-label={`Delete ${item.institution}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ExperienceEditor({
  items,
  onSave,
}: {
  items: ExperienceItem[];
  onSave: (items: ExperienceItem[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState<ExperienceItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const startNew = () => {
    setIsNew(true);
    setError('');
    setDraft({
      id: `exp-${Date.now()}`,
      role: '',
      org: '',
      period: '',
      location: '',
      type: 'leadership',
      bullets: [],
      certificateRef: '',
    });
  };
  const startEdit = (item: ExperienceItem) => {
    setIsNew(false);
    setError('');
    setDraft({ ...item, bullets: item.bullets || [], certificateRef: item.certificateRef || '' });
  };
  const set = <K extends keyof ExperienceItem>(key: K, value: ExperienceItem[K]) =>
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (draft.role.trim().length < 2 || draft.org.trim().length < 2) {
      setError('Role and organization are required.');
      return;
    }
    const item: ExperienceItem = {
      id: draft.id,
      role: draft.role.trim(),
      org: draft.org.trim(),
      period: draft.period.trim(),
      location: draft.location.trim(),
      type: draft.type,
      bullets: fromLines(toLines(draft.bullets)),
      ...(draft.certificateRef?.trim() ? { certificateRef: draft.certificateRef.trim() } : {}),
    };
    const next = isNew ? [...items, item] : items.map((x) => (x.id === item.id ? item : x));
    try {
      setSaving(true);
      await onSave(next);
      setDraft(null);
      setIsNew(false);
    } catch {
      setError('Save failed. Check admin permissions and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, role: string, org: string) => {
    if (!window.confirm(`Delete experience "${role} at ${org}"?`)) return;
    try {
      setSaving(true);
      await onSave(items.filter((x) => x.id !== id));
      if (draft?.id === id) setDraft(null);
    } catch {
      setError('Delete failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4">
      <SectionHeader
        title="Experience"
        description="Roles, organizations, periods, locations, types, and bullet points."
        count={items.length}
        onNew={startNew}
        newLabel="Add Experience"
      />
      {draft && (
        <form onSubmit={handleSave} className="paper-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm uppercase">{isNew ? 'New Experience' : 'Edit Experience'}</h4>
            <button type="button" onClick={() => setDraft(null)} className="p-1.5 text-[var(--muted)]" aria-label="Close editor">
              <X size={15} />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Role">
              <input className={inputCls} value={draft.role} onChange={(e) => set('role', e.target.value)} />
            </Field>
            <Field label="Organization">
              <input className={inputCls} value={draft.org} onChange={(e) => set('org', e.target.value)} />
            </Field>
            <Field label="Period">
              <input className={inputCls} value={draft.period} onChange={(e) => set('period', e.target.value)} />
            </Field>
            <Field label="Location">
              <input className={inputCls} value={draft.location} onChange={(e) => set('location', e.target.value)} />
            </Field>
            <Field label="Type">
              <select
                className={inputCls}
                value={draft.type}
                onChange={(e) => set('type', e.target.value as ExperienceItem['type'])}
              >
                <option value="leadership">Leadership</option>
                <option value="training">Training</option>
              </select>
            </Field>
            <Field label="Certificate Reference">
              <input
                className={inputCls}
                value={draft.certificateRef || ''}
                onChange={(e) => set('certificateRef', e.target.value)}
              />
            </Field>
            <Field label="Bullet Points" hint="One per line." className="sm:col-span-2">
              <textarea
                rows={4}
                className={areaCls}
                value={toLines(draft.bullets)}
                onChange={(e) => set('bullets', fromLines(e.target.value))}
              />
            </Field>
          </div>
          {error && <p role="alert" className="text-xs text-[var(--red)]">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-full bg-[var(--red)] text-white micro-label font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Experience'}
            </button>
            <button type="button" onClick={() => setDraft(null)} className="px-4 py-2 rounded-full border border-[var(--hairline)] micro-label">
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className="grid grid-cols-1 gap-2">
        {items.map((item) => (
          <div key={item.id} className="paper-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold text-sm">
                {item.role} · {item.org}
              </p>
              <p className="text-xs text-[var(--muted)]">
                {item.type} · {item.period} · {item.location}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => startEdit(item)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full micro-label border border-[var(--hairline)] hover:border-[var(--red)]"
              >
                <Pencil size={12} /> Edit
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDelete(item.id, item.role, item.org)}
                className="p-2 text-[var(--muted)] hover:text-[var(--red)] disabled:opacity-50"
                aria-label={`Delete ${item.role}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function SkillsEditor({
  items,
  onSave,
}: {
  items: SkillGroup[];
  onSave: (items: SkillGroup[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState<{ index: number | null; group: string; itemsText: string } | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const startNew = () => {
    setError('');
    setDraft({ index: null, group: '', itemsText: '' });
  };
  const startEdit = (item: SkillGroup, index: number) => {
    setError('');
    setDraft({ index, group: item.group, itemsText: toLines(item.items) });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (draft.group.trim().length < 2) {
      setError('Group name is required.');
      return;
    }
    const nextGroup: SkillGroup = {
      group: draft.group.trim(),
      items: fromLines(draft.itemsText),
    };
    const next =
      draft.index === null
        ? [...items, nextGroup]
        : items.map((item, index) => (index === draft.index ? nextGroup : item));
    try {
      setSaving(true);
      await onSave(next);
      setDraft(null);
    } catch {
      setError('Save failed. Check admin permissions and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (index: number, group: string) => {
    if (!window.confirm(`Delete skill group "${group}"?`)) return;
    try {
      setSaving(true);
      await onSave(items.filter((_, i) => i !== index));
      if (draft?.index === index) setDraft(null);
    } catch {
      setError('Delete failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4">
      <SectionHeader
        title="Skills"
        description="Skill group headings and their individual skills."
        count={items.length}
        onNew={startNew}
        newLabel="Add Skill Group"
      />
      {draft && (
        <form onSubmit={handleSave} className="paper-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm uppercase">
              {draft.index === null ? 'New Skill Group' : 'Edit Skill Group'}
            </h4>
            <button type="button" onClick={() => setDraft(null)} className="p-1.5 text-[var(--muted)]" aria-label="Close editor">
              <X size={15} />
            </button>
          </div>
          <Field label="Group Name">
            <input
              className={inputCls}
              value={draft.group}
              onChange={(e) => setDraft({ ...draft, group: e.target.value })}
            />
          </Field>
          <Field label="Skills" hint="One per line. Commas inside a skill are preserved.">
            <textarea
              rows={5}
              className={areaCls}
              value={draft.itemsText}
              onChange={(e) => setDraft({ ...draft, itemsText: e.target.value })}
            />
          </Field>
          {error && <p role="alert" className="text-xs text-[var(--red)]">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-full bg-[var(--red)] text-white micro-label font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Skill Group'}
            </button>
            <button type="button" onClick={() => setDraft(null)} className="px-4 py-2 rounded-full border border-[var(--hairline)] micro-label">
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className="grid grid-cols-1 gap-2">
        {items.map((item, index) => (
          <div key={`${item.group}-${index}`} className="paper-card rounded-xl p-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold text-sm">{item.group}</p>
              <p className="text-xs text-[var(--muted)]">{item.items.join(' · ')}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => startEdit(item, index)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full micro-label border border-[var(--hairline)] hover:border-[var(--red)]"
              >
                <Pencil size={12} /> Edit
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDelete(index, item.group)}
                className="p-2 text-[var(--muted)] hover:text-[var(--red)] disabled:opacity-50"
                aria-label={`Delete ${item.group}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
