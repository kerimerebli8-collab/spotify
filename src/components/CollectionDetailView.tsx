import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Edit3,
  Heart,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { WORLD_TRACK_GEO_BY_ID } from '../data/globalHitsCatalog';
import { AI_AUTO_PLAYLIST_IDS } from '../services/localMusicService';
import type { CollectionView, Playlist, Track } from '../types';
import { ARTWORK_ASSETS, formatDuration } from '../utils/mediaUtils';
import { CoverArt } from './CoverArt';
import { TrackRow } from './TrackRow';

interface CollectionDetailViewProps {
  view: CollectionView;
  tracks: Track[];
  allTracks: Track[];
  playlist?: Playlist;
  currentTrackId: string | null;
  isPlaying: boolean;
  cachedIds: Set<string>;
  isCachingBatch: boolean;
  isRefreshingAi?: boolean;
  compactRows?: boolean;
  onBack: () => void;
  onPlayTrack: (track: Track, contextTracks: Track[]) => void;
  onTogglePlay: () => void;
  onShufflePlay: (contextTracks: Track[]) => void;
  onToggleFavorite: (track: Track) => void;
  onOpenTrackMenu: (track: Track) => void;
  onCacheAll: (tracksToCache: Track[]) => void;
  onEditPlaylist?: (playlist: Playlist) => void;
  onDeletePlaylist?: (playlistId: string) => Promise<void>;
  onAddTrackToPlaylist?: (playlist: Playlist, trackId: string) => void;
  onRefreshAiPlaylists?: () => void;
  onOpenUpload: () => void;
}

export const CollectionDetailView: React.FC<CollectionDetailViewProps> = ({
  view,
  tracks,
  allTracks,
  playlist,
  currentTrackId,
  isPlaying,
  cachedIds,
  isCachingBatch,
  isRefreshingAi = false,
  compactRows = false,
  onBack,
  onPlayTrack,
  onTogglePlay,
  onShufflePlay,
  onToggleFavorite,
  onOpenTrackMenu,
  onCacheAll,
  onEditPlaylist,
  onDeletePlaylist,
  onAddTrackToPlaylist,
  onRefreshAiPlaylists,
  onOpenUpload,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showAddSongs, setShowAddSongs] = useState(false);
  const [inlineQuery, setInlineQuery] = useState('');
  const isAiPlaylist = Boolean(
    view.type === 'playlist' &&
      playlist &&
      (playlist.autoType || AI_AUTO_PLAYLIST_IDS.has(playlist.id))
  );

  const title =
    view.type === 'all-songs'
      ? 'Mənim Mahnılarım'
      : view.type === 'favorites'
        ? 'Sevimlilər'
        : view.type === 'offline'
          ? 'Oflayn Keş'
          : playlist?.name || 'Pleylist';

  const subtitle =
    view.type === 'all-songs'
      ? 'Kitabxananızdakı bütün şəxsi və qlobal treklər'
      : view.type === 'favorites'
        ? 'Bəyəndiyiniz və tez-tez dinlədiyiniz treklər'
        : view.type === 'offline'
          ? 'İnternet olmadan da oxunan saxlanılmış treklər'
          : playlist?.description || 'Şəxsi pleylist';

  const coverSrc =
    view.type === 'all-songs'
      ? ARTWORK_ASSETS.mySongs
      : view.type === 'favorites'
        ? ARTWORK_ASSETS.favorites
        : view.type === 'offline'
          ? ARTWORK_ASSETS.acousticDawn
          : playlist?.coverDataUrl || ARTWORK_ASSETS.nightDrive;

  const totalSec = tracks.reduce((sum, t) => sum + (t.duration || 0), 0);
  const allCached = tracks.length > 0 && tracks.every((t) => cachedIds.has(t.id));
  const isPlayingThisContext =
    isPlaying && currentTrackId !== null && tracks.some((t) => t.id === currentTrackId);

  const filteredTracks = useMemo(() => {
    const q = inlineQuery.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter((t) => {
      const country = WORLD_TRACK_GEO_BY_ID[t.id]?.country || '';
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        (t.album || '').toLowerCase().includes(q) ||
        country.toLowerCase().includes(q)
      );
    });
  }, [tracks, inlineQuery]);

  const candidateTracksToAdd =
    view.type === 'playlist' && playlist
      ? allTracks.filter((t) => !playlist.trackIds.includes(t.id))
      : [];

  return (
    <div className="relative space-y-6 pb-8">
      {/* Atmospheric blurred cover backdrop */}
      {coverSrc && (
        <div className="pointer-events-none -mx-4 sm:-mx-6 -mt-5 h-72 sm:h-80 overflow-hidden absolute top-0 left-0 right-0 -z-10 opacity-35">
          <img
            src={coverSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover blur-3xl scale-125"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-[#121212]/80 to-[#121212]" />
        </div>
      )}

      {/* Back bar */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 -ml-2 rounded-full bg-black/35 backdrop-blur-md text-sm font-medium text-[#E5E5E5] hover:text-white hover:bg-black/55 transition cursor-pointer"
        >
          <ArrowLeft size={18} />
          <span>Geri</span>
        </button>

        {view.type === 'playlist' && playlist && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEditPlaylist?.(playlist)}
              aria-label="Pleylisti redaktə et"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/35 backdrop-blur-md text-[#B3B3B3] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <Edit3 size={18} />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete((p) => !p)}
              aria-label="Pleylisti sil"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/35 backdrop-blur-md text-[#B3B3B3] hover:text-red-400 hover:bg-white/10 cursor-pointer"
            >
              <Trash2 size={18} />
            </button>
          </div>
        )}
      </div>

      {confirmDelete && view.type === 'playlist' && playlist && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-red-200">
            <strong>{playlist.name}</strong> pleylistini silmək istədiyinizə əminsiniz? (Mahnılar
            kitabxananızda qalacaq.)
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="min-h-[40px] px-4 rounded-lg bg-[#242424] text-xs font-medium text-white cursor-pointer"
            >
              Ləğv et
            </button>
            <button
              type="button"
              onClick={async () => {
                await onDeletePlaylist?.(playlist.id);
                onBack();
              }}
              className="min-h-[40px] px-4 rounded-lg bg-red-500 text-xs font-semibold text-white cursor-pointer"
            >
              Sil
            </button>
          </div>
        </div>
      )}

      {/* Collection Hero */}
      <div className="flex flex-col sm:flex-row sm:items-end gap-5 sm:gap-6">
        <div className="relative w-44 h-44 sm:w-52 sm:h-52 mx-auto sm:mx-0 shrink-0">
          <CoverArt
            src={coverSrc}
            alt={title}
            className="w-full h-full rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.75)] ring-1 ring-white/10"
            iconSize={48}
          />
          {view.type === 'favorites' && (
            <div className="absolute bottom-3 right-3 w-10 h-10 rounded-full bg-[#1DB954] text-black flex items-center justify-center shadow-lg">
              <Heart size={18} className="fill-black" />
            </div>
          )}
        </div>

        <div className="space-y-2 text-center sm:text-left min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1DB954]">
            {isAiPlaylist
              ? 'AI · Avtomatik Yenilənən Pleylist'
              : view.type === 'playlist'
                ? 'Kolleksiya'
                : 'Şəxsi Arxiv'}
          </p>
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white text-balance leading-[1.08]">
            {title}
          </h1>
          <p className="text-sm text-[#C7C7C7] max-w-2xl">{subtitle}</p>
          <p className="text-xs text-[#9A9A9A] font-mono-nums tabular-nums pt-0.5">
            {tracks.length} mahnı
            {totalSec > 0 ? ` · ${formatDuration(totalSec)}` : ''}
          </p>
        </div>
      </div>

      {/* Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCacheAll(tracks.slice(0, 60))}
            disabled={isCachingBatch || tracks.length === 0}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-[#1B1B1B]/90 hover:bg-[#252525] border border-white/10 text-xs font-medium text-white disabled:opacity-50 transition cursor-pointer"
          >
            {isCachingBatch ? (
              <Loader2 size={16} className="animate-spin text-[#1DB954]" />
            ) : allCached ? (
              <CheckCircle2 size={16} className="text-[#1DB954]" />
            ) : (
              <Download size={16} className="text-[#B3B3B3]" />
            )}
            <span>{allCached ? 'Oflayn hazırdır' : 'Oflayn saxla'}</span>
          </button>

          {view.type === 'playlist' && playlist && (
            <button
              type="button"
              onClick={() => setShowAddSongs((prev) => !prev)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-[#1B1B1B]/90 hover:bg-[#252525] border border-white/10 text-xs font-medium text-white transition cursor-pointer"
            >
              <Plus size={16} className="text-[#1DB954]" />
              <span>Mahnı əlavə et</span>
            </button>
          )}

          {isAiPlaylist && onRefreshAiPlaylists && (
            <button
              type="button"
              disabled={isRefreshingAi}
              onClick={onRefreshAiPlaylists}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-[#1DB954]/15 hover:bg-[#1DB954]/25 border border-[#1DB954]/35 text-xs font-semibold text-[#1DB954] transition cursor-pointer disabled:opacity-60"
            >
              {isRefreshingAi ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <RefreshCw size={15} />
              )}
              <span>{isRefreshingAi ? 'AI Yeniləyir...' : 'AI ilə Yenilə'}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 ml-auto">
          <button
            type="button"
            onClick={() => onShufflePlay(filteredTracks.length > 0 ? filteredTracks : tracks)}
            disabled={tracks.length === 0}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-[#1DB954]/15 hover:bg-[#1DB954]/25 border border-[#1DB954]/40 text-xs font-semibold text-[#1DB954] disabled:opacity-40 transition cursor-pointer whitespace-nowrap"
          >
            <Sparkles size={15} />
            <span>Ağıllı Qarışdırma</span>
          </button>

          <button
            type="button"
            disabled={tracks.length === 0}
            onClick={() => {
              if (isPlayingThisContext) onTogglePlay();
              else if (filteredTracks.length > 0) onPlayTrack(filteredTracks[0], filteredTracks);
              else if (tracks.length > 0) onPlayTrack(tracks[0], tracks);
            }}
            aria-label={isPlayingThisContext ? 'Dayandır' : 'Oxut'}
            className="w-13 h-13 rounded-full bg-[#1DB954] hover:bg-[#1ED760] hover:scale-105 active:scale-95 disabled:opacity-40 text-black flex items-center justify-center shadow-[0_8px_24px_rgba(29,185,84,0.4)] transition cursor-pointer shrink-0"
          >
            {isPlayingThisContext ? (
              <Pause size={24} className="fill-black" />
            ) : (
              <Play size={24} className="fill-black ml-0.5" />
            )}
          </button>
        </div>
      </div>

      {/* Inline filter when collection is large */}
      {tracks.length > 12 && (
        <div className="relative max-w-md">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E8E8E] pointer-events-none"
          />
          <input
            type="search"
            value={inlineQuery}
            onChange={(e) => setInlineQuery(e.target.value)}
            placeholder="Bu siyahıda mahnı, ifaçı və ya ölkə axtar..."
            className="w-full min-h-[42px] rounded-xl bg-[#1C1C1C] border border-white/[0.08] focus:border-[#1DB954] focus:outline-none pl-10 pr-10 text-xs sm:text-sm text-white placeholder-[#7C7C7C]"
          />
          {inlineQuery && (
            <button
              type="button"
              onClick={() => setInlineQuery('')}
              aria-label="Təmizlə"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[34px] min-h-[34px] flex items-center justify-center text-[#8E8E8E] hover:text-white cursor-pointer"
            >
              <X size={15} />
            </button>
          )}
        </div>
      )}

      {/* Add songs to playlist drawer */}
      {showAddSongs && view.type === 'playlist' && playlist && (
        <div className="rounded-xl bg-[#181818] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Kitabxanadan mahnı əlavə et</h3>
            <button
              type="button"
              onClick={() => setShowAddSongs(false)}
              className="text-xs text-[#B3B3B3] hover:text-white cursor-pointer"
            >
              Bağla
            </button>
          </div>
          {candidateTracksToAdd.length === 0 ? (
            <p className="text-xs text-[#B3B3B3]">Bütün mahnılar artıq bu pleylistdədir.</p>
          ) : (
            <div className="space-y-1 max-h-60 overflow-y-auto">
              {candidateTracksToAdd.slice(0, 80).map((cand) => (
                <div
                  key={cand.id}
                  className="flex items-center justify-between gap-3 p-2 rounded-lg hover:bg-[#242424]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CoverArt src={cand.coverDataUrl} alt={cand.title} className="w-10 h-10 rounded" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{cand.title}</p>
                      <p className="text-xs text-[#B3B3B3] truncate">{cand.artist}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddTrackToPlaylist?.(playlist, cand.id)}
                    className="min-h-[36px] px-3.5 rounded-full border border-white/20 hover:border-[#1DB954] text-xs font-medium text-white cursor-pointer shrink-0"
                  >
                    Əlavə et
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tracks List */}
      {filteredTracks.length === 0 ? (
        <div className="rounded-xl bg-[#181818] border border-white/[0.06] p-8 text-center space-y-3">
          <p className="text-sm text-[#B3B3B3]">
            {inlineQuery ? 'Axtarışa uyğun mahnı tapılmadı.' : 'Bu siyahıda hələ mahnı yoxdur.'}
          </p>
          {view.type === 'all-songs' && !inlineQuery && (
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-[#1DB954] text-black font-semibold text-sm cursor-pointer"
            >
              <Plus size={18} />
              <span>İlk mahnını yüklə</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-0.5">
          {filteredTracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              compact={compactRows}
              isActive={currentTrackId === track.id}
              isPlaying={isPlaying}
              isCachedOffline={cachedIds.has(track.id)}
              onPlay={() => onPlayTrack(track, filteredTracks)}
              onToggleFavorite={() => onToggleFavorite(track)}
              onOpenMenu={() => onOpenTrackMenu(track)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
