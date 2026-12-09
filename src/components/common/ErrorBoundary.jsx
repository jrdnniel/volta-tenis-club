import React from 'react';
import { HiExclamationTriangle, HiArrowPath } from 'react-icons/hi2';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center p-6 text-[#181A18]">
          <div className="max-w-md w-full bg-white rounded-2xl shadow-[0_8px_24px_rgba(24,26,27,0.06)] border border-[rgba(24,26,24,0.09)] p-8 text-center space-y-5">
            <div className="w-12 h-12 mx-auto bg-[#FFFBEB] rounded-xl flex items-center justify-center text-[#B45309] border border-[#D97706]/20">
              <HiExclamationTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-medium text-[#181A18] tracking-tight">
                Terjadi kendala tampilan
              </h2>
              <p className="text-sm text-[#525652] mt-2 leading-relaxed">
                Aplikasi mengalami kendala saat memuat halaman ini. Muat ulang halaman untuk mencoba kembali.
              </p>
            </div>
            {this.state.error?.message && (
              <div className="bg-[#F0EEE8] p-3 rounded-lg text-left text-xs font-mono text-[#525652] overflow-x-auto border border-[rgba(24,26,24,0.08)]">
                {this.state.error.message}
              </div>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full h-10 px-4 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <HiArrowPath className="w-4 h-4" />
              <span>Muat ulang halaman</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
