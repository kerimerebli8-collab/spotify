import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Download,
  Edit3,
  Heart,
  ImagePlus,
  ListPlus,
  Loader2,
  Mic2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Playlist, Track } from '../types';
import { compressCoverImage } from '../utils/mediaUtils';
import { CoverArt } from './CoverArt';

interface TrackActionsSheetProps {
  track: Track | null;
  playlists: Playlist[];
  isCachedOffline: boolean;
  isCachingNow: boolean;
  onClose: () => void;
  onToggleFavorite: (track: Track) => void;
  onTogglePlaylistMembership: (playlist: Playlist, trackId: string) => void;
  onCreatePlaylistWithTrack: (name: string, trackId: string) => Promise<void>;
  onToggleOfflineCache: (track: Track) => void;
  onOpenLyrics: (track: Track) => void;
  onUpdateMetadata: (
    trackId: string,
    updates: {
      title: string;
      artist: string;
      album?: string;
      coverDataUrl?: string;
      lyrics?: string;
    }
  ) => Promise<void>;
  onDeleteTrack: (track: Track) => Promise<void>;
}

export const TrackActionsSheet: React.FC<TrackActionsSheetProps> = ({
  track,
  playlists,
  isCachedOffline,
  isCachingNow,
  onClose,
  onToggleFavorite,
  onTogglePlaylistMembership,
  onCreatePlaylistWithTrack,
  onToggleOfflineCache,
  onOpenLyrics,
  onUpdateMetadata,
  onDeleteTrack,
}) => {
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'menu' | 'playlists' | 'edit'>('menu');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editArtist, setEditArtist] = useState('');
  const [editAlbum, setEditAlbum] = useState('');
  const [editLyrics, setEditLyrics] = useState('');
  const [editCover, setEditCover] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!track) return null;

  const openEditMode = () => {
    setEditTitle(track.title);
    setEditArtist(track.artist);
    setEditAlbum(track.album || '');
    setEditLyrics(track.lyrics || '');
    setEditCover(track.coverDataUrl);
    setMode('edit');
  };

  const handleClose = () => {
    setMode('menu');
    setConfirmDelete(false);
    setNewPlaylistName('');
    onClose();
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim() || !editArtist.trim()) return;
    setIsSubmitting(true);
    try {
      await onUpdateMetadata(track.id, {
        title: editTitle.trim(),
        artist: editArtist.trim(),
        album: editAlbum.trim(),
        coverDataUrl: editCover,
        lyrics: editLyrics.trim(),
      });
      handleClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateQuickPlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    setIsSubmitting(true);
    try {
      await onCreatePlaylistWithTrack(newPlaylistName.trim(), track.id);
      setNewPlaylistName('');
      handleClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleClose}
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      >
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-md bg-[#181818] border border-white/10 rounded-t-3xl sm:rounded-2xl p-5 space-y-4 max-h-[85vh] overflow-y-auto"
        >
          {/* Header Track Preview */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              <CoverArt src={track.coverDataUrl} alt={track.title} className="w-12 h-12 rounded-md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{track.title}</p>
                <p className="text-xs text-[#B3B3B3] truncate">{track.artist}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Bağla"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#B3B3B3] hover:text-white cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          {mode === 'menu' && (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  onToggleFavorite(track);
                  handleClose();
                }}
                className="w-full min-h-[48px] px-3 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white hover:bg-[#242424] transition cursor-pointer"
              >
                <Heart
                  size={20}
                  className={track.isFavorite ? 'fill-[#1DB954] text-[#1DB954]' : 'text-[#B3B3B3]'}
                />
                <span>
                  {track.isFavorite ? 'Sevimlilərdən çıxar' : 'Sevimlilərə əlavə et'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMode('playlists')}
                className="w-full min-h-[48px] px-3 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white hover:bg-[#242424] transition cursor-pointer"
              >
                <ListPlus size={20} className="text-[#B3B3B3]" />
                <span>Pleylistə əlavə et</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleOfflineCache(track);
                  handleClose();
                }}
                disabled={isCachingNow}
                className="w-full min-h-[48px] px-3 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white hover:bg-[#242424] transition cursor-pointer disabled:opacity-60"
              >
                {isCachingNow ? (
                  <Loader2 size={20} className="animate-spin text-[#1DB954]" />
                ) : isCachedOffline ? (
                  <CheckCircle2 size={20} className="text-[#1DB954]" />
                ) : (
                  <Download size={20} className="text-[#B3B3B3]" />
                )}
                <span>
                  {isCachingNow
                    ? 'Oflayn keşə yüklənir...'
                    : isCachedOffline
                      ? 'Oflayn keşdən sil'
                      : 'Oflayn dinləmə üçün saxla'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = track;
                  handleClose();
                  onOpenLyrics(target);
                }}
                className="w-full min-h-[48px] px-3 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white hover:bg-[#242424] transition cursor-pointer"
              >
                <Mic2 size={20} className="text-[#1DB954]" />
                <span>Mahnı sözləri (Metadata / AI)</span>
              </button>

              <button
                type="button"
                onClick={openEditMode}
                className="w-full min-h-[48px] px-3 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white hover:bg-[#242424] transition cursor-pointer"
              >
                <Edit3 size={20} className="text-[#B3B3B3]" />
                <span>Mahnı məlumatını redaktə et</span>
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full min-h-[48px] px-3 rounded-xl flex items-center gap-3.5 text-sm font-medium text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                >
                  <Trash2 size={20} />
                  <span>Kitabxanadan sil</span>
                </button>
              ) : (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 space-y-2.5">
                  <p className="text-xs text-red-200">
                    Bu mahnı bütün cihazlardan və pleylistlərdən silinəcək. Davam edilsin?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="flex-1 min-h-[40px] rounded-lg bg-[#242424] text-xs font-medium text-white cursor-pointer"
                    >
                      Ləğv et
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={async () => {
                        setIsSubmitting(true);
                        try {
                          await onDeleteTrack(track);
                          handleClose();
                        } finally {
                          setIsSubmitting(false);
                        }
                      }}
                      className="flex-1 min-h-[40px] rounded-lg bg-red-500 hover:bg-red-600 text-xs font-semibold text-white cursor-pointer"
                    >
                      Sil
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {mode === 'playlists' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Pleylist seçin</h3>
                <button
                  type="button"
                  onClick={() => setMode('menu')}
                  className="text-xs text-[#B3B3B3] hover:text-white cursor-pointer"
                >
                  Geri
                </button>
              </div>

              <div className="space-y-1 max-h-56 overflow-y-auto">
                {playlists.map((pl) => {
                  const inPlaylist = pl.trackIds.includes(track.id);
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => onTogglePlaylistMembership(pl, track.id)}
                      className="w-full min-h-[48px] px-3 rounded-xl flex items-center justify-between gap-3 hover:bg-[#242424] transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CoverArt
                          src={pl.coverDataUrl}
                          alt={pl.name}
                          className="w-10 h-10 rounded"
                        />
                        <div className="min-w-0 text-left">
                          <p className="text-sm font-medium text-white truncate">{pl.name}</p>
                          <p className="text-xs text-[#B3B3B3] font-mono-nums tabular-nums">
                            {pl.trackIds.length} mahnı
                          </p>
                        </div>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                          inPlaylist
                            ? 'bg-[#1DB954] border-[#1DB954] text-black'
                            : 'border-white/30 text-transparent'
                        }`}
                      >
                        <Check size={14} strokeWidth={3} />
                      </span>
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleCreateQuickPlaylist} className="flex items-center gap-2 pt-2">
                <input
                  type="text"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  maxLength={100}
                  placeholder="Yeni pleylist adı..."
                  className="flex-1 min-h-[44px] rounded-lg bg-[#242424] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3 text-sm text-white placeholder-[#727272]"
                />
                <button
                  type="submit"
                  disabled={isSubmitting || !newPlaylistName.trim()}
                  className="min-h-[44px] px-4 rounded-lg bg-[#1DB954] text-black font-semibold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Plus size={16} />
                  <span>Yarat</span>
                </button>
              </form>
            </div>
          )}

          {mode === 'edit' && (
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Məlumatı redaktə et</h3>
                <button
                  type="button"
                  onClick={() => setMode('menu')}
                  className="text-xs text-[#B3B3B3] hover:text-white cursor-pointer"
                >
                  Geri
                </button>
              </div>

              <div className="flex items-center gap-3">
                <CoverArt src={editCover} alt={editTitle} className="w-16 h-16 rounded-lg" />
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const compressed = await compressCoverImage(f);
                      setEditCover(compressed);
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="min-h-[40px] px-3.5 rounded-lg bg-[#242424] hover:bg-[#2C2C2C] text-xs font-medium text-white flex items-center gap-2 cursor-pointer"
                >
                  <ImagePlus size={15} />
                  <span>Şəkli dəyiş</span>
                </button>
              </div>

              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                maxLength={140}
                placeholder="Mahnı adı"
                className="w-full min-h-[44px] rounded-lg bg-[#242424] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3 text-sm text-white"
                required
              />
              <input
                type="text"
                value={editArtist}
                onChange={(e) => setEditArtist(e.target.value)}
                maxLength={140}
                placeholder="İfaçı"
                className="w-full min-h-[44px] rounded-lg bg-[#242424] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3 text-sm text-white"
                required
              />
              <input
                type="text"
                value={editAlbum}
                onChange={(e) => setEditAlbum(e.target.value)}
                maxLength={140}
                placeholder="Albom"
                className="w-full min-h-[44px] rounded-lg bg-[#242424] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3 text-sm text-white"
              />
              <textarea
                value={editLyrics}
                onChange={(e) => setEditLyrics(e.target.value)}
                rows={4}
                maxLength={20000}
                placeholder="Mahnı sözləri (istəyə bağlı — metadata-da saxlanılır)"
                className="w-full rounded-lg bg-[#242424] border border-white/10 focus:border-[#1DB954] focus:outline-none p-3 text-xs text-white leading-relaxed resize-y"
              />

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[44px] rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black font-semibold text-sm cursor-pointer"
              >
                {isSubmitting ? 'Saxlanılır...' : 'Dəyişiklikləri saxla'}
              </button>
            </form>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
