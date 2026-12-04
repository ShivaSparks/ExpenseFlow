import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ExpenseFLOW ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#0B0B10] text-[#EDE8DF] flex items-center justify-center p-6">
          <div className="glass-card rounded-3xl max-w-md w-full p-8 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FF5A5F]/15 border border-[#FF5A5F]/35 flex items-center justify-center text-[#FF5A5F]">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-serif-display text-3xl text-[#EDE8DF]">Something broke</h1>
            <p className="text-sm text-[#8E92A4] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] px-6 text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload ExpenseFLOW
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
