import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Mic2,
  PanelRight,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { WORLD_TRACK_GEO_BY_ID } from '../data/globalHitsCatalog';
import type { RepeatMode, ShuffleMode, Track } from '../types';
import { formatDuration } from '../utils/mediaUtils';
import { GENRE_LABELS_AZ, getTrackTempoProfile } from '../utils/tempoProfile';
import { CoverArt } from './CoverArt';

interface DesktopPlayerBarProps {
  track: Track | null;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  currentTime: number;
  duration: number;
  shuffleMode: ShuffleMode;
  repeatMode: RepeatMode;
  volume: number;
  isMuted: boolean;
  isRightPanelOpen: boolean;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (seconds: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSetVolume: (vol: number) => void;
  onToggleMute: () => void;
  onToggleFavorite: () => void;
  onToggleRightPanel: () => void;
  onOpenFullscreen: () => void;
  onOpenLyrics: () => void;
}

export const DesktopPlayerBar: React.FC<DesktopPlayerBarProps> = ({
  track,
  isPlaying,
  isLoadingAudio,
  currentTime,
  duration,
  shuffleMode,
  repeatMode,
  volume,
  isMuted,
  isRightPanelOpen,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onSetVolume,
  onToggleMute,
  onToggleFavorite,
  onToggleRightPanel,
  onOpenFullscreen,
  onOpenLyrics,
}) => {
  const [scrubValue, setScrubValue] = useState<number | null>(null);

  useEffect(() => {
    setScrubValue(null);
  }, [track?.id]);

  if (!track) {
    return (
      <motion.footer
        layout
        initial={false}
        animate={{ height: 72 }}
        transition={{
          height: { type: 'spring', stiffness: 330, damping: 32 },
          layout: { type: 'spring', stiffness: 330, damping: 32 },
        }}
        className="hidden md:flex items-center justify-between px-4 bg-[#000000] border-t border-white/[0.06] text-[#727272] text-xs shrink-0 overflow-hidden"
      >
        <span>Dinləməyə başlamaq üçün istənilən mahnıya klikləyin</span>
        <span className="font-mono-nums tabular-nums">Tam Versiya · Hi-Fi Axın</span>
      </motion.footer>
    );
  }

  const displayedTime = scrubValue !== null ? scrubValue : currentTime;
  const maxDuration = Math.max(1, duration || track.duration || 1);
  const progressPct = Math.min(100, Math.max(0, (displayedTime / maxDuration) * 100));
  const country = WORLD_TRACK_GEO_BY_ID[track.id]?.country;
  const tempo = getTrackTempoProfile(track);
  const targetHeight = isRightPanelOpen ? 76 : 92;

  return (
    <motion.footer
      layout
      initial={false}
      animate={{ height: targetHeight }}
      transition={{
        height: { type: 'spring', stiffness: 330, damping: 30, mass: 0.85 },
        layout: { type: 'spring', stiffness: 330, damping: 30 },
      }}
      className="hidden md:flex items-center justify-between gap-4 px-4 bg-[#000000] border-t border-white/[0.06] shrink-0 select-none overflow-hidden"
    >
      {/* Left: Track Info + Like */}
      <motion.div layout="position" className="flex items-center gap-3 w-[28%] min-w-0">
        <button
          type="button"
          onClick={onOpenFullscreen}
          className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
        >
          <motion.div
            layout
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className={isRightPanelOpen ? 'w-12 h-12 shrink-0' : 'w-14 h-14 shrink-0'}
          >
            <CoverArt
              src={track.coverDataUrl}
              alt={track.title}
              className="w-full h-full rounded-lg shadow-lg ring-1 ring-white/10"
              isPlaying={isPlaying}
            />
          </motion.div>
          <motion.div layout="position" className="min-w-0">
            <p className="text-sm font-semibold text-white truncate group-hover:text-[#1DB954] transition-colors">
              {track.title}
            </p>
            <p className="text-xs text-[#A7A7A7] truncate mt-0.5">
              {track.artist}
              {country ? ` · ${country}` : ''}
            </p>
            <AnimatePresence initial={false}>
              {!isRightPanelOpen && (
                <motion.p
                  key="expanded-bar-meta"
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="text-[10px] text-[#7D7D7D] font-mono-nums tabular-nums truncate mt-0.5 overflow-hidden"
                >
                  {track.album ? `${track.album} · ` : ''}
                  {GENRE_LABELS_AZ[tempo.genre]} · {tempo.bpm} BPM
                </motion.p>
              )}
            </AnimatePresence>
          </motion.div>
        </button>

        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={track.isFavorite ? 'Sevimlilərdən çıxar' : 'Sevimlilərə əlavə et'}
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#A7A7A7] hover:text-white hover:bg-white/[0.06] shrink-0 cursor-pointer transition"
        >
          <Heart
            size={17}
            className={track.isFavorite ? 'fill-[#1DB954] text-[#1DB954]' : ''}
          />
        </button>
      </motion.div>

      {/* Center: Transport + Scrubbable Progress Bar */}
      <motion.div
        layout="position"
        className="flex flex-col items-center justify-center w-[44%] max-w-[660px] gap-1.5"
      >
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onToggleShuffle}
            title={
              shuffleMode === 'smart'
                ? 'Ağıllı Qarışdırma aktivdir'
                : shuffleMode === 'random'
                  ? 'Qarışıq oxuma aktivdir'
                  : 'Qarışıq oxuma'
            }
            aria-label="Qarışıq oxuma rejimi"
            className={`relative w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
              shuffleMode !== 'off'
                ? 'text-[#1DB954]'
                : 'text-[#A7A7A7] hover:text-white'
            }`}
          >
            <Shuffle size={17} />
            {shuffleMode === 'smart' && (
              <Wand2
                size={10}
                className="absolute top-1 right-1 text-[#1DB954] bg-black rounded-full"
              />
            )}
            {shuffleMode !== 'off' && (
              <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[#1DB954]" />
            )}
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Əvvəlki mahnı"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#D4D4D4] hover:text-white active:scale-95 transition cursor-pointer"
          >
            <SkipBack size={20} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Dayandır' : 'Oxut'}
            className="w-10 h-10 rounded-full bg-white hover:bg-[#1ED760] hover:scale-105 active:scale-95 text-black flex items-center justify-center shadow-md transition cursor-pointer"
          >
            {isLoadingAudio ? (
              <Loader2 size={18} className="animate-spin text-black" />
            ) : isPlaying ? (
              <Pause size={18} className="fill-black text-black" />
            ) : (
              <Play size={18} className="fill-black text-black ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Növbəti mahnı"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#D4D4D4] hover:text-white active:scale-95 transition cursor-pointer"
          >
            <SkipForward size={20} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label="Təkrar rejimi"
            className={`relative w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
              repeatMode !== 'off'
                ? 'text-[#1DB954]'
                : 'text-[#A7A7A7] hover:text-white'
            }`}
          >
            {repeatMode === 'one' ? <Repeat1 size={17} /> : <Repeat size={17} />}
            {repeatMode !== 'off' && (
              <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[#1DB954]" />
            )}
          </button>
        </div>

        <div className="w-full flex items-center gap-2.5">
          <span className="text-[11px] font-mono-nums tabular-nums text-[#A7A7A7] w-10 text-right shrink-0">
            {formatDuration(displayedTime)}
          </span>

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
            onKeyUp={() => {
              if (scrubValue !== null) {
                onSeek(scrubValue);
                setScrubValue(null);
              }
            }}
            style={{
              background: `linear-gradient(to right, var(--mm-accent, #1DB954) 0%, var(--mm-accent, #1DB954) ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%, rgba(255,255,255,0.22) 100%)`,
            }}
            className="spotify-slider flex-1 h-1 rounded-full"
          />

          <span className="text-[11px] font-mono-nums tabular-nums text-[#A7A7A7] w-10 shrink-0">
            {formatDuration(maxDuration)}
          </span>
        </div>
      </motion.div>

      {/* Right: Lyrics, Queue, Right Panel Toggle, Volume, Fullscreen */}
      <motion.div layout="position" className="flex items-center justify-end gap-1.5 w-[28%]">
        <button
          type="button"
          onClick={onOpenLyrics}
          title="Mahnı sözləri (Metadata / AI)"
          aria-label="Mahnı sözləri"
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#A7A7A7] hover:text-[#1DB954] hover:bg-white/[0.06] cursor-pointer transition"
        >
          <Mic2 size={16} />
        </button>

        <button
          type="button"
          onClick={onOpenFullscreen}
          title="Növbə"
          aria-label="Növbəni aç"
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#A7A7A7] hover:text-white hover:bg-white/[0.06] cursor-pointer transition"
        >
          <ListMusic size={16} />
        </button>

        <button
          type="button"
          onClick={onToggleRightPanel}
          title="İndi Oxunur paneli"
          aria-label="İndi Oxunur panelini aç/bağla"
          className={`hidden lg:flex w-9 h-9 rounded-full items-center justify-center hover:bg-white/[0.06] cursor-pointer transition ${
            isRightPanelOpen ? 'text-[#1DB954]' : 'text-[#A7A7A7] hover:text-white'
          }`}
        >
          <PanelRight size={17} />
        </button>

        <div className="flex items-center gap-1.5 ml-1">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Səsi aç' : 'Səsi kəs'}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#A7A7A7] hover:text-white cursor-pointer"
          >
            {isMuted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>

          <input
            type="range"
            min={0}
            max={100}
            value={isMuted ? 0 : volume}
            aria-label="Səs səviyyəsi"
            onChange={(e) => onSetVolume(Number(e.target.value))}
            style={{
              background: `linear-gradient(to right, #ffffff 0%, #ffffff ${
                isMuted ? 0 : volume
              }%, rgba(255,255,255,0.22) ${isMuted ? 0 : volume}%, rgba(255,255,255,0.22) 100%)`,
            }}
            className="spotify-slider w-20 h-1 rounded-full"
          />
        </div>

        <button
          type="button"
          onClick={onOpenFullscreen}
          title="Tam ekran pleyer"
          aria-label="Tam ekran pleyer"
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#A7A7A7] hover:text-white hover:bg-white/[0.06] cursor-pointer transition"
        >
          <Maximize2 size={15} />
        </button>
      </motion.div>
    </motion.footer>
  );
};
