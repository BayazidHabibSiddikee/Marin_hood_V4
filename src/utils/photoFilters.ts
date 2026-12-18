import * as THREE from 'three';
import type {
  PhotoFilterId,
  PhotoFilterPreset,
  PhotoGradeSettings,
} from '../types/desktop';

export const PHOTO_FILTER_PRESETS: Record<PhotoFilterId, PhotoFilterPreset> = {
  natural: {
    id: 'natural',
    label: 'Natural Studio',
    subtitle: 'Balanced ACES studio colors',
    swatchColors: ['#e2e8f0', '#94a3b8', '#1e293b'],
    grade: {
      exposure: 0,
      contrast: 1,
      saturation: 1,
      temperature: 0,
      tint: 0,
      vignette: 0,
      grain: 0,
      fade: 0,
      shadowTint: [0.5, 0.5, 0.5],
      shadowStrength: 0,
      highlightTint: [1, 1, 1],
      highlightStrength: 0,
    },
  },
  tokyo_sakura: {
    id: 'tokyo_sakura',
    label: 'Sakura Pastel',
    subtitle: 'Soft airy rose highlights & dreamy shadows',
    swatchColors: ['#fbcfe8', '#f472b6', '#4c1d3d'],
    grade: {
      exposure: 0.08,
      contrast: 0.94,
      saturation: 1.12,
      temperature: 0.16,
      tint: 0.34,
      vignette: 0.18,
      grain: 0.03,
      fade: 0.1,
      shadowTint: [0.36, 0.24, 0.44],
      shadowStrength: 0.22,
      highlightTint: [1.0, 0.86, 0.92],
      highlightStrength: 0.26,
    },
  },
  golden_hour: {
    id: 'golden_hour',
    label: 'Golden Hour',
    subtitle: 'Warm sunset amber with rich teal lows',
    swatchColors: ['#fde68a', '#f59e0b', '#1e3a4c'],
    grade: {
      exposure: 0.05,
      contrast: 1.1,
      saturation: 1.18,
      temperature: 0.42,
      tint: 0.08,
      vignette: 0.28,
      grain: 0.04,
      fade: 0.04,
      shadowTint: [0.16, 0.32, 0.42],
      shadowStrength: 0.24,
      highlightTint: [1.0, 0.84, 0.56],
      highlightStrength: 0.32,
    },
  },
  kodak_film: {
    id: 'kodak_film',
    label: '35mm Portra Film',
    subtitle: 'Analog film tone curve, warm skin & grain',
    swatchColors: ['#fed7aa', '#d97706', '#292524'],
    grade: {
      exposure: 0.03,
      contrast: 1.06,
      saturation: 0.95,
      temperature: 0.22,
      tint: 0.05,
      vignette: 0.34,
      grain: 0.11,
      fade: 0.14,
      shadowTint: [0.22, 0.28, 0.26],
      shadowStrength: 0.24,
      highlightTint: [1.0, 0.91, 0.78],
      highlightStrength: 0.22,
    },
  },
  cyber_akiba: {
    id: 'cyber_akiba',
    label: 'Akihabara Neon',
    subtitle: 'Electric cyan shadows & vivid magenta glow',
    swatchColors: ['#22d3ee', '#f43f5e', '#090d1f'],
    grade: {
      exposure: 0.02,
      contrast: 1.24,
      saturation: 1.36,
      temperature: -0.22,
      tint: 0.28,
      vignette: 0.38,
      grain: 0.05,
      fade: 0.02,
      shadowTint: [0.06, 0.42, 0.58],
      shadowStrength: 0.36,
      highlightTint: [1.0, 0.48, 0.78],
      highlightStrength: 0.28,
    },
  },
  cinematic_teal: {
    id: 'cinematic_teal',
    label: 'Cinema Teal & Amber',
    subtitle: 'Film-grade split tone & crisp contrast',
    swatchColors: ['#fbbf24', '#0d9488', '#0f172a'],
    grade: {
      exposure: -0.02,
      contrast: 1.18,
      saturation: 1.04,
      temperature: 0.12,
      tint: -0.06,
      vignette: 0.42,
      grain: 0.06,
      fade: 0.05,
      shadowTint: [0.08, 0.36, 0.42],
      shadowStrength: 0.42,
      highlightTint: [1.0, 0.82, 0.62],
      highlightStrength: 0.3,
    },
  },
  shizuku_noir: {
    id: 'shizuku_noir',
    label: 'Shizuku B&W Noir',
    subtitle: 'High-contrast silver monochrome & vignette',
    swatchColors: ['#f8fafc', '#64748b', '#09090b'],
    grade: {
      exposure: 0.02,
      contrast: 1.32,
      saturation: 0,
      temperature: -0.04,
      tint: 0,
      vignette: 0.52,
      grain: 0.12,
      fade: 0.06,
      shadowTint: [0.16, 0.16, 0.2],
      shadowStrength: 0.2,
      highlightTint: [0.98, 0.98, 1.0],
      highlightStrength: 0.12,
    },
  },
  vintage_vhs: {
    id: 'vintage_vhs',
    label: 'Retro Camcorder',
    subtitle: 'Faded 90s nostalgia with matte halation',
    swatchColors: ['#bef264', '#facc15', '#3f3f46'],
    grade: {
      exposure: 0.04,
      contrast: 0.88,
      saturation: 0.82,
      temperature: 0.18,
      tint: -0.18,
      vignette: 0.44,
      grain: 0.18,
      fade: 0.22,
      shadowTint: [0.18, 0.28, 0.22],
      shadowStrength: 0.3,
      highlightTint: [1.0, 0.96, 0.72],
      highlightStrength: 0.24,
    },
  },
  moonlight_blue: {
    id: 'moonlight_blue',
    label: 'Moonlight Cool',
    subtitle: 'Nocturnal sapphire grade for late-night chill',
    swatchColors: ['#93c5fd', '#3b82f6', '#0f172a'],
    grade: {
      exposure: -0.05,
      contrast: 1.12,
      saturation: 0.88,
      temperature: -0.42,
      tint: 0.06,
      vignette: 0.4,
      grain: 0.05,
      fade: 0.06,
      shadowTint: [0.12, 0.22, 0.52],
      shadowStrength: 0.38,
      highlightTint: [0.78, 0.9, 1.0],
      highlightStrength: 0.25,
    },
  },
  dreamy_peach: {
    id: 'dreamy_peach',
    label: 'Cosplay Studio Glow',
    subtitle: 'Creamy peach warmth & luminous skin tone',
    swatchColors: ['#fed7aa', '#fb7185', '#4a1d2c'],
    grade: {
      exposure: 0.1,
      contrast: 0.96,
      saturation: 1.14,
      temperature: 0.24,
      tint: 0.18,
      vignette: 0.16,
      grain: 0.02,
      fade: 0.09,
      shadowTint: [0.34, 0.2, 0.28],
      shadowStrength: 0.18,
      highlightTint: [1.0, 0.9, 0.84],
      highlightStrength: 0.32,
    },
  },
};

export interface GradeOverrides {
  exposure?: number;
  contrast?: number;
  saturation?: number;
  temperature?: number;
  tint?: number;
  vignette?: number;
  grain?: number;
  fade?: number;
}

export function buildEffectiveGrade(
  presetId: PhotoFilterId,
  intensity = 1,
  overrides: GradeOverrides = {}
): PhotoGradeSettings {
  const base = (PHOTO_FILTER_PRESETS[presetId] ?? PHOTO_FILTER_PRESETS.natural).grade;
  return {
    ...base,
    exposure: THREE.MathUtils.clamp(overrides.exposure ?? base.exposure, -0.5, 0.5),
    contrast: THREE.MathUtils.clamp(overrides.contrast ?? base.contrast, 0.6, 1.6),
    saturation: THREE.MathUtils.clamp(overrides.saturation ?? base.saturation, 0, 1.8),
    temperature: THREE.MathUtils.clamp(overrides.temperature ?? base.temperature, -1, 1),
    tint: THREE.MathUtils.clamp(overrides.tint ?? base.tint, -1, 1),
    vignette: THREE.MathUtils.clamp(overrides.vignette ?? base.vignette, 0, 1),
    grain: THREE.MathUtils.clamp(overrides.grain ?? base.grain, 0, 0.35),
    fade: THREE.MathUtils.clamp(overrides.fade ?? base.fade, 0, 0.35),
    intensity: THREE.MathUtils.clamp(intensity, 0, 1),
  };
}

export function isNeutralGrade(g: PhotoGradeSettings): boolean {
  if (g.intensity <= 0.005) return true;
  return (
    Math.abs(g.exposure) < 0.005 &&
    Math.abs(g.contrast - 1) < 0.005 &&
    Math.abs(g.saturation - 1) < 0.005 &&
    Math.abs(g.temperature) < 0.005 &&
    Math.abs(g.tint) < 0.005 &&
    g.vignette < 0.005 &&
    g.grain < 0.005 &&
    g.fade < 0.005 &&
    g.shadowStrength < 0.005 &&
    g.highlightStrength < 0.005
  );
}

/**
 * Lightweight CSS filter string for live HTML5 <video> camera preview and
 * software-WebGL DOM preview fallback (never uses backdrop-filter).
 */
export function buildCssFilterString(g: PhotoGradeSettings): string {
  const k = g.intensity;
  const brightness = (1 + g.exposure * 0.85 * k + g.fade * 0.14 * k).toFixed(3);
  const contrast = (1 + (g.contrast - 1) * k - g.fade * 0.28 * k).toFixed(3);
  const saturate = (1 + (g.saturation - 1) * k).toFixed(3);
  const sepia = Math.max(0, g.temperature * 0.28 * k).toFixed(3);
  const hueDeg = ((g.temperature < 0 ? g.temperature * 16 : 0) + g.tint * -14) * k;
  return `brightness(${brightness}) contrast(${contrast}) saturate(${saturate}) sepia(${sepia}) hue-rotate(${hueDeg.toFixed(1)}deg)`;
}

/**
 * Custom Three.js ShaderPass for real-time GPU color grading, split-toning,
 * matte fade lift, film grain, and optical vignette.
 */
export const PhotoGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uExposure: { value: 0 },
    uContrast: { value: 1 },
    uSaturation: { value: 1 },
    uTemperature: { value: 0 },
    uTint: { value: 0 },
    uVignette: { value: 0 },
    uGrain: { value: 0 },
    uFade: { value: 0 },
    uShadowTint: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
    uShadowStrength: { value: 0 },
    uHighlightTint: { value: new THREE.Vector3(1, 1, 1) },
    uHighlightStrength: { value: 0 },
    uIntensity: { value: 1 },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uTemperature;
    uniform float uTint;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uFade;
    uniform vec3 uShadowTint;
    uniform float uShadowStrength;
    uniform vec3 uHighlightTint;
    uniform float uHighlightStrength;
    uniform float uIntensity;
    uniform float uTime;
    varying vec2 vUv;

    float hashNoise(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      // Exposure
      col *= pow(2.0, uExposure);

      // Contrast pivot 0.5
      col = (col - 0.5) * uContrast + 0.5;

      // Temperature (warm amber <-> cool cyan) & Tint (green <-> magenta)
      col.r += uTemperature * 0.14 - uTint * 0.04;
      col.g += uTint * 0.10;
      col.b -= uTemperature * 0.14 + uTint * 0.04;

      // Saturation
      float lum = dot(clamp(col, 0.0, 1.0), vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(lum), col, uSaturation);

      // Split-tone Shadows & Highlights
      float shMask = 1.0 - smoothstep(0.0, 0.55, lum);
      float hiMask = smoothstep(0.45, 1.0, lum);
      col = mix(col, col * uShadowTint * 1.32 + uShadowTint * 0.12, shMask * uShadowStrength);
      col = mix(col, col * uHighlightTint * 1.12 + uHighlightTint * 0.14, hiMask * uHighlightStrength);

      // Matte Film Fade
      col = mix(col, vec3(0.06, 0.055, 0.075) + col * (1.0 - uFade * 0.52), uFade);

      // Optical Vignette
      vec2 dv = vUv - 0.5;
      float vig = smoothstep(0.14, 0.70, dot(dv, dv));
      col *= 1.0 - uVignette * vig;

      // Subtle Animated Film Grain
      float n = (hashNoise(vUv * 960.0 + vec2(uTime * 13.7, uTime * 7.3)) - 0.5) * uGrain;
      col += n;

      vec3 finalCol = clamp(mix(base.rgb, col, uIntensity), 0.0, 1.0);
      gl_FragColor = vec4(finalCol, base.a);
    }
  `,
};

/**
 * Pixel-accurate 2D Canvas implementation of PhotoGradeShader so captured
 * screenshots from both the 3D scene and live webcam carry identical color grading.
 */
export function applyGradeToCanvas2D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  g: PhotoGradeSettings
): void {
  if (isNeutralGrade(g)) return;
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;

  const expScale = Math.pow(2, g.exposure);
  const tempShift = g.temperature * 0.14;
  const tintShift = g.tint;
  const fadeScale = 1 - g.fade * 0.52;
  const intensity = g.intensity;
  const [sr, sg, sb] = g.shadowTint;
  const [hr, hg, hb] = g.highlightTint;

  const invW = 1 / Math.max(1, width);
  const invH = 1 / Math.max(1, height);

  // Fast deterministic PRNG for grain
  let seed = 133742;

  for (let y = 0; y < height; y++) {
    const dy = y * invH - 0.5;
    const dy2 = dy * dy;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r0 = d[idx] / 255;
      const g0 = d[idx + 1] / 255;
      const b0 = d[idx + 2] / 255;

      let r = r0 * expScale;
      let gr = g0 * expScale;
      let b = b0 * expScale;

      r = (r - 0.5) * g.contrast + 0.5;
      gr = (gr - 0.5) * g.contrast + 0.5;
      b = (b - 0.5) * g.contrast + 0.5;

      r += tempShift - tintShift * 0.04;
      gr += tintShift * 0.1;
      b -= tempShift + tintShift * 0.04;

      const cr = r < 0 ? 0 : r > 1 ? 1 : r;
      const cg = gr < 0 ? 0 : gr > 1 ? 1 : gr;
      const cb = b < 0 ? 0 : b > 1 ? 1 : b;
      const lum = cr * 0.2126 + cg * 0.7152 + cb * 0.0722;

      r = lum + (r - lum) * g.saturation;
      gr = lum + (gr - lum) * g.saturation;
      b = lum + (b - lum) * g.saturation;

      if (g.shadowStrength > 0.001) {
        const t = Math.min(1, Math.max(0, lum / 0.55));
        const shMask = (1 - t * t * (3 - 2 * t)) * g.shadowStrength;
        r = r + (r * sr * 1.32 + sr * 0.12 - r) * shMask;
        gr = gr + (gr * sg * 1.32 + sg * 0.12 - gr) * shMask;
        b = b + (b * sb * 1.32 + sb * 0.12 - b) * shMask;
      }

      if (g.highlightStrength > 0.001) {
        const t = Math.min(1, Math.max(0, (lum - 0.45) / 0.55));
        const hiMask = t * t * (3 - 2 * t) * g.highlightStrength;
        r = r + (r * hr * 1.12 + hr * 0.14 - r) * hiMask;
        gr = gr + (gr * hg * 1.12 + hg * 0.14 - gr) * hiMask;
        b = b + (b * hb * 1.12 + hb * 0.14 - b) * hiMask;
      }

      if (g.fade > 0.001) {
        r = r + (0.06 + r * fadeScale - r) * g.fade;
        gr = gr + (0.055 + gr * fadeScale - gr) * g.fade;
        b = b + (0.075 + b * fadeScale - b) * g.fade;
      }

      if (g.vignette > 0.001) {
        const dx = x * invW - 0.5;
        const r2 = dx * dx + dy2;
        const vt = Math.min(1, Math.max(0, (r2 - 0.14) / (0.7 - 0.14)));
        const vig = 1 - g.vignette * (vt * vt * (3 - 2 * vt));
        r *= vig;
        gr *= vig;
        b *= vig;
      }

      if (g.grain > 0.001) {
        seed = (seed * 1664525 + 1013904223) | 0;
        const noise = (((seed >>> 0) / 4294967296) - 0.5) * g.grain;
        r += noise;
        gr += noise;
        b += noise;
      }

      const outR = r0 + (r - r0) * intensity;
      const outG = g0 + (gr - g0) * intensity;
      const outB = b0 + (b - b0) * intensity;

      d[idx] = Math.max(0, Math.min(255, Math.round(outR * 255)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(outG * 255)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round(outB * 255)));
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

export function captureGradedImageFromSource(
  source: HTMLCanvasElement | HTMLVideoElement,
  srcWidth: number,
  srcHeight: number,
  grade: PhotoGradeSettings,
  maxWidth = 1280
): string {
  const scale = srcWidth > maxWidth ? maxWidth / srcWidth : 1;
  const w = Math.max(2, Math.round(srcWidth * scale));
  const h = Math.max(2, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  ctx.drawImage(source, 0, 0, w, h);
  applyGradeToCanvas2D(ctx, w, h, grade);
  return canvas.toDataURL('image/jpeg', 0.9);
}
