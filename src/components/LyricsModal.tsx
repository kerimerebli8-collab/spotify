import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  Database,
  Edit3,
  ExternalLink,
  Loader2,
  Mic2,
  Pause,
  Play,
  RefreshCw,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { WORLD_TRACK_GEO_BY_ID } from '../data/globalHitsCatalog';
import type { Track } from '../types';
import { CoverArt } from './CoverArt';

interface AiSource {
  title: string;
  uri: string;
}

interface LyricsModalProps {
  isOpen: boolean;
  track: Track | null;
  isPlayingThisTrack: boolean;
  onTogglePlayTrack: (track: Track) => void;
  onSaveLyricsToMetadata: (trackId: string, lyrics: string) => Promise<void>;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type LyricsOrigin = 'metadata' | 'ai' | 'none';
type FontScale = 'sm' | 'md' | 'lg';

export const LyricsModal: React.FC<LyricsModalProps> = ({
  isOpen,
  track,
  isPlayingThisTrack,
  onTogglePlayTrack,
  onSaveLyricsToMetadata,
  onClose,
  onNotify,
}) => {
  const [lyricsText, setLyricsText] = useState('');
  const [origin, setOrigin] = useState<LyricsOrigin>('none');
  const [sources, setSources] = useState<AiSource[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [draftLyrics, setDraftLyrics] = useState('');
  const [isSavingMeta, setIsSavingMeta] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fontScale, setFontScale] = useState<FontScale>('md');

  const [showCustomSearch, setShowCustomSearch] = useState(false);
  const [searchTitle, setSearchTitle] = useState('');
  const [searchArtist, setSearchArtist] = useState('');

  const fetchLyricsWithAi = useCallback(
    async (
      targetTrack: Track,
      options?: { titleOverride?: string; artistOverride?: string; forceRefresh?: boolean }
    ) => {
      setIsLoading(true);
      setErrorMsg(null);
      setSources([]);

      const country = WORLD_TRACK_GEO_BY_ID[targetTrack.id]?.country || '';
      const queryTitle = (options?.titleOverride ?? targetTrack.title).trim();
      const queryArtist = (options?.artistOverride ?? targetTrack.artist).trim();

      try {
        const resp = await fetch('/api/lyrics/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: queryTitle,
            artist: queryArtist,
            album: targetTrack.album || '',
            country,
            forceRefresh: Boolean(options?.forceRefresh),
          }),
        });

        const data = (await resp.json().catch(() => ({}))) as {
          found?: boolean;
          lyrics?: string | null;
          sources?: AiSource[];
          error?: string;
        };

        if (!resp.ok) {
          throw new Error(data.error || 'AI vasitəsilə sözlər tapıla bilmədi.');
        }

        setSources(Array.isArray(data.sources) ? data.sources : []);

        if (data.found && data.lyrics) {
          setLyricsText(data.lyrics);
          setOrigin('ai');
        } else {
          setLyricsText('');
          setOrigin('none');
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Mahnı sözləri alınarkən xəta baş verdi.';
        setErrorMsg(msg);
        setLyricsText('');
        setOrigin('none');
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // When opened or track changes: prioritize track metadata (`track.lyrics`), else query AI by title
  useEffect(() => {
    if (!isOpen || !track) return;

    setIsEditing(false);
    setErrorMsg(null);
    setCopied(false);
    setShowCustomSearch(false);
    setSearchTitle(track.title);
    setSearchArtist(track.artist);

    const metadataLyrics = track.lyrics?.trim();
    if (metadataLyrics) {
      setLyricsText(metadataLyrics);
      setOrigin('metadata');
      setSources([]);
      setIsLoading(false);
      return;
    }

    void fetchLyricsWithAi(track);
  }, [isOpen, track?.id, track?.lyrics, fetchLyricsWithAi]);

  if (!track) return null;

  const handleSaveToMetadata = async (textToSave: string) => {
    const trimmed = textToSave.trim();
    setIsSavingMeta(true);
    try {
      await onSaveLyricsToMetadata(track.id, trimmed);
      setLyricsText(trimmed);
      setOrigin(trimmed ? 'metadata' : 'none');
      setIsEditing(false);
      onNotify(
        trimmed
          ? 'Mahnı sözləri trek metadata-sına saxlanıldı'
          : 'Metadata-dakı sözlər təmizləndi'
      );
    } finally {
      setIsSavingMeta(false);
    }
  };

  const handleCopy = async () => {
    if (!lyricsText) return;
    try {
      await navigator.clipboard.writeText(lyricsText);
      setCopied(true);
      onNotify('Mahnı sözləri kopyalandı');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Kopyalama mümkün olmadı');
    }
  };

  const country = WORLD_TRACK_GEO_BY_ID[track.id]?.country;
  const fontClass =
    fontScale === 'sm'
      ? 'text-sm leading-relaxed'
      : fontScale === 'lg'
        ? 'text-lg sm:text-xl leading-loose'
        : 'text-base leading-relaxed';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="lyrics-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            initial={{ y: 36, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 36, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`${track.title} — Mahnı sözləri`}
            className="w-full sm:max-w-2xl h-[88vh] sm:h-auto sm:max-h-[86vh] bg-[#161616] border border-white/10 rounded-t-3xl sm:rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
          >
            {/* Ambient subtle header glow */}
            <div
              className="relative px-5 pt-5 pb-4 border-b border-white/[0.08] shrink-0"
              style={{
                background:
                  'linear-gradient(135deg, rgba(var(--mm-accent-rgb, 29, 185, 84), 0.16) 0%, rgba(22, 22, 22, 0.96) 65%)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="relative shrink-0">
                    <CoverArt
                      src={track.coverDataUrl}
                      alt={track.title}
                      className="w-14 h-14 rounded-xl shadow-lg ring-1 ring-white/15"
                      isPlaying={isPlayingThisTrack}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {origin === 'metadata' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#1DB954]/20 text-[#1DB954] border border-[#1DB954]/35">
                          <Database size={10} />
                          <span>Metadata-dan</span>
                        </span>
                      )}
                      {origin === 'ai' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                          <Sparkles size={10} />
                          <span>AI ilə tapıldı</span>
                        </span>
                      )}
                      {country && (
                        <span className="text-[11px] text-[#9A9A9A]">{country}</span>
                      )}
                    </div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-white truncate mt-1">
                      {track.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#B3B3B3] truncate">
                      {track.artist}
                      {track.album ? ` · ${track.album}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onTogglePlayTrack(track)}
                    aria-label={isPlayingThisTrack ? 'Dayandır' : 'Oxut'}
                    className="w-10 h-10 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black flex items-center justify-center shadow-md cursor-pointer transition"
                  >
                    {isPlayingThisTrack ? (
                      <Pause size={17} className="fill-black" />
                    ) : (
                      <Play size={17} className="fill-black ml-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Bağla"
                    className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[#D4D4D4] hover:text-white flex items-center justify-center cursor-pointer transition"
                  >
                    <X size={19} />
                  </button>
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 mt-3.5 pt-3 border-t border-white/[0.06]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowCustomSearch((p) => !p)}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      showCustomSearch
                        ? 'bg-[#1DB954] text-black'
                        : 'bg-[#222222] hover:bg-[#2C2C2C] text-white'
                    }`}
                  >
                    <Sparkles size={13} />
                    <span>AI ilə axtar</span>
                  </button>

                  {!isEditing ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftLyrics(lyricsText);
                        setIsEditing(true);
                      }}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#222222] hover:bg-[#2C2C2C] text-xs font-semibold text-white transition cursor-pointer"
                    >
                      <Edit3 size={13} />
                      <span>{lyricsText ? 'Redaktə et' : 'Əl ilə yaz'}</span>
                    </button>
                  ) : null}

                  {lyricsText && !isEditing && (
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#222222] hover:bg-[#2C2C2C] text-xs font-semibold text-white transition cursor-pointer"
                    >
                      {copied ? (
                        <Check size={13} className="text-[#1DB954]" />
                      ) : (
                        <Copy size={13} />
                      )}
                      <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
                    </button>
                  )}

                  {origin === 'ai' && lyricsText && !isEditing && (
                    <button
                      type="button"
                      disabled={isSavingMeta}
                      onClick={() => void handleSaveToMetadata(lyricsText)}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#1DB954]/20 hover:bg-[#1DB954]/30 border border-[#1DB954]/40 text-xs font-semibold text-[#1DB954] transition cursor-pointer disabled:opacity-60"
                    >
                      {isSavingMeta ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Save size={13} />
                      )}
                      <span>Metadata-ya saxla</span>
                    </button>
                  )}
                </div>

                {/* Font Size Switcher */}
                <div className="flex items-center gap-1 bg-[#111111] rounded-lg p-0.5 border border-white/[0.06]">
                  {(
                    [
                      { id: 'sm', label: 'A-' },
                      { id: 'md', label: 'A' },
                      { id: 'lg', label: 'A+' },
                    ] as Array<{ id: FontScale; label: string }>
                  ).map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => setFontScale(sz.id)}
                      className={`h-7 px-2.5 rounded-md text-[11px] font-bold transition cursor-pointer ${
                        fontScale === sz.id
                          ? 'bg-[#262626] text-[#1DB954]'
                          : 'text-[#8E8E8E] hover:text-white'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Custom Title/Artist AI Query Form */}
              {showCustomSearch && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!searchTitle.trim()) return;
                    setIsEditing(false);
                    void fetchLyricsWithAi(track, {
                      titleOverride: searchTitle.trim(),
                      artistOverride: searchArtist.trim(),
                      forceRefresh: true,
                    });
                  }}
                  className="mt-3 pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-12 gap-2"
                >
                  <input
                    type="text"
                    value={searchTitle}
                    onChange={(e) => setSearchTitle(e.target.value)}
                    placeholder="Mahnı başlığı..."
                    className="sm:col-span-5 h-9 rounded-lg bg-[#121212] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3 text-xs text-white"
                    required
                  />
                  <input
                    type="text"
                    value={searchArtist}
                    onChange={(e) => setSearchArtist(e.target.value)}
                    placeholder="İfaçı (istəyə bağlı)..."
                    className="sm:col-span-4 h-9 rounded-lg bg-[#121212] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={isLoading || !searchTitle.trim()}
                    className="sm:col-span-3 h-9 rounded-lg bg-[#1DB954] hover:bg-[#1ED760] text-black font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isLoading ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <RefreshCw size={13} />
                    )}
                    <span>AI Tap</span>
                  </button>
                </form>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              {isEditing ? (
                <div className="space-y-3 h-full flex flex-col">
                  <p className="text-xs text-[#9A9A9A]">
                    Mahnı sözlərini birbaşa trek metadata-sına yazın və ya redaktə edin:
                  </p>
                  <textarea
                    value={draftLyrics}
                    onChange={(e) => setDraftLyrics(e.target.value)}
                    rows={12}
                    maxLength={20000}
                    placeholder="Mahnının sözlərini buraya daxil edin..."
                    className="w-full flex-1 min-h-[240px] rounded-xl bg-[#121212] border border-white/10 focus:border-[#1DB954] focus:outline-none p-4 text-sm text-white leading-relaxed resize-y"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="h-10 px-4 rounded-xl bg-[#242424] hover:bg-[#2E2E2E] text-xs font-semibold text-white cursor-pointer"
                    >
                      Ləğv et
                    </button>
                    <button
                      type="button"
                      disabled={isSavingMeta}
                      onClick={() => void handleSaveToMetadata(draftLyrics)}
                      className="h-10 px-5 rounded-xl bg-[#1DB954] hover:bg-[#1ED760] text-black font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isSavingMeta ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Save size={14} />
                      )}
                      <span>Metadata-ya Saxla</span>
                    </button>
                  </div>
                </div>
              ) : isLoading ? (
                <div className="py-14 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#1DB954]/15 border border-[#1DB954]/30 flex items-center justify-center text-[#1DB954]">
                    <Loader2 size={26} className="animate-spin" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-white">
                      AI mahnı sözlərini axtarır...
                    </p>
                    <p className="text-xs text-[#9A9A9A] max-w-sm">
                      Metadata-da sözlər tapılmadığı üçün &ldquo;{track.title}&rdquo; başlığına görə
                      sözlər AI vasitəsilə axtarılır.
                    </p>
                  </div>
                </div>
              ) : errorMsg ? (
                <div className="rounded-xl bg-red-500/10 border border-red-500/25 p-5 text-center space-y-3">
                  <p className="text-sm font-semibold text-red-200">{errorMsg}</p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void fetchLyricsWithAi(track, { forceRefresh: true })}
                      className="h-9 px-4 rounded-full bg-[#1DB954] text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw size={13} />
                      <span>Yenidən cəhd et</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftLyrics('');
                        setIsEditing(true);
                      }}
                      className="h-9 px-4 rounded-full bg-[#242424] text-white text-xs font-semibold cursor-pointer"
                    >
                      Əl ilə daxil et
                    </button>
                  </div>
                </div>
              ) : lyricsText ? (
                <div className="space-y-5">
                  <div
                    className={`whitespace-pre-line font-medium text-[#EFEFEF] tracking-wide ${fontClass}`}
                  >
                    {lyricsText}
                  </div>

                  {sources.length > 0 && (
                    <div className="pt-4 border-t border-white/[0.08] space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E8E8E]">
                        AI Mənbələri
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {sources.map((src) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#202020] hover:bg-[#2A2A2A] border border-white/[0.07] text-[11px] text-[#C7C7C7] hover:text-white transition"
                          >
                            <span className="truncate max-w-[200px]">{src.title}</span>
                            <ExternalLink size={11} className="shrink-0 text-[#1DB954]" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#202020] flex items-center justify-center text-[#9A9A9A] mx-auto">
                    <Mic2 size={22} />
                  </div>
                  <div className="space-y-1 max-w-sm mx-auto">
                    <p className="text-sm font-bold text-white">Mahnı sözləri tapılmadı</p>
                    <p className="text-xs text-[#9A9A9A]">
                      Bu mahnı instrumental ola bilər və ya başlığı dəqiqləşdirərək AI ilə yenidən
                      axtarış edə bilərsiniz.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowCustomSearch(true)}
                      className="h-9 px-4 rounded-full bg-[#1DB954] text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles size={13} />
                      <span>Başlığı Dəqiqləşdir</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftLyrics('');
                        setIsEditing(true);
                      }}
                      className="h-9 px-4 rounded-full bg-[#242424] text-white text-xs font-semibold cursor-pointer"
                    >
                      Sözləri əl ilə əlavə et
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
