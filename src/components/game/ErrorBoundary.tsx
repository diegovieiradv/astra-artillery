'use client';

import React, { Component, ReactNode, ErrorInfo } from 'react';
import { getI18n } from '@/i18n';

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  onReset?: () => void;
  showDetails?: boolean;
}

export interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ errorInfo });
    this.props.onError?.(error, errorInfo);
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  handleReset = (): void => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
    this.props.onReset?.();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const i18n = getI18n();
      const t = (key: string) => i18n.t(key);

      return (
        <div className="mx-auto mt-12 flex min-h-[220px] w-[min(34rem,92vw)] items-center justify-center rounded-[22px] border-[3px] border-[var(--astra-ink)] bg-[var(--astra-paper)] p-6 text-[var(--astra-ink)] shadow-[0_5px_0_var(--astra-rust)]" role="alert">
          <div className="text-center max-w-md">
            <div className="text-4xl mb-4">⚠️</div>
            <h2 className="mb-2 text-xl font-black">{t('loading.loadError')}</h2>
            <p className="mb-4 text-[#663f4d]">
              {t('common.error')}. {t('common.back')} ou {t('common.retry')}.
            </p>

            {this.props.showDetails && this.state.error && (
              <details className="mb-4 text-left">
                <summary className="cursor-pointer text-sm text-[#713f49]">
                  {t('loading.loadError')} — Details
                </summary>
                <pre className="mt-2 overflow-auto rounded border border-[#ae704d] bg-[#f4d49e] p-3 text-xs text-[#632d37]">
                  {this.state.error.message}
                  {this.state.errorInfo?.componentStack}
                </pre>
              </details>
            )}

            <div className="flex gap-3 justify-center">
              <button
                onClick={this.handleReset}
                className="astra-button" type="button"
              >
                {t('loading.tryAgain')}
              </button>
              <button
                onClick={() => window.location.assign('/')}
                className="astra-button astra-button-light" type="button"
              >
                {t('common.back')}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
