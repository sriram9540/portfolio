import { useEffect, useState } from 'react';
import { ArrowUpRight, Command, Menu, X } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';

const LEFT_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
];

const RIGHT_LINKS = [
  { label: 'Projects', to: '/projects' },
  { label: 'Roadmap', to: '/roadmap' },
  { label: 'Updates', to: '/updates' },
];

export function Navbar() {
  const { currentPath, navigate, profile, setCmdOpen } = usePortfolio();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const isRoadmapRoute = currentPath.startsWith('/roadmap');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isActive = (to: string) => {
    if (to === '/') return currentPath === '/';
    return currentPath === to || currentPath.startsWith(`${to}/`);
  };

  const handleLink = (to: string) => {
    setMobileOpen(false);
    navigate(to);
  };

  const barBg = isRoadmapRoute
    ? scrolled
      ? 'bg-[#0F0F0F]/92 border-b border-white/10 backdrop-blur-md text-[#F7F5F0]'
      : 'bg-[#0F0F0F]/80 border-b border-white/5 backdrop-blur-sm text-[#F7F5F0]'
    : scrolled
      ? 'bg-[var(--bg)]/94 border-b border-[var(--hairline)] backdrop-blur-md text-[var(--ink)]'
      : 'bg-[var(--bg)]/85 border-b border-transparent backdrop-blur-sm text-[var(--ink)]';

  return (
    <header className={`sticky top-0 z-50 transition-colors duration-300 ${barBg}`}>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        {/* Left Zone */}
        <div className="flex items-center gap-6 min-w-0">
          <nav aria-label="Primary left navigation" className="hidden md:flex items-center gap-7">
            {LEFT_LINKS.map((item) => {
              const active = isActive(item.to);
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => handleLink(item.to)}
                  className={`micro-label relative inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                    active
                      ? 'text-[var(--red)]'
                      : isRoadmapRoute
                        ? 'text-[#F7F5F0]/80 hover:text-[var(--red)]'
                        : 'text-[var(--ink)]/80 hover:text-[var(--red)]'
                  }`}
                >
                  {active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--red)]" />}
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Compact Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className={`md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors ${
              isRoadmapRoute
                ? 'border-white/15 text-[#F7F5F0] hover:border-[var(--red)]'
                : 'border-[var(--hairline)] text-[var(--ink)] hover:border-[var(--red)]'
            }`}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>

        {/* Center Zone: Brand Logo */}
        <button
          type="button"
          onClick={() => handleLink('/')}
          className="group flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap text-[var(--red)] focus:outline-none"
          aria-label="Go to Home"
        >
          <span
            aria-hidden="true"
            className="block h-6 w-9 sm:h-7 sm:w-11 bg-current transition-transform duration-200 group-hover:scale-105"
            style={{
              maskImage: "url('/assets/brand/logo-mark.png')",
              WebkitMaskImage: "url('/assets/brand/logo-mark.png')",
              maskRepeat: 'no-repeat',
              WebkitMaskRepeat: 'no-repeat',
              maskPosition: 'center',
              WebkitMaskPosition: 'center',
              maskSize: 'contain',
              WebkitMaskSize: 'contain',
            }}
          />
          <span className="font-display text-[22px] sm:text-[26px] tracking-[-0.06em] leading-none transition-transform duration-200 group-hover:scale-105">
            {profile.firstName}
          </span>
        </button>

        {/* Right Zone */}
        <div className="flex items-center justify-end gap-4 lg:gap-6 min-w-0">
          <nav aria-label="Primary right navigation" className="hidden md:flex items-center gap-6">
            {RIGHT_LINKS.map((item) => {
              const active = isActive(item.to);
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => handleLink(item.to)}
                  className={`micro-label relative inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                    active
                      ? 'text-[var(--red)]'
                      : isRoadmapRoute
                        ? 'text-[#F7F5F0]/80 hover:text-[var(--red)]'
                        : 'text-[var(--ink)]/80 hover:text-[var(--red)]'
                  }`}
                >
                  {active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--red)]" />}
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Cmd+K trigger */}
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-mono-code transition-colors ${
              isRoadmapRoute
                ? 'border-white/15 text-[#F7F5F0]/70 hover:border-[var(--red)] hover:text-white'
                : 'border-[var(--hairline)] text-[var(--muted)] hover:border-[var(--red)] hover:text-[var(--ink)]'
            }`}
            aria-label="Open command palette"
            title="Search & theme (Cmd/Ctrl+K)"
          >
            <Command size={12} />
            <span>K</span>
          </button>

          {/* Contact Pill with red circle arrow */}
          <button
            type="button"
            onClick={() => handleLink('/contact')}
            className={`group inline-flex items-center gap-2.5 rounded-full pl-3.5 pr-1.5 py-1 border text-[11px] font-mono-code uppercase tracking-[0.12em] whitespace-nowrap transition-colors ${
              isRoadmapRoute
                ? 'border-white/25 text-[#F7F5F0] hover:border-[var(--red)] bg-white/5'
                : 'border-[var(--ink)] text-[var(--ink)] hover:border-[var(--red)] bg-[var(--surface)]'
            }`}
          >
            <span className="hidden sm:inline">Contact</span>
            <span className="sm:hidden">Hi</span>
            <span className="w-7 h-7 rounded-full bg-[var(--red)] text-white flex items-center justify-center group-hover:scale-105 group-hover:rotate-12 transition-transform">
              <ArrowUpRight size={14} strokeWidth={2.4} />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className={`md:hidden border-t px-5 py-5 space-y-2 ${
            isRoadmapRoute
              ? 'bg-[#0F0F0F] border-white/10 text-[#F7F5F0]'
              : 'bg-[var(--bg)] border-[var(--hairline)] text-[var(--ink)]'
          }`}
        >
          {[...LEFT_LINKS, ...RIGHT_LINKS, { label: 'Admin', to: '/admin' }].map((item) => {
            const active = isActive(item.to);
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => handleLink(item.to)}
                className={`w-full flex items-center justify-between py-2.5 border-b text-left font-display uppercase text-xl tracking-[-0.03em] ${
                  isRoadmapRoute ? 'border-white/10' : 'border-[var(--hairline)]'
                } ${active ? 'text-[var(--red)]' : ''}`}
              >
                <span>{item.label}</span>
                {active && <span className="w-2 h-2 rounded-full bg-[var(--red)]" />}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setCmdOpen(true);
            }}
            className="w-full pt-2 flex items-center gap-2 micro-label text-[var(--red)]"
          >
            <Command size={13} />
            Open Command Palette
          </button>
        </div>
      )}
    </header>
  );
}
