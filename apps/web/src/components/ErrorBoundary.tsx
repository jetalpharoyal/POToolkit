'use client';
import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error(JSON.stringify({
      level: 'error',
      time: Date.now(),
      service: 'crucible-web-client',
      msg: 'react render error',
      err: error.message,
      stack: error.stack,
      componentStack: info.componentStack,
    }));
  }

  render() {
    if (this.state.error) {
      return this.props.fallback ?? (
        <div className="flex items-center justify-center min-h-screen bg-slate-50">
          <div className="bg-white border border-red-200 rounded-xl p-8 max-w-md text-center">
            <div className="text-2xl mb-2">⚠</div>
            <h2 className="text-lg font-semibold text-slate-900 mb-1">Something went wrong</h2>
            <p className="text-sm text-slate-500 mb-4">An unexpected error occurred. Reload to try again.</p>
            <button
              onClick={() => this.setState({ error: null })}
              className="px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-semibold hover:bg-amber-600"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
