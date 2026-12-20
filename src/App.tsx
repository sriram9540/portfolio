/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { CommandPalette } from './components/CommandPalette';
import { ContactFooter } from './components/ContactFooter';
import { CustomCursor } from './components/CustomCursor';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { PageWipe } from './components/PageWipe';
import { SplashScreen } from './components/SplashScreen';
import { PortfolioProvider, usePortfolio } from './context/PortfolioContext';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { ContactPage } from './pages/ContactPage';
import { HomePage } from './pages/HomePage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { UpdateDetailPage } from './pages/UpdateDetailPage';
import { UpdatesPage } from './pages/UpdatesPage';
import { matchRoute } from './utils/portfolioLogic';

function PortfolioShell() {
  const { currentPath, navigate, toast } = usePortfolio();
  const route = matchRoute(currentPath.split('#')[0] || '/');

  useEffect(() => {
    const hash = currentPath.split('#')[1];
    if (hash) {
      window.setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  }, [currentPath]);

  const renderPage = () => {
    switch (route.page) {
      case 'home':
        return <HomePage />;
      case 'about':
        return <AboutPage />;
      case 'projects':
        return <ProjectsPage />;
      case 'project-detail':
        return <ProjectDetailPage slug={route.slug || ''} />;
      case 'roadmap':
        return <RoadmapPage />;
      case 'updates':
        return <UpdatesPage />;
      case 'update-detail':
        return <UpdateDetailPage slug={route.slug || ''} />;
      case 'contact':
        return <ContactPage />;
      case 'admin':
        return <AdminPage />;
      case 'not-found':
      default:
        return (
          <div className="min-h-[65vh] flex flex-col items-center justify-center px-6 py-20 text-center space-y-5">
            <p className="micro-label text-[var(--red)]">404 / Not Found</p>
            <h1 className="font-display text-5xl uppercase text-[var(--ink)]">Lost the route.</h1>
            <span className="red-rule" />
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rounded-full bg-[#141414] text-[#F7F5F0] dark:bg-[#F7F5F0] dark:text-[#141414] px-6 py-2.5 micro-label hover:bg-[var(--red)] hover:text-white transition-colors"
            >
              Return Home
            </button>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <SplashScreen />
      <PageWipe />
      <CustomCursor />
      <CommandPalette />

      <Navbar />

      <main className="flex-1">{renderPage()}</main>

      <ContactFooter />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-[115] px-4 py-2.5 rounded-full shadow-2xl font-mono-code text-xs border ${
            toast.tone === 'error'
              ? 'bg-[var(--red)] text-white border-[var(--red-dark)]'
              : 'bg-[#141414] text-[#F7F5F0] border-white/15'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortfolioProvider>
        <PortfolioShell />
      </PortfolioProvider>
    </ErrorBoundary>
  );
}
