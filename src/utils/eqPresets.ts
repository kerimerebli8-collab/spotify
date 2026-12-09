export type EqPresetId = 'flat' | 'bass' | 'treble' | 'vocal' | 'club';

export interface EqPresetConfig {
  id: EqPresetId;
  label: string;
  shortLabel: string;
  lowDb: number;
  midDb: number;
  highDb: number;
  bassMult: number;
  midMult: number;
  trebleMult: number;
}

export const EQ_PRESETS: EqPresetConfig[] = [
  {
    id: 'flat',
    label: 'Standart',
    shortLabel: 'Standart',
    lowDb: 0,
    midDb: 0,
    highDb: 0,
    bassMult: 1,
    midMult: 1,
    trebleMult: 1,
  },
  {
    id: 'bass',
    label: 'Bass Boost',
    shortLabel: 'Bass Boost',
    lowDb: 7,
    midDb: 1,
    highDb: -1,
    bassMult: 1.42,
    midMult: 0.96,
    trebleMult: 0.88,
  },
  {
    id: 'treble',
    label: 'Treble',
    shortLabel: 'Treble',
    lowDb: -1,
    midDb: 1.5,
    highDb: 7,
    bassMult: 0.85,
    midMult: 1.05,
    trebleMult: 1.45,
  },
  {
    id: 'vocal',
    label: 'Vocal',
    shortLabel: 'Vocal',
    lowDb: -2,
    midDb: 6.5,
    highDb: 2.5,
    bassMult: 0.82,
    midMult: 1.4,
    trebleMult: 1.15,
  },
  {
    id: 'club',
    label: 'Klub',
    shortLabel: 'Klub',
    lowDb: 5.5,
    midDb: -1.5,
    highDb: 4.5,
    bassMult: 1.32,
    midMult: 0.86,
    trebleMult: 1.28,
  },
];

export const EQ_PRESET_STORAGE_KEY = 'mm_eq_preset';

export function getEqPresetConfig(id: EqPresetId): EqPresetConfig {
  return EQ_PRESETS.find((p) => p.id === id) || EQ_PRESETS[0];
}

export function readSavedEqPreset(): EqPresetId {
  if (typeof window === 'undefined') return 'flat';
  try {
    const raw = window.localStorage.getItem(EQ_PRESET_STORAGE_KEY);
    if (
      raw === 'flat' ||
      raw === 'bass' ||
      raw === 'treble' ||
      raw === 'vocal' ||
      raw === 'club'
    ) {
      return raw;
    }
  } catch {
    // ignore storage access issues
  }
  return 'flat';
}
