import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Something went wrong in Lio Play.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0C0B0F] text-[#F7F5F0] flex items-center justify-center px-6">
          <div className="max-w-md w-full bg-[#15131B] border border-white/10 rounded-2xl p-8 text-center">
            <h1 className="font-display text-2xl font-semibold mb-3">
              Something paused unexpectedly
            </h1>
            <p className="text-sm text-[#A9A4B2] mb-6 leading-relaxed">
              Please reload the page to return to Lio Play. Your coins and charm remain safely saved.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-xl bg-[#F5B731] text-[#0C0B0F] text-sm font-semibold hover:bg-[#f7c450] transition-colors cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
