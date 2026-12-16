import React, { ErrorInfo, ReactNode } from 'react';

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

export interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[Nexus ErrorBoundary] Caught error:', error, errorInfo);
    this.setState({ error, errorInfo });
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.reload();
  };

  private handleRecover = (): void => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  public override render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen bg-[#0b0e11] text-[#eaecef] flex items-center justify-center p-6 font-sans select-none">
          <div className="max-w-lg w-full bg-[#181a20] border border-[#2b3139] rounded-2xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
            {/* Background ambient glow */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#fcd535]/5 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-[#f6465d]/5 rounded-full blur-3xl pointer-events-none" />

            {/* Header */}
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-[#fcd535] text-lg font-bold">
                <i className="fa-solid fa-triangle-exclamation"></i>
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-white tracking-tight">Nexus Terminal Self-Healing Guard</h2>
                <p className="text-xs text-[#848e9c]">An unexpected runtime exception was isolated successfully</p>
              </div>
            </div>

            {/* Error detail box */}
            <div className="bg-[#0b0e11] border border-[#2b3139] rounded-xl p-3.5 mb-5 font-mono text-xs overflow-x-auto text-[#f6465d]">
              <div className="font-bold text-white mb-1 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                {this.state.error?.name || 'Runtime Exception'}
              </div>
              <p className="break-words opacity-90">{this.state.error?.message || 'Unknown error occurred'}</p>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <button
                type="button"
                onClick={this.handleRecover}
                className="w-full sm:flex-1 bg-[#fcd535] hover:bg-[#fcd535]/90 text-black font-extrabold text-xs py-3 px-4 rounded-xl transition transform active:scale-95 flex items-center justify-center gap-2 shadow-lg shadow-[#fcd535]/10"
              >
                <i className="fa-solid fa-rotate-right"></i>
                Resume Terminal Session
              </button>
              <button
                type="button"
                onClick={this.handleReset}
                className="w-full sm:w-auto bg-[#0b0e11] hover:bg-[#2b3139] text-[#eaecef] border border-[#2b3139] text-xs font-bold py-3 px-4 rounded-xl transition flex items-center justify-center gap-2"
              >
                <i className="fa-solid fa-arrows-rotate"></i>
                Reload App
              </button>
            </div>

            <div className="mt-4 pt-4 border-t border-[#2b3139]/60 flex items-center justify-between text-[10px] text-[#848e9c]">
              <span>Nexus Institutional Fault Isolation Layer</span>
              <span className="font-mono">STATUS: PROTECTED</span>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
