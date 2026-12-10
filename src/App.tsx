import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'motion/react';
import {
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Globe2,
  Heart,
  Home,
  Library,
  Loader2,
  Maximize2,
  Minimize2,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  Settings,
  Sparkles,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import {
  WORLD_REGIONS,
  type WorldRegionId,
} from './data/globalHitsCatalog';
import { GENRE_LABELS_AZ, getTrackTempoProfile } from './utils/tempoProfile';
import { LOCAL_USER } from './types';
import { AiPlaylistsSection } from './components/AiPlaylistsSection';
import { CollectionDetailView } from './components/CollectionDetailView';
import { CoverArt } from './components/CoverArt';
import { DesktopPlayerBar } from './components/DesktopPlayerBar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LyricsModal } from './components/LyricsModal';
import { MiniPlayer } from './components/MiniPlayer';
import { NowPlayingModal } from './components/NowPlayingModal';
import { PlaylistModal } from './components/PlaylistModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RightNowPlayingPanel } from './components/RightNowPlayingPanel';
import { SettingsView } from './components/SettingsView';
import { ShareTrackModal } from './components/ShareTrackModal';
import { StatsSection } from './components/StatsSection';
import { TrackActionsSheet } from './components/TrackActionsSheet';
import { TrackRow } from './components/TrackRow';
import { UploadTrackModal } from './components/UploadTrackModal';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  AI_AUTO_PLAYLIST_IDS,
  addSampleMusicCollection,
  addYouTubeTrackFromUrl,
  cacheTrackForOffline,
  createPlaylist,
  deletePlaylist,
  deleteTrack,
  ensureUserProfile,
  recordPlaybackStats,
  removeTrackOfflineCache,
  renamePlaylist,
  subscribePlaybackHistory,
  subscribePlaylists,
  subscribeTracks,
  subscribeUserProfile,
  toggleTrackFavorite,
  updatePlaylistTracks,
  updateTrackLyrics,
  updateTrackMetadata,
  uploadPersonalTrack,
  upsertAiAutoPlaylists,
} from './services/localMusicService';
import type {
  CollectionView,
  LibrarySection,
  PlaybackEvent,
  Playlist,
  TabId,
  Track,
  UserProfile,
} from './types';
import {
  DEFAULT_APP_SETTINGS,
  applyAppSettingsToDocument,
  readSavedAppSettings,
  saveAppSettings,
  type AppSettings,
} from './utils/appSettings';
import {
  analyzeListeningHabits,
  generateAiAutoPlaylists,
} from './utils/aiPlaylistEngine';
import { ARTWORK_ASSETS, formatBytes, getTimeGreeting } from './utils/mediaUtils';
import {
  deleteAudioBlobOffline,
  listCachedTrackIds,
  requestPersistentStorage,
} from './utils/offlineAudioDb';
import { getTrackGeography } from './utils/trackGeography';

const RENDER_BATCH = 40;

function MenimMusiqimApp() {
  const isOnline = useOnlineStatus();

  const user = LOCAL_USER;

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [tracksLoaded, setTracksLoaded] = useState(false);
  const [playlistsLoaded, setPlaylistsLoaded] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [playbackHistory, setPlaybackHistory] = useState<PlaybackEvent[]>([]);
  const [cachedIds, setCachedIds] = useState<Set<string>>(new Set());
  const [offlineCacheBytes, setOfflineCacheBytes] = useState(0);
  const [storagePersistenceGranted, setStoragePersistenceGranted] = useState<boolean | null>(null);
  const [libraryError, setLibraryError] = useState<Error | null>(null);

  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [homeFilter, setHomeFilter] = useState<'all' | 'songs' | 'playlists' | 'stats'>('all');
  const [librarySection, setLibrarySection] = useState<LibrarySection>('songs');
  const [sidebarFilter, setSidebarFilter] = useState<'all' | 'playlists' | 'regions'>('all');
  const [collectionView, setCollectionView] = useState<CollectionView | null>(null);
  const [visibleTrackLimit, setVisibleTrackLimit] = useState(RENDER_BATCH);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);

  // Desktop Back/Forward history stack
  type NavRoute = { tab: TabId; collection: CollectionView | null };
  const [navHistory, setNavHistory] = useState<NavRoute[]>([{ tab: 'home', collection: null }]);
  const [navIndex, setNavIndex] = useState(0);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchRegionFilter, setSearchRegionFilter] = useState<'all' | WorldRegionId>('all');
  const [searchFormatFilter, setSearchFormatFilter] = useState<'all' | 'mp3' | 'wav' | 'm4a' | 'offline'>('all');

  // Modals & sheets
  const [isNowPlayingOpen, setIsNowPlayingOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [lyricsModalTrack, setLyricsModalTrack] = useState<Track | null>(null);
  const deepLinkHandledRef = useRef(false);
  const [playlistModalState, setPlaylistModalState] = useState<{
    open: boolean;
    editing: Playlist | null;
  }>({ open: false, editing: null });
  const [selectedMenuTrack, setSelectedMenuTrack] = useState<Track | null>(null);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [isCloseConfirmOpen, setIsCloseConfirmOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  // Loading & toast feedback
  const [isAddingStarter, setIsAddingStarter] = useState(false);
  const [isCachingBatch, setIsCachingBatch] = useState(false);
  const [isCachingSingle, setIsCachingSingle] = useState(false);
  const [isGeneratingAiPlaylists, setIsGeneratingAiPlaylists] = useState(false);
  const [aiPlaylistsError, setAiPlaylistsError] = useState<string | null>(null);
  const [aiLastSyncedAt, setAiLastSyncedAt] = useState<number | null>(null);
  const aiSyncRunningRef = useRef(false);
  const aiAutoTriggerRef = useRef<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [appSettings, setAppSettings] = useState<AppSettings>(readSavedAppSettings);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    applyAppSettingsToDocument(appSettings);
    saveAppSettings(appSettings);
  }, [appSettings]);

  const handleUpdateAppSettings = useCallback((patch: Partial<AppSettings>) => {
    setAppSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetAppSettings = useCallback(() => {
    setAppSettings(DEFAULT_APP_SETTINGS);
    showToast('Ayarlar standart vəziyyətə sıfırlandı');
  }, [showToast]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const refreshOfflineCacheStatus = useCallback(async () => {
    if (!user) return;
    try {
      const { ids, totalBytes } = await listCachedTrackIds(user.uid);
      setCachedIds(ids);
      setOfflineCacheBytes(totalBytes);
    } catch (error) {
      setLibraryError(error instanceof Error ? error : new Error(String(error)));
    }
  }, [user]);

  const handleClearOfflineCache = useCallback(async () => {
    if (!user) return;
    try {
      const ids = Array.from(cachedIds);
      for (const trackId of ids) {
        await deleteAudioBlobOffline(user.uid, trackId);
      }
      await refreshOfflineCacheStatus();
      showToast('Cihazdakı oflayn keş yaddaşı təmizləndi');
    } catch (error) {
      setLibraryError(error instanceof Error ? error : new Error(String(error)));
    }
  }, [user, cachedIds, refreshOfflineCacheStatus, showToast]);

  const handleRequestStoragePersistence = useCallback(async () => {
    try {
      setStoragePersistenceGranted(await requestPersistentStorage());
    } catch (error) {
      setLibraryError(error instanceof Error ? error : new Error(String(error)));
    }
  }, []);

  // Subscribe to the local browser library.
  useEffect(() => {
    void ensureUserProfile(user).catch(setLibraryError);
    void refreshOfflineCacheStatus();
    void requestPersistentStorage()
      .then(setStoragePersistenceGranted)
      .catch((error: unknown) =>
        setLibraryError(error instanceof Error ? error : new Error(String(error)))
      );

    const reportLibraryError = (error: Error) => setLibraryError(error);
    const unsubProfile = subscribeUserProfile(user.uid, setProfile, reportLibraryError);
    const unsubTracks = subscribeTracks(
      user.uid,
      (rows) => {
        setTracks(rows);
        setTracksLoaded(true);
      },
      reportLibraryError
    );
    const unsubPlaylists = subscribePlaylists(
      user.uid,
      (rows) => {
        setPlaylists(rows);
        setPlaylistsLoaded(true);
      },
      reportLibraryError
    );
    const unsubHistory = subscribePlaybackHistory(
      user.uid,
      (rows) => {
        setPlaybackHistory(rows);
        setHistoryLoaded(true);
      },
      reportLibraryError
    );

    return () => {
      unsubProfile();
      unsubTracks();
      unsubPlaylists();
      unsubHistory();
    };
  }, [user, refreshOfflineCacheStatus]);

  const handleRecordPlayback = useCallback(
    (track: Track, listenedSeconds: number) => {
      if (!user) return;
      void recordPlaybackStats(user.uid, track, listenedSeconds).catch((error: unknown) =>
        setLibraryError(error instanceof Error ? error : new Error(String(error)))
      );
    },
    [user]
  );

  const player = useAudioPlayer({
    user,
    tracks,
    crossfadeSeconds: appSettings.crossfadeSeconds,
    onRecordPlayback: handleRecordPlayback,
    onCacheUpdated: refreshOfflineCacheStatus,
  });

  // Resolve incoming deep link (?track=...&title=...&artist=...)
  useEffect(() => {
    if (!user || !tracksLoaded || tracks.length === 0 || deepLinkHandledRef.current) return;
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const trackParam = params.get('track');
    const titleParam = params.get('title')?.toLowerCase().trim();
    const artistParam = params.get('artist')?.toLowerCase().trim();
    if (!trackParam && !titleParam) return;

    const matched =
      (trackParam ? tracks.find((t) => t.id === trackParam) : undefined) ||
      (titleParam
        ? tracks.find(
            (t) =>
              t.title.toLowerCase().trim() === titleParam &&
              (!artistParam || t.artist.toLowerCase().includes(artistParam))
          )
        : undefined);

    if (matched) {
      deepLinkHandledRef.current = true;
      player.playTrack(matched, tracks);
      setIsNowPlayingOpen(true);
      showToast(`Paylaşılan mahnı açıldı: ${matched.title}`);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [user, tracksLoaded, tracks, player, showToast]);

  const favoriteTracks = useMemo(() => tracks.filter((t) => t.isFavorite), [tracks]);
  const offlineTracks = useMemo(
    () => tracks.filter((t) => cachedIds.has(t.id)),
    [tracks, cachedIds]
  );

  const trackById = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
  const activeLyricsTrack = useMemo(
    () => (lyricsModalTrack ? trackById.get(lyricsModalTrack.id) || lyricsModalTrack : null),
    [lyricsModalTrack, trackById]
  );

  const activeCollectionTracks = useMemo(() => {
    if (!collectionView) return [];
    if (collectionView.type === 'all-songs') return tracks;
    if (collectionView.type === 'favorites') return favoriteTracks;
    if (collectionView.type === 'offline') return offlineTracks;
    const pl = playlists.find((p) => p.id === collectionView.playlistId);
    if (!pl) return [];
    return pl.trackIds.map((id) => trackById.get(id)).filter((t): t is Track => Boolean(t));
  }, [collectionView, tracks, favoriteTracks, offlineTracks, playlists, trackById]);

  const activeCollectionPlaylist = useMemo(() => {
    if (collectionView?.type !== 'playlist') return undefined;
    return playlists.find((p) => p.id === collectionView.playlistId);
  }, [collectionView, playlists]);

  // Search Filtering (instant client-side over private library including country/region)
  const filteredSearchTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tracks.filter((t) => {
      const geo = getTrackGeography(t);
      const matchesText =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        (t.album || '').toLowerCase().includes(q) ||
        (geo?.country || '').toLowerCase().includes(q);
      if (!matchesText) return false;
      if (searchRegionFilter !== 'all' && geo?.region !== searchRegionFilter) return false;
      if (searchFormatFilter === 'offline') return cachedIds.has(t.id);
      if (searchFormatFilter === 'mp3') return t.mimeType.includes('mpeg') || (t.bitrateLabel || '').toLowerCase().includes('mp3');
      if (searchFormatFilter === 'wav') return t.mimeType.includes('wav') || (t.bitrateLabel || '').toLowerCase().includes('wav');
      if (searchFormatFilter === 'm4a') return t.mimeType.includes('mp4') || t.mimeType.includes('aac') || (t.bitrateLabel || '').toLowerCase().includes('m4a');
      return true;
    });
  }, [tracks, searchQuery, searchRegionFilter, searchFormatFilter, cachedIds]);

  const filteredSearchPlaylists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return playlists;
    return playlists.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)
    );
  }, [playlists, searchQuery]);

  const worldRegionCounts = useMemo(() => {
    const counts = new Map<WorldRegionId, number>();
    for (const t of tracks) {
      const reg = getTrackGeography(t).region;
      if (reg) counts.set(reg, (counts.get(reg) || 0) + 1);
    }
    return counts;
  }, [tracks]);

  const featuredSpotlightTrack = useMemo(() => {
    if (player.currentTrack) return player.currentTrack;
    return (
      tracks.find((t) => t.id === 'trk_az_01') ||
      tracks.find((t) => t.id === 'trk_yt_ki0Ocze98U8') ||
      tracks[0] ||
      null
    );
  }, [player.currentTrack, tracks]);

  // Handlers
  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const handleMinimizeWindow = useCallback(() => {
    setIsRightPanelOpen(false);
    showToast('Tətbiq kompakt görünüşə keçirildi');
  }, [showToast]);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      showToast('Tam ekran rejimi bu brauzerdə açıla bilmədi');
    }
  }, [showToast]);

  const handleConfirmClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    setIsCloseConfirmOpen(false);
    window.setTimeout(() => {
      window.close();
      window.setTimeout(() => setIsClosing(false), 300);
    }, 650);
  }, [isClosing]);

  const handleToggleFavorite = async (track: Track) => {
    if (!user) return;
    await toggleTrackFavorite(user.uid, track.id, !track.isFavorite);
    showToast(!track.isFavorite ? 'Sevimlilərə əlavə edildi' : 'Sevimlilərdən çıxarıldı');
  };

  const handleToggleOfflineCache = async (track: Track) => {
    if (!user) return;
    setIsCachingSingle(true);
    try {
      if (cachedIds.has(track.id)) {
        await removeTrackOfflineCache(user.uid, track.id);
        await refreshOfflineCacheStatus();
        showToast('Oflayn keşdən silindi');
      } else {
        const ok = await cacheTrackForOffline(user, track);
        await refreshOfflineCacheStatus();
        showToast(
          ok
            ? 'Mahnı oflayn dinləmə üçün saxlanıldı'
            : 'Oflayn saxlama üçün internet bağlantısı tələb olunur'
        );
      }
    } finally {
      setIsCachingSingle(false);
    }
  };

  const handleCacheBatch = async (tracksToCache: Track[]) => {
    if (!user || tracksToCache.length === 0) return;
    setIsCachingBatch(true);
    try {
      let cachedCount = 0;
      for (const tr of tracksToCache) {
        if (!cachedIds.has(tr.id)) {
          const ok = await cacheTrackForOffline(user, tr);
          if (ok) cachedCount += 1;
        }
      }
      await refreshOfflineCacheStatus();
      showToast(
        cachedCount > 0
          ? `${cachedCount} mahnı oflayn keşə əlavə edildi`
          : 'Bütün seçilmiş mahnılar artıq oflayn hazırdır'
      );
    } finally {
      setIsCachingBatch(false);
    }
  };

  const handleTogglePlaylistMembership = async (playlist: Playlist, trackId: string) => {
    if (!user) return;
    const exists = playlist.trackIds.includes(trackId);
    const nextIds = exists
      ? playlist.trackIds.filter((id) => id !== trackId)
      : [...playlist.trackIds, trackId];
    await updatePlaylistTracks(user.uid, playlist.id, nextIds);
    showToast(exists ? `“${playlist.name}” pleylistindən çıxarıldı` : `“${playlist.name}” pleylistinə əlavə edildi`);
  };

  const handleShufflePlay = (list: Track[]) => {
    if (list.length === 0) return;
    const randomTrack = list[Math.floor(Math.random() * list.length)];
    player.playTrack(randomTrack, list, 'smart');
    showToast('Ağıllı Qarışdırma aktivdir · Oxşar temp və janr');
  };

  const handleUploadTrack = async (payload: {
    file: File;
    title: string;
    artist: string;
    album: string;
    coverDataUrl: string;
    durationOverride: number;
    playlistId?: string;
  }) => {
    if (!user) return;
    const created = await uploadPersonalTrack(user, payload);
    if (payload.playlistId) {
      const targetPl = playlists.find((p) => p.id === payload.playlistId);
      if (targetPl) {
        await updatePlaylistTracks(user.uid, targetPl.id, [...targetPl.trackIds, created.id]);
      }
    }
    await refreshOfflineCacheStatus();
    showToast(`“${created.title}” kitabxanaya əlavə edildi`);
  };

  const handleAddYouTubeLink = async (payload: {
    youtubeUrl: string;
    title?: string;
    artist?: string;
    coverDataUrl?: string;
    playlistId?: string;
  }) => {
    if (!user) return;
    const created = await addYouTubeTrackFromUrl(
      user,
      payload.youtubeUrl,
      payload.title,
      payload.artist,
      payload.coverDataUrl
    );
    if (payload.playlistId) {
      const targetPl = playlists.find((p) => p.id === payload.playlistId);
      if (targetPl && !targetPl.trackIds.includes(created.id)) {
        await updatePlaylistTracks(user.uid, targetPl.id, [...targetPl.trackIds, created.id]);
      }
    }
    showToast(`“${created.title}” YouTube-dan əlavə edildi`);
  };

  const handleAddStarterPack = async () => {
    if (!user || isAddingStarter) return;
    setIsAddingStarter(true);
    try {
      const added = await addSampleMusicCollection(user);
      await refreshOfflineCacheStatus();
      showToast(
        added > 0
          ? `${added} nümunə mahnısı oflayn kitabxanaya əlavə edildi`
          : 'Bütün nümunə mahnılar artıq kitabxanadadır'
      );
    } finally {
      setIsAddingStarter(false);
    }
  };

  const navigateToRoute = useCallback(
    (nextTab: TabId, nextCollection: CollectionView | null) => {
      setActiveTab(nextTab);
      setCollectionView(nextCollection);
      setNavHistory((prev) => {
        const sliced = prev.slice(0, navIndex + 1);
        const current = sliced[sliced.length - 1];
        if (
          current &&
          current.tab === nextTab &&
          JSON.stringify(current.collection) === JSON.stringify(nextCollection)
        ) {
          return prev;
        }
        const updated = [...sliced, { tab: nextTab, collection: nextCollection }];
        setNavIndex(updated.length - 1);
        return updated;
      });
    },
    [navIndex]
  );

  const openCollection = useCallback(
    (view: CollectionView | null) => {
      if (!view) {
        navigateToRoute(activeTab, null);
      } else {
        navigateToRoute(activeTab, view);
      }
    },
    [activeTab, navigateToRoute]
  );

  const handleNavBack = useCallback(() => {
    if (navIndex <= 0) return;
    const targetIdx = navIndex - 1;
    const target = navHistory[targetIdx];
    if (!target) return;
    setNavIndex(targetIdx);
    setActiveTab(target.tab);
    setCollectionView(target.collection);
  }, [navHistory, navIndex]);

  const handleNavForward = useCallback(() => {
    if (navIndex >= navHistory.length - 1) return;
    const targetIdx = navIndex + 1;
    const target = navHistory[targetIdx];
    if (!target) return;
    setNavIndex(targetIdx);
    setActiveTab(target.tab);
    setCollectionView(target.collection);
  }, [navHistory, navIndex]);

  const switchMainTab = useCallback(
    (tab: TabId) => {
      navigateToRoute(tab, null);
    },
    [navigateToRoute]
  );

  const sidebarPlaylists = useMemo(() => {
    if (sidebarFilter === 'regions') return [];
    if (sidebarFilter === 'playlists') {
      return playlists.filter((p) => !p.id.startsWith('pl_region_'));
    }
    return playlists;
  }, [playlists, sidebarFilter]);

  const aiPlaylists = useMemo(() => {
    const order: Record<string, number> = {
      pl_ai_weekly_discoveries: 0,
      pl_ai_frequently_played: 1,
      pl_ai_taste_mix: 2,
    };
    return playlists
      .filter((p) => Boolean(p.autoType) || AI_AUTO_PLAYLIST_IDS.has(p.id))
      .sort((a, b) => (order[a.id] ?? 9) - (order[b.id] ?? 9));
  }, [playlists]);

  const habitInsights = useMemo(
    () => analyzeListeningHabits(tracks, playbackHistory, profile).insights,
    [tracks, playbackHistory, profile]
  );

  const handleRefreshAiPlaylists = useCallback(
    async (forceRefresh = true) => {
      if (!user || tracks.length === 0 || aiSyncRunningRef.current) return;
      aiSyncRunningRef.current = true;
      setIsGeneratingAiPlaylists(true);
      setAiPlaylistsError(null);
      try {
        const curated = await generateAiAutoPlaylists(
          tracks,
          playbackHistory,
          profile,
          forceRefresh
        );
        await upsertAiAutoPlaylists(user.uid, curated);
        const now = Date.now();
        setAiLastSyncedAt(now);
        try {
          localStorage.setItem(
            `mm_ai_pl_sync_${user.uid}`,
            JSON.stringify({
              timestamp: now,
              totalPlays: profile?.totalPlays || 0,
              historyCount: playbackHistory.length,
            })
          );
        } catch {
          // ignore storage write failure
        }
        if (forceRefresh) {
          showToast('AI pleylistləri dinləmə vərdişlərinizə görə yeniləndi');
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'AI pleylistləri yaradılarkən xəta baş verdi.';
        setAiPlaylistsError(msg);
        if (forceRefresh) {
          showToast(msg);
        }
      } finally {
        aiSyncRunningRef.current = false;
        setIsGeneratingAiPlaylists(false);
      }
    },
    [user, tracks, playbackHistory, profile, showToast]
  );

  // Automatically create & refresh AI playlists ('Həftəlik kəşflər', 'Tez-tez dinlədikləriniz', 'AI Miks')
  useEffect(() => {
    if (
      !user ||
      !tracksLoaded ||
      !playlistsLoaded ||
      !historyLoaded ||
      tracks.length < 10 ||
      aiSyncRunningRef.current
    ) {
      return;
    }

    const syncStorageKey = `mm_ai_pl_sync_${user.uid}`;
    let lastSyncTs = 0;
    let lastHistoryCount = 0;
    let lastTotalPlays = 0;
    try {
      const raw = localStorage.getItem(syncStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          timestamp?: number;
          historyCount?: number;
          totalPlays?: number;
        };
        lastSyncTs = parsed.timestamp || 0;
        lastHistoryCount = parsed.historyCount || 0;
        lastTotalPlays = parsed.totalPlays || 0;
      }
    } catch {
      // ignore
    }

    if (lastSyncTs > 0 && aiLastSyncedAt === null) {
      setAiLastSyncedAt(lastSyncTs);
    }

    const missingAiPlaylists = aiPlaylists.length < 3;
    const isStaleDaily = Date.now() - lastSyncTs > 24 * 60 * 60 * 1000;
    const currentPlays = (profile?.totalPlays || 0) + playbackHistory.length;
    const prevPlays = lastTotalPlays + lastHistoryCount;
    const hasSignificantNewHabits = currentPlays - prevPlays >= 3;

    if (!missingAiPlaylists && !isStaleDaily && !hasSignificantNewHabits) {
      return;
    }

    const attemptKey = `${user.uid}:${aiPlaylists.length}:${currentPlays}`;
    if (aiAutoTriggerRef.current === attemptKey) return;
    aiAutoTriggerRef.current = attemptKey;

    void handleRefreshAiPlaylists(hasSignificantNewHabits);
  }, [
    user,
    tracksLoaded,
    playlistsLoaded,
    historyLoaded,
    tracks.length,
    aiPlaylists.length,
    playbackHistory.length,
    profile?.totalPlays,
    aiLastSyncedAt,
    handleRefreshAiPlaylists,
  ]);

  const aiLastSyncedLabel = useMemo(() => {
    if (!aiLastSyncedAt) return null;
    try {
      return new Date(aiLastSyncedAt).toLocaleTimeString('az-AZ', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return null;
    }
  }, [aiLastSyncedAt]);

  if (libraryError) throw libraryError;

  const visibleHomeTracks = tracks.slice(0, visibleTrackLimit);
  const currentContextTitle = collectionView
    ? collectionView.type === 'all-songs'
      ? 'Mənim Mahnılarım'
      : collectionView.type === 'favorites'
        ? 'Sevimlilər'
        : collectionView.type === 'offline'
          ? 'Oflayn Keş'
          : activeCollectionPlaylist?.name || 'Mənim Musiqilərim'
    : 'Mənim Musiqilərim';

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <motion.div
          animate={{ opacity: isClosing ? 0 : 1, scale: isClosing ? 0.985 : 1, filter: isClosing ? 'blur(8px)' : 'blur(0px)' }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="min-h-screen md:h-screen md:overflow-hidden bg-[#000000] text-white flex flex-col origin-center"
        >
          {/* Desktop Global Studio Top Bar */}
      <header className="hidden md:flex items-center justify-between h-[60px] px-4 bg-[#000000] shrink-0 gap-4 z-30">
        {/* Left: Brand + History Back/Forward */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => switchMainTab('home')}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <img
              src={ARTWORK_ASSETS.appIcon}
              alt="Mənim Musiqilərim loqosu"
              className="w-9 h-9 rounded-lg object-cover ring-1 ring-white/15 shrink-0 shadow-[0_4px_14px_rgba(0,0,0,0.5)] group-hover:ring-[#1DB954]/60 transition"
            />
            <span className="font-display font-bold text-sm tracking-tight text-white group-hover:text-[#1DB954] transition-colors">
              Mənim Musiqilərim
            </span>
          </button>

          <div className="flex items-center gap-1 ml-1">
            <button
              type="button"
              onClick={handleNavBack}
              disabled={navIndex <= 0}
              aria-label="Geri qayıt"
              className="w-8 h-8 rounded-full bg-[#141414] hover:bg-[#242424] disabled:opacity-35 flex items-center justify-center text-white transition cursor-pointer disabled:cursor-default"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={handleNavForward}
              disabled={navIndex >= navHistory.length - 1}
              aria-label="İrəli get"
              className="w-8 h-8 rounded-full bg-[#141414] hover:bg-[#242424] disabled:opacity-35 flex items-center justify-center text-white transition cursor-pointer disabled:cursor-default"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {/* Center: Home Button + Pro Search Bar */}
        <div className="flex items-center gap-2 flex-1 max-w-[540px]">
          <button
            type="button"
            onClick={() => switchMainTab('home')}
            aria-label="Ana Səhifə"
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition cursor-pointer ${
              activeTab === 'home' && !collectionView
                ? 'bg-[#242424] text-white'
                : 'bg-[#181818] text-[#B3B3B3] hover:text-white hover:bg-[#242424]'
            }`}
          >
            <Home size={19} />
          </button>

          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A7A7A7] pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => {
                if (activeTab !== 'search' || collectionView) {
                  switchMainTab('search');
                }
              }}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeTab !== 'search' || collectionView) {
                  switchMainTab('search');
                }
              }}
              placeholder="Nə dinləmək istəyirsiniz? (mahnı, ifaçı, ölkə)"
              className="w-full h-10 rounded-full bg-[#1F1F1F] hover:bg-[#282828] border border-white/[0.06] focus:border-white/30 focus:bg-[#242424] focus:outline-none pl-10 pr-20 text-xs sm:text-sm text-white placeholder-[#9A9A9A] transition"
            />
            <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Axtarışı təmizlə"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#A7A7A7] hover:text-white cursor-pointer"
                >
                  <X size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSearchRegionFilter('all');
                  switchMainTab('search');
                }}
                title="Ölkələr və Regionlar üzrə bax"
                aria-label="Ölkələr üzrə kəşf et"
                className="w-8 h-7 rounded-full border-l border-white/10 flex items-center justify-center text-[#B3B3B3] hover:text-[#1DB954] cursor-pointer"
              >
                <Globe2 size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Upload + Settings + PWA Install + Account Menu */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />

          <button
            type="button"
            onClick={() => switchMainTab('settings')}
            aria-label="Ayarlar və Özəlləşdirmə"
            title="Ayarlar və Özəlləşdirmə"
            className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
              activeTab === 'settings' && !collectionView
                ? 'bg-[#1DB954] text-black'
                : 'bg-[#181818] text-[#B3B3B3] hover:text-white hover:bg-[#242424]'
            }`}
          >
            <Settings size={17} />
          </button>

          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="h-9 px-4 rounded-full bg-[#1DB954] hover:bg-[#1ED760] active:scale-95 text-black font-bold text-xs flex items-center gap-1.5 shadow-[0_4px_14px_rgba(29,185,84,0.28)] transition cursor-pointer"
          >
            <Upload size={14} />
            <span>Mahnı Yüklə</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAccountMenu((p) => !p)}
              aria-label="Hesab menyusu"
              className="w-9 h-9 rounded-full bg-[#242424] border border-white/15 overflow-hidden flex items-center justify-center hover:scale-105 transition cursor-pointer"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={
                    user.displayName || (user.isAnonymous ? 'Mənim cihazım' : 'Profil')
                  }
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs font-bold text-white">
                  {(user.displayName || 'M')[0]}
                </span>
              )}
            </button>

            {showAccountMenu && (
              <div className="absolute right-0 mt-2 w-60 rounded-xl bg-[#242424] border border-white/10 shadow-2xl p-3 space-y-1.5 z-50">
                <div className="pb-2 border-b border-white/10">
                  <p className="text-xs font-semibold text-white truncate">
                    {user.displayName ||
                      (user.isAnonymous ? 'Mənim cihazım' : 'Şəxsi Hesab')}
                  </p>
                  {!user.isAnonymous && (
                    <p className="text-[11px] text-[#B3B3B3] truncate">{user.email}</p>
                  )}
                  <p className="text-[10px] text-[#1DB954] mt-0.5">
                    Məlumatlar bu cihazda saxlanılır
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowAccountMenu(false);
                    switchMainTab('settings');
                  }}
                  className="w-full min-h-[38px] px-2.5 rounded-lg flex items-center gap-2 text-xs font-medium text-white hover:bg-white/5 cursor-pointer"
                >
                  <Settings size={15} className="text-[#1DB954]" />
                  <span>Ayarlar və Özəlləşdirmə</span>
                </button>
              </div>
            )}
          </div>

          <div className="ml-1 pl-2 border-l border-white/10 flex items-center gap-1">
            <button
              type="button"
              onClick={handleMinimizeWindow}
              aria-label="Tətbiqi kiçilt"
              title="Kompakt görünüş"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#A7A7A7] hover:text-white hover:bg-white/[0.08] active:scale-90 transition cursor-pointer"
            >
              <Minimize2 size={15} />
            </button>
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              aria-label="Tam ekran"
              title="Tam ekran"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#A7A7A7] hover:text-white hover:bg-white/[0.08] active:scale-90 transition cursor-pointer"
            >
              <Maximize2 size={15} />
            </button>
            <button
              type="button"
              onClick={() => setIsCloseConfirmOpen(true)}
              aria-label="Tətbiqi bağla"
              title="Bağla"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#A7A7A7] hover:text-white hover:bg-red-500/90 active:scale-90 transition cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Main 3-Panel Studio Workspace on Desktop, Full-Flow on Mobile */}
      <motion.div layout className="flex-1 md:min-h-0 flex md:px-2 md:pb-2">
        {/* LEFT LIBRARY PANEL (Desktop md+) */}
        <motion.aside
          layout="position"
          className="hidden md:flex md:mr-2 flex-col w-[264px] xl:w-[290px] shrink-0 rounded-xl bg-[#121212] border border-white/[0.06] overflow-hidden"
        >
          <div className="p-3.5 pb-2.5 space-y-3 border-b border-white/[0.05]">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => switchMainTab('library')}
                className="flex items-center gap-2 text-sm font-bold text-[#E5E5E5] hover:text-white cursor-pointer"
              >
                <Library size={18} className="text-[#1DB954]" />
                <span>Kitabxana</span>
              </button>
              <button
                type="button"
                onClick={() => setPlaylistModalState({ open: true, editing: null })}
                aria-label="Yeni pleylist yarat"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#B3B3B3] hover:text-white hover:bg-white/[0.08] cursor-pointer transition"
              >
                <Plus size={17} />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Hamısı' },
                  { id: 'playlists', label: 'Pleylistlər' },
                  { id: 'regions', label: 'Regionlar' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setSidebarFilter(chip.id)}
                  className={`h-7 px-3 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                    sidebarFilter === chip.id
                      ? 'bg-white text-black'
                      : 'bg-[#202020] text-[#CCCCCC] hover:bg-[#2A2A2A]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overflow-x-hidden studio-scrollbar-subtle p-2 space-y-0.5">
            {sidebarFilter === 'all' && (
              <>
                <button
                  type="button"
                  onClick={() => openCollection({ type: 'all-songs' })}
                  className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition cursor-pointer ${
                    collectionView?.type === 'all-songs'
                      ? 'bg-white/[0.1]'
                      : 'hover:bg-white/[0.05]'
                  }`}
                >
                  <CoverArt
                    src={ARTWORK_ASSETS.mySongs}
                    alt="Mənim Mahnılarım"
                    className="w-11 h-11 rounded-md"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white truncate">Mənim Mahnılarım</p>
                    <p className="text-[11px] text-[#9A9A9A] font-mono-nums tabular-nums truncate">
                      Kolleksiya · {tracks.length} mahnı
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => openCollection({ type: 'favorites' })}
                  className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition cursor-pointer ${
                    collectionView?.type === 'favorites'
                      ? 'bg-white/[0.1]'
                      : 'hover:bg-white/[0.05]'
                  }`}
                >
                  <CoverArt
                    src={ARTWORK_ASSETS.favorites}
                    alt="Sevimlilər"
                    className="w-11 h-11 rounded-md"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white truncate">Sevimlilər</p>
                    <p className="text-[11px] text-[#9A9A9A] font-mono-nums tabular-nums truncate">
                      Bəyənilən · {favoriteTracks.length} mahnı
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => openCollection({ type: 'offline' })}
                  className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition cursor-pointer ${
                    collectionView?.type === 'offline'
                      ? 'bg-white/[0.1]'
                      : 'hover:bg-white/[0.05]'
                  }`}
                >
                  <CoverArt
                    src={ARTWORK_ASSETS.acousticDawn}
                    alt="Oflayn Keş"
                    className="w-11 h-11 rounded-md"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white truncate">Oflayn Keş</p>
                    <p className="text-[11px] text-[#1DB954] font-mono-nums tabular-nums truncate">
                      Yaddaş · {offlineTracks.length} hazır
                    </p>
                  </div>
                </button>
              </>
            )}

            {sidebarFilter === 'regions' &&
              WORLD_REGIONS.map((region) => (
                <button
                  key={region.id}
                  type="button"
                  onClick={() => {
                    setSearchRegionFilter(region.id);
                    switchMainTab('search');
                  }}
                  className="w-full flex items-center gap-3 p-2 rounded-lg text-left hover:bg-white/[0.05] transition cursor-pointer"
                >
                  <div
                    className={`w-11 h-11 rounded-md bg-gradient-to-br ${region.gradient} flex items-center justify-center`}
                  >
                    <Globe2 size={18} style={{ color: region.accentHex }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white truncate">{region.shortLabel}</p>
                    <p className="text-[11px] text-[#9A9A9A] font-mono-nums tabular-nums truncate">
                      {worldRegionCounts.get(region.id) || 0} mahnı
                    </p>
                  </div>
                </button>
              ))}

            {sidebarPlaylists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => openCollection({ type: 'playlist', playlistId: pl.id })}
                className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition cursor-pointer ${
                  collectionView?.type === 'playlist' && collectionView.playlistId === pl.id
                    ? 'bg-white/[0.1]'
                    : 'hover:bg-white/[0.05]'
                }`}
              >
                <CoverArt src={pl.coverDataUrl} alt={pl.name} className="w-11 h-11 rounded-md" />
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-semibold truncate ${
                      collectionView?.type === 'playlist' && collectionView.playlistId === pl.id
                        ? 'text-[#1DB954]'
                        : 'text-white'
                    }`}
                  >
                    {pl.name}
                  </p>
                  <p className="text-[11px] text-[#9A9A9A] font-mono-nums tabular-nums truncate">
                    Pleylist · {pl.trackIds.length} mahnı
                  </p>
                </div>
              </button>
            ))}
          </div>
        </motion.aside>

        {/* CENTER MAIN STAGE */}
        <motion.main
          layout="position"
          transition={{ layout: { type: 'spring', stiffness: 330, damping: 32 } }}
          className={`flex-1 min-w-0 md:rounded-xl md:bg-[#121212] md:border md:border-white/[0.06] md:overflow-y-auto md:overflow-x-hidden relative ${
            player.currentTrack ? 'pb-36 md:pb-8' : 'pb-24 md:pb-8'
          }`}
        >
          {/* Dynamic top ambient radial mesh */}
          <div
            className="pointer-events-none absolute top-0 left-0 right-0 h-80 transition-opacity duration-500"
            style={{
              opacity:
                (appSettings.ambientGlowIntensity / 100) * (player.isPlaying ? 1 : 0.65),
              background:
                'radial-gradient(ellipse at 25% 0%, rgba(var(--mm-accent-rgb, 29, 185, 84), 0.28) 0%, rgba(var(--mm-accent-rgb, 29, 185, 84), 0.08) 40%, rgba(18, 18, 18, 0) 75%)',
            }}
          />

          <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
            {/* Connectivity Warning Banner (Real Offline Indicator) */}
            {!isOnline && (
              <div className="rounded-xl bg-amber-500/15 border border-amber-400/30 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-100">
                <div className="flex items-center gap-2">
                  <WifiOff size={15} className="text-amber-300 shrink-0" />
                  <span>Oflayn rejim — Keşlənmiş {offlineTracks.length} mahnı oxunur.</span>
                </div>
                <button
                  type="button"
                  onClick={() => openCollection({ type: 'offline' })}
                  className="font-semibold text-amber-300 hover:underline whitespace-nowrap cursor-pointer"
                >
                  Keşə bax
                </button>
              </div>
            )}

            {/* Collection Detail Route OR Tab Content */}
            {collectionView ? (
              <CollectionDetailView
                view={collectionView}
                tracks={activeCollectionTracks}
                allTracks={tracks}
                playlist={activeCollectionPlaylist}
                currentTrackId={player.currentTrack?.id || null}
                isPlaying={player.isPlaying}
                cachedIds={cachedIds}
                isCachingBatch={isCachingBatch}
                compactRows={appSettings.compactRows}
                onBack={() => openCollection(null)}
                onPlayTrack={(track, ctx) => player.playTrack(track, ctx)}
                onTogglePlay={() => void player.togglePlay()}
                onShufflePlay={handleShufflePlay}
                onToggleFavorite={(t) => void handleToggleFavorite(t)}
                onOpenTrackMenu={setSelectedMenuTrack}
                onCacheAll={(list) => void handleCacheBatch(list)}
                isRefreshingAi={isGeneratingAiPlaylists}
                onRefreshAiPlaylists={() => void handleRefreshAiPlaylists(true)}
                onEditPlaylist={(pl) => setPlaylistModalState({ open: true, editing: pl })}
                onDeletePlaylist={async (plId) => {
                  await deletePlaylist(user.uid, plId);
                  showToast('Pleylist silindi');
                }}
                onAddTrackToPlaylist={(pl, trackId) => void handleTogglePlaylistMembership(pl, trackId)}
                onOpenUpload={() => setIsUploadOpen(true)}
              />
            ) : (
              <>
                {/* HOME TAB (Ana Səhifə) */}
                {activeTab === 'home' && (
                  <div className="space-y-6">
                    {/* Mobile Header — Desktop uses Top Global Bar */}
                    <header className="flex md:hidden items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={ARTWORK_ASSETS.appIcon}
                          alt="Mənim Musiqilərim loqosu"
                          className="w-10 h-10 rounded-xl object-cover ring-1 ring-white/15 shrink-0 shadow-md"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#1DB954] tracking-wide truncate">
                            {getTimeGreeting()}
                            {appSettings.customStudioTagline
                              ? ` · ${appSettings.customStudioTagline}`
                              : ''}
                          </p>
                          <h1 className="text-xl font-extrabold tracking-tight text-white truncate">
                            {appSettings.customGreeting || 'Sizin Məkanınız'}
                          </h1>
                          <p className="text-[11px] text-[#9A9A9A] font-mono-nums tabular-nums">
                            {tracks.length} mahnı · {WORLD_REGIONS.length} region
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => switchMainTab('settings')}
                          aria-label="Ayarlar"
                          className="min-w-[44px] min-h-[44px] rounded-full bg-[#202020] border border-white/10 text-white flex items-center justify-center cursor-pointer"
                        >
                          <Settings size={18} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsUploadOpen(true)}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full bg-[#1DB954] hover:bg-[#1ED760] active:scale-95 text-black font-semibold text-xs shadow-[0_6px_18px_rgba(29,185,84,0.28)] transition cursor-pointer"
                        >
                          <Upload size={15} />
                          <span className="whitespace-nowrap">Yüklə</span>
                        </button>

                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setShowAccountMenu((p) => !p)}
                            aria-label="Hesab menyusu"
                            className="w-11 h-11 rounded-full bg-[#242424] border border-white/10 overflow-hidden flex items-center justify-center cursor-pointer"
                          >
                            {user.photoURL ? (
                              <img
                                src={user.photoURL}
                              alt={
                                user.displayName ||
                                (user.isAnonymous ? 'Mənim cihazım' : 'Profil')
                              }
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-sm font-bold text-white">
                                {(user.displayName || 'M')[0]}
                              </span>
                            )}
                          </button>

                          {showAccountMenu && (
                            <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#242424] border border-white/10 shadow-2xl p-3 space-y-1.5 z-40">
                              <div className="pb-2 border-b border-white/10">
                                <p className="text-xs font-semibold text-white truncate">
                                  {user.displayName ||
                                    (user.isAnonymous ? 'Mənim cihazım' : 'Şəxsi Hesab')}
                                </p>
                                {!user.isAnonymous && (
                                  <p className="text-[11px] text-[#B3B3B3] truncate">{user.email}</p>
                                )}
                              </div>
                              <PWAInstallButton compact />
                              <button
                                type="button"
                                onClick={() => {
                                  setShowAccountMenu(false);
                                  switchMainTab('settings');
                                }}
                                className="w-full min-h-[40px] px-2.5 rounded-lg flex items-center gap-2 text-xs font-medium text-white hover:bg-white/5 cursor-pointer"
                              >
                                <Settings size={15} className="text-[#1DB954]" />
                                <span>Ayarlar və Özəlləşdirmə</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </header>

                    {/* Desktop Greeting Row */}
                    <div className="hidden md:flex items-end justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold text-[#1DB954] tracking-wide">
                          {getTimeGreeting()}
                          {appSettings.customStudioTagline
                            ? ` · ${appSettings.customStudioTagline}`
                            : ''}
                        </p>
                        <h1 className="text-2xl xl:text-3xl font-extrabold tracking-tight text-white">
                          {appSettings.customGreeting || 'Sizin Məkanınız'}
                        </h1>
                      </div>
                      <p className="text-xs text-[#9A9A9A] font-mono-nums tabular-nums">
                        {tracks.length} tam versiya mahnı · {WORLD_REGIONS.length} region · {playlists.length} pleylist
                      </p>
                    </div>

                    {/* Interactive Filter Bar */}
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {(
                        [
                          { id: 'all', label: 'Hamısı' },
                          { id: 'songs', label: 'Mahnılar' },
                          { id: 'playlists', label: 'Pleylistlər' },
                          { id: 'stats', label: 'Statistika' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setHomeFilter(tab.id)}
                          className={`min-h-[36px] px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                            homeFilter === tab.id
                              ? 'bg-white text-black'
                              : 'bg-[#202020] text-[#E5E5E5] hover:bg-[#2A2A2A]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* Quick-Access 6-Tile Grid (Directly under filter chips like Pro Desktop reference) */}
                    {homeFilter !== 'stats' && (
                      <motion.section layout className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
                        <motion.div layout className="group relative flex items-center rounded-lg bg-[#222222]/85 hover:bg-[#2C2C2C] overflow-hidden transition min-h-[58px]">
                          <button
                            type="button"
                            onClick={() => openCollection({ type: 'all-songs' })}
                            className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <CoverArt
                              src={ARTWORK_ASSETS.mySongs}
                              alt="Mənim Mahnılarım"
                              className="w-14 h-14 sm:w-15 sm:h-15 rounded-none"
                            />
                            <div className="min-w-0 flex-1 pr-10">
                              <p className="text-xs sm:text-sm font-bold text-white truncate">
                                Mənim Mahnılarım
                              </p>
                              <p className="text-[11px] text-[#A7A7A7] font-mono-nums tabular-nums">
                                {tracks.length} treklər
                              </p>
                            </div>
                          </button>
                          {tracks.length > 0 && (
                            <button
                              type="button"
                              onClick={() => player.playTrack(tracks[0], tracks)}
                              aria-label="Mənim Mahnılarımı oxut"
                              className="absolute right-2.5 w-9 h-9 rounded-full bg-[#1DB954] text-black flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition cursor-pointer"
                            >
                              <Play size={15} className="fill-black ml-0.5" />
                            </button>
                          )}
                        </motion.div>

                        <motion.div layout className="group relative flex items-center rounded-lg bg-[#222222]/85 hover:bg-[#2C2C2C] overflow-hidden transition min-h-[58px]">
                          <button
                            type="button"
                            onClick={() => openCollection({ type: 'favorites' })}
                            className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <CoverArt
                              src={ARTWORK_ASSETS.favorites}
                              alt="Sevimlilər"
                              className="w-14 h-14 sm:w-15 sm:h-15 rounded-none"
                            />
                            <div className="min-w-0 flex-1 pr-10">
                              <p className="text-xs sm:text-sm font-bold text-white truncate">
                                Sevimlilər
                              </p>
                              <p className="text-[11px] text-[#A7A7A7] font-mono-nums tabular-nums">
                                {favoriteTracks.length} bəyənilən
                              </p>
                            </div>
                          </button>
                          {favoriteTracks.length > 0 && (
                            <button
                              type="button"
                              onClick={() => player.playTrack(favoriteTracks[0], favoriteTracks)}
                              aria-label="Sevimliləri oxut"
                              className="absolute right-2.5 w-9 h-9 rounded-full bg-[#1DB954] text-black flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition cursor-pointer"
                            >
                              <Play size={15} className="fill-black ml-0.5" />
                            </button>
                          )}
                        </motion.div>

                        {playlists.slice(0, 3).map((pl) => {
                          const plTracks = pl.trackIds
                            .map((id) => trackById.get(id))
                            .filter((t): t is Track => Boolean(t));
                          return (
                            <motion.div
                              layout
                              key={pl.id}
                              className="group relative flex items-center rounded-lg bg-[#222222]/85 hover:bg-[#2C2C2C] overflow-hidden transition min-h-[58px]"
                            >
                              <button
                                type="button"
                                onClick={() => openCollection({ type: 'playlist', playlistId: pl.id })}
                                className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                              >
                                <CoverArt
                                  src={pl.coverDataUrl}
                                  alt={pl.name}
                                  className="w-14 h-14 sm:w-15 sm:h-15 rounded-none"
                                />
                                <div className="min-w-0 flex-1 pr-10">
                                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                                    {pl.name}
                                  </p>
                                  <p className="text-[11px] text-[#A7A7A7] font-mono-nums tabular-nums">
                                    {pl.trackIds.length} mahnı
                                  </p>
                                </div>
                              </button>
                              {plTracks.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => player.playTrack(plTracks[0], plTracks)}
                                  aria-label={`${pl.name} oxut`}
                                  className="absolute right-2.5 w-9 h-9 rounded-full bg-[#1DB954] text-black flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition cursor-pointer"
                                >
                                  <Play size={15} className="fill-black ml-0.5" />
                                </button>
                              )}
                            </motion.div>
                          );
                        })}

                        <motion.div layout className="group relative flex items-center rounded-lg bg-[#222222]/85 hover:bg-[#2C2C2C] overflow-hidden transition min-h-[58px]">
                          <button
                            type="button"
                            onClick={() => openCollection({ type: 'offline' })}
                            className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <CoverArt
                              src={ARTWORK_ASSETS.acousticDawn}
                              alt="Oflayn Keş"
                              className="w-14 h-14 sm:w-15 sm:h-15 rounded-none"
                            />
                            <div className="min-w-0 flex-1 pr-2">
                              <p className="text-xs sm:text-sm font-bold text-white truncate">
                                Oflayn Keş
                              </p>
                              <p className="text-[11px] text-[#1DB954] font-mono-nums tabular-nums">
                                {offlineTracks.length} hazır
                              </p>
                            </div>
                          </button>
                        </motion.div>
                      </motion.section>
                    )}

                    {/* Hero Spotlight Card (Surpassing the Studio Banner in Reference Screenshot) */}
                    {homeFilter === 'all' && featuredSpotlightTrack && (
                      <motion.section layout className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#17422A] via-[#15241C] to-[#151515] border border-white/[0.1] p-4 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                        {featuredSpotlightTrack.coverDataUrl && (
                          <img
                            src={featuredSpotlightTrack.coverDataUrl}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="pointer-events-none absolute right-0 top-0 h-full w-2/3 object-cover opacity-15 blur-2xl scale-125"
                          />
                        )}
                        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
                          <div className="flex items-center gap-4 min-w-0">
                            <CoverArt
                              src={featuredSpotlightTrack.coverDataUrl}
                              alt={featuredSpotlightTrack.title}
                              className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl shadow-[0_14px_32px_rgba(0,0,0,0.6)] ring-1 ring-white/15"
                              isPlaying={
                                player.currentTrack?.id === featuredSpotlightTrack.id &&
                                player.isPlaying
                              }
                            />
                            <div className="min-w-0 space-y-1">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1DB954]">
                                {player.currentTrack ? 'İndi Oxunur · Tam Versiya' : 'Dünya Vitrin Mixi'}
                              </p>
                              <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white truncate">
                                {featuredSpotlightTrack.title}
                              </h2>
                              <p className="text-xs sm:text-sm text-[#D1D5DB] truncate">
                                {featuredSpotlightTrack.artist}
                                {getTrackGeography(featuredSpotlightTrack).country
                                  ? ` · ${getTrackGeography(featuredSpotlightTrack).country}`
                                  : ''}
                                {appSettings.showBpmAndGenre && (
                                  <>
                                    {' · '}
                                    <span className="font-mono-nums tabular-nums text-[#9EE6B8]">
                                      {getTrackTempoProfile(featuredSpotlightTrack).bpm} BPM
                                    </span>
                                    {' · '}
                                    {GENRE_LABELS_AZ[getTrackTempoProfile(featuredSpotlightTrack).genre]}
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleShufflePlay(tracks)}
                              className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-full bg-white/[0.1] hover:bg-white/[0.16] text-xs font-semibold text-white transition cursor-pointer whitespace-nowrap"
                            >
                              <Sparkles size={15} className="text-[#1DB954]" />
                              <span>Ağıllı Qarışdırma</span>
                            </button>

                            {player.currentTrack?.id === featuredSpotlightTrack.id ? (
                              <button
                                type="button"
                                onClick={() => setIsNowPlayingOpen(true)}
                                className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black font-bold text-xs sm:text-sm shadow-[0_8px_24px_rgba(29,185,84,0.35)] transition cursor-pointer whitespace-nowrap"
                              >
                                {player.isPlaying ? (
                                  <Pause size={16} className="fill-black" />
                                ) : (
                                  <Play size={16} className="fill-black ml-0.5" />
                                )}
                                <span>Tam Ekran</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => player.playTrack(featuredSpotlightTrack, tracks)}
                                className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black font-bold text-xs sm:text-sm shadow-[0_8px_24px_rgba(29,185,84,0.35)] transition cursor-pointer whitespace-nowrap"
                              >
                                <Play size={16} className="fill-black ml-0.5" />
                                <span>Tam Dinlə</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.section>
                    )}

                  {/* AI Auto-Updating Playlists ("Həftəlik kəşflər" & "Tez-tez dinlədikləriniz") */}
                  {(homeFilter === 'all' || homeFilter === 'playlists') && tracks.length > 0 && (
                    <motion.div layout>
                      <AiPlaylistsSection
                        aiPlaylists={aiPlaylists}
                        trackById={trackById}
                        insights={habitInsights}
                        isGenerating={isGeneratingAiPlaylists}
                        errorMsg={aiPlaylistsError}
                        lastSyncedLabel={aiLastSyncedLabel}
                        onRefreshAiPlaylists={() => void handleRefreshAiPlaylists(true)}
                        onOpenPlaylist={(playlistId) =>
                          openCollection({ type: 'playlist', playlistId })
                        }
                        onPlayPlaylist={(_pl, plTracks) => {
                          if (plTracks.length > 0) player.playTrack(plTracks[0], plTracks);
                        }}
                      />
                    </motion.div>
                  )}

                  {/* World Music Atlas (Ölkələr və Regionlar üzrə Səyahət) */}
                  {(homeFilter === 'all' || homeFilter === 'playlists') && tracks.length > 0 && (
                    <motion.section layout className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Globe2 size={18} className="text-[#1DB954] shrink-0" />
                          <h2 className="text-lg font-bold tracking-tight text-white">
                            Ölkələr və Regionlar
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => switchMainTab('search')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#B3B3B3] hover:text-white cursor-pointer"
                        >
                          <span>Kəşf et</span>
                          <ChevronRight size={14} />
                        </button>
                      </div>

                      <div className="flex md:grid md:grid-cols-4 gap-3 overflow-x-auto no-scrollbar pb-1 snap-x snap-mandatory">
                        {WORLD_REGIONS.map((region) => {
                          const regTracks = tracks.filter(
                            (track) => getTrackGeography(track).region === region.id
                          );
                          const count = regTracks.length;
                          const coverUrl = ARTWORK_ASSETS.acousticDawn;

                          return (
                            <motion.div
                              layout
                              key={region.id}
                              className={`group relative snap-start shrink-0 w-[215px] md:w-auto rounded-2xl bg-gradient-to-br ${region.gradient} border border-white/[0.08] p-3.5 transition duration-200 hover:border-white/20`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchRegionFilter(region.id);
                                  switchMainTab('search');
                                }}
                                className="w-full text-left cursor-pointer space-y-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <CoverArt
                                    src={coverUrl}
                                    alt={region.name}
                                    className="w-14 h-14 rounded-xl shadow-lg ring-1 ring-white/10"
                                  />
                                  <span
                                    className="text-xs font-mono-nums tabular-nums font-bold"
                                    style={{ color: region.accentHex }}
                                  >
                                    {count} mahnı
                                  </span>
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-white truncate">
                                    {region.shortLabel}
                                  </p>
                                  <p className="text-[11px] text-[#C7C7C7] truncate mt-0.5">
                                    {region.countriesLabel}
                                  </p>
                                </div>
                              </button>

                              {regTracks.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => player.playTrack(regTracks[0], regTracks)}
                                  aria-label={`${region.name} oxut`}
                                  className="absolute right-3 top-3 w-9 h-9 rounded-full bg-[#1DB954] text-black flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition cursor-pointer"
                                >
                                  <Play size={15} className="fill-black ml-0.5" />
                                </button>
                              )}
                            </motion.div>
                          );
                        })}
                      </div>
                    </motion.section>
                  )}

                  {/* Empty Library Onboarding Card */}
                  {tracks.length === 0 && homeFilter !== 'stats' && (
                    <section className="rounded-2xl bg-[#181818] border border-white/[0.08] p-6 sm:p-8 text-center space-y-4">
                      <div className="w-14 h-14 rounded-full bg-[#1DB954]/15 text-[#1DB954] flex items-center justify-center mx-auto">
                        <Music2 size={28} />
                      </div>
                      <div className="max-w-md mx-auto space-y-1.5">
                        <h2 className="text-lg font-bold text-white">
                          Şəxsi musiqi kitabxananız boşdur
                        </h2>
                        <p className="text-sm text-[#B3B3B3]">
                          Cihazınızdan MP3, WAV və ya M4A faylları yükləyin, yaxud dərhal test etmək
                          üçün seçilmiş nümunə mahnıları kitabxanaya əlavə edin.
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => setIsUploadOpen(true)}
                          className="w-full sm:w-auto min-h-[44px] px-6 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Upload size={16} />
                          <span>Öz Mahnını Yüklə</span>
                        </button>
                        <button
                          type="button"
                          disabled={isAddingStarter}
                          onClick={() => void handleAddStarterPack()}
                          className="w-full sm:w-auto min-h-[44px] px-6 rounded-full bg-[#242424] hover:bg-[#2E2E2E] text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                          {isAddingStarter ? (
                            <Loader2 size={16} className="animate-spin text-[#1DB954]" />
                          ) : (
                            <Sparkles size={16} className="text-[#1DB954]" />
                          )}
                          <span>
                            {isAddingStarter
                              ? 'Hazırlanır...'
                              : 'Nümunə Mahnıları Əlavə Et'}
                          </span>
                        </button>
                      </div>
                    </section>
                  )}

                  {/* Created Playlists Carousel ("Yaradılmış Pleylistlər") */}
                  {(homeFilter === 'all' || homeFilter === 'playlists') && (
                    <motion.section layout className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold tracking-tight text-white">
                          Yaradılmış Pleylistlər
                        </h2>
                        <button
                          type="button"
                          onClick={() => setPlaylistModalState({ open: true, editing: null })}
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full bg-[#181818] hover:bg-[#242424] text-xs font-semibold text-white border border-white/10 cursor-pointer"
                        >
                          <Plus size={15} className="text-[#1DB954]" />
                          <span>Yeni Pleylist</span>
                        </button>
                      </div>

                      {playlists.length === 0 ? (
                        <p className="text-xs text-[#B3B3B3]">
                          Hələ pleylist yaradılmayıb. İlk pleylistinizi yaradaraq mahnılarınızı
                          qruplaşdırın.
                        </p>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                          {playlists.map((pl) => {
                            const plTracks = pl.trackIds
                              .map((id) => trackById.get(id))
                              .filter((t): t is Track => Boolean(t));
                            return (
                              <motion.div
                                layout
                                key={pl.id}
                                className="group rounded-2xl bg-[#181818]/90 hover:bg-[#222222] border border-white/[0.05] p-3.5 transition duration-200 space-y-3 relative"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    openCollection({ type: 'playlist', playlistId: pl.id })
                                  }
                                  className="w-full text-left cursor-pointer space-y-2.5"
                                >
                                  <div className="relative overflow-hidden rounded-xl">
                                    <CoverArt
                                      src={pl.coverDataUrl}
                                      alt={pl.name}
                                      className="w-full aspect-square rounded-xl shadow-lg transition-transform duration-200 group-hover:scale-[1.03]"
                                      iconSize={32}
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-bold text-white truncate">
                                      {pl.name}
                                    </p>
                                    <p className="text-xs text-[#B3B3B3] font-mono-nums tabular-nums truncate mt-0.5">
                                      {pl.trackIds.length} mahnı
                                    </p>
                                  </div>
                                </button>

                                {plTracks.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => player.playTrack(plTracks[0], plTracks)}
                                    aria-label={`${pl.name} oxut`}
                                    className="absolute right-5 bottom-16 w-11 h-11 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black flex items-center justify-center shadow-[0_8px_22px_rgba(0,0,0,0.65)] opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition cursor-pointer"
                                  >
                                    <Play size={18} className="fill-black ml-0.5" />
                                  </button>
                                )}
                              </motion.div>
                            );
                          })}
                        </div>
                      )}
                    </motion.section>
                  )}

                  {/* Track List ("Mənim Mahnılarım") */}
                  {(homeFilter === 'all' || homeFilter === 'songs') && tracks.length > 0 && (
                    <motion.section layout="position" className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold tracking-tight text-white">
                          Mənim Mahnılarım
                        </h2>
                        <button
                          type="button"
                          onClick={() => openCollection({ type: 'all-songs' })}
                          className="text-xs font-semibold text-[#B3B3B3] hover:text-white cursor-pointer min-h-[36px] px-2"
                        >
                          Hamısına bax ({tracks.length})
                        </button>
                      </div>

                      <div className="space-y-0.5">
                        {visibleHomeTracks.map((track) => (
                          <TrackRow
                            key={track.id}
                            track={track}
                            compact={appSettings.compactRows}
                            isActive={player.currentTrack?.id === track.id}
                            isPlaying={player.isPlaying}
                            isCachedOffline={cachedIds.has(track.id)}
                            onPlay={() => player.playTrack(track, tracks)}
                            onToggleFavorite={() => void handleToggleFavorite(track)}
                            onOpenMenu={() => setSelectedMenuTrack(track)}
                          />
                        ))}
                      </div>

                      {tracks.length > visibleTrackLimit && (
                        <div className="pt-2 text-center">
                          <button
                            type="button"
                            onClick={() => setVisibleTrackLimit((n) => n + RENDER_BATCH)}
                            className="min-h-[44px] px-6 rounded-full bg-[#242424] hover:bg-[#2E2E2E] text-xs font-semibold text-white cursor-pointer"
                          >
                            Daha çox göstər ({tracks.length - visibleTrackLimit} qalıb)
                          </button>
                        </div>
                      )}
                    </motion.section>
                  )}

                  {/* Personalized Playback Statistics */}
                  {((homeFilter === 'all' && appSettings.showStatsOnHome) ||
                    homeFilter === 'stats') && (
                    <motion.div layout="position">
                      <StatsSection
                        profile={profile}
                        tracks={tracks}
                        playbackHistory={playbackHistory}
                        cachedIds={cachedIds}
                        offlineCacheBytes={offlineCacheBytes}
                        onPlayTrack={(t) => player.playTrack(t, tracks)}
                      />
                    </motion.div>
                  )}
                </div>
              )}

              {/* SEARCH TAB (Axtarış) */}
              {activeTab === 'search' && (
                <div className="space-y-6">
                  <header className="space-y-4">
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                        Axtarış və Dünya Xəritəsi
                      </h1>
                      <p className="text-xs text-[#9A9A9A] mt-0.5">
                        Ölkə, ifaçı, mahnı və ya albom üzrə anında axtarın
                      </p>
                    </div>

                    <div className="relative">
                      <Search
                        size={19}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B3B3B3] pointer-events-none"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Mahnı, ifaçı, ölkə (məs. Türkiyə, Koreya, Braziliya) axtar..."
                        className="w-full min-h-[48px] rounded-xl bg-[#202020] border border-white/10 focus:border-[#1DB954] focus:outline-none pl-11 pr-11 text-sm text-white placeholder-[#9A9A9A]"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Axtarışı təmizlə"
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#B3B3B3] hover:text-white cursor-pointer"
                        >
                          <X size={18} />
                        </button>
                      )}
                    </div>

                    {/* Region Quick Filter Chips */}
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                      <button
                        type="button"
                        onClick={() => setSearchRegionFilter('all')}
                        className={`min-h-[36px] px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                          searchRegionFilter === 'all'
                            ? 'bg-[#1DB954] text-black'
                            : 'bg-[#202020] text-white hover:bg-[#2A2A2A]'
                        }`}
                      >
                        Bütün Ölkələr
                      </button>
                      {WORLD_REGIONS.map((reg) => (
                        <button
                          key={reg.id}
                          type="button"
                          onClick={() =>
                            setSearchRegionFilter((prev) => (prev === reg.id ? 'all' : reg.id))
                          }
                          className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                            searchRegionFilter === reg.id
                              ? 'bg-[#1DB954] text-black'
                              : 'bg-[#202020] text-[#D4D4D4] hover:bg-[#2A2A2A]'
                          }`}
                        >
                          {reg.shortLabel}
                        </button>
                      ))}
                    </div>

                    {/* Format Quick Filter Chips */}
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                      {(
                        [
                          { id: 'all', label: 'Bütün Formatlar' },
                          { id: 'mp3', label: 'MP3' },
                          { id: 'wav', label: 'WAV' },
                          { id: 'm4a', label: 'M4A' },
                          { id: 'offline', label: 'Oflayn Keş' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setSearchFormatFilter(f.id)}
                          className={`min-h-[34px] px-3.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                            searchFormatFilter === f.id
                              ? 'bg-white text-black'
                              : 'bg-[#181818] text-[#B3B3B3] border border-white/[0.08] hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </header>

                  {/* Country / Region Explorer Mosaic (shown when idle) */}
                  {!searchQuery && searchRegionFilter === 'all' && searchFormatFilter === 'all' && (
                    <section className="space-y-3">
                      <h2 className="text-sm font-bold text-[#B3B3B3]">Regionlar üzrə Kəşf Et</h2>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {WORLD_REGIONS.map((reg) => (
                          <button
                            key={reg.id}
                            type="button"
                            onClick={() => setSearchRegionFilter(reg.id)}
                            className={`rounded-2xl bg-gradient-to-br ${reg.gradient} border border-white/[0.08] p-4 text-left hover:border-white/25 transition cursor-pointer space-y-1.5`}
                          >
                            <p className="text-sm font-bold text-white">{reg.shortLabel}</p>
                            <p className="text-[11px] text-[#C7C7C7] truncate">
                              {reg.countriesLabel}
                            </p>
                            <p
                              className="text-xs font-mono-nums tabular-nums font-bold pt-1"
                              style={{ color: reg.accentHex }}
                            >
                              {worldRegionCounts.get(reg.id) || 0} mahnı
                            </p>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Matching Playlists */}
                  {filteredSearchPlaylists.length > 0 && searchRegionFilter === 'all' && (
                    <section className="space-y-2.5">
                      <h2 className="text-sm font-bold text-[#B3B3B3]">Pleylistlər</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {filteredSearchPlaylists.map((pl) => (
                          <button
                            key={pl.id}
                            type="button"
                            onClick={() =>
                              openCollection({ type: 'playlist', playlistId: pl.id })
                            }
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-[#181818] hover:bg-[#242424] text-left transition cursor-pointer"
                          >
                            <CoverArt src={pl.coverDataUrl} alt={pl.name} className="w-12 h-12 rounded-md" />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-white truncate">{pl.name}</p>
                              <p className="text-xs text-[#B3B3B3] font-mono-nums tabular-nums">
                                {pl.trackIds.length} mahnı
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Matching Tracks */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold text-[#B3B3B3]">
                        Mahnılar ({filteredSearchTracks.length})
                      </h2>
                      {filteredSearchTracks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleShufflePlay(filteredSearchTracks)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1DB954] hover:underline cursor-pointer"
                        >
                          <Sparkles size={14} />
                          <span>Nəticələri Qarışdır</span>
                        </button>
                      )}
                    </div>
                    {filteredSearchTracks.length === 0 ? (
                      <div className="rounded-xl bg-[#181818] border border-white/[0.06] p-8 text-center text-sm text-[#B3B3B3]">
                        Uyğun nəticə tapılmadı.
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        {filteredSearchTracks.slice(0, 180).map((track) => (
                          <TrackRow
                            key={track.id}
                            track={track}
                            compact={appSettings.compactRows}
                            isActive={player.currentTrack?.id === track.id}
                            isPlaying={player.isPlaying}
                            isCachedOffline={cachedIds.has(track.id)}
                            onPlay={() => player.playTrack(track, filteredSearchTracks)}
                            onToggleFavorite={() => void handleToggleFavorite(track)}
                            onOpenMenu={() => setSelectedMenuTrack(track)}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* LIBRARY TAB (Kitabxana) */}
              {activeTab === 'library' && (
                <div className="space-y-6">
                  <header className="flex items-center justify-between gap-3">
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                        Kitabxana
                      </h1>
                      <p className="text-xs text-[#B3B3B3] font-mono-nums tabular-nums mt-0.5">
                        {tracks.length} mahnı · {playlists.length} pleylist · Oflayn:{' '}
                        {formatBytes(offlineCacheBytes)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPlaylistModalState({ open: true, editing: null })}
                        aria-label="Yeni pleylist"
                        className="min-w-[44px] min-h-[44px] rounded-full bg-[#242424] hover:bg-[#2E2E2E] flex items-center justify-center text-white cursor-pointer"
                      >
                        <Plus size={20} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsUploadOpen(true)}
                        aria-label="Mahnı yüklə"
                        className="min-w-[44px] min-h-[44px] rounded-full bg-[#1DB954] hover:bg-[#1ED760] flex items-center justify-center text-black cursor-pointer"
                      >
                        <Upload size={18} />
                      </button>
                    </div>
                  </header>

                  {/* Segmented Library Filter Tabs */}
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {(
                      [
                        { id: 'songs', label: 'Mənim Mahnılarım' },
                        { id: 'playlists', label: 'Yaradılmış Pleylistlər' },
                        { id: 'favorites', label: 'Sevimlilər' },
                        { id: 'offline', label: 'Oflayn Keş' },
                      ] as const
                    ).map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setLibrarySection(sec.id)}
                        className={`min-h-[38px] px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                          librarySection === sec.id
                            ? 'bg-[#1DB954] text-black'
                            : 'bg-[#242424] text-white hover:bg-[#2E2E2E]'
                        }`}
                      >
                        {sec.label}
                      </button>
                    ))}
                  </div>

                  {librarySection === 'songs' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-[#B3B3B3] font-mono-nums tabular-nums">
                          {tracks.length} yüklənmiş mahnı
                        </span>
                        {tracks.length > 0 && (
                          <button
                            type="button"
                            disabled={isCachingBatch}
                            onClick={() => void handleCacheBatch(tracks)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1DB954] hover:underline cursor-pointer"
                          >
                            {isCachingBatch ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <CheckCircle2 size={14} />
                            )}
                            <span>Hamısını oflayn saxla</span>
                          </button>
                        )}
                      </div>

                      {tracks.length === 0 ? (
                        <div className="rounded-xl bg-[#181818] p-8 text-center text-sm text-[#B3B3B3]">
                          Hələ mahnı yükləməmisiniz.
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          {tracks.map((track) => (
                            <TrackRow
                              key={track.id}
                              track={track}
                              compact={appSettings.compactRows}
                              isActive={player.currentTrack?.id === track.id}
                              isPlaying={player.isPlaying}
                              isCachedOffline={cachedIds.has(track.id)}
                              onPlay={() => player.playTrack(track, tracks)}
                              onToggleFavorite={() => void handleToggleFavorite(track)}
                              onOpenMenu={() => setSelectedMenuTrack(track)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {librarySection === 'playlists' && (
                    <div className="space-y-6">
                      {tracks.length > 0 && (
                        <AiPlaylistsSection
                          aiPlaylists={aiPlaylists}
                          trackById={trackById}
                          insights={habitInsights}
                          isGenerating={isGeneratingAiPlaylists}
                          errorMsg={aiPlaylistsError}
                          lastSyncedLabel={aiLastSyncedLabel}
                          onRefreshAiPlaylists={() => void handleRefreshAiPlaylists(true)}
                          onOpenPlaylist={(playlistId) =>
                            openCollection({ type: 'playlist', playlistId })
                          }
                          onPlayPlaylist={(_pl, plTracks) => {
                            if (plTracks.length > 0) player.playTrack(plTracks[0], plTracks);
                          }}
                        />
                      )}

                      <div className="space-y-2">
                        {playlists.length === 0 ? (
                        <div className="rounded-xl bg-[#181818] p-8 text-center space-y-3">
                          <p className="text-sm text-[#B3B3B3]">Hələ heç bir pleylistiniz yoxdur.</p>
                          <button
                            type="button"
                            onClick={() => setPlaylistModalState({ open: true, editing: null })}
                            className="min-h-[44px] px-5 rounded-full bg-[#1DB954] text-black text-sm font-semibold cursor-pointer"
                          >
                            İlk pleylisti yarat
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {playlists.map((pl) => (
                            <button
                              key={pl.id}
                              type="button"
                              onClick={() =>
                                openCollection({ type: 'playlist', playlistId: pl.id })
                              }
                              className="flex items-center gap-3.5 p-3 rounded-xl bg-[#181818] hover:bg-[#242424] text-left transition cursor-pointer"
                            >
                              <CoverArt
                                src={pl.coverDataUrl}
                                alt={pl.name}
                                className="w-14 h-14 rounded-lg"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold text-white truncate">{pl.name}</p>
                                <p className="text-xs text-[#B3B3B3] truncate mt-0.5">
                                  {pl.trackIds.length} mahnı
                                  {pl.description ? ` · ${pl.description}` : ''}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                      </div>
                    </div>
                  )}

                  {librarySection === 'favorites' && (
                    <div className="space-y-1">
                      {favoriteTracks.length === 0 ? (
                        <div className="rounded-xl bg-[#181818] p-8 text-center text-sm text-[#B3B3B3]">
                          Sevimlilər siyahınız boşdur. Mahnıların yanındakı ürək işarəsinə toxunun.
                        </div>
                      ) : (
                        favoriteTracks.map((track) => (
                          <TrackRow
                            key={track.id}
                            track={track}
                            compact={appSettings.compactRows}
                            isActive={player.currentTrack?.id === track.id}
                            isPlaying={player.isPlaying}
                            isCachedOffline={cachedIds.has(track.id)}
                            onPlay={() => player.playTrack(track, favoriteTracks)}
                            onToggleFavorite={() => void handleToggleFavorite(track)}
                            onOpenMenu={() => setSelectedMenuTrack(track)}
                          />
                        ))
                      )}
                    </div>
                  )}

                  {librarySection === 'offline' && (
                    <div className="space-y-3">
                      <div className="rounded-xl bg-[#181818] border border-white/[0.06] p-4 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold text-white">Cihazdakı Oflayn Keş</p>
                          <p className="text-xs text-[#B3B3B3] font-mono-nums tabular-nums mt-0.5">
                            {offlineTracks.length} mahnı · {formatBytes(offlineCacheBytes)} istifadə
                            olunub
                          </p>
                        </div>
                        <BarChart3 size={20} className="text-[#1DB954]" />
                      </div>

                      {offlineTracks.length === 0 ? (
                        <div className="rounded-xl bg-[#181818] p-8 text-center text-sm text-[#B3B3B3]">
                          Oflayn keşdə mahnı yoxdur. İstənilən mahnı menyusundan &ldquo;Oflayn
                          saxla&rdquo; seçin.
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          {offlineTracks.map((track) => (
                            <TrackRow
                              key={track.id}
                              track={track}
                              compact={appSettings.compactRows}
                              isActive={player.currentTrack?.id === track.id}
                              isPlaying={player.isPlaying}
                              isCachedOffline
                              onPlay={() => player.playTrack(track, offlineTracks)}
                              onToggleFavorite={() => void handleToggleFavorite(track)}
                              onOpenMenu={() => setSelectedMenuTrack(track)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* SETTINGS TAB (Ayarlar və Özəlləşdirmə) */}
              {activeTab === 'settings' && (
                <SettingsView
                  settings={appSettings}
                  eqPreset={player.eqPreset}
                  volume={player.volume}
                  isRightPanelOpen={isRightPanelOpen}
                  offlineTrackCount={offlineTracks.length}
                  offlineCacheBytes={offlineCacheBytes}
                  storagePersistenceGranted={storagePersistenceGranted}
                  onUpdateSettings={handleUpdateAppSettings}
                  onResetSettings={handleResetAppSettings}
                  onChangeEqPreset={player.setEqPreset}
                  onChangeVolume={player.setVolume}
                  onToggleRightPanel={() => setIsRightPanelOpen((p) => !p)}
                  onClearOfflineCache={handleClearOfflineCache}
                  onRequestStoragePersistence={handleRequestStoragePersistence}
                  onBack={() => switchMainTab('home')}
                />
              )}
            </>
          )}
          </div>
        </motion.main>

        {/* RIGHT "İNDİ OXUNUR" STUDIO PANEL (Desktop lg+) */}
        <AnimatePresence initial={false}>
          {isRightPanelOpen && player.currentTrack && (
            <RightNowPlayingPanel
              key="right-now-playing-panel"
              track={player.currentTrack}
              contextTitle={currentContextTitle}
              isPlaying={player.isPlaying}
              currentTime={player.currentTime}
              playlists={playlists}
              queueTracks={player.queueTracks}
              shuffleMode={player.shuffleMode}
              isCachedOffline={cachedIds.has(player.currentTrack.id)}
              isCachingNow={isCachingSingle}
              eqPreset={player.eqPreset}
              onChangeEqPreset={player.setEqPreset}
              showBpmAndGenre={appSettings.showBpmAndGenre}
              showLyricsPreview={appSettings.showLyricsPreview}
              getFrequencyData={player.getFrequencyData}
              onClosePanel={() => setIsRightPanelOpen(false)}
              onOpenFullscreen={() => setIsNowPlayingOpen(true)}
              onToggleFavorite={(t) => void handleToggleFavorite(t)}
              onTogglePlaylistMembership={(pl, tid) => void handleTogglePlaylistMembership(pl, tid)}
              onCreatePlaylistWithTrack={async (name, trackId) => {
                await createPlaylist(user.uid, name, '', ARTWORK_ASSETS.nightDrive, [trackId]);
                showToast(`“${name}” pleylisti yaradıldı`);
              }}
              onAddToQueue={(t) => {
                player.addTrackToQueue(t);
                showToast(`“${t.title}” növbəyə əlavə edildi`);
              }}
              onToggleSmartShuffle={() => {
                const next = player.toggleSmartShuffle();
                showToast(
                  next === 'smart'
                    ? 'Ağıllı Qarışdırma: növbə oxşar temp və janrla yeniləndi'
                    : 'Ağıllı Qarışdırma söndürüldü'
                );
              }}
              onToggleOfflineCache={(t) => void handleToggleOfflineCache(t)}
              onOpenShare={() => setIsShareOpen(true)}
              onOpenLyricsModal={() => setLyricsModalTrack(player.currentTrack)}
              onPlayQueueTrack={(qt) => player.playTrack(qt, player.queueTracks)}
            />
          )}
        </AnimatePresence>
      </motion.div>

      {/* Desktop Bottom Persistent Transport Bar */}
      <DesktopPlayerBar
        track={player.currentTrack}
        isPlaying={player.isPlaying}
        isLoadingAudio={player.isLoadingAudio}
        currentTime={player.currentTime}
        duration={player.duration}
        shuffleMode={player.shuffleMode}
        repeatMode={player.repeatMode}
        volume={player.volume}
        isMuted={player.isMuted}
        isRightPanelOpen={isRightPanelOpen}
        onTogglePlay={() => void player.togglePlay()}
        onNext={() => player.playNext(false)}
        onPrev={() => player.playPrev()}
        onSeek={player.seek}
        onToggleShuffle={() => {
          const next = player.cycleShuffleMode();
          if (next === 'random') showToast('Adi qarışıq oxuma aktivdir');
          else if (next === 'smart') showToast('Ağıllı Qarışdırma: oxşar temp və janr');
          else showToast('Qarışıq oxuma söndürüldü');
        }}
        onCycleRepeat={player.cycleRepeat}
        onSetVolume={player.setVolume}
        onToggleMute={player.toggleMute}
        onToggleFavorite={() => {
          if (player.currentTrack) void handleToggleFavorite(player.currentTrack);
        }}
        onToggleRightPanel={() => setIsRightPanelOpen((p) => !p)}
        onOpenFullscreen={() => setIsNowPlayingOpen(true)}
        onOpenLyrics={() => {
          if (player.currentTrack) setLyricsModalTrack(player.currentTrack);
        }}
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed top-4 right-4 left-4 sm:left-auto sm:w-auto z-50 rounded-xl bg-[#1DB954] text-black px-4 py-2.5 text-xs font-semibold shadow-2xl text-center"
        >
          {toastMessage}
        </div>
      )}

      {/* Mobile Floating Mini-Player */}
      <MiniPlayer
        track={player.currentTrack}
        isPlaying={player.isPlaying}
        isLoadingAudio={player.isLoadingAudio}
        currentTime={player.currentTime}
        duration={player.duration}
        onOpenNowPlaying={() => setIsNowPlayingOpen(true)}
        onTogglePlay={() => void player.togglePlay()}
        onNext={() => player.playNext(false)}
        onPrev={() => player.playPrev()}
        onToggleFavorite={() => {
          if (player.currentTrack) void handleToggleFavorite(player.currentTrack);
        }}
      />

      {/* Mobile Bottom 4-Tab Navigation Bar ("Ana Səhifə", "Axtarış", "Kitabxana", "Ayarlar") */}
      <nav
        aria-label="Əsas naviqasiya"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-[58px] bg-[#121212]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => switchMainTab('home')}
          className={`flex flex-col items-center justify-center min-h-[48px] gap-1 transition cursor-pointer ${
            activeTab === 'home' && !collectionView ? 'text-[#1DB954]' : 'text-[#B3B3B3]'
          }`}
        >
          <Home size={20} />
          <span className="text-[10px] font-semibold tracking-tight">Ana Səhifə</span>
        </button>

        <button
          type="button"
          onClick={() => switchMainTab('search')}
          className={`flex flex-col items-center justify-center min-h-[48px] gap-1 transition cursor-pointer ${
            activeTab === 'search' && !collectionView ? 'text-[#1DB954]' : 'text-[#B3B3B3]'
          }`}
        >
          <Search size={20} />
          <span className="text-[10px] font-semibold tracking-tight">Axtarış</span>
        </button>

        <button
          type="button"
          onClick={() => switchMainTab('library')}
          className={`flex flex-col items-center justify-center min-h-[48px] gap-1 transition cursor-pointer ${
            activeTab === 'library' || collectionView ? 'text-[#1DB954]' : 'text-[#B3B3B3]'
          }`}
        >
          <Library size={20} />
          <span className="text-[10px] font-semibold tracking-tight">Kitabxana</span>
        </button>

        <button
          type="button"
          onClick={() => switchMainTab('settings')}
          className={`flex flex-col items-center justify-center min-h-[48px] gap-1 transition cursor-pointer ${
            activeTab === 'settings' && !collectionView ? 'text-[#1DB954]' : 'text-[#B3B3B3]'
          }`}
        >
          <Settings size={20} />
          <span className="text-[10px] font-semibold tracking-tight">Ayarlar</span>
        </button>
      </nav>

      {/* Full-Screen Now Playing View */}
      <NowPlayingModal
        isOpen={isNowPlayingOpen}
        track={player.currentTrack}
        contextTitle={currentContextTitle}
        isPlaying={player.isPlaying}
        isLoadingAudio={player.isLoadingAudio}
        audioError={player.audioError}
        currentTime={player.currentTime}
        duration={player.duration}
        shuffleMode={player.shuffleMode}
        repeatMode={player.repeatMode}
        isCachedOffline={player.currentTrack ? cachedIds.has(player.currentTrack.id) : false}
        isCachingNow={isCachingSingle}
        queueTracks={player.queueTracks}
        eqPreset={player.eqPreset}
        onChangeEqPreset={player.setEqPreset}
        getFrequencyData={player.getFrequencyData}
        onClose={() => setIsNowPlayingOpen(false)}
        onTogglePlay={() => void player.togglePlay()}
        onNext={() => player.playNext(false)}
        onPrev={() => player.playPrev()}
        onSeek={player.seek}
        onToggleShuffle={() => {
          const next = player.cycleShuffleMode();
          if (next === 'random') showToast('Adi qarışıq oxuma aktivdir');
          else if (next === 'smart') showToast('Ağıllı Qarışdırma: oxşar temp və janr');
          else showToast('Qarışıq oxuma söndürüldü');
        }}
        onToggleSmartShuffle={() => {
          const next = player.toggleSmartShuffle();
          showToast(
            next === 'smart'
              ? 'Ağıllı Qarışdırma: növbə oxşar temp və janrla yeniləndi'
              : 'Ağıllı Qarışdırma söndürüldü'
          );
        }}
        onReshuffleSmartQueue={() => {
          player.reshuffleSmartQueue();
          showToast('Ağıllı növbə yenidən sıralandı');
        }}
        onCycleRepeat={player.cycleRepeat}
        onToggleFavorite={() => {
          if (player.currentTrack) void handleToggleFavorite(player.currentTrack);
        }}
        onToggleOfflineCache={() => {
          if (player.currentTrack) void handleToggleOfflineCache(player.currentTrack);
        }}
        onOpenShare={() => setIsShareOpen(true)}
        onOpenLyricsModal={() => {
          if (player.currentTrack) setLyricsModalTrack(player.currentTrack);
        }}
        onOpenTrackMenu={() => {
          if (player.currentTrack) setSelectedMenuTrack(player.currentTrack);
        }}
        onPlayQueueTrack={(qt) => player.playTrack(qt, player.queueTracks)}
      />

      {/* Social Share Card & Deep Link Modal */}
      <ShareTrackModal
        isOpen={isShareOpen}
        track={player.currentTrack}
        onClose={() => setIsShareOpen(false)}
        onNotify={showToast}
      />

      {/* Song Lyrics Modal (Metadata + AI Integration) */}
      <LyricsModal
        isOpen={Boolean(activeLyricsTrack)}
        track={activeLyricsTrack}
        isPlayingThisTrack={Boolean(
          activeLyricsTrack && player.currentTrack?.id === activeLyricsTrack.id && player.isPlaying
        )}
        onTogglePlayTrack={(t) => {
          if (player.currentTrack?.id === t.id) {
            void player.togglePlay();
          } else {
            player.playTrack(t, tracks);
          }
        }}
        onSaveLyricsToMetadata={async (trackId, lyrics) => {
          await updateTrackLyrics(user.uid, trackId, lyrics);
        }}
        onClose={() => setLyricsModalTrack(null)}
        onNotify={showToast}
      />

      {/* Personal Music Upload & YouTube Link Modal */}
      <UploadTrackModal
        isOpen={isUploadOpen}
        playlists={playlists}
        onClose={() => setIsUploadOpen(false)}
        onUpload={handleUploadTrack}
        onAddYouTubeLink={handleAddYouTubeLink}
      />

      {/* Create / Edit Playlist Modal */}
      <PlaylistModal
        isOpen={playlistModalState.open}
        initialData={playlistModalState.editing}
        onClose={() => setPlaylistModalState({ open: false, editing: null })}
        onSave={async (payload) => {
          if (playlistModalState.editing) {
            await renamePlaylist(
              user.uid,
              playlistModalState.editing.id,
              payload.name,
              payload.description
            );
            showToast('Pleylist yeniləndi');
          } else {
            await createPlaylist(user.uid, payload.name, payload.description, payload.coverDataUrl);
            showToast(`“${payload.name}” pleylisti yaradıldı`);
          }
        }}
      />

      {/* Track Actions Sheet */}
      <TrackActionsSheet
        track={selectedMenuTrack}
        playlists={playlists}
        isCachedOffline={selectedMenuTrack ? cachedIds.has(selectedMenuTrack.id) : false}
        isCachingNow={isCachingSingle}
        onClose={() => setSelectedMenuTrack(null)}
        onToggleFavorite={(t) => void handleToggleFavorite(t)}
        onTogglePlaylistMembership={(pl, trackId) => void handleTogglePlaylistMembership(pl, trackId)}
        onCreatePlaylistWithTrack={async (name, trackId) => {
          await createPlaylist(user.uid, name, '', ARTWORK_ASSETS.nightDrive, [trackId]);
          showToast(`“${name}” pleylisti yaradıldı`);
        }}
        onToggleOfflineCache={(t) => void handleToggleOfflineCache(t)}
        onOpenLyrics={(t) => setLyricsModalTrack(t)}
        onUpdateMetadata={async (trackId, updates) => {
          await updateTrackMetadata(user.uid, trackId, updates);
          showToast('Mahnı məlumatları yeniləndi');
        }}
        onDeleteTrack={async (t) => {
          await deleteTrack(user, t.id, playlists);
          await refreshOfflineCacheStatus();
          showToast('Mahnı kitabxanadan silindi');
        }}
      />

      <AnimatePresence>
        {isCloseConfirmOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
            onClick={() => setIsCloseConfirmOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.22 }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#181818] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
            >
              <div className="w-11 h-11 rounded-full bg-red-500/15 text-red-400 flex items-center justify-center mb-4">
                <X size={21} />
              </div>
              <h3 className="text-lg font-bold text-white">Tətbiqi bağlamaq istəyirsiniz?</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#B3B3B3]">
                Saxlanmış mahnılar və oflayn keşlər cihazda qalacaq.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCloseConfirmOpen(false)}
                  className="min-h-[44px] px-4 rounded-full text-sm font-semibold text-[#B3B3B3] hover:text-white hover:bg-white/[0.06] cursor-pointer"
                >
                  Davam et
                </button>
                <button
                  type="button"
                  onClick={handleConfirmClose}
                  className="min-h-[44px] px-5 rounded-full bg-red-500 hover:bg-red-400 text-sm font-bold text-white transition cursor-pointer"
                >
                  Tətbiqi bağla
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </motion.div>
      </LayoutGroup>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MenimMusiqimApp />
    </ErrorBoundary>
  );
}
