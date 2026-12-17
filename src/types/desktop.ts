export type DesktopItemKind = 'folder' | 'file' | 'app' | 'tv' | 'clock';

export type MarinOutfitId =
  | 'school_uniform'
  | 'shizuku_gothic'
  | 'black_lobelia'
  | 'cozy_hoodie';

export type WallpaperThemeId =
  | 'desktop_hood'
  | 'cosplay_atelier'
  | 'gaming_loft'
  | 'sakura_balcony'
  | 'study_library'
  | 'stage_concert';

export type MarinMood =
  | 'happy'
  | 'blush'
  | 'excited'
  | 'focused'
  | 'sleepy'
  | 'surprised';

export type MarinActionType =
  | 'idle'
  | 'walk_to'
  | 'touch_item'
  | 'headpat'
  | 'poke'
  | 'wave'
  | 'idol_dance'
  | 'twirl_pose'
  | 'sit_lounge'
  | 'cheer'
  | 'groove';

export type CameraPresetId = 'desktop' | 'marin' | 'tv_lounge' | 'wallpaper';

export interface DesktopItem {
  id: string;
  name: string;
  kind: DesktopItemKind;
  parentId: string | null;
  content?: string;
  appType?: 'explorer' | 'editor' | 'tv_browser' | 'studio';
  accentColor: string;
  position: [number, number, number];
  updatedAt: string;
  editedBy?: 'user' | 'marin';
}

export interface TvCitation {
  title?: string;
  url: string;
}

export interface TvState {
  isOn: boolean;
  mode: 'browser' | 'lofi' | 'arcade' | 'youtube';
  query: string;
  url: string;
  title: string;
  summary: string;
  citations: TvCitation[];
  youtubeId?: string;
  loading: boolean;
  error?: string | null;
}

export interface MusicState {
  isPlaying: boolean;
  source: 'none' | 'youtube' | 'local_audio' | 'synth_beat';
  title: string;
  youtubeId: string | null;
  beatEnergy: number; // 0..1
}

export interface MirrorPose {
  headYaw: number;
  headPitch: number;
  bodyLean: number;
  handRaise: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'marin' | 'system';
  text: string;
  timestamp: string;
  mood?: MarinMood;
  action?: MarinActionType;
  toolActions?: string[];
}

export interface OpenWindow {
  id: string;
  title: string;
  type: 'explorer' | 'editor' | 'tv_browser' | 'studio' | 'brain';
  itemId?: string;
}

export interface DesktopMutationEvent {
  type:
    | 'create_file'
    | 'edit_file'
    | 'delete_file'
    | 'create_folder'
    | 'open_item'
    | 'tv_browse'
    | 'play_music'
    | 'change_outfit'
    | 'set_wallpaper'
    | 'perform_action';
  payload: Record<string, unknown>;
}
