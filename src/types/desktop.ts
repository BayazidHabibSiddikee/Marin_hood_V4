export type DesktopItemKind = 'folder' | 'file' | 'app' | 'tv' | 'clock' | 'weather' | 'memo';

export type MarinOutfitId =
  | 'school_uniform'
  | 'shizuku_gothic'
  | 'black_lobelia'
  | 'cozy_hoodie'
  | 'pool_bikini'
  | 'office_blazer'
  | 'chef_apron';

export type WallpaperThemeId =
  | 'desktop_hood'
  | 'swimming_pool'
  | 'office_room'
  | 'cooking_room'
  | 'cosplay_atelier'
  | 'gaming_loft'
  | 'sakura_balcony'
  | 'study_library'
  | 'stage_concert';

export type RoomWallFinishId =
  | 'room_default'
  | 'exposed_brick'
  | 'sakura_wallpaper'
  | 'pastel_stripes'
  | 'marble_wainscot'
  | 'acoustic_hex'
  | 'shoji_cedar'
  | 'subway_tile'
  | 'starry_damask'
  | 'patterned_tile'
  | 'custom_paint';

export type RoomTilePatternId =
  | 'subway'
  | 'checker'
  | 'herringbone'
  | 'mosaic_hex'
  | 'diamond'
  | 'terrazzo';

export type WallArtSlotId = 'back_right' | 'right_wall' | 'left_wall';

export type WallArtworkPresetId =
  | 'none'
  | 'shizuku_edition'
  | 'tokyo_sunset'
  | 'botanical_monstera'
  | 'minimal_bauhaus'
  | 'sakura_ukiyoe'
  | 'neon_arcade'
  | 'starry_constellation'
  | 'marin_polaroid'
  | 'custom_upload';

export type WallFrameStyleId =
  | 'matte_black'
  | 'museum_oak'
  | 'brushed_brass'
  | 'gallery_white'
  | 'frameless_poster';

export interface WallArtSlotConfig {
  artworkId: WallArtworkPresetId;
  frameStyle: WallFrameStyleId;
  customImageDataUrl?: string | null;
}

export interface RoomWallSettings {
  finishId: RoomWallFinishId;
  customColor: string;
  customWallpaperDataUrl?: string | null;
  tilePattern?: RoomTilePatternId;
  tileColorA?: string;
  tileColorB?: string;
  tileGroutColor?: string;
  wallArt?: Partial<Record<WallArtSlotId, WallArtSlotConfig>>;
}

export type MarinModeId =
  | 'companion'
  | 'autonomous_agent'
  | 'workspace_secretary'
  | 'livestream_idol'
  | 'pool_relax'
  | 'chef_care'
  | 'gamer_buddy'
  | 'romantic_partner';

export type MarinMood =
  | 'happy'
  | 'blush'
  | 'excited'
  | 'focused'
  | 'sleepy'
  | 'surprised'
  | 'romantic'
  | 'teasing';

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
  | 'groove'
  | 'swim_relax'
  | 'cook_stir'
  | 'type_work'
  | 'stream_host'
  | 'eat_meal'
  | 'study_read'
  | 'clean_work'
  | 'game_play';

export type CameraPresetId =
  | 'desktop'
  | 'marin'
  | 'portrait'
  | 'tv_lounge'
  | 'wallpaper'
  | 'overhead';

export type WindowType =
  | 'explorer'
  | 'editor'
  | 'tv_browser'
  | 'studio'
  | 'brain'
  | 'weather'
  | 'workspace'
  | 'livestream'
  | 'games'
  | 'youtube_creator'
  | 'schedule'
  | 'camera_booth';

export type WorkspaceHubTab = 'gmail' | 'drive' | 'meet' | 'forms';

export type GameId =
  | 'snake'
  | 'room_chase'
  | 'rps_gesture'
  | 'dance_duel'
  | 'catch_hearts'
  | 'simon_poses'
  | 'tic_tac_toe';

export interface DesktopItem {
  id: string;
  name: string;
  kind: DesktopItemKind;
  parentId: string | null;
  content?: string;
  appType?:
    | 'explorer'
    | 'editor'
    | 'tv_browser'
    | 'studio'
    | 'workspace'
    | 'livestream'
    | 'games'
    | 'youtube_creator'
    | 'schedule'
    | 'camera_booth';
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
  mode: 'browser' | 'lofi' | 'arcade' | 'youtube' | 'livestream' | 'youtube_vlog' | 'game';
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

export interface WeatherForecastDay {
  dateLabel: string;
  conditionType: string;
  conditionText: string;
  maxTempC: number;
  minTempC: number;
  precipChance: number;
}

export interface RoomWeatherData {
  locationLabel: string;
  roomLabel: string;
  latitude: number;
  longitude: number;
  isDaytime: boolean;
  conditionType: string;
  conditionText: string;
  tempC: number;
  feelsLikeC: number;
  humidity: number;
  windKmh: number;
  uvIndex: number;
  precipChance: number;
  forecast: WeatherForecastDay[];
  attribution?: string;
  updatedAt: string;
  loading?: boolean;
  error?: string | null;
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
  type: WindowType;
  itemId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  minimized: boolean;
  maximized: boolean;
}

export interface StreamChatMessage {
  id: string;
  author: string;
  role: 'viewer' | 'user' | 'marin';
  text: string;
  timestamp: string;
}

export interface LivestreamState {
  isLive: boolean;
  mode: 'solo' | 'with_user';
  title: string;
  topic: string;
  viewerCount: number;
  meetUri?: string;
  startedAt?: string;
  chat: StreamChatMessage[];
}

export interface DailyScheduleSlot {
  id: string;
  startHour: number;
  endHour: number;
  timeLabel: string;
  title: string;
  category: 'eat' | 'study' | 'work' | 'youtube' | 'play' | 'relax';
  room: WallpaperThemeId;
  outfit: MarinOutfitId;
  action: MarinActionType;
  mood: MarinMood;
  targetSpot: [number, number];
  reason: string;
  speechLine: string;
}

export interface YoutubeVideoEntry {
  id: string;
  dateKey: string;
  title: string;
  hook: string;
  description: string;
  scriptLines: string[];
  tags: string[];
  relatedVideos: TvCitation[];
  videoUrl?: string;
  durationSec: number;
  views: number;
  likes: number;
  createdAt: string;
}

export interface PhysicalGameOverlay {
  active: boolean;
  gameId?: GameId;
  marinTarget?: [number, number];
  snakeCells?: Array<[number, number]>;
  foodCell?: [number, number];
  beaconPos?: [number, number];
  score?: number;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  size?: string;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  unread: boolean;
}

export interface GmailMessageDetail extends GmailMessageSummary {
  to: string;
  bodyText: string;
}

export interface MeetSpaceInfo {
  name: string;
  meetingUri: string;
  meetingCode: string;
  activeConference?: string | null;
}

export interface GoogleFormSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface GoogleFormDetail {
  formId: string;
  title: string;
  description?: string;
  responderUri?: string;
  items: Array<{
    itemId?: string;
    title: string;
    kind: string;
  }>;
  responseCount: number;
  recentResponses: Array<{
    responseId: string;
    lastSubmittedTime?: string;
    summary: string;
  }>;
}

export interface PendingWorkspaceAction {
  id: string;
  service: 'gmail' | 'drive' | 'meet' | 'forms';
  actionLabel: string;
  summary: string;
  details: string[];
  destructive?: boolean;
  execute: () => Promise<void>;
}

export type PhotoFilterId =
  | 'natural'
  | 'tokyo_sakura'
  | 'golden_hour'
  | 'kodak_film'
  | 'cyber_akiba'
  | 'cinematic_teal'
  | 'shizuku_noir'
  | 'vintage_vhs'
  | 'moonlight_blue'
  | 'dreamy_peach';

export interface PhotoGradeSettings {
  exposure: number; // -0.5 .. +0.5
  contrast: number; // 0.6 .. 1.6
  saturation: number; // 0 .. 1.8
  temperature: number; // -1 .. +1 (cool blue <-> warm amber)
  tint: number; // -1 .. +1 (green <-> magenta)
  vignette: number; // 0 .. 1
  grain: number; // 0 .. 0.35
  fade: number; // 0 .. 0.35
  shadowTint: [number, number, number]; // 0..1 RGB
  shadowStrength: number; // 0 .. 0.6
  highlightTint: [number, number, number]; // 0..1 RGB
  highlightStrength: number; // 0 .. 0.6
  intensity: number; // 0 .. 1
}

export interface PhotoFilterPreset {
  id: PhotoFilterId;
  label: string;
  subtitle: string;
  swatchColors: [string, string, string];
  grade: Omit<PhotoGradeSettings, 'intensity'>;
}

export interface CapturedPhoto {
  id: string;
  dataUrl: string;
  source: '3d_feed' | 'webcam';
  presetId: PhotoFilterId;
  presetLabel: string;
  cameraPreset: CameraPresetId;
  createdAt: string;
}

export type LightingMoodPresetId =
  | 'studio'
  | 'neon_night'
  | 'stage_spot'
  | 'warm_sunset'
  | 'soft_day';

export interface SceneLightingSettings {
  ambientIntensity: number; // 0 .. 2.2
  neonGlow: number; // 0 .. 2.5
  spotlightIntensity: number; // 0 .. 3.0
  neonColor: string; // '' means follow active room accent color
  spotlightColor: string;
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
    | 'perform_action'
    | 'set_mode'
    | 'toggle_livestream'
    | 'open_window'
    | 'workspace_proposal';
  payload: Record<string, unknown>;
}
