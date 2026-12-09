import React, { useEffect, useState } from 'react';
import { getRedirectResult, signInWithRedirect } from 'firebase/auth';
import { HardDriveDownload, Lock, Loader2, Smartphone } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { ARTWORK_ASSETS } from '../utils/mediaUtils';
import { PWAInstallButton } from './PWAInstallButton';

function getAuthErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  const codeValue =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : message;
  const codeMatch = codeValue.match(/auth\/([a-z0-9-]+)/i);
  const code = codeMatch?.[1];

  if (code === 'popup-blocked' || code === 'popup-closed-by-user') {
    return 'Giriş pəncərəsi açılmadı və ya bağlandı. Səhifəni yeniləyin və yenidən cəhd edin.';
  }
  if (code === 'unauthorized-domain') {
    return `Bu domen Firebase-də səlahiyyətli domen kimi əlavə edilməlidir: ${window.location.hostname}`;
  }
  if (code === 'operation-not-supported-in-this-environment') {
    return 'Google giriş bu brauzer mühitində dəstəklənmir. Normal brauzer pəncərəsində yenidən cəhd edin.';
  }
  if (code === 'web-storage-unsupported') {
    return 'Brauzer məlumatların saxlanmasını bloklayır. Gizli rejimini və məzmun bloklayıcılarını yoxlayın.';
  }
  if (code === 'network-request-failed') {
    return 'İnternet əlaqəsi zamanı xəta baş verdi.';
  }
  return 'Google ilə daxil olarkən xəta baş verdi. Bir az sonra yenidən cəhd edin.';
}

export const AuthGate: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getRedirectResult(auth).catch((err: unknown) => {
      if (err instanceof Error) {
        setError(getAuthErrorMessage(err));
      }
    });
  }, []);

  const handleSignIn = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err: unknown) {
      setError(getAuthErrorMessage(err));
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] text-white flex flex-col justify-between p-6 relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(circle at 50% 18%, rgba(29,185,84,0.18) 0%, rgba(18,18,18,0.95) 55%, #121212 100%)',
        }}
      />

      <header className="relative z-10 flex items-center justify-between max-w-4xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <img
            src={ARTWORK_ASSETS.appIcon}
            alt="Mənim Musiqim loqosu"
            className="w-10 h-10 rounded-xl object-cover bg-black ring-1 ring-white/15 shadow-lg"
          />
          <span className="font-display font-bold text-lg tracking-tight">Mənim Musiqim</span>
        </div>
        <PWAInstallButton compact />
      </header>

      <main className="relative z-10 max-w-lg w-full mx-auto my-auto py-10 space-y-8">
        <div className="flex items-center gap-3">
          <img
            src={ARTWORK_ASSETS.favorites}
            alt="Mənim Musiqim studiya üz qabığı"
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-xl object-cover shadow-xl"
          />
          <img
            src={ARTWORK_ASSETS.mySongs}
            alt="Analogue sintezator"
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-xl object-cover shadow-xl"
          />
          <img
            src={ARTWORK_ASSETS.nightDrive}
            alt="Gecə şəhəri"
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-xl object-cover shadow-xl"
          />
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight text-balance">
            Yalnız sizə məxsus şəxsi musiqi məkanı.
          </h1>
          <p className="text-sm sm:text-base text-[#B3B3B3] leading-relaxed">
            Öz MP3, WAV və M4A fayllarınızı yükləyin, pleylistlər qurun, cihazlar arasında
            sinxronizasiya edin və internet olmadıqda belə oflayn dinləyin.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#B3B3B3]">
          <div className="rounded-xl bg-[#181818] border border-white/[0.06] p-3.5 space-y-1.5">
            <Lock size={16} className="text-[#1DB954]" />
            <p className="font-semibold text-white">Tam Məxfi</p>
            <p>Bütün mahnılar yalnız sizin hesabınıza kilidlənir.</p>
          </div>
          <div className="rounded-xl bg-[#181818] border border-white/[0.06] p-3.5 space-y-1.5">
            <Smartphone size={16} className="text-[#1DB954]" />
            <p className="font-semibold text-white">Bulud Sinxronu</p>
            <p>İstənilən cihazdan eyni kitabxanaya daxil olun.</p>
          </div>
          <div className="rounded-xl bg-[#181818] border border-white/[0.06] p-3.5 space-y-1.5">
            <HardDriveDownload size={16} className="text-[#1DB954]" />
            <p className="font-semibold text-white">Oflayn Rejim</p>
            <p>Keşlənmiş treklər internetsiz də oxunur.</p>
          </div>
        </div>

        {error && (
          <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3.5 py-2.5">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={() => void handleSignIn()}
          disabled={isLoading}
          className="w-full min-h-[52px] rounded-full bg-[#1DB954] hover:bg-[#1ED760] active:scale-[0.99] text-black font-bold text-base flex items-center justify-center gap-3 shadow-lg transition cursor-pointer disabled:opacity-60"
        >
          {isLoading ? (
            <Loader2 size={20} className="animate-spin" />
          ) : (
            <span>Google ilə daxil ol</span>
          )}
        </button>
      </main>

      <footer className="relative z-10 text-center text-xs text-[#727272] max-w-4xl w-full mx-auto">
        Mənim Musiqim · Şəxsi Hi-Fi Audio Kitabxanası
      </footer>
    </div>
  );
};
