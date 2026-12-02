import React from 'react';
import { AlertCircle, RotateCcw, Home } from 'lucide-react';

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Lỗi hiển thị không xác định.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('AppErrorBoundary caught error:', error, errorInfo);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleGoHome = (): void => {
    window.location.href = '/';
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full bg-[#FFF6F9] flex items-center justify-center p-6 font-nunito text-[#3B2A35]">
          <div className="max-w-[460px] w-full bg-white border border-[#F3D9E3] rounded-2xl p-8 text-center shadow-lg space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFE0EB] text-[#A61E4D] flex items-center justify-center">
              <AlertCircle className="w-7 h-7" />
            </div>
            <h1 className="font-serif-title text-2xl font-bold text-[#3B2A35]">
              Đã xảy ra sự cố hiển thị
            </h1>
            <p className="text-sm text-[#6B5560] leading-relaxed">
              Trang vừa gặp gián đoạn tạm thời khi tải dữ liệu hoặc thành phần giao diện. Dữ liệu của
              bạn vẫn an toàn — hãy bấm tải lại để tiếp tục nhé.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="h-10 px-4 rounded-xl bg-[#2F6FA8] hover:bg-[#1F4E79] text-white text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Tải lại trang</span>
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="h-10 px-4 rounded-xl border border-[#F3D9E3] bg-[#FFF6F9] hover:bg-[#FFE0EB]/50 text-[#A61E4D] text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Về Tổng quan</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
