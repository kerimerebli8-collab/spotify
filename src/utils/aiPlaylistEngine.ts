import { WORLD_TRACK_GEO_BY_ID } from '../data/globalHitsCatalog';
import type { AiCuratedPlaylistInput } from '../services/musicService';
import type { AutoPlaylistType, PlaybackEvent, Track, UserProfile } from '../types';
import { ARTWORK_ASSETS } from './mediaUtils';
import { getTrackTempoProfile } from './tempoProfile';

export interface CurateAiPlaylistsResponse {
  playlists: Array<{
    id: string;
    autoType: AutoPlaylistType;
    name: string;
    description: string;
    trackIds: string[];
  }>;
  model: string;
  cached?: boolean;
}

export interface ListeningHabitInsights {
  dominantGenre: string;
  dominantCountry: string;
  averageBpm: number;
  recentPlaysCount: number;
  favoriteCount: number;
}

export function analyzeListeningHabits(
  tracks: Track[],
  playbackHistory: PlaybackEvent[],
  profile: UserProfile | null
): {
  insights: ListeningHabitInsights;
  habitSummary: Record<string, unknown>;
  habitHash: string;
  compactCatalog: Array<{
    id: string;
    title: string;
    artist: string;
    genre: string;
    bpm: number;
    country: string;
    playCount: number;
    isFavorite: boolean;
  }>;
} {
  const trackById = new Map(tracks.map((t) => [t.id, t]));
  const artistScores = new Map<string, number>();
  const genreScores = new Map<string, number>();
  const countryScores = new Map<string, number>();
  let bpmSum = 0;
  let bpmWeight = 0;

  for (const t of tracks) {
    const tempo = getTrackTempoProfile(t);
    const country = WORLD_TRACK_GEO_BY_ID[t.id]?.country || 'Qlobal';
    const weight = (t.playCount || 0) * 2 + (t.isFavorite ? 4 : 0);
    if (weight > 0) {
      artistScores.set(t.artist, (artistScores.get(t.artist) || 0) + weight);
      genreScores.set(tempo.genre, (genreScores.get(tempo.genre) || 0) + weight);
      countryScores.set(country, (countryScores.get(country) || 0) + weight);
      bpmSum += tempo.bpm * weight;
      bpmWeight += weight;
    }
  }

  for (const ev of playbackHistory.slice(0, 60)) {
    const tr = trackById.get(ev.trackId);
    const w = Math.max(1, Math.round((ev.listenedSeconds || 30) / 30));
    artistScores.set(ev.artist, (artistScores.get(ev.artist) || 0) + w);
    if (tr) {
      const tempo = getTrackTempoProfile(tr);
      const country = WORLD_TRACK_GEO_BY_ID[tr.id]?.country || 'Qlobal';
      genreScores.set(tempo.genre, (genreScores.get(tempo.genre) || 0) + w);
      countryScores.set(country, (countryScores.get(country) || 0) + w);
      bpmSum += tempo.bpm * w;
      bpmWeight += w;
    }
  }

  const topArtists = Array.from(artistScores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, score]) => ({ name, score }));
  const topGenres = Array.from(genreScores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([genre, score]) => ({ genre, score }));
  const topCountries = Array.from(countryScores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([country, score]) => ({ country, score }));

  const averageBpm = bpmWeight > 0 ? Math.round(bpmSum / bpmWeight) : 112;
  const now = new Date();
  const weekBucket = `${now.getFullYear()}-W${Math.ceil(
    ((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7
  )}`;

  const topPlayed = [...tracks]
    .filter((t) => t.playCount > 0 || t.isFavorite)
    .sort((a, b) => (b.playCount || 0) - (a.playCount || 0))
    .slice(0, 20)
    .map((t) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      playCount: t.playCount,
      isFavorite: t.isFavorite,
    }));

  // Prioritize played, favorited, uploaded, and varied regional catalog tracks up to 340 items
  const prioritized = [...tracks].sort((a, b) => {
    const scoreA = (a.playCount || 0) * 10 + (a.isFavorite ? 8 : 0) + (a.sourceType === 'upload' ? 5 : 0);
    const scoreB = (b.playCount || 0) * 10 + (b.isFavorite ? 8 : 0) + (b.sourceType === 'upload' ? 5 : 0);
    return scoreB - scoreA;
  });

  const compactCatalog = prioritized.slice(0, 340).map((t) => {
    const tempo = getTrackTempoProfile(t);
    return {
      id: t.id,
      title: t.title,
      artist: t.artist,
      genre: tempo.genre,
      bpm: tempo.bpm,
      country: WORLD_TRACK_GEO_BY_ID[t.id]?.country || 'Qlobal',
      playCount: t.playCount || 0,
      isFavorite: Boolean(t.isFavorite),
    };
  });

  const habitSummary = {
    totalPlays: profile?.totalPlays || tracks.reduce((s, t) => s + (t.playCount || 0), 0),
    totalListeningMinutes: Math.round((profile?.totalListeningSeconds || 0) / 60),
    localHour: now.getHours(),
    weekBucket,
    averageBpm,
    topArtists,
    topGenres,
    topCountries,
    topPlayed,
    recentEvents: playbackHistory.slice(0, 20).map((ev) => ({
      trackId: ev.trackId,
      title: ev.trackTitle,
      artist: ev.artist,
      listenedSeconds: ev.listenedSeconds,
      dayKey: ev.dayKey,
    })),
  };

  const habitHash = [
    weekBucket,
    tracks.length,
    playbackHistory.length,
    topPlayed.slice(0, 5).map((t) => `${t.id}:${t.playCount}`).join(','),
    topGenres[0]?.genre || 'all',
  ].join('|');

  return {
    insights: {
      dominantGenre: topGenres[0]?.genre || 'pop',
      dominantCountry: topCountries[0]?.country || 'Qlobal',
      averageBpm,
      recentPlaysCount: playbackHistory.length,
      favoriteCount: tracks.filter((t) => t.isFavorite).length,
    },
    habitSummary,
    habitHash,
    compactCatalog,
  };
}

export async function generateAiAutoPlaylists(
  tracks: Track[],
  playbackHistory: PlaybackEvent[],
  profile: UserProfile | null,
  forceRefresh = false
): Promise<AiCuratedPlaylistInput[]> {
  const { habitSummary, habitHash, compactCatalog } = analyzeListeningHabits(
    tracks,
    playbackHistory,
    profile
  );

  const resp = await fetch('/api/playlists/ai-curate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      habitSummary,
      habitHash,
      catalog: compactCatalog,
      forceRefresh,
    }),
  });

  const payload = (await resp.json().catch(() => ({}))) as Partial<CurateAiPlaylistsResponse> & {
    error?: string;
  };

  if (!resp.ok || !Array.isArray(payload.playlists)) {
    throw new Error(payload.error || 'AI pleylistləri yaratmaq mümkün olmadı.');
  }

  const trackById = new Map(tracks.map((t) => [t.id, t]));
  const fallbackCoverByType: Record<AutoPlaylistType, string> = {
    weekly_discovery: ARTWORK_ASSETS.acousticDawn,
    frequently_played: ARTWORK_ASSETS.favorites,
    taste_mix: ARTWORK_ASSETS.nightDrive,
  };

  return payload.playlists.map((item) => {
    const firstWithCover = item.trackIds
      .map((id) => trackById.get(id))
      .find((t) => Boolean(t?.coverDataUrl));

    return {
      id: item.id,
      autoType: item.autoType,
      name: item.name,
      description: item.description,
      coverDataUrl: firstWithCover?.coverDataUrl || fallbackCoverByType[item.autoType],
      trackIds: item.trackIds,
    };
  });
}
