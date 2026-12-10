import type {
  AutoPlaylistType,
  LocalUser,
  PlaybackEvent,
  Playlist,
  Track,
  UserProfile,
} from '../types';
import {
  ARTWORK_ASSETS,
  deriveBitrateLabel,
  generateSafeId,
  generateStudioWavFile,
  getTodayKey,
  readAudioDuration,
} from '../utils/mediaUtils';
import {
  deleteAudioBlobOffline,
  getAudioBlobOffline,
  saveAudioBlobOffline,
} from '../utils/offlineAudioDb';
import { inferTrackGeography } from '../utils/trackGeography';
import { SAMPLE_TRACKS } from '../data/sampleTracks';

const STORAGE_KEY = 'menim-musiqim-local-library-v1';
const CHANGE_EVENT = 'menim-musiqim-library-changed';

interface LocalLibrary {
  profile: UserProfile | null;
  tracks: Track[];
  playlists: Playlist[];
  playbackHistory: PlaybackEvent[];
}

export interface UploadTrackInput {
  file: File;
  title: string;
  artist: string;
  album?: string;
  coverDataUrl?: string;
  durationOverride?: number;
}

export interface AiCuratedPlaylistInput {
  id: string;
  autoType: AutoPlaylistType;
  name: string;
  description: string;
  coverDataUrl: string;
  trackIds: string[];
}

export const AI_AUTO_PLAYLIST_IDS = new Set([
  'pl_ai_weekly_discoveries',
  'pl_ai_frequently_played',
  'pl_ai_taste_mix',
]);

function emptyLibrary(): LocalLibrary {
  return { profile: null, tracks: [], playlists: [], playbackHistory: [] };
}

function readLibrary(): LocalLibrary {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return emptyLibrary();
  try {
    const parsed = JSON.parse(raw) as Partial<LocalLibrary>;
    const tracks = Array.isArray(parsed.tracks)
      ? parsed.tracks.map((track) => {
          if (track.youtubeId) {
            const fallbackCover = `https://i.ytimg.com/vi/${track.youtubeId}/maxresdefault.jpg`;
            const isMissingOrFallback =
              !track.coverDataUrl ||
              track.coverDataUrl === ARTWORK_ASSETS.mySongs ||
              !track.coverDataUrl.includes('/vi/');
            return {
              ...track,
              coverDataUrl: isMissingOrFallback ? fallbackCover : track.coverDataUrl,
            };
          }
          return track;
        })
      : [];
    return {
      profile: parsed.profile ?? null,
      tracks,
      playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
      playbackHistory: Array.isArray(parsed.playbackHistory) ? parsed.playbackHistory : [],
    };
  } catch (error) {
    throw new Error(
      `Cihazdakı musiqi kitabxanası oxunmadı: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

function writeLibrary(library: LocalLibrary): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch (error) {
    throw new Error(
      `Kitabxana cihazda saxlanmadı. Brauzer yaddaşını yoxlayın: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

function now(): string {
  return new Date().toISOString();
}

function clamp(value: string | undefined, maxLength: number): string {
  return (value ?? '').trim().slice(0, maxLength);
}

function listen<T>(select: (library: LocalLibrary) => T, onData: (data: T) => void, onError: (error: Error) => void) {
  const emit = () => {
    try {
      onData(select(readLibrary()));
    } catch (error) {
      onError(error instanceof Error ? error : new Error(String(error)));
    }
  };
  emit();
  window.addEventListener(CHANGE_EVENT, emit);
  window.addEventListener('storage', emit);
  return () => {
    window.removeEventListener(CHANGE_EVENT, emit);
    window.removeEventListener('storage', emit);
  };
}

export async function ensureUserProfile(user: LocalUser): Promise<void> {
  const library = readLibrary();
  if (library.profile) return;
  const timestamp = now();
  library.profile = {
    uid: user.uid,
    displayName: user.displayName || 'Mənim cihazım',
    totalListeningSeconds: 0,
    totalPlays: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  writeLibrary(library);
}

export function subscribeUserProfile(
  _uid: string,
  onData: (profile: UserProfile | null) => void,
  onError: (error: Error) => void
) {
  return listen((library) => library.profile, onData, onError);
}

export function subscribeTracks(
  _uid: string,
  onData: (tracks: Track[]) => void,
  onError: (error: Error) => void
) {
  return listen(
    (library) =>
      [...library.tracks].sort((a, b) =>
        (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
      ),
    onData,
    onError
  );
}

export function subscribePlaylists(
  _uid: string,
  onData: (playlists: Playlist[]) => void,
  onError: (error: Error) => void
) {
  return listen(
    (library) =>
      [...library.playlists].sort((a, b) =>
        (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
      ),
    onData,
    onError
  );
}

export function subscribePlaybackHistory(
  _uid: string,
  onData: (events: PlaybackEvent[]) => void,
  onError: (error: Error) => void
) {
  return listen(
    (library) =>
      [...library.playbackHistory]
        .sort((a, b) => (b.playedAt ?? '').localeCompare(a.playedAt ?? ''))
        .slice(0, 150),
    onData,
    onError
  );
}

export async function uploadPersonalTrack(
  user: LocalUser,
  input: UploadTrackInput
): Promise<Track> {
  const id = generateSafeId('trk');
  const mimeType = clamp(input.file.type || 'audio/mpeg', 64) || 'audio/mpeg';
  const duration =
    input.durationOverride && input.durationOverride > 0
      ? Math.round(input.durationOverride)
      : await readAudioDuration(input.file);
  const timestamp = now();
  const artist = clamp(input.artist, 140) || 'Şəxsi İfaçı';
  const geography = inferTrackGeography(artist);
  const track: Track = {
    id,
    ownerId: user.uid,
    title: clamp(input.title, 140) || 'Adsız Mahnı',
    artist,
    album: clamp(input.album || 'Şəxsi Kolleksiya', 140),
    country: geography?.country,
    region: geography?.region,
    duration: Math.max(0, Math.min(86400, duration)),
    mimeType,
    fileSize: input.file.size,
    bitrateLabel: clamp(deriveBitrateLabel(input.file, duration), 32),
    coverDataUrl: clamp(input.coverDataUrl || ARTWORK_ASSETS.mySongs, 350000),
    audioUrl: '',
    sourceType: 'upload',
    isFavorite: false,
    playCount: 0,
    lastPlayedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  await saveAudioBlobOffline(user.uid, id, input.file, mimeType);
  try {
    const library = readLibrary();
    library.tracks.unshift(track);
    writeLibrary(library);
  } catch (error) {
    await deleteAudioBlobOffline(user.uid, id);
    throw error;
  }
  return track;
}

export interface YouTubeTrackMetadata {
  title: string;
  artist: string;
  coverUrl: string;
}

function cleanYouTubeTitle(value: string): string {
  return value
    .replace(/\s*[\[(](?:official|4k|hd|lyric|lyrics|visualizer|music video|video)[\s\S]*$/i, '')
    .replace(/\s+(?:official\s+(?:music\s+)?(?:video|audio)|lyrics?|visualizer)$/i, '')
    .replace(/\s*[-|]\s*topic$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function fetchYouTubeTrackMetadata(
  videoId: string,
  youtubeUrl: string
): Promise<YouTubeTrackMetadata | null> {
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(youtubeUrl)}&format=json`;
    const response = await fetch(oembedUrl, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('YouTube oEmbed unavailable');
    const data = await response.json() as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };
    const rawTitle = String(data.title || '').trim();
    const author = String(data.author_name || '').replace(/\s*-\s*(?:topic)$/i, '').trim();
    let title = cleanYouTubeTitle(rawTitle);
    let artist = author || 'YouTube';

    const separatorIndex = rawTitle.search(/\s[-–—]\s/);
    if (separatorIndex >= 0) {
      const left = rawTitle.slice(0, separatorIndex).trim();
      const right = rawTitle.slice(separatorIndex + 1).replace(/^[–—-]\s*/, '').trim();
      const looksLikeChannel = author && (
        left.toLocaleLowerCase() === author.toLocaleLowerCase() ||
        author.toLocaleLowerCase().includes(left.toLocaleLowerCase())
      );
      if (left && right && !looksLikeChannel) {
        artist = left;
        title = cleanYouTubeTitle(right);
      }
    }

    return {
      title: title || 'YouTube Mahnısı',
      artist: artist || 'YouTube',
      coverUrl: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    };
  } catch {
    return {
      title: 'YouTube Mahnısı',
      artist: 'YouTube',
      coverUrl: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    };
  }
}

export async function addYouTubeTrackFromUrl(
  user: LocalUser,
  youtubeUrl: string,
  customTitle?: string,
  customArtist?: string,
  customCover?: string
): Promise<Track> {
  let url: URL;
  try {
    url = new URL(youtubeUrl);
  } catch {
    throw new Error('YouTube ünvanı düzgün deyil.');
  }
  const host = url.hostname.replace(/^www\./, '');
  const videoId =
    host === 'youtu.be'
      ? url.pathname.slice(1).split('/')[0]
      : url.searchParams.get('v') ||
        url.pathname.match(/\/(?:shorts|embed)\/([^/?]+)/)?.[1];
  if (!videoId || !/^[\w-]{6,20}$/.test(videoId)) {
    throw new Error('YouTube video ünvanı tanınmadı.');
  }

  const fetchedMetadata = await fetchYouTubeTrackMetadata(videoId, youtubeUrl);
  const resolvedTitle = customTitle?.trim() || fetchedMetadata?.title || 'YouTube Mahnısı';
  const resolvedArtist = customArtist?.trim() || fetchedMetadata?.artist || 'YouTube';
  const resolvedCover = customCover?.trim() || fetchedMetadata?.coverUrl || ARTWORK_ASSETS.mySongs;
  const timestamp = now();
  const artist = clamp(resolvedArtist, 140) || 'YouTube';
  const geography = inferTrackGeography(artist);
  const track: Track = {
    id: `trk_yt_${videoId}`,
    ownerId: user.uid,
    title: clamp(resolvedTitle, 140) || 'YouTube Mahnısı',
    artist,
    album: 'YouTube',
    country: geography?.country,
    region: geography?.region,
    duration: 0,
    mimeType: 'audio/mp4',
    fileSize: 0,
    bitrateLabel: 'YouTube',
    coverDataUrl: clamp(resolvedCover, 350000),
    audioUrl: '',
    youtubeId: videoId,
    sourceType: 'youtube',
    isFavorite: false,
    playCount: 0,
    lastPlayedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const library = readLibrary();
  const existing = library.tracks.find((item) => item.id === track.id);
  if (existing) {
    existing.title = track.title;
    existing.artist = track.artist;
    existing.album = track.album;
    existing.coverDataUrl = track.coverDataUrl;
    existing.updatedAt = track.updatedAt;
    writeLibrary(library);
  } else {
    library.tracks.unshift(track);
    writeLibrary(library);
  }
  return track;
}

export async function seedGlobalHitsAndYouTubeTracks(): Promise<number> {
  return 0;
}

export async function toggleTrackFavorite(
  _uid: string,
  trackId: string,
  nextFavorite: boolean
): Promise<void> {
  const library = readLibrary();
  const track = library.tracks.find((item) => item.id === trackId);
  if (!track) throw new Error('Mahnı kitabxanada tapılmadı.');
  track.isFavorite = nextFavorite;
  track.updatedAt = now();
  writeLibrary(library);
}

export async function updateTrackMetadata(
  _uid: string,
  trackId: string,
  updates: {
    title: string;
    artist: string;
    album?: string;
    coverDataUrl?: string;
    lyrics?: string;
  }
): Promise<void> {
  const library = readLibrary();
  const track = library.tracks.find((item) => item.id === trackId);
  if (!track) throw new Error('Mahnı kitabxanada tapılmadı.');
  track.title = clamp(updates.title, 140) || 'Adsız Mahnı';
  track.artist = clamp(updates.artist, 140) || 'Şəxsi İfaçı';
  track.album = clamp(updates.album, 140);
  if (track.sourceType === 'upload' || track.sourceType === 'youtube') {
    const geography = inferTrackGeography(track.artist);
    track.country = geography?.country;
    track.region = geography?.region;
  }
  if (updates.coverDataUrl) track.coverDataUrl = clamp(updates.coverDataUrl, 350000);
  if (updates.lyrics !== undefined) track.lyrics = clamp(updates.lyrics, 20000);
  track.updatedAt = now();
  writeLibrary(library);
}

export async function updateTrackLyrics(
  uid: string,
  trackId: string,
  lyrics: string
): Promise<void> {
  await updateTrackMetadata(uid, trackId, {
    title: readLibrary().tracks.find((track) => track.id === trackId)?.title || '',
    artist: readLibrary().tracks.find((track) => track.id === trackId)?.artist || '',
    lyrics,
  });
}

export async function deleteTrack(
  user: LocalUser,
  trackId: string,
  _playlists: Playlist[]
): Promise<void> {
  const library = readLibrary();
  library.tracks = library.tracks.filter((track) => track.id !== trackId);
  library.playlists.forEach((playlist) => {
    playlist.trackIds = playlist.trackIds.filter((id) => id !== trackId);
  });
  writeLibrary(library);
  await deleteAudioBlobOffline(user.uid, trackId);
}

export async function createPlaylist(
  uid: string,
  name: string,
  description = '',
  coverDataUrl?: string,
  initialTrackIds: string[] = []
): Promise<string> {
  const id = generateSafeId('pl');
  const timestamp = now();
  const playlist: Playlist = {
    id,
    ownerId: uid,
    name: clamp(name, 100) || 'Yeni Pleylist',
    description: clamp(description, 300),
    coverDataUrl: clamp(coverDataUrl || ARTWORK_ASSETS.nightDrive, 350000),
    trackIds: initialTrackIds.slice(0, 500),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const library = readLibrary();
  library.playlists.unshift(playlist);
  writeLibrary(library);
  return id;
}

export async function updatePlaylistTracks(
  _uid: string,
  playlistId: string,
  trackIds: string[],
  coverDataUrl?: string
): Promise<void> {
  const library = readLibrary();
  const playlist = library.playlists.find((item) => item.id === playlistId);
  if (!playlist) throw new Error('Pleylist tapılmadı.');
  playlist.trackIds = trackIds.slice(0, 500);
  if (coverDataUrl) playlist.coverDataUrl = clamp(coverDataUrl, 350000);
  playlist.updatedAt = now();
  writeLibrary(library);
}

export async function renamePlaylist(
  _uid: string,
  playlistId: string,
  name: string,
  description?: string
): Promise<void> {
  const library = readLibrary();
  const playlist = library.playlists.find((item) => item.id === playlistId);
  if (!playlist) throw new Error('Pleylist tapılmadı.');
  playlist.name = clamp(name, 100) || 'Pleylist';
  if (description !== undefined) playlist.description = clamp(description, 300);
  playlist.updatedAt = now();
  writeLibrary(library);
}

export async function deletePlaylist(_uid: string, playlistId: string): Promise<void> {
  const library = readLibrary();
  library.playlists = library.playlists.filter((playlist) => playlist.id !== playlistId);
  writeLibrary(library);
}

export async function upsertAiAutoPlaylists(
  uid: string,
  items: AiCuratedPlaylistInput[]
): Promise<void> {
  if (items.length === 0) return;
  const library = readLibrary();
  const timestamp = now();
  for (const item of items) {
    const existing = library.playlists.find((playlist) => playlist.id === item.id);
    if (existing) {
      existing.name = clamp(item.name, 100) || 'Pleylist';
      existing.description = clamp(item.description, 300);
      existing.coverDataUrl = clamp(item.coverDataUrl, 350000);
      existing.trackIds = item.trackIds.slice(0, 500);
      existing.autoType = item.autoType;
      existing.updatedAt = timestamp;
    } else {
      library.playlists.push({
        ...item,
        ownerId: uid,
        name: clamp(item.name, 100) || 'Pleylist',
        description: clamp(item.description, 300),
        coverDataUrl: clamp(item.coverDataUrl, 350000),
        trackIds: item.trackIds.slice(0, 500),
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    }
  }
  writeLibrary(library);
}

export async function recordPlaybackStats(
  uid: string,
  track: Track,
  listenedSeconds: number
): Promise<void> {
  const seconds = Math.max(1, Math.min(86400, Math.round(listenedSeconds)));
  const library = readLibrary();
  const storedTrack = library.tracks.find((item) => item.id === track.id);
  if (storedTrack) {
    storedTrack.playCount += 1;
    storedTrack.lastPlayedAt = now();
    storedTrack.updatedAt = now();
  }
  if (library.profile) {
    library.profile.totalListeningSeconds += seconds;
    library.profile.totalPlays += 1;
    library.profile.updatedAt = now();
  }
  library.playbackHistory.unshift({
    id: generateSafeId('evt'),
    ownerId: uid,
    trackId: track.id,
    trackTitle: clamp(track.title, 140),
    artist: clamp(track.artist, 140),
    listenedSeconds: seconds,
    dayKey: getTodayKey(),
    playedAt: now(),
  });
  library.playbackHistory = library.playbackHistory.slice(0, 150);
  writeLibrary(library);
}

export async function cacheTrackForOffline(user: LocalUser, track: Track): Promise<boolean> {
  const existing = await getAudioBlobOffline(user.uid, track.id);
  if (existing) return true;
  let sourceUrl = track.audioUrl;
  if (!sourceUrl && track.id.startsWith('trk_sample_')) {
    const sampleId = track.id.replace('trk_sample_', '');
    const sample = SAMPLE_TRACKS.find((item) => item.id === sampleId);
    if (sample) {
      sourceUrl = `${import.meta.env.BASE_URL}samples/${encodeURIComponent(sample.fileName)}`;
    }
  }
  if (!sourceUrl) return false;
  const response = await fetch(sourceUrl);
  if (!response.ok) return false;
  await saveAudioBlobOffline(user.uid, track.id, await response.blob(), track.mimeType);
  return true;
}

export async function removeTrackOfflineCache(uid: string, trackId: string): Promise<void> {
  await deleteAudioBlobOffline(uid, trackId);
}

export async function addSampleMusicCollection(user: LocalUser): Promise<number> {
  const library = readLibrary();
  const createdIds: string[] = [];
  let added = 0;

  for (const sample of SAMPLE_TRACKS) {
    const id = `trk_sample_${sample.id}`;
    if (library.tracks.some((track) => track.id === id)) continue;

    const response = await fetch(
      `${import.meta.env.BASE_URL}samples/${encodeURIComponent(sample.fileName)}`
    );
    if (!response.ok) continue;

    const blob = await response.blob();
    const file = new File([blob], sample.fileName, { type: 'audio/mpeg' });
    const duration = await readAudioDuration(file);
    const timestamp = now();
    const geography = inferTrackGeography(sample.artist);
    const track: Track = {
      id,
      ownerId: user.uid,
      title: sample.title,
      artist: sample.artist,
      album: sample.album,
      country: geography?.country,
      region: geography?.region,
      duration: Math.max(0, Math.round(duration)),
      mimeType: 'audio/mpeg',
      fileSize: blob.size,
      bitrateLabel: 'MP3',
      coverDataUrl: '',
      audioUrl: '',
      sourceType: 'upload',
      isFavorite: false,
      playCount: 0,
      lastPlayedAt: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await saveAudioBlobOffline(user.uid, id, blob, 'audio/mpeg');
    library.tracks.unshift(track);
    createdIds.unshift(id);
    added += 1;
  }

  if (added > 0) {
    writeLibrary(library);
  }

  const sampleIds = SAMPLE_TRACKS
    .map((sample) => `trk_sample_${sample.id}`)
    .filter((id) => library.tracks.some((track) => track.id === id));

  if (sampleIds.length > 0) {
    const existing = library.playlists.find((playlist) => playlist.id === 'pl_sample_music');
    if (existing) {
      existing.trackIds = Array.from(new Set([...existing.trackIds, ...sampleIds]));
      existing.updatedAt = now();
      writeLibrary(library);
    } else {
      const timestamp = now();
      library.playlists.unshift({
        id: 'pl_sample_music',
        ownerId: user.uid,
        name: 'Seçilmiş Mahnılar',
        description: 'Nümunə kolleksiyası',
        coverDataUrl: '',
        trackIds: sampleIds,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
      writeLibrary(library);
    }
  }

  return added;
}

