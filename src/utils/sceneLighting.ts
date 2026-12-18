import type { LightingMoodPresetId, SceneLightingSettings } from '../types/desktop';

export const DEFAULT_SCENE_LIGHTING: SceneLightingSettings = {
  ambientIntensity: 1.0,
  neonGlow: 1.0,
  spotlightIntensity: 0.75,
  neonColor: '',
  spotlightColor: '#fff5eb',
};

export const LIGHTING_MOOD_PRESETS: Record<
  LightingMoodPresetId,
  { label: string; subtitle: string; swatch: string; settings: SceneLightingSettings }
> = {
  studio: {
    label: 'Studio Balanced',
    subtitle: 'Crisp key & balanced room fill',
    swatch: '#fde68a',
    settings: {
      ambientIntensity: 1.0,
      neonGlow: 1.0,
      spotlightIntensity: 0.85,
      neonColor: '',
      spotlightColor: '#fff7ed',
    },
  },
  neon_night: {
    label: 'Neon Midnight',
    subtitle: 'Dim ambient with vivid cyberpunk rim',
    swatch: '#22d3ee',
    settings: {
      ambientIntensity: 0.35,
      neonGlow: 2.25,
      spotlightIntensity: 0.65,
      neonColor: '#22d3ee',
      spotlightColor: '#e0f2fe',
    },
  },
  stage_spot: {
    label: 'Hero Spotlight',
    subtitle: 'Dramatic center spot tracking Marin',
    swatch: '#f43f5e',
    settings: {
      ambientIntensity: 0.25,
      neonGlow: 1.35,
      spotlightIntensity: 2.6,
      neonColor: '#f43f5e',
      spotlightColor: '#fff5eb',
    },
  },
  warm_sunset: {
    label: 'Golden Lounge',
    subtitle: 'Warm amber spotlight & soft rose trim',
    swatch: '#f59e0b',
    settings: {
      ambientIntensity: 0.78,
      neonGlow: 1.25,
      spotlightIntensity: 1.65,
      neonColor: '#fb7185',
      spotlightColor: '#fde68a',
    },
  },
  soft_day: {
    label: 'Bright Daylight',
    subtitle: 'High ambient daylight & gentle accents',
    swatch: '#e0f2fe',
    settings: {
      ambientIntensity: 1.75,
      neonGlow: 0.65,
      spotlightIntensity: 0.45,
      neonColor: '',
      spotlightColor: '#ffffff',
    },
  },
};

export const NEON_COLOR_SWATCHES: Array<{ label: string; value: string; hex: string }> = [
  { label: 'Room Default', value: '', hex: '#94a3b8' },
  { label: 'Sakura Rose', value: '#f43f5e', hex: '#f43f5e' },
  { label: 'Cyber Cyan', value: '#22d3ee', hex: '#22d3ee' },
  { label: 'Violet Idol', value: '#c084fc', hex: '#c084fc' },
  { label: 'Amber Gold', value: '#f59e0b', hex: '#f59e0b' },
];

export const SPOTLIGHT_COLOR_SWATCHES: Array<{ label: string; value: string }> = [
  { label: 'Warm Studio', value: '#fff5eb' },
  { label: 'Pure White', value: '#ffffff' },
  { label: 'Sunset Gold', value: '#fde68a' },
  { label: 'Rose Pink', value: '#fbcfe8' },
  { label: 'Ice Blue', value: '#bae6fd' },
];
