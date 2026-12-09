import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, Download, Link2, Loader2, Share2, X } from 'lucide-react';
import type { Track } from '../types';
import { formatDuration } from '../utils/mediaUtils';
import { GENRE_LABELS_AZ, getTrackTempoProfile } from '../utils/tempoProfile';
import { CoverArt } from './CoverArt';

interface ShareTrackModalProps {
  isOpen: boolean;
  track: Track | null;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      if (linesDrawn === maxLines - 1) {
        let truncated = line;
        while (ctx.measureText(`${truncated}…`).width > maxWidth && truncated.length > 3) {
          truncated = truncated.slice(0, -1);
        }
        ctx.fillText(`${truncated}…`, x, y + linesDrawn * lineHeight);
        return linesDrawn + 1;
      }
      ctx.fillText(line, x, y + linesDrawn * lineHeight);
      linesDrawn += 1;
      line = words[i];
    } else {
      line = testLine;
    }
  }

  if (line && linesDrawn < maxLines) {
    ctx.fillText(line, x, y + linesDrawn * lineHeight);
    linesDrawn += 1;
  }
  return linesDrawn;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('/') && !src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderShareCardPng(
  track: Track,
  genreLabel: string,
  bpm: number
): Promise<Blob | null> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep Spotify-inspired dark backdrop with subtle green glow
  const bgGrad = ctx.createRadialGradient(width / 2, 340, 60, width / 2, 540, 920);
  bgGrad.addColorStop(0, '#1D4D32');
  bgGrad.addColorStop(0.45, '#181C19');
  bgGrad.addColorStop(1, '#121212');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Inner card container
  const cardX = 88;
  const cardY = 88;
  const cardW = width - 176;
  const cardH = height - 176;
  ctx.fillStyle = 'rgba(24, 24, 24, 0.88)';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 44);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Album cover area
  const artSize = 680;
  const artX = (width - artSize) / 2;
  const artY = 160;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 22;
  ctx.beginPath();
  ctx.roundRect(artX, artY, artSize, artSize, 28);
  ctx.clip();

  const img = track.coverDataUrl ? await loadImageSafe(track.coverDataUrl) : null;
  if (img) {
    ctx.drawImage(img, artX, artY, artSize, artSize);
  } else {
    const artGrad = ctx.createLinearGradient(artX, artY, artX + artSize, artY + artSize);
    artGrad.addColorStop(0, '#1DB954');
    artGrad.addColorStop(1, '#181818');
    ctx.fillStyle = artGrad;
    ctx.fillRect(artX, artY, artSize, artSize);
  }
  ctx.restore();

  // Track Title
  const textX = artX;
  let textY = artY + artSize + 78;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 46px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  const titleLines = drawWrappedText(ctx, track.title, textX, textY, artSize, 56, 2);
  textY += titleLines * 56 + 14;

  // Artist Name
  ctx.fillStyle = '#B3B3B3';
  ctx.font = '500 32px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  drawWrappedText(ctx, track.artist, textX, textY, artSize, 40, 1);
  textY += 54;

  // Clean Metadata Line
  ctx.fillStyle = '#1DB954';
  ctx.font = '600 24px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  const metaParts = [genreLabel, `${bpm} BPM`, formatDuration(track.duration)];
  if (track.album) metaParts.unshift(track.album);
  drawWrappedText(ctx, metaParts.join(' · '), textX, textY, artSize, 32, 1);

  // Subtle decorative equalizer accent strip + Brand Footer
  const footerY = cardY + cardH - 56;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(textX, footerY - 46, artSize, 1.5);

  const logoImg = await loadImageSafe(
    '/assets/aistudio/Minimalist_Beyaz_M_zik_Oynat_Simgesi_01787c34.png'
  );
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(textX, footerY - 30, 36, 36, 9);
    ctx.clip();
    ctx.drawImage(logoImg, textX, footerY - 30, 36, 36);
    ctx.restore();
  } else {
    ctx.fillStyle = '#1DB954';
    ctx.beginPath();
    ctx.arc(textX + 12, footerY - 8, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Mənim Musiqim', textX + 48, footerY);

  ctx.fillStyle = '#8C8C8C';
  ctx.font = '500 22px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  const tag = 'İndi Dinlənilir';
  const tagW = ctx.measureText(tag).width;
  ctx.fillText(tag, textX + artSize - tagW, footerY);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export const ShareTrackModal: React.FC<ShareTrackModalProps> = ({
  isOpen,
  track,
  onClose,
  onNotify,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const tempoProfile = useMemo(() => getTrackTempoProfile(track), [track]);
  const genreLabel = GENRE_LABELS_AZ[tempoProfile.genre];

  const deepLink = useMemo(() => {
    if (!track || typeof window === 'undefined') return '';
    const url = new URL(window.location.origin);
    url.searchParams.set('track', track.id);
    url.searchParams.set('title', track.title);
    url.searchParams.set('artist', track.artist);
    return url.toString();
  }, [track]);

  if (!track) return null;

  const handleCopyLink = async () => {
    if (!deepLink) return;
    try {
      await navigator.clipboard.writeText(deepLink);
      setCopiedLink(true);
      onNotify('Mahnı linki kopyalandı');
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      onNotify('Link kopyalana bilmədi');
    }
  };

  const handleDownloadCard = async () => {
    setIsExporting(true);
    try {
      const blob = await renderShareCardPng(track, genreLabel, tempoProfile.bpm);
      if (!blob) {
        onNotify('Paylaşım kartı yaradıla bilmədi');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeFile = track.title.replace(/[^a-zA-Z0-9_\-\u00C0-\u024F ]+/g, '').trim() || 'track';
      a.href = url;
      a.download = `${safeFile}-menim-musiqim.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('Paylaşım kartı (PNG) yükləndi');
    } finally {
      setIsExporting(false);
    }
  };

  const handleNativeShare = async () => {
    if (!deepLink) return;
    setIsExporting(true);
    try {
      const shareText = `${track.title} — ${track.artist} | Mənim Musiqim`;
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const blob = await renderShareCardPng(track, genreLabel, tempoProfile.bpm);
        if (blob) {
          const file = new File([blob], 'menim-musiqim-track.png', { type: 'image/png' });
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({
              title: track.title,
              text: shareText,
              url: deepLink,
              files: [file],
            });
            return;
          }
        }
        await navigator.share({
          title: track.title,
          text: shareText,
          url: deepLink,
        });
        return;
      }

      // Fallback when Web Share API is unavailable in desktop iframe/browser
      await navigator.clipboard.writeText(`${shareText}\n${deepLink}`);
      setCopiedLink(true);
      onNotify('Paylaşım mətni və link kopyalandı');
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      onNotify('Paylaşım tamamlana bilmədi');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="share-track-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Mahnını paylaş"
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#181818] border border-white/10 p-5 space-y-4 text-white shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold tracking-tight">Mahnını Paylaş</h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Bağla"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-white/10 text-[#B3B3B3] hover:text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Visual Share Card Preview */}
            <div
              className="rounded-2xl p-4 border border-white/10 relative overflow-hidden space-y-3.5"
              style={{
                background:
                  'radial-gradient(circle at 50% 0%, rgba(29, 185, 84, 0.28) 0%, #161A17 58%, #121212 100%)',
              }}
            >
              <div className="flex items-center gap-3.5">
                <CoverArt
                  src={track.coverDataUrl}
                  alt={track.title}
                  className="w-20 h-20 rounded-xl shadow-xl shrink-0"
                  iconSize={28}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-base font-bold text-white truncate">{track.title}</p>
                  <p className="text-sm text-[#B3B3B3] truncate">{track.artist}</p>
                  <p className="text-xs text-[#1DB954] font-medium font-mono-nums tabular-nums truncate">
                    {genreLabel} · {tempoProfile.bpm} BPM · {formatDuration(track.duration)}
                  </p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-xs text-[#B3B3B3]">
                <span className="inline-flex items-center gap-2 font-semibold text-white">
                  <img
                    src="/assets/aistudio/Minimalist_Beyaz_M_zik_Oynat_Simgesi_01787c34.png"
                    alt=""
                    aria-hidden="true"
                    className="w-5 h-5 rounded object-cover bg-black ring-1 ring-white/15"
                  />
                  <span>Mənim Musiqim</span>
                </span>
                <span className="truncate max-w-[160px] text-[#8C8C8C]">
                  {track.album || 'Şəxsi Kitabxana'}
                </span>
              </div>
            </div>

            {/* Deep Link Preview Box */}
            <div className="rounded-xl bg-[#121212] border border-white/10 px-3 py-2 flex items-center gap-2">
              <Link2 size={16} className="text-[#1DB954] shrink-0" />
              <input
                type="text"
                readOnly
                value={deepLink}
                aria-label="Mahnı dərin linki"
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 bg-transparent text-xs text-[#B3B3B3] focus:outline-none truncate font-mono-nums"
              />
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="min-h-[36px] px-2.5 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedLink ? <Check size={14} className="text-[#1DB954]" /> : <Copy size={14} />}
                <span>{copiedLink ? 'Kopyalandı' : 'Kopyala'}</span>
              </button>
            </div>

            {/* Primary Share Actions */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleDownloadCard()}
                className="min-h-[46px] px-4 rounded-full bg-[#242424] hover:bg-[#2E2E2E] text-xs font-semibold text-white inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {isExporting ? (
                  <Loader2 size={16} className="animate-spin text-[#1DB954]" />
                ) : (
                  <Download size={16} />
                )}
                <span>Kartı Yüklə</span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleNativeShare()}
                className="min-h-[46px] px-4 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-xs font-bold text-black inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Share2 size={16} />
                <span>Paylaş</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
