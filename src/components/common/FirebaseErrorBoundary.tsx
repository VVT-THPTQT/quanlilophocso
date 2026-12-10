import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { formatFriendlyFirestoreError, isFirestoreQuotaError } from '../../firebase';

interface State {
  hasError: boolean;
  errorMessage: string;
  isPermissionError: boolean;
  isQuotaError: boolean;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isPermissionError: false,
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    const rawMsg = error?.message || 'Đã xảy ra lỗi không mong muốn.';
    const isQuotaError = isFirestoreQuotaError(error);
    const friendlyMsg = formatFriendlyFirestoreError(error);
    const lower = rawMsg.toLowerCase();
    const isPermissionError =
      !isQuotaError &&
      (lower.includes('permission-denied') ||
        lower.includes('missing or insufficient permissions'));

    return {
      hasError: true,
      errorMessage: friendlyMsg,
      isPermissionError,
      isQuotaError,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      errorMessage: '',
      isPermissionError: false,
      isQuotaError: false,
    });
  };

  handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl shadow-lg p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">
                  {this.state.isQuotaError
                    ? 'Tạm đạt giới hạn đồng bộ miễn phí trong ngày'
                    : this.state.isPermissionError
                    ? 'Cần xác thực quyền đồng bộ'
                    : 'Hệ thống gặp sự cố tạm thời'}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {this.state.errorMessage}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
              >
                Tiếp tục sử dụng
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B5ED7] hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tải lại trang</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
