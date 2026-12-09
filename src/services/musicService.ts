import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ALL_SEEDED_TRACKS,
  GLOBAL_POPULAR_TRACKS,
  USER_YOUTUBE_TRACKS,
  WORLD_REGIONS,
} from '../data/globalHitsCatalog';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AutoPlaylistType, PlaybackEvent, Playlist, Track, UserProfile } from '../types';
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

function clampStr(value: string | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}/private/profile`;
  const ref = doc(db, 'users', user.uid, 'private', 'profile');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload = {
        uid: user.uid,
        email: clampStr(user.email || '', 254),
        displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Dinləyici', 120),
        photoUrl: clampStr(user.photoURL || '', 512),
        totalListeningSeconds: 0,
        totalPlays: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError: (err: Error) => void
) {
  const path = `users/${uid}/private/profile`;
  const ref = doc(db, 'users', uid, 'private', 'profile');
  return onSnapshot(
    ref,
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeTracks(
  uid: string,
  onData: (tracks: Track[]) => void,
  onError: (err: Error) => void
) {
  const path = `users/${uid}/tracks`;
  const q = query(
    collection(db, 'users', uid, 'tracks'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as Track);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribePlaylists(
  uid: string,
  onData: (playlists: Playlist[]) => void,
  onError: (err: Error) => void
) {
  const path = `users/${uid}/playlists`;
  const q = query(
    collection(db, 'users', uid, 'playlists'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as Playlist);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribePlaybackHistory(
  uid: string,
  onData: (events: PlaybackEvent[]) => void,
  onError: (err: Error) => void
) {
  const path = `users/${uid}/playbackHistory`;
  const q = query(
    collection(db, 'users', uid, 'playbackHistory'),
    where('ownerId', '==', uid),
    orderBy('playedAt', 'desc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as PlaybackEvent);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

async function uploadAudioToServer(user: User, trackId: string, file: File): Promise<string | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return null;
  }
  try {
    const token = await user.getIdToken();
    const formData = new FormData();
    formData.append('trackId', trackId);
    formData.append('audio', file, file.name);
    const resp = await fetch('/api/audio/upload', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { audioUrl?: string };
    return data.audioUrl || null;
  } catch {
    return null;
  }
}

export interface UploadTrackInput {
  file: File;
  title: string;
  artist: string;
  album?: string;
  coverDataUrl?: string;
  durationOverride?: number;
}

export async function uploadPersonalTrack(
  user: User,
  input: UploadTrackInput
): Promise<Track> {
  const trackId = generateSafeId('trk');
  const mimeType = clampStr(input.file.type || 'audio/mpeg', 64) || 'audio/mpeg';
  const duration =
    input.durationOverride && input.durationOverride > 0
      ? Math.round(input.durationOverride)
      : await readAudioDuration(input.file);
  const bitrateLabel = clampStr(deriveBitrateLabel(input.file, duration), 32);

  await saveAudioBlobOffline(user.uid, trackId, input.file, mimeType);
  const uploadedAudioUrl = await uploadAudioToServer(user, trackId, input.file);

  const path = `users/${user.uid}/tracks/${trackId}`;
  const docData = {
    id: trackId,
    ownerId: user.uid,
    title: clampStr(input.title, 140) || 'Adsız Mahnı',
    artist: clampStr(input.artist, 140) || 'Şəxsi İfaçı',
    album: clampStr(input.album || 'Şəxsi Kolleksiya', 140),
    duration: Math.max(0, Math.min(86400, duration)),
    mimeType,
    fileSize: Math.max(0, input.file.size),
    bitrateLabel,
    coverDataUrl: clampStr(input.coverDataUrl || ARTWORK_ASSETS.mySongs, 350000),
    audioUrl: clampStr(uploadedAudioUrl || `/api/audio/stream/${trackId}`, 512),
    sourceType: 'upload' as const,
    isFavorite: false,
    playCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', user.uid, 'tracks', trackId), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    ...docData,
    lastPlayedAt: null,
    createdAt: null,
    updatedAt: null,
  };
}

export async function addYouTubeTrackFromUrl(
  user: User,
  youtubeUrl: string,
  customTitle?: string,
  customArtist?: string,
  customCover?: string
): Promise<Track> {
  const resp = await fetch(`/api/youtube/info?url=${encodeURIComponent(youtubeUrl)}`);
  if (!resp.ok) {
    const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'YouTube linki oxuna bilmədi.');
  }
  const info = (await resp.json()) as {
    youtubeId: string;
    title: string;
    artist: string;
    album: string;
    duration: number;
    coverDataUrl: string;
  };

  const trackId = `trk_yt_${info.youtubeId}`;
  const title = clampStr(customTitle || info.title, 140) || 'YouTube Mahnısı';
  const artist = clampStr(customArtist || info.artist, 140) || 'YouTube İfaçısı';
  const path = `users/${user.uid}/tracks/${trackId}`;

  const docData = {
    id: trackId,
    ownerId: user.uid,
    title,
    artist,
    album: clampStr(info.album || 'YouTube', 140),
    duration: Math.max(0, Math.min(86400, info.duration || 200)),
    mimeType: 'audio/mp4',
    fileSize: 0,
    bitrateLabel: 'YouTube Hi-Fi',
    coverDataUrl: clampStr(customCover || info.coverDataUrl, 350000),
    audioUrl: clampStr(
      `/api/catalog/resolve?q=${encodeURIComponent(`${artist} ${title}`)}`,
      512
    ),
    youtubeId: info.youtubeId,
    sourceType: 'youtube' as const,
    isFavorite: false,
    playCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', user.uid, 'tracks', trackId), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    ...docData,
    lastPlayedAt: null,
    createdAt: null,
    updatedAt: null,
  };
}

/**
 * Seeds the 4 user-requested YouTube tracks + 115 global hits + 220+ country hits (339+ total)
 * along with curated global and regional playlists.
 */
export async function seedGlobalHitsAndYouTubeTracks(
  user: User,
  existingTrackIds: Set<string>,
  existingPlaylistIds: Set<string>
): Promise<number> {
  const missingTracks = ALL_SEEDED_TRACKS.filter((item) => !existingTrackIds.has(item.id));
  const needsYtPlaylist = !existingPlaylistIds.has('pl_youtube_picks');
  const needsTop50Playlist = !existingPlaylistIds.has('pl_global_top50');
  const needsTop100Playlist = !existingPlaylistIds.has('pl_global_top100');
  const needsNightPlaylist = !existingPlaylistIds.has('pl_night_vibes');
  const needsClassicPlaylist = !existingPlaylistIds.has('pl_timeless_classics');
  const missingRegionPlaylists = WORLD_REGIONS.filter(
    (region) => !existingPlaylistIds.has(region.playlistId)
  );

  if (
    missingTracks.length === 0 &&
    !needsYtPlaylist &&
    !needsTop50Playlist &&
    !needsTop100Playlist &&
    !needsNightPlaylist &&
    !needsClassicPlaylist &&
    missingRegionPlaylists.length === 0
  ) {
    return 0;
  }

  const operations: Array<{
    ref: ReturnType<typeof doc>;
    data: Record<string, unknown>;
  }> = [];

  for (const item of missingTracks) {
    const queryStr = encodeURIComponent(`${item.artist} ${item.title}`);
    const artworkQuery = item.youtubeId
      ? `/api/catalog/artwork?yt=${item.youtubeId}&q=${queryStr}`
      : `/api/catalog/artwork?q=${queryStr}`;

    const trackPayload: Record<string, unknown> = {
      id: item.id,
      ownerId: user.uid,
      title: clampStr(item.title, 140),
      artist: clampStr(item.artist, 140),
      album: clampStr(item.album, 140),
      duration: item.duration,
      mimeType: 'audio/mp4',
      fileSize: 0,
      bitrateLabel: item.youtubeId ? 'YouTube Hi-Fi' : 'Hi-Fi AAC',
      coverDataUrl: clampStr(artworkQuery, 350000),
      audioUrl: clampStr(`/api/catalog/resolve?q=${queryStr}`, 512),
      sourceType: item.sourceType,
      isFavorite: false,
      playCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (item.youtubeId) {
      trackPayload.youtubeId = item.youtubeId;
    }

    operations.push({
      ref: doc(db, 'users', user.uid, 'tracks', item.id),
      data: trackPayload,
    });
  }

  if (needsYtPlaylist) {
    operations.push({
      ref: doc(db, 'users', user.uid, 'playlists', 'pl_youtube_picks'),
      data: {
        id: 'pl_youtube_picks',
        ownerId: user.uid,
        name: 'Seçilmiş YouTube Trekləri',
        description: 'One Dance, No Lie, Gata Only və Golden Brown kolleksiyası',
        coverDataUrl: `/api/catalog/artwork?yt=ki0Ocze98U8&q=${encodeURIComponent('Drake One Dance')}`,
        trackIds: USER_YOUTUBE_TRACKS.map((t) => t.id),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  if (needsTop50Playlist) {
    operations.push({
      ref: doc(db, 'users', user.uid, 'playlists', 'pl_global_top50'),
      data: {
        id: 'pl_global_top50',
        ownerId: user.uid,
        name: 'Dünya Hitləri · Top 50',
        description: 'Dünyada ən populyar 50 hit mahnı',
        coverDataUrl: ARTWORK_ASSETS.favorites,
        trackIds: GLOBAL_POPULAR_TRACKS.slice(0, 50).map((t) => t.id),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  if (needsTop100Playlist) {
    operations.push({
      ref: doc(db, 'users', user.uid, 'playlists', 'pl_global_top100'),
      data: {
        id: 'pl_global_top100',
        ownerId: user.uid,
        name: 'Dünya Hitləri · 100+',
        description: 'Qlobal 115 populyar hit mahnı kolleksiyası',
        coverDataUrl: ARTWORK_ASSETS.mySongs,
        trackIds: GLOBAL_POPULAR_TRACKS.map((t) => t.id),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  if (needsNightPlaylist) {
    const electronicIds = ALL_SEEDED_TRACKS.filter((t) => t.mood === 'electronic')
      .slice(0, 120)
      .map((t) => t.id);
    if (electronicIds.length > 0) {
      operations.push({
        ref: doc(db, 'users', user.uid, 'playlists', 'pl_night_vibes'),
        data: {
          id: 'pl_night_vibes',
          ownerId: user.uid,
          name: 'Gecə və Elektron Axın',
          description: 'Synth-pop, dans və gecə atmosferi üçün seçmələr',
          coverDataUrl: ARTWORK_ASSETS.nightDrive,
          trackIds: electronicIds,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
  }

  if (needsClassicPlaylist) {
    const classicIds = ALL_SEEDED_TRACKS.filter((t) => t.mood === 'classic')
      .slice(0, 120)
      .map((t) => t.id);
    if (classicIds.length > 0) {
      operations.push({
        ref: doc(db, 'users', user.uid, 'playlists', 'pl_timeless_classics'),
        data: {
          id: 'pl_timeless_classics',
          ownerId: user.uid,
          name: 'Əfsanəvi Klassiklər',
          description: 'Dövrün ən sevilən rok, pop və hip-hop klassikləri',
          coverDataUrl: ARTWORK_ASSETS.acousticDawn,
          trackIds: classicIds,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
  }

  for (const region of missingRegionPlaylists) {
    const regionTrackIds = ALL_SEEDED_TRACKS.filter((t) => t.region === region.id).map((t) => t.id);
    if (regionTrackIds.length === 0) continue;
    operations.push({
      ref: doc(db, 'users', user.uid, 'playlists', region.playlistId),
      data: {
        id: region.playlistId,
        ownerId: user.uid,
        name: clampStr(region.name, 100),
        description: clampStr(region.description, 300),
        coverDataUrl: clampStr(
          `/api/catalog/artwork?q=${encodeURIComponent(region.coverQuery)}`,
          350000
        ),
        trackIds: regionTrackIds.slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  try {
    const CHUNK_SIZE = 400;
    for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const op of operations.slice(i, i + CHUNK_SIZE)) {
        batch.set(op.ref, op.data);
      }
      await batch.commit();
    }
    return missingTracks.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/tracks`);
  }
}

export async function toggleTrackFavorite(
  uid: string,
  trackId: string,
  nextFavorite: boolean
): Promise<void> {
  const path = `users/${uid}/tracks/${trackId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tracks', trackId), {
      isFavorite: nextFavorite,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTrackMetadata(
  uid: string,
  trackId: string,
  updates: {
    title: string;
    artist: string;
    album?: string;
    coverDataUrl?: string;
    lyrics?: string;
  }
): Promise<void> {
  const path = `users/${uid}/tracks/${trackId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tracks', trackId), {
      title: clampStr(updates.title, 140) || 'Adsız Mahnı',
      artist: clampStr(updates.artist, 140) || 'Şəxsi İfaçı',
      album: clampStr(updates.album || '', 140),
      ...(updates.coverDataUrl ? { coverDataUrl: clampStr(updates.coverDataUrl, 350000) } : {}),
      ...(updates.lyrics !== undefined ? { lyrics: clampStr(updates.lyrics, 20000) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTrackLyrics(
  uid: string,
  trackId: string,
  lyrics: string
): Promise<void> {
  const path = `users/${uid}/tracks/${trackId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tracks', trackId), {
      lyrics: clampStr(lyrics, 20000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTrack(user: User, trackId: string, playlists: Playlist[]): Promise<void> {
  const path = `users/${user.uid}/tracks/${trackId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'tracks', trackId));
    await deleteAudioBlobOffline(user.uid, trackId);

    await Promise.all(
      playlists
        .filter((pl) => pl.trackIds.includes(trackId))
        .map((pl) =>
          updateDoc(doc(db, 'users', user.uid, 'playlists', pl.id), {
            trackIds: pl.trackIds.filter((id) => id !== trackId),
            updatedAt: serverTimestamp(),
          })
        )
    );

    if (typeof navigator === 'undefined' || navigator.onLine) {
      const token = await user.getIdToken();
      void fetch(`/api/audio/${trackId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createPlaylist(
  uid: string,
  name: string,
  description = '',
  coverDataUrl?: string,
  initialTrackIds: string[] = []
): Promise<string> {
  const playlistId = generateSafeId('pl');
  const path = `users/${uid}/playlists/${playlistId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'playlists', playlistId), {
      id: playlistId,
      ownerId: uid,
      name: clampStr(name, 100) || 'Yeni Pleylist',
      description: clampStr(description, 300),
      coverDataUrl: clampStr(coverDataUrl || ARTWORK_ASSETS.nightDrive, 350000),
      trackIds: initialTrackIds.slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return playlistId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePlaylistTracks(
  uid: string,
  playlistId: string,
  trackIds: string[],
  coverDataUrl?: string
): Promise<void> {
  const path = `users/${uid}/playlists/${playlistId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'playlists', playlistId), {
      trackIds: trackIds.slice(0, 500),
      ...(coverDataUrl ? { coverDataUrl: clampStr(coverDataUrl, 350000) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renamePlaylist(
  uid: string,
  playlistId: string,
  name: string,
  description?: string
): Promise<void> {
  const path = `users/${uid}/playlists/${playlistId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'playlists', playlistId), {
      name: clampStr(name, 100) || 'Pleylist',
      description: clampStr(description || '', 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlaylist(uid: string, playlistId: string): Promise<void> {
  const path = `users/${uid}/playlists/${playlistId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'playlists', playlistId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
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

export async function upsertAiAutoPlaylists(
  uid: string,
  items: AiCuratedPlaylistInput[]
): Promise<void> {
  if (items.length === 0) return;
  const path = `users/${uid}/playlists`;
  try {
    const refs = items.map((item) => doc(db, 'users', uid, 'playlists', item.id));
    const snaps = await Promise.all(refs.map((ref) => getDoc(ref)));
    const batch = writeBatch(db);

    items.forEach((item, index) => {
      const ref = refs[index];
      const exists = snaps[index].exists();
      const safeName = clampStr(item.name, 100) || 'AI Pleylist';
      const safeDesc = clampStr(item.description, 300);
      const safeCover = clampStr(item.coverDataUrl || ARTWORK_ASSETS.nightDrive, 350000);
      const safeTrackIds = item.trackIds.slice(0, 500);

      if (exists) {
        batch.update(ref, {
          name: safeName,
          description: safeDesc,
          coverDataUrl: safeCover,
          trackIds: safeTrackIds,
          autoType: item.autoType,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          id: item.id,
          ownerId: uid,
          name: safeName,
          description: safeDesc,
          coverDataUrl: safeCover,
          trackIds: safeTrackIds,
          autoType: item.autoType,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordPlaybackStats(
  uid: string,
  track: Track,
  listenedSeconds: number
): Promise<void> {
  const safeSec = Math.max(1, Math.min(86400, Math.round(listenedSeconds)));
  const eventId = generateSafeId('evt');
  const eventPath = `users/${uid}/playbackHistory/${eventId}`;
  const trackPath = `users/${uid}/tracks/${track.id}`;
  const profilePath = `users/${uid}/private/profile`;

  try {
    await Promise.all([
      setDoc(doc(db, 'users', uid, 'playbackHistory', eventId), {
        id: eventId,
        ownerId: uid,
        trackId: track.id,
        trackTitle: clampStr(track.title, 140) || 'Mahnı',
        artist: clampStr(track.artist, 140) || 'İfaçı',
        listenedSeconds: safeSec,
        dayKey: getTodayKey(),
        playedAt: serverTimestamp(),
      }),
      updateDoc(doc(db, 'users', uid, 'tracks', track.id), {
        playCount: increment(1),
        lastPlayedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      updateDoc(doc(db, 'users', uid, 'private', 'profile'), {
        totalListeningSeconds: increment(safeSec),
        totalPlays: increment(1),
        updatedAt: serverTimestamp(),
      }),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${eventPath} | ${trackPath} | ${profilePath}`);
  }
}

export async function cacheTrackForOffline(user: User, track: Track): Promise<boolean> {
  const existing = await getAudioBlobOffline(user.uid, track.id);
  if (existing) return true;
  if (!track.audioUrl) return false;
  try {
    if (track.audioUrl.startsWith('/api/catalog/resolve')) {
      const resResp = await fetch(track.audioUrl);
      if (!resResp.ok) return false;
      const resolved = (await resResp.json()) as { proxiedAudioUrl?: string };
      if (!resolved.proxiedAudioUrl) return false;
      const audioResp = await fetch(resolved.proxiedAudioUrl);
      if (!audioResp.ok) return false;
      const blob = await audioResp.blob();
      await saveAudioBlobOffline(user.uid, track.id, blob, 'audio/mp4');
      return true;
    }

    const token = await user.getIdToken();
    const resp = await fetch(track.audioUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) return false;
    const blob = await resp.blob();
    await saveAudioBlobOffline(user.uid, track.id, blob, track.mimeType || 'audio/mpeg');
    return true;
  } catch {
    return false;
  }
}

export async function removeTrackOfflineCache(uid: string, trackId: string): Promise<void> {
  await deleteAudioBlobOffline(uid, trackId);
}

export async function addStarterStudioCollection(user: User): Promise<void> {
  const tracksSpec = [
    {
      filename: 'Xəzər Gecəsi.wav',
      title: 'Xəzər Gecəsi',
      artist: 'Bakı Ambient Sessiyası',
      album: 'Gecə Axını',
      rootHz: 220,
      bpm: 84,
      cover: ARTWORK_ASSETS.nightDrive,
    },
    {
      filename: 'Səhər Akustikası.wav',
      title: 'Səhər Akustikası',
      artist: 'Kərim Studio',
      album: 'İşıqlı Səhər',
      rootHz: 261.63,
      bpm: 92,
      cover: ARTWORK_ASSETS.acousticDawn,
    },
    {
      filename: 'Analogue Echoes.wav',
      title: 'Analogue Echoes',
      artist: 'Sintez Lab',
      album: 'Mənim Studiyam',
      rootHz: 196,
      bpm: 100,
      cover: ARTWORK_ASSETS.mySongs,
    },
  ];

  const createdIds: string[] = [];
  for (const spec of tracksSpec) {
    const file = generateStudioWavFile(spec.filename, spec.rootHz, spec.bpm, 22);
    const created = await uploadPersonalTrack(user, {
      file,
      title: spec.title,
      artist: spec.artist,
      album: spec.album,
      coverDataUrl: spec.cover,
      durationOverride: 22,
    });
    createdIds.push(created.id);
  }

  if (createdIds.length > 0) {
    await createPlaylist(
      user.uid,
      'Studiya Sessiyası',
      'Sizin şəxsi studiya seçiminiz',
      ARTWORK_ASSETS.nightDrive,
      createdIds
    );
  }
}
