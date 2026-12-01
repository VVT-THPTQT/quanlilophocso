import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
  isPermissionError: boolean;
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
    };
  }

  static getDerivedStateFromError(error: Error): State {
    const rawMsg = error?.message || 'Đã xảy ra lỗi không mong muốn.';
    let friendlyMsg = rawMsg;
    let isPermissionError = false;

    try {
      const parsed = JSON.parse(rawMsg);
      if (parsed && typeof parsed.error === 'string') {
        if (
          parsed.error.includes('permission-denied') ||
          parsed.error.includes('Missing or insufficient permissions')
        ) {
          isPermissionError = true;
          friendlyMsg =
            'Tài khoản hiện tại không đủ quyền truy cập dữ liệu đồng bộ đám mây. Vui lòng đăng nhập lại bằng tài khoản Google GVCN (votrietqt@gmail.com).';
        } else {
          friendlyMsg = parsed.error;
        }
      }
    } catch {
      if (
        rawMsg.includes('permission-denied') ||
        rawMsg.includes('Missing or insufficient permissions')
      ) {
        isPermissionError = true;
        friendlyMsg =
          'Không đủ quyền truy cập dữ liệu đồng bộ đám mây. Vui lòng thử tải lại trang hoặc đăng nhập lại Google.';
      }
    }

    return {
      hasError: true,
      errorMessage: friendlyMsg,
      isPermissionError,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '', isPermissionError: false });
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
                  {this.state.isPermissionError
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
