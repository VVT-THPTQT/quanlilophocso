import React, { ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Lỗi ứng dụng chưa xử lý (Uncaught Error):', error, errorInfo);
    this.setState({ error, errorInfo });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetStorage = () => {
    try {
      // Clear potentially corrupted local keys
      const keysToRemove = [
        'so_thi_dua_school',
        'so_thi_dua_class',
        'so_thi_dua_all_classes',
        'so_thi_dua_students',
        'so_thi_dua_accounts',
        'so_thi_dua_teachers',
        'so_thi_dua_sync_meta',
      ];
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch (e) {
      console.error('Lỗi xóa cache storage:', e);
    }
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-6 sm:p-8 text-center">
            <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-5 border border-amber-200 text-amber-600">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <h2 className="text-xl font-extrabold text-slate-900 mb-2">
              Đang khôi phục hệ thống sổ thi đua
            </h2>

            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              Trình duyệt vừa phát hiện một xung đột hiển thị hoặc dữ liệu đệm cũ. Vui lòng bấm nút bên dưới để khôi phục màn hình bình thường ngay lập tức.
            </p>

            <div className="space-y-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                <RefreshCw className="w-4 h-4" />
                Tải lại ứng dụng
              </button>

              <button
                type="button"
                onClick={this.handleResetStorage}
                className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                Làm mới bộ nhớ đệm (Khởi tạo an toàn)
              </button>
            </div>

            {this.state.error && (
              <div className="mt-6 text-left border-t border-slate-100 pt-4">
                <details className="text-xs text-slate-500 cursor-pointer">
                  <summary className="font-semibold text-slate-600 hover:text-slate-900">
                    Chi tiết kỹ thuật (dành cho quản trị)
                  </summary>
                  <pre className="mt-2 p-2 bg-slate-50 rounded border border-slate-200 overflow-x-auto text-[11px] text-red-600 whitespace-pre-wrap">
                    {this.state.error.toString()}
                  </pre>
                </details>
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
