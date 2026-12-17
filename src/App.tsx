import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Heart } from 'lucide-react';
import { MarinDesktopScene } from './three/MarinDesktopScene';
import {
  INITIAL_DESKTOP_ITEMS,
  INITIAL_MUSIC_STATE,
  INITIAL_TV_STATE,
  MARIN_OUTFITS,
  WORKSPACE_ROOMS,
} from './data/initialDesktop';
import type {
  CameraPresetId,
  ChatMessage,
  DesktopItem,
  DesktopMutationEvent,
  MarinActionType,
  MarinMood,
  MarinOutfitId,
  MusicState,
  OpenWindow,
  TvCitation,
  TvState,
  WallpaperThemeId,
} from './types/desktop';
import { DesktopWindows } from './components/DesktopWindows';
import { BottomDock } from './components/BottomDock';
import { soundEngine } from './utils/sound';
import { WebcamMirrorTracker } from './utils/mirrorTracker';

const STORAGE_KEY = 'marin_os_items_v2';
const TV_STORAGE_KEY = 'marin_os_tv_v2';
const THEME_STORAGE_KEY = 'marin_os_room_v3';
const OUTFIT_STORAGE_KEY = 'marin_os_outfit_v2';

const HEADPAT_LINES = [
  'Ehehe~ that feels super nice! Keep going!',
  'Whoa, headpats out of nowhere?! Not that I mind or anything!',
  'My hair is gonna get messy—okay fine, one more pat!',
];

const HAND_LINES = [
  'High-five! Want me to search something on my TV browser?',
  'Tag! Let’s edit a file or switch outfits!',
];

const BODY_LINES = [
  'Hey! Did you just poke me?!',
  'Watch it—I’m busy checking your desktop folders!',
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

  const [items, setItems] = useState<DesktopItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as DesktopItem[];
        const clockItem = INITIAL_DESKTOP_ITEMS.find((it) => it.id === 'desk-clock');
        if (clockItem && !parsed.some((it) => it.id === 'desk-clock')) {
          return [...parsed, clockItem];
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
        return {
          ...INITIAL_TV_STATE,
          ...(JSON.parse(saved) as Partial<TvState>),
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

  const [outfit, setOutfit] = useState<MarinOutfitId>(() => {
    try {
      const saved = localStorage.getItem(OUTFIT_STORAGE_KEY) as MarinOutfitId | null;
      if (saved && MARIN_OUTFITS[saved]) return saved;
    } catch {
      // ignore
    }
    return 'school_uniform';
  });

  const [musicState, setMusicState] = useState<MusicState>(INITIAL_MUSIC_STATE);
  const [activeCamera, setActiveCamera] = useState<CameraPresetId>('desktop');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [autonomousMode, setAutonomousMode] = useState(true);
  const [mirrorEnabled, setMirrorEnabled] = useState(false);
  const [mirrorError, setMirrorError] = useState<string | null>(null);
  const [affection, setAffection] = useState(48);
  const [speech, setSpeech] = useState(
    'Welcome to Marin OS! Touch me, check the clock on my table, play YouTube or music so I dance, or press H for Wallpaper Mode.'
  );
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const [windows, setWindows] = useState<OpenWindow[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'marin',
      text: 'Hii! I’m right inside your PC window! Talk to me, switch between my 6 rooms, play YouTube or local music so I dance to the beat, or check the clock on my table!',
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
  const themeRef = useRef(wallpaperTheme);
  themeRef.current = wallpaperTheme;
  const outfitRef = useRef(outfit);
  outfitRef.current = outfit;
  const affectionRef = useRef(affection);
  affectionRef.current = affection;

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

  // Real-time beat-sync dancer loop for YouTube, local audio, and lo-fi synth beat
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

  const openWindow = useCallback(
    (type: OpenWindow['type'], title: string, itemId?: string) => {
      setWindows((prev) => {
        const filtered = prev.filter((w) => w.type !== type);
        return [...filtered, { id: `${type}-${Date.now()}`, title, type, itemId }];
      });
    },
    []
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
        if (target.kind === 'tv' || target.appType === 'tv_browser') {
          openWindow('tv_browser', "Marin's TV Browser", target.id);
        } else if (target.kind === 'folder' || target.appType === 'explorer') {
          openWindow('explorer', 'Desktop Files', target.id);
        } else if (target.appType === 'studio') {
          openWindow('studio', 'Rooms & Dress', target.id);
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
            : `Walking over to ${target.name}...`
        );
        sceneRef.current.moveMarinToItem(topTarget, () => {
          if (target.kind !== 'clock') {
            setSpeech(`Checking out ${target.name}!`);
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

  // Mount Three.js scene once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const scene = new MarinDesktopScene(mountEl, {
      onTouchMarin: (zone) => handleTouchMarin(zone),
      onClickDesktopItem: (itemId) => handleOpenItem(itemId, true),
      onHoverLabel: (label) => setHoverLabel(label),
      onContextLostChange: (lost) => setContextLost(lost),
    });

    scene.syncDesktopItems(itemsRef.current);
    scene.setTvState(tvRef.current);
    scene.setWallpaperTheme(themeRef.current);
    scene.setMarinOutfit(outfitRef.current);
    scene.setMusicState(musicRef.current);
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [handleOpenItem, handleTouchMarin]);

  // Cleanup webcam mirror, synth beat & object URLs on unmount
  useEffect(() => {
    return () => {
      mirrorTrackerRef.current?.stop();
      soundEngine.stopSynthBeat();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  // Keyboard shortcut: H toggles Wallpaper Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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

  const handlePlayLocalAudio = useCallback((file: File) => {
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
  }, [muted]);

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

  // File & Folder CRUD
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
      handleCreateFile,
      handleCreateFolder,
      handleDeleteItem,
      handleOpenItem,
      handlePlayYoutube,
      handleSaveFile,
      handleStopMusic,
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
            wallpaperTheme: themeRef.current,
            outfit: outfitRef.current,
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

  // Autonomous physical wandering loop
  useEffect(() => {
    if (!autonomousMode) return;
    const timer = window.setInterval(() => {
      if (!sceneRef.current) return;
      const topItems = itemsRef.current.filter((it) => it.parentId === null);
      if (topItems.length === 0) return;
      const pick = topItems[Math.floor(Math.random() * topItems.length)];
      sceneRef.current.moveMarinToItem(pick, () => {
        if (pick.kind === 'tv') {
          setSpeech('Checking what’s on my TV browser...');
        } else if (pick.kind === 'clock') {
          const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setSpeech(`Table clock says ${t}!`);
        } else {
          setSpeech(`Checking out ${pick.name}...`);
        }
      });
    }, 12000);
    return () => window.clearInterval(timer);
  }, [autonomousMode]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b0c12]">
      <div ref={canvasMountRef} className="fixed inset-0 h-full w-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0c12]/90">
          <p className="text-sm text-slate-300">
            WebGL context paused — restoring Marin OS...
          </p>
        </div>
      )}

      {/* Minimal Top Bar & Speech */}
      <header className="pointer-events-none fixed left-5 right-5 top-4 z-20 flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex max-w-md flex-col gap-2">
          <div className="flex items-center gap-3 rounded-xl border border-white/12 bg-[#0c0e15]/94 px-3.5 py-2 shadow-lg">
            <span className="font-display text-sm font-semibold tracking-tight text-white whitespace-nowrap">
              Marin OS
            </span>
            <span className="text-slate-600" aria-hidden="true">
              /
            </span>
            <span className="flex items-center gap-1 text-xs font-medium text-rose-400 tabular-nums whitespace-nowrap">
              <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
              {affection}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-400 whitespace-nowrap">
              {WORKSPACE_ROOMS[wallpaperTheme].label}
            </span>
          </div>

          {!dockCollapsed && (
            <div className="rounded-xl border border-white/10 bg-[#0c0e15]/92 px-3.5 py-2 text-xs leading-relaxed text-slate-200 shadow-lg">
              {speech}
            </div>
          )}
        </div>

        {hoverLabel && (
          <div className="rounded-lg border border-white/12 bg-[#0c0e15]/94 px-3 py-1.5 text-xs font-medium text-slate-100 shadow-lg whitespace-nowrap">
            {hoverLabel}
          </div>
        )}
      </header>

      {/* Desktop Hood Windows */}
      {!dockCollapsed && (
        <DesktopWindows
          windows={windows}
          items={items}
          tvState={tvState}
          musicState={musicState}
          outfit={outfit}
          wallpaperTheme={wallpaperTheme}
          mirrorEnabled={mirrorEnabled}
          mirrorError={mirrorError}
          messages={messages}
          brainLoading={brainLoading}
          brainError={brainError}
          autonomousMode={autonomousMode}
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
                : 'Watch this move!'
            );
          }}
          onToggleMirror={handleToggleMirror}
          onSendChat={(text) => callMarinBrain('chat', text)}
          onToggleAutonomous={() => setAutonomousMode((a) => !a)}
          onTriggerAutonomyNow={() => callMarinBrain('autonomy')}
        />
      )}

      {/* Collapsible Bottom Control Dock */}
      <BottomDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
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
        muted={muted}
        onToggleMute={() => {
          const next = !muted;
          soundEngine.muted = next;
          if (audioElRef.current) audioElRef.current.muted = next;
          setMuted(next);
        }}
        onOpenWindow={(type) => {
          const titles: Record<typeof type, string> = {
            explorer: 'Desktop Files',
            editor: 'Editor',
            tv_browser: "Marin's TV Browser",
            studio: 'Rooms & Dress',
            brain: 'Marin AGI Brain',
          };
          openWindow(type, titles[type]);
        }}
      />
    </div>
  );
}
