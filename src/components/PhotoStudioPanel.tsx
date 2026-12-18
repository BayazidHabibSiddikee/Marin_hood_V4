import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Lightbulb,
  Palette,
  RotateCcw,
  Sliders,
  Sun,
  Trash2,
  Video,
  VideoOff,
} from 'lucide-react';
import type {
  CameraPresetId,
  CapturedPhoto,
  LightingMoodPresetId,
  PhotoFilterId,
  PhotoGradeSettings,
  SceneLightingSettings,
} from '../types/desktop';
import {
  buildCssFilterString,
  captureGradedImageFromSource,
  PHOTO_FILTER_PRESETS,
  type GradeOverrides,
} from '../utils/photoFilters';
import {
  LIGHTING_MOOD_PRESETS,
  NEON_COLOR_SWATCHES,
  SPOTLIGHT_COLOR_SWATCHES,
} from '../utils/sceneLighting';

interface PhotoStudioPanelProps {
  activeCamera: CameraPresetId;
  onSelectCamera: (preset: CameraPresetId) => void;
  activeFilterId: PhotoFilterId;
  onSelectFilter: (id: PhotoFilterId) => void;
  intensity: number;
  onChangeIntensity: (value: number) => void;
  overrides: GradeOverrides;
  onChangeOverride: (key: keyof GradeOverrides, value: number) => void;
  onResetGrade: () => void;
  effectiveGrade: PhotoGradeSettings;
  capturedPhotos: CapturedPhoto[];
  onCapture3dPhoto: () => void;
  onSaveWebcamPhoto: (dataUrl: string) => void;
  onDeletePhoto: (id: string) => void;
  sceneLighting: SceneLightingSettings;
  onChangeSceneLighting: (next: SceneLightingSettings) => void;
  onResetSceneLighting: () => void;
}

const CAMERA_ANGLES: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'desktop', label: 'Desk' },
  { id: 'marin', label: 'Marin' },
  { id: 'portrait', label: 'Portrait' },
  { id: 'tv_lounge', label: 'TV Lounge' },
  { id: 'wallpaper', label: 'Wide' },
  { id: 'overhead', label: 'Top View' },
];

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num) || full.length !== 6) {
    return { r: 255, g: 245, b: 235 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export const PhotoStudioPanel: React.FC<PhotoStudioPanelProps> = ({
  activeCamera,
  onSelectCamera,
  activeFilterId,
  onSelectFilter,
  intensity,
  onChangeIntensity,
  overrides,
  onChangeOverride,
  onResetGrade,
  effectiveGrade,
  capturedPhotos,
  onCapture3dPhoto,
  onSaveWebcamPhoto,
  onDeletePhoto,
  sceneLighting,
  onChangeSceneLighting,
  onResetSceneLighting,
}) => {
  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [selectedPreview, setSelectedPreview] = useState<CapturedPhoto | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setWebcamActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const toggleWebcam = async () => {
    if (webcamActive) {
      stopWebcam();
      return;
    }
    setWebcamError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setWebcamError('Camera feed is unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 960 }, height: { ideal: 540 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      setWebcamActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch (err) {
      setWebcamError(
        err instanceof Error ? err.message : 'Camera permission was declined.'
      );
      setWebcamActive(false);
    }
  };

  const handleCaptureWebcam = () => {
    const v = videoRef.current;
    if (!v || v.videoWidth < 2 || v.videoHeight < 2) return;
    const dataUrl = captureGradedImageFromSource(
      v,
      v.videoWidth,
      v.videoHeight,
      effectiveGrade,
      1080
    );
    if (dataUrl) {
      onSaveWebcamPhoto(dataUrl);
    }
  };

  const cssFilter = buildCssFilterString(effectiveGrade);
  const preset = PHOTO_FILTER_PRESETS[activeFilterId] ?? PHOTO_FILTER_PRESETS.natural;

  return (
    <div className="desktop-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
      {/* Live Camera Feed & Shutter Bar */}
      <div className="rounded-xl border border-white/10 bg-[#121622] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-white">
              Live Camera Feed & Snapshot
            </div>
            <div className="text-[11px] text-slate-400">
              Active grade: {preset.label} · {Math.round(intensity * 100)}%
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void toggleWebcam()}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                webcamActive
                  ? 'bg-emerald-600 text-white'
                  : 'border border-white/12 bg-white/5 text-slate-200 hover:bg-white/12'
              }`}
            >
              {webcamActive ? (
                <>
                  <Video className="h-3.5 w-3.5" />
                  <span>Webcam On</span>
                </>
              ) : (
                <>
                  <VideoOff className="h-3.5 w-3.5" />
                  <span>Live Webcam</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onCapture3dPhoto}
              className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Snap 3D Feed</span>
            </button>
          </div>
        </div>

        {webcamError && (
          <p className="mt-2 text-[11px] text-amber-300">{webcamError}</p>
        )}

        {webcamActive && (
          <div className="mt-3 space-y-2">
            <div className="relative overflow-hidden rounded-lg border border-white/12 bg-black aspect-video">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
                style={{ filter: cssFilter }}
              />
              {effectiveGrade.vignette > 0.01 && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `radial-gradient(circle, transparent 48%, rgba(0,0,0,${(
                      effectiveGrade.vignette *
                      effectiveGrade.intensity *
                      0.78
                    ).toFixed(2)}) 100%)`,
                  }}
                />
              )}
            </div>
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleCaptureWebcam}
                className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Capture Webcam Photo</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Spring-Physics Camera Angles */}
      <div>
        <div className="mb-2 text-xs font-medium text-slate-300">
          Camera Angles (Spring-Damped Transitions)
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {CAMERA_ANGLES.map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => onSelectCamera(cam.id)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeCamera === cam.id
                  ? 'border-cyan-400 bg-cyan-500/20 text-white'
                  : 'border-white/8 bg-[#121622] text-slate-300 hover:border-white/20 hover:text-white'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic Room & Studio Lighting Panel */}
      <div className="space-y-3 rounded-xl border border-amber-400/20 bg-[#121622] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
            <span>Dynamic Room Lighting</span>
          </div>
          <button
            type="button"
            onClick={onResetSceneLighting}
            className="flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>

        {/* Lighting Mood Presets */}
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(LIGHTING_MOOD_PRESETS) as LightingMoodPresetId[]).map((mid) => {
            const mood = LIGHTING_MOOD_PRESETS[mid];
            return (
              <button
                key={mid}
                type="button"
                onClick={() => onChangeSceneLighting({ ...mood.settings })}
                title={mood.subtitle}
                className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0d111b] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-amber-400/50 hover:text-white whitespace-nowrap"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: mood.swatch }}
                />
                <span>{mood.label}</span>
              </button>
            );
          })}
        </div>

        {/* Ambient, Neon Glow & Spotlight Sliders */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-[112px_1fr_42px] items-center gap-2">
            <span className="flex items-center gap-1 text-[11px] text-slate-300">
              <Sun className="h-3 w-3 text-amber-300 shrink-0" />
              <span>Ambient Light</span>
            </span>
            <input
              type="range"
              min={0}
              max={2.2}
              step={0.05}
              value={sceneLighting.ambientIntensity}
              onChange={(e) =>
                onChangeSceneLighting({
                  ...sceneLighting,
                  ambientIntensity: Number(e.target.value),
                })
              }
              className="h-1.5 w-full accent-amber-400"
            />
            <span className="text-right font-mono text-[11px] text-slate-400 tabular-nums">
              {Math.round(sceneLighting.ambientIntensity * 100)}%
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="grid grid-cols-[112px_1fr_42px] items-center gap-2">
              <span className="text-[11px] text-slate-300">Neon Glow</span>
              <input
                type="range"
                min={0}
                max={2.5}
                step={0.05}
                value={sceneLighting.neonGlow}
                onChange={(e) =>
                  onChangeSceneLighting({
                    ...sceneLighting,
                    neonGlow: Number(e.target.value),
                  })
                }
                className="h-1.5 w-full accent-rose-400"
              />
              <span className="text-right font-mono text-[11px] text-slate-400 tabular-nums">
                {Math.round(sceneLighting.neonGlow * 100)}%
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 pl-[116px]">
              <span className="text-[10px] text-slate-400">Neon Tint</span>
              <div className="flex items-center gap-1.5">
                {NEON_COLOR_SWATCHES.map((sw) => {
                  const active = sceneLighting.neonColor === sw.value;
                  return (
                    <button
                      key={sw.label}
                      type="button"
                      title={sw.label}
                      onClick={() =>
                        onChangeSceneLighting({
                          ...sceneLighting,
                          neonColor: sw.value,
                        })
                      }
                      className={`h-4 w-4 rounded-full border transition-transform ${
                        active ? 'scale-115 border-white' : 'border-white/25 hover:scale-110'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                      aria-label={sw.label}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-[112px_1fr_42px] items-center gap-2">
              <span className="text-[11px] text-slate-300">Spotlight</span>
              <input
                type="range"
                min={0}
                max={3.0}
                step={0.05}
                value={sceneLighting.spotlightIntensity}
                onChange={(e) =>
                  onChangeSceneLighting({
                    ...sceneLighting,
                    spotlightIntensity: Number(e.target.value),
                  })
                }
                className="h-1.5 w-full accent-cyan-400"
              />
              <span className="text-right font-mono text-[11px] text-slate-400 tabular-nums">
                {Math.round(sceneLighting.spotlightIntensity * 100)}%
              </span>
            </div>

            {(() => {
              const rgb = hexToRgb(sceneLighting.spotlightColor || '#fff5eb');
              const normalizedHex = rgbToHex(rgb.r, rgb.g, rgb.b);
              return (
                <div className="space-y-2 rounded-lg border border-white/8 bg-[#0c101a] p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[10px] font-medium text-slate-300">
                      <Palette className="h-3 w-3 text-cyan-300" />
                      <span>Spot RGB Color</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      {SPOTLIGHT_COLOR_SWATCHES.map((sw) => {
                        const active =
                          normalizedHex.toLowerCase() === sw.value.toLowerCase();
                        return (
                          <button
                            key={sw.label}
                            type="button"
                            title={sw.label}
                            onClick={() =>
                              onChangeSceneLighting({
                                ...sceneLighting,
                                spotlightColor: sw.value,
                              })
                            }
                            className={`h-4 w-4 rounded-full border transition-transform ${
                              active
                                ? 'scale-115 border-white'
                                : 'border-white/25 hover:scale-110'
                            }`}
                            style={{ backgroundColor: sw.value }}
                            aria-label={sw.label}
                          />
                        );
                      })}
                      <label
                        className="ml-1 flex cursor-pointer items-center gap-1.5 rounded-md border border-white/15 bg-[#141926] px-1.5 py-0.5 hover:border-cyan-400/60"
                        title="Open custom RGB color picker"
                      >
                        <input
                          type="color"
                          value={normalizedHex}
                          onChange={(e) =>
                            onChangeSceneLighting({
                              ...sceneLighting,
                              spotlightColor: e.target.value,
                            })
                          }
                          aria-label="Spotlight RGB color picker"
                          className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[10px] uppercase text-slate-200 tabular-nums">
                          {normalizedHex}
                        </span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { key: 'r', label: 'R', value: rgb.r, accent: 'accent-rose-400', text: 'text-rose-300' },
                        { key: 'g', label: 'G', value: rgb.g, accent: 'accent-emerald-400', text: 'text-emerald-300' },
                        { key: 'b', label: 'B', value: rgb.b, accent: 'accent-sky-400', text: 'text-sky-300' },
                      ] as const
                    ).map((ch) => (
                      <label key={ch.key} className="flex items-center gap-1.5">
                        <span className={`w-3 font-mono text-[10px] font-semibold ${ch.text}`}>
                          {ch.label}
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={255}
                          step={1}
                          value={ch.value}
                          aria-label={`Spotlight ${ch.label} channel`}
                          onChange={(e) => {
                            const nextVal = Number(e.target.value);
                            const nextHex = rgbToHex(
                              ch.key === 'r' ? nextVal : rgb.r,
                              ch.key === 'g' ? nextVal : rgb.g,
                              ch.key === 'b' ? nextVal : rgb.b
                            );
                            onChangeSceneLighting({
                              ...sceneLighting,
                              spotlightColor: nextHex,
                            });
                          }}
                          className={`h-1.5 w-full ${ch.accent}`}
                        />
                        <span className="w-6 text-right font-mono text-[10px] text-slate-400 tabular-nums">
                          {ch.value}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      {/* 10 Photo Filters & Color Grading Presets */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-300">
            Color Grading & Filter Presets
          </span>
          <button
            type="button"
            onClick={onResetGrade}
            className="flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(PHOTO_FILTER_PRESETS) as PhotoFilterId[]).map((fid) => {
            const p = PHOTO_FILTER_PRESETS[fid];
            const active = activeFilterId === fid;
            return (
              <button
                key={fid}
                type="button"
                onClick={() => onSelectFilter(fid)}
                className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                  active
                    ? 'border-cyan-400 bg-cyan-500/16 text-white'
                    : 'border-white/8 bg-[#121622] text-slate-300 hover:border-white/20'
                }`}
              >
                <div className="mt-0.5 flex h-4 w-5 shrink-0 overflow-hidden rounded border border-white/20">
                  <span className="flex-1" style={{ backgroundColor: p.swatchColors[0] }} />
                  <span className="flex-1" style={{ backgroundColor: p.swatchColors[1] }} />
                  <span className="flex-1" style={{ backgroundColor: p.swatchColors[2] }} />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold">{p.label}</div>
                  <div className="mt-0.5 truncate text-[10px] text-slate-400">
                    {p.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Fine-Tuning Color Sliders */}
      <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#121622] p-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
          <Sliders className="h-3.5 w-3.5 text-cyan-400" />
          <span>Fine-Tune Grade</span>
        </div>

        {(
          [
            {
              label: 'Filter Strength',
              value: intensity,
              min: 0,
              max: 1,
              step: 0.02,
              display: `${Math.round(intensity * 100)}%`,
              onChange: onChangeIntensity,
            },
            {
              label: 'Exposure',
              value: overrides.exposure ?? effectiveGrade.exposure,
              min: -0.45,
              max: 0.45,
              step: 0.02,
              display: (overrides.exposure ?? effectiveGrade.exposure).toFixed(2),
              onChange: (v: number) => onChangeOverride('exposure', v),
            },
            {
              label: 'Contrast',
              value: overrides.contrast ?? effectiveGrade.contrast,
              min: 0.65,
              max: 1.55,
              step: 0.02,
              display: `${Math.round((overrides.contrast ?? effectiveGrade.contrast) * 100)}%`,
              onChange: (v: number) => onChangeOverride('contrast', v),
            },
            {
              label: 'Saturation',
              value: overrides.saturation ?? effectiveGrade.saturation,
              min: 0,
              max: 1.75,
              step: 0.02,
              display: `${Math.round((overrides.saturation ?? effectiveGrade.saturation) * 100)}%`,
              onChange: (v: number) => onChangeOverride('saturation', v),
            },
            {
              label: 'Warmth / Temp',
              value: overrides.temperature ?? effectiveGrade.temperature,
              min: -0.8,
              max: 0.8,
              step: 0.02,
              display: (overrides.temperature ?? effectiveGrade.temperature).toFixed(2),
              onChange: (v: number) => onChangeOverride('temperature', v),
            },
            {
              label: 'Vignette',
              value: overrides.vignette ?? effectiveGrade.vignette,
              min: 0,
              max: 0.9,
              step: 0.02,
              display: `${Math.round((overrides.vignette ?? effectiveGrade.vignette) * 100)}%`,
              onChange: (v: number) => onChangeOverride('vignette', v),
            },
            {
              label: 'Film Grain',
              value: overrides.grain ?? effectiveGrade.grain,
              min: 0,
              max: 0.3,
              step: 0.01,
              display: `${Math.round((overrides.grain ?? effectiveGrade.grain) * 100)}%`,
              onChange: (v: number) => onChangeOverride('grain', v),
            },
            {
              label: 'Matte Fade',
              value: overrides.fade ?? effectiveGrade.fade,
              min: 0,
              max: 0.35,
              step: 0.01,
              display: `${Math.round((overrides.fade ?? effectiveGrade.fade) * 100)}%`,
              onChange: (v: number) => onChangeOverride('fade', v),
            },
          ] as const
        ).map((ctrl) => (
          <div key={ctrl.label} className="grid grid-cols-[100px_1fr_42px] items-center gap-2">
            <span className="text-[11px] text-slate-300">{ctrl.label}</span>
            <input
              type="range"
              min={ctrl.min}
              max={ctrl.max}
              step={ctrl.step}
              value={ctrl.value}
              onChange={(e) => ctrl.onChange(Number(e.target.value))}
              className="h-1.5 w-full accent-cyan-400"
            />
            <span className="text-right font-mono text-[11px] text-slate-400 tabular-nums">
              {ctrl.display}
            </span>
          </div>
        ))}
      </div>

      {/* Selected Photo Lightbox Preview */}
      {selectedPreview && (
        <div className="rounded-xl border border-cyan-500/40 bg-[#0b0e17] p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-200">
            <span>
              {selectedPreview.presetLabel} · {selectedPreview.cameraPreset}
            </span>
            <button
              type="button"
              onClick={() => setSelectedPreview(null)}
              className="text-[11px] text-slate-400 hover:text-white"
            >
              Close Preview
            </button>
          </div>
          <img
            src={selectedPreview.dataUrl}
            alt={`Marin ${selectedPreview.presetLabel}`}
            className="w-full rounded-lg border border-white/10 object-cover"
          />
        </div>
      )}

      {/* Captured Screenshots Gallery */}
      <div>
        <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-300">
          <span>Captured Screenshots ({capturedPhotos.length})</span>
        </div>
        {capturedPhotos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/12 bg-[#10141f] p-4 text-center text-xs text-slate-400">
            Pick a filter and click Snap 3D Feed or Capture Webcam Photo to save graded screenshots.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {capturedPhotos.map((shot) => (
              <div
                key={shot.id}
                className="overflow-hidden rounded-xl border border-white/10 bg-[#121622]"
              >
                <button
                  type="button"
                  onClick={() => setSelectedPreview(shot)}
                  className="block w-full overflow-hidden bg-black aspect-video"
                >
                  <img
                    src={shot.dataUrl}
                    alt={`${shot.presetLabel} screenshot`}
                    className="h-full w-full object-cover transition-transform hover:scale-105"
                  />
                </button>
                <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-semibold text-white">
                      {shot.presetLabel}
                    </div>
                    <div className="truncate text-[10px] text-slate-400 tabular-nums">
                      {shot.source === 'webcam' ? 'Webcam' : shot.cameraPreset} · {shot.createdAt}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={shot.dataUrl}
                      download={`marin-${shot.presetId}-${shot.id}.jpg`}
                      title="Download photo"
                      className="rounded-md bg-white/8 p-1.5 text-slate-200 hover:bg-cyan-600 hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onDeletePhoto(shot.id)}
                      title="Delete screenshot"
                      className="rounded-md bg-white/8 p-1.5 text-slate-400 hover:bg-rose-600 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
