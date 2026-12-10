import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ImagePlus, Link2, Loader2, Music2, Upload, X } from 'lucide-react';
import type { Playlist } from '../types';
import {
  ARTWORK_ASSETS,
  compressCoverImage,
  CURATED_COVER_LIST,
  formatBytes,
  formatDuration,
  parseAudioFilename,
  readAudioDuration,
} from '../utils/mediaUtils';
import { CoverArt } from './CoverArt';
import { fetchYouTubeTrackMetadata } from '../services/localMusicService';

interface UploadTrackModalProps {
  isOpen: boolean;
  playlists: Playlist[];
  onClose: () => void;
  onUpload: (payload: {
    file: File;
    title: string;
    artist: string;
    album: string;
    coverDataUrl: string;
    durationOverride: number;
    playlistId?: string;
  }) => Promise<void>;
  onAddYouTubeLink: (payload: {
    youtubeUrl: string;
    title?: string;
    artist?: string;
    coverDataUrl?: string;
    playlistId?: string;
  }) => Promise<void>;
}

export const UploadTrackModal: React.FC<UploadTrackModalProps> = ({
  isOpen,
  playlists,
  onClose,
  onUpload,
  onAddYouTubeLink,
}) => {
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<'file' | 'youtube'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [coverDataUrl, setCoverDataUrl] = useState<string>(ARTWORK_ASSETS.mySongs);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [isResolvingYouTube, setIsResolvingYouTube] = useState(false);
  const [playlistId, setPlaylistId] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setSelectedFile(null);
    setDuration(0);
    setTitle('');
    setArtist('');
    setAlbum('');
    setCoverDataUrl(ARTWORK_ASSETS.mySongs);
    setYoutubeUrl('');
    setIsResolvingYouTube(false);
    setPlaylistId('');
    setError(null);
  };

  useEffect(() => {
    if (mode !== 'youtube' || !youtubeUrl.trim()) {
      setIsResolvingYouTube(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const url = new URL(youtubeUrl.trim());
        const host = url.hostname.replace(/^www\./, '');
        const videoId =
          host === 'youtu.be'
            ? url.pathname.slice(1).split('/')[0]
            : url.searchParams.get('v') ||
              url.pathname.match(/\/(?:shorts|embed)\/([^/?]+)/)?.[1];
        if (!videoId || !/^[\w-]{6,20}$/.test(videoId)) return;

        setIsResolvingYouTube(true);
        const metadata = await fetchYouTubeTrackMetadata(videoId, youtubeUrl.trim());
        if (cancelled || !metadata) return;
        setTitle(metadata.title);
        setArtist(metadata.artist);
        setCoverDataUrl(metadata.coverUrl);
      } catch {
        // Keep the link usable even if metadata lookup is unavailable.
      } finally {
        if (!cancelled) setIsResolvingYouTube(false);
      }
    }, 650);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mode, youtubeUrl]);

  const handleClose = () => {
    if (isSaving) return;
    resetForm();
    onClose();
  };

  const handleAudioFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const parsed = parseAudioFilename(file.name);
    setSelectedFile(file);
    setTitle(parsed.title);
    setArtist(parsed.artist);
    setAlbum('Şəxsi Kolleksiya');
    const dur = await readAudioDuration(file);
    setDuration(dur);
  };

  const handleCoverSelected = async (file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressCoverImage(file);
      setCoverDataUrl(compressed);
    } catch {
      setError('Üz qabığı şəkli oxuna bilmədi.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'youtube') {
      if (!youtubeUrl.trim()) {
        setError('Zəhmət olmasa YouTube linkini daxil edin.');
        return;
      }
      setIsSaving(true);
      try {
        await onAddYouTubeLink({
          youtubeUrl: youtubeUrl.trim(),
          title: title.trim() || undefined,
          artist: artist.trim() || undefined,
          coverDataUrl: coverDataUrl || undefined,
          playlistId: playlistId || undefined,
        });
        resetForm();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'YouTube mahnısı əlavə edilə bilmədi.');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    if (!selectedFile) {
      setError('Zəhmət olmasa əvvəlcə audio fayl seçin.');
      return;
    }
    if (!title.trim() || !artist.trim()) {
      setError('Mahnı adı və ifaçı adı tələb olunur.');
      return;
    }

    setIsSaving(true);
    try {
      await onUpload({
        file: selectedFile,
        title: title.trim(),
        artist: artist.trim(),
        album: album.trim() || 'Şəxsi Kolleksiya',
        coverDataUrl,
        durationOverride: duration,
        playlistId: playlistId || undefined,
      });
      resetForm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yükləmə zamanı xəta baş verdi.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full sm:max-w-lg bg-[#181818] border border-white/10 rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-white">
                  Mahnı Əlavə Et
                </h2>
                <p className="text-xs text-[#B3B3B3] mt-0.5">
                  Cihazınızdan fayl yükləyin və ya YouTube linki daxil edin
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Bağla"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#242424]">
              <button
                type="button"
                onClick={() => {
                  setMode('file');
                  setError(null);
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                  mode === 'file' ? 'bg-[#1DB954] text-black' : 'text-[#B3B3B3] hover:text-white'
                }`}
              >
                <Upload size={15} />
                <span>Audio Fayl</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('youtube');
                  setError(null);
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                  mode === 'youtube' ? 'bg-[#1DB954] text-black' : 'text-[#B3B3B3] hover:text-white'
                }`}
              >
                <Link2 size={15} />
                <span>YouTube Linki</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'file' ? (
                <>
                  <input
                    ref={audioInputRef}
                    type="file"
                    accept="audio/*,.mp3,.wav,.m4a,.flac,.ogg,.aac"
                    className="hidden"
                    onChange={(e) => void handleAudioFileSelected(e.target.files?.[0])}
                  />

                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    className="w-full rounded-xl border border-dashed border-white/20 hover:border-[#1DB954] bg-[#202020] hover:bg-[#242424] p-4 flex items-center gap-3.5 text-left transition cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-lg bg-[#1DB954]/15 text-[#1DB954] flex items-center justify-center shrink-0">
                      {selectedFile ? <Music2 size={22} /> : <Upload size={22} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      {selectedFile ? (
                        <>
                          <p className="text-sm font-medium text-white truncate">
                            {selectedFile.name}
                          </p>
                          <p className="text-xs text-[#B3B3B3] font-mono-nums tabular-nums mt-0.5">
                            {formatBytes(selectedFile.size)}
                            {duration > 0 ? ` · ${formatDuration(duration)}` : ''}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-medium text-white">Audio fayl seçin</p>
                          <p className="text-xs text-[#B3B3B3] mt-0.5">
                            MP3, WAV, M4A, FLAC və ya OGG
                          </p>
                        </>
                      )}
                    </div>
                  </button>

                  {/* Cover Artwork Picker */}
                  <div className="flex items-center gap-4">
                    <CoverArt
                      src={coverDataUrl}
                      alt="Seçilmiş üz qabığı"
                      className="w-20 h-20 rounded-lg border border-white/10"
                    />
                    <div className="flex-1 space-y-2">
                      <input
                        ref={coverInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handleCoverSelected(e.target.files?.[0])}
                      />
                      <button
                        type="button"
                        onClick={() => coverInputRef.current?.click()}
                        className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] text-xs font-medium text-white transition cursor-pointer"
                      >
                        <ImagePlus size={15} />
                        <span>Üz qabığı yüklə</span>
                      </button>

                      <div className="flex items-center gap-2">
                        {CURATED_COVER_LIST.map((preset, idx) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setCoverDataUrl(preset)}
                            aria-label={`Hazır üz qabığı ${idx + 1}`}
                            className={`w-8 h-8 rounded overflow-hidden border-2 transition cursor-pointer ${
                              coverDataUrl === preset
                                ? 'border-[#1DB954]'
                                : 'border-transparent opacity-70 hover:opacity-100'
                            }`}
                          >
                            <img
                              src={preset}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-[#B3B3B3] mb-1">
                    YouTube URL
                  </label>
                  <input
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://youtu.be/..."
                    className="w-full min-h-[44px] rounded-lg bg-[#242424] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3.5 text-sm text-white placeholder-[#727272]"
                    required
                  />
                  {(isResolvingYouTube || coverDataUrl !== ARTWORK_ASSETS.mySongs) && (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-white/10 bg-[#202020] p-2.5">
                      <CoverArt
                        src={coverDataUrl}
                        alt="YouTube üz qabığı"
                        className="w-14 h-14 rounded-lg border border-white/10 shrink-0"
                      />
                      <div className="min-w-0">
                        {isResolvingYouTube ? (
                          <p className="text-xs text-[#B3B3B3] flex items-center gap-1.5">
                            <Loader2 size={13} className="animate-spin text-[#1DB954]" />
                            Mənbədən məlumat oxunur...
                          </p>
                        ) : (
                          <>
                            <p className="text-sm font-semibold text-white truncate">{title || 'YouTube Mahnısı'}</p>
                            <p className="text-xs text-[#B3B3B3] truncate">{artist || 'YouTube'}</p>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                  <p className="text-[11px] text-[#8C8C8C] mt-1.5">
                    Mahnı adı, ifaçı və albom şəkli avtomatik çıxarılacaq (istəsəniz aşağıda
                    dəyişə bilərsiniz).
                  </p>
                </div>
              )}

              {/* Metadata Inputs */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#B3B3B3] mb-1">
                    Mahnı adı {mode === 'youtube' ? '(istəyə bağlı)' : ''}
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={140}
                    placeholder={mode === 'youtube' ? 'Avtomatik oxunacaq' : 'Məs: Gecə Sahili'}
                    className="w-full min-h-[44px] rounded-lg bg-[#242424] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3.5 text-sm text-white placeholder-[#727272]"
                    required={mode === 'file'}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#B3B3B3] mb-1">
                      İfaçı {mode === 'youtube' ? '(istəyə bağlı)' : ''}
                    </label>
                    <input
                      type="text"
                      value={artist}
                      onChange={(e) => setArtist(e.target.value)}
                      maxLength={140}
                      placeholder={mode === 'youtube' ? 'Avtomatik oxunacaq' : 'Məs: Şəxsi İfaçı'}
                      className="w-full min-h-[44px] rounded-lg bg-[#242424] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3.5 text-sm text-white placeholder-[#727272]"
                      required={mode === 'file'}
                    />
                  </div>
                  {mode === 'file' && (
                    <div>
                      <label className="block text-xs font-medium text-[#B3B3B3] mb-1">
                        Albom (istəyə bağlı)
                      </label>
                      <input
                        type="text"
                        value={album}
                        onChange={(e) => setAlbum(e.target.value)}
                        maxLength={140}
                        placeholder="Şəxsi Kolleksiya"
                        className="w-full min-h-[44px] rounded-lg bg-[#242424] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3.5 text-sm text-white placeholder-[#727272]"
                      />
                    </div>
                  )}
                </div>

                {playlists.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-[#B3B3B3] mb-1">
                      Pleylistə əlavə et (istəyə bağlı)
                    </label>
                    <select
                      value={playlistId}
                      onChange={(e) => setPlaylistId(e.target.value)}
                      className="w-full min-h-[44px] rounded-lg bg-[#242424] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3 text-sm text-white"
                    >
                      <option value="">Yalnız Mənim Mahnılarım</option>
                      {playlists.map((pl) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {error && (
                <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[44px] px-5 rounded-full text-sm font-medium text-[#B3B3B3] hover:text-white cursor-pointer"
                >
                  Ləğv et
                </button>
                <button
                  type="submit"
                  disabled={isSaving || (mode === 'file' ? !selectedFile : !youtubeUrl.trim())}
                  className="min-h-[44px] px-6 rounded-full bg-[#1DB954] hover:bg-[#1ED760] disabled:opacity-50 text-black font-semibold text-sm flex items-center gap-2 transition cursor-pointer"
                >
                  {isSaving && <Loader2 size={16} className="animate-spin" />}
                  <span>{isSaving ? 'Əlavə edilir...' : 'Kitabxanaya əlavə et'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
