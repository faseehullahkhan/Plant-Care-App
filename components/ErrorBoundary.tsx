import React from 'react';
import { hideSplash } from '../utils/splash';

interface State { error: Error | null }

// If any part of the app crashes, show a friendly message (and the real error) instead of a blank page.
type Props = { children: React.ReactNode };

export class ErrorBoundary extends React.Component<Props, State> {
  declare props: Props;
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    hideSplash();
    console.error('Peave crashed:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white rounded-[24px] border border-gray-200 shadow-lg p-8 text-center">
          <h1 className="text-2xl font-extrabold text-gray-900">Something went wrong 🌱</h1>
          <p className="mt-2 text-gray-600">Peave hit an error. Reloading usually fixes it.</p>
          <pre className="mt-4 p-3 rounded-lg bg-gray-100 text-left text-xs text-red-700 whitespace-pre-wrap break-words">
            {this.state.error.message}
          </pre>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 h-11 px-6 rounded-full bg-indigo-600 text-[#F5F8F4] font-bold"
          >
            Reload Peave
          </button>
        </div>
      </div>
    );
  }
}
