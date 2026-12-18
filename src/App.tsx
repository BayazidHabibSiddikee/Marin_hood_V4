import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import type { User } from 'firebase/auth';
import { Heart, LayoutGrid, Layers, LogIn, LogOut, Radio } from 'lucide-react';
import { MarinDesktopScene } from './three/MarinDesktopScene';
import type { SpatialHitAction } from './three/webxrSpatialWindows';
import {
  INITIAL_DESKTOP_ITEMS,
  INITIAL_LIVESTREAM_STATE,
  INITIAL_MUSIC_STATE,
  INITIAL_TV_STATE,
  MARIN_MODES,
  MARIN_OUTFITS,
  WORKSPACE_ROOMS,
} from './data/initialDesktop';
import type {
  CameraPresetId,
  CapturedPhoto,
  ChatMessage,
  DailyScheduleSlot,
  DesktopItem,
  DesktopMutationEvent,
  LivestreamState,
  MarinActionType,
  MarinModeId,
  MarinMood,
  MarinOutfitId,
  MusicState,
  OpenWindow,
  PendingWorkspaceAction,
  PhotoFilterId,
  PhysicalGameOverlay,
  RoomWallSettings,
  RoomWeatherData,
  SceneLightingSettings,
  TvCitation,
  TvState,
  WallArtSlotId,
  WallpaperThemeId,
  WindowType,
  WorkspaceHubTab,
  YoutubeVideoEntry,
} from './types/desktop';
import { DesktopWindows } from './components/DesktopWindows';
import { BottomDock } from './components/BottomDock';
import { ScratchpadMemoWidget } from './components/ScratchpadMemoWidget';
import { WorkspaceConfirmModal } from './components/WorkspaceConfirmModal';
import type { WorkspaceSnapshot } from './components/WorkspaceHubPanel';
import { soundEngine } from './utils/sound';
import { WebcamMirrorTracker } from './utils/mirrorTracker';
import { speakMarinVoice, stopMarinVoice } from './utils/voiceSpeech';
import {
  buildEffectiveGrade,
  PHOTO_FILTER_PRESETS,
  type GradeOverrides,
} from './utils/photoFilters';
import { DEFAULT_SCENE_LIGHTING } from './utils/sceneLighting';
import { DEFAULT_WALL_SETTINGS, normalizeWallSettings } from './utils/wallFinishes';
import {
  buildDailySchedule,
  getActiveScheduleSlot,
  type SimulatedWeatherPreset,
} from './utils/dailySchedule';
import {
  clearCachedToken,
  googleSignIn,
  initWorkspaceAuth,
  workspaceLogout,
} from './utils/workspaceAuth';

const STORAGE_KEY = 'marin_os_items_v2';
const TV_STORAGE_KEY = 'marin_os_tv_v2';
const THEME_STORAGE_KEY = 'marin_os_room_v3';
const WALL_STORAGE_KEY = 'marin_os_walls_v1';
const OUTFIT_STORAGE_KEY = 'marin_os_outfit_v2';
const MODE_STORAGE_KEY = 'marin_os_mode_v1';
const PHOTOS_STORAGE_KEY = 'marin_os_photos_v1';
const SCRATCHPAD_FILE_KEY = 'marin_os_scratchpad_file_v1';
const SCRATCHPAD_COLLAPSED_KEY = 'marin_os_scratchpad_collapsed_v1';

const WINDOW_DEFAULTS: Record<WindowType, { width: number; height: number }> = {
  workspace: { width: 470, height: 500 },
  livestream: { width: 440, height: 490 },
  games: { width: 460, height: 510 },
  youtube_creator: { width: 460, height: 510 },
  schedule: { width: 450, height: 490 },
  camera_booth: { width: 470, height: 530 },
  tv_browser: { width: 470, height: 470 },
  studio: { width: 460, height: 500 },
  brain: { width: 430, height: 460 },
  explorer: { width: 400, height: 410 },
  editor: { width: 430, height: 400 },
  weather: { width: 400, height: 410 },
};

const WINDOW_TITLES: Record<WindowType, string> = {
  workspace: 'Google Workspace Hub',
  livestream: 'Live Stream Studio',
  games: 'Gaming Room (7 Physical Games)',
  youtube_creator: 'Daily YouTube Creator Studio',
  schedule: 'Time & Weather Routine',
  camera_booth: 'Photo Filters & Screenshots',
  explorer: 'Desktop Files',
  editor: 'Editor',
  tv_browser: "Marin's TV Browser",
  studio: 'Modes, Rooms & Dress',
  brain: 'Marin AGI Brain',
  weather: 'Room Weather Forecast',
};

const HEADPAT_LINES = [
  'Ehehe~ Keep patting me like that and I’m gonna fall even harder for you~',
  'Muu~ Patting my hair out of nowhere?! Okay fine... don’t stop though!',
  'Your hand feels so warm... stay close to me a little longer, okay?',
];

const HAND_LINES = [
  'Gotcha! Interlocked fingers — oops, did I make your heart skip~?',
  'Tag! Wanna play 3D Snake or film today’s YouTube vlog together?',
];

const BODY_LINES = [
  'Kyaa! Hey, poking me out of nowhere is so naughty!! ...Do you want attention?',
  'Tease me all you want, I’ll just blush and tease you right back~',
];

function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /[?&]v=([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<MarinDesktopScene | null>(null);
  const mirrorTrackerRef = useRef<WebcamMirrorTracker | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const topZRef = useRef(20);

  // Optional Google Workspace Authentication State (never blocks Marin OS)
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [workspaceUser, setWorkspaceUser] = useState<User | null>(null);
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<WorkspaceHubTab>('gmail');
  const [pendingWorkspaceAction, setPendingWorkspaceAction] =
    useState<PendingWorkspaceAction | null>(null);
  const [workspaceSnapshot, setWorkspaceSnapshot] = useState<WorkspaceSnapshot>({
    connected: false,
    recentEmails: [],
    recentDriveFiles: [],
    recentForms: [],
  });

  const [items, setItems] = useState<DesktopItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        let parsed = JSON.parse(saved) as DesktopItem[];
        const hadDeskMemo = parsed.some((it) => it.id === 'desk-memo');
        for (const seedId of [
          'desk-clock',
          'desk-weather',
          'desk-memo',
          'app-workspace',
          'app-livestream',
          'app-games',
          'app-youtube',
          'app-schedule',
          'app-camera',
        ]) {
          const seedItem = INITIAL_DESKTOP_ITEMS.find((it) => it.id === seedId);
          if (seedItem && !parsed.some((it) => it.id === seedId)) {
            parsed = [...parsed, seedItem];
          }
        }
        if (!hadDeskMemo) {
          const scratchSeed = INITIAL_DESKTOP_ITEMS.find((it) => it.id === 'file-scratchpad');
          if (scratchSeed && !parsed.some((it) => it.id === 'file-scratchpad')) {
            parsed = [...parsed, scratchSeed];
          }
        }
        return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_DESKTOP_ITEMS;
  });

  const [tvState, setTvState] = useState<TvState>(() => {
    try {
      const saved = localStorage.getItem(TV_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<TvState>;
        return {
          ...INITIAL_TV_STATE,
          ...parsed,
          mode: parsed.mode === 'livestream' ? 'browser' : parsed.mode ?? 'browser',
          loading: false,
        };
      }
    } catch {
      // ignore
    }
    return INITIAL_TV_STATE;
  });

  const [wallpaperTheme, setWallpaperTheme] = useState<WallpaperThemeId>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as WallpaperThemeId | null;
      if (saved && WORKSPACE_ROOMS[saved]) return saved;
    } catch {
      // ignore
    }
    return 'desktop_hood';
  });

  const [wallSettings, setWallSettings] = useState<RoomWallSettings>(() => {
    try {
      const raw = localStorage.getItem(WALL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<RoomWallSettings>;
        if (parsed && parsed.finishId) {
          return normalizeWallSettings(parsed);
        }
      }
    } catch {
      // ignore
    }
    return normalizeWallSettings(DEFAULT_WALL_SETTINGS);
  });
  const [focusedWallArtSlot, setFocusedWallArtSlot] = useState<WallArtSlotId | null>(null);

  const [outfit, setOutfit] = useState<MarinOutfitId>(() => {
    try {
      const saved = localStorage.getItem(OUTFIT_STORAGE_KEY) as MarinOutfitId | null;
      if (saved && MARIN_OUTFITS[saved]) return saved;
    } catch {
      // ignore
    }
    return 'school_uniform';
  });

  const [marinMode, setMarinMode] = useState<MarinModeId>(() => {
    try {
      const saved = localStorage.getItem(MODE_STORAGE_KEY) as MarinModeId | null;
      if (saved && MARIN_MODES[saved]) return saved;
    } catch {
      // ignore
    }
    return 'companion';
  });

  const [musicState, setMusicState] = useState<MusicState>(INITIAL_MUSIC_STATE);
  const [livestreamState, setLivestreamState] = useState<LivestreamState>(
    INITIAL_LIVESTREAM_STATE
  );
  const [weatherData, setWeatherData] = useState<RoomWeatherData | null>(null);
  const [useFahrenheit, setUseFahrenheit] = useState(false);
  const [customCoords, setCustomCoords] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  const [activeCamera, setActiveCamera] = useState<CameraPresetId>('desktop');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [scratchpadFileId, setScratchpadFileId] = useState<string>(() => {
    try {
      return localStorage.getItem(SCRATCHPAD_FILE_KEY) || 'file-scratchpad';
    } catch {
      return 'file-scratchpad';
    }
  });
  const [memoCollapsed, setMemoCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SCRATCHPAD_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [memoFocusSignal, setMemoFocusSignal] = useState(0);
  const [muted, setMuted] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [xrMode, setXrMode] = useState<'none' | 'vr' | 'ar'>('none');
  const [xrGestureLabel, setXrGestureLabel] = useState<string | null>(null);
  const [xrSupport, setXrSupport] = useState<{ vr: boolean; ar: boolean }>({
    vr: false,
    ar: false,
  });
  const [photoFilterId, setPhotoFilterId] = useState<PhotoFilterId>('natural');
  const [photoIntensity, setPhotoIntensity] = useState(1);
  const [photoOverrides, setPhotoOverrides] = useState<GradeOverrides>({});
  const [capturedPhotos, setCapturedPhotos] = useState<CapturedPhoto[]>(() => {
    try {
      const saved = localStorage.getItem(PHOTOS_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as CapturedPhoto[];
    } catch {
      // ignore
    }
    return [];
  });
  const [shutterFlash, setShutterFlash] = useState(false);
  const [sceneLighting, setSceneLighting] = useState<SceneLightingSettings>(
    DEFAULT_SCENE_LIGHTING
  );

  const effectivePhotoGrade = useMemo(
    () => buildEffectiveGrade(photoFilterId, photoIntensity, photoOverrides),
    [photoFilterId, photoIntensity, photoOverrides]
  );

  const [autonomousMode, setAutonomousMode] = useState(true);
  const [autoSchedule, setAutoSchedule] = useState(true);
  const [simWeather, setSimWeather] = useState<SimulatedWeatherPreset>('live');
  const [simHour, setSimHour] = useState<number | null>(null);
  const lastScheduleSlotRef = useRef<string | null>(null);
  const [mirrorEnabled, setMirrorEnabled] = useState(false);
  const [mirrorError, setMirrorError] = useState<string | null>(null);
  const [affection, setAffection] = useState(55);
  const [speech, setSpeech] = useState(
    'Hey cutie~ Welcome to Marin OS! Talk to me with your mic, try VR/AR mode, or play 7 physical games together!'
  );
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const [windows, setWindows] = useState<OpenWindow[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'marin',
      text: 'Hii! Welcome to Marin OS! I can manage your Gmail, Drive, Meet & Forms (with your confirmation), host solo or co-host live streams, switch between 9 rooms & 6 modes, and dance to your music!',
      timestamp: 'Now',
    },
  ]);
  const [brainLoading, setBrainLoading] = useState(false);
  const [brainError, setBrainError] = useState<string | null>(null);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const tvRef = useRef(tvState);
  tvRef.current = tvState;
  const musicRef = useRef(musicState);
  musicRef.current = musicState;
  const livestreamRef = useRef(livestreamState);
  livestreamRef.current = livestreamState;
  const weatherRef = useRef(weatherData);
  weatherRef.current = weatherData;
  const useFahrenheitRef = useRef(useFahrenheit);
  useFahrenheitRef.current = useFahrenheit;
  const themeRef = useRef(wallpaperTheme);
  themeRef.current = wallpaperTheme;
  const outfitRef = useRef(outfit);
  outfitRef.current = outfit;
  const modeRef = useRef(marinMode);
  modeRef.current = marinMode;
  const affectionRef = useRef(affection);
  affectionRef.current = affection;
  const tokenRef = useRef(workspaceToken);
  tokenRef.current = workspaceToken;
  const userRef = useRef(workspaceUser);
  userRef.current = workspaceUser;
  const snapshotRef = useRef(workspaceSnapshot);
  snapshotRef.current = workspaceSnapshot;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const voiceReplyRef = useRef(voiceReplyEnabled);
  voiceReplyRef.current = voiceReplyEnabled;
  const effectiveGradeRef = useRef(effectivePhotoGrade);
  effectiveGradeRef.current = effectivePhotoGrade;
  const lightingRef = useRef(sceneLighting);
  lightingRef.current = sceneLighting;
  const wallSettingsRef = useRef(wallSettings);
  wallSettingsRef.current = wallSettings;

  // Initialize Firebase + Google Workspace OAuth silently without blocking startup
  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (user, token) => {
        setWorkspaceUser(user);
        setWorkspaceToken(token);
      },
      (existingUser) => {
        setWorkspaceUser(existingUser);
        setWorkspaceToken(null);
      }
    );
    return () => unsub();
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    setIsSigningIn(true);
    try {
      const { user, accessToken } = await googleSignIn();
      setWorkspaceUser(user);
      setWorkspaceToken(accessToken);
      setSpeech(`Connected Google Workspace (${user.email || 'Account'})!`);
    } catch (err) {
      setSpeech(
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.'
      );
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const handleWorkspaceUnauthorized = useCallback(() => {
    clearCachedToken();
    setWorkspaceToken(null);
    setSpeech('Google Workspace token expired — click Connect Google whenever you need it.');
  }, []);

  const handleSignOut = useCallback(async () => {
    await workspaceLogout();
    setWorkspaceToken(null);
    setWorkspaceUser(null);
    setWorkspaceSnapshot({
      connected: false,
      recentEmails: [],
      recentDriveFiles: [],
      recentForms: [],
    });
    setSpeech('Signed out of Google Workspace — Marin OS keeps running normally!');
  }, []);

  // Listen for Google Maps Platform quota events
  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const fetchWeatherForCoords = useCallback(
    async (lat: number, lng: number, roomLabel: string, locationLabel: string) => {
      setWeatherData((prev) => ({
        locationLabel,
        roomLabel,
        latitude: lat,
        longitude: lng,
        isDaytime: prev?.isDaytime ?? true,
        conditionType: prev?.conditionType ?? 'CLEAR',
        conditionText: prev?.conditionText ?? 'Loading...',
        tempC: prev?.tempC ?? 0,
        feelsLikeC: prev?.feelsLikeC ?? 0,
        humidity: prev?.humidity ?? 0,
        windKmh: prev?.windKmh ?? 0,
        uvIndex: prev?.uvIndex ?? 0,
        precipChance: prev?.precipChance ?? 0,
        forecast: prev?.forecast ?? [],
        updatedAt: new Date().toISOString(),
        loading: true,
        error: null,
      }));

      try {
        const params = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
          roomLabel,
          locationLabel,
        });
        const resp = await fetch(`/api/weather?${params.toString()}`);
        const data = await resp.json().catch(() => ({}));

        if (resp.status === 429 || data?.error?.status === 'RESOURCE_EXHAUSTED') {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          throw new Error('Weather API quota reached.');
        }

        if (!resp.ok) {
          throw new Error(data?.error?.message || `Weather error (${resp.status})`);
        }

        setWeatherData({
          ...(data as RoomWeatherData),
          loading: false,
          error: null,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load weather forecast.';
        setWeatherData((prev) =>
          prev
            ? { ...prev, loading: false, error: msg }
            : {
                locationLabel,
                roomLabel,
                latitude: lat,
                longitude: lng,
                isDaytime: true,
                conditionType: 'CLEAR',
                conditionText: 'Unavailable',
                tempC: 0,
                feelsLikeC: 0,
                humidity: 0,
                windKmh: 0,
                uvIndex: 0,
                precipChance: 0,
                forecast: [],
                updatedAt: new Date().toISOString(),
                loading: false,
                error: msg,
              }
        );
      }
    },
    []
  );

  // Sync live weather when room changes (or custom location is active)
  useEffect(() => {
    const room = WORKSPACE_ROOMS[wallpaperTheme] ?? WORKSPACE_ROOMS.desktop_hood;
    if (customCoords) {
      fetchWeatherForCoords(customCoords.lat, customCoords.lng, room.label, customCoords.label);
    } else {
      fetchWeatherForCoords(room.lat, room.lng, room.label, room.city);
    }
  }, [wallpaperTheme, customCoords, fetchWeatherForCoords]);

  useEffect(() => {
    sceneRef.current?.setWeatherData(weatherData, useFahrenheit);
  }, [weatherData, useFahrenheit]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
    sceneRef.current?.syncDesktopItems(items);
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(TV_STORAGE_KEY, JSON.stringify(tvState));
    } catch {
      // ignore
    }
    sceneRef.current?.setTvState(tvState);
  }, [tvState]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, wallpaperTheme);
    } catch {
      // ignore
    }
    sceneRef.current?.setWallpaperTheme(wallpaperTheme);
  }, [wallpaperTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(OUTFIT_STORAGE_KEY, outfit);
    } catch {
      // ignore
    }
    sceneRef.current?.setMarinOutfit(outfit);
  }, [outfit]);

  useEffect(() => {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, marinMode);
    } catch {
      // ignore
    }
  }, [marinMode]);

  useEffect(() => {
    sceneRef.current?.setPhotoGrade(effectivePhotoGrade);
  }, [effectivePhotoGrade]);

  useEffect(() => {
    sceneRef.current?.setSceneLighting(sceneLighting);
  }, [sceneLighting]);

  useEffect(() => {
    try {
      localStorage.setItem(WALL_STORAGE_KEY, JSON.stringify(wallSettings));
    } catch {
      // ignore quota overflow
    }
    sceneRef.current?.setRoomWallSettings(wallSettings);
  }, [wallSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(PHOTOS_STORAGE_KEY, JSON.stringify(capturedPhotos.slice(0, 8)));
    } catch {
      // ignore quota overflow
    }
  }, [capturedPhotos]);

  useEffect(() => {
    try {
      localStorage.setItem(SCRATCHPAD_FILE_KEY, scratchpadFileId);
    } catch {
      // ignore
    }
  }, [scratchpadFileId]);

  useEffect(() => {
    try {
      localStorage.setItem(SCRATCHPAD_COLLAPSED_KEY, String(memoCollapsed));
    } catch {
      // ignore
    }
  }, [memoCollapsed]);

  useEffect(() => {
    sceneRef.current?.setLivestreamRig(livestreamState.isLive);
  }, [livestreamState.isLive]);

  useEffect(() => {
    sceneRef.current?.syncSpatialWindows({
      windows,
      themeId: wallpaperTheme,
      outfitId: outfit,
      modeId: marinMode,
      tvState,
      livestreamState,
      weatherData,
      useFahrenheit,
      latestSpeech: speech,
      activeGestureLabel: xrGestureLabel,
    });
  }, [
    windows,
    wallpaperTheme,
    outfit,
    marinMode,
    tvState,
    livestreamState,
    weatherData,
    useFahrenheit,
    speech,
    xrGestureLabel,
  ]);

  // Real-time beat-sync dancer loop
  useEffect(() => {
    if (!musicState.isPlaying) {
      sceneRef.current?.setMusicState({ ...musicState, beatEnergy: 0 });
      return;
    }

    const interval = window.setInterval(() => {
      let energy = 0.5;
      if (musicRef.current.source === 'local_audio') {
        energy = soundEngine.readLocalAudioBeatEnergy();
      } else if (musicRef.current.source === 'synth_beat') {
        energy = soundEngine.readSynthBeatEnergy();
      } else if (musicRef.current.source === 'youtube') {
        const t = performance.now() / 1000;
        energy = 0.38 + 0.58 * Math.pow(Math.abs(Math.sin(t * 6.28)), 1.6);
      }

      const nextState: MusicState = { ...musicRef.current, beatEnergy: energy };
      sceneRef.current?.setMusicState(nextState);
      setMusicState((prev) =>
        prev.isPlaying ? { ...prev, beatEnergy: energy } : prev
      );
    }, 65);

    return () => window.clearInterval(interval);
  }, [musicState.isPlaying, musicState.source]);

  // Window Manager operations
  const openWindow = useCallback(
    (type: WindowType, title?: string, itemId?: string) => {
      setWindows((prev) => {
        const existing = prev.find((w) => w.type === type);
        topZRef.current += 1;
        if (existing) {
          return prev.map((w) =>
            w.id === existing.id
              ? {
                  ...w,
                  title: title || w.title,
                  itemId: itemId ?? w.itemId,
                  minimized: false,
                  zIndex: topZRef.current,
                }
              : w
          );
        }

        const defs = WINDOW_DEFAULTS[type];
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
        const offset = (prev.length % 5) * 34;
        const maxX = Math.max(20, vw - defs.width - 20);
        const maxY = Math.max(62, vh - defs.height - 140);
        const x = Math.min(maxX, 24 + offset);
        const y = Math.min(maxY, 64 + offset);

        const nextWin: OpenWindow = {
          id: `${type}-${Date.now()}`,
          title: title || WINDOW_TITLES[type],
          type,
          itemId,
          x,
          y,
          width: Math.min(defs.width, vw - 24),
          height: Math.min(defs.height, vh - 140),
          zIndex: topZRef.current,
          minimized: false,
          maximized: false,
        };
        return [...prev, nextWin];
      });
    },
    []
  );

  const focusWindow = useCallback((id: string) => {
    topZRef.current += 1;
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, minimized: false, zIndex: topZRef.current } : w))
    );
  }, []);

  const moveWindow = useCallback((id: string, x: number, y: number) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, x, y } : w)));
  }, []);

  const resizeWindow = useCallback((id: string, width: number, height: number) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, width, height } : w)));
  }, []);

  const minimizeWindow = useCallback((id: string) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, minimized: true } : w)));
  }, []);

  const toggleMaximizeWindow = useCallback((id: string) => {
    topZRef.current += 1;
    setWindows((prev) =>
      prev.map((w) =>
        w.id === id ? { ...w, maximized: !w.maximized, zIndex: topZRef.current } : w
      )
    );
  }, []);

  const cascadeWindows = useCallback(() => {
    setWindows((prev) =>
      prev.map((w, idx) => {
        topZRef.current += 1;
        const defs = WINDOW_DEFAULTS[w.type];
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
        return {
          ...w,
          minimized: false,
          maximized: false,
          x: Math.min(Math.max(20, vw - defs.width - 20), 28 + idx * 32),
          y: Math.min(Math.max(62, vh - defs.height - 140), 64 + idx * 28),
          width: Math.min(defs.width, vw - 24),
          height: Math.min(defs.height, vh - 140),
          zIndex: topZRef.current,
        };
      })
    );
  }, []);

  const tileWindows = useCallback(() => {
    setWindows((prev) => {
      if (prev.length === 0) return prev;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
      const cols = prev.length === 1 ? 1 : prev.length <= 4 ? 2 : 3;
      const rows = Math.ceil(prev.length / cols);
      const areaW = vw - 36;
      const areaH = vh - 165;
      const tileW = Math.max(320, Math.floor((areaW - (cols - 1) * 12) / cols));
      const tileH = Math.max(240, Math.floor((areaH - (rows - 1) * 12) / rows));

      return prev.map((w, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        topZRef.current += 1;
        return {
          ...w,
          minimized: false,
          maximized: false,
          x: 18 + c * (tileW + 12),
          y: 62 + r * (tileH + 12),
          width: tileW,
          height: tileH,
          zIndex: topZRef.current,
        };
      });
    });
  }, []);

  // Livestream controls
  const triggerStreamTick = useCallback(async (userMessage?: string) => {
    const ls = livestreamRef.current;
    if (!ls.isLive) return;
    try {
      const resp = await fetch('/api/livestream/tick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: ls.title,
          topic: ls.topic,
          mode: ls.mode,
          userMessage,
          room: themeRef.current,
        }),
      });
      if (!resp.ok) return;
      const data = await resp.json();
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const viewerMsg = {
        id: `v-${Date.now()}`,
        author: String(data.viewerAuthor || 'viewer_42'),
        role: 'viewer' as const,
        text: String(data.viewerMessage || 'Awesome stream!'),
        timestamp: nowTime,
      };
      const marinReplyText = String(data.marinReply || 'Thank you so much for watching!');
      const marinMsg = {
        id: `m-${Date.now() + 1}`,
        author: 'Marin Kitagawa',
        role: 'marin' as const,
        text: marinReplyText,
        timestamp: nowTime,
      };

      setLivestreamState((prev) =>
        prev.isLive
          ? {
              ...prev,
              viewerCount: prev.viewerCount + Math.floor(Math.random() * 11) + 2,
              chat: [...prev.chat.slice(-36), viewerMsg, marinMsg],
            }
          : prev
      );

      sceneRef.current?.commandMarin(
        (data.action as MarinActionType) || 'stream_host',
        (data.mood as MarinMood) || 'excited'
      );
      setSpeech(marinReplyText);
    } catch {
      // silent background stream tick failure
    }
  }, []);

  const handleStartStream = useCallback(
    (mode: 'solo' | 'with_user', title: string, topic: string) => {
      soundEngine.playHeadpat();
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const intro =
        mode === 'solo'
          ? `Hey chat!! Going live solo on "${title}" — ask me anything!`
          : `We’re live together!! Say hi to my co-host everyone~`;
      setLivestreamState((prev) => ({
        ...prev,
        isLive: true,
        mode,
        title,
        topic,
        viewerCount: mode === 'solo' ? 148 : 224,
        startedAt: new Date().toISOString(),
        chat: [
          {
            id: `host-${Date.now()}`,
            author: 'Marin Kitagawa',
            role: 'marin',
            text: intro,
            timestamp: nowTime,
          },
        ],
      }));
      setTvState((prev) => ({
        ...prev,
        isOn: true,
        mode: 'livestream',
        title,
        summary: `${mode === 'solo' ? 'Marin Solo' : 'Co-Host'} Live Stream · ${topic}`,
        error: null,
      }));
      sceneRef.current?.commandMarin('stream_host', 'excited');
      setSpeech(intro);
      openWindow('livestream', 'Live Stream Studio');
    },
    [openWindow]
  );

  const handleStopStream = useCallback(() => {
    soundEngine.playTap(360);
    setLivestreamState((prev) => ({
      ...prev,
      isLive: false,
      viewerCount: 0,
    }));
    setTvState((prev) =>
      prev.mode === 'livestream'
        ? {
            ...prev,
            mode: 'browser',
            title: 'Live Stream Ended',
            summary: 'Thanks for watching! Ready for web browsing or music.',
          }
        : prev
    );
    sceneRef.current?.commandMarin('wave', 'happy');
    setSpeech('Stream wrapped up! That was so fun~');
  }, []);

  const handleSendStreamMessage = useCallback(
    (text: string) => {
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLivestreamState((prev) => ({
        ...prev,
        chat: [
          ...prev.chat.slice(-37),
          {
            id: `cohost-${Date.now()}`,
            author: userRef.current?.displayName || 'You',
            role: 'user',
            text,
            timestamp: nowTime,
          },
        ],
      }));
      void triggerStreamTick(text);
    },
    [triggerStreamTick]
  );

  // Automatic stream chat heartbeat while live
  useEffect(() => {
    if (!livestreamState.isLive) return;
    const initialTimer = window.setTimeout(() => {
      void triggerStreamTick();
    }, 2400);
    const loop = window.setInterval(() => {
      void triggerStreamTick();
    }, 16000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(loop);
    };
  }, [livestreamState.isLive, triggerStreamTick]);

  // Mode Switcher
  const handleChangeMode = useCallback(
    (mode: MarinModeId) => {
      const cfg = MARIN_MODES[mode];
      if (!cfg) return;
      soundEngine.playHeadpat();
      setMarinMode(mode);
      setWallpaperTheme(cfg.recommendedRoom);
      setOutfit(cfg.recommendedOutfit);
      sceneRef.current?.commandMarin(cfg.defaultAction, 'excited');
      setSpeech(`${cfg.label} activated! Switching room to ${WORKSPACE_ROOMS[cfg.recommendedRoom].label}.`);

      if (mode === 'autonomous_agent') {
        setAutonomousMode(true);
      } else if (mode === 'workspace_secretary') {
        openWindow('workspace', 'Google Workspace Hub');
      } else if (mode === 'livestream_idol') {
        if (!livestreamRef.current.isLive) {
          handleStartStream('solo', 'Marin Idol Room Live!', 'Dancing, cosplay & chatting live');
        } else {
          openWindow('livestream', 'Live Stream Studio');
        }
      }
    },
    [handleStartStream, openWindow]
  );

  const handleOpenItem = useCallback(
    (itemId: string, walkMarinFirst = true) => {
      const target = itemsRef.current.find((it) => it.id === itemId);
      if (!target) return;

      const triggerAction = () => {
        soundEngine.playTap(target.kind === 'tv' ? 380 : 580);
        if (target.kind === 'clock') {
          const now = new Date();
          const formatted = now.toLocaleString([], {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
          sceneRef.current?.commandMarin('wave', 'happy');
          setSpeech(`Table Clock says it’s ${formatted}!`);
          return;
        }
        if (target.kind === 'memo') {
          setMemoCollapsed(false);
          setMemoFocusSignal((s) => s + 1);
          sceneRef.current?.commandMarin('wave', 'happy');
          setSpeech('Opened your Quick Scratchpad Memo — notes auto-save to Desktop Files!');
          return;
        }
        if (target.kind === 'weather') {
          const w = weatherRef.current;
          if (w && !w.loading && !w.error) {
            const temp = useFahrenheitRef.current
              ? `${Math.round((w.tempC * 9) / 5 + 32)}°F`
              : `${Math.round(w.tempC)}°C`;
            setSpeech(
              `Outside ${w.roomLabel} (${w.locationLabel}), it’s ${temp} and ${w.conditionText}!`
            );
          } else {
            setSpeech('Checking the live room weather forecast on my desk!');
          }
          sceneRef.current?.commandMarin('wave', 'happy');
          openWindow('weather', 'Room Weather Forecast', target.id);
          return;
        }
        if (target.kind === 'tv' || target.appType === 'tv_browser') {
          openWindow('tv_browser', "Marin's TV Browser", target.id);
        } else if (target.appType === 'workspace') {
          openWindow('workspace', 'Google Workspace Hub', target.id);
        } else if (target.appType === 'livestream') {
          openWindow('livestream', 'Live Stream Studio', target.id);
        } else if (target.appType === 'games') {
          openWindow('games', 'Gaming Room (7 Physical Games)', target.id);
        } else if (target.appType === 'youtube_creator') {
          openWindow('youtube_creator', 'Daily YouTube Creator Studio', target.id);
        } else if (target.appType === 'schedule') {
          openWindow('schedule', 'Time & Weather Routine', target.id);
        } else if (target.appType === 'camera_booth') {
          openWindow('camera_booth', 'Photo Filters & Screenshots', target.id);
        } else if (target.kind === 'folder' || target.appType === 'explorer') {
          openWindow('explorer', 'Desktop Files', target.id);
        } else if (target.appType === 'studio') {
          openWindow('studio', 'Modes, Rooms & Dress', target.id);
        } else {
          openWindow('editor', target.name, target.id);
        }
      };

      if (walkMarinFirst && sceneRef.current) {
        const topTarget =
          target.parentId !== null
            ? itemsRef.current.find((p) => p.id === target.parentId) ?? target
            : target;
        setSpeech(
          target.kind === 'clock'
            ? 'Checking the clock on my table...'
            : target.kind === 'weather'
            ? 'Checking the weather station on my desk...'
            : target.kind === 'memo'
            ? 'Heading over to the scratchpad on my desk...'
            : `Walking over to ${target.name}...`
        );
        sceneRef.current.moveMarinToItem(topTarget, () => {
          if (target.kind !== 'clock' && target.kind !== 'weather' && target.kind !== 'memo') {
            setSpeech(`Opened ${target.name}!`);
          }
          triggerAction();
        });
      } else {
        triggerAction();
      }
    },
    [openWindow]
  );

  const handleTouchMarin = useCallback((zone: 'head' | 'body' | 'hand') => {
    if (zone === 'head') {
      soundEngine.playHeadpat();
      setAffection((a) => Math.min(100, a + 3));
      setSpeech(HEADPAT_LINES[Math.floor(Math.random() * HEADPAT_LINES.length)]);
    } else if (zone === 'hand') {
      soundEngine.playTap(720);
      setAffection((a) => Math.min(100, a + 2));
      setSpeech(HAND_LINES[Math.floor(Math.random() * HAND_LINES.length)]);
    } else {
      soundEngine.playTap(460);
      setAffection((a) => Math.min(100, a + 1));
      setSpeech(BODY_LINES[Math.floor(Math.random() * BODY_LINES.length)]);
    }
  }, []);

  const spatialActionHandlerRef = useRef<(action: SpatialHitAction) => void>(() => {});
  spatialActionHandlerRef.current = (action: SpatialHitAction) => {
    soundEngine.playTap(640);
    if (action.kind === 'open_window') {
      openWindow(action.windowType, WINDOW_TITLES[action.windowType]);
      setSpeech(`Opened ${WINDOW_TITLES[action.windowType]} in VR/AR space!`);
      return;
    }
    if (action.kind === 'focus_window') {
      focusWindow(action.windowId);
      return;
    }
    if (action.kind === 'minimize_window') {
      minimizeWindow(action.windowId);
      return;
    }
    if (action.kind === 'close_window') {
      setWindows((prev) => prev.filter((w) => w.id !== action.windowId));
      return;
    }
    if (action.kind === 'marin_dance') {
      setAffection((a) => Math.min(100, a + 2));
      setSpeech('Dancing right here beside you in VR/AR~');
      return;
    }
    if (action.kind === 'capture_photo') {
      handleCapture3dPhoto();
      return;
    }
    if (action.kind === 'toggle_hand_menu_pin') {
      setSpeech('Toggled Holographic Hand Menu pin / follow-hand mode!');
      return;
    }
    if (action.kind === 'toggle_hand_menu_open') {
      return;
    }
    if (action.kind === 'window_action') {
      const { windowType, slot, windowId } = action;
      focusWindow(windowId);
      if (windowType === 'camera_booth') {
        if (slot === 'a') {
          handleCapture3dPhoto();
        } else {
          const ids = Object.keys(PHOTO_FILTER_PRESETS) as PhotoFilterId[];
          const next = ids[(ids.indexOf(photoFilterId) + 1) % ids.length];
          setPhotoFilterId(next);
          setSpeech(`Switched filter to ${PHOTO_FILTER_PRESETS[next].label}!`);
        }
      } else if (windowType === 'studio') {
        if (slot === 'a') {
          const ids = Object.keys(MARIN_OUTFITS) as MarinOutfitId[];
          const next = ids[(ids.indexOf(outfit) + 1) % ids.length];
          setOutfit(next);
          setSpeech(`Changed outfit to ${MARIN_OUTFITS[next].label}!`);
        } else {
          const ids = Object.keys(WORKSPACE_ROOMS) as WallpaperThemeId[];
          const next = ids[(ids.indexOf(wallpaperTheme) + 1) % ids.length];
          setWallpaperTheme(next);
          setSpeech(`Switched room to ${WORKSPACE_ROOMS[next].label}!`);
        }
      } else if (windowType === 'livestream') {
        if (slot === 'a') {
          if (livestreamState.isLive) handleStopStream();
          else handleStartStream('with_user', 'VR/AR Co-Host Stream', 'Hanging out in WebXR space!');
        } else {
          sceneRef.current?.commandMarin('cheer', 'excited');
          setSpeech('Thank you for cheering on stream!');
        }
      } else if (windowType === 'tv_browser') {
        if (slot === 'a') {
          setTvState((prev) => ({ ...prev, isOn: !prev.isOn }));
        } else {
          setTvState((prev) => ({
            ...prev,
            isOn: true,
            mode: 'lofi',
            title: 'VR Lounge Lofi Beats',
            summary: 'Ambient chillhop & synthwave playing on room TV.',
          }));
        }
      } else if (slot === 'a') {
        sceneRef.current?.commandMarin(windowType === 'games' ? 'idol_dance' : 'wave', 'happy');
      } else {
        sceneRef.current?.commandMarin(windowType === 'games' ? 'twirl_pose' : 'idol_dance', 'excited');
      }
    }
  };

  // Mount Three.js scene immediately on startup
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const scene = new MarinDesktopScene(mountEl, {
      onTouchMarin: (zone) => handleTouchMarin(zone),
      onClickDesktopItem: (itemId) => handleOpenItem(itemId, true),
      onClickWallArt: (slotId) => {
        soundEngine.playTap(600);
        setFocusedWallArtSlot(slotId);
        openWindow('studio', WINDOW_TITLES.studio);
      },
      onWalkToFloor: (x, z) => {
        soundEngine.playTap(520);
        setSpeech(`Walking over to (${x.toFixed(1)}, ${z.toFixed(1)})!`);
      },
      onHoverLabel: (label) => setHoverLabel(label),
      onContextLostChange: (lost) => setContextLost(lost),
      onWebXrChange: (mode, err) => {
        setXrMode(mode);
        if (mode === 'none') setXrGestureLabel(null);
        if (err) {
          setSpeech(err);
        } else if (mode === 'vr') {
          setSpeech('VR Hand-Tracking ready! Pinch desktop windows, wave at me, or reach out to headpat~');
        } else if (mode === 'ar') {
          setSpeech('AR Hand-Tracking active! Reach out to touch me or pinch floating windows~');
        }
      },
      onSpatialWindowAction: (action) => spatialActionHandlerRef.current(action),
      onWebXrGesture: (gesture, label) => {
        if (gesture === 'status') {
          setXrGestureLabel(label ?? null);
        } else if (gesture === 'wave') {
          soundEngine.playTap(680);
          setAffection((a) => Math.min(100, a + 1));
          setSpeech('Ehehe~ Saw your wave! Hii right back at you!');
        } else if (gesture === 'cheer') {
          soundEngine.playHeadpat();
          setAffection((a) => Math.min(100, a + 3));
          setSpeech('Hands up together!! Yay, I love this energy~!');
        }
      },
    });

    scene.syncDesktopItems(itemsRef.current);
    scene.setTvState(tvRef.current);
    scene.setWallpaperTheme(themeRef.current);
    scene.setMarinOutfit(outfitRef.current);
    scene.setMusicState(musicRef.current);
    scene.setWeatherData(weatherRef.current, useFahrenheitRef.current);
    scene.setLivestreamRig(livestreamRef.current.isLive);
    scene.setPhotoGrade(effectiveGradeRef.current);
    scene.setSceneLighting(lightingRef.current);
    scene.setRoomWallSettings(wallSettingsRef.current);
    const initMemo =
      itemsRef.current.find((it) => it.kind === 'file' && it.id === scratchpadFileId) ??
      itemsRef.current.find((it) => it.kind === 'file' && it.id === 'file-scratchpad') ??
      itemsRef.current.find((it) => it.kind === 'file');
    if (initMemo) {
      const parentFolder = initMemo.parentId
        ? itemsRef.current.find((f) => f.id === initMemo.parentId && f.kind === 'folder')
        : null;
      const label = parentFolder ? `${parentFolder.name}/${initMemo.name}` : initMemo.name;
      scene.setMemoPreview(label, initMemo.content ?? '', 'Auto-saved');
    }
    sceneRef.current = scene;

    void scene.getXrSupport().then(setXrSupport);

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [handleOpenItem, handleTouchMarin]);

  // Cleanup webcam mirror, speech synthesis, synth beat & object URLs on unmount
  useEffect(() => {
    return () => {
      mirrorTrackerRef.current?.stop();
      stopMarinVoice();
      soundEngine.stopSynthBeat();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  // Keyboard shortcut: H toggles Wallpaper Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleUseMyLocationWeather = useCallback(() => {
    if (!navigator.geolocation) {
      setSpeech('Geolocation is not supported in this browser.');
      return;
    }
    setSpeech('Checking your local weather coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'My Location',
        });
      },
      () => {
        setSpeech('Location access declined — staying synced to Marin’s room city!');
      },
      { timeout: 8000 }
    );
  }, []);

  const handleStopMusic = useCallback(() => {
    soundEngine.stopSynthBeat();
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    setMusicState(INITIAL_MUSIC_STATE);
    sceneRef.current?.setMusicState(INITIAL_MUSIC_STATE);
  }, []);

  const handlePlayYoutube = useCallback((urlOrId: string, customTitle?: string) => {
    const ytId = extractYoutubeId(urlOrId);
    if (!ytId) {
      setTvState((prev) => ({
        ...prev,
        error: 'Could not detect a valid YouTube link or 11-character video ID.',
      }));
      return;
    }

    soundEngine.stopSynthBeat();
    if (audioElRef.current) audioElRef.current.pause();

    const title = customTitle || `YouTube Music (${ytId})`;
    soundEngine.playTvSwitch();
    setTvState({
      isOn: true,
      mode: 'youtube',
      query: urlOrId,
      url: `https://www.youtube.com/watch?v=${ytId}`,
      title,
      summary: 'Playing YouTube track on Marin’s TV — she is dancing to the rhythm!',
      citations: [],
      youtubeId: ytId,
      loading: false,
      error: null,
    });
    setMusicState({
      isPlaying: true,
      source: 'youtube',
      title,
      youtubeId: ytId,
      beatEnergy: 0.7,
    });
    sceneRef.current?.commandMarin('groove', 'excited');
    setSpeech(`Vibing to ${title} on my TV!`);
  }, []);

  const handlePlayLocalAudio = useCallback(
    (file: File) => {
      soundEngine.stopSynthBeat();
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
      const url = URL.createObjectURL(file);
      audioUrlRef.current = url;

      if (!audioElRef.current) {
        audioElRef.current = new Audio();
      }
      const audioEl = audioElRef.current;
      audioEl.src = url;
      audioEl.loop = true;
      audioEl.muted = muted;
      soundEngine.connectAudioElement(audioEl);
      audioEl.play().catch(() => {});

      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      setMusicState({
        isPlaying: true,
        source: 'local_audio',
        title: cleanName,
        youtubeId: null,
        beatEnergy: 0.5,
      });
      setTvState((prev) => ({
        ...prev,
        isOn: true,
        mode: 'youtube',
        title: `Local Audio: ${cleanName}`,
        summary: 'Marin is reading real-time bass frequencies and dancing to your track!',
        youtubeId: undefined,
        error: null,
      }));
      sceneRef.current?.commandMarin('groove', 'excited');
      setSpeech(`Ooh, "${cleanName}"! Watch me dance to your music!`);
    },
    [muted]
  );

  const handleToggleSynthBeat = useCallback(() => {
    if (musicRef.current.isPlaying && musicRef.current.source === 'synth_beat') {
      handleStopMusic();
      setSpeech('Paused the background beat!');
      return;
    }
    if (audioElRef.current) audioElRef.current.pause();
    soundEngine.startSynthBeat();
    setMusicState({
      isPlaying: true,
      source: 'synth_beat',
      title: 'Tokyo Lo-Fi Groove',
      youtubeId: null,
      beatEnergy: 0.7,
    });
    setTvState((prev) => ({
      ...prev,
      isOn: true,
      mode: 'lofi',
      title: 'Tokyo Lo-Fi Groove',
      summary: 'Live procedural lo-fi beat active — Marin is dancing in sync!',
      error: null,
    }));
    sceneRef.current?.commandMarin('groove', 'excited');
    setSpeech('Lo-Fi groove is on! Let’s dance!');
  }, [handleStopMusic]);

  const handleToggleMirror = useCallback(async () => {
    if (mirrorEnabled) {
      mirrorTrackerRef.current?.stop();
      setMirrorEnabled(false);
      setMirrorError(null);
      sceneRef.current?.setMirrorState(false);
      setSpeech('Webcam mirror paused — still following your cursor!');
      return;
    }

    try {
      setMirrorError(null);
      if (!mirrorTrackerRef.current) {
        mirrorTrackerRef.current = new WebcamMirrorTracker();
      }
      await mirrorTrackerRef.current.start((pose) => {
        sceneRef.current?.setMirrorState(true, pose);
      });
      setMirrorEnabled(true);
      setSpeech('Mirror Mode active! Lean or wave and I’ll copy you!');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not access webcam for Live2D mirror.';
      setMirrorError(msg);
      setMirrorEnabled(false);
    }
  }, [mirrorEnabled]);

  const handleTvBrowse = useCallback(
    async (query: string) => {
      const directYt = extractYoutubeId(query);
      if (directYt && /youtu\.?be/i.test(query)) {
        handlePlayYoutube(query);
        return;
      }

      soundEngine.playTvSwitch();
      const tvItem = itemsRef.current.find((it) => it.id === 'tv-lounge');
      if (tvItem && sceneRef.current) {
        sceneRef.current.moveMarinToItem(tvItem);
      }

      setTvState((prev) => ({
        ...prev,
        isOn: true,
        mode: 'browser',
        query,
        loading: true,
        error: null,
      }));

      try {
        const resp = await fetch('/api/tv/browse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || `Search error (${resp.status})`);
        }
        setTvState({
          isOn: true,
          mode: 'browser',
          query: data.query || query,
          url: data.url || `search://${encodeURIComponent(query)}`,
          title: data.title || query,
          summary: data.summary || '',
          citations: Array.isArray(data.citations) ? data.citations : [],
          loading: false,
          error: null,
        });
        setSpeech(`Loaded "${data.title || query}" on my TV browser!`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'TV search failed.';
        setTvState((prev) => ({
          ...prev,
          loading: false,
          error: msg,
        }));
      }
    },
    [handlePlayYoutube]
  );

  // Local File & Folder CRUD
  const computeNextDesktopSpot = (existing: DesktopItem[]): [number, number, number] => {
    const topCount = existing.filter((it) => it.parentId === null).length;
    const col = topCount % 3;
    const row = Math.floor(topCount / 3) % 4;
    return [-0.9 + col * 1.15, 0, -0.7 + row * 1.15];
  };

  const handleSaveFile = useCallback(
    (itemId: string, newContent: string, author: 'user' | 'marin' = 'user') => {
      soundEngine.playFileEdit();
      setItems((prev) =>
        prev.map((it) =>
          it.id === itemId
            ? {
                ...it,
                content: newContent,
                updatedAt: new Date().toISOString(),
                editedBy: author,
              }
            : it
        )
      );
    },
    []
  );

  const handleAutoSaveFile = useCallback((itemId: string, newContent: string) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId
          ? {
              ...it,
              content: newContent,
              updatedAt: new Date().toISOString(),
              editedBy: 'user',
            }
          : it
      )
    );
  }, []);

  const handleCreateMemoFile = useCallback((initialContent = '# Quick Memo\n\n'): string => {
    const existing = itemsRef.current;
    const notesFolder = existing.find((it) => it.id === 'folder-notes' && it.kind === 'folder');
    const parentId = notesFolder ? notesFolder.id : null;

    let candidate = 'scratchpad.md';
    if (existing.some((it) => it.kind === 'file' && it.parentId === parentId && it.name === candidate)) {
      let idx = 2;
      while (
        existing.some(
          (it) => it.kind === 'file' && it.parentId === parentId && it.name === `memo-${idx}.md`
        )
      ) {
        idx += 1;
      }
      candidate = `memo-${idx}.md`;
    }

    const newId = `file-memo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    soundEngine.playFileEdit();
    setItems((prev) => {
      const spot = notesFolder ? notesFolder.position : computeNextDesktopSpot(prev);
      const newFile: DesktopItem = {
        id: newId,
        name: candidate,
        kind: 'file',
        parentId,
        content: initialContent,
        accentColor: '#fbbf24',
        position: spot,
        updatedAt: new Date().toISOString(),
        editedBy: 'user',
      };
      return [...prev, newFile];
    });
    return newId;
  }, []);

  const handleMemoPreviewSync = useCallback(
    (fileLabel: string, content: string, statusLabel: string) => {
      sceneRef.current?.setMemoPreview(fileLabel, content, statusLabel);
    },
    []
  );

  const handleCreateFile = useCallback(
    (
      name: string,
      content: string,
      parentId: string | null,
      author: 'user' | 'marin' = 'user'
    ) => {
      soundEngine.playFileEdit();
      setItems((prev) => {
        const spot = computeNextDesktopSpot(prev);
        const newFile: DesktopItem = {
          id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name,
          kind: 'file',
          parentId,
          content,
          accentColor: author === 'marin' ? '#f43f5e' : '#10b981',
          position: spot,
          updatedAt: new Date().toISOString(),
          editedBy: author,
        };
        return [...prev, newFile];
      });
    },
    []
  );

  const handleCreateFolder = useCallback((name: string, author: 'user' | 'marin' = 'user') => {
    soundEngine.playFileEdit();
    setItems((prev) => {
      const spot = computeNextDesktopSpot(prev);
      const newFolder: DesktopItem = {
        id: `folder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        kind: 'folder',
        parentId: null,
        accentColor: '#38bdf8',
        position: spot,
        updatedAt: new Date().toISOString(),
        editedBy: author,
      };
      return [...prev, newFolder];
    });
  }, []);

  const handleDeleteItem = useCallback((itemId: string) => {
    soundEngine.playTap(300);
    setItems((prev) => prev.filter((it) => it.id !== itemId && it.parentId !== itemId));
  }, []);

  const applyBrainMutations = useCallback(
    (mutations: DesktopMutationEvent[]) => {
      for (const m of mutations) {
        const p = m.payload;
        if (m.type === 'create_file') {
          const name = String(p.name || 'marin_note.md');
          const content = String(p.content || '');
          const folderName = p.folderName ? String(p.folderName).toLowerCase() : null;
          const parentFolder = folderName
            ? itemsRef.current.find(
                (it) => it.kind === 'folder' && it.name.toLowerCase().includes(folderName)
              )
            : null;
          handleCreateFile(name, content, parentFolder ? parentFolder.id : null, 'marin');
          if (parentFolder) sceneRef.current?.moveMarinToItem(parentFolder);
        } else if (m.type === 'edit_file') {
          const query = String(p.fileName || '').toLowerCase();
          const target = itemsRef.current.find(
            (it) => it.kind === 'file' && it.name.toLowerCase().includes(query)
          );
          if (target) {
            const incoming = String(p.content || '');
            const nextContent = p.append
              ? `${target.content ?? ''}\n\n${incoming}`.trim()
              : incoming;
            handleSaveFile(target.id, nextContent, 'marin');
            const walkTarget =
              target.parentId !== null
                ? itemsRef.current.find((f) => f.id === target.parentId) ?? target
                : target;
            sceneRef.current?.moveMarinToItem(walkTarget, () => {
              openWindow('editor', target.name, target.id);
            });
          }
        } else if (m.type === 'delete_file') {
          const query = String(p.fileName || '').toLowerCase();
          const target = itemsRef.current.find(
            (it) => it.kind === 'file' && it.name.toLowerCase().includes(query)
          );
          if (target) handleDeleteItem(target.id);
        } else if (m.type === 'create_folder') {
          handleCreateFolder(String(p.name || 'Marin_Folder'), 'marin');
        } else if (m.type === 'open_item') {
          const query = String(p.name || '').toLowerCase();
          const target = itemsRef.current.find((it) =>
            it.name.toLowerCase().includes(query)
          );
          if (target) handleOpenItem(target.id, true);
        } else if (m.type === 'open_window') {
          const winType = p.windowType as WindowType;
          if (WINDOW_TITLES[winType]) {
            if (
              winType === 'workspace' &&
              typeof p.tab === 'string' &&
              (['gmail', 'drive', 'meet', 'forms'] as string[]).includes(p.tab)
            ) {
              setActiveWorkspaceTab(p.tab as WorkspaceHubTab);
            }
            openWindow(winType, WINDOW_TITLES[winType]);
          }
        } else if (m.type === 'set_mode') {
          const modeId = p.mode as MarinModeId;
          if (modeId && MARIN_MODES[modeId]) {
            handleChangeMode(modeId);
          }
        } else if (m.type === 'toggle_livestream') {
          if (p.isLive) {
            handleStartStream(
              p.withUser ? 'with_user' : 'solo',
              String(p.title || 'Marin Live Stream'),
              String(p.topic || 'Hanging out live with viewers!')
            );
          } else {
            handleStopStream();
          }
        } else if (m.type === 'workspace_proposal') {
          const svc = String(p.service || '');
          if (svc === 'gmail_send') {
            const to = String(p.to || '').trim();
            const subject = String(p.subject || '').trim();
            const body = String(p.body || '').trim();
            if (to && subject) {
              setPendingWorkspaceAction({
                id: `brain-gmail-${Date.now()}`,
                service: 'gmail',
                actionLabel: 'Marin Proposed Gmail Send',
                summary:
                  'Marin drafted an email for you. Confirm before sending it from your Gmail account.',
                details: [`To: ${to}`, `Subject: ${subject}`, `Body: ${body.slice(0, 200)}`],
                execute: async () => {
                  const tok = tokenRef.current;
                  if (!tok) throw new Error('Please sign in again to send Gmail.');
                  const resp = await fetch('/api/workspace/gmail/send', {
                    method: 'POST',
                    headers: {
                      Authorization: `Bearer ${tok}`,
                      'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ to, subject, body }),
                  });
                  if (resp.status === 401) {
                    handleWorkspaceUnauthorized();
                    throw new Error('Google token expired (401).');
                  }
                  if (!resp.ok) {
                    const errJson = await resp.json().catch(() => ({}));
                    throw new Error(String(errJson.error || 'Failed to send email.'));
                  }
                  setSpeech(`Sent your email to ${to}!`);
                },
              });
            }
          } else if (svc === 'drive_save') {
            const name = String(p.name || 'marin-note.txt').trim();
            const content = String(p.content || '');
            setPendingWorkspaceAction({
              id: `brain-drive-${Date.now()}`,
              service: 'drive',
              actionLabel: 'Marin Proposed Drive Document',
              summary: 'Marin prepared a document for Google Drive. Confirm to save it.',
              details: [`File: ${name}`, `Preview: ${content.slice(0, 180)}`],
              execute: async () => {
                const tok = tokenRef.current;
                if (!tok) throw new Error('Please sign in again to save to Drive.');
                const resp = await fetch('/api/workspace/drive/files', {
                  method: 'POST',
                  headers: {
                    Authorization: `Bearer ${tok}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({ name, content, mimeType: 'text/plain' }),
                });
                if (resp.status === 401) {
                  handleWorkspaceUnauthorized();
                  throw new Error('Google token expired (401).');
                }
                if (!resp.ok) {
                  const errJson = await resp.json().catch(() => ({}));
                  throw new Error(String(errJson.error || 'Failed to save Drive file.'));
                }
                setSpeech(`Saved "${name}" to your Google Drive!`);
                setActiveWorkspaceTab('drive');
                openWindow('workspace', 'Google Workspace Hub');
              },
            });
          } else if (svc === 'meet_create') {
            const purpose = String(p.purpose || 'Marin Co-Host Call');
            setPendingWorkspaceAction({
              id: `brain-meet-${Date.now()}`,
              service: 'meet',
              actionLabel: 'Marin Proposed Google Meet Room',
              summary: `Confirm creating a Google Meet space for: ${purpose}`,
              details: [`Purpose: ${purpose}`],
              execute: async () => {
                const tok = tokenRef.current;
                if (!tok) throw new Error('Please sign in again to create a Meet room.');
                const resp = await fetch('/api/workspace/meet/spaces', {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${tok}` },
                });
                if (resp.status === 401) {
                  handleWorkspaceUnauthorized();
                  throw new Error('Google token expired (401).');
                }
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok) {
                  throw new Error(String(data.error || 'Failed to create Google Meet space.'));
                }
                if (data.meetingUri) {
                  setLivestreamState((prev) => ({ ...prev, meetUri: data.meetingUri }));
                  setSpeech(`Google Meet created: ${data.meetingUri}`);
                }
                setActiveWorkspaceTab('meet');
                openWindow('workspace', 'Google Workspace Hub');
              },
            });
          }
        } else if (m.type === 'tv_browse') {
          const tvItem = itemsRef.current.find((it) => it.id === 'tv-lounge');
          const applyBrowserResult = () => {
            soundEngine.playTvSwitch();
            setTvState({
              isOn: true,
              mode: 'browser',
              query: String(p.query || ''),
              url: String(p.url || 'marin://browser'),
              title: String(p.title || 'Web Result'),
              summary: String(p.summary || ''),
              citations: Array.isArray(p.citations) ? (p.citations as TvCitation[]) : [],
              loading: false,
              error: null,
            });
            openWindow('tv_browser', "Marin's TV Browser", 'tv-lounge');
          };
          if (tvItem && sceneRef.current) {
            sceneRef.current.moveMarinToItem(tvItem, applyBrowserResult);
          } else {
            applyBrowserResult();
          }
        } else if (m.type === 'play_music') {
          if (p.stop === true) {
            handleStopMusic();
          } else if (p.source === 'youtube' && typeof p.youtubeId === 'string') {
            handlePlayYoutube(p.youtubeId, String(p.title || 'YouTube Track'));
            openWindow('tv_browser', "Marin's TV Browser", 'tv-lounge');
          } else {
            soundEngine.startSynthBeat();
            const title = String(p.title || 'Tokyo Lo-Fi Groove');
            setMusicState({
              isPlaying: true,
              source: 'synth_beat',
              title,
              youtubeId: null,
              beatEnergy: 0.7,
            });
            setTvState((prev) => ({
              ...prev,
              isOn: true,
              mode: 'lofi',
              title,
              summary: 'Lo-fi groove started — YouTube links below if you want a specific track!',
              citations: Array.isArray(p.citations) ? (p.citations as TvCitation[]) : [],
              error: null,
            }));
            openWindow('tv_browser', "Marin's TV Browser", 'tv-lounge');
          }
        } else if (m.type === 'change_outfit') {
          const nextOutfit = p.outfit as MarinOutfitId;
          if (nextOutfit && MARIN_OUTFITS[nextOutfit]) {
            soundEngine.playHeadpat();
            setOutfit(nextOutfit);
          }
        } else if (m.type === 'set_wallpaper') {
          const theme = p.theme as WallpaperThemeId;
          if (theme && WORKSPACE_ROOMS[theme]) {
            setWallpaperTheme(theme);
          }
        } else if (m.type === 'perform_action') {
          const action = (p.action as MarinActionType) || 'wave';
          const mood = p.mood as MarinMood | undefined;
          sceneRef.current?.commandMarin(action, mood);
        }
      }
    },
    [
      handleChangeMode,
      handleCreateFile,
      handleCreateFolder,
      handleDeleteItem,
      handleOpenItem,
      handlePlayYoutube,
      handleSaveFile,
      handleStartStream,
      handleStopMusic,
      handleStopStream,
      handleWorkspaceUnauthorized,
      openWindow,
    ]
  );

  const callMarinBrain = useCallback(
    async (mode: 'chat' | 'autonomy', text?: string) => {
      if (mode === 'chat' && text) {
        setMessages((prev) => [
          ...prev,
          {
            id: `u-${Date.now()}`,
            role: 'user',
            text,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }

      setBrainLoading(true);
      setBrainError(null);

      try {
        const resp = await fetch('/api/marin/brain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode,
            message: text,
            items: itemsRef.current,
            tvState: tvRef.current,
            musicState: musicRef.current,
            weather: weatherRef.current,
            wallpaperTheme: themeRef.current,
            outfit: outfitRef.current,
            marinMode: modeRef.current,
            livestreamState: livestreamRef.current,
            workspaceSnapshot: {
              ...snapshotRef.current,
              userEmail: userRef.current?.email ?? undefined,
            },
            affection: affectionRef.current,
            localDateTime: new Date().toLocaleString(),
          }),
        });

        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || `Server error (${resp.status})`);
        }

        if (Array.isArray(data.mutations) && data.mutations.length > 0) {
          applyBrainMutations(data.mutations as DesktopMutationEvent[]);
        }

        if (data.mood || data.action) {
          sceneRef.current?.commandMarin(
            (data.action as MarinActionType) || 'wave',
            (data.mood as MarinMood) || 'happy'
          );
        }

        const reply = String(data.reply || '');
        if (reply) {
          setSpeech(reply);
          if (voiceReplyRef.current && !mutedRef.current) {
            speakMarinVoice(reply, mutedRef.current);
          }
          setMessages((prev) => [
            ...prev,
            {
              id: `m-${Date.now()}`,
              role: 'marin',
              text: reply,
              mood: data.mood,
              action: data.action,
              timestamp: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
              toolActions: Array.isArray(data.toolActions) ? data.toolActions : undefined,
            },
          ]);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach Marin Brain API.';
        setBrainError(msg);
      } finally {
        setBrainLoading(false);
      }
    },
    [applyBrainMutations]
  );

  const applyScheduleSlot = useCallback((slot: DailyScheduleSlot, announce = true) => {
    setWallpaperTheme(slot.room);
    setOutfit(slot.outfit);
    const derivedMode: MarinModeId =
      slot.category === 'work'
        ? 'workspace_secretary'
        : slot.category === 'play'
        ? 'gamer_buddy'
        : slot.category === 'relax'
        ? 'romantic_partner'
        : slot.category === 'eat' && slot.room === 'cooking_room'
        ? 'chef_care'
        : 'companion';
    setMarinMode(derivedMode);
    sceneRef.current?.walkMarinToPoint(slot.targetSpot[0], slot.targetSpot[1], 2.35, true);
    sceneRef.current?.commandMarin(slot.action, slot.mood);
    if (announce) {
      setSpeech(`${slot.title}: ${slot.speechLine}`);
    }
  }, []);

  // Time + Weather Adaptive Schedule Loop
  useEffect(() => {
    if (!autoSchedule) return;
    const evaluate = () => {
      const hasGamesOpen = windows.some((w) => w.type === 'games' && !w.minimized);
      if (livestreamRef.current.isLive || hasGamesOpen) return;
      const schedule = buildDailySchedule(weatherRef.current, simWeather);
      const slot = getActiveScheduleSlot(schedule, simHour ?? undefined);
      const key = `${slot.id}:${slot.room}:${slot.outfit}`;
      if (lastScheduleSlotRef.current !== key) {
        lastScheduleSlotRef.current = key;
        applyScheduleSlot(slot, true);
      }
    };
    evaluate();
    const timer = window.setInterval(evaluate, 30000);
    return () => window.clearInterval(timer);
  }, [
    autoSchedule,
    simWeather,
    simHour,
    weatherData,
    windows,
    applyScheduleSlot,
  ]);

  // Autonomous physical wandering + mode behavior loop
  useEffect(() => {
    if (!autonomousMode) return;
    const timer = window.setInterval(() => {
      const hasGamesOpen = windows.some((w) => w.type === 'games' && !w.minimized);
      if (!sceneRef.current || livestreamRef.current.isLive || hasGamesOpen) return;
      const topItems = itemsRef.current.filter((it) => it.parentId === null);
      if (topItems.length === 0) return;

      const currentMode = modeRef.current;
      let pick = topItems[Math.floor(Math.random() * topItems.length)];
      if (currentMode === 'workspace_secretary') {
        pick =
          topItems.find((it) => it.id === 'app-workspace') ??
          topItems.find((it) => it.id === 'desk-clock') ??
          pick;
      } else if (currentMode === 'pool_relax') {
        pick = topItems.find((it) => it.id === 'desk-weather') ?? pick;
      } else if (currentMode === 'gamer_buddy') {
        pick = topItems.find((it) => it.id === 'app-games') ?? pick;
      }

      sceneRef.current.moveMarinToItem(pick, () => {
        if (currentMode === 'pool_relax') {
          sceneRef.current?.commandMarin('swim_relax', 'happy');
        } else if (currentMode === 'chef_care') {
          sceneRef.current?.commandMarin('cook_stir', 'happy');
        } else if (currentMode === 'workspace_secretary') {
          sceneRef.current?.commandMarin('type_work', 'focused');
        } else if (currentMode === 'romantic_partner') {
          sceneRef.current?.commandMarin('twirl_pose', 'romantic');
        }

        if (pick.kind === 'tv') {
          setSpeech('Checking what’s on my TV browser...');
        } else if (pick.kind === 'clock') {
          const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setSpeech(`Table clock says ${t}! Staying right on schedule~`);
        } else if (pick.kind === 'weather') {
          const w = weatherRef.current;
          if (w && !w.error && !w.loading) {
            setSpeech(`Weather station shows ${Math.round(w.tempC)}°C in ${w.locationLabel}!`);
          } else {
            setSpeech('Checking the room weather forecast...');
          }
        } else if (pick.kind === 'memo') {
          setSpeech('Peeking at your Quick Scratchpad notes on the desk~');
        } else {
          setSpeech(`Checking out ${pick.name}...`);
        }
      });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [autonomousMode, windows]);

  const handleEnterWebXR = useCallback((mode: 'immersive-vr' | 'immersive-ar') => {
    void sceneRef.current?.enterWebXR(mode);
  }, []);

  const handleExitWebXR = useCallback(() => {
    void sceneRef.current?.exitWebXR();
  }, []);

  const triggerShutterEffect = useCallback(() => {
    soundEngine.playCameraShutter();
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 160);
  }, []);

  const handleCapture3dPhoto = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    triggerShutterEffect();
    const dataUrl = scene.captureLiveScreenshot(effectiveGradeRef.current);
    if (!dataUrl) return;
    const preset = PHOTO_FILTER_PRESETS[photoFilterId] ?? PHOTO_FILTER_PRESETS.natural;
    const shot: CapturedPhoto = {
      id: `${Date.now()}`,
      dataUrl,
      source: '3d_feed',
      presetId: photoFilterId,
      presetLabel: preset.label,
      cameraPreset: activeCamera,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setCapturedPhotos((prev) => [shot, ...prev].slice(0, 8));
    scene.commandMarin('twirl_pose', 'happy');
    setSpeech(`Snapped "${preset.label}" photo! Open Photo to view or download~`);
  }, [activeCamera, photoFilterId, triggerShutterEffect]);

  const handleSaveWebcamPhoto = useCallback(
    (dataUrl: string) => {
      triggerShutterEffect();
      const preset = PHOTO_FILTER_PRESETS[photoFilterId] ?? PHOTO_FILTER_PRESETS.natural;
      const shot: CapturedPhoto = {
        id: `${Date.now()}`,
        dataUrl,
        source: 'webcam',
        presetId: photoFilterId,
        presetLabel: preset.label,
        cameraPreset: activeCamera,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setCapturedPhotos((prev) => [shot, ...prev].slice(0, 8));
      setSpeech(`Captured live webcam shot with ${preset.label}!`);
    },
    [activeCamera, photoFilterId, triggerShutterEffect]
  );

  const handleDeletePhoto = useCallback((id: string) => {
    setCapturedPhotos((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleResetPhotoGrade = useCallback(() => {
    setPhotoFilterId('natural');
    setPhotoIntensity(1);
    setPhotoOverrides({});
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b0c12]">
      {shutterFlash && (
        <div className="pointer-events-none fixed inset-0 z-50 bg-white/75 transition-opacity duration-150" />
      )}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div ref={canvasMountRef} className="fixed inset-0 h-full w-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0c12]/90">
          <p className="text-sm text-slate-300">
            WebGL context paused — restoring Marin OS...
          </p>
        </div>
      )}

      {/* Window Manager Top Bar & Speech */}
      <header className="pointer-events-none fixed left-4 right-4 top-3 z-30 flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto flex max-w-2xl flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-white/12 bg-[#0c0e15]/95 px-3 py-1.5 shadow-lg">
            <span className="font-display text-sm font-semibold tracking-tight text-white whitespace-nowrap">
              Marin OS
            </span>

            <select
              value={marinMode}
              onChange={(e) => handleChangeMode(e.target.value as MarinModeId)}
              aria-label="Marin Robot Mode"
              className="rounded-lg border border-white/12 bg-[#141927] px-2 py-1 text-xs font-medium text-rose-200 focus:border-rose-500 focus:outline-none"
            >
              {(Object.keys(MARIN_MODES) as MarinModeId[]).map((mid) => (
                <option key={mid} value={mid}>
                  {MARIN_MODES[mid].shortLabel}
                </option>
              ))}
            </select>

            <span className="flex items-center gap-1 text-xs font-medium text-rose-400 tabular-nums whitespace-nowrap">
              <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
              {affection}
            </span>

            <span className="hidden text-xs text-slate-400 sm:inline whitespace-nowrap">
              {WORKSPACE_ROOMS[wallpaperTheme].label}
            </span>

            {livestreamState.isLive && (
              <button
                type="button"
                onClick={() => openWindow('livestream', 'Live Stream Studio')}
                className="flex items-center gap-1 rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white whitespace-nowrap"
              >
                <Radio className="h-3 w-3" />
                <span>LIVE · {livestreamState.viewerCount}</span>
              </button>
            )}

            {windows.length > 0 && (
              <div className="flex items-center gap-1 border-l border-white/10 pl-2">
                <button
                  type="button"
                  onClick={cascadeWindows}
                  title="Cascade Windows"
                  className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <Layers className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={tileWindows}
                  title="Tile Windows"
                  className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {!dockCollapsed && (
            <div className="max-w-lg rounded-xl border border-white/10 bg-[#0c0e15]/92 px-3.5 py-2 text-xs leading-relaxed text-slate-200 shadow-lg">
              {speech}
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-white/12 bg-[#0c0e15]/95 px-3 py-1.5 text-xs shadow-lg">
            <span className="max-w-[160px] truncate text-slate-300">
              {workspaceUser?.email || workspaceUser?.displayName || 'Guest Mode'}
            </span>
            {!workspaceToken && (
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void handleGoogleSignIn()}
                className="flex items-center gap-1 rounded-md bg-rose-500 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-rose-400 disabled:opacity-60"
              >
                <LogIn className="h-3 w-3" />
                <span>{isSigningIn ? 'Connecting...' : 'Connect Google'}</span>
              </button>
            )}
            {workspaceUser && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title="Sign Out"
                className="flex items-center gap-1 rounded-md px-2 py-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
          </div>

          {hoverLabel && (
            <div className="rounded-lg border border-white/12 bg-[#0c0e15]/94 px-3 py-1.5 text-xs font-medium text-slate-100 shadow-lg whitespace-nowrap">
              {hoverLabel}
            </div>
          )}
        </div>
      </header>

      {/* Desktop Window Manager Panels */}
      {!dockCollapsed && (
        <DesktopWindows
          windows={windows}
          items={items}
          tvState={tvState}
          musicState={musicState}
          weatherData={weatherData}
          useFahrenheit={useFahrenheit}
          onToggleUnits={() => setUseFahrenheit((u) => !u)}
          onRefreshRoomWeather={() => {
            setCustomCoords(null);
            const room = WORKSPACE_ROOMS[wallpaperTheme] ?? WORKSPACE_ROOMS.desktop_hood;
            fetchWeatherForCoords(room.lat, room.lng, room.label, room.city);
          }}
          onUseMyLocationWeather={handleUseMyLocationWeather}
          outfit={outfit}
          wallpaperTheme={wallpaperTheme}
          marinMode={marinMode}
          onChangeMode={handleChangeMode}
          mirrorEnabled={mirrorEnabled}
          mirrorError={mirrorError}
          messages={messages}
          brainLoading={brainLoading}
          brainError={brainError}
          autonomousMode={autonomousMode}
          workspaceToken={workspaceToken}
          activeWorkspaceTab={activeWorkspaceTab}
          onChangeWorkspaceTab={setActiveWorkspaceTab}
          onWorkspaceUnauthorized={handleWorkspaceUnauthorized}
          onWorkspaceReSignIn={() => void handleGoogleSignIn()}
          onRequestWorkspaceConfirm={(action) => setPendingWorkspaceAction(action)}
          onSnapshotUpdate={setWorkspaceSnapshot}
          onAttachMeetToStream={(uri) => {
            setLivestreamState((prev) => ({ ...prev, meetUri: uri }));
            openWindow('livestream', 'Live Stream Studio');
            setSpeech('Linked Google Meet room to our Live Stream Studio!');
          }}
          livestreamState={livestreamState}
          onStartStream={handleStartStream}
          onStopStream={handleStopStream}
          onSendStreamMessage={handleSendStreamMessage}
          onTriggerStreamTick={() => void triggerStreamTick()}
          onOpenMeetTab={() => {
            setActiveWorkspaceTab('meet');
            openWindow('workspace', 'Google Workspace Hub');
          }}
          onFocusWindow={focusWindow}
          onMoveWindow={moveWindow}
          onResizeWindow={resizeWindow}
          onMinimizeWindow={minimizeWindow}
          onToggleMaximizeWindow={toggleMaximizeWindow}
          onCloseWindow={(id) =>
            setWindows((prev) => prev.filter((w) => w.id !== id))
          }
          onOpenItem={(id) => handleOpenItem(id, true)}
          onSaveFile={(id, content) => handleSaveFile(id, content, 'user')}
          onCreateFile={(name, content, parentId) =>
            handleCreateFile(name, content, parentId, 'user')
          }
          onCreateFolder={(name) => handleCreateFolder(name, 'user')}
          onDeleteItem={handleDeleteItem}
          onSendMarinToItem={(id) => handleOpenItem(id, true)}
          onTvBrowse={handleTvBrowse}
          onPlayYoutube={(urlOrId) => handlePlayYoutube(urlOrId)}
          onPlayLocalAudio={handlePlayLocalAudio}
          onToggleSynthBeat={handleToggleSynthBeat}
          onStopMusic={handleStopMusic}
          onUpdateTv={(next) => {
            soundEngine.playTvSwitch();
            setTvState((prev) => ({ ...prev, ...next }));
          }}
          onChangeOutfit={(nextOutfit) => {
            soundEngine.playHeadpat();
            setOutfit(nextOutfit);
            setSpeech(`Switched into ${MARIN_OUTFITS[nextOutfit].label}!`);
          }}
          onChangeWallpaper={(theme) => {
            setWallpaperTheme(theme);
            setSpeech(`Switched workspace room to ${WORKSPACE_ROOMS[theme].label}!`);
          }}
          onTriggerDance={(action) => {
            soundEngine.playHeadpat();
            sceneRef.current?.commandMarin(action, 'excited');
            setSpeech(
              action === 'sit_lounge'
                ? 'Chilling in my TV lounge~'
                : action === 'swim_relax'
                ? 'Soaking up the poolside sun~'
                : action === 'cook_stir'
                ? 'Cooking something yummy in the kitchen!'
                : 'Watch this move!'
            );
          }}
          onToggleMirror={handleToggleMirror}
          onSendChat={(text) => void callMarinBrain('chat', text)}
          onToggleAutonomous={() => setAutonomousMode((a) => !a)}
          onTriggerAutonomyNow={() => void callMarinBrain('autonomy')}
          onWalkMarinPhysical={(x, z, speed) =>
            sceneRef.current?.walkMarinToPoint(x, z, speed ?? 3.6, true)
          }
          onGameOverlayChange={(overlay: PhysicalGameOverlay | null) =>
            sceneRef.current?.setGameOverlay(overlay)
          }
          onCommandMarin={(action, mood) =>
            sceneRef.current?.commandMarin(action, mood)
          }
          onSetSpeech={setSpeech}
          onBroadcastVlogToTv={(entry: YoutubeVideoEntry) => {
            soundEngine.playTvSwitch();
            setTvState({
              isOn: true,
              mode: 'youtube_vlog',
              query: entry.title,
              url: 'youtube://@MarinKitagawaDaily',
              title: entry.title,
              summary: entry.hook + ' — ' + entry.description,
              citations: entry.relatedVideos,
              loading: false,
              error: null,
            });
          }}
          onSaveVlogToDrive={(name, content) => {
            setPendingWorkspaceAction({
              id: `yt-drive-${Date.now()}`,
              service: 'drive',
              actionLabel: 'Save Daily YouTube Script to Drive',
              summary: 'Confirm saving Marin’s daily vlog script to your Google Drive.',
              details: [`File: ${name}`, `Preview: ${content.slice(0, 160)}`],
              execute: async () => {
                const tok = tokenRef.current;
                if (!tok) throw new Error('Please sign in again to save to Drive.');
                const resp = await fetch('/api/workspace/drive/files', {
                  method: 'POST',
                  headers: {
                    Authorization: `Bearer ${tok}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({ name, content, mimeType: 'text/plain' }),
                });
                if (resp.status === 401) {
                  handleWorkspaceUnauthorized();
                  throw new Error('Google token expired (401).');
                }
                if (!resp.ok) {
                  const errJson = await resp.json().catch(() => ({}));
                  throw new Error(String(errJson.error || 'Failed to save Drive file.'));
                }
                setSpeech(`Saved "${name}" to your Google Drive!`);
              },
            });
          }}
          autoSchedule={autoSchedule}
          onToggleAutoSchedule={() => setAutoSchedule((a) => !a)}
          simWeather={simWeather}
          onChangeSimWeather={(sim) => {
            lastScheduleSlotRef.current = null;
            setSimWeather(sim);
          }}
          simHour={simHour}
          onChangeSimHour={(h) => {
            lastScheduleSlotRef.current = null;
            setSimHour(h);
          }}
          onSyncScheduleSlot={(slot) => applyScheduleSlot(slot, true)}
          voiceReplyEnabled={voiceReplyEnabled}
          onToggleVoiceReply={() => {
            setVoiceReplyEnabled((prev) => {
              const next = !prev;
              if (!next) stopMarinVoice();
              return next;
            });
          }}
          xrMode={xrMode}
          xrSupport={xrSupport}
          onEnterWebXR={handleEnterWebXR}
          onExitWebXR={handleExitWebXR}
          activeCamera={activeCamera}
          onSelectCamera={(preset) => {
            setActiveCamera(preset);
            sceneRef.current?.setCameraPreset(preset);
          }}
          photoFilterId={photoFilterId}
          onSelectPhotoFilter={(fid) => {
            setPhotoFilterId(fid);
            setPhotoOverrides({});
            setPhotoIntensity(1);
          }}
          photoIntensity={photoIntensity}
          onChangePhotoIntensity={setPhotoIntensity}
          photoOverrides={photoOverrides}
          onChangePhotoOverride={(key, val) =>
            setPhotoOverrides((prev) => ({ ...prev, [key]: val }))
          }
          onResetPhotoGrade={handleResetPhotoGrade}
          effectivePhotoGrade={effectivePhotoGrade}
          capturedPhotos={capturedPhotos}
          onCapture3dPhoto={handleCapture3dPhoto}
          onSaveWebcamPhoto={handleSaveWebcamPhoto}
          onDeletePhoto={handleDeletePhoto}
          sceneLighting={sceneLighting}
          onChangeSceneLighting={setSceneLighting}
          onResetSceneLighting={() => setSceneLighting(DEFAULT_SCENE_LIGHTING)}
          wallSettings={wallSettings}
          onChangeWallSettings={setWallSettings}
          focusedWallArtSlot={focusedWallArtSlot}
        />
      )}

      {/* Quick Scratchpad Memo Widget on Marin's Workspace Desk */}
      {!dockCollapsed && (
        <ScratchpadMemoWidget
          items={items}
          activeFileId={scratchpadFileId}
          collapsed={memoCollapsed}
          focusSignal={memoFocusSignal}
          onSelectFile={setScratchpadFileId}
          onToggleCollapse={() => {
            setMemoCollapsed((prev) => {
              const next = !prev;
              if (!next) setMemoFocusSignal((s) => s + 1);
              return next;
            });
          }}
          onAutoSaveFile={handleAutoSaveFile}
          onCreateMemoFile={handleCreateMemoFile}
          onOpenInEditor={(fileId) => {
            const target = itemsRef.current.find((it) => it.id === fileId);
            openWindow('editor', target ? target.name : 'Editor', fileId);
          }}
          onPreviewSync={handleMemoPreviewSync}
        />
      )}

      {/* Collapsible Window Manager Taskbar & Dock */}
      <BottomDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        windows={windows}
        onFocusOrRestoreWindow={focusWindow}
        activeCamera={activeCamera}
        onSelectCamera={(preset) => {
          setActiveCamera(preset);
          sceneRef.current?.setCameraPreset(preset);
        }}
        wallpaperTheme={wallpaperTheme}
        onSelectWallpaper={(theme) => {
          setWallpaperTheme(theme);
          setSpeech(`Switched workspace room to ${WORKSPACE_ROOMS[theme].label}!`);
        }}
        mirrorEnabled={mirrorEnabled}
        onToggleMirror={handleToggleMirror}
        musicState={musicState}
        onToggleMusic={handleToggleSynthBeat}
        livestreamState={livestreamState}
        weatherData={weatherData}
        useFahrenheit={useFahrenheit}
        muted={muted}
        onToggleMute={() => {
          const next = !muted;
          soundEngine.muted = next;
          if (audioElRef.current) audioElRef.current.muted = next;
          if (next) stopMarinVoice();
          setMuted(next);
        }}
        onOpenWindow={(type) => {
          openWindow(type, WINDOW_TITLES[type]);
        }}
        xrMode={xrMode}
        onEnterWebXR={handleEnterWebXR}
        onExitWebXR={handleExitWebXR}
        onQuickSnapshot={handleCapture3dPhoto}
        memoOpen={!memoCollapsed && !dockCollapsed}
        onToggleMemo={() => {
          setDockCollapsed(false);
          if (memoCollapsed) {
            setMemoCollapsed(false);
            setMemoFocusSignal((s) => s + 1);
          } else {
            setMemoCollapsed(true);
          }
        }}
      />

      {/* Explicit Confirmation Modal before Workspace Sends/Mutations */}
      <WorkspaceConfirmModal
        action={pendingWorkspaceAction}
        onCancel={() => setPendingWorkspaceAction(null)}
        onConfirm={async () => {
          if (!pendingWorkspaceAction) return;
          try {
            await pendingWorkspaceAction.execute();
            setPendingWorkspaceAction(null);
          } catch (err) {
            setSpeech(
              err instanceof Error ? err.message : 'Workspace action failed.'
            );
            setPendingWorkspaceAction(null);
          }
        }}
      />
    </div>
  );
}
