import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import type { Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();
const AUDIO_STORAGE_DIR = path.join(ROOT_DIR, 'data', 'audio');
const CATALOG_CACHE_PATH = path.join(ROOT_DIR, 'data', 'catalog_cache.json');
const FALLBACK_ARTWORK_PATH = path.join(
  ROOT_DIR,
  'src',
  'assets',
  'images',
  'cover_night_drive_1795091306640.jpg'
);
fs.mkdirSync(AUDIO_STORAGE_DIR, { recursive: true });

interface FirebaseConfigFile {
  projectId: string;
}

const LYRICS_CACHE_PATH = path.join(ROOT_DIR, 'data', 'lyrics_cache.json');
const AI_LYRICS_CACHE_PATH = path.join(ROOT_DIR, 'data', 'ai_lyrics_cache.json');
const AI_PLAYLISTS_CACHE_PATH = path.join(ROOT_DIR, 'data', 'ai_playlists_cache.json');

interface CatalogResolveEntry {
  previewUrl: string;
  artworkUrl: string;
  trackName: string;
  artistName: string;
  collectionName: string;
  durationSec: number;
  youtubeId?: string;
  youtubeIds?: string[];
  ytResolvedAt?: number;
  cachedAt: number;
}

interface LyricsCacheEntry {
  plainLyrics: string | null;
  syncedLyrics: string | null;
  cachedAt: number;
}

interface AiLyricsSource {
  title: string;
  uri: string;
}

interface AiLyricsCacheEntry {
  lyrics: string;
  sources: AiLyricsSource[];
  model: string;
  cachedAt: number;
}

interface CuratedPlaylistResult {
  id: string;
  autoType: 'weekly_discovery' | 'frequently_played' | 'taste_mix';
  name: string;
  description: string;
  trackIds: string[];
}

interface AiPlaylistsCacheEntry {
  playlists: CuratedPlaylistResult[];
  model: string;
  cachedAt: number;
}

function getFirebaseProjectId(): string {
  const configPath = path.join(ROOT_DIR, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(raw) as FirebaseConfigFile;
  return parsed.projectId;
}

const FIREBASE_PROJECT_ID = getFirebaseProjectId();

let catalogCache: Record<string, CatalogResolveEntry> = {};
try {
  if (fs.existsSync(CATALOG_CACHE_PATH)) {
    catalogCache = JSON.parse(fs.readFileSync(CATALOG_CACHE_PATH, 'utf8')) as Record<
      string,
      CatalogResolveEntry
    >;
  }
} catch {
  catalogCache = {};
}

let lyricsCache: Record<string, LyricsCacheEntry> = {};
try {
  if (fs.existsSync(LYRICS_CACHE_PATH)) {
    lyricsCache = JSON.parse(fs.readFileSync(LYRICS_CACHE_PATH, 'utf8')) as Record<
      string,
      LyricsCacheEntry
    >;
  }
} catch {
  lyricsCache = {};
}

let aiLyricsCache: Record<string, AiLyricsCacheEntry> = {};
try {
  if (fs.existsSync(AI_LYRICS_CACHE_PATH)) {
    aiLyricsCache = JSON.parse(fs.readFileSync(AI_LYRICS_CACHE_PATH, 'utf8')) as Record<
      string,
      AiLyricsCacheEntry
    >;
  }
} catch {
  aiLyricsCache = {};
}

let aiPlaylistsCache: Record<string, AiPlaylistsCacheEntry> = {};
try {
  if (fs.existsSync(AI_PLAYLISTS_CACHE_PATH)) {
    aiPlaylistsCache = JSON.parse(fs.readFileSync(AI_PLAYLISTS_CACHE_PATH, 'utf8')) as Record<
      string,
      AiPlaylistsCacheEntry
    >;
  }
} catch {
  aiPlaylistsCache = {};
}

function saveCatalogCache() {
  try {
    fs.writeFileSync(CATALOG_CACHE_PATH, JSON.stringify(catalogCache, null, 2));
  } catch {
    // ignore non-fatal cache persistence errors
  }
}

function saveLyricsCache() {
  try {
    fs.writeFileSync(LYRICS_CACHE_PATH, JSON.stringify(lyricsCache, null, 2));
  } catch {
    // ignore
  }
}

function saveAiLyricsCache() {
  try {
    fs.writeFileSync(AI_LYRICS_CACHE_PATH, JSON.stringify(aiLyricsCache, null, 2));
  } catch {
    // ignore
  }
}

function saveAiPlaylistsCache() {
  try {
    fs.writeFileSync(AI_PLAYLISTS_CACHE_PATH, JSON.stringify(aiPlaylistsCache, null, 2));
  } catch {
    // ignore
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseClockDuration(text: string): number {
  const parts = text
    .trim()
    .split(':')
    .map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

interface CollectedYtVideo {
  id: string;
  title: string;
  channel: string;
  durationSec: number;
}

function collectYtVideos(node: unknown, out: CollectedYtVideo[] = []): CollectedYtVideo[] {
  if (!node || typeof node !== 'object') return out;
  const obj = node as Record<string, unknown>;
  if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
    const vr = obj.videoRenderer as {
      videoId?: string;
      title?: { runs?: Array<{ text?: string }> };
      ownerText?: { runs?: Array<{ text?: string }> };
      lengthText?: { simpleText?: string };
    };
    if (vr.videoId && /^[a-zA-Z0-9_\-]{11}$/.test(vr.videoId) && vr.lengthText?.simpleText) {
      const dur = parseClockDuration(vr.lengthText.simpleText);
      if (dur >= 55 && dur <= 900) {
        out.push({
          id: vr.videoId,
          title: (vr.title?.runs || []).map((r) => r.text || '').join(''),
          channel: (vr.ownerText?.runs || []).map((r) => r.text || '').join(''),
          durationSec: dur,
        });
      }
    }
  }
  if (Array.isArray(node)) {
    for (const item of node) collectYtVideos(item, out);
  } else {
    for (const k of Object.keys(obj)) {
      if (k !== 'videoRenderer') collectYtVideos(obj[k], out);
    }
  }
  return out;
}

async function isYoutubeEmbeddable(videoId: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const resp = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    return resp.ok;
  } catch {
    return false;
  }
}

async function resolveYouTubeCandidates(
  query: string
): Promise<{ ids: string[]; durationSec: number }> {
  try {
    const searchQ = /\bslowed\b/i.test(query) ? query : `${query} official audio`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQ)}`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!resp.ok) return { ids: [], durationSec: 0 };
    const html = await resp.text();
    const marker = 'var ytInitialData = ';
    const idx = html.indexOf(marker);
    if (idx === -1) return { ids: [], durationSec: 0 };
    const rest = html.slice(idx + marker.length);
    const endIdx = rest.indexOf(';</script>');
    if (endIdx === -1) return { ids: [], durationSec: 0 };

    const data = JSON.parse(rest.slice(0, endIdx)) as unknown;
    const rawList = collectYtVideos(data);
    if (rawList.length === 0) return { ids: [], durationSec: 0 };

    const seen = new Set<string>();
    const deduped = rawList.filter((v) => {
      if (seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });

    const scored = deduped
      .map((v, idxOrder) => {
        const lower = `${v.title} ${v.channel}`.toLowerCase();
        let score = 20 - idxOrder;
        if (/official audio|audio|topic|provided to youtube/.test(lower)) score += 22;
        if (/lyrics|lyric/.test(lower)) score += 10;
        if (/official video|music video/.test(lower)) score += 6;
        if (/reaction|karaoke|instrumental|cover|lesson|tutorial|1 hour|loop|podcast/.test(lower)) {
          score -= 30;
        }
        return { ...v, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    const embedChecks = await Promise.all(
      scored.map(async (item) => ({
        item,
        ok: await isYoutubeEmbeddable(item.id),
      }))
    );
    const embeddable = embedChecks.filter((c) => c.ok).map((c) => c.item);
    const finalPool = embeddable.length > 0 ? embeddable : scored;

    return {
      ids: finalPool.slice(0, 4).map((v) => v.id),
      durationSec: finalPool[0]?.durationSec || 0,
    };
  } catch {
    return { ids: [], durationSec: 0 };
  }
}

async function resolveItunesItem(query: string): Promise<CatalogResolveEntry | null> {
  const key = query.trim().toLowerCase();
  if (!key) return null;

  const existing = catalogCache[key];
  if (existing && Date.now() - existing.cachedAt < 24 * 60 * 60 * 1000 && existing.artworkUrl) {
    return existing;
  }

  try {
    const resp = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&limit=1`
    );
    if (!resp.ok) return existing || null;
    const json = (await resp.json()) as {
      results?: Array<{
        previewUrl?: string;
        artworkUrl100?: string;
        trackName?: string;
        artistName?: string;
        collectionName?: string;
        trackTimeMillis?: number;
      }>;
    };
    const item = json.results?.[0];
    if (!item) return existing || null;

    const artworkUrl = item.artworkUrl100
      ? item.artworkUrl100.replace(/100x100bb/g, '600x600bb')
      : '';
    const entry: CatalogResolveEntry = {
      previewUrl: item.previewUrl || existing?.previewUrl || '',
      artworkUrl: artworkUrl || existing?.artworkUrl || '',
      trackName: item.trackName || query,
      artistName: item.artistName || '',
      collectionName: item.collectionName || '',
      durationSec: item.trackTimeMillis
        ? Math.round(item.trackTimeMillis / 1000)
        : existing?.durationSec || 0,
      youtubeId: existing?.youtubeId,
      youtubeIds: existing?.youtubeIds,
      ytResolvedAt: existing?.ytResolvedAt,
      cachedAt: Date.now(),
    };
    catalogCache[key] = entry;
    saveCatalogCache();
    return entry;
  } catch {
    return existing || null;
  }
}

async function resolveCatalogItem(
  query: string,
  includeFullYoutube = true
): Promise<CatalogResolveEntry | null> {
  const key = query.trim().toLowerCase();
  if (!key) return null;

  const existing = catalogCache[key];
  const hasFreshYoutube =
    existing &&
    existing.youtubeIds &&
    existing.youtubeIds.length > 0 &&
    existing.ytResolvedAt &&
    Date.now() - existing.ytResolvedAt < 24 * 60 * 60 * 1000;

  if (existing && (!includeFullYoutube || hasFreshYoutube)) {
    return existing;
  }

  const [itunesResult, ytResult] = await Promise.all([
    resolveItunesItem(query),
    includeFullYoutube ? resolveYouTubeCandidates(query) : Promise.resolve({ ids: [], durationSec: 0 }),
  ]);

  if (!itunesResult && ytResult.ids.length === 0) {
    return existing || null;
  }

  const merged: CatalogResolveEntry = {
    previewUrl: itunesResult?.previewUrl || existing?.previewUrl || '',
    artworkUrl: itunesResult?.artworkUrl || existing?.artworkUrl || '',
    trackName: itunesResult?.trackName || existing?.trackName || query,
    artistName: itunesResult?.artistName || existing?.artistName || '',
    collectionName: itunesResult?.collectionName || existing?.collectionName || '',
    durationSec: ytResult.durationSec || itunesResult?.durationSec || existing?.durationSec || 210,
    youtubeId: ytResult.ids[0] || existing?.youtubeId,
    youtubeIds: ytResult.ids.length > 0 ? ytResult.ids : existing?.youtubeIds,
    ytResolvedAt: ytResult.ids.length > 0 ? Date.now() : existing?.ytResolvedAt,
    cachedAt: Date.now(),
  };

  catalogCache[key] = merged;
  saveCatalogCache();
  return merged;
}

function isAllowedAppleCdnHost(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host.endsWith('.apple.com') ||
      host.endsWith('.mzstatic.com') ||
      host === 'itunes.apple.com'
    );
  } catch {
    return false;
  }
}

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase public certificates');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

function base64UrlToBuffer(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
}

async function verifyFirebaseToken(token: string): Promise<VerifiedFirebaseUser | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();

    const sigBuffer = base64UrlToBuffer(sigB64);
    const isValidSig = verifier.verify(cert, sigBuffer);
    if (!isValidSig) return null;

    const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8')) as {
      aud?: string;
      iss?: string;
      exp?: number;
      iat?: number;
      sub?: string;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (!payload.exp || payload.exp <= nowSec) return null;
    if (!payload.sub || !/^[a-zA-Z0-9_\-]+$/.test(payload.sub)) return null;
    if (payload.email_verified !== true) return null;

    return { uid: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.length > 20) {
    return queryToken;
  }
  return null;
}

const SAFE_ID_REGEX = /^[a-zA-Z0-9_\-]{1,128}$/;

function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.mp3') return 'audio/mpeg';
  if (ext === '.wav') return 'audio/wav';
  if (ext === '.m4a' || ext === '.mp4') return 'audio/mp4';
  if (ext === '.ogg') return 'audio/ogg';
  if (ext === '.flac') return 'audio/flac';
  if (ext === '.aac') return 'audio/aac';
  return 'audio/mpeg';
}

function findUserAudioFile(uid: string, trackId: string): string | null {
  const userDir = path.join(AUDIO_STORAGE_DIR, uid);
  if (!fs.existsSync(userDir)) return null;
  const entries = fs.readdirSync(userDir);
  const match = entries.find((f) => f === trackId || f.startsWith(`${trackId}.`));
  return match ? path.join(userDir, match) : null;
}

function extractYoutubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (/^[a-zA-Z0-9_\-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_\-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_\-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'shorts' || parts[0] === 'embed') && /^[a-zA-Z0-9_\-]{11}$/.test(parts[1] || '')) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

function parseYouTubeTitle(rawTitle: string, authorName: string): { title: string; artist: string } {
  const cleaned = rawTitle
    .replace(/\((?:Official\s*(?:Video|Audio|Music Video|Lyric Video)|Lyrics?|Audio|Slowed.*?|HD|4K)\)/gi, '')
    .replace(/\[(?:Official.*?|Lyrics.*?)\]/gi, '')
    .trim();
  const split = cleaned.split(/\s+[-–—]\s+/);
  if (split.length >= 2) {
    return {
      artist: split[0].trim().slice(0, 140) || authorName.slice(0, 140) || 'YouTube İfaçısı',
      title: split.slice(1).join(' - ').trim().slice(0, 140) || cleaned.slice(0, 140),
    };
  }
  return {
    title: cleaned.slice(0, 140) || rawTitle.slice(0, 140) || 'YouTube Mahnısı',
    artist: authorName.slice(0, 140) || 'YouTube İfaçısı',
  };
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 150 * 1024 * 1024,
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'menim-musiqim-audio' });
  });

  // Resolve full-length YouTube stream IDs + official catalog M4A fallback & album cover
  app.get('/api/catalog/resolve', async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q || q.length > 200) {
      res.status(400).json({ error: 'Valid query q is required' });
      return;
    }
    const resolved = await resolveCatalogItem(q, true);
    if (!resolved) {
      res.status(404).json({ error: 'Track audio stream not found' });
      return;
    }
    res.json({
      ...resolved,
      proxiedAudioUrl: resolved.previewUrl
        ? `/api/catalog/audio-proxy?url=${encodeURIComponent(resolved.previewUrl)}`
        : '',
    });
  });

  // Fetch real song lyrics via lrclib.net with local JSON cache
  app.get('/api/catalog/lyrics', async (req: Request, res: Response) => {
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';
    const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
    if (!title || title.length > 200) {
      res.status(400).json({ error: 'Title is required' });
      return;
    }
    const cleanTitle = title
      .replace(/\(feat\.[^)]+\)/gi, '')
      .replace(/\(with [^)]+\)/gi, '')
      .replace(/\(slowed.*?\)/gi, '')
      .trim();
    const cleanArtist = artist.split(/[&,]/)[0].trim();
    const key = `${cleanArtist.toLowerCase()}::${cleanTitle.toLowerCase()}`;

    const cached = lyricsCache[key];
    if (cached && Date.now() - cached.cachedAt < 7 * 24 * 60 * 60 * 1000) {
      res.json({
        plainLyrics: cached.plainLyrics,
        syncedLyrics: cached.syncedLyrics,
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const url = `https://lrclib.net/api/search?q=${encodeURIComponent(
        `${cleanArtist} ${cleanTitle}`.trim()
      )}`;
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!resp.ok) {
        res.json({ plainLyrics: null, syncedLyrics: null });
        return;
      }
      const list = (await resp.json()) as Array<{
        plainLyrics?: string;
        syncedLyrics?: string;
        trackName?: string;
        artistName?: string;
      }>;
      const best =
        list.find((item) => Boolean(item.syncedLyrics || item.plainLyrics)) || list[0] || null;

      const entry: LyricsCacheEntry = {
        plainLyrics: best?.plainLyrics || null,
        syncedLyrics: best?.syncedLyrics || null,
        cachedAt: Date.now(),
      };
      lyricsCache[key] = entry;
      saveLyricsCache();
      res.json({
        plainLyrics: entry.plainLyrics,
        syncedLyrics: entry.syncedLyrics,
      });
    } catch {
      res.json({ plainLyrics: null, syncedLyrics: null });
    }
  });

  // Find song lyrics via Gemini AI (+ Google Search grounding) by song title
  app.post('/api/lyrics/ai', async (req: Request, res: Response) => {
    const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const rawArtist = typeof req.body?.artist === 'string' ? req.body.artist.trim() : '';
    const rawAlbum = typeof req.body?.album === 'string' ? req.body.album.trim() : '';
    const rawCountry = typeof req.body?.country === 'string' ? req.body.country.trim() : '';
    const forceRefresh = Boolean(req.body?.forceRefresh);

    if (!rawTitle || rawTitle.length > 200) {
      res.status(400).json({ error: 'Mahnı başlığı tələb olunur.' });
      return;
    }

    const cleanTitle = rawTitle
      .replace(/\.(mp3|wav|m4a|ogg|flac|aac)$/i, '')
      .replace(/\(feat\.[^)]+\)/gi, '')
      .replace(/\(with [^)]+\)/gi, '')
      .replace(/\(slowed.*?\)/gi, '')
      .trim() || rawTitle;
    const cleanArtist = rawArtist.split(/[&,]/)[0].trim();
    const cacheKey = `${cleanArtist.toLowerCase()}::${cleanTitle.toLowerCase()}`;

    if (!forceRefresh) {
      const cached = aiLyricsCache[cacheKey];
      if (cached && Date.now() - cached.cachedAt < 14 * 24 * 60 * 60 * 1000) {
        res.json({
          found: true,
          lyrics: cached.lyrics,
          sources: cached.sources,
          model: cached.model,
          cached: true,
        });
        return;
      }
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API açarı tapılmadı. Settings > Secrets bölməsindən GEMINI_API_KEY təyin olunduğunu yoxlayın.',
      });
      return;
    }

    try {
      const prompt = [
        `Find and return the accurate full song lyrics for the song titled "${cleanTitle}"`,
        cleanArtist ? ` by artist "${cleanArtist}"` : '',
        rawAlbum ? ` (album: "${rawAlbum}")` : '',
        rawCountry ? ` (country/region: "${rawCountry}")` : '',
        '. Keep the lyrics in their original language, cleanly formatted into verses and chorus stanzas. Output ONLY the song lyrics text without markdown fences or commentary. If the track is purely instrumental or authentic lyrics cannot be found, reply strictly with: LYRICS_NOT_FOUND',
      ].join('');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a dedicated music lyrics assistant. Return authentic song lyrics formatted cleanly with line breaks between stanzas. Never invent or fabricate lyrics; if the track is instrumental or lyrics cannot be verified, output LYRICS_NOT_FOUND.',
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const rawText = (response.text ?? '').trim();
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources: AiLyricsSource[] = [];
      const seenUris = new Set<string>();
      for (const ch of chunks) {
        const web = ch?.web;
        if (web?.uri && !seenUris.has(web.uri)) {
          seenUris.add(web.uri);
          sources.push({
            title: web.title || web.uri,
            uri: web.uri,
          });
        }
      }

      if (!rawText || /LYRICS_NOT_FOUND/i.test(rawText)) {
        res.json({
          found: false,
          lyrics: null,
          sources: sources.slice(0, 4),
          model: 'gemini-4-hydrogen',
        });
        return;
      }

      const cleanedLyrics = rawText
        .replace(/^```[a-z]*\n?/i, '')
        .replace(/\n?```$/i, '')
        .trim();

      aiLyricsCache[cacheKey] = {
        lyrics: cleanedLyrics,
        sources: sources.slice(0, 4),
        model: 'gemini-4-hydrogen',
        cachedAt: Date.now(),
      };
      saveAiLyricsCache();

      res.json({
        found: true,
        lyrics: cleanedLyrics,
        sources: sources.slice(0, 4),
        model: 'gemini-4-hydrogen',
        cached: false,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI sorğusu zamanı xəta baş verdi.';
      console.error('Gemini AI lyrics error:', err);
      const isQuota = /RESOURCE_EXHAUSTED|429/i.test(msg);
      const isAuth = /PERMISSION_DENIED|API_KEY_INVALID|403|401/i.test(msg);
      const status = isQuota ? 429 : isAuth ? 403 : 502;
      const friendly = isQuota
        ? 'AI sorğu limiti doldu. Bir qədər sonra yenidən cəhd edin.'
        : isAuth
          ? 'Gemini API açarı etibarsızdır və ya icazəsi yoxdur (Settings > Secrets bölməsini yoxlayın).'
          : 'AI ilə mahnı sözləri tapılarkən xəta baş verdi. Yenidən cəhd edin.';
      res.status(status).json({ error: friendly, details: msg });
    }
  });

  // Curate personalized auto-updating playlists via Gemini AI based on listening habits
  app.post('/api/playlists/ai-curate', async (req: Request, res: Response) => {
    interface CompactCatalogTrack {
      id: string;
      title: string;
      artist: string;
      genre?: string;
      bpm?: number;
      country?: string;
      playCount?: number;
      isFavorite?: boolean;
    }

    const rawCatalog = Array.isArray(req.body?.catalog)
      ? (req.body.catalog as CompactCatalogTrack[])
      : [];
    const habitSummary =
      req.body?.habitSummary && typeof req.body.habitSummary === 'object'
        ? (req.body.habitSummary as Record<string, unknown>)
        : {};
    const habitHash =
      typeof req.body?.habitHash === 'string' ? req.body.habitHash.slice(0, 128) : '';
    const forceRefresh = Boolean(req.body?.forceRefresh);

    const catalog = rawCatalog
      .filter((t) => t && typeof t.id === 'string' && typeof t.title === 'string')
      .slice(0, 360);

    if (catalog.length === 0) {
      res.status(400).json({ error: 'Pleylist yaratmaq üçün kitabxanada mahnı olmalıdır.' });
      return;
    }

    if (!forceRefresh && habitHash) {
      const cached = aiPlaylistsCache[habitHash];
      if (cached && Date.now() - cached.cachedAt < 12 * 60 * 60 * 1000) {
        res.json({
          playlists: cached.playlists,
          model: cached.model,
          cached: true,
        });
        return;
      }
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API açarı tapılmadı. Settings > Secrets bölməsindən GEMINI_API_KEY təyin olunduğunu yoxlayın.',
      });
      return;
    }

    const validIdSet = new Set(catalog.map((t) => t.id));
    const catalogLines = catalog
      .map(
        (t) =>
          `${t.id}|${t.title.slice(0, 50)}|${t.artist.slice(0, 35)}|${t.genre || 'pop'}|${
            t.bpm || 110
          }bpm|${t.country || 'Qlobal'}|plays:${t.playCount || 0}${t.isFavorite ? '|fav' : ''}`
      )
      .join('\n');

    try {
      const prompt = [
        'Analyze this listener profile and track catalog to curate 3 personalized, auto-updating playlists.',
        'All playlist names and descriptions MUST be written naturally in Azerbaijani (azərbaycan dili).',
        '',
        'LISTENER HABITS:',
        JSON.stringify(habitSummary),
        '',
        'AVAILABLE TRACKS (format: id|title|artist|genre|bpm|country|plays):',
        catalogLines,
        '',
        'REQUIREMENTS:',
        '1. "weeklyDiscoveries": Name MUST start with "Həftəlik kəşflər". Pick 16-20 track IDs that match the listener’s preferred genres/artists/countries/BPM mood, prioritizing fresh or unplayed tracks (plays:0) alongside hidden gems from similar regions.',
        '2. "frequentlyPlayed": Name MUST start with "Tez-tez dinlədikləriniz". Pick 12-20 track IDs led by tracks with highest plays, favorite status, and recent playback events, smoothly sequenced with complementary tracks if play history is still growing.',
        '3. "tasteMix": Give a creative short Azerbaijani title matching the listener’s dominant mood & time of day (e.g. "Gecə Elektron Axını" or "Gündüz Enerji Miksi"). Pick 15-20 track IDs tailored to their BPM & genre habits.',
        'Every trackId MUST come verbatim from the AVAILABLE TRACKS list above, with no duplicates inside a playlist.',
        'Each description must be concise (under 140 characters) in Azerbaijani explaining why these tracks fit the listener.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are an expert AI music curator for a Hi-Fi music streaming app called "Mənim Musiqim". Select only valid track IDs provided in the catalog and write natural, engaging Azerbaijani titles and descriptions.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              weeklyDiscoveries: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  trackIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['name', 'description', 'trackIds'],
              },
              frequentlyPlayed: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  trackIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['name', 'description', 'trackIds'],
              },
              tasteMix: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  trackIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['name', 'description', 'trackIds'],
              },
            },
            required: ['weeklyDiscoveries', 'frequentlyPlayed', 'tasteMix'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        weeklyDiscoveries?: { name?: string; description?: string; trackIds?: string[] };
        frequentlyPlayed?: { name?: string; description?: string; trackIds?: string[] };
        tasteMix?: { name?: string; description?: string; trackIds?: string[] };
      };

      const sanitizeIds = (raw: string[] | undefined): string[] => {
        const seen = new Set<string>();
        const clean: string[] = [];
        for (const id of raw || []) {
          if (typeof id === 'string' && validIdSet.has(id) && !seen.has(id)) {
            seen.add(id);
            clean.push(id);
          }
          if (clean.length >= 25) break;
        }
        return clean;
      };

      const rawPlaylists: CuratedPlaylistResult[] = [
        {
          id: 'pl_ai_weekly_discoveries',
          autoType: 'weekly_discovery',
          name: (parsed.weeklyDiscoveries?.name || 'Həftəlik kəşflər').trim().slice(0, 100),
          description: (
            parsed.weeklyDiscoveries?.description ||
            'Dinləmə zövqünüzə uyğun bu həftə üçün seçilmiş yeni kəşflər'
          )
            .trim()
            .slice(0, 300),
          trackIds: sanitizeIds(parsed.weeklyDiscoveries?.trackIds),
        },
        {
          id: 'pl_ai_frequently_played',
          autoType: 'frequently_played',
          name: (parsed.frequentlyPlayed?.name || 'Tez-tez dinlədikləriniz').trim().slice(0, 100),
          description: (
            parsed.frequentlyPlayed?.description ||
            'Ən çox qayıtdığınız treklər və sevimli ritmlərinizin axını'
          )
            .trim()
            .slice(0, 300),
          trackIds: sanitizeIds(parsed.frequentlyPlayed?.trackIds),
        },
        {
          id: 'pl_ai_taste_mix',
          autoType: 'taste_mix',
          name: (parsed.tasteMix?.name || 'AI Zövq və Temp Miksi').trim().slice(0, 100),
          description: (
            parsed.tasteMix?.description ||
            'Günün saatına və dinləmə tempinizə uyğun AI seçməsi'
          )
            .trim()
            .slice(0, 300),
          trackIds: sanitizeIds(parsed.tasteMix?.trackIds),
        },
      ];
      const playlists = rawPlaylists.filter((p) => p.trackIds.length > 0);

      if (playlists.length === 0) {
        res.status(502).json({
          error: 'AI pleylistlər üçün etibarlı mahnı siyahısı qaytarmadı. Yenidən cəhd edin.',
        });
        return;
      }

      if (habitHash) {
        aiPlaylistsCache[habitHash] = {
          playlists,
          model: 'gemini-4-hydrogen',
          cachedAt: Date.now(),
        };
        saveAiPlaylistsCache();
      }

      res.json({
        playlists,
        model: 'gemini-4-hydrogen',
        cached: false,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI pleylist sorğusu zamanı xəta baş verdi.';
      console.error('Gemini AI playlist curate error:', err);
      const isQuota = /RESOURCE_EXHAUSTED|429/i.test(msg);
      const isAuth = /PERMISSION_DENIED|API_KEY_INVALID|403|401/i.test(msg);
      const status = isQuota ? 429 : isAuth ? 403 : 502;
      const friendly = isQuota
        ? 'AI sorğu limiti doldu. Bir qədər sonra yenidən cəhd edin.'
        : isAuth
          ? 'Gemini API açarı etibarsızdır və ya icazəsi yoxdur (Settings > Secrets bölməsini yoxlayın).'
          : 'AI ilə avtomatik pleylistlər yaradılarkən xəta baş verdi.';
      res.status(status).json({ error: friendly, details: msg });
    }
  });

  // Proxy official Apple/iTunes M4A stream with range & CORS-safe headers for offline caching
  app.get('/api/catalog/audio-proxy', async (req: Request, res: Response) => {
    const targetUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!isAllowedAppleCdnHost(targetUrl)) {
      res.status(400).json({ error: 'Unsupported audio CDN host' });
      return;
    }
    try {
      const headers: Record<string, string> = {};
      if (req.headers.range) {
        headers.Range = req.headers.range;
      }
      const upstream = await fetch(targetUrl, { headers });
      res.status(upstream.status);
      const ct = upstream.headers.get('content-type') || 'audio/mp4';
      res.setHeader('Content-Type', ct);
      res.setHeader('Accept-Ranges', 'bytes');
      const cl = upstream.headers.get('content-length');
      if (cl) res.setHeader('Content-Length', cl);
      const cr = upstream.headers.get('content-range');
      if (cr) res.setHeader('Content-Range', cr);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.send(buf);
    } catch {
      res.status(502).json({ error: 'Failed to proxy audio stream' });
    }
  });

  // Serve real album artwork with guaranteed local fallback (zero broken images)
  app.get('/api/catalog/artwork', async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const yt = typeof req.query.yt === 'string' ? req.query.yt.trim() : '';

    try {
      if (q) {
        const resolved = await resolveItunesItem(q);
        if (resolved?.artworkUrl && isAllowedAppleCdnHost(resolved.artworkUrl)) {
          const imgResp = await fetch(resolved.artworkUrl);
          if (imgResp.ok) {
            res.setHeader('Content-Type', imgResp.headers.get('content-type') || 'image/jpeg');
            res.setHeader('Cache-Control', 'public, max-age=604800');
            res.send(Buffer.from(await imgResp.arrayBuffer()));
            return;
          }
        }
      }

      if (yt && /^[a-zA-Z0-9_\-]{11}$/.test(yt)) {
        const ytImg = await fetch(`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`);
        if (ytImg.ok) {
          res.setHeader('Content-Type', 'image/jpeg');
          res.setHeader('Cache-Control', 'public, max-age=604800');
          res.send(Buffer.from(await ytImg.arrayBuffer()));
          return;
        }
      }
    } catch {
      // fall through to local fallback cover
    }

    if (fs.existsSync(FALLBACK_ARTWORK_PATH)) {
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(FALLBACK_ARTWORK_PATH);
      return;
    }
    res.status(404).end();
  });

  // Extract metadata from any YouTube URL via YouTube oEmbed
  app.get('/api/youtube/info', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const youtubeId = extractYoutubeVideoId(rawUrl);
    if (!youtubeId) {
      res.status(400).json({ error: 'Keçərli YouTube linki daxil edin.' });
      return;
    }

    try {
      const oembedResp = await fetch(
        `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${youtubeId}&format=json`
      );
      if (!oembedResp.ok) {
        res.status(404).json({ error: 'YouTube videosu tapılmadı.' });
        return;
      }
      const data = (await oembedResp.json()) as { title?: string; author_name?: string };
      const parsed = parseYouTubeTitle(data.title || '', data.author_name || '');
      const catalog = await resolveCatalogItem(`${parsed.artist} ${parsed.title}`);

      res.json({
        youtubeId,
        title: parsed.title,
        artist: parsed.artist,
        album: catalog?.collectionName || 'YouTube',
        duration: catalog?.durationSec || 200,
        coverDataUrl: `/api/catalog/artwork?yt=${youtubeId}&q=${encodeURIComponent(
          `${parsed.artist} ${parsed.title}`
        )}`,
      });
    } catch {
      res.status(502).json({ error: 'YouTube məlumatları alına bilmədi.' });
    }
  });

  // Upload private user audio file for cross-device cloud streaming
  app.post('/api/audio/upload', upload.single('audio'), async (req: Request, res: Response) => {
    const token = extractToken(req);
    if (!token) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const user = await verifyFirebaseToken(token);
    if (!user) {
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }

    const trackId = typeof req.body?.trackId === 'string' ? req.body.trackId.trim() : '';
    if (!SAFE_ID_REGEX.test(trackId)) {
      res.status(400).json({ error: 'Invalid trackId' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Audio file is required' });
      return;
    }

    const originalExt = path.extname(req.file.originalname || '').toLowerCase();
    const allowedExts = new Set(['.mp3', '.wav', '.m4a', '.mp4', '.ogg', '.flac', '.aac']);
    const ext = allowedExts.has(originalExt) ? originalExt : '.mp3';

    const userDir = path.join(AUDIO_STORAGE_DIR, user.uid);
    fs.mkdirSync(userDir, { recursive: true });

    const existing = findUserAudioFile(user.uid, trackId);
    if (existing && fs.existsSync(existing)) {
      fs.unlinkSync(existing);
    }

    const destPath = path.join(userDir, `${trackId}${ext}`);
    fs.writeFileSync(destPath, req.file.buffer);

    res.json({
      trackId,
      audioUrl: `/api/audio/stream/${trackId}`,
      fileSize: req.file.size,
    });
  });

  // Stream private user audio with HTTP 206 Partial Content byte-range support
  app.get('/api/audio/stream/:trackId', async (req: Request, res: Response) => {
    const token = extractToken(req);
    if (!token) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const user = await verifyFirebaseToken(token);
    if (!user) {
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }

    const trackId = req.params.trackId;
    if (!SAFE_ID_REGEX.test(trackId)) {
      res.status(400).json({ error: 'Invalid trackId' });
      return;
    }

    const filePath = findUserAudioFile(user.uid, trackId);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Audio file not found on server' });
      return;
    }

    const stat = fs.statSync(filePath);
    const totalSize = stat.size;
    const contentType = getMimeType(filePath);
    const rangeHeader = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=86400');

    if (rangeHeader) {
      const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
        return;
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalSize) {
        res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
        return;
      }

      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
      res.setHeader('Content-Length', String(chunkSize));
      res.setHeader('Content-Type', contentType);
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.status(200);
    res.setHeader('Content-Length', String(totalSize));
    res.setHeader('Content-Type', contentType);
    fs.createReadStream(filePath).pipe(res);
  });

  // Delete private user audio file
  app.delete('/api/audio/:trackId', async (req: Request, res: Response) => {
    const token = extractToken(req);
    if (!token) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const user = await verifyFirebaseToken(token);
    if (!user) {
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }

    const trackId = req.params.trackId;
    if (!SAFE_ID_REGEX.test(trackId)) {
      res.status(400).json({ error: 'Invalid trackId' });
      return;
    }

    const filePath = findUserAudioFile(user.uid, trackId);
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    res.json({ deleted: true });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Mənim Musiqim server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
