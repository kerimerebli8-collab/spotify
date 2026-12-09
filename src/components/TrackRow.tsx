import React from 'react';
import { CheckCircle2, Heart, MoreHorizontal, Pause, Play } from 'lucide-react';
import { WORLD_TRACK_GEO_BY_ID } from '../data/globalHitsCatalog';
import type { Track } from '../types';
import { formatDuration } from '../utils/mediaUtils';
import { CoverArt } from './CoverArt';

interface TrackRowProps {
  track: Track;
  index?: number;
  compact?: boolean;
  isActive: boolean;
  isPlaying: boolean;
  isCachedOffline: boolean;
  onPlay: () => void;
  onToggleFavorite: () => void;
  onOpenMenu: () => void;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  compact = false,
  isActive,
  isPlaying,
  isCachedOffline,
  onPlay,
  onToggleFavorite,
  onOpenMenu,
}) => {
  const geoCountry = WORLD_TRACK_GEO_BY_ID[track.id]?.country;

  return (
    <div
      className={`group flex items-center ${
        compact ? 'gap-2.5 px-2.5 sm:px-3 py-1' : 'gap-3 px-2.5 sm:px-3.5 py-2'
      } rounded-xl transition-colors duration-150 ${
        isActive
          ? 'bg-gradient-to-r from-[#1DB954]/[0.14] via-[#222222]/95 to-[#181818]/70'
          : 'hover:bg-white/[0.05] active:bg-white/[0.08]'
      }`}
    >
      {typeof index === 'number' && (
        <span
          className={`hidden sm:inline-flex w-6 justify-end text-xs font-mono-nums tabular-nums shrink-0 ${
            isActive ? 'text-[#1DB954] font-semibold' : 'text-[#727272] group-hover:text-white'
          }`}
        >
          {index + 1}
        </span>
      )}

      <button
        type="button"
        onClick={onPlay}
        className={`flex items-center ${
          compact ? 'gap-2.5' : 'gap-3'
        } flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954] rounded-lg`}
      >
        <div className="relative shrink-0">
          <CoverArt
            src={track.coverDataUrl}
            alt={track.title}
            className={compact ? 'w-10 h-10 rounded-md shadow' : 'w-12 h-12 rounded-lg shadow-md'}
            isPlaying={isActive && isPlaying}
          />
          {(!isActive || !isPlaying) && (
            <div className="absolute inset-0 rounded-lg bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center">
              {isActive && isPlaying ? (
                <Pause size={16} className="fill-white text-white" />
              ) : (
                <Play size={16} className="fill-white text-white ml-0.5" />
              )}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p
            className={`text-[15px] font-semibold truncate leading-snug ${
              isActive ? 'text-[#1DB954]' : 'text-white'
            }`}
          >
            {track.title}
          </p>
          <div className="flex items-center gap-1.5 text-xs text-[#B3B3B3] truncate mt-0.5">
            {isCachedOffline && (
              <CheckCircle2
                size={12}
                className="text-[#1DB954] shrink-0"
                aria-label="Oflayn hazırdır"
              />
            )}
            <span className="truncate text-[#C7C7C7]">{track.artist}</span>
            {geoCountry && (
              <>
                <span aria-hidden="true" className="hidden md:inline text-[#626262]">
                  ·
                </span>
                <span className="hidden md:inline text-[#9A9A9A] truncate max-w-[140px]">
                  {geoCountry}
                </span>
              </>
            )}
            <span aria-hidden="true" className="text-[#626262]">
              ·
            </span>
            <span className="font-mono-nums tabular-nums text-[#9A9A9A] shrink-0">
              {formatDuration(track.duration)}
            </span>
          </div>
        </div>
      </button>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={track.isFavorite ? 'Sevimlilərdən çıxar' : 'Sevimlilərə əlavə et'}
          className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:text-white active:scale-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954] ${
            track.isFavorite
              ? 'text-[#1DB954]'
              : 'text-[#8E8E8E] sm:opacity-70 sm:group-hover:opacity-100'
          }`}
        >
          <Heart
            size={18}
            className={track.isFavorite ? 'fill-[#1DB954] text-[#1DB954]' : ''}
          />
        </button>

        <button
          type="button"
          onClick={onOpenMenu}
          aria-label={`${track.title} seçimləri`}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#9E9E9E] hover:text-white active:scale-95 transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954]"
        >
          <MoreHorizontal size={19} />
        </button>
      </div>
    </div>
  );
};
