import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Compass,
  FolderKanban,
  Home,
  Laptop,
  Lock,
  Mail,
  Moon,
  Newspaper,
  Search,
  Sun,
  User,
} from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { ThemeMode } from '../types';

interface CmdItem {
  id: string;
  group: 'Navigation' | 'Theme' | 'Shortcuts';
  label: string;
  hint?: string;
  icon: typeof Home;
  action: () => void;
}

export function CommandPalette() {
  const { cmdOpen, setCmdOpen, navigate, theme, setTheme, profile, showToast } = usePortfolio();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const items = useMemo<CmdItem[]>(
    () => [
      { id: 'nav-home', group: 'Navigation', label: 'Home', hint: 'G H', icon: Home, action: () => navigate('/') },
      { id: 'nav-about', group: 'Navigation', label: 'About & Resume', hint: 'G A', icon: User, action: () => navigate('/about') },
      { id: 'nav-projects', group: 'Navigation', label: 'Projects', hint: 'G P', icon: FolderKanban, action: () => navigate('/projects') },
      { id: 'nav-roadmap', group: 'Navigation', label: 'AI Engineer Roadmap', hint: 'G R', icon: Compass, action: () => navigate('/roadmap') },
      { id: 'nav-updates', group: 'Navigation', label: 'Achievements & Updates', hint: 'G U', icon: Newspaper, action: () => navigate('/updates') },
      { id: 'nav-contact', group: 'Navigation', label: 'Contact', hint: 'G C', icon: Mail, action: () => navigate('/contact') },
      { id: 'nav-admin', group: 'Navigation', label: 'Admin CMS (Private)', hint: 'G X', icon: Lock, action: () => navigate('/admin') },
      { id: 'theme-light', group: 'Theme', label: 'Theme: Light', hint: theme === 'light' ? 'ACTIVE' : '', icon: Sun, action: () => setTheme('light' as ThemeMode) },
      { id: 'theme-dark', group: 'Theme', label: 'Theme: Dark', hint: theme === 'dark' ? 'ACTIVE' : '', icon: Moon, action: () => setTheme('dark' as ThemeMode) },
      { id: 'theme-system', group: 'Theme', label: 'Theme: System', hint: theme === 'system' ? 'ACTIVE' : '', icon: Laptop, action: () => setTheme('system' as ThemeMode) },
      {
        id: 'act-email',
        group: 'Shortcuts',
        label: `Copy email (${profile.email})`,
        hint: 'COPY',
        icon: ArrowUpRight,
        action: () => {
          navigator.clipboard?.writeText(profile.email).catch(() => {});
          showToast('Email copied to clipboard.');
        },
      },
    ],
    [navigate, profile.email, setTheme, showToast, theme],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) => item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    if (cmdOpen) {
      setQuery('');
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [cmdOpen]);

  // Lock background page scroll cleanly while the search/theme palette is open
  useEffect(() => {
    if (!cmdOpen) return;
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

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.paddingRight = prevBodyPaddingRight;
    };
  }, [cmdOpen]);

  useEffect(() => {
    if (!cmdOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const picked = filtered[activeIdx];
        if (picked) {
          setCmdOpen(false);
          picked.action();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIdx, cmdOpen, filtered, setCmdOpen]);

  if (!cmdOpen || typeof document === 'undefined') return null;

  const groups: ('Navigation' | 'Theme' | 'Shortcuts')[] = ['Navigation', 'Theme', 'Shortcuts'];

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-start justify-center pt-[12vh] px-4 bg-[#0F0F0F]/55 backdrop-blur-sm overscroll-contain overflow-hidden"
      onClick={() => setCmdOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-xl paper-card rounded-2xl overflow-hidden text-[var(--ink)] max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--hairline)] shrink-0">
          <Search size={17} className="text-[var(--red)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            placeholder="Jump to a page, switch theme, or copy email…"
            className="w-full bg-transparent text-sm focus:outline-none placeholder:text-[var(--muted)]"
          />
          <kbd className="hidden sm:inline-flex px-2 py-0.5 text-[10px] font-mono-code uppercase border border-[var(--hairline)] rounded text-[var(--muted)]">
            Esc
          </kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto overscroll-contain py-2">
          {filtered.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-[var(--muted)]">
              No matching commands.
            </p>
          ) : (
            groups.map((grp) => {
              const groupItems = filtered.filter((i) => i.group === grp);
              if (groupItems.length === 0) return null;
              return (
                <div key={grp} className="mb-2 last:mb-0">
                  <p className="px-5 pt-2 pb-1 micro-label text-[var(--muted)]">{grp}</p>
                  {groupItems.map((item) => {
                    const idx = filtered.indexOf(item);
                    const active = idx === activeIdx;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => {
                          setCmdOpen(false);
                          item.action();
                        }}
                        className={`w-full px-5 py-2.5 flex items-center justify-between text-left transition-colors ${
                          active
                            ? 'bg-[var(--red)]/10 text-[var(--red)]'
                            : 'hover:bg-[var(--surface-alt)] text-[var(--ink)]'
                        }`}
                      >
                        <span className="flex items-center gap-3 text-sm font-medium">
                          <Icon size={15} className={active ? 'text-[var(--red)]' : 'text-[var(--muted)]'} />
                          {item.label}
                        </span>
                        {item.hint && (
                          <kbd
                            className={`px-2 py-0.5 text-[10px] font-mono-code rounded border ${
                              item.hint === 'ACTIVE'
                                ? 'border-[var(--red)] text-[var(--red)]'
                                : 'border-[var(--hairline)] text-[var(--muted)]'
                            }`}
                          >
                            {item.hint}
                          </kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        <div className="px-5 py-2.5 border-t border-[var(--hairline)] bg-[var(--surface-alt)]/50 flex items-center justify-between text-[10px] font-mono-code text-[var(--muted)]">
          <span>↑↓ Navigate · Enter Select</span>
          <span>Cmd / Ctrl + K</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
