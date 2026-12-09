import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { HardDriveDownload, Lock, Loader2, Smartphone } from 'lucide-react';
import { auth } from '../firebase';
import { ARTWORK_ASSETS } from '../utils/mediaUtils';
import { PWAInstallButton } from './PWAInstallButton';

function normalizeUsername(value: string): string {
  return value
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 24);
}

const COMMON_PASSWORDS = new Set([
  'password123',
  '1234567890',
  'qwerty1234',
  'azerbaycan',
  'menimmusiqim',
]);

function getAuthErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  const codeValue =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : message;
  const codeMatch = codeValue.match(/auth\/([a-z0-9-]+)/i);
  const code = codeMatch?.[1];

  if (code === 'email-already-in-use') return 'Bu Gmail ünvanı artıq istifadə olunur.';
  if (code === 'invalid-credential' || code === 'wrong-password' || code === 'user-not-found') {
    return 'Gmail ünvanı və ya şifrə yanlışdır.';
  }
  if (code === 'weak-password') return 'Şifrəniz ən azı 10 simvol olmalıdır.';
  if (code === 'operation-not-allowed') {
    return 'Firebase-də Email/Password giriş üsulu aktiv edilməyib.';
  }
  if (code === 'invalid-email') return 'Gmail ünvanını düzgün yazın.';
  if (code === 'network-request-failed') {
    return 'İnternet əlaqəsi zamanı xəta baş verdi.';
  }
  if (code === 'too-many-requests') return 'Çoxlu uğursuz cəhd. Bir az sonra yenidən sınayın.';
  return 'Qeydiyyat və ya giriş zamanı xəta baş verdi.';
}

export const AuthGate: React.FC = () => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  const handleSubmit = async () => {
    const normalizedName = normalizeUsername(name);
    const normalizedEmail = email.trim().toLowerCase();
    if (mode === 'signup' && normalizedName.length < 3) {
      setError('Adınız ən azı 3 simvol olmalıdır.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Düzgün Gmail ünvanı yazın.');
      return;
    }
    if (password.length < 10) {
      setError('Şifrə ən azı 10 simvol olmalıdır.');
      return;
    }
    if (
      mode === 'signup' &&
      ((normalizedName && password.toLowerCase().includes(normalizedName)) ||
        COMMON_PASSWORDS.has(password.toLowerCase()))
    ) {
      setError('Bu şifrə çox asandır. Adınızdan və adi sözlərdən istifadə etməyin.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      if (mode === 'signup') {
        const result = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
        await updateProfile(result.user, { displayName: name.trim() });
        await sendEmailVerification(result.user, {
          url: `${window.location.origin}${window.location.pathname}`,
          handleCodeInApp: true,
        });
        await signOut(auth);
        setVerificationSent(true);
      } else {
        const result = await signInWithEmailAndPassword(auth, normalizedEmail, password);
        await reload(result.user);
        if (!result.user.emailVerified) {
          await signOut(auth);
          setError('Gmail ünvanınız hələ təsdiqlənməyib. Gələn linkə toxunun.');
          setVerificationSent(true);
          return;
        }
      }
    } catch (err: unknown) {
      setError(getAuthErrorMessage(err));
    } finally {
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

        {verificationSent && (
          <div className="rounded-xl bg-[#1DB954]/10 border border-[#1DB954]/30 px-4 py-3 space-y-2">
            <p className="text-sm text-[#DDF8E8]">
              Təsdiqləmə linki Gmail ünvanınıza göndərildi. Gmaili açıb linkə toxunun,
              sonra həmin brauzerdən yenidən daxil olun.
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 rounded-full bg-[#181818] p-1">
          <button
            type="button"
            onClick={() => setMode('signin')}
            className={`h-10 rounded-full text-sm font-bold transition ${mode === 'signin' ? 'bg-white text-black' : 'text-[#B3B3B3]'}`}
          >
            Daxil ol
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`h-10 rounded-full text-sm font-bold transition ${mode === 'signup' ? 'bg-white text-black' : 'text-[#B3B3B3]'}`}
          >
            Hesab yarat
          </button>
        </div>

        <div className="space-y-3">
          {mode === 'signup' && (
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              placeholder="Adınız"
              className="w-full h-[52px] rounded-xl bg-[#181818] border border-white/10 px-4 text-white outline-none focus:border-[#1DB954]"
            />
          )}
          <input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            type="email"
            autoComplete="email"
            placeholder="Gmail ünvanı"
            className="w-full h-[52px] rounded-xl bg-[#181818] border border-white/10 px-4 text-white outline-none focus:border-[#1DB954]"
          />
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            placeholder="Şifrə"
            className="w-full h-[52px] rounded-xl bg-[#181818] border border-white/10 px-4 text-white outline-none focus:border-[#1DB954]"
          />
        </div>

        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={isLoading}
          className="w-full min-h-[52px] rounded-full bg-[#1DB954] hover:bg-[#1ED760] active:scale-[0.99] text-black font-bold text-base flex items-center justify-center gap-3 shadow-lg transition cursor-pointer disabled:opacity-60"
        >
          {isLoading ? (
            <Loader2 size={20} className="animate-spin" />
          ) : (
            <span>{mode === 'signup' ? 'Hesab yarat' : 'Daxil ol'}</span>
          )}
        </button>
      </main>

      <footer className="relative z-10 text-center text-xs text-[#727272] max-w-4xl w-full mx-auto">
        Mənim Musiqim · Şəxsi Hi-Fi Audio Kitabxanası
      </footer>
    </div>
  );
};
