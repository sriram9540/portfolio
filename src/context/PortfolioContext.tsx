import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  INITIAL_CERTIFICATIONS,
  INITIAL_EDUCATION,
  INITIAL_EXPERIENCE,
  INITIAL_PROFILE,
  INITIAL_PROJECTS,
  INITIAL_ROADMAP_META,
  INITIAL_ROADMAP_NODES,
  INITIAL_SKILLS,
  INITIAL_SOCIALS,
  INITIAL_UPDATES,
} from '../data/seed';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import {
  CertificationItem,
  ContactMessage,
  EducationItem,
  ExperienceItem,
  PortraitOverride,
  PortfolioViewRecord,
  ProfileData,
  ProjectItem,
  ResumeDownloadPurpose,
  ResumeDownloadRecord,
  RoadmapMeta,
  RoadmapNode,
  SiteSettings,
  SkillGroup,
  SocialLink,
  ThemeMode,
  UpdateEntry,
} from '../types';
import {
  darkenHex,
  DEFAULT_SITE_SETTINGS,
  detectDeviceType,
  hexToRgbTuple,
  isValidHexColor,
} from '../utils/portfolioLogic';

const THEME_STORAGE_KEY = 'tc_portfolio_theme_v1';
const SETTINGS_CACHE_KEY = 'tc_portfolio_settings_v1';
const PORTRAIT_CACHE_KEY = 'tc_portfolio_portrait_v1';
const LOCAL_CACHE_KEY = 'tc_portfolio_cache_v1';

interface PortfolioContextValue {
  // Navigation & transition
  currentPath: string;
  navigate: (to: string) => void;
  wipePhase: 'idle' | 'enter' | 'exit';

  // Theme & UI overlays
  theme: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  setTheme: (mode: ThemeMode) => void;
  cmdOpen: boolean;
  setCmdOpen: (open: boolean) => void;
  splashVisible: boolean;
  dismissSplash: () => void;

  // Data
  profile: ProfileData;
  projects: ProjectItem[];
  roadmapNodes: RoadmapNode[];
  roadmapMeta: RoadmapMeta;
  updates: UpdateEntry[];
  socials: SocialLink[];
  education: EducationItem[];
  experience: ExperienceItem[];
  skills: SkillGroup[];
  certifications: CertificationItem[];
  messages: ContactMessage[];
  resumeDownloads: ResumeDownloadRecord[];
  portfolioViews: PortfolioViewRecord[];
  siteSettings: SiteSettings;
  portraitOverride: PortraitOverride | null;
  activePortraitUrl: string;
  loadingData: boolean;
  syncStatus: 'idle' | 'saving' | 'saved' | 'error';

  // Auth
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  signInAsAdmin: () => Promise<void>;
  signOutAdmin: () => Promise<void>;
  verifyVisitorWithGoogle: () => Promise<User | null>;
  signOutVisitor: () => Promise<void>;

  // Public actions
  submitContactMessage: (payload: {
    name: string;
    email: string;
    subject: string;
    message: string;
    source?: string;
  }) => Promise<void>;
  recordResumeDownload: (payload: {
    email: string;
    name?: string;
    purpose: ResumeDownloadPurpose;
    note?: string;
    sourcePage?: string;
  }) => Promise<void>;

  // Admin CRUD actions
  saveProfile: (next: ProfileData) => Promise<void>;
  savePortraitOverride: (next: PortraitOverride) => Promise<void>;
  resetPortraitOverride: () => Promise<void>;
  saveSiteSettings: (next: SiteSettings) => Promise<void>;
  previewSiteSettings: (next: SiteSettings) => void;
  saveProject: (project: ProjectItem) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  saveRoadmapNode: (node: RoadmapNode) => Promise<void>;
  deleteRoadmapNode: (nodeId: string) => Promise<void>;
  saveRoadmapMeta: (meta: RoadmapMeta) => Promise<void>;
  saveUpdate: (entry: UpdateEntry) => Promise<void>;
  deleteUpdate: (updateId: string) => Promise<void>;
  saveSocial: (social: SocialLink) => Promise<void>;
  saveCertifications: (items: CertificationItem[]) => Promise<void>;
  saveEducation: (items: EducationItem[]) => Promise<void>;
  saveExperience: (items: ExperienceItem[]) => Promise<void>;
  saveSkills: (items: SkillGroup[]) => Promise<void>;
  toggleMessageRead: (id: string, read: boolean) => Promise<void>;
  deleteMessage: (id: string) => Promise<void>;
  deleteResumeDownload: (id: string) => Promise<void>;
  deletePortfolioView: (id: string) => Promise<void>;
  seedInitialDataToCloud: () => Promise<void>;
  loadMessages: () => Promise<void>;
  loadResumeDownloads: () => Promise<void>;
  loadPortfolioViews: () => Promise<void>;
  exportBackupJson: () => string;
  toast: { message: string; tone: 'info' | 'error' } | null;
  showToast: (message: string, tone?: 'info' | 'error') => void;
}

const PortfolioContext = createContext<PortfolioContextValue | null>(null);

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function PortfolioProvider({ children }: { children: React.ReactNode }) {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );
  const [wipePhase, setWipePhase] = useState<'idle' | 'enter' | 'exit'>('idle');

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'light';
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'dark' || stored === 'light' || stored === 'system' ? stored : 'light';
  });
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(getSystemTheme);
  const [cmdOpen, setCmdOpen] = useState(false);

  const [splashVisible, setSplashVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return false;
    if (window.location.pathname !== '/') return false;
    return window.sessionStorage.getItem('tc_splash_seen') !== '1';
  });

  // Portfolio state seeded with authentic verified data
  const [profile, setProfile] = useState<ProfileData>(INITIAL_PROFILE);
  const [projects, setProjects] = useState<ProjectItem[]>(INITIAL_PROJECTS);
  const [roadmapNodes, setRoadmapNodes] = useState<RoadmapNode[]>(INITIAL_ROADMAP_NODES);
  const [roadmapMeta, setRoadmapMeta] = useState<RoadmapMeta>(INITIAL_ROADMAP_META);
  const [updates, setUpdates] = useState<UpdateEntry[]>(INITIAL_UPDATES);
  const [socials, setSocials] = useState<SocialLink[]>(INITIAL_SOCIALS);
  const [certifications, setCertifications] =
    useState<CertificationItem[]>(INITIAL_CERTIFICATIONS);
  const [education, setEducation] = useState<EducationItem[]>(INITIAL_EDUCATION);
  const [experience, setExperience] = useState<ExperienceItem[]>(INITIAL_EXPERIENCE);
  const [skills, setSkills] = useState<SkillGroup[]>(INITIAL_SKILLS);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [resumeDownloads, setResumeDownloads] = useState<ResumeDownloadRecord[]>([]);
  const [portfolioViews, setPortfolioViews] = useState<PortfolioViewRecord[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() => {
    if (typeof window === 'undefined') return DEFAULT_SITE_SETTINGS;
    try {
      const cached = JSON.parse(window.localStorage.getItem(SETTINGS_CACHE_KEY) || 'null');
      if (cached && typeof cached === 'object') {
        return { ...DEFAULT_SITE_SETTINGS, ...cached };
      }
    } catch {
      // ignore invalid cache
    }
    return DEFAULT_SITE_SETTINGS;
  });
  const [portraitOverride, setPortraitOverride] = useState<PortraitOverride | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const cached = JSON.parse(window.localStorage.getItem(PORTRAIT_CACHE_KEY) || 'null');
      if (cached && typeof cached === 'object' && typeof cached.dataUrl === 'string') {
        return cached as PortraitOverride;
      }
    } catch {
      // ignore invalid cache
    }
    return null;
  });
  const [loadingData, setLoadingData] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Auth
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'error' } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const isAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );

  const showToast = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ message, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const resolvedTheme: 'light' | 'dark' = theme === 'system' ? systemTheme : theme;

  // Apply light/dark class AND live admin color overrides to <html>
  useEffect(() => {
    const root = document.documentElement;
    const accent = isValidHexColor(siteSettings.accentColor)
      ? siteSettings.accentColor
      : DEFAULT_SITE_SETTINGS.accentColor;
    const lightBg = isValidHexColor(siteSettings.lightBg)
      ? siteSettings.lightBg
      : DEFAULT_SITE_SETTINGS.lightBg;
    const darkBg = isValidHexColor(siteSettings.darkBg)
      ? siteSettings.darkBg
      : DEFAULT_SITE_SETTINGS.darkBg;
    const accentDark = darkenHex(accent, 0.14);
    const accentRgb = hexToRgbTuple(accent);

    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    let styleEl = document.getElementById('admin-theme-overrides') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'admin-theme-overrides';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `
      :root {
        --bg: ${lightBg};
        --red: ${accent};
        --red-dark: ${accentDark};
        --red-rgb: ${accentRgb};
      }
      .dark {
        --bg: ${darkBg};
        --red: ${accent};
        --red-dark: ${accentDark};
        --red-rgb: ${accentRgb};
      }
    `;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', resolvedTheme === 'dark' ? darkBg : lightBg);
    }
  }, [resolvedTheme, siteSettings]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  }, []);

  const dismissSplash = useCallback(() => {
    setSplashVisible(false);
    try {
      window.sessionStorage.setItem('tc_splash_seen', '1');
    } catch {
      // ignore storage quota errors
    }
  }, []);

  // Global Cmd/Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Browser back/forward
  useEffect(() => {
    const onPop = () => setCurrentPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Red wipe SPA navigation
  const navigate = useCallback(
    (to: string) => {
      const target = to.startsWith('/') ? to : `/${to}`;
      if (target === currentPath) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (prefersReduced) {
        window.history.pushState({}, '', target);
        setCurrentPath(target);
        window.scrollTo({ top: 0 });
        return;
      }

      setWipePhase('enter');
      window.setTimeout(() => {
        window.history.pushState({}, '', target);
        setCurrentPath(target);
        window.scrollTo({ top: 0 });
        setWipePhase('exit');
        window.setTimeout(() => setWipePhase('idle'), 440);
      }, 280);
    },
    [currentPath],
  );

  // Firebase Auth listener + startup connection check
  useEffect(() => {
    testConnection().catch(() => {});
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Persist local lightweight cache for instant paint & offline grace
  const persistLocalCache = useCallback(
    (next: {
      profile?: ProfileData;
      projects?: ProjectItem[];
      roadmapNodes?: RoadmapNode[];
      roadmapMeta?: RoadmapMeta;
      updates?: UpdateEntry[];
      socials?: SocialLink[];
    }) => {
      try {
        const existing = JSON.parse(window.localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
        window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify({ ...existing, ...next }));
      } catch {
        // ignore
      }
    },
    [],
  );

  // Hydrate public collections from Firestore once on mount (fallback to seed seamlessly)
  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      setLoadingData(true);
      try {
        const [siteSnap, projSnap, nodeSnap, updSnap, socSnap] = await Promise.all([
          getDocs(query(collection(db, 'siteContent'), limit(20))),
          getDocs(query(collection(db, 'projects'), limit(30))),
          getDocs(query(collection(db, 'roadmapNodes'), limit(40))),
          getDocs(query(collection(db, 'updates'), limit(60))),
          getDocs(query(collection(db, 'socials'), limit(15))),
        ]);

        if (!active) return;

        siteSnap.forEach((d) => {
          if (d.id === 'profile') setProfile(d.data() as ProfileData);
          if (d.id === 'roadmapMeta') setRoadmapMeta(d.data() as RoadmapMeta);
          if (d.id === 'portrait') {
            const data = d.data() as PortraitOverride;
            if (data && typeof data.dataUrl === 'string') {
              setPortraitOverride(data);
              try {
                window.localStorage.setItem(PORTRAIT_CACHE_KEY, JSON.stringify(data));
              } catch {
                // ignore storage quota errors
              }
            }
          }
          if (d.id === 'settings') {
            const loaded = { ...DEFAULT_SITE_SETTINGS, ...(d.data() as Partial<SiteSettings>) };
            setSiteSettings(loaded);
            try {
              window.localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(loaded));
              // Respect admin defaultMode only when visitor has not picked their own preference
              if (!window.localStorage.getItem(THEME_STORAGE_KEY)) {
                setThemeState(loaded.defaultMode);
              }
            } catch {
              // ignore storage errors
            }
          }
          const docItems = (d.data() as { items?: unknown }).items;
          if (d.id === 'certifications' && Array.isArray(docItems)) {
            setCertifications(docItems as CertificationItem[]);
          }
          if (d.id === 'education' && Array.isArray(docItems)) {
            setEducation(docItems as EducationItem[]);
          }
          if (d.id === 'experience' && Array.isArray(docItems)) {
            setExperience(docItems as ExperienceItem[]);
          }
          if (d.id === 'skills' && Array.isArray(docItems)) {
            setSkills(docItems as SkillGroup[]);
          }
        });

        if (!projSnap.empty) {
          const loaded = projSnap.docs.map((d) => d.data() as ProjectItem).sort((a, b) => a.order - b.order);
          setProjects(loaded);
        }
        if (!nodeSnap.empty) {
          const loaded = nodeSnap.docs.map((d) => d.data() as RoadmapNode).sort((a, b) => a.order - b.order);
          setRoadmapNodes(loaded);
        }
        if (!updSnap.empty) {
          const loaded = updSnap.docs
            .map((d) => d.data() as UpdateEntry)
            .sort((a, b) => (a.date < b.date ? 1 : -1));
          setUpdates(loaded);
        }
        if (!socSnap.empty) {
          setSocials(socSnap.docs.map((d) => d.data() as SocialLink));
        }
      } catch {
        // First visit before cloud seed or offline: keep verified local seed data gracefully
      } finally {
        if (active) setLoadingData(false);
      }
    };
    hydrate();
    return () => {
      active = false;
    };
  }, []);

  const signInAsAdmin = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        await signOut(auth);
        showToast('Access restricted to portfolio owner account.', 'error');
        return;
      }
      showToast('Signed in to Admin CMS.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      showToast(msg, 'error');
    }
  }, [showToast]);

  const signOutAdmin = useCallback(async () => {
    await signOut(auth);
    setMessages([]);
    setResumeDownloads([]);
    setPortfolioViews([]);
    showToast('Signed out.');
  }, [showToast]);

  // Separate Firebase Google sign-in strictly for verifying a downloader's email address.
  // Does NOT grant admin access (isAdmin strictly checks verified ADMIN_EMAIL).
  const verifyVisitorWithGoogle = useCallback(async (): Promise<User | null> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified || !cred.user.email) {
        showToast('Your Google email could not be verified.', 'error');
        return null;
      }
      showToast(`Email verified: ${cred.user.email}`);
      return cred.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google verification cancelled.';
      showToast(msg, 'error');
      return null;
    }
  }, [showToast]);

  const signOutVisitor = useCallback(async () => {
    await signOut(auth);
    showToast('Signed out of verification account.');
  }, [showToast]);

  const loadMessages = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const snap = await getDocs(query(collection(db, 'messages'), limit(100)));
      const loaded = snap.docs
        .map((d) => ({ ...(d.data() as ContactMessage), id: d.id }))
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      setMessages(loaded);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'messages');
    }
  }, [isAdmin]);

  const loadResumeDownloads = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const snap = await getDocs(query(collection(db, 'resumeDownloads'), limit(200)));
      const loaded = snap.docs
        .map((d) => ({ ...(d.data() as ResumeDownloadRecord), id: d.id }))
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      setResumeDownloads(loaded);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'resumeDownloads');
    }
  }, [isAdmin]);

  const loadPortfolioViews = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const snap = await getDocs(query(collection(db, 'portfolioViews'), limit(200)));
      const loaded = snap.docs
        .map((d) => ({ ...(d.data() as PortfolioViewRecord), id: d.id }))
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      setPortfolioViews(loaded);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'portfolioViews');
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      loadMessages().catch(() => {});
      loadResumeDownloads().catch(() => {});
      loadPortfolioViews().catch(() => {});
    }
  }, [authReady, isAdmin, loadMessages, loadResumeDownloads, loadPortfolioViews]);

  // Anonymous once-per-session viewer tracking (skips /admin and signed-in owner visits)
  useEffect(() => {
    if (!authReady || isAdmin) return;
    if (typeof window === 'undefined') return;
    const path = window.location.pathname || '/';
    if (path.startsWith('/admin')) return;
    const timer = window.setTimeout(() => {
      try {
        if (window.sessionStorage.getItem('tc_view_logged') === '1') return;
        window.sessionStorage.setItem('tc_view_logged', '1');
      } catch {
        return;
      }
      const id = `vw_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const record: PortfolioViewRecord = {
        id,
        path: path.slice(0, 160),
        referrer: (document.referrer || 'Direct').slice(0, 240),
        device: detectDeviceType(window.innerWidth),
        createdAt: new Date().toISOString(),
      };
      setDoc(doc(db, 'portfolioViews', id), record).catch(() => {
        // Silently ignore offline/ad-block errors so visitor experience is never interrupted
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [authReady, isAdmin]);

  const submitContactMessage = useCallback(
    async (payload: {
      name: string;
      email: string;
      subject: string;
      message: string;
      source?: string;
    }) => {
      const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const record: ContactMessage = {
        id,
        name: payload.name.trim().slice(0, 120),
        email: payload.email.trim().slice(0, 160),
        subject: payload.subject.trim().slice(0, 160),
        message: payload.message.trim().slice(0, 3000),
        createdAt: new Date().toISOString(),
        read: false,
        source: (payload.source || 'portfolio').slice(0, 40),
      };
      try {
        await setDoc(doc(db, 'messages', id), record);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `messages/${id}`);
      }
    },
    [],
  );

  const recordResumeDownload = useCallback(
    async (payload: {
      email: string;
      name?: string;
      purpose: ResumeDownloadPurpose;
      note?: string;
      sourcePage?: string;
    }) => {
      const activeUser = auth.currentUser;
      const isVerified = Boolean(activeUser && activeUser.emailVerified && activeUser.email);
      const id = `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const record: ResumeDownloadRecord = {
        id,
        // Use exact token email verbatim when verified so Firestore rules match 100%
        email: (isVerified && activeUser?.email ? activeUser.email : payload.email.trim()).slice(
          0,
          160,
        ),
        name: (payload.name || (isVerified ? activeUser?.displayName || '' : '')).trim().slice(0, 120),
        purpose: payload.purpose,
        note: (payload.note || '').trim().slice(0, 500),
        sourcePage: (payload.sourcePage || currentPath || '/').slice(0, 120),
        verified: isVerified,
        verifiedBy: isVerified ? 'google' : 'none',
        createdAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'resumeDownloads', id), record);
        if (isAdmin) {
          setResumeDownloads((prev) => [record, ...prev]);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `resumeDownloads/${id}`);
      }
    },
    [currentPath, isAdmin],
  );

  const runSave = useCallback(
    async (fn: () => Promise<void>, successMessage: string) => {
      setSyncStatus('saving');
      try {
        await fn();
        setSyncStatus('saved');
        showToast(successMessage);
        window.setTimeout(() => setSyncStatus('idle'), 1600);
      } catch (err) {
        setSyncStatus('error');
        showToast(err instanceof Error ? 'Save failed — check permissions.' : 'Save failed.', 'error');
        throw err;
      }
    },
    [showToast],
  );

  const previewSiteSettings = useCallback((next: SiteSettings) => {
    setSiteSettings(next);
  }, []);

  const saveSiteSettings = useCallback(
    async (next: SiteSettings) => {
      const stamped: SiteSettings = { ...next, updatedAt: new Date().toISOString() };
      setSiteSettings(stamped);
      try {
        window.localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(stamped));
      } catch {
        // ignore storage errors
      }
      await runSave(async () => {
        try {
          await setDoc(doc(db, 'siteContent', 'settings'), stamped);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'siteContent/settings');
        }
      }, 'Theme & verification settings saved.');
    },
    [runSave],
  );

  const saveProfile = useCallback(
    async (next: ProfileData) => {
      const stamped = { ...next, updatedAt: new Date().toISOString() };
      setProfile(stamped);
      persistLocalCache({ profile: stamped });
      await runSave(async () => {
        try {
          await setDoc(doc(db, 'siteContent', 'profile'), stamped);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'siteContent/profile');
        }
      }, 'Profile saved.');
    },
    [runSave, persistLocalCache],
  );

  const saveCertifications = useCallback(
    async (items: CertificationItem[]) => {
      await runSave(async () => {
        try {
          await setDoc(doc(db, 'siteContent', 'certifications'), {
            items,
            updatedAt: new Date().toISOString(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'siteContent/certifications');
        }
      }, 'Certifications saved.');
      setCertifications(items);
    },
    [runSave],
  );

  const saveEducation = useCallback(
    async (items: EducationItem[]) => {
      await runSave(async () => {
        try {
          await setDoc(doc(db, 'siteContent', 'education'), {
            items,
            updatedAt: new Date().toISOString(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'siteContent/education');
        }
      }, 'Education saved.');
      setEducation(items);
    },
    [runSave],
  );

  const saveExperience = useCallback(
    async (items: ExperienceItem[]) => {
      await runSave(async () => {
        try {
          await setDoc(doc(db, 'siteContent', 'experience'), {
            items,
            updatedAt: new Date().toISOString(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'siteContent/experience');
        }
      }, 'Experience saved.');
      setExperience(items);
    },
    [runSave],
  );

  const saveSkills = useCallback(
    async (items: SkillGroup[]) => {
      await runSave(async () => {
        try {
          await setDoc(doc(db, 'siteContent', 'skills'), {
            items,
            updatedAt: new Date().toISOString(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'siteContent/skills');
        }
      }, 'Skills saved.');
      setSkills(items);
    },
    [runSave],
  );

  const savePortraitOverride = useCallback(
    async (next: PortraitOverride) => {
      const stamped: PortraitOverride = {
        dataUrl: next.dataUrl,
        scale: Math.max(0.7, Math.min(1.5, Number(next.scale) || 1.04)),
        offsetY: Math.max(-80, Math.min(120, Math.round(Number(next.offsetY) || 0))),
        updatedAt: new Date().toISOString(),
      };
      setPortraitOverride(stamped);
      try {
        window.localStorage.setItem(PORTRAIT_CACHE_KEY, JSON.stringify(stamped));
      } catch {
        // ignore storage quota errors
      }
      await runSave(async () => {
        try {
          await setDoc(doc(db, 'siteContent', 'portrait'), stamped);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'siteContent/portrait');
        }
      }, 'Intro portrait cutout updated live.');
    },
    [runSave],
  );

  const resetPortraitOverride = useCallback(async () => {
    setPortraitOverride(null);
    try {
      window.localStorage.removeItem(PORTRAIT_CACHE_KEY);
    } catch {
      // ignore storage errors
    }
    await runSave(async () => {
      try {
        await deleteDoc(doc(db, 'siteContent', 'portrait'));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, 'siteContent/portrait');
      }
    }, 'Restored default intro portrait.');
  }, [runSave]);

  const saveProject = useCallback(
    async (project: ProjectItem) => {
      setProjects((prev) => {
        const exists = prev.some((p) => p.id === project.id);
        const next = exists ? prev.map((p) => (p.id === project.id ? project : p)) : [...prev, project];
        return next.sort((a, b) => a.order - b.order);
      });
      await runSave(async () => {
        try {
          await setDoc(doc(db, 'projects', project.id), project);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `projects/${project.id}`);
        }
      }, `Saved project "${project.title}".`);
    },
    [runSave],
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      await runSave(async () => {
        try {
          await deleteDoc(doc(db, 'projects', projectId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `projects/${projectId}`);
        }
      }, 'Project removed.');
    },
    [runSave],
  );

  const saveRoadmapNode = useCallback(
    async (node: RoadmapNode) => {
      setRoadmapNodes((prev) => {
        const exists = prev.some((n) => n.id === node.id);
        const next = exists ? prev.map((n) => (n.id === node.id ? node : n)) : [...prev, node];
        return next.sort((a, b) => a.order - b.order);
      });
      await runSave(async () => {
        try {
          await setDoc(doc(db, 'roadmapNodes', node.id), node);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `roadmapNodes/${node.id}`);
        }
      }, `Updated "${node.title}".`);
    },
    [runSave],
  );

  const deleteRoadmapNode = useCallback(
    async (nodeId: string) => {
      setRoadmapNodes((prev) => prev.filter((n) => n.id !== nodeId));
      await runSave(async () => {
        try {
          await deleteDoc(doc(db, 'roadmapNodes', nodeId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `roadmapNodes/${nodeId}`);
        }
      }, 'Roadmap node deleted.');
    },
    [runSave],
  );

  const saveRoadmapMeta = useCallback(
    async (meta: RoadmapMeta) => {
      const stamped = { ...meta, updatedAt: new Date().toISOString() };
      setRoadmapMeta(stamped);
      persistLocalCache({ roadmapMeta: stamped });
      await runSave(async () => {
        try {
          await setDoc(doc(db, 'siteContent', 'roadmapMeta'), stamped);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'siteContent/roadmapMeta');
        }
      }, 'Roadmap position updated.');
    },
    [persistLocalCache, runSave],
  );

  const saveUpdate = useCallback(
    async (entry: UpdateEntry) => {
      setUpdates((prev) => {
        const exists = prev.some((u) => u.id === entry.id);
        const next = exists ? prev.map((u) => (u.id === entry.id ? entry : u)) : [entry, ...prev];
        return next.sort((a, b) => (a.date < b.date ? 1 : -1));
      });
      await runSave(async () => {
        try {
          await setDoc(doc(db, 'updates', entry.id), entry);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `updates/${entry.id}`);
        }
      }, `Published "${entry.title}".`);
    },
    [runSave],
  );

  const deleteUpdate = useCallback(
    async (updateId: string) => {
      setUpdates((prev) => prev.filter((u) => u.id !== updateId));
      await runSave(async () => {
        try {
          await deleteDoc(doc(db, 'updates', updateId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `updates/${updateId}`);
        }
      }, 'Update deleted.');
    },
    [runSave],
  );

  const saveSocial = useCallback(
    async (social: SocialLink) => {
      setSocials((prev) => prev.map((s) => (s.id === social.id ? social : s)));
      await runSave(async () => {
        try {
          await setDoc(doc(db, 'socials', social.id), social);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `socials/${social.id}`);
        }
      }, `Saved ${social.label}.`);
    },
    [runSave],
  );

  const toggleMessageRead = useCallback(
    async (id: string, read: boolean) => {
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, read } : m)));
      try {
        await updateDoc(doc(db, 'messages', id), { read });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `messages/${id}`);
      }
    },
    [],
  );

  const deleteMessage = useCallback(
    async (id: string) => {
      setMessages((prev) => prev.filter((m) => m.id !== id));
      try {
        await deleteDoc(doc(db, 'messages', id));
        showToast('Message deleted.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `messages/${id}`);
      }
    },
    [showToast],
  );

  const deleteResumeDownload = useCallback(
    async (id: string) => {
      setResumeDownloads((prev) => prev.filter((r) => r.id !== id));
      try {
        await deleteDoc(doc(db, 'resumeDownloads', id));
        showToast('Download log removed.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `resumeDownloads/${id}`);
      }
    },
    [showToast],
  );

  const deletePortfolioView = useCallback(
    async (id: string) => {
      setPortfolioViews((prev) => prev.filter((v) => v.id !== id));
      try {
        await deleteDoc(doc(db, 'portfolioViews', id));
        showToast('Viewer entry removed.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `portfolioViews/${id}`);
      }
    },
    [showToast],
  );

  // Explicit admin-triggered one-time cloud seed
  const seedInitialDataToCloud = useCallback(async () => {
    if (!isAdmin) return;
    await runSave(async () => {
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'siteContent', 'profile'), {
          ...profile,
          updatedAt: new Date().toISOString(),
        });
        batch.set(doc(db, 'siteContent', 'roadmapMeta'), {
          ...roadmapMeta,
          updatedAt: new Date().toISOString(),
        });
        const contentUpdatedAt = new Date().toISOString();
        batch.set(doc(db, 'siteContent', 'certifications'), {
          items: certifications,
          updatedAt: contentUpdatedAt,
        });
        batch.set(doc(db, 'siteContent', 'education'), {
          items: education,
          updatedAt: contentUpdatedAt,
        });
        batch.set(doc(db, 'siteContent', 'experience'), {
          items: experience,
          updatedAt: contentUpdatedAt,
        });
        batch.set(doc(db, 'siteContent', 'skills'), {
          items: skills,
          updatedAt: contentUpdatedAt,
        });
        projects.slice(0, 10).forEach((p) => batch.set(doc(db, 'projects', p.id), p));
        roadmapNodes.slice(0, 12).forEach((n) => batch.set(doc(db, 'roadmapNodes', n.id), n));
        updates.slice(0, 10).forEach((u) => batch.set(doc(db, 'updates', u.id), u));
        socials.slice(0, 8).forEach((s) => batch.set(doc(db, 'socials', s.id), s));
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
      }
    }, 'Synced current portfolio data to Firestore.');
  }, [
    certifications,
    education,
    experience,
    isAdmin,
    profile,
    projects,
    roadmapMeta,
    roadmapNodes,
    runSave,
    skills,
    socials,
    updates,
  ]);

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        profile,
        projects,
        roadmapNodes,
        roadmapMeta,
        updates,
        socials,
        education,
        experience,
        skills,
        certifications,
      },
      null,
      2,
    );
  }, [
    certifications,
    education,
    experience,
    profile,
    projects,
    roadmapMeta,
    roadmapNodes,
    skills,
    socials,
    updates,
  ]);

  const activePortraitUrl = portraitOverride?.dataUrl || profile.portraitUrl;

  const value = useMemo<PortfolioContextValue>(
    () => ({
      currentPath,
      navigate,
      wipePhase,
      theme,
      resolvedTheme,
      setTheme,
      cmdOpen,
      setCmdOpen,
      splashVisible,
      dismissSplash,
      profile,
      projects,
      roadmapNodes,
      roadmapMeta,
      updates,
      socials,
      education,
      experience,
      skills,
      certifications,
      messages,
      resumeDownloads,
      portfolioViews,
      siteSettings,
      portraitOverride,
      activePortraitUrl,
      loadingData,
      syncStatus,
      authReady,
      user,
      isAdmin,
      signInAsAdmin,
      signOutAdmin,
      verifyVisitorWithGoogle,
      signOutVisitor,
      submitContactMessage,
      recordResumeDownload,
      saveProfile,
      savePortraitOverride,
      resetPortraitOverride,
      saveSiteSettings,
      previewSiteSettings,
      saveProject,
      deleteProject,
      saveRoadmapNode,
      deleteRoadmapNode,
      saveRoadmapMeta,
      saveUpdate,
      deleteUpdate,
      saveSocial,
      saveCertifications,
      saveEducation,
      saveExperience,
      saveSkills,
      toggleMessageRead,
      deleteMessage,
      deleteResumeDownload,
      deletePortfolioView,
      seedInitialDataToCloud,
      loadMessages,
      loadResumeDownloads,
      loadPortfolioViews,
      exportBackupJson,
      toast,
      showToast,
    }),
    [
      currentPath,
      navigate,
      wipePhase,
      theme,
      resolvedTheme,
      setTheme,
      cmdOpen,
      splashVisible,
      dismissSplash,
      profile,
      projects,
      roadmapNodes,
      roadmapMeta,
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
      loadingData,
      syncStatus,
      authReady,
      user,
      isAdmin,
      signInAsAdmin,
      signOutAdmin,
      verifyVisitorWithGoogle,
      signOutVisitor,
      submitContactMessage,
      recordResumeDownload,
      saveProfile,
      savePortraitOverride,
      resetPortraitOverride,
      saveSiteSettings,
      previewSiteSettings,
      saveProject,
      deleteProject,
      saveRoadmapNode,
      deleteRoadmapNode,
      saveRoadmapMeta,
      saveUpdate,
      deleteUpdate,
      saveSocial,
      saveCertifications,
      saveEducation,
      saveExperience,
      saveSkills,
      toggleMessageRead,
      deleteMessage,
      deleteResumeDownload,
      deletePortfolioView,
      seedInitialDataToCloud,
      loadMessages,
      loadResumeDownloads,
      loadPortfolioViews,
      exportBackupJson,
      toast,
      showToast,
    ],
  );

  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

export function usePortfolio(): PortfolioContextValue {
  const ctx = useContext(PortfolioContext);
  if (!ctx) throw new Error('usePortfolio must be used inside PortfolioProvider');
  return ctx;
}
