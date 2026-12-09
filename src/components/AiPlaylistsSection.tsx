import React from 'react';
import {
  AlertCircle,
  Compass,
  Flame,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { AutoPlaylistType, Playlist, Track } from '../types';
import type { ListeningHabitInsights } from '../utils/aiPlaylistEngine';
import { GENRE_LABELS_AZ, type GenreCluster } from '../utils/tempoProfile';
import { CoverArt } from './CoverArt';

interface AiPlaylistsSectionProps {
  aiPlaylists: Playlist[];
  trackById: Map<string, Track>;
  insights: ListeningHabitInsights;
  isGenerating: boolean;
  errorMsg: string | null;
  lastSyncedLabel: string | null;
  onRefreshAiPlaylists: () => void;
  onOpenPlaylist: (playlistId: string) => void;
  onPlayPlaylist: (playlist: Playlist, tracks: Track[]) => void;
}

const STYLE_BY_AUTO_TYPE: Record<
  AutoPlaylistType,
  {
    badge: string;
    gradient: string;
    accentColor: string;
    Icon: React.FC<{ size?: number; className?: string }>;
  }
> = {
  weekly_discovery: {
    badge: 'HƏFTƏLİK AI KƏŞF',
    gradient: 'from-[#0F3D2E]/90 via-[#15241F] to-[#161616]',
    accentColor: '#1DB954',
    Icon: Compass,
  },
  frequently_played: {
    badge: 'TEZ-TEZ DİNLƏNİLƏN',
    gradient: 'from-[#2F1B4A]/90 via-[#1C1628] to-[#161616]',
    accentColor: '#C084FC',
    Icon: Flame,
  },
  taste_mix: {
    badge: 'ZÖVQ VƏ TEMP MİKSİ',
    gradient: 'from-[#17304A]/90 via-[#141E2B] to-[#161616]',
    accentColor: '#38BDF8',
    Icon: Wand2,
  },
};

export const AiPlaylistsSection: React.FC<AiPlaylistsSectionProps> = ({
  aiPlaylists,
  trackById,
  insights,
  isGenerating,
  errorMsg,
  lastSyncedLabel,
  onRefreshAiPlaylists,
  onOpenPlaylist,
  onPlayPlaylist,
}) => {
  const genreLabel =
    GENRE_LABELS_AZ[insights.dominantGenre as GenreCluster] || insights.dominantGenre;

  return (
    <section className="space-y-3.5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-[#1DB954] shrink-0" />
            <h2 className="text-lg font-bold tracking-tight text-white truncate">
              Sənin Üçün AI Pleylistlər
            </h2>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#1DB954]/15 text-[#1DB954] border border-[#1DB954]/30">
              Avtomatik
            </span>
          </div>
          <p className="text-xs text-[#9A9A9A] mt-0.5">
            Dinləmə vərdişlərinizə görə ({genreLabel} · ~{insights.averageBpm} BPM ·{' '}
            {insights.dominantCountry})
            {lastSyncedLabel ? ` · Son yenilənmə: ${lastSyncedLabel}` : ''}
          </p>
        </div>

        <button
          type="button"
          disabled={isGenerating}
          onClick={onRefreshAiPlaylists}
          className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-full bg-[#1DB954]/15 hover:bg-[#1DB954]/25 border border-[#1DB954]/35 text-xs font-semibold text-[#1DB954] transition cursor-pointer disabled:opacity-60 shrink-0"
        >
          {isGenerating ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <RefreshCw size={14} />
          )}
          <span>{isGenerating ? 'AI Analiz Edir...' : 'AI ilə Yenilə'}</span>
        </button>
      </div>

      {/* Error alert if Gemini call fails */}
      {errorMsg && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-red-200">
          <div className="flex items-center gap-2">
            <AlertCircle size={15} className="text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={onRefreshAiPlaylists}
            className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-white font-semibold cursor-pointer self-start sm:self-auto"
          >
            Yenidən cəhd et
          </button>
        </div>
      )}

      {/* Loading skeleton when generating for the first time */}
      {aiPlaylists.length === 0 && isGenerating && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-[#181818] border border-white/[0.06] p-4 space-y-3 animate-pulse"
            >
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-xl bg-white/[0.08]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-24 rounded bg-white/[0.08]" />
                  <div className="h-4 w-36 rounded bg-white/[0.12]" />
                </div>
              </div>
              <div className="h-3 w-full rounded bg-white/[0.06]" />
            </div>
          ))}
        </div>
      )}

      {/* Empty prompt if not yet generated and not loading */}
      {aiPlaylists.length === 0 && !isGenerating && !errorMsg && (
        <div className="rounded-2xl bg-[#181818] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-bold text-white">
              Həftəlik kəşflər və Tez-tez dinlədikləriniz hazırdır
            </p>
            <p className="text-xs text-[#A7A7A7]">
              AI dinləmə tarixçənizə əsasən sizin üçün fərdi pleylistlər yaratsın.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshAiPlaylists}
            className="min-h-[40px] px-5 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black font-bold text-xs cursor-pointer shrink-0"
          >
            AI Pleylistləri Yarat
          </button>
        </div>
      )}

      {/* AI Playlists Grid */}
      {aiPlaylists.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {aiPlaylists.map((pl) => {
            const autoType: AutoPlaylistType =
              pl.autoType ||
              (pl.id === 'pl_ai_frequently_played'
                ? 'frequently_played'
                : pl.id === 'pl_ai_taste_mix'
                  ? 'taste_mix'
                  : 'weekly_discovery');
            const theme = STYLE_BY_AUTO_TYPE[autoType];
            const Icon = theme.Icon;
            const plTracks = pl.trackIds
              .map((id) => trackById.get(id))
              .filter((t): t is Track => Boolean(t));

            return (
              <div
                key={pl.id}
                className={`group relative rounded-2xl bg-gradient-to-br ${theme.gradient} border border-white/[0.09] hover:border-white/20 p-4 transition duration-200 flex flex-col justify-between gap-3 shadow-[0_12px_34px_rgba(0,0,0,0.35)]`}
              >
                <button
                  type="button"
                  onClick={() => onOpenPlaylist(pl.id)}
                  className="w-full text-left cursor-pointer space-y-3"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="relative shrink-0">
                      <CoverArt
                        src={pl.coverDataUrl}
                        alt={pl.name}
                        className="w-16 h-16 sm:w-18 sm:h-18 rounded-xl shadow-xl ring-1 ring-white/15"
                        iconSize={24}
                      />
                      <span
                        className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#121212] border border-white/15 flex items-center justify-center shadow"
                        style={{ color: theme.accentColor }}
                      >
                        <Icon size={12} />
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 pr-8">
                      <p
                        className="text-[10px] font-bold uppercase tracking-[0.14em]"
                        style={{ color: theme.accentColor }}
                      >
                        {theme.badge}
                      </p>
                      <h3 className="text-sm sm:text-base font-extrabold text-white truncate mt-0.5">
                        {pl.name}
                      </h3>
                      <p className="text-[11px] text-[#9A9A9A] font-mono-nums tabular-nums mt-0.5">
                        {plTracks.length} mahnı · AI seçimi
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-[#D4D4D4] line-clamp-2 leading-relaxed">
                    {pl.description || 'Dinləmə vərdişlərinizə görə AI tərəfindən yeniləndi.'}
                  </p>
                </button>

                {plTracks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onPlayPlaylist(pl, plTracks)}
                    aria-label={`${pl.name} oxut`}
                    className="absolute right-3.5 top-3.5 w-10 h-10 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black flex items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.45)] md:opacity-0 md:group-hover:opacity-100 md:translate-y-1 md:group-hover:translate-y-0 transition cursor-pointer"
                  >
                    <Play size={16} className="fill-black ml-0.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
