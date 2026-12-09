import { WORLD_TRACK_GEO_BY_ID, type WorldRegionId } from '../data/globalHitsCatalog';
import type { Track } from '../types';

export interface TrackGeography {
  country?: string;
  region?: WorldRegionId;
}

const PERSONAL_ARTIST_GEOGRAPHY: Array<{
  artist: string;
  country: string;
  region: WorldRegionId;
}> = [
  { artist: 'britney spears', country: 'ABŞ', region: 'north_america' },
  { artist: 'camila cabello', country: 'Kuba / ABŞ', region: 'latam_brazil' },
  { artist: 'ckay', country: 'Nigeriya', region: 'mena_africa' },
  { artist: 'david guetta', country: 'Fransa', region: 'europe' },
  { artist: 'doja cat', country: 'ABŞ / Cənubi Afrika', region: 'north_america' },
  { artist: 'drake', country: 'Kanada', region: 'north_america' },
  { artist: 'g eazy', country: 'ABŞ', region: 'north_america' },
  { artist: 'lady gaga', country: 'ABŞ', region: 'north_america' },
  { artist: 'lana del rey', country: 'ABŞ', region: 'north_america' },
  { artist: 'laufey', country: 'İslandiya', region: 'europe' },
  { artist: 'manu chao', country: 'Fransa / İspaniya', region: 'europe' },
  { artist: 'marshmello', country: 'ABŞ', region: 'north_america' },
  { artist: 'meghan trainor', country: 'ABŞ', region: 'north_america' },
  { artist: 'pucho', country: 'Avropa', region: 'europe' },
  { artist: 'radwimps', country: 'Yaponiya', region: 'asia' },
  { artist: 'sabi', country: 'Rusiya', region: 'cis_balkans' },
  { artist: 'tame impala', country: 'Avstraliya', region: 'oceania' },
  { artist: 'the neighbourhood', country: 'ABŞ', region: 'north_america' },
];

function normalizeArtist(artist: string): string {
  return artist
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function inferTrackGeography(artist: string): TrackGeography | undefined {
  const normalizedArtist = normalizeArtist(artist);
  return PERSONAL_ARTIST_GEOGRAPHY.find(({ artist: knownArtist }) =>
    normalizedArtist.includes(normalizeArtist(knownArtist))
  );
}

export function getTrackGeography(
  track: Pick<Track, 'id' | 'artist' | 'country' | 'region'>
): TrackGeography {
  const catalogGeography = WORLD_TRACK_GEO_BY_ID[track.id];
  const inferredGeography = inferTrackGeography(track.artist);
  return {
    country: track.country || catalogGeography?.country || inferredGeography?.country,
    region: track.region || catalogGeography?.region || inferredGeography?.region,
  };
}
