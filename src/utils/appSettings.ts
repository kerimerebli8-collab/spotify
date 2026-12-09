export type SurfaceThemeId =
  | 'spotify-dark'
  | 'oled-black'
  | 'midnight-navy'
  | 'deep-plum'
  | 'emerald-forest'
  | 'warm-graphite';

export type FontStyleId = 'modern' | 'geometric' | 'mono' | 'editorial';
export type CornerRadiusPreset = 'sharp' | 'rounded' | 'pill';

export interface AppSettings {
  accentColor: string;
  surfaceTheme: SurfaceThemeId;
  customBgColor: string; // '' means follow surfaceTheme
  customSurfaceColor: string; // '' means auto-derived from customBgColor or surfaceTheme
  customTextColor: string; // '#FFFFFF' default
  ambientGlowIntensity: number; // 0..100
  cornerRadius: CornerRadiusPreset;
  fontStyle: FontStyleId;
  glassBlur: boolean;
  compactRows: boolean;
  showBpmAndGenre: boolean;
  showLyricsPreview: boolean;
  showStatsOnHome: boolean;
  crossfadeSeconds: number; // 0..10
  customGreeting: string;
  customStudioTagline: string;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  accentColor: '#1DB954',
  surfaceTheme: 'spotify-dark',
  customBgColor: '',
  customSurfaceColor: '',
  customTextColor: '#FFFFFF',
  ambientGlowIntensity: 75,
  cornerRadius: 'rounded',
  fontStyle: 'modern',
  glassBlur: true,
  compactRows: false,
  showBpmAndGenre: true,
  showLyricsPreview: true,
  showStatsOnHome: true,
  crossfadeSeconds: 3,
  customGreeting: 'Sizin Məkanınız',
  customStudioTagline: 'Şəxsi Hi-Fi Studiya',
};

export const APP_SETTINGS_STORAGE_KEY = 'mm_app_settings_v1';

export interface AccentColorPreset {
  id: string;
  name: string;
  hex: string;
}

export const ACCENT_COLOR_PRESETS: AccentColorPreset[] = [
  { id: 'emerald', name: 'Zümrüd Yaşıl', hex: '#1DB954' },
  { id: 'cyan', name: 'Neon Mavi', hex: '#06B6D4' },
  { id: 'violet', name: 'Kral Bənövşəyi', hex: '#A855F7' },
  { id: 'coral', name: 'Günəş Narıncı', hex: '#F97316' },
  { id: 'rose', name: 'Al Qırmızı', hex: '#F43F5E' },
  { id: 'amber', name: 'Qızılı Kəhrəba', hex: '#EAB308' },
  { id: 'blue', name: 'Elektrik Göy', hex: '#3B82F6' },
  { id: 'platinum', name: 'Saf Platin', hex: '#E4E4E7' },
];

export interface SurfaceThemePreset {
  id: SurfaceThemeId;
  name: string;
  outerBg: string;
  panelBg: string;
  surfaceBg: string;
  elevatedBg: string;
}

export const SURFACE_THEME_PRESETS: SurfaceThemePreset[] = [
  {
    id: 'spotify-dark',
    name: 'Klassik Tünd',
    outerBg: '#000000',
    panelBg: '#121212',
    surfaceBg: '#181818',
    elevatedBg: '#242424',
  },
  {
    id: 'oled-black',
    name: 'Saf OLED Qara',
    outerBg: '#000000',
    panelBg: '#050505',
    surfaceBg: '#0D0D0D',
    elevatedBg: '#171717',
  },
  {
    id: 'midnight-navy',
    name: 'Gecə Göyü',
    outerBg: '#050811',
    panelBg: '#0B1120',
    surfaceBg: '#121A2E',
    elevatedBg: '#1B253E',
  },
  {
    id: 'deep-plum',
    name: 'Tünd Bənövşəyi',
    outerBg: '#09050F',
    panelBg: '#130B1E',
    surfaceBg: '#1B112A',
    elevatedBg: '#26193A',
  },
  {
    id: 'emerald-forest',
    name: 'Zümrüd Meşə',
    outerBg: '#030B07',
    panelBg: '#08150F',
    surfaceBg: '#0F2017',
    elevatedBg: '#172E22',
  },
  {
    id: 'warm-graphite',
    name: 'İsti Qrafit',
    outerBg: '#0C0B0A',
    panelBg: '#161412',
    surfaceBg: '#1F1C19',
    elevatedBg: '#2A2622',
  },
];

export const FONT_OPTIONS: Array<{ id: FontStyleId; name: string; css: string }> = [
  {
    id: 'modern',
    name: 'Modern Sans',
    css: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  {
    id: 'geometric',
    name: 'Həndəsi Display',
    css: "'Plus Jakarta Sans', 'DM Sans', sans-serif",
  },
  {
    id: 'mono',
    name: 'Studiya Mono',
    css: "'JetBrains Mono', ui-monospace, monospace",
  },
  {
    id: 'editorial',
    name: 'Klassik Serif',
    css: "Georgia, 'Times New Roman', serif",
  },
];

function isValidHex(hex: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(hex);
}

export function hexToRgbTuple(hex: string): string {
  const clean = isValidHex(hex) ? hex.slice(1) : '1DB954';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

export function adjustHexBrightness(hex: string, delta: number): string {
  if (!isValidHex(hex)) return hex;
  const clean = hex.slice(1);
  const clamp = (n: number) => Math.max(0, Math.min(255, n));
  const r = clamp(parseInt(clean.slice(0, 2), 16) + delta);
  const g = clamp(parseInt(clean.slice(2, 4), 16) + delta);
  const b = clamp(parseInt(clean.slice(4, 6), 16) + delta);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function getAccentContrastColor(hex: string): string {
  if (!isValidHex(hex)) return '#000000';
  const clean = hex.slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.52 ? '#000000' : '#FFFFFF';
}

export function readSavedAppSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_APP_SETTINGS;
  try {
    const raw = window.localStorage.getItem(APP_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
      accentColor: isValidHex(parsed.accentColor || '')
        ? (parsed.accentColor as string)
        : DEFAULT_APP_SETTINGS.accentColor,
      customTextColor: isValidHex(parsed.customTextColor || '')
        ? (parsed.customTextColor as string)
        : DEFAULT_APP_SETTINGS.customTextColor,
      customBgColor: isValidHex(parsed.customBgColor || '') ? (parsed.customBgColor as string) : '',
      customSurfaceColor: isValidHex(parsed.customSurfaceColor || '')
        ? (parsed.customSurfaceColor as string)
        : '',
      crossfadeSeconds:
        typeof parsed.crossfadeSeconds === 'number' && Number.isFinite(parsed.crossfadeSeconds)
          ? Math.max(0, Math.min(10, Math.round(parsed.crossfadeSeconds * 2) / 2))
          : DEFAULT_APP_SETTINGS.crossfadeSeconds,
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APP_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function applyAppSettingsToDocument(settings: AppSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  const accent = isValidHex(settings.accentColor) ? settings.accentColor : '#1DB954';
  const accentHover = adjustHexBrightness(accent, 14);
  const accentRgb = hexToRgbTuple(accent);
  const accentContrast = getAccentContrastColor(accent);

  const surfacePreset =
    SURFACE_THEME_PRESETS.find((t) => t.id === settings.surfaceTheme) || SURFACE_THEME_PRESETS[0];

  const outerBg = isValidHex(settings.customBgColor)
    ? adjustHexBrightness(settings.customBgColor, -10)
    : surfacePreset.outerBg;
  const panelBg = isValidHex(settings.customBgColor)
    ? settings.customBgColor
    : surfacePreset.panelBg;
  const surfaceBg = isValidHex(settings.customSurfaceColor)
    ? settings.customSurfaceColor
    : isValidHex(settings.customBgColor)
      ? adjustHexBrightness(settings.customBgColor, 10)
      : surfacePreset.surfaceBg;
  const elevatedBg = isValidHex(settings.customSurfaceColor)
    ? adjustHexBrightness(settings.customSurfaceColor, 12)
    : isValidHex(settings.customBgColor)
      ? adjustHexBrightness(settings.customBgColor, 20)
      : surfacePreset.elevatedBg;

  const textPrimary = isValidHex(settings.customTextColor) ? settings.customTextColor : '#FFFFFF';

  const radiusCard =
    settings.cornerRadius === 'sharp' ? '6px' : settings.cornerRadius === 'pill' ? '22px' : '12px';

  const fontCss =
    FONT_OPTIONS.find((f) => f.id === settings.fontStyle)?.css || FONT_OPTIONS[0].css;

  root.style.setProperty('--accent-green', accent);
  root.style.setProperty('--accent-green-hover', accentHover);
  root.style.setProperty('--mm-accent', accent);
  root.style.setProperty('--mm-accent-hover', accentHover);
  root.style.setProperty('--mm-accent-rgb', accentRgb);
  root.style.setProperty('--mm-accent-contrast', accentContrast);
  root.style.setProperty('--mm-bg-outer', outerBg);
  root.style.setProperty('--mm-bg-panel', panelBg);
  root.style.setProperty('--mm-bg-surface', surfaceBg);
  root.style.setProperty('--mm-bg-elevated', elevatedBg);
  root.style.setProperty('--mm-text-primary', textPrimary);
  root.style.setProperty('--mm-radius-card', radiusCard);
  root.style.setProperty('--mm-glow-opacity', String(Math.max(0, Math.min(1, settings.ambientGlowIntensity / 100))));
  root.style.setProperty('--mm-font-body', fontCss);

  // Dynamic live CSS overrides so all Tailwind arbitrary color/surface utilities transform immediately
  let styleEl = document.getElementById('mm-dynamic-theme') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'mm-dynamic-theme';
    document.head.appendChild(styleEl);
  }

  const isCustomAccent = accent.toUpperCase() !== '#1DB954';
  const isCustomSurface =
    settings.surfaceTheme !== 'spotify-dark' ||
    Boolean(settings.customBgColor) ||
    Boolean(settings.customSurfaceColor);
  const isCustomText = textPrimary.toUpperCase() !== '#FFFFFF';
  const isCustomRadius = settings.cornerRadius !== 'rounded';

  const rules: string[] = [];

  if (isCustomAccent) {
    rules.push(`
      .bg-\\[\\#1DB954\\] { background-color: ${accent} !important; }
      .bg-\\[\\#1DB954\\].text-black { color: ${accentContrast} !important; }
      .bg-\\[\\#1DB954\\] svg.fill-black { fill: ${accentContrast} !important; }
      .hover\\:bg-\\[\\#1ED760\\]:hover { background-color: ${accentHover} !important; }
      .text-\\[\\#1DB954\\] { color: ${accent} !important; }
      .fill-\\[\\#1DB954\\] { fill: ${accent} !important; }
      .border-\\[\\#1DB954\\], .focus\\:border-\\[\\#1DB954\\]:focus { border-color: ${accent} !important; }
    `);
  }

  if (isCustomSurface) {
    rules.push(`
      .bg-\\[\\#000000\\] { background-color: ${outerBg} !important; }
      .bg-\\[\\#121212\\] { background-color: ${panelBg} !important; }
      .bg-\\[\\#181818\\], .bg-\\[\\#181818\\]\\/90, .bg-\\[\\#1C1C1C\\] { background-color: ${surfaceBg} !important; }
      .bg-\\[\\#1F1F1F\\], .bg-\\[\\#202020\\], .bg-\\[\\#242424\\], .bg-\\[\\#222222\\]\\/85 { background-color: ${elevatedBg} !important; }
    `);
  }

  if (isCustomText) {
    rules.push(`
      body, .text-white { color: ${textPrimary} !important; }
      .bg-\\[\\#1DB954\\].text-black, .bg-white.text-black { color: #000000 !important; }
    `);
  }

  if (isCustomRadius) {
    rules.push(`
      .rounded-xl, .rounded-2xl { border-radius: ${radiusCard} !important; }
    `);
  }

  if (!settings.glassBlur) {
    rules.push(`
      .backdrop-blur-md, .backdrop-blur-xl, .backdrop-blur-2xl { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
    `);
  }

  styleEl.textContent = rules.join('\n');
  window.dispatchEvent(new CustomEvent('mm-theme-changed'));
}
