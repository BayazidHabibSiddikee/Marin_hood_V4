import type {
  RoomTilePatternId,
  RoomWallFinishId,
  RoomWallSettings,
  WallArtSlotConfig,
  WallArtSlotId,
  WallArtworkPresetId,
  WallFrameStyleId,
} from '../types/desktop';

export interface RoomWallFinishPreset {
  id: RoomWallFinishId;
  label: string;
  materialTag: string;
  previewBg: string;
  trimHex: string;
  roughness: number;
}

export interface TilePatternOption {
  id: RoomTilePatternId;
  label: string;
}

export interface TileColorPalette {
  label: string;
  colorA: string;
  colorB: string;
  grout: string;
}

export interface WallArtSlotOption {
  id: WallArtSlotId;
  label: string;
  subtitle: string;
}

export interface WallFrameStyleOption {
  id: WallFrameStyleId;
  label: string;
  frameHex: string;
  matHex: string;
  roughness: number;
  metalness: number;
  swatchHex: string;
}

export interface WallArtworkPreset {
  id: WallArtworkPresetId;
  label: string;
  styleTag: string;
  previewBg: string;
}

export const WALL_ART_SLOTS: WallArtSlotOption[] = [
  { id: 'back_right', label: 'Back Wall', subtitle: 'Focal Accent Frame' },
  { id: 'right_wall', label: 'Right Wall', subtitle: 'Lounge Gallery' },
  { id: 'left_wall', label: 'Left Wall', subtitle: 'Window Pier' },
];

export const WALL_FRAME_STYLES: WallFrameStyleOption[] = [
  {
    id: 'matte_black',
    label: 'Matte Black',
    frameHex: '#191c24',
    matHex: '#f4f1ea',
    roughness: 0.36,
    metalness: 0.55,
    swatchHex: '#1e2430',
  },
  {
    id: 'museum_oak',
    label: 'Museum Oak',
    frameHex: '#734b30',
    matHex: '#f6f2e8',
    roughness: 0.62,
    metalness: 0.05,
    swatchHex: '#8b5e3c',
  },
  {
    id: 'brushed_brass',
    label: 'Brushed Brass',
    frameHex: '#d4af64',
    matHex: '#faf8f4',
    roughness: 0.24,
    metalness: 0.88,
    swatchHex: '#d4af64',
  },
  {
    id: 'gallery_white',
    label: 'Gallery White',
    frameHex: '#ebe8e2',
    matHex: '#f7f5f0',
    roughness: 0.52,
    metalness: 0.04,
    swatchHex: '#e9e6df',
  },
  {
    id: 'frameless_poster',
    label: 'Poster Print',
    frameHex: '#cbd5e1',
    matHex: '#ffffff',
    roughness: 0.28,
    metalness: 0.82,
    swatchHex: '#fb7185',
  },
];

export const WALL_ARTWORK_PRESETS: WallArtworkPreset[] = [
  {
    id: 'shizuku_edition',
    label: 'Shizuku Key Art',
    styleTag: 'Anime Poster',
    previewBg: 'linear-gradient(155deg, #1b0f2e 0%, #9333ea 58%, #f43f5e 100%)',
  },
  {
    id: 'tokyo_sunset',
    label: 'Shibuya Twilight',
    styleTag: 'City Pop',
    previewBg: 'linear-gradient(180deg, #1e1b4b 0%, #db2777 55%, #f59e0b 100%)',
  },
  {
    id: 'botanical_monstera',
    label: 'Monstera Study',
    styleTag: 'Herbarium',
    previewBg:
      'radial-gradient(circle at 50% 45%, #166534 0%, #166534 32%, #f4efe4 35%, #e8dfd0 100%)',
  },
  {
    id: 'minimal_bauhaus',
    label: 'Bauhaus Arch',
    styleTag: 'Geometric',
    previewBg:
      'radial-gradient(circle at 65% 32%, #d97706 0%, #d97706 18%, transparent 20%), linear-gradient(180deg, #f3ece1 0%, #e5d8c5 60%, #b45309 100%)',
  },
  {
    id: 'sakura_ukiyoe',
    label: 'Sakura Moon',
    styleTag: 'Woodblock',
    previewBg:
      'radial-gradient(circle at 68% 30%, #fef3c7 0%, #fef3c7 18%, transparent 20%), linear-gradient(180deg, #1f2a44 0%, #833252 65%, #f9a8d4 100%)',
  },
  {
    id: 'neon_arcade',
    label: 'Cyber Akiba',
    styleTag: 'Synthwave',
    previewBg: 'linear-gradient(180deg, #090d1f 0%, #0e7490 55%, #ec4899 100%)',
  },
  {
    id: 'starry_constellation',
    label: 'Celestial Atlas',
    styleTag: 'Gold Foil',
    previewBg:
      'radial-gradient(circle at 50% 50%, rgba(251,191,36,0.45) 0%, transparent 45%), linear-gradient(160deg, #0b1126 0%, #1b1742 100%)',
  },
  {
    id: 'marin_polaroid',
    label: 'Marin Collage',
    styleTag: 'Pinboard',
    previewBg:
      'linear-gradient(135deg, #d6b892 0%, #c19a6b 50%, #f472b6 100%)',
  },
  {
    id: 'none',
    label: 'Empty Wall',
    styleTag: 'No Frame',
    previewBg: 'repeating-linear-gradient(45deg, #161b26 0px, #161b26 6px, #1f2534 6px, #1f2534 12px)',
  },
];

export const DEFAULT_WALL_ART: Record<WallArtSlotId, WallArtSlotConfig> = {
  back_right: {
    artworkId: 'shizuku_edition',
    frameStyle: 'matte_black',
    customImageDataUrl: null,
  },
  right_wall: {
    artworkId: 'tokyo_sunset',
    frameStyle: 'museum_oak',
    customImageDataUrl: null,
  },
  left_wall: {
    artworkId: 'botanical_monstera',
    frameStyle: 'brushed_brass',
    customImageDataUrl: null,
  },
};

export const DEFAULT_WALL_SETTINGS: RoomWallSettings = {
  finishId: 'room_default',
  customColor: '#3a2f52',
  customWallpaperDataUrl: null,
  tilePattern: 'herringbone',
  tileColorA: '#e7ded3',
  tileColorB: '#5f8575',
  tileGroutColor: '#4c433e',
  wallArt: { ...DEFAULT_WALL_ART },
};

export function normalizeWallSettings(
  raw?: Partial<RoomWallSettings> | null
): RoomWallSettings {
  return {
    ...DEFAULT_WALL_SETTINGS,
    ...(raw ?? {}),
    wallArt: {
      back_right: {
        ...DEFAULT_WALL_ART.back_right,
        ...(raw?.wallArt?.back_right ?? {}),
      },
      right_wall: {
        ...DEFAULT_WALL_ART.right_wall,
        ...(raw?.wallArt?.right_wall ?? {}),
      },
      left_wall: {
        ...DEFAULT_WALL_ART.left_wall,
        ...(raw?.wallArt?.left_wall ?? {}),
      },
    },
  };
}

export function getWallFrameStyleOption(id?: WallFrameStyleId): WallFrameStyleOption {
  return WALL_FRAME_STYLES.find((f) => f.id === id) ?? WALL_FRAME_STYLES[0];
}

export const TILE_PATTERN_OPTIONS: TilePatternOption[] = [
  { id: 'subway', label: 'Subway' },
  { id: 'checker', label: 'Checker' },
  { id: 'herringbone', label: 'Herringbone' },
  { id: 'mosaic_hex', label: 'Hex Mosaic' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'terrazzo', label: 'Terrazzo' },
];

export const TILE_COLOR_PALETTES: TileColorPalette[] = [
  { label: 'Sage & Cream', colorA: '#e7ded3', colorB: '#5f8575', grout: '#4c433e' },
  { label: 'Blush & Pearl', colorA: '#f5e6ea', colorB: '#d96b8c', grout: '#5c414b' },
  { label: 'Ocean & Ivory', colorA: '#e6eff5', colorB: '#0284c7', grout: '#1e3a4c' },
  { label: 'Terracotta', colorA: '#ead9c7', colorB: '#b85335', grout: '#4d2c22' },
  { label: 'Obsidian Gold', colorA: '#1f2937', colorB: '#d4a34f', grout: '#0f172a' },
  { label: 'Lavender', colorA: '#ebe4f5', colorB: '#7c5cbf', grout: '#3b2e54' },
];

export const DESIGNER_WALL_COLORS: Array<{ label: string; hex: string }> = [
  { label: 'Plum Dusk', hex: '#3a2f52' },
  { label: 'Sage Plaster', hex: '#354f44' },
  { label: 'Blush Rose', hex: '#633349' },
  { label: 'Warm Cream', hex: '#d6cbb8' },
  { label: 'Terracotta', hex: '#6e3726' },
  { label: 'Midnight Navy', hex: '#1c2842' },
  { label: 'Charcoal Slate', hex: '#222631' },
];

export const ROOM_WALL_FINISHES: RoomWallFinishPreset[] = [
  {
    id: 'room_default',
    label: 'Room Default',
    materialTag: 'Auto Match',
    previewBg: 'linear-gradient(135deg, #2d2640 0%, #3b3454 55%, #1d182b 100%)',
    trimHex: '#3b354a',
    roughness: 0.84,
  },
  {
    id: 'patterned_tile',
    label: 'Custom Tiles',
    materialTag: 'Pattern & Color',
    previewBg:
      'repeating-conic-gradient(#e7ded3 0% 25%, #5f8575 0% 50%) 50% / 12px 12px',
    trimHex: '#4c433e',
    roughness: 0.34,
  },
  {
    id: 'exposed_brick',
    label: 'Exposed Brick',
    materialTag: 'Loft Masonry',
    previewBg:
      'repeating-linear-gradient(0deg, #6b3428 0px, #6b3428 7px, #3f2822 7px, #3f2822 9px)',
    trimHex: '#2f2421',
    roughness: 0.9,
  },
  {
    id: 'sakura_wallpaper',
    label: 'Sakura Mural',
    materialTag: 'Floral Paper',
    previewBg:
      'radial-gradient(circle at 28% 35%, #fbcfe8 0%, #f472b6 14%, transparent 18%), radial-gradient(circle at 72% 62%, #fda4af 0%, #fb7185 12%, transparent 16%), linear-gradient(180deg, #3c2238 0%, #2b1829 100%)',
    trimHex: '#4f2f45',
    roughness: 0.78,
  },
  {
    id: 'pastel_stripes',
    label: 'Parisian Stripes',
    materialTag: 'Atelier Paper',
    previewBg:
      'repeating-linear-gradient(90deg, #523346 0px, #523346 6px, #3c2434 6px, #3c2434 12px)',
    trimHex: '#5e3c51',
    roughness: 0.8,
  },
  {
    id: 'marble_wainscot',
    label: 'Carrara Marble',
    materialTag: 'Polished Stone',
    previewBg:
      'linear-gradient(125deg, #e7e5e4 0%, #cbd5e1 42%, #f5f5f4 68%, #94a3b8 100%)',
    trimHex: '#475569',
    roughness: 0.34,
  },
  {
    id: 'acoustic_hex',
    label: 'Acoustic Hex',
    materialTag: 'Studio Foam',
    previewBg:
      'radial-gradient(circle at 50% 50%, #06b6d4 0%, #1e293b 35%, #0f172a 100%)',
    trimHex: '#1e293b',
    roughness: 0.94,
  },
  {
    id: 'shoji_cedar',
    label: 'Shoji & Cedar',
    materialTag: 'Japanese Washi',
    previewBg:
      'linear-gradient(90deg, rgba(92,56,42,0.75) 1px, transparent 1px), linear-gradient(0deg, rgba(92,56,42,0.75) 1px, transparent 1px), linear-gradient(180deg, #f3e4c8 0%, #dfd0b2 100%)',
    trimHex: '#5c382a',
    roughness: 0.82,
  },
  {
    id: 'subway_tile',
    label: 'Subway Tile',
    materialTag: 'Glazed Ceramic',
    previewBg:
      'repeating-linear-gradient(0deg, #e6ddd2 0px, #e6ddd2 7px, #857363 7px, #857363 9px)',
    trimHex: '#54382d',
    roughness: 0.38,
  },
  {
    id: 'starry_damask',
    label: 'Starlight Foil',
    materialTag: 'Night Wallpaper',
    previewBg:
      'radial-gradient(circle at 30% 35%, #fde68a 0%, transparent 10%), radial-gradient(circle at 75% 45%, #e0f2fe 0%, transparent 9%), linear-gradient(180deg, #0d132b 0%, #1b1738 100%)',
    trimHex: '#25264a',
    roughness: 0.72,
  },
  {
    id: 'custom_paint',
    label: 'Custom Wall',
    materialTag: 'Paint & Image',
    previewBg: 'conic-gradient(from 90deg, #f43f5e, #f59e0b, #10b981, #38bdf8, #a855f7, #f43f5e)',
    trimHex: '#33384a',
    roughness: 0.8,
  },
];

export function getWallFinishPreset(id: RoomWallFinishId): RoomWallFinishPreset {
  return ROOM_WALL_FINISHES.find((f) => f.id === id) ?? ROOM_WALL_FINISHES[0];
}
