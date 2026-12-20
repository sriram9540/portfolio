export type ThemeMode = 'light' | 'dark' | 'system';

export type NodeStatus = 'done' | 'in_progress' | 'upcoming' | 'paused';

export type UpdateCategory =
  | 'Achievement'
  | 'Update'
  | 'Project'
  | 'Certificate'
  | 'Publication'
  | 'Talk'
  | 'Learning';

export interface ProfileData {
  firstName: string;
  lastName: string;
  fullLegalName: string;
  monogram: string;
  statusLabel: string;
  eyebrow: string[];
  headline: string;
  shortBio: string;
  extendedBio: string;
  email: string;
  phone: string;
  phoneIsPlaceholder: boolean;
  location: string;
  timezone: string;
  university: string;
  degree: string;
  availability: string;
  portraitUrl: string;
  footerImageUrl: string;
  resumePdfUrl: string;
  resumePageCount: number;
  updatedAt?: string;
}

export interface ProjectItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  description: string;
  problem: string;
  approach: string;
  outcome: string;
  tags: string[];
  year: string;
  status: string;
  coverUrl: string;
  liveUrl?: string;
  repoUrl?: string;
  pinned: boolean;
  order: number;
  isPlaceholder?: boolean;
  role: string;
  stack: string[];
}

export interface RoadmapNode {
  id: string;
  title: string;
  phase: string;
  summary: string;
  targetDate: string;
  status: NodeStatus;
  progress: number; // 0..100
  order: number;
  skills: { name: string; done: boolean }[];
  relatedProjectSlugs: string[];
  notes: string;
  x: number; // normalized 0..1000 SVG coordinate
  y: number; // normalized 0..420 SVG coordinate
}

export interface RoadmapMeta {
  currentNodeId: string;
  markerX: number; // normalized 0..1000
  markerY: number; // normalized 0..420
  weeklyHours: number[]; // last 8 weeks
  streakWeeks: number;
  currentlyLearning: { title: string; focus: string; progress: number }[];
  currentlyBuilding: { title: string; focus: string; link?: string }[];
  updatedAt?: string;
}

export interface UpdateEntry {
  id: string;
  slug: string;
  title: string;
  category: UpdateCategory;
  date: string; // YYYY-MM-DD
  year: string;
  excerpt: string;
  body: string;
  imageUrl?: string;
  featured: boolean;
  linkUrl?: string;
  linkLabel?: string;
  roadmapNodeId?: string;
  tags: string[];
  isPlaceholder?: boolean;
}

export interface SocialLink {
  id: string;
  platform: 'github' | 'linkedin' | 'kaggle' | 'huggingface' | 'x';
  label: string;
  handle: string;
  url: string;
  isPlaceholder?: boolean;
  statPrimary: string;
  statSecondary: string;
  bio: string;
  skills?: string[];
  latestPost?: string;
}

export interface EducationItem {
  id: string;
  institution: string;
  period: string;
  program: string;
  grade: string;
  highlights: string[];
}

export interface ExperienceItem {
  id: string;
  role: string;
  org: string;
  period: string;
  location: string;
  type: 'leadership' | 'training';
  bullets: string[];
  certificateRef?: string;
}

export interface CertificationItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  credentialId?: string;
  details?: string;
  pdfUrl?: string;
  category: 'AI & Tools' | 'Programming' | 'Data & DSA' | 'Communication';
}

export interface SkillGroup {
  group: string;
  items: string[];
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
  read: boolean;
  source?: string;
}

export interface ContributionDay {
  date: string; // YYYY-MM-DD
  label: string; // e.g., "January 1"
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export type ResumeDownloadPurpose =
  | 'Hiring / Recruiting'
  | 'Internship Opportunity'
  | 'Project Collaboration'
  | 'Academic / Reference'
  | 'Other';

export interface ResumeDownloadRecord {
  id: string;
  email: string;
  name: string;
  purpose: ResumeDownloadPurpose;
  note: string;
  sourcePage: string;
  verified: boolean;
  verifiedBy: 'google' | 'none';
  createdAt: string;
}

export interface SiteSettings {
  requireEmailVerification: boolean;
  themePreset: string;
  accentColor: string;
  lightBg: string;
  darkBg: string;
  defaultMode: ThemeMode;
  updatedAt?: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  accentColor: string;
  lightBg: string;
  darkBg: string;
}

export interface PortfolioViewRecord {
  id: string;
  path: string;
  referrer: string;
  device: 'Desktop' | 'Mobile' | 'Tablet';
  createdAt: string;
}

export interface PortraitOverride {
  dataUrl: string;
  scale: number;
  offsetY: number;
  updatedAt?: string;
}
