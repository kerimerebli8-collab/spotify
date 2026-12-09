import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronDown,
  Download,
  Heart,
  ListMusic,
  Loader2,
  Mic2,
  MoreHorizontal,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Wand2,
} from 'lucide-react';
import type { RepeatMode, ShuffleMode, Track } from '../types';
import type { EqPresetId } from '../utils/eqPresets';
import { formatDuration } from '../utils/mediaUtils';
import { GENRE_LABELS_AZ, getTrackTempoProfile } from '../utils/tempoProfile';
import { CoverArt } from './CoverArt';
import { LiveEqualizer } from './LiveEqualizer';

interface NowPlayingModalProps {
  isOpen: boolean;
  track: Track | null;
  contextTitle: string;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  audioError: string | null;
  currentTime: number;
  duration: number;
  shuffleMode: ShuffleMode;
  repeatMode: RepeatMode;
  isCachedOffline: boolean;
  isCachingNow: boolean;
  queueTracks: Track[];
  eqPreset?: EqPresetId;
  onChangeEqPreset?: (preset: EqPresetId) => void;
  getFrequencyData: (target: Uint8Array<ArrayBuffer>) => boolean;
  onClose: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (seconds: number) => void;
  onToggleShuffle: () => void;
  onToggleSmartShuffle: () => void;
  onReshuffleSmartQueue: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: () => void;
  onToggleOfflineCache: () => void;
  onOpenShare: () => void;
  onOpenLyricsModal?: () => void;
  onOpenTrackMenu: () => void;
  onPlayQueueTrack: (track: Track) => void;
}

export const NowPlayingModal: React.FC<NowPlayingModalProps> = ({
  isOpen,
  track,
  contextTitle,
  isPlaying,
  isLoadingAudio,
  audioError,
  currentTime,
  duration,
  shuffleMode,
  repeatMode,
  isCachedOffline,
  isCachingNow,
  queueTracks,
  eqPreset,
  onChangeEqPreset,
  getFrequencyData,
  onClose,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onToggleShuffle,
  onToggleSmartShuffle,
  onReshuffleSmartQueue,
  onCycleRepeat,
  onToggleFavorite,
  onToggleOfflineCache,
  onOpenShare,
  onOpenLyricsModal,
  onOpenTrackMenu,
  onPlayQueueTrack,
}) => {
  const [scrubValue, setScrubValue] = useState<number | null>(null);
  const [activeBottomDrawer, setActiveBottomDrawer] = useState<'none' | 'queue' | 'lyrics'>('none');
  const [lyricsLines, setLyricsLines] = useState<string[] | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const ambientGlowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setScrubValue(null);
    setLyricsLines(null);
  }, [track?.id]);

  useEffect(() => {
    if (!isOpen || activeBottomDrawer !== 'lyrics' || !track || lyricsLines !== null) return;
    let cancelled = false;
    setLyricsLoading(true);
    fetch(
      `/api/catalog/lyrics?artist=${encodeURIComponent(track.artist)}&title=${encodeURIComponent(
        track.title
      )}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { plainLyrics?: string | null } | null) => {
        if (cancelled) return;
        const lines = data?.plainLyrics
          ? data.plainLyrics
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
          : [];
        setLyricsLines(lines);
      })
      .catch(() => {
        if (!cancelled) setLyricsLines([]);
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeBottomDrawer, track, lyricsLines]);

  if (!track) return null;

  const displayedTime = scrubValue !== null ? scrubValue : currentTime;
  const maxDuration = Math.max(1, duration || track.duration || 1);
  const progressPct = Math.min(100, Math.max(0, (displayedTime / maxDuration) * 100));

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="now-playing-overlay"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex flex-col bg-[#121212] text-white overflow-hidden"
        >
          {/* Ambient radial gradient backdrop synced to live bass energy */}
          <div
            ref={ambientGlowRef}
            className="pointer-events-none absolute inset-0 opacity-70 transition-opacity duration-150 will-change-transform"
            style={{
              background:
                'radial-gradient(circle at 50% 22%, rgba(var(--mm-accent-rgb, 29, 185, 84), 0.3) 0%, var(--mm-bg-surface, rgba(24, 24, 24, 0.92)) 54%, var(--mm-bg-panel, #121212) 100%)',
            }}
          />

          <div className="relative z-10 flex flex-col h-full max-w-2xl w-full mx-auto px-5 pt-4 pb-6 justify-between overflow-y-auto no-scrollbar">
            {/* Top Bar with drag-down handle */}
            <motion.div
              drag="y"
              dragConstraints={{ top: 0, bottom: 120 }}
              dragElastic={0.2}
              onDragEnd={(_e, info) => {
                if (info.offset.y > 70) onClose();
              }}
              className="flex items-center justify-between pt-1 pb-2 touch-none"
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Oynadıcını kiçilt"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-white/10 active:scale-95 transition cursor-pointer"
              >
                <ChevronDown size={26} />
              </button>

              <div className="text-center min-w-0 px-2">
                <span className="block text-[11px] font-medium tracking-wide text-[#B3B3B3]">
                  İndi oxunur
                </span>
                <span className="block text-xs font-semibold text-white truncate max-w-[200px]">
                  {contextTitle}
                </span>
              </div>

              <button
                type="button"
                onClick={onOpenTrackMenu}
                aria-label="Mahnı seçimləri"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-white/10 active:scale-95 transition cursor-pointer"
              >
                <MoreHorizontal size={22} />
              </button>
            </motion.div>

            {/* Album Artwork with horizontal swipe next/prev gesture */}
            <div className="my-auto py-2 flex flex-col items-center">
              <motion.div
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.25}
                onDragEnd={(_e, info) => {
                  if (info.offset.x < -70) onNext();
                  else if (info.offset.x > 70) onPrev();
                }}
                className="w-full max-w-[min(68vw,300px)] sm:max-w-[340px] aspect-square cursor-grab active:cursor-grabbing"
              >
                <CoverArt
                  src={track.coverDataUrl}
                  alt={track.title}
                  className="w-full h-full rounded-xl shadow-[0_24px_56px_rgba(0,0,0,0.75)]"
                  iconSize={56}
                />
              </motion.div>
            </div>

            {/* Live Tempo-Adaptive Equalizer + Track Info & Like + Progress + Controls */}
            <div className="space-y-4 pb-2">
              <LiveEqualizer
                track={track}
                isPlaying={isPlaying}
                currentTime={currentTime}
                eqPreset={eqPreset}
                onChangeEqPreset={onChangeEqPreset}
                getFrequencyData={getFrequencyData}
                ambientGlowRef={ambientGlowRef}
              />

              {audioError && (
                <div className="rounded-lg bg-amber-500/15 border border-amber-400/30 px-3 py-2 text-xs text-amber-200">
                  {audioError}
                </div>
              )}

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white truncate">
                    {track.title}
                  </h2>
                  <p className="text-sm sm:text-base text-[#B3B3B3] truncate mt-0.5">
                    {track.artist}
                  </p>
                  <p className="text-xs text-[#8C8C8C] mt-1 flex items-center gap-1.5">
                    <span>{track.bitrateLabel || 'Hi-Fi Audio'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{isCachedOffline ? 'Oflayn hazırdır' : 'Bulud axını'}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onToggleFavorite}
                  aria-label={track.isFavorite ? 'Sevimlilərdən çıxar' : 'Sevimlilərə əlavə et'}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-white/10 active:scale-90 transition cursor-pointer shrink-0"
                >
                  <Heart
                    size={24}
                    className={
                      track.isFavorite ? 'fill-[#1DB954] text-[#1DB954]' : 'text-[#B3B3B3]'
                    }
                  />
                </button>
              </div>

              {/* Interactive Scrubbable Progress Bar */}
              <div className="space-y-1.5">
                <input
                  type="range"
                  min={0}
                  max={maxDuration}
                  step={0.5}
                  value={displayedTime}
                  aria-label="Mahnı irəliləyişi"
                  onChange={(e) => setScrubValue(Number(e.target.value))}
                  onMouseUp={() => {
                    if (scrubValue !== null) {
                      onSeek(scrubValue);
                      setScrubValue(null);
                    }
                  }}
                  onTouchEnd={() => {
                    if (scrubValue !== null) {
                      onSeek(scrubValue);
                      setScrubValue(null);
                    }
                  }}
                  onKeyUp={() => {
                    if (scrubValue !== null) {
                      onSeek(scrubValue);
                      setScrubValue(null);
                    }
                  }}
                  style={{
                    background: `linear-gradient(to right, var(--mm-accent, #1DB954) 0%, var(--mm-accent, #1DB954) ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%, rgba(255,255,255,0.22) 100%)`,
                  }}
                  className="spotify-slider w-full h-1 rounded-full"
                />
                <div className="flex items-center justify-between text-[11px] font-mono-nums tabular-nums text-[#B3B3B3]">
                  <span>{formatDuration(displayedTime)}</span>
                  <span>{formatDuration(maxDuration)}</span>
                </div>
              </div>

              {/* Transport Controls */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={onToggleShuffle}
                  aria-label={
                    shuffleMode === 'smart'
                      ? 'Ağıllı Qarışdırma aktivdir'
                      : shuffleMode === 'random'
                        ? 'Qarışıq oxuma aktivdir'
                        : 'Qarışıq oxuma'
                  }
                  title={
                    shuffleMode === 'smart'
                      ? 'Ağıllı Qarışdırma (oxşar temp və janr)'
                      : shuffleMode === 'random'
                        ? 'Adi qarışıq oxuma'
                        : 'Qarışıq oxuma'
                  }
                  className={`relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full transition active:scale-90 cursor-pointer ${
                    shuffleMode !== 'off' ? 'text-[#1DB954]' : 'text-[#B3B3B3] hover:text-white'
                  }`}
                >
                  <Shuffle size={20} />
                  {shuffleMode === 'smart' && (
                    <Wand2
                      size={11}
                      className="absolute top-1.5 right-1.5 text-[#1DB954] bg-[#121212] rounded-full"
                    />
                  )}
                  {shuffleMode !== 'off' && (
                    <span className="absolute bottom-1.5 w-1 h-1 rounded-full bg-[#1DB954]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onPrev}
                  aria-label="Əvvəlki mahnı"
                  className="min-w-[48px] min-h-[48px] flex items-center justify-center text-white hover:scale-105 active:scale-90 transition cursor-pointer"
                >
                  <SkipBack size={30} className="fill-white" />
                </button>

                <button
                  type="button"
                  onClick={onTogglePlay}
                  aria-label={isPlaying ? 'Dayandır' : 'Oxut'}
                  className="w-16 h-16 rounded-full bg-white hover:bg-[#1ED760] hover:scale-105 active:scale-95 text-black flex items-center justify-center shadow-lg transition cursor-pointer"
                >
                  {isLoadingAudio ? (
                    <Loader2 size={26} className="animate-spin text-black" />
                  ) : isPlaying ? (
                    <Pause size={28} className="fill-black text-black" />
                  ) : (
                    <Play size={28} className="fill-black text-black ml-1" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Növbəti mahnı"
                  className="min-w-[48px] min-h-[48px] flex items-center justify-center text-white hover:scale-105 active:scale-90 transition cursor-pointer"
                >
                  <SkipForward size={30} className="fill-white" />
                </button>

                <button
                  type="button"
                  onClick={onCycleRepeat}
                  aria-label="Təkrar rejimi"
                  className={`relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full transition active:scale-90 cursor-pointer ${
                    repeatMode !== 'off' ? 'text-[#1DB954]' : 'text-[#B3B3B3] hover:text-white'
                  }`}
                >
                  {repeatMode === 'one' ? <Repeat1 size={20} /> : <Repeat size={20} />}
                  {repeatMode !== 'off' && (
                    <span className="absolute bottom-1.5 w-1 h-1 rounded-full bg-[#1DB954]" />
                  )}
                </button>
              </div>

              {/* Bottom Utility Bar: Offline Cache, Lyrics, Share & Queue */}
              <div className="flex items-center justify-between gap-1 pt-1">
                <button
                  type="button"
                  onClick={onToggleOfflineCache}
                  disabled={isCachingNow}
                  className="flex items-center gap-1.5 min-h-[44px] px-2 rounded-lg text-xs font-medium text-[#B3B3B3] hover:text-white hover:bg-white/5 transition whitespace-nowrap cursor-pointer"
                >
                  {isCachingNow ? (
                    <Loader2 size={16} className="animate-spin text-[#1DB954]" />
                  ) : isCachedOffline ? (
                    <CheckCircle2 size={16} className="text-[#1DB954]" />
                  ) : (
                    <Download size={16} />
                  )}
                  <span className="hidden sm:inline">
                    {isCachedOffline ? 'Oflayn hazırdır' : 'Oflayn saxla'}
                  </span>
                  <span className="sm:hidden">{isCachedOffline ? 'Oflayn' : 'Saxla'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (onOpenLyricsModal) {
                      onOpenLyricsModal();
                    } else {
                      setActiveBottomDrawer((prev) => (prev === 'lyrics' ? 'none' : 'lyrics'));
                    }
                  }}
                  className={`flex items-center gap-1.5 min-h-[44px] px-2.5 rounded-lg text-xs font-medium transition whitespace-nowrap cursor-pointer ${
                    activeBottomDrawer === 'lyrics'
                      ? 'text-[#1DB954] bg-white/10'
                      : 'text-[#B3B3B3] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Mic2 size={16} />
                  <span>Sözlər</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenShare}
                  aria-label="Mahnını paylaş"
                  className="flex items-center gap-1.5 min-h-[44px] px-2.5 rounded-lg text-xs font-medium text-[#B3B3B3] hover:text-white hover:bg-white/5 transition whitespace-nowrap cursor-pointer"
                >
                  <Share2 size={16} />
                  <span>Paylaş</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveBottomDrawer((prev) => (prev === 'queue' ? 'none' : 'queue'))
                  }
                  className={`flex items-center gap-1.5 min-h-[44px] px-2.5 rounded-lg text-xs font-medium transition whitespace-nowrap cursor-pointer ${
                    activeBottomDrawer === 'queue'
                      ? 'text-[#1DB954] bg-white/10'
                      : 'text-[#B3B3B3] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <ListMusic size={16} />
                  <span>Növbə ({queueTracks.length})</span>
                </button>
              </div>

              {activeBottomDrawer === 'lyrics' && (
                <div className="rounded-xl bg-[#181818] border border-white/10 p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Mic2 size={14} className="text-[#1DB954]" />
                      Mahnı Sözləri
                    </span>
                    <span className="text-[11px] text-[#8E8E8E] truncate max-w-[180px]">
                      {track.artist}
                    </span>
                  </div>
                  {lyricsLoading ? (
                    <div className="flex items-center gap-2 py-4 text-xs text-[#8E8E8E]">
                      <Loader2 size={15} className="animate-spin text-[#1DB954]" />
                      <span>Mahnı sözləri axtarılır...</span>
                    </div>
                  ) : lyricsLines && lyricsLines.length > 0 ? (
                    <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 text-sm font-medium leading-relaxed text-[#E5E5E5]">
                      {lyricsLines.map((line, i) => (
                        <p key={i}>{line}</p>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#8E8E8E] py-2">
                      Bu trek üçün sinxron sözlər tapılmadı.
                    </p>
                  )}
                </div>
              )}

              {activeBottomDrawer === 'queue' && queueTracks.length > 0 && (
                <div className="rounded-xl bg-[#181818] border border-white/10 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/[0.06]">
                    <button
                      type="button"
                      onClick={onToggleSmartShuffle}
                      className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        shuffleMode === 'smart'
                          ? 'bg-[#1DB954]/15 text-[#1DB954] border border-[#1DB954]/30'
                          : 'bg-[#242424] text-white hover:bg-[#2E2E2E]'
                      }`}
                    >
                      <Wand2 size={14} />
                      <span>
                        {shuffleMode === 'smart' ? 'Ağıllı Qarışdırma aktivdir' : 'Ağıllı Qarışdırma'}
                      </span>
                    </button>

                    {shuffleMode === 'smart' && (
                      <button
                        type="button"
                        onClick={onReshuffleSmartQueue}
                        aria-label="Növbəni yenidən sırala"
                        className="inline-flex items-center gap-1 min-h-[38px] px-2.5 rounded-lg text-xs font-medium text-[#B3B3B3] hover:text-white hover:bg-white/5 cursor-pointer"
                      >
                        <RefreshCw size={13} />
                        <span>Yenilə</span>
                      </button>
                    )}
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {queueTracks.map((qt) => {
                      const tp = getTrackTempoProfile(qt);
                      return (
                        <button
                          key={qt.id}
                          type="button"
                          onClick={() => onPlayQueueTrack(qt)}
                          className={`w-full flex items-center gap-2.5 p-2 rounded-lg text-left transition cursor-pointer ${
                            qt.id === track.id ? 'bg-[#242424]' : 'hover:bg-[#202020]'
                          }`}
                        >
                          <CoverArt src={qt.coverDataUrl} alt={qt.title} className="w-9 h-9 rounded" />
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-xs font-medium truncate ${
                                qt.id === track.id ? 'text-[#1DB954]' : 'text-white'
                              }`}
                            >
                              {qt.title}
                            </p>
                            <p className="text-[11px] text-[#B3B3B3] truncate">
                              {qt.artist}
                              {shuffleMode === 'smart'
                                ? ` · ${GENRE_LABELS_AZ[tp.genre]} · ${tp.bpm} BPM`
                                : ''}
                            </p>
                          </div>
                          <span className="text-[11px] font-mono-nums tabular-nums text-[#727272]">
                            {formatDuration(qt.duration)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
