import type {
  DesktopItem,
  LivestreamState,
  MarinActionType,
  MarinModeId,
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
    position: [-4.2, 0, -2.0],
    updatedAt: '2026-12-17T10:00:00Z',
    editedBy: 'marin',
  },
  {
    id: 'folder-projects',
    name: 'Projects',
    kind: 'folder',
    parentId: null,
    accentColor: '#38bdf8',
    position: [-4.2, 0, -0.5],
    updatedAt: '2026-12-17T10:05:00Z',
    editedBy: 'user',
  },
  {
    id: 'folder-notes',
    name: 'Notes',
    kind: 'folder',
    parentId: null,
    accentColor: '#f59e0b',
    position: [-4.2, 0, 1.0],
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
    position: [-2.7, 0, -2.0],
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
    position: [-2.7, 0, -0.5],
    updatedAt: '2026-12-17T12:00:00Z',
    editedBy: 'user',
    content: `Marin Daily OS Tasks:\n1. Play physical Snake & Gesture Games in the Gaming Room\n2. Record & publish today's Daily YouTube Video\n3. Check Marin's Time + Weather Schedule (eating, studying, house work)`,
  },
  {
    id: 'file-journal',
    name: 'marin.md',
    kind: 'file',
    parentId: null,
    accentColor: '#f472b6',
    position: [-2.7, 0, 1.0],
    updatedAt: '2026-12-17T14:30:00Z',
    editedBy: 'marin',
    content: `# Marin's Secret Diary ♥\n\nHii~ I love cooking dinner, studying hard on time, filming my daily YouTube vlogs, and teasing you during late-night games!`,
  },

  // Files inside folders
  {
    id: 'file-scratchpad',
    name: 'scratchpad.md',
    kind: 'file',
    parentId: 'folder-notes',
    accentColor: '#fbbf24',
    position: [-4.2, 0, 1.0],
    updatedAt: '2026-12-18T05:00:00Z',
    editedBy: 'user',
    content: `# Quick Desk Memo\n\n- Film cosplay test shots\n- Check weather before terrace stream\n- Sync notes with Marin OS Files`,
  },
  {
    id: 'file-measurements',
    name: 'sizing.txt',
    kind: 'file',
    parentId: 'folder-cosplay',
    accentColor: '#f43f5e',
    position: [-4.2, 0, -2.0],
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
    position: [-4.2, 0, -0.5],
    updatedAt: '2026-12-17T11:45:00Z',
    editedBy: 'user',
    content: `{\n  "mode": "window-manager-os",\n  "workspace": ["drive", "gmail", "meet", "forms"],\n  "dailyYoutube": true,\n  "physicalGames": 7\n}`,
  },

  // Desktop Window Manager Apps (top row)
  {
    id: 'app-explorer',
    name: 'Files',
    kind: 'app',
    parentId: null,
    appType: 'explorer',
    accentColor: '#38bdf8',
    position: [-1.25, 0, -2.15],
    updatedAt: '2026-12-17T10:00:00Z',
  },
  {
    id: 'app-editor',
    name: 'Editor',
    kind: 'app',
    parentId: null,
    appType: 'editor',
    accentColor: '#10b981',
    position: [-0.05, 0, -2.15],
    updatedAt: '2026-12-17T10:00:00Z',
  },
  {
    id: 'app-workspace',
    name: 'Workspace',
    kind: 'app',
    parentId: null,
    appType: 'workspace',
    accentColor: '#6366f1',
    position: [1.15, 0, -2.15],
    updatedAt: '2026-12-17T10:00:00Z',
  },
  {
    id: 'app-games',
    name: 'Games',
    kind: 'app',
    parentId: null,
    appType: 'games',
    accentColor: '#22d3ee',
    position: [2.35, 0, -2.15],
    updatedAt: '2026-12-17T10:00:00Z',
  },

  // Bottom desk row
  {
    id: 'desk-memo',
    name: 'Quick_Memo',
    kind: 'memo',
    parentId: null,
    accentColor: '#fbbf24',
    position: [-3.35, 0, 2.0],
    updatedAt: '2026-12-18T05:00:00Z',
  },
  {
    id: 'app-youtube',
    name: 'YouTube',
    kind: 'app',
    parentId: null,
    appType: 'youtube_creator',
    accentColor: '#ef4444',
    position: [-2.15, 0, 2.0],
    updatedAt: '2026-12-17T10:00:00Z',
  },
  {
    id: 'app-livestream',
    name: 'LiveStudio',
    kind: 'app',
    parentId: null,
    appType: 'livestream',
    accentColor: '#f43f5e',
    position: [-1.05, 0, 2.0],
    updatedAt: '2026-12-17T10:00:00Z',
  },
  {
    id: 'app-schedule',
    name: 'Schedule',
    kind: 'app',
    parentId: null,
    appType: 'schedule',
    accentColor: '#a855f7',
    position: [0.05, 0, 2.0],
    updatedAt: '2026-12-17T10:00:00Z',
  },
  {
    id: 'app-studio',
    name: 'Wardrobe',
    kind: 'app',
    parentId: null,
    appType: 'studio',
    accentColor: '#ec4899',
    position: [1.15, 0, 2.0],
    updatedAt: '2026-12-17T10:00:00Z',
  },
  {
    id: 'app-camera',
    name: 'PhotoCam',
    kind: 'app',
    parentId: null,
    appType: 'camera_booth',
    accentColor: '#06b6d4',
    position: [3.55, 0, -2.15],
    updatedAt: '2026-12-17T10:00:00Z',
  },

  // Marin's Table Clock (Date & Time)
  {
    id: 'desk-clock',
    name: 'Table_Clock',
    kind: 'clock',
    parentId: null,
    accentColor: '#38bdf8',
    position: [2.3, 0, 2.0],
    updatedAt: '2026-12-17T10:00:00Z',
  },

  // Marin's Desk Weather Forecast Station
  {
    id: 'desk-weather',
    name: 'Weather_Desk',
    kind: 'weather',
    parentId: null,
    accentColor: '#f59e0b',
    position: [3.45, 0, 2.0],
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
    position: [3.4, 0, -0.45],
    updatedAt: '2026-12-17T10:00:00Z',
  },
];

export const INITIAL_TV_STATE: TvState = {
  isOn: true,
  mode: 'browser',
  query: 'Marin OS Desktop Browser',
  url: 'marin://browser/home',
  title: 'Marin Web, Games & Daily YouTube TV',
  summary:
    'Play 7 physical games with Marin, watch her Daily YouTube vlog, browse the web, or sync her Time + Weather life schedule!',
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

export const INITIAL_LIVESTREAM_STATE: LivestreamState = {
  isLive: false,
  mode: 'solo',
  title: 'Marin Late-Night Desktop Chill & Q&A',
  topic: 'Cosplay, gaming, & chatting with viewers',
  viewerCount: 0,
  chat: [],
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
    variant: 'standard' | 'swimwear' | 'blazer' | 'apron';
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
    variant: 'standard',
  },
  pool_bikini: {
    label: 'Pool Bikini',
    subtitle: 'Coral resort two-piece swimwear & sandals',
    topColor: 0xf43f5e,
    skirtColor: 0xfb7185,
    ribbonColor: 0xfef08a,
    sockColor: 0xfde2d4,
    shoeColor: 0xfecdd3,
    hairTipColor: 0xf472b6,
    hasHood: false,
    hasFrills: false,
    variant: 'swimwear',
  },
  office_blazer: {
    label: 'Office Blazer',
    subtitle: 'Charcoal executive suit & crisp tie',
    topColor: 0x1e293b,
    skirtColor: 0x0f172a,
    ribbonColor: 0x38bdf8,
    sockColor: 0x0f172a,
    shoeColor: 0x18181b,
    hairTipColor: 0x60a5fa,
    hasHood: false,
    hasFrills: false,
    variant: 'blazer',
  },
  chef_apron: {
    label: 'Cooking Apron',
    subtitle: 'Cream kitchen apron & warm terracotta top',
    topColor: 0xfef3c7,
    skirtColor: 0xf59e0b,
    ribbonColor: 0xea580c,
    sockColor: 0xf8fafc,
    shoeColor: 0x78350f,
    hairTipColor: 0xfbbf24,
    hasHood: false,
    hasFrills: false,
    variant: 'apron',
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
    variant: 'standard',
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
    variant: 'standard',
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
    variant: 'standard',
  },
};

export const WORKSPACE_ROOMS: Record<
  WallpaperThemeId,
  {
    label: string;
    subtitle: string;
    city: string;
    lat: number;
    lng: number;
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
    city: 'Shibuya, Tokyo',
    lat: 35.6595,
    lng: 139.7004,
    skyTop: '#0d101b',
    skyBottom: '#1c1528',
    fogColor: '#151322',
    deskColor: '#121521',
    gridColor: '#2c3148',
    keyLight: '#ffe4d6',
    rimLight: '#f43f5e',
    rugColor: 0x262134,
  },
  swimming_pool: {
    label: 'Swimming Pool',
    subtitle: 'Shimmering rooftop pool deck & lounge',
    city: 'Odaiba, Tokyo',
    lat: 35.625,
    lng: 139.776,
    skyTop: '#072a45',
    skyBottom: '#0ea5e9',
    fogColor: '#0c4a6e',
    deskColor: '#0e2c3e',
    gridColor: '#1b6485',
    keyLight: '#fffbeb',
    rimLight: '#38bdf8',
    rugColor: 0x0f4c6b,
  },
  office_room: {
    label: 'Office Room',
    subtitle: 'Executive desk, whiteboard & Workspace station',
    city: 'Marunouchi, Tokyo',
    lat: 35.6812,
    lng: 139.7671,
    skyTop: '#0c1322',
    skyBottom: '#1e293b',
    fogColor: '#161e2e',
    deskColor: '#171d29',
    gridColor: '#334155',
    keyLight: '#f8fafc',
    rimLight: '#6366f1',
    rugColor: 0x1e293b,
  },
  cooking_room: {
    label: 'Cooking Kitchen',
    subtitle: 'Culinary island, stovetop glow & dining spot',
    city: 'Osaka, Japan',
    lat: 34.6937,
    lng: 135.5023,
    skyTop: '#1f130d',
    skyBottom: '#3b2116',
    fogColor: '#291710',
    deskColor: '#261a14',
    gridColor: '#5c3c2a',
    keyLight: '#fff7ed',
    rimLight: '#f97316',
    rugColor: 0x432517,
  },
  cosplay_atelier: {
    label: 'Cosplay Atelier',
    subtitle: 'Dress mannequin, fabric bolts & sewing studio',
    city: 'Ikebukuro, Tokyo',
    lat: 35.7295,
    lng: 139.7109,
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
    label: 'Gaming Room',
    subtitle: 'Dual neon monitors, arcade floor & RGB rig',
    city: 'Akihabara, Tokyo',
    lat: 35.7023,
    lng: 139.7745,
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
    city: 'Kyoto, Japan',
    lat: 35.0116,
    lng: 135.7681,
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
    subtitle: 'Warm oak desk, textbooks & brass study lamp',
    city: 'Seattle, WA',
    lat: 47.6062,
    lng: -122.3321,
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
    label: 'Idol & YouTube Stage',
    subtitle: 'Spotlight rig, vlog camera & dance floor',
    city: 'Los Angeles, CA',
    lat: 34.0522,
    lng: -118.2437,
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

export const MARIN_MODES: Record<
  MarinModeId,
  {
    label: string;
    shortLabel: string;
    description: string;
    recommendedRoom: WallpaperThemeId;
    recommendedOutfit: MarinOutfitId;
    defaultAction: MarinActionType;
  }
> = {
  companion: {
    label: 'Desktop Companion',
    shortLabel: 'Companion',
    description: 'Follows your cursor, chats playfully, and explores your desktop.',
    recommendedRoom: 'desktop_hood',
    recommendedOutfit: 'school_uniform',
    defaultAction: 'wave',
  },
  romantic_partner: {
    label: 'Romantic & Teasing',
    shortLabel: 'Romantic ♥',
    description: 'Affectionate, flirty & playfully naughty rom-com mode on Sakura Terrace.',
    recommendedRoom: 'sakura_balcony',
    recommendedOutfit: 'cozy_hoodie',
    defaultAction: 'twirl_pose',
  },
  gamer_buddy: {
    label: 'Gaming Room Co-Op',
    shortLabel: 'Gamer',
    description: 'Plays physical Snake, Room Chase & 5 gesture games right on the 3D floor.',
    recommendedRoom: 'gaming_loft',
    recommendedOutfit: 'black_lobelia',
    defaultAction: 'game_play',
  },
  autonomous_agent: {
    label: 'Autonomous Robot',
    shortLabel: 'Autonomous',
    description: 'Follows her real Time + Weather schedule, studies, eats, films YouTube & acts freely.',
    recommendedRoom: 'desktop_hood',
    recommendedOutfit: 'school_uniform',
    defaultAction: 'clean_work',
  },
  workspace_secretary: {
    label: 'Office Secretary',
    shortLabel: 'Office',
    description: 'Heads to the Office Room in blazer attire to triage Gmail, Drive, Meet & Forms.',
    recommendedRoom: 'office_room',
    recommendedOutfit: 'office_blazer',
    defaultAction: 'type_work',
  },
  livestream_idol: {
    label: 'YouTuber & Streamer',
    shortLabel: 'Creator',
    description: 'Records her daily YouTube video and broadcasts solo or co-hosted live streams.',
    recommendedRoom: 'stage_concert',
    recommendedOutfit: 'shizuku_gothic',
    defaultAction: 'stream_host',
  },
  pool_relax: {
    label: 'Poolside Bikini',
    shortLabel: 'Pool Mode',
    description: 'Switches to the Rooftop Pool in resort swimwear to relax and check UV forecasts.',
    recommendedRoom: 'swimming_pool',
    recommendedOutfit: 'pool_bikini',
    defaultAction: 'swim_relax',
  },
  chef_care: {
    label: 'Cooking & Dining',
    shortLabel: 'Chef & Eat',
    description: 'Cooks meals in the Kitchen with apron attire and enjoys breakfast, lunch, or dinner.',
    recommendedRoom: 'cooking_room',
    recommendedOutfit: 'chef_apron',
    defaultAction: 'eat_meal',
  },
};
