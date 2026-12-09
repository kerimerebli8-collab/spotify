import React, { useMemo } from 'react';
import { WORLD_REGIONS } from '../data/globalHitsCatalog';
import type { PlaybackEvent, Track, UserProfile } from '../types';
import { formatBytes, formatListeningTime } from '../utils/mediaUtils';
import { getTrackGeography } from '../utils/trackGeography';
import { CoverArt } from './CoverArt';

interface StatsSectionProps {
  profile: UserProfile | null;
  tracks: Track[];
  playbackHistory: PlaybackEvent[];
  cachedIds: Set<string>;
  offlineCacheBytes: number;
  onPlayTrack: (track: Track) => void;
}

export const StatsSection: React.FC<StatsSectionProps> = ({
  profile,
  tracks,
  playbackHistory,
  cachedIds,
  offlineCacheBytes,
  onPlayTrack,
}) => {
  const totalSeconds = profile?.totalListeningSeconds || 0;
  const totalPlays = profile?.totalPlays || 0;

  // Compute last 7 days listening activity
  const dailyBars = useMemo(() => {
    const days: { key: string; label: string; seconds: number }[] = [];
    const dayNames = ['Baz', 'B.e', 'Ç.a', 'Çər', 'C.a', 'Cüm', 'Şən'];
    const map = new Map<string, number>();

    for (const evt of playbackHistory) {
      map.set(evt.dayKey, (map.get(evt.dayKey) || 0) + (evt.listenedSeconds || 0));
    }

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      days.push({
        key,
        label: dayNames[d.getDay()],
        seconds: map.get(key) || 0,
      });
    }
    return days;
  }, [playbackHistory]);

  const maxDaySeconds = Math.max(60, ...dailyBars.map((d) => d.seconds));

  const topTracks = useMemo(() => {
    return [...tracks]
      .filter((t) => t.playCount > 0)
      .sort((a, b) => b.playCount - a.playCount)
      .slice(0, 4);
  }, [tracks]);

  const regionBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of tracks) {
      const reg = getTrackGeography(t).region;
      if (reg) {
        counts.set(reg, (counts.get(reg) || 0) + 1);
      }
    }
    return WORLD_REGIONS.map((r) => ({
      ...r,
      count: counts.get(r.id) || 0,
    })).filter((r) => r.count > 0);
  }, [tracks]);

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-lg font-bold tracking-tight text-white">Dinləmə Statistikası</h2>
        <p className="text-xs text-[#B3B3B3] mt-0.5">
          Şəxsi dinləmə aktivliyiniz, qlobal kolleksiya balansı və oflayn yaddaş
        </p>
      </div>

      {/* Minimalist 4-Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-gradient-to-br from-[#1C1C1C] to-[#151515] border border-white/[0.07] p-4">
          <p className="text-xs text-[#9A9A9A]">Ümumi Dinləmə</p>
          <p className="text-xl font-bold text-white font-mono-nums tabular-nums mt-1.5">
            {formatListeningTime(totalSeconds)}
          </p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-[#1C1C1C] to-[#151515] border border-white/[0.07] p-4">
          <p className="text-xs text-[#9A9A9A]">Oxutma Sayı</p>
          <p className="text-xl font-bold text-white font-mono-nums tabular-nums mt-1.5">
            {totalPlays}
          </p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-[#1C1C1C] to-[#151515] border border-white/[0.07] p-4">
          <p className="text-xs text-[#9A9A9A]">Kitabxana Həcmi</p>
          <p className="text-xl font-bold text-white font-mono-nums tabular-nums mt-1.5">
            {tracks.length} treklər
          </p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-[#1C1C1C] to-[#151515] border border-white/[0.07] p-4">
          <p className="text-xs text-[#9A9A9A]">Oflayn Keş</p>
          <p className="text-xl font-bold text-[#1DB954] font-mono-nums tabular-nums mt-1.5">
            {cachedIds.size} · {formatBytes(offlineCacheBytes)}
          </p>
        </div>
      </div>

      {/* 7-Day Activity + Top Tracks Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#181818] border border-white/[0.07] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Son 7 Günlük Dinləmə</h3>
            <span className="text-xs text-[#8E8E8E] font-mono-nums tabular-nums">
              dəq / gün
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
            {dailyBars.map((bar) => {
              const pct = Math.max(8, Math.round((bar.seconds / maxDaySeconds) * 100));
              const mins = Math.round(bar.seconds / 60);
              return (
                <div key={bar.key} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-mono-nums tabular-nums text-[#727272]">
                    {mins > 0 ? mins : ''}
                  </span>
                  <div className="w-full max-w-[24px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t transition-all duration-300 ${
                        bar.seconds > 0
                          ? 'bg-gradient-to-t from-[#1DB954] to-[#4ADE80]'
                          : 'bg-[#282828]'
                      }`}
                      style={{ height: `${pct}%` }}
                      title={`${bar.key}: ${formatListeningTime(bar.seconds)}`}
                    />
                  </div>
                  <span className="text-[11px] text-[#B3B3B3]">{bar.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-[#181818] border border-white/[0.07] p-4 space-y-3">
          <h3 className="text-sm font-semibold text-white">Ən Çox Dinlənənlər</h3>
          {topTracks.length === 0 ? (
            <p className="text-xs text-[#B3B3B3] py-6 text-center">
              Statistika mahnılarınızı dinlədikcə burada formalaşacaq.
            </p>
          ) : (
            <div className="space-y-1.5">
              {topTracks.map((track, idx) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => onPlayTrack(track)}
                  className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-[#242424] text-left transition cursor-pointer"
                >
                  <span className="w-4 text-xs font-mono-nums tabular-nums text-[#727272]">
                    {idx + 1}
                  </span>
                  <CoverArt src={track.coverDataUrl} alt={track.title} className="w-10 h-10 rounded" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">{track.title}</p>
                    <p className="text-xs text-[#B3B3B3] truncate">{track.artist}</p>
                  </div>
                  <span className="text-xs font-mono-nums tabular-nums text-[#1DB954] shrink-0">
                    {track.playCount} oxutma
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Global Country Distribution Bar */}
      {regionBreakdown.length > 0 && (
        <div className="rounded-2xl bg-[#181818] border border-white/[0.07] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Dünya Regionları üzrə Kataloq</h3>
            <span className="text-xs text-[#8E8E8E] font-mono-nums tabular-nums">
              {regionBreakdown.length} region
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {regionBreakdown.map((reg) => (
              <div
                key={reg.id}
                className="rounded-xl bg-[#202020]/70 border border-white/[0.05] px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white truncate">{reg.shortLabel}</span>
                  <span
                    className="text-xs font-mono-nums tabular-nums font-bold shrink-0"
                    style={{ color: reg.accentHex }}
                  >
                    {reg.count}
                  </span>
                </div>
                <p className="text-[10px] text-[#8E8E8E] truncate mt-0.5">{reg.countriesLabel}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
