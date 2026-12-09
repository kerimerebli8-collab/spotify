import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  Heart,
  ListPlus,
  Loader2,
  Maximize2,
  Mic2,
  MoreHorizontal,
  Music2,
  Play,
  Plus,
  Search,
  Share2,
  Wand2,
  X,
} from 'lucide-react';
import { WORLD_TRACK_GEO_BY_ID } from '../data/globalHitsCatalog';
import type { Playlist, ShuffleMode, Track } from '../types';
import type { EqPresetId } from '../utils/eqPresets';
import { formatDuration } from '../utils/mediaUtils';
import { GENRE_LABELS_AZ, getTrackTempoProfile } from '../utils/tempoProfile';
import { CoverArt } from './CoverArt';
import { LiveEqualizer } from './LiveEqualizer';

interface RightNowPlayingPanelProps {
  track: Track | null;
  contextTitle: string;
  isPlaying: boolean;
  currentTime: number;
  playlists: Playlist[];
  queueTracks: Track[];
  shuffleMode: ShuffleMode;
  isCachedOffline: boolean;
  isCachingNow: boolean;
  eqPreset?: EqPresetId;
  onChangeEqPreset?: (preset: EqPresetId) => void;
  showBpmAndGenre?: boolean;
  showLyricsPreview?: boolean;
  getFrequencyData: (target: Uint8Array<ArrayBuffer>) => boolean;
  onClosePanel: () => void;
  onOpenFullscreen: () => void;
  onToggleFavorite: (track: Track) => void;
  onTogglePlaylistMembership: (playlist: Playlist, trackId: string) => void;
  onCreatePlaylistWithTrack: (name: string, trackId: string) => Promise<void>;
  onAddToQueue: (track: Track) => void;
  onToggleSmartShuffle: () => void;
  onToggleOfflineCache: (track: Track) => void;
  onOpenShare: () => void;
  onOpenLyricsModal?: () => void;
  onPlayQueueTrack: (track: Track) => void;
}

export const RightNowPlayingPanel: React.FC<RightNowPlayingPanelProps> = ({
  track,
  contextTitle,
  isPlaying,
  currentTime,
  playlists,
  queueTracks,
  shuffleMode,
  isCachedOffline,
  isCachingNow,
  eqPreset,
  onChangeEqPreset,
  showBpmAndGenre = true,
  showLyricsPreview = true,
  getFrequencyData,
  onClosePanel,
  onOpenFullscreen,
  onToggleFavorite,
  onTogglePlaylistMembership,
  onCreatePlaylistWithTrack,
  onAddToQueue,
  onToggleSmartShuffle,
  onToggleOfflineCache,
  onOpenShare,
  onOpenLyricsModal,
  onPlayQueueTrack,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [playlistSubmenuOpen, setPlaylistSubmenuOpen] = useState(false);
  const [playlistSearch, setPlaylistSearch] = useState('');
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  const [lyricsLines, setLyricsLines] = useState<string[] | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsExpanded, setLyricsExpanded] = useState(false);

  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMenuOpen(false);
    setPlaylistSubmenuOpen(false);
    setPlaylistSearch('');
    setCreatingPlaylist(false);
    setNewPlaylistName('');
    setLyricsExpanded(false);
  }, [track?.id]);

  // Close context menu when clicking outside
  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setPlaylistSubmenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  // Prioritize track.lyrics metadata, else fetch catalog preview
  useEffect(() => {
    if (!track || !showLyricsPreview) {
      setLyricsLines(null);
      setLyricsLoading(false);
      return;
    }
    const metaLyrics = track.lyrics?.trim();
    if (metaLyrics) {
      const lines = metaLyrics
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      setLyricsLines(lines.length > 0 ? lines : null);
      setLyricsLoading(false);
      return;
    }

    let cancelled = false;
    setLyricsLoading(true);
    setLyricsLines(null);

    fetch(
      `/api/catalog/lyrics?artist=${encodeURIComponent(track.artist)}&title=${encodeURIComponent(
        track.title
      )}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { plainLyrics?: string | null } | null) => {
        if (cancelled) return;
        if (data?.plainLyrics) {
          const lines = data.plainLyrics
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
          setLyricsLines(lines.length > 0 ? lines : null);
        } else {
          setLyricsLines(null);
        }
      })
      .catch(() => {
        if (!cancelled) setLyricsLines(null);
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [track?.id, track?.artist, track?.title, track?.lyrics, showLyricsPreview]);

  const filteredPlaylists = useMemo(() => {
    const q = playlistSearch.trim().toLowerCase();
    if (!q) return playlists;
    return playlists.filter((p) => p.name.toLowerCase().includes(q));
  }, [playlists, playlistSearch]);

  if (!track) return null;

  const tempo = getTrackTempoProfile(track);
  const country = WORLD_TRACK_GEO_BY_ID[track.id]?.country;

  const currentIdx = queueTracks.findIndex((q) => q.id === track.id);
  const upcomingTracks =
    currentIdx >= 0
      ? queueTracks.slice(currentIdx + 1, currentIdx + 5)
      : queueTracks.filter((q) => q.id !== track.id).slice(0, 4);

  return (
    <motion.aside
      layout
      initial={{ width: 0, opacity: 0, marginLeft: 0 }}
      animate={{ width: 'auto', opacity: 1, marginLeft: 8 }}
      exit={{ width: 0, opacity: 0, marginLeft: 0 }}
      transition={{
        width: { type: 'spring', stiffness: 330, damping: 32, mass: 0.9 },
        marginLeft: { type: 'spring', stiffness: 330, damping: 32, mass: 0.9 },
        opacity: { duration: 0.2, ease: 'easeOut' },
        layout: { type: 'spring', stiffness: 330, damping: 32 },
      }}
      className="hidden lg:flex shrink-0 overflow-hidden"
    >
      <motion.div
        initial={{ x: 36, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 36, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 350, damping: 32 }}
        className="flex flex-col w-[300px] xl:w-[336px] h-full rounded-xl bg-[#121212] border border-white/[0.06] overflow-hidden"
      >
        {/* Top Panel Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2 min-w-0">
            <Music2 size={15} className="text-[#1DB954] shrink-0" />
            <span className="text-xs font-bold text-white truncate">{contextTitle}</span>
          </div>

        <div className="flex items-center gap-1 shrink-0 relative" ref={menuContainerRef}>
          <button
            type="button"
            onClick={() => {
              setMenuOpen((p) => !p);
              setPlaylistSubmenuOpen(false);
            }}
            aria-label="Mahnı seçimləri"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#B3B3B3] hover:text-white hover:bg-white/[0.08] cursor-pointer transition"
          >
            <MoreHorizontal size={17} />
          </button>

          <button
            type="button"
            onClick={onOpenFullscreen}
            aria-label="Tam ekran pleyer"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#B3B3B3] hover:text-white hover:bg-white/[0.08] cursor-pointer transition"
          >
            <Maximize2 size={15} />
          </button>

          <button
            type="button"
            onClick={onClosePanel}
            aria-label="Paneli bağla"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#B3B3B3] hover:text-white hover:bg-white/[0.08] cursor-pointer transition"
          >
            <X size={16} />
          </button>

          {/* Context Dropdown Menu (Inspired by Pro Desktop Reference) */}
          {menuOpen && (
            <div className="absolute right-0 top-10 z-50 w-60 rounded-xl bg-[#242424] border border-white/[0.12] shadow-[0_18px_48px_rgba(0,0,0,0.8)] p-1.5 text-xs text-white">
              {/* Submenu Flyout to Left */}
              {playlistSubmenuOpen && (
                <div className="absolute right-full top-0 mr-1.5 w-60 rounded-xl bg-[#242424] border border-white/[0.12] shadow-[0_18px_48px_rgba(0,0,0,0.85)] p-2 space-y-2">
                  <div className="relative">
                    <Search
                      size={13}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8E8E8E]"
                    />
                    <input
                      type="text"
                      value={playlistSearch}
                      onChange={(e) => setPlaylistSearch(e.target.value)}
                      placeholder="Pleylist axtar..."
                      className="w-full h-8 rounded-lg bg-[#181818] border border-white/10 focus:border-[#1DB954] focus:outline-none pl-8 pr-2 text-xs text-white placeholder-[#7C7C7C]"
                    />
                  </div>

                  {!creatingPlaylist ? (
                    <button
                      type="button"
                      onClick={() => setCreatingPlaylist(true)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.08] text-left font-medium text-[#1DB954] cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>Yeni pleylist yarat</span>
                    </button>
                  ) : (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const trimmed = newPlaylistName.trim();
                        if (!trimmed) return;
                        await onCreatePlaylistWithTrack(trimmed, track.id);
                        setCreatingPlaylist(false);
                        setNewPlaylistName('');
                        setMenuOpen(false);
                      }}
                      className="flex gap-1"
                    >
                      <input
                        type="text"
                        value={newPlaylistName}
                        onChange={(e) => setNewPlaylistName(e.target.value)}
                        placeholder="Ad..."
                        className="flex-1 min-w-0 h-8 rounded-lg bg-[#181818] border border-white/15 px-2 text-xs text-white"
                      />
                      <button
                        type="submit"
                        className="h-8 px-2.5 rounded-lg bg-[#1DB954] text-black font-semibold text-[11px] cursor-pointer"
                      >
                        Yarat
                      </button>
                    </form>
                  )}

                  <div className="max-h-48 overflow-y-auto space-y-0.5 border-t border-white/[0.08] pt-1">
                    {filteredPlaylists.map((pl) => {
                      const inPl = pl.trackIds.includes(track.id);
                      return (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => onTogglePlaylistMembership(pl, track.id)}
                          className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.08] text-left cursor-pointer"
                        >
                          <span className="truncate">{pl.name}</span>
                          {inPl && <Check size={14} className="text-[#1DB954] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setPlaylistSubmenuOpen((p) => !p)}
                onMouseEnter={() => setPlaylistSubmenuOpen(true)}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Plus size={15} className="text-[#B3B3B3]" />
                  <span>Pleylistə əlavə et</span>
                </span>
                <ChevronRight size={14} className="text-[#8E8E8E]" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleFavorite(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] cursor-pointer"
              >
                <Heart
                  size={15}
                  className={track.isFavorite ? 'fill-[#1DB954] text-[#1DB954]' : 'text-[#B3B3B3]'}
                />
                <span>{track.isFavorite ? 'Sevimlilərdən çıxar' : 'Sevimlilərə əlavə et'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onAddToQueue(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] cursor-pointer"
              >
                <ListPlus size={15} className="text-[#B3B3B3]" />
                <span>Növbəyə əlavə et</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleSmartShuffle();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] cursor-pointer"
              >
                <Wand2
                  size={15}
                  className={shuffleMode === 'smart' ? 'text-[#1DB954]' : 'text-[#B3B3B3]'}
                />
                <span>
                  {shuffleMode === 'smart'
                    ? 'Ağıllı Qarışdırmanı söndür'
                    : 'Ağıllı Qarışdırma aktiv et'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleOfflineCache(track);
                  setMenuOpen(false);
                }}
                disabled={isCachingNow}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] cursor-pointer"
              >
                {isCachedOffline ? (
                  <CheckCircle2 size={15} className="text-[#1DB954]" />
                ) : (
                  <Download size={15} className="text-[#B3B3B3]" />
                )}
                <span>{isCachedOffline ? 'Oflayn keşdən sil' : 'Oflayn saxla'}</span>
              </button>

              <div className="my-1 border-t border-white/[0.08]" />

              {onOpenLyricsModal && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenLyricsModal();
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] cursor-pointer"
                >
                  <Mic2 size={15} className="text-[#1DB954]" />
                  <span>Mahnı sözləri (AI / Metadata)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onOpenShare();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] cursor-pointer"
              >
                <Share2 size={15} className="text-[#B3B3B3]" />
                <span>Paylaş və Kart yarat</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Scrollable Panel Content */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden studio-scrollbar-subtle p-4 space-y-4">
        {/* Artwork */}
        <motion.button
          layout="position"
          type="button"
          onClick={onOpenFullscreen}
          className="w-full block text-left cursor-pointer group"
        >
          <CoverArt
            src={track.coverDataUrl}
            alt={track.title}
            className="w-full aspect-square rounded-xl shadow-[0_16px_40px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.08] group-hover:brightness-105 transition"
            iconSize={48}
          />
        </motion.button>

        {/* Track Metadata + Quick Share & Like */}
        <motion.div layout="position" className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-extrabold tracking-tight text-white truncate">
              {track.title}
            </h3>
            <p className="text-sm text-[#B3B3B3] truncate mt-0.5">{track.artist}</p>
            {(showBpmAndGenre || country) && (
              <p className="text-[11px] text-[#8E8E8E] font-mono-nums tabular-nums mt-1">
                {showBpmAndGenre ? `${GENRE_LABELS_AZ[tempo.genre]} · ${tempo.bpm} BPM` : ''}
                {showBpmAndGenre && country ? ' · ' : ''}
                {country || ''}
              </p>
            )}
          </div>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenShare}
              aria-label="Mahnını paylaş"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#B3B3B3] hover:text-white hover:bg-white/[0.08] cursor-pointer transition"
            >
              <Share2 size={17} />
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(track)}
              aria-label={track.isFavorite ? 'Sevimlilərdən çıxar' : 'Sevimlilərə əlavə et'}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#B3B3B3] hover:text-white hover:bg-white/[0.08] cursor-pointer transition"
            >
              <Heart
                size={18}
                className={track.isFavorite ? 'fill-[#1DB954] text-[#1DB954]' : ''}
              />
            </button>
          </div>
        </motion.div>

        {/* Compact Live Equalizer */}
        <motion.div layout>
          <LiveEqualizer
            track={track}
            isPlaying={isPlaying}
            currentTime={currentTime}
            eqPreset={eqPreset}
            onChangeEqPreset={onChangeEqPreset}
            getFrequencyData={getFrequencyData}
          />
        </motion.div>

        {/* Lyrics Preview Card (Inspired by Reference Screenshot) */}
        {showLyricsPreview && (
          <motion.div
            layout
            transition={{ layout: { type: 'spring', stiffness: 340, damping: 32 } }}
            className="rounded-xl bg-[#1C1C1C] border border-white/[0.06] p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Mic2 size={14} className="text-[#1DB954]" />
                <span className="text-xs font-bold text-white">Sözlər ön baxışı</span>
              </div>
              <div className="flex items-center gap-2">
                {lyricsLines && lyricsLines.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setLyricsExpanded((p) => !p)}
                    className="text-[11px] font-semibold text-[#B3B3B3] hover:text-white cursor-pointer"
                  >
                    {lyricsExpanded ? 'Qısalt' : 'Hamısı'}
                  </button>
                )}
                {onOpenLyricsModal && (
                  <button
                    type="button"
                    onClick={onOpenLyricsModal}
                    className="text-[11px] font-semibold text-[#1DB954] hover:underline cursor-pointer"
                  >
                    Modalı aç
                  </button>
                )}
              </div>
            </div>

            {lyricsLoading ? (
              <div className="flex items-center gap-2 py-3 text-xs text-[#8E8E8E]">
                <Loader2 size={14} className="animate-spin text-[#1DB954]" />
                <span>Mahnı sözləri axtarılır...</span>
              </div>
            ) : lyricsLines ? (
              <div
                className={`space-y-1.5 text-sm font-semibold leading-snug ${
                  lyricsExpanded ? 'max-h-72 overflow-y-auto pr-1' : ''
                }`}
              >
                {(lyricsExpanded ? lyricsLines : lyricsLines.slice(0, 6)).map((line, i) => (
                  <p
                    key={i}
                    className={i < 2 || lyricsExpanded ? 'text-white' : 'text-[#8E8E8E]'}
                  >
                    {line}
                  </p>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-[#8E8E8E] leading-relaxed">
                  Metadata-da sözlər yoxdur. AI ilə mahnı başlığına görə sözləri tapa bilərsiniz.
                </p>
                {onOpenLyricsModal && (
                  <button
                    type="button"
                    onClick={onOpenLyricsModal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1DB954]/15 hover:bg-[#1DB954]/25 border border-[#1DB954]/35 text-[11px] font-semibold text-[#1DB954] cursor-pointer transition"
                  >
                    <Mic2 size={12} />
                    <span>AI ilə Sözləri Tap</span>
                  </button>
                )}
              </div>
            )}
          </motion.div>
        )}

        {/* Artist / Album Info Card */}
        <motion.div
          layout
          className="rounded-xl bg-[#181818] border border-white/[0.06] p-3.5 space-y-1.5"
        >
          <span className="text-xs font-bold text-white">İfaçı və Albom</span>
          <p className="text-xs text-[#B3B3B3]">
            {track.artist}
            {track.album ? ` · ${track.album}` : ''}
          </p>
          {country && <p className="text-[11px] text-[#8E8E8E]">Mənşə: {country}</p>}
        </motion.div>

        {/* Upcoming Queue Preview */}
        {upcomingTracks.length > 0 && (
          <motion.div
            layout
            className="rounded-xl bg-[#181818] border border-white/[0.06] p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">Növbədə</span>
              <span className="text-[11px] font-mono-nums tabular-nums text-[#8E8E8E]">
                {queueTracks.length} trek
              </span>
            </div>
            <div className="space-y-1">
              {upcomingTracks.map((qt) => (
                <button
                  key={qt.id}
                  type="button"
                  onClick={() => onPlayQueueTrack(qt)}
                  className="group w-full flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-white/[0.06] text-left cursor-pointer transition"
                >
                  <div className="relative shrink-0">
                    <CoverArt src={qt.coverDataUrl} alt={qt.title} className="w-9 h-9 rounded" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 rounded flex items-center justify-center transition">
                      <Play size={13} className="fill-white text-white ml-0.5" />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white truncate">{qt.title}</p>
                    <p className="text-[11px] text-[#9A9A9A] truncate">{qt.artist}</p>
                  </div>
                  <span className="text-[10px] font-mono-nums tabular-nums text-[#727272] shrink-0">
                    {formatDuration(qt.duration)}
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </div>
      </motion.div>
    </motion.aside>
  );
};
