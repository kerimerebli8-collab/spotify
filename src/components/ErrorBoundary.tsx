import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Gözlənilməz xəta baş verdi.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string };
        if (parsed?.error) {
          friendly = parsed.error.includes('permission-denied')
            ? 'Firebase Firestore qaydaları yenilənməlidir. firestore.rules faylındakı qaydaları Firebase Console → Firestore Database → Rules bölməsində dərc edin.'
            : `Məlumat sinxronizasiya xətası (${parsed.operationType || 'firebase'}): ${parsed.error}`;
        }
      } catch {
        // non-JSON error message
      }

      return (
        <div className="min-h-screen bg-[#121212] text-white flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl bg-[#181818] border border-white/10 p-6 space-y-4">
            <h2 className="text-xl font-bold tracking-tight">Tətbiqdə xəta baş verdi</h2>
            <p className="text-sm text-[#B3B3B3] leading-relaxed break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black font-semibold text-sm transition-colors cursor-pointer"
            >
              Səhifəni yenilə
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
