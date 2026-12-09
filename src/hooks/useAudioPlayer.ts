import type { User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RepeatMode, ShuffleMode, Track } from '../types';
import {
  EQ_PRESET_STORAGE_KEY,
  getEqPresetConfig,
  readSavedEqPreset,
  type EqPresetId,
} from '../utils/eqPresets';
import { getAudioBlobOffline, saveAudioBlobOffline } from '../utils/offlineAudioDb';
import { buildSmartShuffleQueue } from '../utils/tempoProfile';

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    elementId: string | HTMLElement,
    options: {
      height?: string | number;
      width?: string | number;
      videoId?: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTGlobal> | null = null;
function loadYouTubeIframeAPI(): Promise<YTGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobal>((resolve, reject) => {
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        reject(new Error('YT Player missing'));
      }
    };
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => reject(new Error('Failed to load YouTube API'));
      document.head.appendChild(tag);
    }
    setTimeout(() => {
      if (window.YT?.Player) resolve(window.YT);
    }, 6000);
  });

  return ytApiPromise;
}

interface UseAudioPlayerOptions {
  user: User | null;
  tracks: Track[];
  crossfadeSeconds?: number;
  onRecordPlayback: (track: Track, listenedSeconds: number) => void;
  onCacheUpdated: () => void;
}

type DeckIdx = 0 | 1;
type EngineKind = 'html5' | 'youtube';

export function useAudioPlayer({
  user,
  tracks,
  crossfadeSeconds = 0,
  onRecordPlayback,
  onCacheUpdated,
}: UseAudioPlayerOptions) {
  // Dual HTML5 Audio decks for gapless / equal-power crossfading
  const audioDecksRef = useRef<[HTMLAudioElement | null, HTMLAudioElement | null]>([null, null]);
  const activeHtmlDeckRef = useRef<DeckIdx>(0);
  const objectUrlsRef = useRef<[string | null, string | null]>([null, null]);
  const mediaConnectedDecksRef = useRef<[boolean, boolean]>([false, false]);
  const fadeFactorHtmlRef = useRef<[number, number]>([1, 1]);

  // Web Audio EQ + Analyser shared across both HTML5 decks
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const lowFilterRef = useRef<BiquadFilterNode | null>(null);
  const midFilterRef = useRef<BiquadFilterNode | null>(null);
  const highFilterRef = useRef<BiquadFilterNode | null>(null);

  // Dual YouTube IFrame decks for full-length catalog track crossfading
  const ytPlayersRef = useRef<[YTPlayerInstance | null, YTPlayerInstance | null]>([null, null]);
  const ytHostsRef = useRef<[HTMLDivElement | null, HTMLDivElement | null]>([null, null]);
  const activeYtDeckRef = useRef<DeckIdx>(0);
  const fadeFactorYtRef = useRef<[number, number]>([1, 1]);

  const activeEngineRef = useRef<EngineKind>('html5');
  const listenedAccumulatorRef = useRef<{ track: Track | null; seconds: number }>({
    track: null,
    seconds: 0,
  });
  const lastTickTimeRef = useRef<number>(0);
  const activeTrackRef = useRef<Track | null>(null);
  const isPlayingRef = useRef<boolean>(false);
  const ytFallbackTimerRef = useRef<number | null>(null);
  const ytCandidateQueueRef = useRef<string[]>([]);
  const ytFallbackUrlRef = useRef<string | null>(null);

  // Crossfade coordination refs
  const crossfadeSecondsRef = useRef<number>(Math.max(0, Math.min(10, crossfadeSeconds)));
  crossfadeSecondsRef.current = Math.max(0, Math.min(10, crossfadeSeconds));
  const crossfadeTimerRef = useRef<number | null>(null);
  const crossfadeFromTrackIdRef = useRef<string | null>(null);

  const [queueIds, setQueueIds] = useState<string[]>([]);
  const baseQueueIdsRef = useRef<string[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isCrossfading, setIsCrossfading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffleMode, setShuffleMode] = useState<ShuffleMode>('off');
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [volume, setVolumeState] = useState<number>(() => {
    if (typeof window === 'undefined') return 85;
    const saved = Number(localStorage.getItem('mm_volume'));
    return Number.isFinite(saved) && saved >= 0 && saved <= 100 ? saved : 85;
  });
  const [isMuted, setIsMuted] = useState(false);
  const [eqPreset, setEqPresetState] = useState<EqPresetId>(readSavedEqPreset);

  const volumeRef = useRef(volume);
  const isMutedRef = useRef(isMuted);
  const eqPresetRef = useRef<EqPresetId>(eqPreset);
  const repeatModeRef = useRef<RepeatMode>(repeatMode);
  volumeRef.current = volume;
  isMutedRef.current = isMuted;
  eqPresetRef.current = eqPreset;
  repeatModeRef.current = repeatMode;
  isPlayingRef.current = isPlaying;

  const trackMap = new Map(tracks.map((t) => [t.id, t]));
  const currentTrack = currentTrackId ? trackMap.get(currentTrackId) || null : null;
  activeTrackRef.current = currentTrack;

  const getActiveAudio = useCallback((): HTMLAudioElement | null => {
    return audioDecksRef.current[activeHtmlDeckRef.current];
  }, []);

  const getActiveYt = useCallback((): YTPlayerInstance | null => {
    return ytPlayersRef.current[activeYtDeckRef.current];
  }, []);

  const applyVolumeToEngines = useCallback((vol: number, muted: boolean) => {
    const baseLinear = Math.max(0, Math.min(1, vol / 100));
    const basePct = Math.max(0, Math.min(100, vol));

    ([0, 1] as DeckIdx[]).forEach((idx) => {
      const audio = audioDecksRef.current[idx];
      if (audio) {
        const factor = Math.max(0, Math.min(1, fadeFactorHtmlRef.current[idx]));
        audio.volume = Math.max(0, Math.min(1, baseLinear * factor));
        audio.muted = muted;
      }
      const yt = ytPlayersRef.current[idx];
      if (yt) {
        try {
          const factor = Math.max(0, Math.min(1, fadeFactorYtRef.current[idx]));
          yt.setVolume(Math.round(basePct * factor));
          if (muted) yt.mute();
          else yt.unMute();
        } catch {
          // ignore if YT iframe not yet ready
        }
      }
    });
  }, []);

  const setVolume = useCallback(
    (nextVol: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(nextVol)));
      setVolumeState(clamped);
      if (clamped > 0 && isMutedRef.current) {
        setIsMuted(false);
        isMutedRef.current = false;
      }
      if (typeof window !== 'undefined') {
        localStorage.setItem('mm_volume', String(clamped));
      }
      applyVolumeToEngines(clamped, clamped === 0 ? true : isMutedRef.current);
    },
    [applyVolumeToEngines]
  );

  const toggleMute = useCallback(() => {
    const nextMuted = !isMutedRef.current;
    setIsMuted(nextMuted);
    isMutedRef.current = nextMuted;
    applyVolumeToEngines(volumeRef.current, nextMuted);
  }, [applyVolumeToEngines]);

  const applyEqPresetToFilters = useCallback((presetId: EqPresetId) => {
    const cfg = getEqPresetConfig(presetId);
    const ctx = audioCtxRef.current;
    const now = ctx ? ctx.currentTime : 0;
    if (lowFilterRef.current && ctx) {
      lowFilterRef.current.gain.setTargetAtTime(cfg.lowDb, now, 0.04);
    }
    if (midFilterRef.current && ctx) {
      midFilterRef.current.gain.setTargetAtTime(cfg.midDb, now, 0.04);
    }
    if (highFilterRef.current && ctx) {
      highFilterRef.current.gain.setTargetAtTime(cfg.highDb, now, 0.04);
    }
  }, []);

  const setEqPreset = useCallback(
    (nextPreset: EqPresetId) => {
      setEqPresetState(nextPreset);
      eqPresetRef.current = nextPreset;
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(EQ_PRESET_STORAGE_KEY, nextPreset);
        }
      } catch {
        // ignore storage errors
      }
      applyEqPresetToFilters(nextPreset);
    },
    [applyEqPresetToFilters]
  );

  const ensureAudioAnalyserForDeck = useCallback((deckIdx: DeckIdx) => {
    const audio = audioDecksRef.current[deckIdx];
    if (!audio || typeof window === 'undefined') return;

    try {
      if (!audioCtxRef.current) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        const ctx = new AudioCtx();
        const cfg = getEqPresetConfig(eqPresetRef.current);

        const lowFilter = ctx.createBiquadFilter();
        lowFilter.type = 'lowshelf';
        lowFilter.frequency.value = 90;
        lowFilter.gain.value = cfg.lowDb;

        const midFilter = ctx.createBiquadFilter();
        midFilter.type = 'peaking';
        midFilter.frequency.value = 1400;
        midFilter.Q.value = 1.05;
        midFilter.gain.value = cfg.midDb;

        const highFilter = ctx.createBiquadFilter();
        highFilter.type = 'highshelf';
        highFilter.frequency.value = 8000;
        highFilter.gain.value = cfg.highDb;

        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.78;
        analyser.minDecibels = -85;
        analyser.maxDecibels = -12;

        lowFilter.connect(midFilter);
        midFilter.connect(highFilter);
        highFilter.connect(analyser);
        analyser.connect(ctx.destination);

        audioCtxRef.current = ctx;
        lowFilterRef.current = lowFilter;
        midFilterRef.current = midFilter;
        highFilterRef.current = highFilter;
        analyserRef.current = analyser;
      }

      if (!mediaConnectedDecksRef.current[deckIdx] && lowFilterRef.current) {
        const source = audioCtxRef.current.createMediaElementSource(audio);
        source.connect(lowFilterRef.current);
        mediaConnectedDecksRef.current[deckIdx] = true;
      }

      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // Fallback cleanly to tempo-synchronized visualization if Web Audio is unavailable
    }
  }, []);

  const getFrequencyData = useCallback((target: Uint8Array<ArrayBuffer>): boolean => {
    if (
      activeEngineRef.current !== 'html5' ||
      !analyserRef.current ||
      !audioCtxRef.current ||
      audioCtxRef.current.state !== 'running'
    ) {
      return false;
    }
    analyserRef.current.getByteFrequencyData(target);
    let energy = 0;
    for (let i = 0; i < target.length; i++) {
      energy += target[i];
      if (energy > 12) return true;
    }
    return false;
  }, []);

  const flushListeningTime = useCallback(() => {
    const acc = listenedAccumulatorRef.current;
    if (acc.track && acc.seconds >= 4) {
      onRecordPlayback(acc.track, Math.round(acc.seconds));
    }
    listenedAccumulatorRef.current = { track: null, seconds: 0 };
  }, [onRecordPlayback]);

  const stopDeck = useCallback((kind: EngineKind, idx: DeckIdx) => {
    if (kind === 'html5') {
      const audio = audioDecksRef.current[idx];
      if (audio && !audio.paused) {
        audio.pause();
      }
      if (objectUrlsRef.current[idx]) {
        URL.revokeObjectURL(objectUrlsRef.current[idx]!);
        objectUrlsRef.current[idx] = null;
      }
      fadeFactorHtmlRef.current[idx] = 1;
    } else {
      const yt = ytPlayersRef.current[idx];
      if (yt) {
        try {
          yt.pauseVideo();
        } catch {
          // ignore
        }
      }
      fadeFactorYtRef.current[idx] = 1;
    }
  }, []);

  const cancelCrossfadeAndSilenceOutgoing = useCallback(() => {
    if (crossfadeTimerRef.current) {
      clearInterval(crossfadeTimerRef.current);
      crossfadeTimerRef.current = null;
    }
    setIsCrossfading(false);

    const activeKind = activeEngineRef.current;
    const activeHtml = activeHtmlDeckRef.current;
    const activeYt = activeYtDeckRef.current;

    ([0, 1] as DeckIdx[]).forEach((idx) => {
      if (!(activeKind === 'html5' && activeHtml === idx)) {
        stopDeck('html5', idx);
      } else {
        fadeFactorHtmlRef.current[idx] = 1;
      }
      if (!(activeKind === 'youtube' && activeYt === idx)) {
        stopDeck('youtube', idx);
      } else {
        fadeFactorYtRef.current[idx] = 1;
      }
    });

    applyVolumeToEngines(volumeRef.current, isMutedRef.current);
  }, [stopDeck, applyVolumeToEngines]);

  // Initialize dual HTML5 audio elements + dual hidden YouTube deck containers
  useEffect(() => {
    const audio0 = new Audio();
    const audio1 = new Audio();
    [audio0, audio1].forEach((el) => {
      el.preload = 'metadata';
      el.volume = volumeRef.current / 100;
      el.muted = isMutedRef.current;
    });
    audioDecksRef.current = [audio0, audio1];

    const createYtHost = (id: string) => {
      const host = document.createElement('div');
      host.id = id;
      host.style.position = 'fixed';
      host.style.width = '1px';
      host.style.height = '1px';
      host.style.bottom = '-40px';
      host.style.left = '-40px';
      host.style.opacity = '0';
      host.style.pointerEvents = 'none';
      document.body.appendChild(host);
      return host;
    };

    const ytHost0 = createYtHost('menim-musiqim-yt-host-0');
    const ytHost1 = createYtHost('menim-musiqim-yt-host-1');
    ytHostsRef.current = [ytHost0, ytHost1];

    return () => {
      if (ytFallbackTimerRef.current) clearTimeout(ytFallbackTimerRef.current);
      if (crossfadeTimerRef.current) clearInterval(crossfadeTimerRef.current);
      [audio0, audio1].forEach((a) => {
        a.pause();
        a.src = '';
      });
      objectUrlsRef.current.forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
      }
      ytPlayersRef.current.forEach((yt) => {
        if (yt) {
          try {
            yt.destroy();
          } catch {
            // ignore
          }
        }
      });
      ytHost0.remove();
      ytHost1.remove();
    };
  }, []);

  const stopAllEnginesExcept = useCallback(
    (preserve?: { kind: EngineKind; idx: DeckIdx }) => {
      if (ytFallbackTimerRef.current) {
        clearTimeout(ytFallbackTimerRef.current);
        ytFallbackTimerRef.current = null;
      }
      ytCandidateQueueRef.current = [];
      ytFallbackUrlRef.current = null;

      ([0, 1] as DeckIdx[]).forEach((idx) => {
        if (!(preserve?.kind === 'html5' && preserve.idx === idx)) {
          stopDeck('html5', idx);
        }
        if (!(preserve?.kind === 'youtube' && preserve.idx === idx)) {
          stopDeck('youtube', idx);
        }
      });
    },
    [stopDeck]
  );

  const playHtml5UrlDirect = useCallback(
    async (track: Track, streamSrc: string, deckIdx: DeckIdx) => {
      const audio = audioDecksRef.current[deckIdx];
      if (!audio || !user) return;
      activeEngineRef.current = 'html5';
      activeHtmlDeckRef.current = deckIdx;

      try {
        if (activeTrackRef.current?.id !== track.id) return;
        if (streamSrc.startsWith('/') || streamSrc.startsWith('blob:')) {
          ensureAudioAnalyserForDeck(deckIdx);
        }
        applyVolumeToEngines(volumeRef.current, isMutedRef.current);
        audio.src = streamSrc;
        await audio.play();
        setIsPlaying(true);
        setIsLoadingAudio(false);
        setAudioError(null);
      } catch {
        setIsPlaying(false);
        setIsLoadingAudio(false);
        setAudioError('Bu mahnının audio axını hazırda əlçatan deyil.');
      }
    },
    [user, ensureAudioAnalyserForDeck, applyVolumeToEngines]
  );

  const playNextRef = useRef<(autoAdvance?: boolean) => void>(() => {});

  const tryNextYoutubeCandidateOrFallback = useCallback(
    (deckIdx: DeckIdx) => {
      const track = activeTrackRef.current;
      if (!track || activeYtDeckRef.current !== deckIdx) return;

      const nextCandidate = ytCandidateQueueRef.current.shift();
      const playerInst = ytPlayersRef.current[deckIdx];
      if (nextCandidate && playerInst) {
        try {
          playerInst.loadVideoById(nextCandidate);
          playerInst.playVideo();
          return;
        } catch {
          // fall through
        }
      }

      if (ytFallbackUrlRef.current) {
        const url = ytFallbackUrlRef.current;
        ytFallbackUrlRef.current = null;
        const htmlIdx = activeHtmlDeckRef.current;
        void playHtml5UrlDirect(track, url, htmlIdx);
      } else {
        setIsPlaying(false);
        setIsLoadingAudio(false);
        setAudioError('Bu mahnının tam audio axını hazırda əlçatan deyil.');
      }
    },
    [playHtml5UrlDirect]
  );

  const playViaYouTubeCandidates = useCallback(
    async (
      track: Track,
      candidates: string[],
      fallbackUrl: string | null,
      ytDeckIdx: DeckIdx,
      htmlFallbackIdx: DeckIdx
    ) => {
      const cleanIds = candidates.filter((id) => /^[a-zA-Z0-9_\-]{11}$/.test(id));
      const hostEl = ytHostsRef.current[ytDeckIdx];
      if (cleanIds.length === 0 || !hostEl) {
        if (fallbackUrl) {
          await playHtml5UrlDirect(track, fallbackUrl, htmlFallbackIdx);
        } else {
          setIsPlaying(false);
          setIsLoadingAudio(false);
          setAudioError('Audio axını tapılmadı.');
        }
        return;
      }

      activeEngineRef.current = 'youtube';
      activeYtDeckRef.current = ytDeckIdx;
      ytCandidateQueueRef.current = cleanIds.slice(1);
      ytFallbackUrlRef.current = fallbackUrl;

      const firstVideoId = cleanIds[0];

      if (ytFallbackTimerRef.current) clearTimeout(ytFallbackTimerRef.current);
      ytFallbackTimerRef.current = window.setTimeout(() => {
        if (
          activeTrackRef.current?.id === track.id &&
          activeEngineRef.current === 'youtube' &&
          activeYtDeckRef.current === ytDeckIdx &&
          !isPlayingRef.current
        ) {
          tryNextYoutubeCandidateOrFallback(ytDeckIdx);
        }
      }, 6500);

      try {
        const YT = await loadYouTubeIframeAPI();
        if (activeTrackRef.current?.id !== track.id) return;

        if (!ytPlayersRef.current[ytDeckIdx]) {
          const innerDiv = document.createElement('div');
          innerDiv.id = `menim-musiqim-yt-frame-${ytDeckIdx}`;
          hostEl.appendChild(innerDiv);

          ytPlayersRef.current[ytDeckIdx] = new YT.Player(innerDiv, {
            height: '1',
            width: '1',
            videoId: firstVideoId,
            playerVars: {
              autoplay: 1,
              controls: 0,
              playsinline: 1,
              rel: 0,
              origin: window.location.origin,
            },
            events: {
              onReady: () => {
                try {
                  applyVolumeToEngines(volumeRef.current, isMutedRef.current);
                  if (activeYtDeckRef.current === ytDeckIdx && activeEngineRef.current === 'youtube') {
                    ytPlayersRef.current[ytDeckIdx]?.playVideo();
                  }
                } catch {
                  // ignore
                }
              },
              onStateChange: (event) => {
                if (activeEngineRef.current !== 'youtube' || activeYtDeckRef.current !== ytDeckIdx) {
                  return;
                }
                const inst = ytPlayersRef.current[ytDeckIdx];
                if (event.data === 1) {
                  if (ytFallbackTimerRef.current) {
                    clearTimeout(ytFallbackTimerRef.current);
                    ytFallbackTimerRef.current = null;
                  }
                  setIsPlaying(true);
                  setIsLoadingAudio(false);
                  setAudioError(null);
                  const d = inst?.getDuration() || 0;
                  if (d > 0) setDuration(d);
                } else if (event.data === 2) {
                  setIsPlaying(false);
                } else if (event.data === 0) {
                  flushListeningTime();
                  playNextRef.current(true);
                }
              },
              onError: () => {
                if (
                  activeEngineRef.current === 'youtube' &&
                  activeYtDeckRef.current === ytDeckIdx &&
                  activeTrackRef.current
                ) {
                  tryNextYoutubeCandidateOrFallback(ytDeckIdx);
                }
              },
            },
          });
        } else {
          applyVolumeToEngines(volumeRef.current, isMutedRef.current);
          ytPlayersRef.current[ytDeckIdx]?.loadVideoById(firstVideoId);
          ytPlayersRef.current[ytDeckIdx]?.playVideo();
        }
      } catch {
        if (fallbackUrl) {
          await playHtml5UrlDirect(track, fallbackUrl, htmlFallbackIdx);
        } else {
          setIsPlaying(false);
          setIsLoadingAudio(false);
          setAudioError('Audio pleyer yüklənmədi.');
        }
      }
    },
    [playHtml5UrlDirect, flushListeningTime, tryNextYoutubeCandidateOrFallback, applyVolumeToEngines]
  );

  const playCatalogFullVersion = useCallback(
    async (track: Track, ytDeckIdx: DeckIdx, htmlDeckIdx: DeckIdx) => {
      if (!user) return;
      try {
        const resolveUrl =
          track.audioUrl && track.audioUrl.startsWith('/api/catalog/resolve')
            ? track.audioUrl
            : `/api/catalog/resolve?q=${encodeURIComponent(`${track.artist} ${track.title}`)}`;
        const resp = await fetch(resolveUrl);
        if (!resp.ok) {
          throw new Error('Catalog resolve unavailable');
        }
        const resolved = (await resp.json()) as {
          youtubeId?: string;
          youtubeIds?: string[];
          proxiedAudioUrl?: string;
          previewUrl?: string;
          durationSec?: number;
        };
        if (activeTrackRef.current?.id !== track.id) return;

        if (resolved.durationSec && resolved.durationSec > 35) {
          setDuration(resolved.durationSec);
        }

        const ytCandidates = [
          ...(track.youtubeId ? [track.youtubeId] : []),
          ...(resolved.youtubeIds || []),
          ...(resolved.youtubeId ? [resolved.youtubeId] : []),
        ].filter((id, idx, arr) => Boolean(id) && arr.indexOf(id) === idx);

        const fallbackStream = resolved.proxiedAudioUrl || resolved.previewUrl || null;

        if (ytCandidates.length > 0) {
          await playViaYouTubeCandidates(
            track,
            ytCandidates,
            fallbackStream,
            ytDeckIdx,
            htmlDeckIdx
          );
          return;
        }

        if (fallbackStream) {
          await playHtml5UrlDirect(track, fallbackStream, htmlDeckIdx);
          return;
        }

        throw new Error('No audio stream found');
      } catch {
        setIsPlaying(false);
        setIsLoadingAudio(false);
        setAudioError('Bu mahnının audio axını hazırda əlçatan deyil.');
      }
    },
    [user, playViaYouTubeCandidates, playHtml5UrlDirect]
  );

  const loadAndPlayTrack = useCallback(
    async (track: Track, requestedCrossfadeSec = 0) => {
      if (!user) return;

      const fadeSec =
        isPlayingRef.current && requestedCrossfadeSec > 0
          ? Math.max(0.4, Math.min(10, requestedCrossfadeSec))
          : 0;

      // Capture outgoing deck info BEFORE switching active refs
      const outgoingKind: EngineKind = activeEngineRef.current;
      const outgoingHtmlIdx: DeckIdx = activeHtmlDeckRef.current;
      const outgoingYtIdx: DeckIdx = activeYtDeckRef.current;
      const hasAudibleOutgoing =
        fadeSec > 0 &&
        isPlayingRef.current &&
        (outgoingKind === 'youtube' ||
          Boolean(audioDecksRef.current[outgoingHtmlIdx] && !audioDecksRef.current[outgoingHtmlIdx]!.paused));

      if (crossfadeTimerRef.current) {
        clearInterval(crossfadeTimerRef.current);
        crossfadeTimerRef.current = null;
      }

      const incomingHtmlIdx: DeckIdx = hasAudibleOutgoing
        ? ((outgoingHtmlIdx === 0 ? 1 : 0) as DeckIdx)
        : outgoingHtmlIdx;
      const incomingYtIdx: DeckIdx = hasAudibleOutgoing
        ? ((outgoingYtIdx === 0 ? 1 : 0) as DeckIdx)
        : outgoingYtIdx;

      flushListeningTime();

      if (hasAudibleOutgoing) {
        const preserveDeck =
          outgoingKind === 'html5'
            ? { kind: 'html5' as const, idx: outgoingHtmlIdx }
            : { kind: 'youtube' as const, idx: outgoingYtIdx };
        stopAllEnginesExcept(preserveDeck);

        // Initialize incoming deck gains at 0 and start equal-power crossfade timer
        fadeFactorHtmlRef.current[incomingHtmlIdx] = 0;
        fadeFactorYtRef.current[incomingYtIdx] = 0;
        if (outgoingKind === 'html5') {
          fadeFactorHtmlRef.current[outgoingHtmlIdx] = 1;
        } else {
          fadeFactorYtRef.current[outgoingYtIdx] = 1;
        }
        applyVolumeToEngines(volumeRef.current, isMutedRef.current);
        setIsCrossfading(true);

        const startedAt = performance.now();
        const durationMs = fadeSec * 1000;

        crossfadeTimerRef.current = window.setInterval(() => {
          const elapsed = performance.now() - startedAt;
          const t = Math.max(0, Math.min(1, elapsed / durationMs));
          // Equal-power sinusoidal curve keeps perceived energy balanced during overlap
          const outGain = Math.cos(t * (Math.PI / 2));
          const inGain = Math.sin(t * (Math.PI / 2));

          if (outgoingKind === 'html5') {
            fadeFactorHtmlRef.current[outgoingHtmlIdx] = outGain;
          } else {
            fadeFactorYtRef.current[outgoingYtIdx] = outGain;
          }

          fadeFactorHtmlRef.current[incomingHtmlIdx] = inGain;
          fadeFactorYtRef.current[incomingYtIdx] = inGain;
          applyVolumeToEngines(volumeRef.current, isMutedRef.current);

          if (t >= 1) {
            if (crossfadeTimerRef.current) {
              clearInterval(crossfadeTimerRef.current);
              crossfadeTimerRef.current = null;
            }
            stopDeck(outgoingKind, outgoingKind === 'html5' ? outgoingHtmlIdx : outgoingYtIdx);
            fadeFactorHtmlRef.current[incomingHtmlIdx] = 1;
            fadeFactorYtRef.current[incomingYtIdx] = 1;
            applyVolumeToEngines(volumeRef.current, isMutedRef.current);
            setIsCrossfading(false);
          }
        }, 40);
      } else {
        setIsCrossfading(false);
        stopAllEnginesExcept();
        fadeFactorHtmlRef.current = [1, 1];
        fadeFactorYtRef.current = [1, 1];
        applyVolumeToEngines(volumeRef.current, isMutedRef.current);
      }

      activeHtmlDeckRef.current = incomingHtmlIdx;
      activeYtDeckRef.current = incomingYtIdx;

      setAudioError(null);
      setIsLoadingAudio(true);
      setCurrentTime(0);
      setDuration(track.duration || 0);
      setCurrentTrackId(track.id);
      activeTrackRef.current = track;
      crossfadeFromTrackIdRef.current = null;
      listenedAccumulatorRef.current = { track, seconds: 0 };

      const targetAudio = audioDecksRef.current[incomingHtmlIdx];
      if (!targetAudio) return;

      try {
        if (objectUrlsRef.current[incomingHtmlIdx]) {
          URL.revokeObjectURL(objectUrlsRef.current[incomingHtmlIdx]!);
          objectUrlsRef.current[incomingHtmlIdx] = null;
        }

        const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;

        // 1. Offline mode OR Personal uploaded file -> play local IndexedDB cached blob if available
        if (isOffline || track.sourceType === 'upload') {
          const cachedBlob = await getAudioBlobOffline(user.uid, track.id);
          if (cachedBlob) {
            activeEngineRef.current = 'html5';
            const url = URL.createObjectURL(cachedBlob);
            objectUrlsRef.current[incomingHtmlIdx] = url;
            ensureAudioAnalyserForDeck(incomingHtmlIdx);
            applyVolumeToEngines(volumeRef.current, isMutedRef.current);
            targetAudio.src = url;
            await targetAudio.play();
            setIsPlaying(true);
            setIsLoadingAudio(false);
            return;
          }
        }

        if (isOffline) {
          setIsPlaying(false);
          setIsLoadingAudio(false);
          setAudioError('Bu mahnı oflayn keşdə saxlanmayıb. Dinləmək üçün internetə qoşulun.');
          return;
        }

        // 2. Direct YouTube track -> stream full-length via YouTube + catalog fallback
        if (track.youtubeId) {
          await playViaYouTubeCandidates(
            track,
            [track.youtubeId],
            track.audioUrl?.startsWith('/api/catalog/resolve') ? null : track.audioUrl || null,
            incomingYtIdx,
            incomingHtmlIdx
          );
          return;
        }

        // 3. Catalog track -> resolve FULL-LENGTH YouTube stream (with M4A fallback)
        if (track.audioUrl && track.audioUrl.startsWith('/api/catalog/resolve')) {
          await playCatalogFullVersion(track, incomingYtIdx, incomingHtmlIdx);
          return;
        }

        // 4. Personal uploaded track streamed from private Express endpoint
        if (track.audioUrl) {
          activeEngineRef.current = 'html5';
          const token = await user.getIdToken();
          const streamUrl = `${track.audioUrl}?token=${encodeURIComponent(token)}`;
          if (streamUrl.startsWith('/') || streamUrl.startsWith('blob:')) {
            ensureAudioAnalyserForDeck(incomingHtmlIdx);
          }
          applyVolumeToEngines(volumeRef.current, isMutedRef.current);
          targetAudio.src = streamUrl;
          await targetAudio.play();
          setIsPlaying(true);
          setIsLoadingAudio(false);

          void fetch(track.audioUrl, {
            headers: { Authorization: `Bearer ${token}` },
          })
            .then((r) => (r.ok ? r.blob() : null))
            .then(async (blob) => {
              if (blob) {
                await saveAudioBlobOffline(
                  user.uid,
                  track.id,
                  blob,
                  track.mimeType || 'audio/mpeg'
                );
                onCacheUpdated();
              }
            })
            .catch(() => {});
          return;
        }

        setIsPlaying(false);
        setIsLoadingAudio(false);
        setAudioError('Audio faylı tapılmadı.');
      } catch (err) {
        setIsPlaying(false);
        setIsLoadingAudio(false);
        if (err instanceof Error && err.name === 'NotAllowedError') {
          setAudioError('Səsi başlatmaq üçün Oynat düyməsinə toxunun.');
        } else {
          setAudioError('Audio oxudularkən xəta baş verdi.');
        }
      }
    },
    [
      user,
      flushListeningTime,
      stopAllEnginesExcept,
      stopDeck,
      applyVolumeToEngines,
      ensureAudioAnalyserForDeck,
      playViaYouTubeCandidates,
      playCatalogFullVersion,
      onCacheUpdated,
    ]
  );

  const buildRandomQueue = useCallback((anchorId: string | null, ids: string[]): string[] => {
    const rest = ids.filter((id) => id !== anchorId);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    return anchorId && ids.includes(anchorId) ? [anchorId, ...rest] : rest;
  }, []);

  const applyShuffleToQueue = useCallback(
    (mode: ShuffleMode, anchorTrack: Track | null, sourceIds: string[]) => {
      const validIds = sourceIds.filter((id) => trackMap.has(id));
      const basePoolIds = validIds.length > 0 ? validIds : tracks.map((t) => t.id);

      if (mode === 'off') {
        setQueueIds(basePoolIds);
        return;
      }

      if (mode === 'random') {
        setQueueIds(buildRandomQueue(anchorTrack?.id || null, basePoolIds));
        return;
      }

      const poolTracks = basePoolIds
        .map((id) => trackMap.get(id))
        .filter((t): t is Track => Boolean(t));
      setQueueIds(buildSmartShuffleQueue(anchorTrack, poolTracks));
    },
    [trackMap, tracks, buildRandomQueue]
  );

  const playTrack = useCallback(
    (track: Track, contextTracks?: Track[], overrideShuffleMode?: ShuffleMode) => {
      const sourceList = contextTracks && contextTracks.length > 0 ? contextTracks : tracks;
      const ids = sourceList.map((t) => t.id);
      if (!ids.includes(track.id)) {
        ids.unshift(track.id);
      }
      baseQueueIdsRef.current = ids;

      const activeMode = overrideShuffleMode ?? shuffleMode;
      if (overrideShuffleMode !== undefined) {
        setShuffleMode(overrideShuffleMode);
      }
      if (activeMode === 'smart') {
        const poolTracks = ids
          .map((id) => trackMap.get(id))
          .filter((t): t is Track => Boolean(t));
        if (!poolTracks.some((t) => t.id === track.id)) poolTracks.unshift(track);
        setQueueIds(buildSmartShuffleQueue(track, poolTracks));
      } else if (activeMode === 'random') {
        setQueueIds(buildRandomQueue(track.id, ids));
      } else {
        setQueueIds(ids);
      }

      const manualFade =
        isPlayingRef.current && crossfadeSecondsRef.current > 0
          ? Math.min(crossfadeSecondsRef.current, 1.8)
          : 0;
      void loadAndPlayTrack(track, manualFade);
    },
    [tracks, shuffleMode, trackMap, buildRandomQueue, loadAndPlayTrack]
  );

  const addTrackToQueue = useCallback(
    (track: Track) => {
      setQueueIds((prev) => {
        if (prev.length === 0 && currentTrackId) {
          return prev.includes(track.id) ? prev : [currentTrackId, track.id];
        }
        if (prev.includes(track.id)) return prev;
        return [...prev, track.id];
      });
    },
    [currentTrackId]
  );

  const togglePlay = useCallback(async () => {
    if (!currentTrack && tracks.length > 0) {
      playTrack(tracks[0], tracks);
      return;
    }

    if (activeEngineRef.current === 'youtube') {
      const yt = getActiveYt();
      if (yt) {
        if (isPlaying) {
          cancelCrossfadeAndSilenceOutgoing();
          yt.pauseVideo();
          setIsPlaying(false);
        } else {
          yt.playVideo();
          setIsPlaying(true);
        }
      }
      return;
    }

    const audio = getActiveAudio();
    if (!audio) return;
    if (!audio.src && currentTrack) {
      await loadAndPlayTrack(currentTrack, 0);
      return;
    }
    if (audio.paused) {
      try {
        if (audioCtxRef.current?.state === 'suspended') {
          void audioCtxRef.current.resume().catch(() => {});
        }
        await audio.play();
        setIsPlaying(true);
        setAudioError(null);
      } catch {
        setAudioError('Audio başladılmadı.');
      }
    } else {
      cancelCrossfadeAndSilenceOutgoing();
      audio.pause();
      setIsPlaying(false);
    }
  }, [
    currentTrack,
    tracks,
    isPlaying,
    playTrack,
    loadAndPlayTrack,
    getActiveYt,
    getActiveAudio,
    cancelCrossfadeAndSilenceOutgoing,
  ]);

  const getNextTrackCandidate = useCallback(
    (autoAdvance: boolean): Track | null => {
      const validQueue = queueIds.filter((id) => trackMap.has(id));
      const pool = validQueue.length > 0 ? validQueue : tracks.map((t) => t.id);
      if (pool.length === 0) return null;
      const idx = currentTrackId ? pool.indexOf(currentTrackId) : -1;
      const nextIdx = idx + 1;
      if (nextIdx >= pool.length) {
        if (repeatMode === 'all' || !autoAdvance) {
          return trackMap.get(pool[0]) || null;
        }
        return null;
      }
      return trackMap.get(pool[nextIdx]) || null;
    },
    [queueIds, trackMap, tracks, repeatMode, currentTrackId]
  );

  const playNext = useCallback(
    (autoAdvance = false) => {
      const validQueue = queueIds.filter((id) => trackMap.has(id));
      const pool = validQueue.length > 0 ? validQueue : tracks.map((t) => t.id);
      if (pool.length === 0) return;

      if (autoAdvance && repeatMode === 'one' && currentTrack) {
        if (activeEngineRef.current === 'youtube') {
          const yt = getActiveYt();
          if (yt) {
            yt.seekTo(0, true);
            yt.playVideo();
            setIsPlaying(true);
            return;
          }
        }
        const audio = getActiveAudio();
        if (audio) {
          audio.currentTime = 0;
          void audio.play();
          setIsPlaying(true);
          return;
        }
      }

      const nextTrack = getNextTrackCandidate(autoAdvance);
      if (!nextTrack) {
        flushListeningTime();
        setIsPlaying(false);
        return;
      }

      const fadeDur = autoAdvance
        ? crossfadeSecondsRef.current
        : Math.min(crossfadeSecondsRef.current, 1.8);
      void loadAndPlayTrack(nextTrack, fadeDur);
    },
    [
      queueIds,
      trackMap,
      tracks,
      repeatMode,
      currentTrack,
      getActiveYt,
      getActiveAudio,
      getNextTrackCandidate,
      flushListeningTime,
      loadAndPlayTrack,
    ]
  );

  playNextRef.current = playNext;

  const playPrev = useCallback(() => {
    if (currentTime > 3) {
      cancelCrossfadeAndSilenceOutgoing();
      if (activeEngineRef.current === 'youtube') {
        getActiveYt()?.seekTo(0, true);
      } else {
        const audio = getActiveAudio();
        if (audio) audio.currentTime = 0;
      }
      setCurrentTime(0);
      return;
    }

    const validQueue = queueIds.filter((id) => trackMap.has(id));
    const pool = validQueue.length > 0 ? validQueue : tracks.map((t) => t.id);
    if (pool.length === 0) return;

    const idx = currentTrackId ? pool.indexOf(currentTrackId) : 0;
    const prevIdx = (idx - 1 + pool.length) % pool.length;
    const prevTrack = trackMap.get(pool[prevIdx]);
    if (prevTrack) {
      const manualFade =
        isPlayingRef.current && crossfadeSecondsRef.current > 0
          ? Math.min(crossfadeSecondsRef.current, 1.8)
          : 0;
      void loadAndPlayTrack(prevTrack, manualFade);
    }
  }, [
    currentTime,
    queueIds,
    trackMap,
    tracks,
    currentTrackId,
    loadAndPlayTrack,
    cancelCrossfadeAndSilenceOutgoing,
    getActiveYt,
    getActiveAudio,
  ]);

  const seek = useCallback(
    (seconds: number) => {
      cancelCrossfadeAndSilenceOutgoing();
      if (activeEngineRef.current === 'youtube') {
        getActiveYt()?.seekTo(Math.max(0, seconds), true);
        setCurrentTime(seconds);
        return;
      }
      const audio = getActiveAudio();
      if (!audio) return;
      const target = Math.max(0, Math.min(seconds, audio.duration || seconds));
      audio.currentTime = target;
      setCurrentTime(target);
    },
    [cancelCrossfadeAndSilenceOutgoing, getActiveYt, getActiveAudio]
  );

  const setAndApplyShuffleMode = useCallback(
    (nextMode: ShuffleMode) => {
      setShuffleMode(nextMode);
      const source = baseQueueIdsRef.current.length > 0 ? baseQueueIdsRef.current : queueIds;
      applyShuffleToQueue(nextMode, currentTrack, source);
    },
    [queueIds, currentTrack, applyShuffleToQueue]
  );

  const cycleShuffleMode = useCallback((): ShuffleMode => {
    const nextMode: ShuffleMode =
      shuffleMode === 'off' ? 'random' : shuffleMode === 'random' ? 'smart' : 'off';
    setAndApplyShuffleMode(nextMode);
    return nextMode;
  }, [shuffleMode, setAndApplyShuffleMode]);

  const toggleSmartShuffle = useCallback((): ShuffleMode => {
    const nextMode: ShuffleMode = shuffleMode === 'smart' ? 'off' : 'smart';
    setAndApplyShuffleMode(nextMode);
    return nextMode;
  }, [shuffleMode, setAndApplyShuffleMode]);

  const reshuffleSmartQueue = useCallback(() => {
    const source = baseQueueIdsRef.current.length > 0 ? baseQueueIdsRef.current : queueIds;
    setShuffleMode('smart');
    applyShuffleToQueue('smart', currentTrack, source);
  }, [queueIds, currentTrack, applyShuffleToQueue]);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  // Trigger early automatic crossfade cleanly before track end
  const maybeTriggerEndCrossfade = useCallback(
    (nowSec: number, totalDurSec: number) => {
      const configuredFade = crossfadeSecondsRef.current;
      if (
        configuredFade <= 0 ||
        !isPlayingRef.current ||
        !activeTrackRef.current ||
        repeatModeRef.current === 'one'
      ) {
        return;
      }
      if (!Number.isFinite(totalDurSec) || totalDurSec < 5 || nowSec < 1.5) return;
      if (crossfadeFromTrackIdRef.current === activeTrackRef.current.id) return;

      const effectiveFade = Math.min(configuredFade, Math.max(0.5, (totalDurSec - 2) / 2));
      const remaining = totalDurSec - nowSec;
      if (remaining > 0 && remaining <= effectiveFade) {
        const nextTrack = getNextTrackCandidate(true);
        if (!nextTrack || nextTrack.id === activeTrackRef.current.id) return;
        crossfadeFromTrackIdRef.current = activeTrackRef.current.id;
        void loadAndPlayTrack(nextTrack, effectiveFade);
      }
    },
    [getNextTrackCandidate, loadAndPlayTrack]
  );

  // Poll YouTube player progress + crossfade window detection when YouTube engine is active
  useEffect(() => {
    if (!isPlaying || activeEngineRef.current !== 'youtube') return;
    const interval = window.setInterval(() => {
      const yt = getActiveYt();
      if (!yt || activeEngineRef.current !== 'youtube') return;
      try {
        const t = yt.getCurrentTime();
        const d = yt.getDuration();
        if (Number.isFinite(t)) setCurrentTime(t);
        if (Number.isFinite(d) && d > 0) setDuration(d);
        if (currentTrack) {
          listenedAccumulatorRef.current.track = currentTrack;
          listenedAccumulatorRef.current.seconds += 0.4;
        }
        if (Number.isFinite(t) && Number.isFinite(d) && d > 0) {
          maybeTriggerEndCrossfade(t, d);
        }
      } catch {
        // ignore
      }
    }, 400);
    return () => clearInterval(interval);
  }, [isPlaying, currentTrack, getActiveYt, maybeTriggerEndCrossfade]);

  // HTML5 Audio event listeners attached to BOTH decks (filtered by activeHtmlDeckRef)
  useEffect(() => {
    const cleanups: Array<() => void> = [];

    ([0, 1] as DeckIdx[]).forEach((deckIdx) => {
      const audio = audioDecksRef.current[deckIdx];
      if (!audio) return;

      const handleTimeUpdate = () => {
        if (activeEngineRef.current !== 'html5' || activeHtmlDeckRef.current !== deckIdx) return;
        const now = audio.currentTime;
        const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
        setCurrentTime(now);
        if (!audio.paused && currentTrack) {
          const delta = Math.abs(now - lastTickTimeRef.current);
          if (delta > 0 && delta < 2) {
            listenedAccumulatorRef.current.track = currentTrack;
            listenedAccumulatorRef.current.seconds += delta;
          }
        }
        lastTickTimeRef.current = now;
        if (dur > 0) {
          maybeTriggerEndCrossfade(now, dur);
        }
      };

      const handleLoadedMetadata = () => {
        if (activeEngineRef.current !== 'html5' || activeHtmlDeckRef.current !== deckIdx) return;
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDuration(audio.duration);
        }
      };

      const handleEnded = () => {
        if (activeEngineRef.current !== 'html5' || activeHtmlDeckRef.current !== deckIdx) return;
        flushListeningTime();
        playNext(true);
      };

      const handlePlay = () => {
        if (activeEngineRef.current === 'html5' && activeHtmlDeckRef.current === deckIdx) {
          setIsPlaying(true);
        }
      };
      const handlePause = () => {
        if (activeEngineRef.current === 'html5' && activeHtmlDeckRef.current === deckIdx) {
          setIsPlaying(false);
        }
      };

      audio.addEventListener('timeupdate', handleTimeUpdate);
      audio.addEventListener('loadedmetadata', handleLoadedMetadata);
      audio.addEventListener('ended', handleEnded);
      audio.addEventListener('play', handlePlay);
      audio.addEventListener('pause', handlePause);

      cleanups.push(() => {
        audio.removeEventListener('timeupdate', handleTimeUpdate);
        audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
        audio.removeEventListener('ended', handleEnded);
        audio.removeEventListener('play', handlePlay);
        audio.removeEventListener('pause', handlePause);
      });
    });

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [currentTrack, flushListeningTime, playNext, maybeTriggerEndCrossfade]);

  // OS / Lockscreen MediaSession integration
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album || 'Mənim Musiqim',
      artwork: currentTrack.coverDataUrl
        ? [{ src: currentTrack.coverDataUrl, sizes: '512x512', type: 'image/jpeg' }]
        : [],
    });

    navigator.mediaSession.setActionHandler('play', () => void togglePlay());
    navigator.mediaSession.setActionHandler('pause', () => void togglePlay());
    navigator.mediaSession.setActionHandler('previoustrack', () => playPrev());
    navigator.mediaSession.setActionHandler('nexttrack', () => playNext(false));
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') seek(details.seekTime);
    });
  }, [currentTrack, togglePlay, playPrev, playNext, seek]);

  const queueTracks = queueIds
    .map((id) => trackMap.get(id))
    .filter((t): t is Track => Boolean(t));

  return {
    currentTrack,
    isPlaying,
    isLoadingAudio,
    isCrossfading,
    audioError,
    currentTime,
    duration,
    shuffleMode,
    repeatMode,
    volume,
    isMuted,
    eqPreset,
    queueTracks,
    getFrequencyData,
    setVolume,
    toggleMute,
    setEqPreset,
    addTrackToQueue,
    setShuffleMode: setAndApplyShuffleMode,
    cycleShuffleMode,
    toggleSmartShuffle,
    reshuffleSmartQueue,
    cycleRepeat,
    playTrack,
    togglePlay,
    playNext,
    playPrev,
    seek,
  };
}
