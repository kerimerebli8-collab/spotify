import React from 'react';
import { motion } from 'motion/react';
import { Heart, Loader2, Maximize2, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { WORLD_TRACK_GEO_BY_ID } from '../data/globalHitsCatalog';
import type { Track } from '../types';
import { formatDuration } from '../utils/mediaUtils';
import { CoverArt } from './CoverArt';

interface MiniPlayerProps {
  track: Track | null;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  currentTime: number;
  duration: number;
  onOpenNowPlaying: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onToggleFavorite: () => void;
}

export const MiniPlayer: React.FC<MiniPlayerProps> = ({
  track,
  isPlaying,
  isLoadingAudio,
  currentTime,
  duration,
  onOpenNowPlaying,
  onTogglePlay,
  onNext,
  onPrev,
  onToggleFavorite,
}) => {
  if (!track) return null;

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const country = WORLD_TRACK_GEO_BY_ID[track.id]?.country;

  return (
    <motion.div
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.2}
      onDragEnd={(_e, info) => {
        if (info.offset.x < -55) onNext();
        else if (info.offset.x > 55) onPrev();
      }}
      className="md:hidden fixed bottom-[64px] left-2.5 right-2.5 z-30 rounded-2xl bg-[#1C1C1C]/92 backdrop-blur-2xl border border-white/[0.12] shadow-[0_18px_48px_rgba(0,0,0,0.82)] overflow-hidden"
    >
      {/* Subtle ambient sheen when playing */}
      {isPlaying && (
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              'linear-gradient(90deg, rgba(var(--mm-accent-rgb, 29, 185, 84), 0.16) 0%, rgba(var(--mm-accent-rgb, 29, 185, 84), 0.02) 45%, rgba(0,0,0,0) 100%)',
          }}
        />
      )}

      <div className="relative flex items-center justify-between gap-2.5 px-3 py-2 h-[62px] md:h-[68px]">
        <button
          type="button"
          onClick={onOpenNowPlaying}
          className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-none group"
        >
          <div className={`relative shrink-0 rounded-lg ${isPlaying ? 'shadow-[0_0_20px_rgba(var(--mm-accent-rgb,29,185,84),0.28)]' : ''}`}>
            <CoverArt
              src={track.coverDataUrl}
              alt={track.title}
              className="w-11 h-11 md:w-12 md:h-12 rounded-lg"
              iconSize={18}
              isPlaying={isPlaying}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] md:text-sm font-semibold text-white truncate leading-tight group-hover:text-[#1DB954] transition-colors">
              {track.title}
            </p>
            <p className="text-[11px] md:text-xs text-[#B3B3B3] truncate mt-0.5">
              {track.artist}
              {country ? ` · ${country}` : ''}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {duration > 0 && (
            <span className="hidden lg:inline-block text-[11px] font-mono-nums tabular-nums text-[#8E8E8E] mr-2">
              {formatDuration(currentTime)} / {formatDuration(duration)}
            </span>
          )}

          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label={track.isFavorite ? 'Sevimlilərdən çıxar' : 'Sevimlilərə əlavə et'}
            className="hidden sm:flex min-w-[44px] min-h-[44px] items-center justify-center rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/[0.06] cursor-pointer transition"
          >
            <Heart
              size={18}
              className={track.isFavorite ? 'fill-[#1DB954] text-[#1DB954]' : ''}
            />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Əvvəlki mahnı"
            className="hidden md:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/[0.06] active:scale-90 transition cursor-pointer"
          >
            <SkipBack size={18} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Dayandır' : 'Oxut'}
            className="min-w-[44px] min-h-[44px] md:w-10 md:h-10 md:min-w-[40px] md:min-h-[40px] md:rounded-full md:bg-white md:text-black md:hover:scale-105 flex items-center justify-center text-white active:scale-90 transition cursor-pointer"
          >
            {isLoadingAudio ? (
              <Loader2 size={20} className="animate-spin text-[#1DB954] md:text-black" />
            ) : isPlaying ? (
              <Pause size={21} className="fill-current" />
            ) : (
              <Play size={21} className="fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Növbəti mahnı"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/[0.06] active:scale-90 transition cursor-pointer"
          >
            <SkipForward size={19} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onOpenNowPlaying}
            aria-label="Tam ekran pleyer"
            className="hidden lg:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-full text-[#8E8E8E] hover:text-white hover:bg-white/[0.06] cursor-pointer transition"
          >
            <Maximize2 size={15} />
          </button>
        </div>
      </div>

      {/* Sleek glowing progress hairline */}
      <div className="h-[2.5px] w-full bg-white/10">
        <div
          className="h-full transition-[width] duration-150 ease-linear"
          style={{
            width: `${progressPct}%`,
            background: 'linear-gradient(to right, var(--mm-accent, #1DB954), var(--mm-accent-hover, #4ADE80))',
          }}
        />
      </div>
    </motion.div>
  );
};
