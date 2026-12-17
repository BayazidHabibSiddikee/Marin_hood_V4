import type {
  DesktopItem,
  MarinOutfitId,
  MusicState,
  TvState,
  WallpaperThemeId,
} from '../types/desktop';

export const INITIAL_DESKTOP_ITEMS: DesktopItem[] = [
  // Folders on desktop
  {
    id: 'folder-cosplay',
    name: 'Cosplay',
    kind: 'folder',
    parentId: null,
    accentColor: '#f43f5e',
    position: [-3.9, 0, -1.9],
    updatedAt: '2026-12-17T10:00:00Z',
    editedBy: 'marin',
  },
  {
    id: 'folder-projects',
    name: 'Projects',
    kind: 'folder',
    parentId: null,
    accentColor: '#38bdf8',
    position: [-3.9, 0, -0.4],
    updatedAt: '2026-12-17T10:05:00Z',
    editedBy: 'user',
  },
  {
    id: 'folder-notes',
    name: 'Notes',
    kind: 'folder',
    parentId: null,
    accentColor: '#f59e0b',
    position: [-3.9, 0, 1.1],
    updatedAt: '2026-12-17T10:10:00Z',
    editedBy: 'marin',
  },

  // Files on desktop
  {
    id: 'file-shizuku',
    name: 'shizuku.md',
    kind: 'file',
    parentId: null,
    accentColor: '#fb7185',
    position: [-2.4, 0, -1.9],
    updatedAt: '2026-12-17T11:20:00Z',
    editedBy: 'marin',
    content: `# Shizuku-tan Cosplay Notes\n\n- Gothic black lace & crimson ribbon\n- Twin-tail wig styling\n- Ask Marin to switch into her Shizuku Gothic dress!`,
  },
  {
    id: 'file-todo',
    name: 'todo.txt',
    kind: 'file',
    parentId: null,
    accentColor: '#a78bfa',
    position: [-2.4, 0, -0.4],
    updatedAt: '2026-12-17T12:00:00Z',
    editedBy: 'user',
    content: `Desktop Hood Tasks:\n1. Play YouTube or music so Marin dances to the beat\n2. Check the live Date & Time clock on her table\n3. Switch rooms between Atelier, Gaming Loft, Sakura, Library, and Stage`,
  },
  {
    id: 'file-journal',
    name: 'marin.md',
    kind: 'file',
    parentId: null,
    accentColor: '#f472b6',
    position: [-2.4, 0, 1.1],
    updatedAt: '2026-12-17T14:30:00Z',
    editedBy: 'marin',
    content: `# Marin OS\n\nLean, low-storage desktop companion!\nMy emotions and dances react directly to our conversation and whatever music you play!`,
  },

  // Files inside folders
  {
    id: 'file-measurements',
    name: 'sizing.txt',
    kind: 'file',
    parentId: 'folder-cosplay',
    accentColor: '#f43f5e',
    position: [-3.9, 0, -1.9],
    updatedAt: '2026-12-17T09:15:00Z',
    editedBy: 'marin',
    content: `Waist: 60cm\nPleat depth: 3.5cm\nFabric: Matte twill + satin trim`,
  },
  {
    id: 'file-config',
    name: 'marin_os.json',
    kind: 'file',
    parentId: 'folder-projects',
    accentColor: '#38bdf8',
    position: [-3.9, 0, -0.4],
    updatedAt: '2026-12-17T11:45:00Z',
    editedBy: 'user',
    content: `{\n  "mode": "desktop-hood-3d",\n  "lowStorage": true,\n  "liveMirror": true,\n  "tvBrowser": "grounded-search"\n}`,
  },

  // Lean Desktop Hood Apps
  {
    id: 'app-explorer',
    name: 'Files',
    kind: 'app',
    parentId: null,
    appType: 'explorer',
    accentColor: '#38bdf8',
    position: [-0.9, 0, -2.1],
    updatedAt: '2026-12-17T10:00:00Z',
  },
  {
    id: 'app-editor',
    name: 'Editor',
    kind: 'app',
    parentId: null,
    appType: 'editor',
    accentColor: '#10b981',
    position: [0.6, 0, -2.1],
    updatedAt: '2026-12-17T10:00:00Z',
  },
  {
    id: 'app-studio',
    name: 'Wardrobe',
    kind: 'app',
    parentId: null,
    appType: 'studio',
    accentColor: '#f43f5e',
    position: [-0.9, 0, 2.0],
    updatedAt: '2026-12-17T10:00:00Z',
  },

  // Marin's Table Clock (Date & Time)
  {
    id: 'desk-clock',
    name: 'Table_Clock',
    kind: 'clock',
    parentId: null,
    accentColor: '#38bdf8',
    position: [1.15, 0, 1.85],
    updatedAt: '2026-12-17T10:00:00Z',
  },

  // Marin's Browser TV Lounge
  {
    id: 'tv-lounge',
    name: 'TV_Browser',
    kind: 'tv',
    parentId: null,
    appType: 'tv_browser',
    accentColor: '#f43f5e',
    position: [3.2, 0, -0.5],
    updatedAt: '2026-12-17T10:00:00Z',
  },
];

export const INITIAL_TV_STATE: TvState = {
  isOn: true,
  mode: 'browser',
  query: 'Marin OS Desktop Browser',
  url: 'marin://browser/home',
  title: 'Marin Web & YouTube TV Ready',
  summary:
    'Search anything on the web, paste a YouTube song link so Marin dances to it, or talk to Marin!',
  citations: [],
  loading: false,
  error: null,
};

export const INITIAL_MUSIC_STATE: MusicState = {
  isPlaying: false,
  source: 'none',
  title: 'No background music playing',
  youtubeId: null,
  beatEnergy: 0,
};

export const MARIN_OUTFITS: Record<
  MarinOutfitId,
  {
    label: string;
    subtitle: string;
    topColor: number;
    skirtColor: number;
    ribbonColor: number;
    sockColor: number;
    shoeColor: number;
    hairTipColor: number;
    hasHood: boolean;
    hasFrills: boolean;
  }
> = {
  school_uniform: {
    label: 'School Uniform',
    subtitle: 'White blouse, crimson ribbon, navy skirt',
    topColor: 0xf8fafc,
    skirtColor: 0x334155,
    ribbonColor: 0xe11d48,
    sockColor: 0x1e2230,
    shoeColor: 0x451a1a,
    hairTipColor: 0xfb7185,
    hasHood: false,
    hasFrills: false,
  },
  shizuku_gothic: {
    label: 'Shizuku Gothic',
    subtitle: 'Black gothic lolita dress, violet bow & frills',
    topColor: 0x16161d,
    skirtColor: 0x1e1829,
    ribbonColor: 0x9333ea,
    sockColor: 0x111116,
    shoeColor: 0x18181b,
    hairTipColor: 0xc084fc,
    hasHood: false,
    hasFrills: true,
  },
  black_lobelia: {
    label: 'Black Lobelia',
    subtitle: 'Tactical sapphire & gold cosplay suit',
    topColor: 0x172554,
    skirtColor: 0x0f172a,
    ribbonColor: 0xfbbf24,
    sockColor: 0x0f172a,
    shoeColor: 0x1e293b,
    hairTipColor: 0x38bdf8,
    hasHood: false,
    hasFrills: true,
  },
  cozy_hoodie: {
    label: 'Cozy Hoodie',
    subtitle: 'Pastel rose lounge hoodie & shorts',
    topColor: 0xf472b6,
    skirtColor: 0x27272a,
    ribbonColor: 0xfef3c7,
    sockColor: 0xf8fafc,
    shoeColor: 0xfb7185,
    hairTipColor: 0xfb7185,
    hasHood: true,
    hasFrills: false,
  },
};

export const WORKSPACE_ROOMS: Record<
  WallpaperThemeId,
  {
    label: string;
    subtitle: string;
    skyTop: string;
    skyBottom: string;
    fogColor: string;
    deskColor: string;
    gridColor: string;
    keyLight: string;
    rimLight: string;
    rugColor: number;
  }
> = {
  desktop_hood: {
    label: 'Desktop Hood',
    subtitle: 'Clean PC window workspace & TV corner',
    skyTop: '#0d101b',
    skyBottom: '#1c1528',
    fogColor: '#151322',
    deskColor: '#121521',
    gridColor: '#2c3148',
    keyLight: '#ffe4d6',
    rimLight: '#f43f5e',
    rugColor: 0x262134,
  },
  cosplay_atelier: {
    label: 'Cosplay Atelier',
    subtitle: 'Dress mannequin, fabric bolts & sewing studio',
    skyTop: '#1f121e',
    skyBottom: '#35192e',
    fogColor: '#291525',
    deskColor: '#221720',
    gridColor: '#4f324a',
    keyLight: '#fff1f2',
    rimLight: '#fb7185',
    rugColor: 0x3d2236,
  },
  gaming_loft: {
    label: 'Gaming Loft',
    subtitle: 'Dual neon monitors & RGB speaker towers',
    skyTop: '#060c18',
    skyBottom: '#0d1f35',
    fogColor: '#091526',
    deskColor: '#0b1424',
    gridColor: '#1b3b5c',
    keyLight: '#e0f2fe',
    rimLight: '#22d3ee',
    rugColor: 0x13263d,
  },
  sakura_balcony: {
    label: 'Sakura Terrace',
    subtitle: 'Evening cherry blossom deck & stone lantern',
    skyTop: '#241426',
    skyBottom: '#422036',
    fogColor: '#311a2c',
    deskColor: '#2b1c24',
    gridColor: '#5c3b4c',
    keyLight: '#ffedd5',
    rimLight: '#f472b6',
    rugColor: 0x452839,
  },
  study_library: {
    label: 'Study Library',
    subtitle: 'Warm oak desk, manga stacks & brass lamp',
    skyTop: '#120f0c',
    skyBottom: '#241b15',
    fogColor: '#1a1410',
    deskColor: '#241a13',
    gridColor: '#4a3628',
    keyLight: '#fef3c7',
    rimLight: '#f59e0b',
    rugColor: 0x38271c,
  },
  stage_concert: {
    label: 'Idol Stage',
    subtitle: 'Spotlight rig & glowing dance floor',
    skyTop: '#090714',
    skyBottom: '#1c1033',
    fogColor: '#120b24',
    deskColor: '#120f21',
    gridColor: '#3a2c63',
    keyLight: '#fae8ff',
    rimLight: '#c084fc',
    rugColor: 0x261a42,
  },
};
