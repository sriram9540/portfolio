import {
  ContributionDay,
  NodeStatus,
  PortfolioViewRecord,
  ResumeDownloadPurpose,
  ResumeDownloadRecord,
  RoadmapNode,
  SiteSettings,
  ThemePreset,
  UpdateCategory,
  UpdateEntry,
} from '../types';

export interface RouteMatch {
  page:
    | 'home'
    | 'about'
    | 'projects'
    | 'project-detail'
    | 'roadmap'
    | 'updates'
    | 'update-detail'
    | 'contact'
    | 'admin'
    | 'not-found';
  slug?: string;
}

export function matchRoute(pathname: string): RouteMatch {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { page: 'home' };
  if (clean === '/about') return { page: 'about' };
  if (clean === '/projects') return { page: 'projects' };
  if (clean.startsWith('/projects/')) {
    const slug = clean.slice('/projects/'.length);
    return slug ? { page: 'project-detail', slug } : { page: 'projects' };
  }
  if (clean === '/roadmap') return { page: 'roadmap' };
  if (clean === '/updates') return { page: 'updates' };
  if (clean.startsWith('/updates/')) {
    const slug = clean.slice('/updates/'.length);
    return slug ? { page: 'update-detail', slug } : { page: 'updates' };
  }
  if (clean === '/contact') return { page: 'contact' };
  if (clean === '/admin') return { page: 'admin' };
  return { page: 'not-found' };
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

export function clampProgress(value: number): number {
  if (Number.isNaN(value) || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function calculateOverallRoadmapProgress(nodes: RoadmapNode[]): number {
  if (nodes.length === 0) return 0;
  const total = nodes.reduce((sum, n) => {
    if (n.status === 'done') return sum + 100;
    return sum + clampProgress(n.progress);
  }, 0);
  return Math.round(total / nodes.length);
}

export function countRoadmapByStatus(nodes: RoadmapNode[]): Record<NodeStatus, number> {
  return nodes.reduce(
    (acc, n) => {
      acc[n.status] = (acc[n.status] || 0) + 1;
      return acc;
    },
    { done: 0, in_progress: 0, upcoming: 0, paused: 0 } as Record<NodeStatus, number>,
  );
}

/**
 * Generates a smooth SVG cubic bezier path through ordered roadmap nodes.
 */
export function buildRoadmapSvgPath(nodes: RoadmapNode[]): string {
  const sorted = [...nodes].sort((a, b) => a.order - b.order);
  if (sorted.length === 0) return '';
  if (sorted.length === 1) return `M ${sorted[0].x} ${sorted[0].y}`;
  let d = `M ${sorted[0].x} ${sorted[0].y}`;
  for (let i = 0; i < sorted.length - 1; i++) {
    const p0 = sorted[i];
    const p1 = sorted[i + 1];
    const midX = (p0.x + p1.x) / 2;
    d += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export function filterAndGroupUpdates(
  updates: UpdateEntry[],
  category: UpdateCategory | 'All',
  query = '',
): { year: string; items: UpdateEntry[] }[] {
  const q = query.trim().toLowerCase();
  const filtered = updates
    .filter((u) => (category === 'All' ? true : u.category === category))
    .filter((u) => {
      if (!q) return true;
      return (
        u.title.toLowerCase().includes(q) ||
        u.excerpt.toLowerCase().includes(q) ||
        u.tags.some((t) => t.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const map = new Map<string, UpdateEntry[]>();
  for (const item of filtered) {
    const yr = item.year || item.date.slice(0, 4) || '2026';
    const arr = map.get(yr) ?? [];
    arr.push(item);
    map.set(yr, arr);
  }
  return Array.from(map.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([year, items]) => ({ year, items }));
}

export interface ContactFormInput {
  name: string;
  email: string;
  subject: string;
  message: string;
  honeypot?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateContactForm(input: ContactFormInput): ValidationResult {
  const errors: Record<string, string> = {};
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return { valid: false, errors: { form: 'Spam detected.' } };
  }
  const name = input.name.trim();
  const email = input.email.trim();
  const subject = input.subject.trim();
  const message = input.message.trim();

  if (name.length < 2 || name.length > 120) {
    errors.name = 'Please enter your name (2–120 characters).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    errors.email = 'Please enter a valid email address.';
  }
  if (subject.length < 2 || subject.length > 160) {
    errors.subject = 'Please add a short subject (2–160 characters).';
  }
  if (message.length < 10 || message.length > 3000) {
    errors.message = 'Please write at least 10 characters (max 3000).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateUpdateDraft(draft: {
  title: string;
  excerpt: string;
  body: string;
  date: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (draft.title.trim().length < 3 || draft.title.trim().length > 140) {
    errors.title = 'Title must be 3–140 characters.';
  }
  if (draft.excerpt.trim().length < 10 || draft.excerpt.trim().length > 320) {
    errors.excerpt = 'Excerpt must be 10–320 characters.';
  }
  if (draft.body.trim().length < 10 || draft.body.trim().length > 8000) {
    errors.body = 'Body must be 10–8000 characters.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date.trim())) {
    errors.date = 'Use YYYY-MM-DD format.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Generates deterministic 52-week contribution heatmap cells (364 days)
 * labeled with month/day tooltips matching the reference popover.
 */
export function buildContributionHeatmap(seed = 9540, endDateIso = '2026-12-19'): {
  weeks: ContributionDay[][];
  total: number;
} {
  const endDate = new Date(`${endDateIso}T00:00:00Z`);
  const days: ContributionDay[] = [];
  let s = seed % 2147483647;
  const nextRand = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
  let total = 0;

  for (let i = 363; i >= 0; i--) {
    const d = new Date(endDate.getTime() - i * 86400000);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const r = nextRand();
    // Realistic bursty student coding activity
    let count = 0;
    if (r > 0.48) count = Math.ceil(nextRand() * 2);
    if (r > 0.78) count = 2 + Math.ceil(nextRand() * 3);
    if (r > 0.93) count = 5 + Math.ceil(nextRand() * 4);
    const level: 0 | 1 | 2 | 3 | 4 =
      count === 0 ? 0 : count <= 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;
    total += count;
    days.push({
      date: `${yyyy}-${mm}-${dd}`,
      label: `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}`,
      count,
      level,
    });
  }

  const weeks: ContributionDay[][] = [];
  for (let w = 0; w < 52; w++) {
    weeks.push(days.slice(w * 7, w * 7 + 7));
  }
  return { weeks, total };
}

export function formatLocalTime(timeZone = 'Asia/Kolkata', now = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(now);
  } catch {
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
}

export function formatDisplayDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTH_NAMES[Math.max(0, Math.min(11, m - 1))].slice(0, 3)} ${d}, ${y}`;
}

export const RESUME_PURPOSES: ResumeDownloadPurpose[] = [
  'Hiring / Recruiting',
  'Internship Opportunity',
  'Project Collaboration',
  'Academic / Reference',
  'Other',
];

export function validateResumeDownloadForm(input: {
  email: string;
  name?: string;
  purpose: string;
  note?: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  const email = input.email.trim();
  const name = (input.name || '').trim();
  const note = (input.note || '').trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length < 5 || email.length > 160) {
    errors.email = 'Please enter a valid email address.';
  }
  if (name.length > 120) {
    errors.name = 'Name must be under 120 characters.';
  }
  if (!RESUME_PURPOSES.includes(input.purpose as ResumeDownloadPurpose)) {
    errors.purpose = 'Please select a purpose for downloading.';
  }
  if (note.length > 500) {
    errors.note = 'Note must be under 500 characters.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function detectDeviceType(width: number): 'Desktop' | 'Mobile' | 'Tablet' {
  if (width < 640) return 'Mobile';
  if (width < 1024) return 'Tablet';
  return 'Desktop';
}

export function buildResumeDownloadExcelRows(records: ResumeDownloadRecord[]) {
  return records.map((r) => ({
    Date: r.createdAt ? new Date(r.createdAt).toLocaleString('en-IN') : '',
    Email: r.email,
    Verified: r.verified ? `Yes (${r.verifiedBy === 'google' ? 'Google' : 'Auth'})` : 'No',
    'Name / Org': r.name || '—',
    Purpose: r.purpose,
    Note: r.note || '—',
    'Source Page': r.sourcePage || '/',
  }));
}

export function buildPortfolioViewExcelRows(records: PortfolioViewRecord[]) {
  return records.map((v) => ({
    Date: v.createdAt ? new Date(v.createdAt).toLocaleString('en-IN') : '',
    'Page Path': v.path,
    Device: v.device,
    Referrer: v.referrer || 'Direct',
  }));
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'signal-red',
    name: 'Signal Red',
    description: 'Editorial cream paper & signature red accent',
    accentColor: '#F0352A',
    lightBg: '#F7F5F0',
    darkBg: '#0F0F0F',
  },
  {
    id: 'cobalt-blueprint',
    name: 'Cobalt Blueprint',
    description: 'Crisp drafting paper & engineering blue',
    accentColor: '#1D4ED8',
    lightBg: '#F3F6FA',
    darkBg: '#0D1117',
  },
  {
    id: 'forest-editorial',
    name: 'Forest Editorial',
    description: 'Muted sage paper & deep botanical green',
    accentColor: '#15803D',
    lightBg: '#F4F6F2',
    darkBg: '#0E1310',
  },
  {
    id: 'burnt-amber',
    name: 'Burnt Amber',
    description: 'Warm archival sand & terracotta orange',
    accentColor: '#C2410C',
    lightBg: '#F8F4EE',
    darkBg: '#12100E',
  },
  {
    id: 'royal-plum',
    name: 'Royal Plum',
    description: 'Soft gallery tint & refined violet accent',
    accentColor: '#7E22CE',
    lightBg: '#F6F4F7',
    darkBg: '#110E14',
  },
  {
    id: 'monochrome-ink',
    name: 'Monochrome Ink',
    description: 'Minimalist greyscale editorial contrast',
    accentColor: '#262626',
    lightBg: '#F5F5F4',
    darkBg: '#0C0C0C',
  },
];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  requireEmailVerification: true,
  themePreset: 'signal-red',
  accentColor: '#F0352A',
  lightBg: '#F7F5F0',
  darkBg: '#0F0F0F',
  defaultMode: 'light',
};

export function isValidHexColor(hex: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(hex.trim());
}

export function hexToRgbTuple(hex: string): string {
  const clean = isValidHexColor(hex) ? hex.trim().slice(1) : 'F0352A';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

export function darkenHex(hex: string, ratio = 0.14): string {
  const clean = isValidHexColor(hex) ? hex.trim().slice(1) : 'F0352A';
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n * (1 - ratio))));
  const toHex = (n: number) => clamp(n).toString(16).padStart(2, '0');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}
