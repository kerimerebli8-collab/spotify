import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AudioLines, BarChart2, Check, ChevronDown, Disc3, SlidersHorizontal } from 'lucide-react';
import type { Track } from '../types';
import {
  EQ_PRESETS,
  EQ_PRESET_STORAGE_KEY,
  getEqPresetConfig,
  readSavedEqPreset,
  type EqPresetId,
} from '../utils/eqPresets';
import { getTrackTempoProfile } from '../utils/tempoProfile';

export type EqualizerStyle = 'bars' | 'wave' | 'circular';

interface EqualizerStyleOption {
  id: EqualizerStyle;
  label: string;
  description: string;
  Icon: React.ComponentType<{ size?: number; className?: string }>;
}

const STYLE_OPTIONS: EqualizerStyleOption[] = [
  {
    id: 'bars',
    label: 'Sütunlu',
    description: 'Klassik tezlik sütunları',
    Icon: BarChart2,
  },
  {
    id: 'wave',
    label: 'Dalğalı',
    description: 'Axıcı səs dalğası',
    Icon: AudioLines,
  },
  {
    id: 'circular',
    label: 'Dairəvi',
    description: 'Radial dairəvi spektr',
    Icon: Disc3,
  },
];

const STORAGE_KEY = 'mm_eq_style';
const BAR_COUNT = 32;
const RADIAL_COUNT = 48;

function readSavedStyle(): EqualizerStyle {
  if (typeof window === 'undefined') return 'bars';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'bars' || saved === 'wave' || saved === 'circular') {
      return saved;
    }
  } catch {
    // ignore storage access issues
  }
  return 'bars';
}

interface LiveEqualizerProps {
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  eqPreset?: EqPresetId;
  onChangeEqPreset?: (preset: EqPresetId) => void;
  getFrequencyData: (target: Uint8Array<ArrayBuffer>) => boolean;
  ambientGlowRef?: React.RefObject<HTMLDivElement | null>;
}

export const LiveEqualizer: React.FC<LiveEqualizerProps> = ({
  track,
  isPlaying,
  currentTime,
  eqPreset: controlledEqPreset,
  onChangeEqPreset,
  getFrequencyData,
  ambientGlowRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuWrapperRef = useRef<HTMLDivElement | null>(null);

  const [eqStyle, setEqStyle] = useState<EqualizerStyle>(readSavedStyle);
  const eqStyleRef = useRef<EqualizerStyle>(eqStyle);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const [localEqPreset, setLocalEqPreset] = useState<EqPresetId>(readSavedEqPreset);
  const activeEqPreset = controlledEqPreset ?? localEqPreset;
  const activeEqPresetRef = useRef<EqPresetId>(activeEqPreset);
  activeEqPresetRef.current = activeEqPreset;

  const tempoProfile = useMemo(() => getTrackTempoProfile(track), [track]);
  const [liveBpm, setLiveBpm] = useState<number>(tempoProfile.bpm);

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;

  const tempoProfileRef = useRef(tempoProfile);
  tempoProfileRef.current = tempoProfile;

  const getFrequencyDataRef = useRef(getFrequencyData);
  getFrequencyDataRef.current = getFrequencyData;

  useEffect(() => {
    setLiveBpm(tempoProfile.bpm);
  }, [tempoProfile.bpm, track.id]);

  const handleSelectPreset = (presetId: EqPresetId) => {
    activeEqPresetRef.current = presetId;
    if (onChangeEqPreset) {
      onChangeEqPreset(presetId);
    } else {
      setLocalEqPreset(presetId);
      try {
        window.localStorage.setItem(EQ_PRESET_STORAGE_KEY, presetId);
      } catch {
        // ignore
      }
    }
  };

  // Close style dropdown on outside pointer click or Escape key
  useEffect(() => {
    if (!isMenuOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (menuWrapperRef.current && !menuWrapperRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  const handleSelectStyle = (nextStyle: EqualizerStyle) => {
    eqStyleRef.current = nextStyle;
    setEqStyle(nextStyle);
    setIsMenuOpen(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextStyle);
      window.dispatchEvent(new CustomEvent('mm-eq-style-changed', { detail: nextStyle }));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const handleStyleSync = (e: Event) => {
      const next = (e as CustomEvent<EqualizerStyle>).detail;
      if (next === 'bars' || next === 'wave' || next === 'circular') {
        eqStyleRef.current = next;
        setEqStyle(next);
      }
    };
    window.addEventListener('mm-eq-style-changed', handleStyleSync);
    return () => window.removeEventListener('mm-eq-style-changed', handleStyleSync);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = container.clientWidth || 320;
    let height = container.clientHeight || 56;

    const syncSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(120, container.clientWidth || 320);
      height = Math.max(48, container.clientHeight || 56);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncSize();
    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(container);

    const freqBuffer = new Uint8Array(64);
    const bandValues = new Float32Array(RADIAL_COUNT).fill(0.08);
    const peakValues = new Float32Array(BAR_COUNT).fill(0.1);
    const peakHoldFrames = new Int16Array(BAR_COUNT).fill(0);

    // Beat detector state for live HTML5 Web Audio BPM tracking
    const recentBeatTimes: number[] = [];
    let rollingBassAvg = 0.25;
    let lastBeatTimestamp = 0;
    let lastBpmUiSync = 0;

    // Continuous playback clock interpolated at 60fps for smooth tempo sync
    let synthClock = currentTimeRef.current;
    let lastFrameMs = performance.now();
    let spinAngle = 0;
    let rafId = 0;

    let themeAccent = '#1DB954';
    let themeAccentLight = '#6EE7B7';
    let themeAccentRgb = '29, 185, 84';
    const syncThemeColors = () => {
      if (typeof document === 'undefined') return;
      const styles = getComputedStyle(document.documentElement);
      const acc = styles.getPropertyValue('--mm-accent').trim();
      const accHover = styles.getPropertyValue('--mm-accent-hover').trim();
      const accRgb = styles.getPropertyValue('--mm-accent-rgb').trim();
      if (acc) themeAccent = acc;
      if (accHover) themeAccentLight = accHover;
      if (accRgb) themeAccentRgb = accRgb;
    };
    syncThemeColors();
    window.addEventListener('mm-theme-changed', syncThemeColors);

    const renderFrame = (nowMs: number) => {
      const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      const playing = isPlayingRef.current;
      const profile = tempoProfileRef.current;
      const activeStyle = eqStyleRef.current;

      if (playing) {
        synthClock += dt;
        const drift = currentTimeRef.current - synthClock;
        if (Math.abs(drift) > 0.75) {
          synthClock = currentTimeRef.current;
        }
        if (!prefersReducedMotion) {
          spinAngle += dt * (profile.bpm / 120) * 0.45;
        }
      } else {
        synthClock = currentTimeRef.current;
      }

      const hasRealFft = playing && getFrequencyDataRef.current(freqBuffer);
      let frameBassEnergy = 0;

      const eqConfig = getEqPresetConfig(activeEqPresetRef.current);
      const getBandEqMult = (norm: number): number => {
        if (norm < 0.28) return eqConfig.bassMult;
        if (norm < 0.65) return eqConfig.midMult;
        return eqConfig.trebleMult;
      };

      if (hasRealFft) {
        for (let i = 0; i < RADIAL_COUNT; i++) {
          const norm = i / (RADIAL_COUNT - 1);
          const binFloat = Math.pow(norm, 1.35) * (freqBuffer.length * 0.72);
          const binIdx = Math.min(freqBuffer.length - 1, Math.floor(binFloat));
          const nextIdx = Math.min(freqBuffer.length - 1, binIdx + 1);
          const frac = binFloat - binIdx;
          const rawVal = (freqBuffer[binIdx] * (1 - frac) + freqBuffer[nextIdx] * frac) / 255;

          const curveBoost = (0.85 + norm * 0.35) * getBandEqMult(norm);
          const target = Math.min(1, Math.max(0.06, Math.pow(rawVal * curveBoost, 0.92)));
          const smoothing = prefersReducedMotion ? 0.14 : target > bandValues[i] ? 0.45 : 0.2;
          bandValues[i] += (target - bandValues[i]) * smoothing;

          if (i < 8) frameBassEnergy += bandValues[i];
        }
        frameBassEnergy /= 8;

        // Real-time onset detection -> live BPM estimation
        rollingBassAvg = rollingBassAvg * 0.92 + frameBassEnergy * 0.08;
        if (
          frameBassEnergy > Math.max(0.36, rollingBassAvg * 1.24) &&
          nowMs - lastBeatTimestamp > 290
        ) {
          if (lastBeatTimestamp > 0) {
            const ibiMs = nowMs - lastBeatTimestamp;
            if (ibiMs >= 300 && ibiMs <= 1150) {
              recentBeatTimes.push(ibiMs);
              if (recentBeatTimes.length > 8) recentBeatTimes.shift();

              if (recentBeatTimes.length >= 3 && nowMs - lastBpmUiSync > 1200) {
                const sorted = [...recentBeatTimes].sort((a, b) => a - b);
                const medianIbi = sorted[Math.floor(sorted.length / 2)];
                let estimated = Math.round(60000 / medianIbi);
                while (estimated < 72) estimated *= 2;
                while (estimated > 176) estimated = Math.round(estimated / 2);
                setLiveBpm(estimated);
                lastBpmUiSync = nowMs;
              }
            }
          }
          lastBeatTimestamp = nowMs;
        }
      } else if (playing) {
        const beatsPerSec = profile.bpm / 60;
        const beatPos = synthClock * beatsPerSec;
        const beatFrac = beatPos % 1;
        const barStep = Math.floor(beatPos) % profile.beatsPerBar;

        const isKickBeat = barStep === 0 || (profile.beatsPerBar === 4 && barStep === 2);
        const kickEnv = Math.exp(-beatFrac * (isKickBeat ? 5.2 : 7.5)) * (isKickBeat ? 1 : 0.55);

        const isSnareBeat = profile.beatsPerBar === 4 ? barStep === 1 || barStep === 3 : barStep === 1;
        const snareEnv = isSnareBeat ? Math.exp(-beatFrac * 6.8) : 0.18 * Math.exp(-beatFrac * 9);

        const eighthFrac = (beatPos * 2) % 1;
        const hatEnv = Math.exp(-eighthFrac * 9.5) * 0.72;
        const sectionSwell =
          0.76 + 0.24 * Math.sin((beatPos / (profile.beatsPerBar * 4)) * Math.PI * 2);

        for (let i = 0; i < RADIAL_COUNT; i++) {
          const norm = i / (RADIAL_COUNT - 1);
          const waveRipple =
            0.5 +
            0.5 *
              Math.sin(beatPos * Math.PI * (1.25 + (i % 5) * 0.15) + i * 0.36 + synthClock * 0.9);

          let bandTarget = 0.12;
          if (norm < 0.25) {
            bandTarget =
              (0.18 + kickEnv * 0.72 * profile.bassWeight + waveRipple * 0.12) *
              sectionSwell *
              eqConfig.bassMult;
          } else if (norm < 0.65) {
            const midCurve = Math.sin(((norm - 0.25) / 0.4) * Math.PI);
            bandTarget =
              (0.16 + snareEnv * 0.52 + kickEnv * 0.2 + waveRipple * (0.26 + midCurve * 0.2)) *
              sectionSwell *
              eqConfig.midMult;
          } else {
            bandTarget =
              (0.1 + hatEnv * 0.6 * profile.trebleWeight + waveRipple * 0.2) *
              sectionSwell *
              eqConfig.trebleMult;
          }

          const clamped = Math.min(0.98, Math.max(0.08, bandTarget));
          const smoothing = prefersReducedMotion ? 0.12 : clamped > bandValues[i] ? 0.36 : 0.16;
          bandValues[i] += (clamped - bandValues[i]) * smoothing;
          if (i < 8) frameBassEnergy += bandValues[i];
        }
        frameBassEnergy /= 8;
      } else {
        for (let i = 0; i < RADIAL_COUNT; i++) {
          const norm = i / (RADIAL_COUNT - 1);
          const idleShape = Math.min(0.42, (0.09 + 0.035 * Math.sin(i * 0.4)) * getBandEqMult(norm));
          bandValues[i] += (idleShape - bandValues[i]) * 0.14;
        }
        frameBassEnergy = 0.08;
      }

      // Sync ambient radial glow opacity & subtle scale to bass pulse (compositor-only)
      if (ambientGlowRef?.current) {
        if (prefersReducedMotion || !playing) {
          ambientGlowRef.current.style.opacity = '0.68';
          ambientGlowRef.current.style.transform = 'scale(1)';
        } else {
          const pulseOpacity = Math.min(1, 0.58 + frameBassEnergy * 0.45);
          const pulseScale = 1 + frameBassEnergy * 0.055;
          ambientGlowRef.current.style.opacity = pulseOpacity.toFixed(3);
          ambientGlowRef.current.style.transform = `scale(${pulseScale.toFixed(4)})`;
        }
      }

      ctx.clearRect(0, 0, width, height);

      if (activeStyle === 'circular') {
        // Radial Circular Spectrum
        const cx = width / 2;
        const cy = height / 2;
        const maxRadius = Math.min(width, height) * 0.46;
        const baseRadius = maxRadius * (0.52 + frameBassEnergy * 0.07);
        const maxSpike = Math.max(8, maxRadius - baseRadius);

        // Subtle inner beat ring
        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius - 2, 0, Math.PI * 2);
        ctx.strokeStyle = playing ? `rgba(${themeAccentRgb}, 0.45)` : 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Inner center pulse dot/ring
        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius * 0.36, 0, Math.PI * 2);
        ctx.fillStyle = playing
          ? `rgba(${themeAccentRgb}, ${(0.12 + frameBassEnergy * 0.22).toFixed(3)})`
          : 'rgba(255, 255, 255, 0.05)';
        ctx.fill();

        const barLineWidth = Math.max(2, Math.min(3.4, (2 * Math.PI * baseRadius) / (RADIAL_COUNT * 1.9)));
        ctx.lineCap = 'round';

        for (let i = 0; i < RADIAL_COUNT; i++) {
          // Mirror half-spectrum symmetrically around the circle for balanced aesthetics
          const mirrorIdx =
            i < RADIAL_COUNT / 2
              ? i * 2
              : (RADIAL_COUNT - 1 - i) * 2;
          const val = bandValues[Math.min(RADIAL_COUNT - 1, mirrorIdx)];
          const angle = (i / RADIAL_COUNT) * Math.PI * 2 - Math.PI / 2 + spinAngle;

          const spikeLen = Math.max(3, val * maxSpike);
          const x1 = cx + Math.cos(angle) * baseRadius;
          const y1 = cy + Math.sin(angle) * baseRadius;
          const x2 = cx + Math.cos(angle) * (baseRadius + spikeLen);
          const y2 = cy + Math.sin(angle) * (baseRadius + spikeLen);

          const grad = ctx.createLinearGradient(x1, y1, x2, y2);
          if (playing) {
            grad.addColorStop(0, `rgba(${themeAccentRgb}, 0.72)`);
            grad.addColorStop(0.65, themeAccent);
            grad.addColorStop(1, themeAccentLight);
          } else {
            grad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
            grad.addColorStop(1, 'rgba(255, 255, 255, 0.32)');
          }

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = grad;
          ctx.lineWidth = barLineWidth;
          ctx.stroke();
        }
      } else if (activeStyle === 'wave') {
        // Continuous Smooth Waveform Ribbon ("Dalğalı")
        const midY = height / 2;
        const pointCount = BAR_COUNT;
        const stepX = width / (pointCount - 1);
        const phase = playing ? synthClock * (profile.bpm / 60) * Math.PI : 0;

        const upperPoints: Array<{ x: number; y: number }> = [];
        const lowerPoints: Array<{ x: number; y: number }> = [];

        for (let i = 0; i < pointCount; i++) {
          const bandIdx = Math.min(RADIAL_COUNT - 1, Math.floor((i / (pointCount - 1)) * (RADIAL_COUNT - 1)));
          const val = bandValues[bandIdx];
          // Edge taper so ends settle smoothly into the baseline
          const edgeEnvelope = Math.sin((i / (pointCount - 1)) * Math.PI);
          const harmonic = playing
            ? Math.sin(phase + i * 0.48) * 0.22 + Math.cos(phase * 0.5 - i * 0.25) * 0.14
            : 0;
          const amp = (0.14 + val * 0.86) * (0.28 + 0.72 * edgeEnvelope) * (height * 0.43);
          const waveOffset = harmonic * amp * 0.45;

          const x = i * stepX;
          upperPoints.push({ x, y: midY - amp + waveOffset });
          lowerPoints.push({ x, y: midY + amp * 0.78 + waveOffset * 0.5 });
        }

        // Filled translucent wave body
        const areaGrad = ctx.createLinearGradient(0, 0, 0, height);
        if (playing) {
          areaGrad.addColorStop(0, `rgba(${themeAccentRgb}, 0.30)`);
          areaGrad.addColorStop(0.5, `rgba(${themeAccentRgb}, 0.20)`);
          areaGrad.addColorStop(1, `rgba(${themeAccentRgb}, 0.04)`);
        } else {
          areaGrad.addColorStop(0, 'rgba(255, 255, 255, 0.10)');
          areaGrad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
        }

        ctx.beginPath();
        ctx.moveTo(upperPoints[0].x, upperPoints[0].y);
        for (let i = 1; i < upperPoints.length; i++) {
          const prev = upperPoints[i - 1];
          const curr = upperPoints[i];
          const cx = (prev.x + curr.x) / 2;
          const cy = (prev.y + curr.y) / 2;
          ctx.quadraticCurveTo(prev.x, prev.y, cx, cy);
        }
        ctx.lineTo(upperPoints[upperPoints.length - 1].x, upperPoints[upperPoints.length - 1].y);

        for (let i = lowerPoints.length - 1; i >= 1; i--) {
          const curr = lowerPoints[i];
          const prev = lowerPoints[i - 1];
          const cx = (curr.x + prev.x) / 2;
          const cy = (curr.y + prev.y) / 2;
          ctx.quadraticCurveTo(curr.x, curr.y, cx, cy);
        }
        ctx.lineTo(lowerPoints[0].x, lowerPoints[0].y);
        ctx.closePath();
        ctx.fillStyle = areaGrad;
        ctx.fill();

        // Crisp primary upper wave stroke
        const strokeGrad = ctx.createLinearGradient(0, 0, width, 0);
        if (playing) {
          strokeGrad.addColorStop(0, themeAccent);
          strokeGrad.addColorStop(0.5, themeAccentLight);
          strokeGrad.addColorStop(1, themeAccent);
        } else {
          strokeGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
          strokeGrad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
          strokeGrad.addColorStop(1, 'rgba(255,255,255,0.22)');
        }

        ctx.beginPath();
        ctx.moveTo(upperPoints[0].x, upperPoints[0].y);
        for (let i = 1; i < upperPoints.length; i++) {
          const prev = upperPoints[i - 1];
          const curr = upperPoints[i];
          const cx = (prev.x + curr.x) / 2;
          const cy = (prev.y + curr.y) / 2;
          ctx.quadraticCurveTo(prev.x, prev.y, cx, cy);
        }
        ctx.lineTo(upperPoints[upperPoints.length - 1].x, upperPoints[upperPoints.length - 1].y);
        ctx.strokeStyle = strokeGrad;
        ctx.lineWidth = 2.25;
        ctx.stroke();

        // Subtle secondary lower contour line
        ctx.beginPath();
        ctx.moveTo(lowerPoints[0].x, lowerPoints[0].y);
        for (let i = 1; i < lowerPoints.length; i++) {
          const prev = lowerPoints[i - 1];
          const curr = lowerPoints[i];
          const cx = (prev.x + curr.x) / 2;
          const cy = (prev.y + curr.y) / 2;
          ctx.quadraticCurveTo(prev.x, prev.y, cx, cy);
        }
        ctx.lineTo(lowerPoints[lowerPoints.length - 1].x, lowerPoints[lowerPoints.length - 1].y);
        ctx.strokeStyle = playing ? `rgba(${themeAccentRgb}, 0.45)` : 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      } else {
        // Classic Columnar Bars ("Sütunlu")
        const gap = Math.max(2, Math.floor(width / (BAR_COUNT * 3.1)));
        const totalGap = gap * (BAR_COUNT - 1);
        const barWidth = Math.max(2, (width - totalGap) / BAR_COUNT);
        const radius = Math.min(3, barWidth / 2);

        for (let i = 0; i < BAR_COUNT; i++) {
          const bandIdx = Math.min(RADIAL_COUNT - 1, Math.floor((i / (BAR_COUNT - 1)) * (RADIAL_COUNT - 1)));
          const val = bandValues[bandIdx];

          if (val > peakValues[i]) {
            peakValues[i] = val;
            peakHoldFrames[i] = 10;
          } else if (peakHoldFrames[i] > 0) {
            peakHoldFrames[i] -= 1;
          } else {
            peakValues[i] = Math.max(val, peakValues[i] - 0.014);
          }

          const x = i * (barWidth + gap);
          const barH = Math.max(3, val * (height - 6));
          const y = height - barH;

          const grad = ctx.createLinearGradient(0, height, 0, y);
          if (playing) {
            grad.addColorStop(0, `rgba(${themeAccentRgb}, 0.55)`);
            grad.addColorStop(0.6, themeAccent);
            grad.addColorStop(1, themeAccentLight);
          } else {
            grad.addColorStop(0, 'rgba(255,255,255,0.12)');
            grad.addColorStop(1, 'rgba(255,255,255,0.28)');
          }

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barH, [radius, radius, 1, 1]);
          ctx.fill();

          if (playing) {
            const peakY = Math.max(0, height - peakValues[i] * (height - 6) - 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.fillRect(x, peakY, barWidth, 1.5);
          }
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('mm-theme-changed', syncThemeColors);
      resizeObserver.disconnect();
    };
  }, [track.id, ambientGlowRef]);

  const activeOption =
    STYLE_OPTIONS.find((opt) => opt.id === eqStyle) || STYLE_OPTIONS[0];
  const ActiveIcon = activeOption.Icon;

  return (
    <section aria-label="Canlı musiqi ekvayzeri" className="w-full space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-[#B3B3B3] min-w-0">
          <span className="font-medium text-white/90 truncate">Canlı Ekvayzer</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-nums tabular-nums text-[#1DB954] font-semibold">
            {liveBpm} BPM
          </span>
        </div>

        {/* Style Selector Menu */}
        <div ref={menuWrapperRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            aria-label="Ekvayzer üslubunu seç"
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 -mr-1 rounded-lg text-xs font-medium transition whitespace-nowrap shrink-0 cursor-pointer ${
              isMenuOpen
                ? 'bg-[#242424] text-white'
                : 'text-[#B3B3B3] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <ActiveIcon size={14} className="text-[#1DB954]" />
            <span>{activeOption.label}</span>
            <ChevronDown
              size={14}
              className={`transition-transform duration-150 ${isMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {isMenuOpen && (
            <div
              role="menu"
              aria-label="Ekvayzer üslubları"
              className="absolute right-0 bottom-full mb-1.5 w-52 rounded-xl bg-[#181818] border border-white/10 shadow-[0_16px_40px_rgba(0,0,0,0.8)] p-1.5 z-30"
            >
              {STYLE_OPTIONS.map((option) => {
                const Icon = option.Icon;
                const isSelected = option.id === eqStyle;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    onClick={() => handleSelectStyle(option.id)}
                    className={`w-full flex items-center gap-2.5 min-h-[44px] px-2.5 py-1.5 rounded-lg text-left transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#242424] text-white'
                        : 'text-[#B3B3B3] hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <Icon
                      size={16}
                      className={isSelected ? 'text-[#1DB954] shrink-0' : 'text-[#8C8C8C] shrink-0'}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold truncate">{option.label}</span>
                      <span className="block text-[11px] text-[#8C8C8C] truncate">
                        {option.description}
                      </span>
                    </div>
                    {isSelected && <Check size={15} className="text-[#1DB954] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        className={`w-full relative transition-[height] duration-200 ${
          eqStyle === 'circular' ? 'h-24 sm:h-28' : 'h-12 sm:h-14'
        }`}
      >
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>

      {/* Audio Equalizer Presets ("Bass Boost", "Treble", "Vocal", etc.) */}
      <div className="pt-1 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#8E8E8E]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#B3B3B3]">
            <SlidersHorizontal size={12} className="text-[#1DB954]" />
            <span>Səs Ekvayzeri</span>
          </span>
          <span className="font-mono-nums tabular-nums text-[10px] text-[#9A9A9A]">
            {(() => {
              const cfg = getEqPresetConfig(activeEqPreset);
              return `Bas ${cfg.lowDb >= 0 ? '+' : ''}${cfg.lowDb}dB · Orta ${
                cfg.midDb >= 0 ? '+' : ''
              }${cfg.midDb}dB · Zərif ${cfg.highDb >= 0 ? '+' : ''}${cfg.highDb}dB`;
            })()}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Ekvayzer səs rejimi"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          {EQ_PRESETS.map((preset) => {
            const isSelected = preset.id === activeEqPreset;
            return (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelectPreset(preset.id)}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition cursor-pointer border ${
                  isSelected
                    ? 'bg-[#1DB954]/18 border-[#1DB954]/60 text-[#1DB954]'
                    : 'bg-[#1C1C1C] border-white/[0.07] text-[#B3B3B3] hover:text-white hover:bg-[#242424]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
