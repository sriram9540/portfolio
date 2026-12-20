import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--ink)] p-8">
          <div className="max-w-lg w-full paper-card p-8">
            <p className="micro-label text-[var(--red)] mb-3">Application Notice</p>
            <h1 className="font-display text-3xl uppercase mb-3">Something tripped up.</h1>
            <span className="red-rule mb-4" />
            <p className="text-sm text-[var(--muted)] mb-6">
              {this.state.errorMessage || 'An unexpected error occurred while rendering this page.'}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.href = '/';
              }}
              className="inline-flex items-center gap-3 rounded-full bg-[var(--ink)] text-[var(--bg)] px-5 py-2.5 text-xs font-mono-code uppercase tracking-wider hover:bg-[var(--red)] hover:text-white transition-colors"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
