import React, { useState } from 'react';
import {
  ArrowLeft,
  AudioLines,
  BarChart2,
  Blend,
  Check,
  Disc3,
  Eye,
  HardDrive,
  Palette,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Volume2,
} from 'lucide-react';
import {
  ACCENT_COLOR_PRESETS,
  DEFAULT_APP_SETTINGS,
  FONT_OPTIONS,
  SURFACE_THEME_PRESETS,
  type AppSettings,
  type CornerRadiusPreset,
} from '../utils/appSettings';
import { EQ_PRESETS, type EqPresetId } from '../utils/eqPresets';
import { formatBytes } from '../utils/mediaUtils';
import type { EqualizerStyle } from './LiveEqualizer';

interface SettingsViewProps {
  settings: AppSettings;
  eqPreset: EqPresetId;
  volume: number;
  isRightPanelOpen: boolean;
  offlineTrackCount: number;
  offlineCacheBytes: number;
  storagePersistenceGranted: boolean | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetSettings: () => void;
  onChangeEqPreset: (preset: EqPresetId) => void;
  onChangeVolume: (vol: number) => void;
  onToggleRightPanel: () => void;
  onClearOfflineCache: () => Promise<void>;
  onRequestStoragePersistence: () => Promise<void>;
  onBack: () => void;
}

const TEXT_COLOR_PRESETS = [
  { label: 'Saf Ağ', hex: '#FFFFFF' },
  { label: 'Gümüşü', hex: '#E4E4E7' },
  { label: 'Buz Göyü', hex: '#E2E8F0' },
  { label: 'İsti Krem', hex: '#FEF3C7' },
  { label: 'Açıq Nanə', hex: '#DCFCE7' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  eqPreset,
  volume,
  isRightPanelOpen,
  offlineTrackCount,
  offlineCacheBytes,
  storagePersistenceGranted,
  onUpdateSettings,
  onResetSettings,
  onChangeEqPreset,
  onChangeVolume,
  onToggleRightPanel,
  onClearOfflineCache,
  onRequestStoragePersistence,
  onBack,
}) => {
  const [confirmClearCache, setConfirmClearCache] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [isRequestingStoragePersistence, setIsRequestingStoragePersistence] = useState(false);
  const [savedEqStyle, setSavedEqStyle] = useState<EqualizerStyle>(() => {
    if (typeof window === 'undefined') return 'bars';
    const v = window.localStorage.getItem('mm_eq_style');
    return v === 'wave' || v === 'circular' ? v : 'bars';
  });

  const handleSelectEqStyle = (style: EqualizerStyle) => {
    setSavedEqStyle(style);
    try {
      window.localStorage.setItem('mm_eq_style', style);
      window.dispatchEvent(new CustomEvent('mm-eq-style-changed', { detail: style }));
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Geri qayıt"
            className="min-w-[44px] min-h-[44px] rounded-full bg-[#202020] hover:bg-[#2A2A2A] flex items-center justify-center text-white cursor-pointer transition"
          >
            <ArrowLeft size={19} />
          </button>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white truncate">
              Ayarlar və Özəlləşdirmə
            </h1>
            <p className="text-xs text-[#9A9A9A] mt-0.5">
              Rənglər, arxa fon, şrift, ekvayzer və studiya görünüşünü zövqünüzə görə qurun
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onResetSettings}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-[#202020] hover:bg-[#2A2A2A] border border-white/10 text-xs font-semibold text-white cursor-pointer transition"
        >
          <RotateCcw size={14} className="text-[#1DB954]" />
          <span>Standarta Sıfırla</span>
        </button>
      </header>

      {/* Live Preview Strip */}
      <section className="rounded-2xl bg-[#181818] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center text-black shrink-0 shadow-lg"
            style={{ backgroundColor: settings.accentColor }}
          >
            <Sparkles size={22} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9A9A9A]">
              Canlı Görünüş Önizləməsi
            </p>
            <h2 className="text-lg font-bold text-white truncate">
              {settings.customGreeting || DEFAULT_APP_SETTINGS.customGreeting}
            </h2>
            <p className="text-xs text-[#B3B3B3] truncate">
              {settings.customStudioTagline || DEFAULT_APP_SETTINGS.customStudioTagline} · Vurğu:{' '}
              <span className="font-mono-nums uppercase text-white">{settings.accentColor}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-5 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black font-bold text-xs cursor-pointer transition shrink-0"
        >
          Dəyişiklikləri Gör
        </button>
      </section>

      {/* 1. COLORS & SURFACE THEME */}
      <section className="rounded-2xl bg-[#181818] border border-white/[0.08] p-5 space-y-5">
        <div className="flex items-center gap-2 border-b border-white/[0.06] pb-3">
          <Palette size={18} className="text-[#1DB954]" />
          <h2 className="text-base font-bold text-white">Rənglər və Arxa Fon Mövzusu</h2>
        </div>

        {/* Accent Color Swatches + Custom Color Picker */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#D4D4D4]">Əsas Vurğu Rəngi</span>
            <span className="text-[11px] font-mono-nums uppercase text-[#9A9A9A]">
              {settings.accentColor}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {ACCENT_COLOR_PRESETS.map((preset) => {
              const active = settings.accentColor.toUpperCase() === preset.hex.toUpperCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdateSettings({ accentColor: preset.hex })}
                  title={preset.name}
                  className={`flex items-center gap-2 h-10 px-3 rounded-xl border text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[#242424] border-white/50 text-white'
                      : 'bg-[#121212] border-white/[0.08] text-[#B3B3B3] hover:text-white'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0 ring-1 ring-white/20 flex items-center justify-center"
                    style={{ backgroundColor: preset.hex }}
                  >
                    {active && <Check size={10} className="text-black" />}
                  </span>
                  <span>{preset.name}</span>
                </button>
              );
            })}

            <label className="flex items-center gap-2 h-10 px-3 rounded-xl border border-white/[0.12] bg-[#121212] hover:bg-[#202020] text-xs font-medium text-white cursor-pointer">
              <input
                type="color"
                value={settings.accentColor}
                onChange={(e) => onUpdateSettings({ accentColor: e.target.value })}
                aria-label="Xüsusi vurğu rəngi seç"
                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
              />
              <span>Xüsusi Rəng</span>
            </label>
          </div>
        </div>

        {/* Background Surface Theme Presets */}
        <div className="space-y-2.5">
          <span className="block text-xs font-semibold text-[#D4D4D4]">
            Arxa Fon Palitrası
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {SURFACE_THEME_PRESETS.map((theme) => {
              const active = !settings.customBgColor && settings.surfaceTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      surfaceTheme: theme.id,
                      customBgColor: '',
                      customSurfaceColor: '',
                    })
                  }
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
                    active
                      ? 'border-[#1DB954] bg-[#242424]'
                      : 'border-white/[0.08] bg-[#121212] hover:border-white/25'
                  }`}
                >
                  <div className="flex -space-x-1.5 shrink-0">
                    <span
                      className="w-5 h-5 rounded-full border border-white/20"
                      style={{ backgroundColor: theme.panelBg }}
                    />
                    <span
                      className="w-5 h-5 rounded-full border border-white/20"
                      style={{ backgroundColor: theme.elevatedBg }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-white truncate">{theme.name}</span>
                </button>
              );
            })}
          </div>

          {/* Custom Background / Card / Text Color Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#121212] border border-white/[0.08] cursor-pointer">
              <div className="min-w-0">
                <span className="block text-xs font-semibold text-white">Xüsusi Fon Rəngi</span>
                <span className="block text-[10px] font-mono-nums text-[#8E8E8E]">
                  {settings.customBgColor || 'Avtomatik'}
                </span>
              </div>
              <input
                type="color"
                value={settings.customBgColor || '#121212'}
                onChange={(e) => onUpdateSettings({ customBgColor: e.target.value })}
                aria-label="Xüsusi fon rəngi"
                className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#121212] border border-white/[0.08] cursor-pointer">
              <div className="min-w-0">
                <span className="block text-xs font-semibold text-white">Xüsusi Kart Rəngi</span>
                <span className="block text-[10px] font-mono-nums text-[#8E8E8E]">
                  {settings.customSurfaceColor || 'Avtomatik'}
                </span>
              </div>
              <input
                type="color"
                value={settings.customSurfaceColor || '#181818'}
                onChange={(e) => onUpdateSettings({ customSurfaceColor: e.target.value })}
                aria-label="Xüsusi kart rəngi"
                className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#121212] border border-white/[0.08] cursor-pointer">
              <div className="min-w-0">
                <span className="block text-xs font-semibold text-white">Mətn Rəngi</span>
                <span className="block text-[10px] font-mono-nums text-[#8E8E8E]">
                  {settings.customTextColor}
                </span>
              </div>
              <input
                type="color"
                value={settings.customTextColor}
                onChange={(e) => onUpdateSettings({ customTextColor: e.target.value })}
                aria-label="Mətn rəngi"
                className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] text-[#8E8E8E] mr-1">Sürətli mətn tonları:</span>
            {TEXT_COLOR_PRESETS.map((tc) => (
              <button
                key={tc.hex}
                type="button"
                onClick={() => onUpdateSettings({ customTextColor: tc.hex })}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-medium border cursor-pointer transition ${
                  settings.customTextColor.toUpperCase() === tc.hex
                    ? 'border-[#1DB954] bg-[#242424] text-white'
                    : 'border-white/[0.08] bg-[#121212] text-[#B3B3B3]'
                }`}
              >
                {tc.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. TYPOGRAPHY, SHAPE & ATMOSPHERE */}
      <section className="rounded-2xl bg-[#181818] border border-white/[0.08] p-5 space-y-5">
        <div className="flex items-center gap-2 border-b border-white/[0.06] pb-3">
          <Type size={18} className="text-[#1DB954]" />
          <h2 className="text-base font-bold text-white">Şrift, Künclər və Atmosfer</h2>
        </div>

        {/* Font Style */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#D4D4D4]">Şrift Ailəsi</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {FONT_OPTIONS.map((font) => {
              const active = settings.fontStyle === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => onUpdateSettings({ fontStyle: font.id })}
                  style={{ fontFamily: font.css }}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'border-[#1DB954] bg-[#1DB954]/15 text-[#1DB954]'
                      : 'border-white/[0.08] bg-[#121212] text-[#D4D4D4] hover:text-white'
                  }`}
                >
                  {font.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Corner Radius */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#D4D4D4]">
            Kart və Panel Yuvarlaqlığı
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'sharp', label: 'Kəskin (6px)' },
                { id: 'rounded', label: 'Standart (12px)' },
                { id: 'pill', label: 'Yumşaq (22px)' },
              ] as Array<{ id: CornerRadiusPreset; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ cornerRadius: opt.id })}
                className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  settings.cornerRadius === opt.id
                    ? 'border-[#1DB954] bg-[#1DB954]/15 text-[#1DB954]'
                    : 'border-white/[0.08] bg-[#121212] text-[#D4D4D4] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Ambient Glow Intensity Slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#D4D4D4]">Atmosfer Parıltı Parlaqlığı</span>
            <span className="font-mono-nums tabular-nums text-[#1DB954] font-bold">
              {settings.ambientGlowIntensity}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={settings.ambientGlowIntensity}
            onChange={(e) => onUpdateSettings({ ambientGlowIntensity: Number(e.target.value) })}
            style={{
              background: `linear-gradient(to right, var(--mm-accent, #1DB954) 0%, var(--mm-accent, #1DB954) ${settings.ambientGlowIntensity}%, rgba(255,255,255,0.2) ${settings.ambientGlowIntensity}%, rgba(255,255,255,0.2) 100%)`,
            }}
            className="spotify-slider w-full h-1.5 rounded-full"
          />
        </div>
      </section>

      {/* 3. PERSONALIZATION & INTERFACE VISIBILITY */}
      <section className="rounded-2xl bg-[#181818] border border-white/[0.08] p-5 space-y-5">
        <div className="flex items-center gap-2 border-b border-white/[0.06] pb-3">
          <Eye size={18} className="text-[#1DB954]" />
          <h2 className="text-base font-bold text-white">Şəxsi Başlıq və İnterfeys Elementləri</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#D4D4D4]">
              Ana Səhifə Başlığı
            </span>
            <input
              type="text"
              maxLength={48}
              value={settings.customGreeting}
              onChange={(e) => onUpdateSettings({ customGreeting: e.target.value })}
              placeholder="Sizin Məkanınız"
              className="w-full h-10 rounded-xl bg-[#121212] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3 text-sm text-white"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#D4D4D4]">
              Studiya Alt Başlığı
            </span>
            <input
              type="text"
              maxLength={48}
              value={settings.customStudioTagline}
              onChange={(e) => onUpdateSettings({ customStudioTagline: e.target.value })}
              placeholder="Şəxsi Hi-Fi Studiya"
              className="w-full h-10 rounded-xl bg-[#121212] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3 text-sm text-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[
            {
              key: 'glassBlur' as const,
              label: 'Şüşə Blur Effekti',
              desc: 'Mini-pleyer və menyularda bulanıq arxa fon',
              checked: settings.glassBlur,
              onToggle: () => onUpdateSettings({ glassBlur: !settings.glassBlur }),
            },
            {
              key: 'compactRows' as const,
              label: 'Kompakt Mahnı Siyahısı',
              desc: 'Ekranda daha çox trek görmək üçün sıx düzülüş',
              checked: settings.compactRows,
              onToggle: () => onUpdateSettings({ compactRows: !settings.compactRows }),
            },
            {
              key: 'showBpmAndGenre' as const,
              label: 'BPM və Janr Məlumatları',
              desc: 'Vitrin və pleyerdə temp göstəricilərini göstər',
              checked: settings.showBpmAndGenre,
              onToggle: () => onUpdateSettings({ showBpmAndGenre: !settings.showBpmAndGenre }),
            },
            {
              key: 'showLyricsPreview' as const,
              label: 'Mahnı Sözləri Ön Baxışı',
              desc: 'Sağ İndi Oxunur panelində sözləri göstər',
              checked: settings.showLyricsPreview,
              onToggle: () => onUpdateSettings({ showLyricsPreview: !settings.showLyricsPreview }),
            },
            {
              key: 'showStatsOnHome' as const,
              label: 'Dinləmə Statistikası',
              desc: 'Ana səhifədə şəxsi musiqi analitikasını göstər',
              checked: settings.showStatsOnHome,
              onToggle: () => onUpdateSettings({ showStatsOnHome: !settings.showStatsOnHome }),
            },
            {
              key: 'rightPanel' as const,
              label: 'Masaüstü Sağ Studio Paneli',
              desc: 'Böyük ekranlarda “İndi Oxunur” panelini aç/bağla',
              checked: isRightPanelOpen,
              onToggle: onToggleRightPanel,
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.onToggle}
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#121212] border border-white/[0.07] hover:border-white/20 text-left transition cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">{item.label}</p>
                <p className="text-[11px] text-[#8E8E8E] mt-0.5">{item.desc}</p>
              </div>
              <span
                className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                  item.checked ? 'bg-[#1DB954] justify-end' : 'bg-[#2C2C2C] justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 4. AUDIO, EQUALIZER & STORAGE */}
      <section className="rounded-2xl bg-[#181818] border border-white/[0.08] p-5 space-y-5">
        <div className="flex items-center gap-2 border-b border-white/[0.06] pb-3">
          <SlidersHorizontal size={18} className="text-[#1DB954]" />
          <h2 className="text-base font-bold text-white">Səs, Ekvayzer və Yaddaş</h2>
        </div>

        {/* EQ Sound Preset */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#D4D4D4]">
            Aktiv Səs Ekvayzeri Rejimi
          </span>
          <div className="flex flex-wrap gap-2">
            {EQ_PRESETS.map((preset) => {
              const active = preset.id === eqPreset;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeEqPreset(preset.id)}
                  className={`h-9 px-3.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'border-[#1DB954] bg-[#1DB954]/15 text-[#1DB954]'
                      : 'border-white/[0.08] bg-[#121212] text-[#B3B3B3] hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* EQ Visualizer Style */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#D4D4D4]">
            Ekvayzer Vizualizasiya Üslubu
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'bars', label: 'Sütunlu', Icon: BarChart2 },
                { id: 'wave', label: 'Dalğalı', Icon: AudioLines },
                { id: 'circular', label: 'Dairəvi', Icon: Disc3 },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = savedEqStyle === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectEqStyle(id)}
                  className={`flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'border-[#1DB954] bg-[#1DB954]/15 text-[#1DB954]'
                      : 'border-white/[0.08] bg-[#121212] text-[#B3B3B3] hover:text-white'
                  }`}
                >
                  <Icon size={15} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Crossfade (0 - 10 seconds) */}
        <div className="space-y-2 rounded-xl bg-[#121212] border border-white/[0.08] p-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <Blend size={15} className="text-[#1DB954]" />
              <span>Krossfeyd (Mahnılararası Keçid)</span>
            </span>
            <span className="font-mono-nums tabular-nums text-[#1DB954] font-bold">
              {settings.crossfadeSeconds <= 0
                ? 'Bağlı (0 san)'
                : `${settings.crossfadeSeconds} san`}
            </span>
          </div>
          <p className="text-[11px] text-[#8E8E8E]">
            Mahnı bitməzdən əvvəl növbəti mahnı yumşaq şəkildə qarışaraq başlayır (0–10 saniyə).
          </p>
          <input
            type="range"
            min={0}
            max={10}
            step={0.5}
            aria-label="Krossfeyd müddəti (0-10 saniyə)"
            value={settings.crossfadeSeconds}
            onChange={(e) => onUpdateSettings({ crossfadeSeconds: Number(e.target.value) })}
            style={{
              background: `linear-gradient(to right, var(--mm-accent, #1DB954) 0%, var(--mm-accent, #1DB954) ${(settings.crossfadeSeconds / 10) * 100}%, rgba(255,255,255,0.2) ${(settings.crossfadeSeconds / 10) * 100}%, rgba(255,255,255,0.2) 100%)`,
            }}
            className="spotify-slider w-full h-1.5 rounded-full"
          />
          <div className="flex items-center justify-between text-[10px] font-mono-nums text-[#8E8E8E]">
            <span>0 san (Bağlı)</span>
            <span>5 san</span>
            <span>10 san</span>
          </div>
        </div>

        {/* Master Volume */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#D4D4D4]">
              <Volume2 size={15} className="text-[#1DB954]" />
              <span>Əsas Səs Səviyyəsi</span>
            </span>
            <span className="font-mono-nums tabular-nums text-[#1DB954] font-bold">
              {volume}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => onChangeVolume(Number(e.target.value))}
            style={{
              background: `linear-gradient(to right, var(--mm-accent, #1DB954) 0%, var(--mm-accent, #1DB954) ${volume}%, rgba(255,255,255,0.2) ${volume}%, rgba(255,255,255,0.2) 100%)`,
            }}
            className="spotify-slider w-full h-1.5 rounded-full"
          />
        </div>

        {/* Offline Storage Management */}
        <div className="rounded-xl bg-[#121212] border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <HardDrive size={20} className="text-[#1DB954] shrink-0" />
            <div>
              <p className="text-xs font-semibold text-white">Cihazdakı Oflayn Keş Yaddaşı</p>
              <p className="text-[11px] font-mono-nums tabular-nums text-[#9A9A9A]">
                {offlineTrackCount} keşlənmiş trek · {formatBytes(offlineCacheBytes)}
              </p>
            </div>
          </div>

          {offlineTrackCount > 0 &&
            (!confirmClearCache ? (
              <button
                type="button"
                onClick={() => setConfirmClearCache(true)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-lg bg-[#202020] hover:bg-red-500/15 hover:text-red-400 text-xs font-semibold text-[#D4D4D4] cursor-pointer transition"
              >
                <Trash2 size={14} />
                <span>Keşi Təmizlə</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isClearingCache}
                  onClick={async () => {
                    setIsClearingCache(true);
                    try {
                      await onClearOfflineCache();
                    } finally {
                      setIsClearingCache(false);
                      setConfirmClearCache(false);
                    }
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-red-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {isClearingCache ? 'Silinir...' : 'Təsdiq et'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearCache(false)}
                  className="min-h-[36px] px-3 rounded-lg bg-[#242424] text-xs font-semibold text-white cursor-pointer"
                >
                  Ləğv et
                </button>
              </div>
            ))}
        </div>

        <div className="rounded-xl bg-[#121212] border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ShieldCheck
              size={20}
              className={storagePersistenceGranted ? 'text-[#1DB954] shrink-0' : 'text-amber-300 shrink-0'}
            />
            <div>
              <p className="text-xs font-semibold text-white">Kitabxana yaddaşının qorunması</p>
              <p className="text-[11px] text-[#9A9A9A]">
                {storagePersistenceGranted === null
                  ? 'Brauzer yaddaşı yoxlanır...'
                  : storagePersistenceGranted
                    ? 'Avtomatik yaddaş təmizlənməsindən qorunur. Brauzer məlumatlarını əl ilə silmək yenə də kitabxananı silə bilər.'
                    : 'Brauzer daimi yaddaş icazəsi vermədi və ya bu funksiyanı dəstəkləmir.'}
              </p>
            </div>
          </div>
          {!storagePersistenceGranted && (
            <button
              type="button"
              disabled={isRequestingStoragePersistence}
              onClick={async () => {
                setIsRequestingStoragePersistence(true);
                try {
                  await onRequestStoragePersistence();
                } finally {
                  setIsRequestingStoragePersistence(false);
                }
              }}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#202020] hover:bg-[#2A2A2A] text-xs font-semibold text-white cursor-pointer transition disabled:opacity-60"
            >
              {isRequestingStoragePersistence ? 'Yoxlanır...' : 'Yaddaşı qorumağa çalış'}
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
