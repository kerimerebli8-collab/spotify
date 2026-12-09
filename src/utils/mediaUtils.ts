const base = import.meta.env.BASE_URL;

export const ARTWORK_ASSETS = {
  appIcon: `${base}assets/aistudio/Minimalist_Beyaz_M_zik_Oynat_Simgesi_01787c34.png`,
  favorites: `${base}src/assets/images/cover_favorites_art_1795091305709.jpg`,
  mySongs: `${base}src/assets/images/cover_my_songs_1795091306375.jpg`,
  nightDrive: `${base}src/assets/images/cover_night_drive_1795091306640.jpg`,
  acousticDawn: `${base}src/assets/images/cover_acoustic_dawn_1795091306439.jpg`,
} as const;

export const CURATED_COVER_LIST = [
  ARTWORK_ASSETS.mySongs,
  ARTWORK_ASSETS.nightDrive,
  ARTWORK_ASSETS.acousticDawn,
  ARTWORK_ASSETS.favorites,
];

export function generateSafeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatListeningTime(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds < 60) {
    return `${Math.max(0, Math.round(totalSeconds))} san`;
  }
  const mins = Math.floor(totalSeconds / 60);
  if (mins < 60) return `${mins} dəq`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hours} saat ${remMins} dəq` : `${hours} saat`;
}

export function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Sabahınız xeyir';
  if (hour >= 12 && hour < 18) return 'Günortanız xeyir';
  return 'Axşamınız xeyir';
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseAudioFilename(filename: string): { title: string; artist: string } {
  const base = filename.replace(/\.[^/.]+$/, '').trim();
  const parts = base.split(/\s+[-–—]\s+/);
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim().slice(0, 140) || 'Şəxsi İfaçı',
      title: parts.slice(1).join(' - ').trim().slice(0, 140) || base.slice(0, 140),
    };
  }
  return {
    title: base.slice(0, 140) || 'Adsız Mahnı',
    artist: 'Şəxsi Kolleksiya',
  };
}

export function deriveBitrateLabel(file: File, durationSec: number): string {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (ext === 'wav' || file.type.includes('wav')) return 'Lossless WAV';
  if (ext === 'flac' || file.type.includes('flac')) return 'Hi-Res FLAC';
  if (durationSec > 0) {
    const kbps = Math.round((file.size * 8) / (durationSec * 1000));
    const clamped = Math.min(1411, Math.max(96, kbps));
    if (ext === 'm4a' || file.type.includes('mp4') || file.type.includes('aac')) {
      return `M4A · ${clamped} kbps`;
    }
    return `MP3 · ${clamped} kbps`;
  }
  if (ext === 'm4a') return 'AAC M4A';
  return 'Hi-Fi Audio';
}

export function readAudioDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    const cleanup = () => URL.revokeObjectURL(url);
    audio.onloadedmetadata = () => {
      const dur = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0;
      cleanup();
      resolve(dur);
    };
    audio.onerror = () => {
      cleanup();
      resolve(0);
    };
    audio.src = url;
  });
}

export async function compressCoverImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const targetSize = 360;
      const canvas = document.createElement('canvas');
      canvas.width = targetSize;
      canvas.height = targetSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable'));
        return;
      }
      // Center-crop square
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Cover image failed to decode'));
    };
    img.src = url;
  });
}

/**
 * Synthesizes a real, playable 16-bit 44.1kHz stereo PCM WAV audio file
 * for users who want to test high-fidelity playback immediately before uploading their own MP3/WAV/M4A.
 */
export function generateStudioWavFile(
  filename: string,
  rootHz: number,
  tempoBpm: number,
  durationSec = 24
): File {
  const sampleRate = 44100;
  const numChannels = 2;
  const numSamples = sampleRate * durationSec;
  const bytesPerSample = 2;
  const dataSize = numSamples * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const chordRatios = [
    [1, 1.2, 1.5, 1.875], // minor 7th
    [0.89, 1.12, 1.33, 1.68], // warm sus/maj
    [0.75, 1.0, 1.2, 1.5], // fourth
    [0.8, 1.0, 1.25, 1.5], // major
  ];
  const beatDuration = 60 / tempoBpm;

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.floor(t / (beatDuration * 4)) % chordRatios.length;
    const ratios = chordRatios[chordIdx];

    // Warm pad harmonics + gentle pulse
    const barPos = (t % (beatDuration * 4)) / (beatDuration * 4);
    const padEnv = Math.sin(Math.PI * Math.min(1, barPos * 1.1));
    const globalFade = Math.min(1, t / 0.8) * Math.min(1, (durationSec - t) / 1.2);

    let left = 0;
    let right = 0;
    for (let r = 0; r < ratios.length; r++) {
      const freq = rootHz * ratios[r];
      const detune = 1 + (r % 2 === 0 ? 0.0025 : -0.0025);
      left += Math.sin(2 * Math.PI * freq * t) * 0.14;
      right += Math.sin(2 * Math.PI * freq * detune * t + 0.4) * 0.14;
    }

    // Soft rhythmic pluck on quarter beats
    const beatTime = t % beatDuration;
    const pluckEnv = Math.exp(-beatTime * 7.5);
    const arpNote = rootHz * 2 * ratios[Math.floor(t / beatDuration) % ratios.length];
    const pluck = Math.sin(2 * Math.PI * arpNote * t) * pluckEnv * 0.12;

    const sampleL = Math.max(-1, Math.min(1, (left * (0.45 + 0.55 * padEnv) + pluck) * globalFade));
    const sampleR = Math.max(-1, Math.min(1, (right * (0.45 + 0.55 * padEnv) + pluck * 0.9) * globalFade));

    view.setInt16(offset, Math.round(sampleL * 32767), true);
    view.setInt16(offset + 2, Math.round(sampleR * 32767), true);
    offset += 4;
  }

  return new File([buffer], filename, { type: 'audio/wav' });
}
