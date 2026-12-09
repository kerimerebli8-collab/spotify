import type { Track } from '../types';

export type GenreCluster =
  | 'pop'
  | 'electronic'
  | 'hiphop'
  | 'latin'
  | 'rock'
  | 'rnb'
  | 'classic';

export const GENRE_LABELS_AZ: Record<GenreCluster, string> = {
  pop: 'Pop',
  electronic: 'Elektron',
  hiphop: 'Hip-Hop',
  latin: 'Latin',
  rock: 'Rok',
  rnb: 'R&B / Soul',
  classic: 'Klassika',
};

export interface TrackTempoProfile {
  bpm: number;
  /** Beats per bar (4 for 4/4 pop/dance, 3 for 3/4 waltz like Golden Brown) */
  beatsPerBar: number;
  /** Bass weight 0.6 - 1.3 */
  bassWeight: number;
  /** High-frequency sparkle weight 0.6 - 1.2 */
  trebleWeight: number;
  /** Genre mood cluster used by Smart Shuffle & Share Card */
  genre: GenreCluster;
}

const KNOWN_TRACK_BPM_BY_ID: Record<string, Partial<TrackTempoProfile>> = {
  trk_yt_ki0Ocze98U8: { bpm: 104, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 0.95, genre: 'rnb' }, // One Dance
  trk_yt_166tsC3RUcc: { bpm: 102, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 1.0, genre: 'pop' }, // No Lie
  trk_yt_nkjEQ5QORuE: { bpm: 82, beatsPerBar: 4, bassWeight: 1.25, trebleWeight: 0.8, genre: 'latin' }, // Gata Only Slowed
  trk_yt_f8u6riOK3Qk: { bpm: 96, beatsPerBar: 3, bassWeight: 0.85, trebleWeight: 1.1, genre: 'classic' }, // Golden Brown
  trk_hit_01: { bpm: 171, beatsPerBar: 4, bassWeight: 1.1, trebleWeight: 1.15, genre: 'electronic' }, // Blinding Lights
  trk_hit_02: { bpm: 93, beatsPerBar: 4, bassWeight: 1.2, trebleWeight: 1.0, genre: 'rnb' }, // Starboy
  trk_hit_03: { bpm: 105, beatsPerBar: 4, bassWeight: 0.95, trebleWeight: 1.05, genre: 'pop' }, // BIRDS OF A FEATHER
  trk_hit_04: { bpm: 104, beatsPerBar: 4, bassWeight: 1.05, trebleWeight: 1.05, genre: 'pop' }, // Espresso
  trk_hit_05: { bpm: 79, beatsPerBar: 4, bassWeight: 0.85, trebleWeight: 0.95, genre: 'pop' }, // Die With A Smile
  trk_hit_06: { bpm: 149, beatsPerBar: 4, bassWeight: 1.1, trebleWeight: 1.15, genre: 'pop' }, // APT.
  trk_hit_07: { bpm: 174, beatsPerBar: 4, bassWeight: 0.95, trebleWeight: 1.1, genre: 'pop' }, // As It Was
  trk_hit_08: { bpm: 118, beatsPerBar: 4, bassWeight: 1.05, trebleWeight: 1.0, genre: 'pop' }, // Flowers
  trk_hit_09: { bpm: 96, beatsPerBar: 4, bassWeight: 1.1, trebleWeight: 0.95, genre: 'pop' }, // Shape of You
  trk_hit_10: { bpm: 103, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 1.1, genre: 'pop' }, // Levitating
  trk_hit_11: { bpm: 124, beatsPerBar: 4, bassWeight: 1.2, trebleWeight: 1.05, genre: 'electronic' }, // Dont Start Now
  trk_hit_15: { bpm: 125, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 1.05, genre: 'rock' }, // Believer
  trk_hit_16: { bpm: 77, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 1.0, genre: 'rock' }, // Enemy
  trk_hit_18: { bpm: 81, beatsPerBar: 4, bassWeight: 1.05, trebleWeight: 1.0, genre: 'electronic' }, // Heat Waves
  trk_hit_20: { bpm: 89, beatsPerBar: 4, bassWeight: 1.05, trebleWeight: 0.95, genre: 'rnb' }, // Kill Bill
  trk_hit_21: { bpm: 101, beatsPerBar: 4, bassWeight: 1.25, trebleWeight: 0.95, genre: 'hiphop' }, // Not Like Us
  trk_hit_22: { bpm: 96, beatsPerBar: 4, bassWeight: 1.1, trebleWeight: 1.0, genre: 'rnb' }, // All The Stars
  trk_hit_23: { bpm: 148, beatsPerBar: 4, bassWeight: 1.3, trebleWeight: 1.05, genre: 'hiphop' }, // FE!N
  trk_hit_24: { bpm: 77, beatsPerBar: 4, bassWeight: 1.2, trebleWeight: 0.95, genre: 'hiphop' }, // Gods Plan
  trk_hit_25: { bpm: 86, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 0.95, genre: 'hiphop' }, // Lose Yourself
  trk_hit_26: { bpm: 84, beatsPerBar: 4, bassWeight: 1.1, trebleWeight: 0.9, genre: 'hiphop' }, // Mockingbird
  trk_hit_27: { bpm: 68, beatsPerBar: 4, bassWeight: 1.0, trebleWeight: 0.9, genre: 'rock' }, // I Wanna Be Yours
  trk_hit_28: { bpm: 85, beatsPerBar: 4, bassWeight: 1.2, trebleWeight: 0.85, genre: 'rock' }, // Do I Wanna Know?
  trk_hit_29: { bpm: 124, beatsPerBar: 4, bassWeight: 1.05, trebleWeight: 1.0, genre: 'rock' }, // Sweater Weather
  trk_hit_30: { bpm: 117, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 1.05, genre: 'electronic' }, // The Less I Know The Better
  trk_hit_31: { bpm: 138, beatsPerBar: 4, bassWeight: 1.0, trebleWeight: 1.1, genre: 'classic' }, // Viva La Vida
  trk_hit_37: { bpm: 89, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 1.0, genre: 'latin' }, // Despacito
  trk_hit_38: { bpm: 107, beatsPerBar: 4, bassWeight: 1.2, trebleWeight: 1.0, genre: 'latin' }, // Titi Me Pregunto
  trk_hit_39: { bpm: 128, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 1.05, genre: 'latin' }, // Si Antes Te Hubiera Conocido
  trk_hit_40: { bpm: 122, beatsPerBar: 4, bassWeight: 1.2, trebleWeight: 1.1, genre: 'electronic' }, // Alors on danse
  trk_hit_41: { bpm: 114, beatsPerBar: 4, bassWeight: 1.05, trebleWeight: 1.0, genre: 'pop' }, // Derniere danse
  trk_hit_42: { bpm: 128, beatsPerBar: 4, bassWeight: 1.25, trebleWeight: 1.15, genre: 'electronic' }, // Im Good (Blue)
  trk_hit_43: { bpm: 124, beatsPerBar: 4, bassWeight: 1.2, trebleWeight: 1.1, genre: 'electronic' }, // One Kiss
  trk_hit_44: { bpm: 124, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 1.15, genre: 'electronic' }, // Wake Me Up
  trk_hit_45: { bpm: 116, beatsPerBar: 4, bassWeight: 1.05, trebleWeight: 1.1, genre: 'electronic' }, // Get Lucky
  trk_hit_50: { bpm: 72, beatsPerBar: 4, bassWeight: 0.9, trebleWeight: 1.1, genre: 'classic' }, // Bohemian Rhapsody
  trk_hit_85: { bpm: 105, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 1.15, genre: 'electronic' }, // Midnight City
  trk_hit_86: { bpm: 127, beatsPerBar: 4, bassWeight: 1.25, trebleWeight: 1.1, genre: 'electronic' }, // Nanana
  trk_hit_90: { bpm: 129, beatsPerBar: 4, bassWeight: 1.2, trebleWeight: 1.15, genre: 'electronic' }, // Dont You Worry Child
  trk_hit_91: { bpm: 126, beatsPerBar: 4, bassWeight: 1.2, trebleWeight: 1.2, genre: 'electronic' }, // Levels
  trk_hit_92: { bpm: 90, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 1.1, genre: 'electronic' }, // Faded
  trk_hit_103: { bpm: 117, beatsPerBar: 4, bassWeight: 1.15, trebleWeight: 1.1, genre: 'rock' }, // Smells Like Teen Spirit
  trk_hit_108: { bpm: 117, beatsPerBar: 4, bassWeight: 1.2, trebleWeight: 1.05, genre: 'classic' }, // Billie Jean
};

function hashTrackSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function inferGenreFromMetadata(text: string): GenreCluster {
  if (
    /guetta|avicii|calvin harris|daft punk|chainsmokers|disclosure|peggy gou|fred again|alan walker|swedish house|m83|stromae|tame impala|alok|robin schulz|purple disco|inna|alexandra stan|edward maya|o-zone|dan balan|kygo|zivert|creepy nuts|yoasobi|aespa|newjeans|blackpink|electronic|house|techno|remix/.test(
      text
    )
  ) {
    return 'electronic';
  }
  if (
    /kendrick|eminem|travis scott|drake|j\. cole|future|metro boomin|tyler|post malone|sagopa|ceza|ezhel|lvbel|miyagi|skryptonite|scriptonite|basta|macan|central cee|ap dhillon|shubh|sidhu|hanumankind|karan aujla|rap|hip-hop/.test(
      text
    )
  ) {
    return 'hiphop';
  }
  if (
    /bad bunny|karol g|shakira|luis fonsi|feid|rosalia|j balvin|floyymenor|gata only|despacito|maluma|rauw alejandro|peso pluma|anitta|daddy yankee|manuel turizo|bizarrap|ozuna|michel telo|mc kevin|seu jorge|enrique|alvaro soler|reggaeton|latin/.test(
      text
    )
  ) {
    return 'latin';
  }
  if (
    /nirvana|linkin park|radiohead|arctic monkeys|red hot chili|killers|imagine dragons|neighbourhood|rammstein|duman|mor ve otesi|teoman|maneskin|soda stereo|kino|zemfira|okean elzy|rock/.test(
      text
    )
  ) {
    return 'rock';
  }
  if (
    /weeknd|sza|frank ocean|tyla|rema|burna boy|wizkid|davido|asake|ayra starr|ckay|omah lay|tems|kizz daniel|fireboy|jony|jah khalib|rauf & faik|hammali|semicenk|r&b|soul/.test(
      text
    )
  ) {
    return 'rnb';
  }
  if (
    /queen|michael jackson|fleetwood mac|police|coldplay|adele|hozier|stranglers|sezen aksu|baris manco|alim qasimov|eyyub yaqubov|zulfiyya|edith piaf|laura pausini|eros ramazzotti|toto cutugno|ricchi|abba|a-ha|fairuz|amr diab|arijit|rahman|goran bregovic/.test(
      text
    )
  ) {
    return 'classic';
  }
  return 'pop';
}

export function getTrackTempoProfile(track: Track | null): TrackTempoProfile {
  if (!track) {
    return { bpm: 110, beatsPerBar: 4, bassWeight: 1, trebleWeight: 1, genre: 'pop' };
  }

  const lower = `${track.title} ${track.artist} ${track.album || ''}`.toLowerCase();
  const inferredGenre = inferGenreFromMetadata(lower);

  const preset = KNOWN_TRACK_BPM_BY_ID[track.id];
  if (preset) {
    return {
      bpm: preset.bpm ?? 112,
      beatsPerBar: preset.beatsPerBar ?? 4,
      bassWeight: preset.bassWeight ?? 1.05,
      trebleWeight: preset.trebleWeight ?? 1.0,
      genre: preset.genre ?? inferredGenre,
    };
  }

  const seed = hashTrackSeed(`${track.id}:${track.title}`);

  if (lower.includes('slowed') || lower.includes('reverb') || lower.includes('acoustic')) {
    return {
      bpm: 76 + (seed % 18),
      beatsPerBar: 4,
      bassWeight: lower.includes('slowed') ? 1.2 : 0.8,
      trebleWeight: 0.85,
      genre: inferredGenre,
    };
  }

  if (inferredGenre === 'electronic') {
    return {
      bpm: 120 + (seed % 14),
      beatsPerBar: 4,
      bassWeight: 1.2,
      trebleWeight: 1.15,
      genre: 'electronic',
    };
  }

  if (inferredGenre === 'hiphop') {
    return {
      bpm: 84 + (seed % 24),
      beatsPerBar: 4,
      bassWeight: 1.22,
      trebleWeight: 0.95,
      genre: 'hiphop',
    };
  }

  if (inferredGenre === 'latin') {
    return {
      bpm: 92 + (seed % 22),
      beatsPerBar: 4,
      bassWeight: 1.2,
      trebleWeight: 1.02,
      genre: 'latin',
    };
  }

  if (inferredGenre === 'rock') {
    return {
      bpm: 105 + (seed % 32),
      beatsPerBar: 4,
      bassWeight: 1.1,
      trebleWeight: 1.1,
      genre: 'rock',
    };
  }

  return {
    bpm: 94 + (seed % 34),
    beatsPerBar: 4,
    bassWeight: 1.05,
    trebleWeight: 1.0,
    genre: inferredGenre,
  };
}

const COMPATIBLE_GENRES: Record<GenreCluster, GenreCluster[]> = {
  pop: ['rnb', 'electronic', 'latin'],
  electronic: ['pop', 'latin', 'rnb'],
  hiphop: ['rnb', 'latin', 'pop'],
  latin: ['pop', 'hiphop', 'electronic'],
  rock: ['classic', 'electronic', 'pop'],
  rnb: ['pop', 'hiphop', 'classic'],
  classic: ['rock', 'pop', 'rnb'],
};

function computeTrackMoodDistance(a: TrackTempoProfile, b: TrackTempoProfile, sameArtist: boolean): number {
  // Direct BPM difference + harmonic double/half-time tolerance (e.g., 85 vs 170)
  const rawDiff = Math.abs(a.bpm - b.bpm);
  const doubleDiff = Math.min(Math.abs(a.bpm * 2 - b.bpm), Math.abs(a.bpm - b.bpm * 2));
  const tempoCost = Math.min(rawDiff, doubleDiff * 1.15);

  let genrePenalty = 0;
  if (a.genre === b.genre) {
    genrePenalty = 0;
  } else if (COMPATIBLE_GENRES[a.genre].includes(b.genre)) {
    genrePenalty = 16;
  } else {
    genrePenalty = 42;
  }

  const energyDiff = Math.abs(a.bassWeight - b.bassWeight) * 18;
  // Slightly penalize back-to-back tracks by the exact same artist unless pool is tiny
  const artistRepeatPenalty = sameArtist ? 12 : 0;

  return tempoCost + genrePenalty + energyDiff + artistRepeatPenalty;
}

/**
 * Intelligently reorders the queue by chaining tracks with matching tempo (BPM)
 * and genre clusters so the listening mood transitions smoothly.
 */
export function buildSmartShuffleQueue(anchorTrack: Track | null, poolTracks: Track[]): string[] {
  if (poolTracks.length === 0) return [];
  if (poolTracks.length === 1) return [poolTracks[0].id];

  const start = anchorTrack && poolTracks.some((t) => t.id === anchorTrack.id)
    ? anchorTrack
    : poolTracks[0];

  const profileMap = new Map<string, TrackTempoProfile>();
  for (const t of poolTracks) {
    profileMap.set(t.id, getTrackTempoProfile(t));
  }

  const remaining = poolTracks.filter((t) => t.id !== start.id);
  const orderedIds: string[] = [start.id];
  let current = start;

  while (remaining.length > 0) {
    const currProfile = profileMap.get(current.id)!;
    const currArtist = current.artist.trim().toLowerCase();

    const scored = remaining.map((candidate, index) => {
      const candProfile = profileMap.get(candidate.id)!;
      const sameArtist = candidate.artist.trim().toLowerCase() === currArtist;
      const dist = computeTrackMoodDistance(currProfile, candProfile, sameArtist);
      return { candidate, index, dist };
    });

    scored.sort((x, y) => x.dist - y.dist);

    // Pick randomly among the top 3 closest mood/tempo matches for organic variety
    const topBandCount = Math.min(3, scored.length);
    const chosenIdx = Math.floor(Math.random() * topBandCount);
    const picked = scored[chosenIdx].candidate;

    orderedIds.push(picked.id);
    const removePos = remaining.findIndex((t) => t.id === picked.id);
    remaining.splice(removePos, 1);
    current = picked;
  }

  return orderedIds;
}
