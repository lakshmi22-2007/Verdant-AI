import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected interface error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('VERDANT AI UI boundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#071A13] p-6 text-[#F4F8F3]">
          <div className="max-w-md rounded-2xl border border-[#F16C6C]/30 bg-[#0D261C] p-6">
            <div className="flex items-center gap-3 text-[#F16C6C]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <h1 className="font-display text-xl font-medium">Something went wrong</h1>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#9BAE9F]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#16A36A] px-4 py-2 text-sm font-medium text-[#071A13] transition-colors hover:bg-[#9BE564]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reload application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
