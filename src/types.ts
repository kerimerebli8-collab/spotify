import type { WorldRegionId } from './data/globalHitsCatalog';

export type TabId = 'home' | 'search' | 'library' | 'settings';
export type RepeatMode = 'off' | 'all' | 'one';
export type ShuffleMode = 'off' | 'random' | 'smart';
export type LibrarySection = 'songs' | 'playlists' | 'favorites' | 'offline';
export type TrackSourceType = 'upload' | 'youtube' | 'catalog';
export type LocalTimestamp = string | null;

export interface LocalUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isAnonymous: true;
}

export const LOCAL_USER: LocalUser = {
  uid: 'personal-device',
  email: null,
  displayName: 'Mənim cihazım',
  photoURL: null,
  isAnonymous: true,
};

export interface UserProfile {
  uid: string;
  email?: string;
  displayName: string;
  photoUrl?: string;
  totalListeningSeconds: number;
  totalPlays: number;
  createdAt: LocalTimestamp;
  updatedAt: LocalTimestamp;
}

export interface Track {
  id: string;
  ownerId: string;
  title: string;
  artist: string;
  album?: string;
  country?: string;
  region?: WorldRegionId;
  duration: number;
  mimeType: string;
  fileSize: number;
  bitrateLabel?: string;
  coverDataUrl?: string;
  audioUrl?: string;
  youtubeId?: string;
  sourceType?: TrackSourceType;
  lyrics?: string;
  isFavorite: boolean;
  playCount: number;
  lastPlayedAt?: LocalTimestamp;
  createdAt: LocalTimestamp;
  updatedAt: LocalTimestamp;
}

export type AutoPlaylistType = 'weekly_discovery' | 'frequently_played' | 'taste_mix';

export interface Playlist {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  coverDataUrl?: string;
  trackIds: string[];
  autoType?: AutoPlaylistType;
  createdAt: LocalTimestamp;
  updatedAt: LocalTimestamp;
}

export interface PlaybackEvent {
  id: string;
  ownerId: string;
  trackId: string;
  trackTitle: string;
  artist: string;
  listenedSeconds: number;
  dayKey: string;
  playedAt: LocalTimestamp;
}

export type CollectionView =
  | { type: 'all-songs' }
  | { type: 'favorites' }
  | { type: 'offline' }
  | { type: 'playlist'; playlistId: string };
