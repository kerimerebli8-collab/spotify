import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-2 rounded-full bg-[#242424] hover:bg-[#2E2E2E] border border-white/10 text-white font-medium transition cursor-pointer ${
          compact ? 'min-h-[40px] px-3.5 text-xs' : 'min-h-[44px] px-5 text-sm'
        }`}
      >
        <Download size={15} className="text-[#1DB954]" />
        <span className="whitespace-nowrap">Tətbiqi yüklə</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-2 rounded-full bg-[#242424] hover:bg-[#2E2E2E] border border-white/10 text-white font-medium transition cursor-pointer ${
            compact ? 'min-h-[40px] px-3.5 text-xs' : 'min-h-[44px] px-5 text-sm'
          }`}
        >
          <Download size={15} className="text-[#1DB954]" />
          <span className="whitespace-nowrap">Ana ekrana əlavə et</span>
        </button>

        {showIOSGuide && (
          <div
            onClick={() => setShowIOSGuide(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl bg-[#181818] border border-white/10 p-6 space-y-3"
            >
              <h3 className="text-base font-bold text-white">iPhone / iPad üçün quraşdırma</h3>
              <p className="text-sm text-[#B3B3B3] leading-relaxed">
                1. Safari panelində <strong>Paylaş</strong> düyməsinə toxunun.
                <br />
                2. Aşağı sürüşdürüb <strong>Ana Ekrana Əlavə Et</strong> seçin.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-full bg-[#1DB954] text-black text-sm font-semibold cursor-pointer"
              >
                Bağla
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowInstallGuide(true)}
        className={`inline-flex items-center gap-2 rounded-full bg-[#242424] hover:bg-[#2E2E2E] border border-white/10 text-white font-medium transition cursor-pointer ${
          compact ? 'min-h-[40px] px-3.5 text-xs' : 'min-h-[44px] px-5 text-sm'
        }`}
      >
        <Download size={15} className="text-[#1DB954]" />
        <span className="whitespace-nowrap">Tətbiqi yüklə</span>
      </button>

      {showInstallGuide && (
        <div
          onClick={() => setShowInstallGuide(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#181818] border border-white/10 p-6 space-y-3"
          >
            <h3 className="text-base font-bold text-white">Tətbiqi quraşdır</h3>
            <p className="text-sm text-[#B3B3B3] leading-relaxed">
              Chrome və Edge-də brauzerin yuxarı sağındakı <strong>Menyu (⋮)</strong> düyməsinə
              toxunaraq <strong>Tətbiqi quraşdır</strong> və ya <strong>Məskənə əlavə et</strong>
              seçin.
            </p>
            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="w-full min-h-[44px] rounded-full bg-[#1DB954] text-black text-sm font-semibold cursor-pointer"
            >
              Bağla
            </button>
          </div>
        </div>
      )}
    </>
  );
};
