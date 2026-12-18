import React, { useState, useEffect, useRef } from 'react';
import {
  Folder,
  FileText,
  Plus,
  Trash2,
  Save,
  Tv,
  Power,
  Send,
  Sparkles,
  Hand,
  Brain,
  Search,
  ExternalLink,
  Shirt,
  Video,
  VideoOff,
  Music,
  Upload,
  Square,
  CloudSun,
  MapPin,
  RefreshCw,
  Droplets,
  Wind,
  Sun,
  Briefcase,
  Radio,
  Bot,
  Gamepad2,
  Film,
  CalendarClock,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Glasses,
  ScanEye,
  Aperture,
  Paintbrush,
  ImagePlus,
  RotateCcw,
  Grid3X3,
  Frame,
} from 'lucide-react';
import type {
  CameraPresetId,
  CapturedPhoto,
  ChatMessage,
  DailyScheduleSlot,
  DesktopItem,
  LivestreamState,
  MarinActionType,
  MarinModeId,
  MarinMood,
  MarinOutfitId,
  MusicState,
  OpenWindow,
  PendingWorkspaceAction,
  PhotoFilterId,
  PhotoGradeSettings,
  PhysicalGameOverlay,
  RoomWallSettings,
  RoomWeatherData,
  SceneLightingSettings,
  TvState,
  WallArtSlotId,
  WallpaperThemeId,
  WorkspaceHubTab,
  YoutubeVideoEntry,
} from '../types/desktop';
import { MARIN_MODES, MARIN_OUTFITS, WORKSPACE_ROOMS } from '../data/initialDesktop';
import type { SimulatedWeatherPreset } from '../utils/dailySchedule';
import type { GradeOverrides } from '../utils/photoFilters';
import {
  DEFAULT_WALL_ART,
  DESIGNER_WALL_COLORS,
  normalizeWallSettings,
  ROOM_WALL_FINISHES,
  TILE_COLOR_PALETTES,
  TILE_PATTERN_OPTIONS,
  WALL_ART_SLOTS,
  WALL_ARTWORK_PRESETS,
  WALL_FRAME_STYLES,
} from '../utils/wallFinishes';
import {
  isVoiceRecognitionSupported,
  MarinVoiceRecognizer,
} from '../utils/voiceSpeech';
import { DesktopWindowFrame } from './DesktopWindowFrame';
import { WorkspaceHubPanel, type WorkspaceSnapshot } from './WorkspaceHubPanel';
import { LivestreamPanel } from './LivestreamPanel';
import { GamingRoomPanel } from './GamingRoomPanel';
import { YoutubeStudioPanel } from './YoutubeStudioPanel';
import { SchedulePanel } from './SchedulePanel';
import { PhotoStudioPanel } from './PhotoStudioPanel';

interface DesktopWindowsProps {
  windows: OpenWindow[];
  items: DesktopItem[];
  tvState: TvState;
  musicState: MusicState;
  weatherData: RoomWeatherData | null;
  useFahrenheit: boolean;
  onToggleUnits: () => void;
  onRefreshRoomWeather: () => void;
  onUseMyLocationWeather: () => void;
  outfit: MarinOutfitId;
  wallpaperTheme: WallpaperThemeId;
  marinMode: MarinModeId;
  onChangeMode: (mode: MarinModeId) => void;
  mirrorEnabled: boolean;
  mirrorError: string | null;
  messages: ChatMessage[];
  brainLoading: boolean;
  brainError: string | null;
  autonomousMode: boolean;
  workspaceToken: string | null;
  activeWorkspaceTab: WorkspaceHubTab;
  onChangeWorkspaceTab: (tab: WorkspaceHubTab) => void;
  onWorkspaceUnauthorized: () => void;
  onWorkspaceReSignIn: () => void;
  onRequestWorkspaceConfirm: (action: PendingWorkspaceAction) => void;
  onSnapshotUpdate: (snapshot: WorkspaceSnapshot) => void;
  onAttachMeetToStream: (uri: string) => void;
  livestreamState: LivestreamState;
  onStartStream: (mode: 'solo' | 'with_user', title: string, topic: string) => void;
  onStopStream: () => void;
  onSendStreamMessage: (text: string) => void;
  onTriggerStreamTick: () => void;
  onOpenMeetTab: () => void;
  onFocusWindow: (id: string) => void;
  onMoveWindow: (id: string, x: number, y: number) => void;
  onResizeWindow: (id: string, width: number, height: number) => void;
  onMinimizeWindow: (id: string) => void;
  onToggleMaximizeWindow: (id: string) => void;
  onCloseWindow: (id: string) => void;
  onOpenItem: (itemId: string) => void;
  onSaveFile: (itemId: string, newContent: string) => void;
  onCreateFile: (name: string, content: string, parentId: string | null) => void;
  onCreateFolder: (name: string) => void;
  onDeleteItem: (itemId: string) => void;
  onSendMarinToItem: (itemId: string) => void;
  onTvBrowse: (query: string) => void;
  onPlayYoutube: (urlOrId: string) => void;
  onPlayLocalAudio: (file: File) => void;
  onToggleSynthBeat: () => void;
  onStopMusic: () => void;
  onUpdateTv: (next: Partial<TvState>) => void;
  onChangeOutfit: (outfit: MarinOutfitId) => void;
  onChangeWallpaper: (theme: WallpaperThemeId) => void;
  onTriggerDance: (action: MarinActionType) => void;
  onToggleMirror: () => void;
  onSendChat: (text: string) => void;
  onToggleAutonomous: () => void;
  onTriggerAutonomyNow: () => void;
  onWalkMarinPhysical: (x: number, z: number, speed?: number) => void;
  onGameOverlayChange: (overlay: PhysicalGameOverlay | null) => void;
  onCommandMarin: (action: MarinActionType, mood?: MarinMood) => void;
  onSetSpeech: (text: string) => void;
  onBroadcastVlogToTv: (entry: YoutubeVideoEntry) => void;
  onSaveVlogToDrive: (name: string, content: string) => void;
  autoSchedule: boolean;
  onToggleAutoSchedule: () => void;
  simWeather: SimulatedWeatherPreset;
  onChangeSimWeather: (sim: SimulatedWeatherPreset) => void;
  simHour: number | null;
  onChangeSimHour: (hour: number | null) => void;
  onSyncScheduleSlot: (slot: DailyScheduleSlot) => void;
  voiceReplyEnabled: boolean;
  onToggleVoiceReply: () => void;
  xrMode: 'none' | 'vr' | 'ar';
  xrSupport: { vr: boolean; ar: boolean };
  onEnterWebXR: (mode: 'immersive-vr' | 'immersive-ar') => void;
  onExitWebXR: () => void;
  activeCamera: CameraPresetId;
  onSelectCamera: (preset: CameraPresetId) => void;
  photoFilterId: PhotoFilterId;
  onSelectPhotoFilter: (id: PhotoFilterId) => void;
  photoIntensity: number;
  onChangePhotoIntensity: (value: number) => void;
  photoOverrides: GradeOverrides;
  onChangePhotoOverride: (key: keyof GradeOverrides, value: number) => void;
  onResetPhotoGrade: () => void;
  effectivePhotoGrade: PhotoGradeSettings;
  capturedPhotos: CapturedPhoto[];
  onCapture3dPhoto: () => void;
  onSaveWebcamPhoto: (dataUrl: string) => void;
  onDeletePhoto: (id: string) => void;
  sceneLighting: SceneLightingSettings;
  onChangeSceneLighting: (next: SceneLightingSettings) => void;
  onResetSceneLighting: () => void;
  wallSettings: RoomWallSettings;
  onChangeWallSettings: (next: RoomWallSettings) => void;
  focusedWallArtSlot?: WallArtSlotId | null;
}

export const DesktopWindows: React.FC<DesktopWindowsProps> = ({
  windows,
  items,
  tvState,
  musicState,
  weatherData,
  useFahrenheit,
  onToggleUnits,
  onRefreshRoomWeather,
  onUseMyLocationWeather,
  outfit,
  wallpaperTheme,
  marinMode,
  onChangeMode,
  mirrorEnabled,
  mirrorError,
  messages,
  brainLoading,
  brainError,
  autonomousMode,
  workspaceToken,
  activeWorkspaceTab,
  onChangeWorkspaceTab,
  onWorkspaceUnauthorized,
  onWorkspaceReSignIn,
  onRequestWorkspaceConfirm,
  onSnapshotUpdate,
  onAttachMeetToStream,
  livestreamState,
  onStartStream,
  onStopStream,
  onSendStreamMessage,
  onTriggerStreamTick,
  onOpenMeetTab,
  onFocusWindow,
  onMoveWindow,
  onResizeWindow,
  onMinimizeWindow,
  onToggleMaximizeWindow,
  onCloseWindow,
  onOpenItem,
  onSaveFile,
  onCreateFile,
  onCreateFolder,
  onDeleteItem,
  onSendMarinToItem,
  onTvBrowse,
  onPlayYoutube,
  onPlayLocalAudio,
  onToggleSynthBeat,
  onStopMusic,
  onUpdateTv,
  onChangeOutfit,
  onChangeWallpaper,
  onTriggerDance,
  onToggleMirror,
  onSendChat,
  onToggleAutonomous,
  onTriggerAutonomyNow,
  onWalkMarinPhysical,
  onGameOverlayChange,
  onCommandMarin,
  onSetSpeech,
  onBroadcastVlogToTv,
  onSaveVlogToDrive,
  autoSchedule,
  onToggleAutoSchedule,
  simWeather,
  onChangeSimWeather,
  simHour,
  onChangeSimHour,
  onSyncScheduleSlot,
  voiceReplyEnabled,
  onToggleVoiceReply,
  xrMode,
  xrSupport,
  onEnterWebXR,
  onExitWebXR,
  activeCamera,
  onSelectCamera,
  photoFilterId,
  onSelectPhotoFilter,
  photoIntensity,
  onChangePhotoIntensity,
  photoOverrides,
  onChangePhotoOverride,
  onResetPhotoGrade,
  effectivePhotoGrade,
  capturedPhotos,
  onCapture3dPhoto,
  onSaveWebcamPhoto,
  onDeletePhoto,
  sceneLighting,
  onChangeSceneLighting,
  onResetSceneLighting,
  wallSettings,
  onChangeWallSettings,
  focusedWallArtSlot,
}) => {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [draftContent, setDraftContent] = useState<Record<string, string>>({});
  const [tvQueryInput, setTvQueryInput] = useState(tvState.query);
  const [ytUrlInput, setYtUrlInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [selectedArtSlot, setSelectedArtSlot] = useState<WallArtSlotId>('back_right');
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceInterim, setVoiceInterim] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const voiceRecognizerRef = useRef<MarinVoiceRecognizer | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (focusedWallArtSlot) {
      setSelectedArtSlot(focusedWallArtSlot);
    }
  }, [focusedWallArtSlot]);

  useEffect(() => {
    setDraftContent((prev) => {
      const keys = Object.keys(prev);
      if (keys.length === 0) return prev;
      let changed = false;
      const next = { ...prev };
      for (const k of keys) {
        const current = items.find((it) => it.id === k);
        if (!current || (current.content ?? '') === next[k]) {
          delete next[k];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [items]);

  useEffect(() => {
    return () => {
      voiceRecognizerRef.current?.stop();
    };
  }, []);

  const toggleVoiceMic = () => {
    if (voiceListening) {
      voiceRecognizerRef.current?.stop();
      setVoiceListening(false);
      setVoiceInterim('');
      return;
    }

    if (!voiceRecognizerRef.current) {
      voiceRecognizerRef.current = new MarinVoiceRecognizer();
    }

    setVoiceError(null);
    setVoiceInterim('');
    voiceRecognizerRef.current.start({
      onStart: () => setVoiceListening(true),
      onInterim: (text) => setVoiceInterim(text),
      onFinal: (finalText) => {
        setVoiceInterim('');
        setVoiceListening(false);
        onSendChat(finalText);
      },
      onError: (msg) => {
        setVoiceError(msg);
        setVoiceListening(false);
        setVoiceInterim('');
      },
      onEnd: () => {
        setVoiceListening(false);
      },
    });
  };

  useEffect(() => {
    setTvQueryInput(tvState.query);
  }, [tvState.query]);

  useEffect(() => {
    const nextDrafts: Record<string, string> = {};
    for (const w of windows) {
      if (w.type === 'editor' && w.itemId) {
        const file = items.find((it) => it.id === w.itemId);
        if (file) {
          nextDrafts[file.id] = file.content ?? '';
        }
      }
    }
    setDraftContent((prev) => ({ ...prev, ...nextDrafts }));
  }, [windows, items]);

  if (windows.length === 0) return null;

  const fmtTemp = (c: number) =>
    useFahrenheit ? `${Math.round((c * 9) / 5 + 32)}°F` : `${Math.round(c)}°C`;

  return (
    <>
      {windows.map((win) => {
        if (win.type === 'workspace') {
          return (
            <DesktopWindowFrame
              key={win.id}
              win={win}
              icon={<Briefcase className="h-4 w-4 text-indigo-400" />}
              onFocus={onFocusWindow}
              onMove={onMoveWindow}
              onResize={onResizeWindow}
              onMinimize={onMinimizeWindow}
              onToggleMaximize={onToggleMaximizeWindow}
              onClose={onCloseWindow}
            >
              <WorkspaceHubPanel
                token={workspaceToken}
                activeTab={activeWorkspaceTab}
                onChangeTab={onChangeWorkspaceTab}
                onUnauthorized={onWorkspaceUnauthorized}
                onReSignIn={onWorkspaceReSignIn}
                onRequestConfirm={onRequestWorkspaceConfirm}
                onAskMarinDraft={(prompt) => onSendChat(prompt)}
                onSnapshotUpdate={onSnapshotUpdate}
                onAttachMeetToStream={onAttachMeetToStream}
              />
            </DesktopWindowFrame>
          );
        }

        if (win.type === 'livestream') {
          return (
            <DesktopWindowFrame
              key={win.id}
              win={win}
              icon={<Radio className="h-4 w-4 text-red-400" />}
              onFocus={onFocusWindow}
              onMove={onMoveWindow}
              onResize={onResizeWindow}
              onMinimize={onMinimizeWindow}
              onToggleMaximize={onToggleMaximizeWindow}
              onClose={onCloseWindow}
            >
              <LivestreamPanel
                livestreamState={livestreamState}
                onStartStream={onStartStream}
                onStopStream={onStopStream}
                onSendStreamMessage={onSendStreamMessage}
                onTriggerStreamTick={onTriggerStreamTick}
                onOpenMeetTab={onOpenMeetTab}
              />
            </DesktopWindowFrame>
          );
        }

        if (win.type === 'games') {
          return (
            <DesktopWindowFrame
              key={win.id}
              win={win}
              icon={<Gamepad2 className="h-4 w-4 text-cyan-400" />}
              onFocus={onFocusWindow}
              onMove={onMoveWindow}
              onResize={onResizeWindow}
              onMinimize={onMinimizeWindow}
              onToggleMaximize={onToggleMaximizeWindow}
              onClose={onCloseWindow}
            >
              <GamingRoomPanel
                onWalkMarinPhysical={onWalkMarinPhysical}
                onGameOverlayChange={onGameOverlayChange}
                onTriggerMarinAction={onCommandMarin}
                onSetGameRoom={() => onChangeWallpaper('gaming_loft')}
                onUpdateTvGame={(title, summary) =>
                  onUpdateTv({ isOn: true, mode: 'game', title, summary })
                }
                onSpeech={onSetSpeech}
              />
            </DesktopWindowFrame>
          );
        }

        if (win.type === 'youtube_creator') {
          return (
            <DesktopWindowFrame
              key={win.id}
              win={win}
              icon={<Film className="h-4 w-4 text-rose-400" />}
              onFocus={onFocusWindow}
              onMove={onMoveWindow}
              onResize={onResizeWindow}
              onMinimize={onMinimizeWindow}
              onToggleMaximize={onToggleMaximizeWindow}
              onClose={onCloseWindow}
            >
              <YoutubeStudioPanel
                room={wallpaperTheme}
                outfit={outfit}
                weatherData={weatherData}
                onBroadcastToTv={onBroadcastVlogToTv}
                onTriggerMarinAction={onCommandMarin}
                onSaveScriptToDrive={onSaveVlogToDrive}
                onSpeech={onSetSpeech}
              />
            </DesktopWindowFrame>
          );
        }

        if (win.type === 'schedule') {
          return (
            <DesktopWindowFrame
              key={win.id}
              win={win}
              icon={<CalendarClock className="h-4 w-4 text-amber-400" />}
              onFocus={onFocusWindow}
              onMove={onMoveWindow}
              onResize={onResizeWindow}
              onMinimize={onMinimizeWindow}
              onToggleMaximize={onToggleMaximizeWindow}
              onClose={onCloseWindow}
            >
              <SchedulePanel
                weatherData={weatherData}
                autoFollow={autoSchedule}
                onToggleAutoFollow={onToggleAutoSchedule}
                simWeather={simWeather}
                onChangeSimWeather={onChangeSimWeather}
                simHour={simHour}
                onChangeSimHour={onChangeSimHour}
                onSyncNow={onSyncScheduleSlot}
              />
            </DesktopWindowFrame>
          );
        }

        if (win.type === 'camera_booth') {
          return (
            <DesktopWindowFrame
              key={win.id}
              win={win}
              icon={<Aperture className="h-4 w-4 text-cyan-400" />}
              onFocus={onFocusWindow}
              onMove={onMoveWindow}
              onResize={onResizeWindow}
              onMinimize={onMinimizeWindow}
              onToggleMaximize={onToggleMaximizeWindow}
              onClose={onCloseWindow}
            >
              <PhotoStudioPanel
                activeCamera={activeCamera}
                onSelectCamera={onSelectCamera}
                activeFilterId={photoFilterId}
                onSelectFilter={onSelectPhotoFilter}
                intensity={photoIntensity}
                onChangeIntensity={onChangePhotoIntensity}
                overrides={photoOverrides}
                onChangeOverride={onChangePhotoOverride}
                onResetGrade={onResetPhotoGrade}
                effectiveGrade={effectivePhotoGrade}
                capturedPhotos={capturedPhotos}
                onCapture3dPhoto={onCapture3dPhoto}
                onSaveWebcamPhoto={onSaveWebcamPhoto}
                onDeletePhoto={onDeletePhoto}
                sceneLighting={sceneLighting}
                onChangeSceneLighting={onChangeSceneLighting}
                onResetSceneLighting={onResetSceneLighting}
              />
            </DesktopWindowFrame>
          );
        }

        if (win.type === 'weather') {
          return (
            <DesktopWindowFrame
              key={win.id}
              win={win}
              icon={<CloudSun className="h-4 w-4 text-amber-400" />}
              headerActions={
                <button
                  type="button"
                  onClick={onToggleUnits}
                  className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-mono text-slate-200 hover:bg-white/12"
                >
                  {useFahrenheit ? '°F' : '°C'}
                </button>
              }
              onFocus={onFocusWindow}
              onMove={onMoveWindow}
              onResize={onResizeWindow}
              onMinimize={onMinimizeWindow}
              onToggleMaximize={onToggleMaximizeWindow}
              onClose={onCloseWindow}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 bg-[#121520] px-4 py-2">
                <button
                  type="button"
                  onClick={onRefreshRoomWeather}
                  className="flex items-center gap-1.5 rounded-lg bg-white/8 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/15"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Sync Room City</span>
                </button>
                <button
                  type="button"
                  onClick={onUseMyLocationWeather}
                  className="flex items-center gap-1.5 rounded-lg bg-sky-600/25 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-600/40"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Use My Location</span>
                </button>
              </div>

              <div className="desktop-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                {!weatherData || weatherData.loading ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Fetching live weather forecast...
                  </div>
                ) : weatherData.error ? (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/15 p-3 text-xs text-amber-200">
                    {weatherData.error}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#121622] p-3.5">
                      <div>
                        <div className="text-[11px] font-mono uppercase tracking-wide text-sky-400">
                          {weatherData.roomLabel} · {weatherData.locationLabel}
                        </div>
                        <div className="mt-1 font-display text-3xl font-bold text-white tabular-nums">
                          {fmtTemp(weatherData.tempC)}
                        </div>
                        <div className="text-xs text-slate-300">
                          {weatherData.conditionText} · Feels like {fmtTemp(weatherData.feelsLikeC)}
                        </div>
                      </div>
                      <div className="space-y-1 text-right text-[11px] text-slate-300 tabular-nums">
                        <div className="flex items-center justify-end gap-1">
                          <Droplets className="h-3 w-3 text-sky-400" />
                          <span>{weatherData.humidity}% humidity</span>
                        </div>
                        <div className="flex items-center justify-end gap-1">
                          <Wind className="h-3 w-3 text-slate-400" />
                          <span>{Math.round(weatherData.windKmh)} km/h wind</span>
                        </div>
                        <div className="flex items-center justify-end gap-1">
                          <Sun className="h-3 w-3 text-amber-400" />
                          <span>UV {weatherData.uvIndex} · {weatherData.precipChance}% rain</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 text-xs font-medium text-slate-300">
                        Multi-Day Forecast
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {weatherData.forecast.map((day, idx) => (
                          <div
                            key={`${day.dateLabel}-${idx}`}
                            className="rounded-xl border border-white/8 bg-[#121622] p-2.5"
                          >
                            <div className="flex items-center justify-between text-xs font-semibold text-white">
                              <span>{day.dateLabel}</span>
                              <span className="font-mono text-amber-300 tabular-nums">
                                {fmtTemp(day.maxTempC)} / {fmtTemp(day.minTempC)}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                              <span className="truncate">{day.conditionText}</span>
                              <span className="ml-2 shrink-0 text-sky-400 tabular-nums">
                                {day.precipChance}%
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {weatherData.attribution && (
                      <div className="text-right text-[10px] text-slate-500">
                        {weatherData.attribution}
                      </div>
                    )}
                  </>
                )}
              </div>
            </DesktopWindowFrame>
          );
        }

        if (win.type === 'explorer') {
          const visibleItems = items.filter(
            (it) =>
              it.parentId === selectedFolderId &&
              it.kind !== 'tv' &&
              it.kind !== 'clock' &&
              it.kind !== 'weather' &&
              it.kind !== 'memo'
          );
          const currentFolder = items.find((it) => it.id === selectedFolderId);

          return (
            <DesktopWindowFrame
              key={win.id}
              win={{
                ...win,
                title: currentFolder ? `Files · ${currentFolder.name}` : win.title,
              }}
              icon={<Folder className="h-4 w-4 text-sky-400" />}
              onFocus={onFocusWindow}
              onMove={onMoveWindow}
              onResize={onResizeWindow}
              onMinimize={onMinimizeWindow}
              onToggleMaximize={onToggleMaximizeWindow}
              onClose={onCloseWindow}
            >
              <div className="flex items-center gap-2 border-b border-white/8 bg-[#121520] px-3.5 py-2.5">
                {selectedFolderId && (
                  <button
                    type="button"
                    onClick={() => setSelectedFolderId(null)}
                    className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/15 whitespace-nowrap"
                  >
                    Desktop
                  </button>
                )}
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="New file.md or Folder..."
                  className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#090b11] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newItemName.trim();
                    if (!clean) return;
                    if (clean.includes('.')) {
                      onCreateFile(clean, `# ${clean}\n\n`, selectedFolderId);
                    } else {
                      onCreateFolder(clean);
                    }
                    setNewItemName('');
                  }}
                  className="flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>

              <div className="desktop-scroll min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
                {visibleItems.length === 0 && (
                  <p className="py-6 text-center text-xs text-slate-500">
                    Empty folder. Ask Marin to write a file here.
                  </p>
                )}
                {visibleItems.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#121622] px-3 py-2 hover:border-white/20"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (it.kind === 'folder') {
                          setSelectedFolderId(it.id);
                        } else {
                          onOpenItem(it.id);
                        }
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      {it.kind === 'folder' ? (
                        <Folder className="h-4 w-4 shrink-0 text-rose-400" />
                      ) : (
                        <FileText className="h-4 w-4 shrink-0 text-emerald-400" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-slate-100">
                          {it.name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {it.kind} · {it.editedBy === 'marin' ? 'Marin' : 'Local'}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSendMarinToItem(it.id)}
                        title="Send Marin to touch"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                      >
                        <Hand className="h-3.5 w-3.5" />
                      </button>
                      {it.kind !== 'app' && (
                        <button
                          type="button"
                          onClick={() => onDeleteItem(it.id)}
                          title="Delete"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </DesktopWindowFrame>
          );
        }

        if (win.type === 'editor') {
          const file =
            items.find((it) => it.id === win.itemId) ||
            items.find((it) => it.kind === 'file');

          return (
            <DesktopWindowFrame
              key={win.id}
              win={{ ...win, title: file ? file.name : win.title }}
              icon={<FileText className="h-4 w-4 text-emerald-400" />}
              onFocus={onFocusWindow}
              onMove={onMoveWindow}
              onResize={onResizeWindow}
              onMinimize={onMinimizeWindow}
              onToggleMaximize={onToggleMaximizeWindow}
              onClose={onCloseWindow}
            >
              {file ? (
                <>
                  <div className="flex items-center justify-between border-b border-white/8 bg-[#121520] px-4 py-2 text-[11px] text-slate-400">
                    <span>Edited by {file.editedBy === 'marin' ? 'Marin' : 'You'}</span>
                    <button
                      type="button"
                      onClick={() => onSendMarinToItem(file.id)}
                      className="font-medium text-rose-400 hover:text-rose-300"
                    >
                      Have Marin touch
                    </button>
                  </div>
                  <textarea
                    value={draftContent[file.id] ?? file.content ?? ''}
                    onChange={(e) =>
                      setDraftContent((prev) => ({ ...prev, [file.id]: e.target.value }))
                    }
                    className="desktop-scroll min-h-0 w-full flex-1 resize-none bg-[#080a0f] p-4 font-mono text-xs leading-relaxed text-slate-200 focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-2 border-t border-white/8 bg-[#121520] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const text = draftContent[file.id] ?? file.content ?? '';
                        onSaveFile(file.id, text);
                        setDraftContent((prev) => {
                          const next = { ...prev };
                          delete next[file.id];
                          return next;
                        });
                      }}
                      className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="p-6 text-xs text-slate-400">No file selected.</div>
              )}
            </DesktopWindowFrame>
          );
        }

        if (win.type === 'tv_browser') {
          return (
            <DesktopWindowFrame
              key={win.id}
              win={win}
              icon={<Tv className="h-4 w-4 text-rose-400" />}
              headerActions={
                <button
                  type="button"
                  onClick={() => onUpdateTv({ isOn: !tvState.isOn })}
                  className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                    tvState.isOn
                      ? 'bg-rose-600 text-white'
                      : 'bg-white/10 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  <Power className="h-3 w-3" />
                  <span>{tvState.isOn ? 'On' : 'Off'}</span>
                </button>
              }
              onFocus={onFocusWindow}
              onMove={onMoveWindow}
              onResize={onResizeWindow}
              onMinimize={onMinimizeWindow}
              onToggleMaximize={onToggleMaximizeWindow}
              onClose={onCloseWindow}
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!tvQueryInput.trim() || tvState.loading) return;
                  onTvBrowse(tvQueryInput.trim());
                }}
                className="flex items-center gap-2 border-b border-white/8 bg-[#121520] px-3.5 py-2"
              >
                <input
                  type="text"
                  value={tvQueryInput}
                  onChange={(e) => setTvQueryInput(e.target.value)}
                  placeholder="Search anything or enter https:// URL..."
                  className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080a0f] px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={tvState.loading}
                  className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-50 whitespace-nowrap"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>{tvState.loading ? 'Browsing...' : 'Search'}</span>
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-2 border-b border-white/8 bg-[#0f131d] px-3.5 py-2">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!ytUrlInput.trim()) return;
                    onPlayYoutube(ytUrlInput.trim());
                    setYtUrlInput('');
                  }}
                  className="flex min-w-0 flex-1 items-center gap-1.5"
                >
                  <Music className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  <input
                    type="text"
                    value={ytUrlInput}
                    onChange={(e) => setYtUrlInput(e.target.value)}
                    placeholder="Paste YouTube link or ID..."
                    className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080a0f] px-2.5 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-white/12 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap"
                  >
                    Play YT
                  </button>
                </form>

                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onPlayLocalAudio(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  title="Play local audio file for beat-sync dance"
                  className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/12 whitespace-nowrap"
                >
                  <Upload className="h-3 w-3" />
                  <span>Audio</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleSynthBeat}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    musicState.isPlaying && musicState.source === 'synth_beat'
                      ? 'bg-emerald-600 text-white'
                      : 'border border-white/10 bg-white/5 text-slate-200 hover:bg-white/12'
                  }`}
                >
                  Lo-Fi Beat
                </button>
                {musicState.isPlaying && (
                  <button
                    type="button"
                    onClick={onStopMusic}
                    title="Stop Music"
                    className="rounded-lg bg-red-500/20 p-1 text-red-300 hover:bg-red-500/35"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 border-b border-white/8 px-3.5 py-2">
                {(
                  ['browser', 'youtube', 'youtube_vlog', 'game', 'lofi', 'arcade', 'livestream'] as const
                ).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdateTv({ isOn: true, mode: m })}
                    className={`rounded-lg px-2 py-1 text-xs font-medium ${
                      tvState.isOn && tvState.mode === m
                        ? 'bg-white/16 text-white'
                        : 'text-slate-400 hover:bg-white/8 hover:text-slate-200'
                    }`}
                  >
                    {m === 'browser'
                      ? 'Web'
                      : m === 'youtube'
                      ? 'YouTube'
                      : m === 'youtube_vlog'
                      ? 'Vlog'
                      : m === 'game'
                      ? 'Game'
                      : m === 'lofi'
                      ? 'Lo-Fi'
                      : m === 'arcade'
                      ? 'Arcade'
                      : 'Live'}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onTriggerDance('sit_lounge')}
                  className="ml-auto rounded-lg bg-white/8 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/15 whitespace-nowrap"
                >
                  Sit & Watch
                </button>
              </div>

              <div className="desktop-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                {tvState.error && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/15 p-3 text-xs text-amber-200">
                    {tvState.error}
                  </div>
                )}

                {tvState.mode === 'youtube' && tvState.youtubeId && (
                  <div className="overflow-hidden rounded-xl border border-white/10 bg-black aspect-video">
                    <iframe
                      title={tvState.title}
                      src={`https://www.youtube.com/embed/${tvState.youtubeId}?autoplay=1`}
                      allow="autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                      className="h-full w-full"
                    />
                  </div>
                )}

                {musicState.isPlaying && (
                  <div className="flex items-center justify-between rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-200">
                    <span className="truncate">Dancing to: {musicState.title}</span>
                    <span className="ml-2 font-mono text-[11px] tabular-nums">
                      {Math.round(musicState.beatEnergy * 100)}% beat
                    </span>
                  </div>
                )}

                <div>
                  <div className="font-display text-sm font-semibold text-white">
                    {tvState.title}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-sky-400">
                    {tvState.url}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300 select-text">
                    {tvState.summary}
                  </p>
                </div>

                {tvState.citations.length > 0 && (
                  <div className="space-y-1.5 border-t border-white/8 pt-3">
                    <div className="text-[11px] font-medium text-slate-400">
                      Grounded Web Sources
                    </div>
                    {tvState.citations.map((c, idx) => (
                      <a
                        key={`${c.url}-${idx}`}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-[#121622] px-3 py-2 text-xs text-sky-300 hover:border-sky-400/40"
                      >
                        <span className="truncate">{c.title || c.url}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </DesktopWindowFrame>
          );
        }

        if (win.type === 'studio') {
          return (
            <DesktopWindowFrame
              key={win.id}
              win={win}
              icon={<Shirt className="h-4 w-4 text-rose-400" />}
              onFocus={onFocusWindow}
              onMove={onMoveWindow}
              onResize={onResizeWindow}
              onMinimize={onMinimizeWindow}
              onToggleMaximize={onToggleMaximizeWindow}
              onClose={onCloseWindow}
            >
              <div className="desktop-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
                {/* 8 Marin Autonomous Modes */}
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                    <Bot className="h-3.5 w-3.5 text-rose-400" />
                    <span>Marin Robot Mode (8 Modes)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(MARIN_MODES) as MarinModeId[]).map((mid) => {
                      const modeInfo = MARIN_MODES[mid];
                      const active = marinMode === mid;
                      return (
                        <button
                          key={mid}
                          type="button"
                          onClick={() => onChangeMode(mid)}
                          className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                            active
                              ? 'border-rose-500 bg-rose-500/18 text-white'
                              : 'border-white/8 bg-[#121622] text-slate-300 hover:border-white/20'
                          }`}
                        >
                          <div className="text-xs font-semibold">{modeInfo.label}</div>
                          <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-400">
                            {modeInfo.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live2D Mirror */}
                <div className="rounded-xl border border-white/10 bg-[#121622] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-white">
                        Live2D User Mirror
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Cursor gaze is always active; toggle webcam to copy your moves
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleMirror}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                        mirrorEnabled
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white/10 text-slate-200 hover:bg-white/15'
                      }`}
                    >
                      {mirrorEnabled ? (
                        <>
                          <Video className="h-3.5 w-3.5" />
                          <span>Mirror On</span>
                        </>
                      ) : (
                        <>
                          <VideoOff className="h-3.5 w-3.5" />
                          <span>Mirror Me</span>
                        </>
                      )}
                    </button>
                  </div>
                  {mirrorError && (
                    <p className="mt-2 text-[11px] text-amber-300">{mirrorError}</p>
                  )}
                </div>

                {/* Immersive WebXR (VR & AR Headset Mode) */}
                <div className="rounded-xl border border-indigo-500/25 bg-[#121622] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-white">
                        Immersive WebXR (VR & AR)
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Step directly inside Marin’s 3D room in VR or place her in your real room via AR
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          xrMode === 'vr' ? onExitWebXR() : onEnterWebXR('immersive-vr')
                        }
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                          xrMode === 'vr'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-indigo-600/25 text-indigo-200 hover:bg-indigo-600/40'
                        }`}
                      >
                        <Glasses className="h-3.5 w-3.5" />
                        <span>{xrMode === 'vr' ? 'Exit VR' : 'Enter VR'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          xrMode === 'ar' ? onExitWebXR() : onEnterWebXR('immersive-ar')
                        }
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                          xrMode === 'ar'
                            ? 'bg-cyan-600 text-white'
                            : 'bg-cyan-600/25 text-cyan-200 hover:bg-cyan-600/40'
                        }`}
                      >
                        <ScanEye className="h-3.5 w-3.5" />
                        <span>{xrMode === 'ar' ? 'Exit AR' : 'Enter AR'}</span>
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px] text-slate-300">
                    <div className="rounded-lg border border-white/8 bg-[#0b0e17] px-2 py-1">
                      <span className="font-semibold text-cyan-300">Pinch / Trigger:</span> Tap or drag 3D windows & walk
                    </div>
                    <div className="rounded-lg border border-white/8 bg-[#0b0e17] px-2 py-1">
                      <span className="font-semibold text-rose-300">Reach Out:</span> Physical headpat, high-five & poke
                    </div>
                    <div className="rounded-lg border border-white/8 bg-[#0b0e17] px-2 py-1">
                      <span className="font-semibold text-amber-300">Open-Palm Wave:</span> Marin waves back
                    </div>
                    <div className="rounded-lg border border-white/8 bg-[#0b0e17] px-2 py-1">
                      <span className="font-semibold text-emerald-300">Fist Grab / Two Hands:</span> Move windows / Idol cheer
                    </div>
                    <div className="col-span-2 rounded-lg border border-cyan-500/20 bg-[#0b0e17] px-2 py-1">
                      <span className="font-semibold text-sky-300">Holo Hand Deck:</span> Floating holographic launcher follows your wrist for quick 1-pinch app launching & wrist orb toggling
                    </div>
                  </div>
                  <p className="mt-1.5 text-[10px] text-slate-400">
                    Headset runtime status: VR {xrSupport.vr ? 'Ready' : 'Browser/Device Required'} · AR {xrSupport.ar ? 'Ready' : 'Browser/Device Required'} · 25-Joint Hand Tracking Enabled
                  </p>
                </div>

                {/* 9 Workspace Rooms */}
                <div>
                  <div className="mb-2 text-xs font-medium text-slate-300">
                    Workspace Room (9 Rooms)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(WORKSPACE_ROOMS) as WallpaperThemeId[]).map((tid) => {
                      const room = WORKSPACE_ROOMS[tid];
                      const active = wallpaperTheme === tid;
                      return (
                        <button
                          key={tid}
                          type="button"
                          onClick={() => onChangeWallpaper(tid)}
                          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-left ${
                            active
                              ? 'border-white/50 bg-white/12 text-white'
                              : 'border-white/8 bg-[#121622] text-slate-300 hover:border-white/20'
                          }`}
                        >
                          <span
                            className="mt-0.5 h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: room.rimLight }}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold">{room.label}</div>
                            <div className="truncate text-[10px] text-slate-400">
                              {room.city}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Room Wall Textures & Wallpapers */}
                <div className="rounded-xl border border-white/10 bg-[#0d1019] p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                      <Paintbrush className="h-3.5 w-3.5 text-rose-400" />
                      <span>Room Walls & Wallpapers</span>
                    </div>
                    {wallSettings.finishId !== 'room_default' && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeWallSettings({
                            ...wallSettings,
                            finishId: 'room_default',
                          })
                        }
                        className="flex items-center gap-1 rounded-md bg-white/8 px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:bg-white/15 hover:text-white"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                        <span>Auto</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {ROOM_WALL_FINISHES.map((wf) => {
                      const active = wallSettings.finishId === wf.id;
                      return (
                        <button
                          key={wf.id}
                          type="button"
                          onClick={() =>
                            onChangeWallSettings({
                              ...wallSettings,
                              finishId: wf.id,
                            })
                          }
                          className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors ${
                            active
                              ? 'border-rose-400/70 bg-rose-500/15 text-white'
                              : 'border-white/8 bg-[#121622] text-slate-300 hover:border-white/20'
                          }`}
                        >
                          <span
                            className="h-6 w-8 shrink-0 rounded border border-white/15"
                            style={{
                              background:
                                wf.id === 'custom_paint' && wallSettings.customColor
                                  ? wallSettings.customColor
                                  : wf.id === 'patterned_tile'
                                  ? `repeating-conic-gradient(${
                                      wallSettings.tileColorA || '#e7ded3'
                                    } 0% 25%, ${
                                      wallSettings.tileColorB || '#5f8575'
                                    } 0% 50%) 50% / 12px 12px`
                                  : wf.previewBg,
                              backgroundSize:
                                wf.id === 'shoji_cedar' ? '10px 10px' : undefined,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-semibold leading-tight">
                              {wf.label}
                            </div>
                            <div className="truncate text-[10px] text-slate-400">
                              {wf.materialTag}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Patterned Tile Studio (Pattern + Tile Color + Accent Color + Grout) */}
                  <div className="mt-2.5 space-y-2 border-t border-white/8 pt-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
                        <Grid3X3 className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Tile Pattern & Colors</span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {
                          (
                            TILE_PATTERN_OPTIONS.find(
                              (p) => p.id === (wallSettings.tilePattern ?? 'herringbone')
                            ) ?? TILE_PATTERN_OPTIONS[2]
                          ).label
                        }
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1">
                      {TILE_PATTERN_OPTIONS.map((pat) => {
                        const active =
                          wallSettings.finishId === 'patterned_tile' &&
                          (wallSettings.tilePattern ?? 'herringbone') === pat.id;
                        return (
                          <button
                            key={pat.id}
                            type="button"
                            onClick={() =>
                              onChangeWallSettings({
                                ...wallSettings,
                                finishId: 'patterned_tile',
                                tilePattern: pat.id,
                              })
                            }
                            className={`rounded-md border px-2 py-1 text-[10px] font-medium transition-colors ${
                              active
                                ? 'border-emerald-400/75 bg-emerald-500/15 text-white'
                                : 'border-white/8 bg-[#121622] text-slate-300 hover:border-white/20'
                            }`}
                          >
                            {pat.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <label className="flex items-center gap-1.5 rounded-lg border border-white/8 bg-[#121622] px-2 py-1 text-[10px] text-slate-300">
                        <input
                          type="color"
                          value={wallSettings.tileColorA || '#e7ded3'}
                          onChange={(e) =>
                            onChangeWallSettings({
                              ...wallSettings,
                              finishId: 'patterned_tile',
                              tileColorA: e.target.value,
                            })
                          }
                          aria-label="Primary tile color"
                          className="h-5 w-6 cursor-pointer rounded border border-white/15 bg-transparent p-0"
                        />
                        <span className="truncate">Tile A</span>
                      </label>
                      <label className="flex items-center gap-1.5 rounded-lg border border-white/8 bg-[#121622] px-2 py-1 text-[10px] text-slate-300">
                        <input
                          type="color"
                          value={wallSettings.tileColorB || '#5f8575'}
                          onChange={(e) =>
                            onChangeWallSettings({
                              ...wallSettings,
                              finishId: 'patterned_tile',
                              tileColorB: e.target.value,
                            })
                          }
                          aria-label="Accent tile color"
                          className="h-5 w-6 cursor-pointer rounded border border-white/15 bg-transparent p-0"
                        />
                        <span className="truncate">Accent B</span>
                      </label>
                      <label className="flex items-center gap-1.5 rounded-lg border border-white/8 bg-[#121622] px-2 py-1 text-[10px] text-slate-300">
                        <input
                          type="color"
                          value={wallSettings.tileGroutColor || '#4c433e'}
                          onChange={(e) =>
                            onChangeWallSettings({
                              ...wallSettings,
                              finishId: 'patterned_tile',
                              tileGroutColor: e.target.value,
                            })
                          }
                          aria-label="Tile grout color"
                          className="h-5 w-6 cursor-pointer rounded border border-white/15 bg-transparent p-0"
                        />
                        <span className="truncate">Grout</span>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {TILE_COLOR_PALETTES.map((pal) => {
                        const isMatch =
                          wallSettings.finishId === 'patterned_tile' &&
                          (wallSettings.tileColorA || '').toLowerCase() ===
                            pal.colorA.toLowerCase() &&
                          (wallSettings.tileColorB || '').toLowerCase() ===
                            pal.colorB.toLowerCase();
                        return (
                          <button
                            key={pal.label}
                            type="button"
                            title={pal.label}
                            onClick={() =>
                              onChangeWallSettings({
                                ...wallSettings,
                                finishId: 'patterned_tile',
                                tileColorA: pal.colorA,
                                tileColorB: pal.colorB,
                                tileGroutColor: pal.grout,
                              })
                            }
                            className={`flex items-center gap-0.5 rounded-full border p-0.5 transition-transform ${
                              isMatch
                                ? 'scale-105 border-white'
                                : 'border-white/20 hover:scale-105'
                            }`}
                            aria-label={pal.label}
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-full"
                              style={{ backgroundColor: pal.colorA }}
                            />
                            <span
                              className="h-3.5 w-3.5 rounded-full"
                              style={{ backgroundColor: pal.colorB }}
                            />
                          </button>
                        );
                      })}
                      <span className="ml-auto font-mono text-[10px] text-slate-400">
                        {(wallSettings.tileColorB || '#5f8575').toUpperCase()}
                      </span>
                    </div>
                  </div>

                  {/* Custom Wall Paint Color + Wallpaper Image Upload */}
                  <div className="mt-2.5 space-y-2 border-t border-white/8 pt-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-300">
                        Custom Paint & Image Wallpaper
                      </span>
                      <div className="flex items-center gap-1.5">
                        <label className="flex cursor-pointer items-center gap-1 rounded-md border border-white/12 bg-[#161b28] px-2 py-1 text-[10px] font-medium text-slate-200 hover:border-rose-400/50 hover:text-white">
                          <ImagePlus className="h-3 w-3 text-rose-400" />
                          <span>Upload Wallpaper</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                if (typeof reader.result === 'string') {
                                  onChangeWallSettings({
                                    ...wallSettings,
                                    finishId: 'custom_paint',
                                    customWallpaperDataUrl: reader.result,
                                  });
                                }
                              };
                              reader.readAsDataURL(file);
                              e.currentTarget.value = '';
                            }}
                          />
                        </label>
                        {wallSettings.customWallpaperDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              onChangeWallSettings({
                                ...wallSettings,
                                customWallpaperDataUrl: null,
                              })
                            }
                            className="rounded-md bg-white/8 px-2 py-1 text-[10px] text-slate-300 hover:bg-white/15"
                          >
                            Clear Img
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="color"
                        value={wallSettings.customColor}
                        onChange={(e) =>
                          onChangeWallSettings({
                            ...wallSettings,
                            finishId: 'custom_paint',
                            customColor: e.target.value,
                          })
                        }
                        aria-label="Pick custom room wall paint color"
                        className="h-6 w-8 cursor-pointer rounded border border-white/15 bg-transparent p-0"
                      />
                      {DESIGNER_WALL_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          title={c.label}
                          onClick={() =>
                            onChangeWallSettings({
                              ...wallSettings,
                              finishId: 'custom_paint',
                              customColor: c.hex,
                            })
                          }
                          className={`h-5 w-5 rounded-full border transition-transform ${
                            wallSettings.finishId === 'custom_paint' &&
                            wallSettings.customColor.toLowerCase() === c.hex.toLowerCase()
                              ? 'scale-110 border-white'
                              : 'border-white/25 hover:scale-105'
                          }`}
                          style={{ backgroundColor: c.hex }}
                          aria-label={c.label}
                        />
                      ))}
                      <span className="ml-auto font-mono text-[10px] text-slate-400">
                        {wallSettings.customColor.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  {/* Framed Artwork & Posters Decorator */}
                  {(() => {
                    const normalizedWalls = normalizeWallSettings(wallSettings);
                    const slotCfg =
                      normalizedWalls.wallArt?.[selectedArtSlot] ??
                      DEFAULT_WALL_ART[selectedArtSlot];

                    const updateSelectedSlot = (
                      patch: Partial<typeof slotCfg>
                    ) => {
                      onChangeWallSettings({
                        ...normalizedWalls,
                        wallArt: {
                          ...normalizedWalls.wallArt,
                          [selectedArtSlot]: {
                            ...slotCfg,
                            ...patch,
                          },
                        },
                      });
                    };

                    return (
                      <div className="mt-2.5 space-y-2 border-t border-white/8 pt-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
                            <Frame className="h-3.5 w-3.5 text-amber-400" />
                            <span>Framed Artwork & Posters</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onChangeWallSettings({
                                ...normalizedWalls,
                                wallArt: { ...DEFAULT_WALL_ART },
                              })
                            }
                            className="flex items-center gap-1 rounded-md bg-white/8 px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:bg-white/15 hover:text-white"
                          >
                            <RotateCcw className="h-2.5 w-2.5" />
                            <span>Defaults</span>
                          </button>
                        </div>

                        {/* Wall Slot Tabs */}
                        <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#121622] p-1">
                          {WALL_ART_SLOTS.map((slot) => {
                            const active = selectedArtSlot === slot.id;
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                onClick={() => setSelectedArtSlot(slot.id)}
                                className={`rounded-md px-2 py-1 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                                  active
                                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {slot.label}
                              </button>
                            );
                          })}
                        </div>

                        {/* Frame Finish Selector */}
                        <div className="flex flex-wrap items-center gap-1">
                          {WALL_FRAME_STYLES.map((fs) => {
                            const active = slotCfg.frameStyle === fs.id;
                            return (
                              <button
                                key={fs.id}
                                type="button"
                                onClick={() =>
                                  updateSelectedSlot({ frameStyle: fs.id })
                                }
                                className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-medium transition-colors ${
                                  active
                                    ? 'border-amber-400/75 bg-amber-500/15 text-white'
                                    : 'border-white/8 bg-[#121622] text-slate-300 hover:border-white/20'
                                }`}
                              >
                                <span
                                  className="h-2.5 w-2.5 rounded-sm border border-white/25"
                                  style={{ backgroundColor: fs.swatchHex }}
                                />
                                <span className="whitespace-nowrap">{fs.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Artwork & Poster Gallery Grid */}
                        <div className="grid grid-cols-3 gap-1.5">
                          {WALL_ARTWORK_PRESETS.map((art) => {
                            const active = slotCfg.artworkId === art.id;
                            return (
                              <button
                                key={art.id}
                                type="button"
                                onClick={() =>
                                  updateSelectedSlot({ artworkId: art.id })
                                }
                                className={`flex flex-col items-start rounded-lg border p-1.5 text-left transition-colors ${
                                  active
                                    ? 'border-amber-400 bg-amber-500/15 text-white'
                                    : 'border-white/8 bg-[#121622] text-slate-300 hover:border-white/20'
                                }`}
                              >
                                <span
                                  className="mb-1 h-9 w-full rounded border border-white/15"
                                  style={{ background: art.previewBg }}
                                />
                                <div className="w-full truncate text-[10px] font-semibold leading-tight">
                                  {art.label}
                                </div>
                                <div className="w-full truncate text-[9px] text-slate-400">
                                  {art.styleTag}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Custom Image Poster Upload for Selected Wall */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <span className="text-[10px] text-slate-400">
                            {WALL_ART_SLOTS.find((s) => s.id === selectedArtSlot)?.subtitle}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <label className="flex cursor-pointer items-center gap-1 rounded-md border border-white/12 bg-[#161b28] px-2 py-1 text-[10px] font-medium text-slate-200 hover:border-amber-400/50 hover:text-white">
                              <ImagePlus className="h-3 w-3 text-amber-400" />
                              <span>Upload Custom Art</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    if (typeof reader.result === 'string') {
                                      updateSelectedSlot({
                                        artworkId: 'custom_upload',
                                        customImageDataUrl: reader.result,
                                      });
                                    }
                                  };
                                  reader.readAsDataURL(file);
                                  e.currentTarget.value = '';
                                }}
                              />
                            </label>
                            {slotCfg.artworkId === 'custom_upload' &&
                              slotCfg.customImageDataUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSelectedSlot({
                                      artworkId:
                                        DEFAULT_WALL_ART[selectedArtSlot].artworkId,
                                      customImageDataUrl: null,
                                    })
                                  }
                                  className="rounded-md bg-white/8 px-2 py-1 text-[10px] text-slate-300 hover:bg-white/15"
                                >
                                  Clear Art
                                </button>
                              )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* 7 Outfits */}
                <div>
                  <div className="mb-2 text-xs font-medium text-slate-300">
                    Marin’s Dress (7 Outfits)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(MARIN_OUTFITS) as MarinOutfitId[]).map((oid) => {
                      const o = MARIN_OUTFITS[oid];
                      const active = outfit === oid;
                      return (
                        <button
                          key={oid}
                          type="button"
                          onClick={() => onChangeOutfit(oid)}
                          className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                            active
                              ? 'border-rose-500 bg-rose-500/15 text-white'
                              : 'border-white/8 bg-[#121622] text-slate-300 hover:border-white/20'
                          }`}
                        >
                          <div className="text-xs font-semibold">{o.label}</div>
                          <div className="mt-0.5 truncate text-[11px] text-slate-400">
                            {o.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dances & Room Actions */}
                <div>
                  <div className="mb-2 text-xs font-medium text-slate-300">
                    Dances & Room Gestures
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'idol_dance', label: 'Idol Dance' },
                        { id: 'groove', label: 'Groove Dance' },
                        { id: 'twirl_pose', label: 'Romantic Twirl' },
                        { id: 'eat_meal', label: 'Eat Meal' },
                        { id: 'study_read', label: 'Study Book' },
                        { id: 'clean_work', label: 'House Work' },
                        { id: 'game_play', label: 'Play Games' },
                        { id: 'stream_host', label: 'Host Stream' },
                        { id: 'swim_relax', label: 'Pool Chill' },
                        { id: 'cook_stir', label: 'Cook & Stir' },
                        { id: 'type_work', label: 'Office Typing' },
                        { id: 'cheer', label: 'Cheer' },
                        { id: 'wave', label: 'Wave' },
                        { id: 'sit_lounge', label: 'Sit in TV Lounge' },
                      ] as Array<{ id: MarinActionType; label: string }>
                    ).map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => onTriggerDance(act.id)}
                        className="rounded-lg border border-white/10 bg-[#121622] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-rose-400/50 hover:text-white"
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </DesktopWindowFrame>
          );
        }

        // Marin AGI Brain & Chat Window
        return (
          <DesktopWindowFrame
            key={win.id}
            win={win}
            icon={<Brain className="h-4 w-4 text-rose-400" />}
            headerActions={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleVoiceReply}
                  title={voiceReplyEnabled ? 'Marin Voice Replies: On' : 'Marin Voice Replies: Off'}
                  className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                    voiceReplyEnabled
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'bg-white/8 text-slate-400 hover:bg-white/15'
                  }`}
                >
                  {voiceReplyEnabled ? (
                    <Volume2 className="h-3 w-3" />
                  ) : (
                    <VolumeX className="h-3 w-3" />
                  )}
                  <span>{voiceReplyEnabled ? 'Speak: On' : 'Speak: Off'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleAutonomous}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                    autonomousMode
                      ? 'border border-emerald-500/40 bg-emerald-600/25 text-emerald-300'
                      : 'bg-white/8 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {autonomousMode ? 'Free Will: On' : 'Free Will: Off'}
                </button>
              </div>
            }
            onFocus={onFocusWindow}
            onMove={onMoveWindow}
            onResize={onResizeWindow}
            onMinimize={onMinimizeWindow}
            onToggleMaximize={onToggleMaximizeWindow}
            onClose={onCloseWindow}
          >
            {brainError && (
              <div className="border-b border-amber-500/30 bg-amber-500/15 px-4 py-2 text-[11px] text-amber-200">
                {brainError}
              </div>
            )}

            {voiceError && (
              <div className="border-b border-amber-500/30 bg-amber-500/15 px-4 py-1.5 text-[11px] text-amber-200">
                {voiceError}
              </div>
            )}

            {voiceListening && (
              <div className="border-b border-emerald-500/30 bg-emerald-500/15 px-4 py-1.5 text-[11px] text-emerald-200">
                {voiceInterim ? `Listening: “${voiceInterim}”` : 'Listening... speak directly to Marin now!'}
              </div>
            )}

            <div className="desktop-scroll min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3.5">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2 text-xs leading-relaxed select-text ${
                      m.role === 'user'
                        ? 'bg-rose-600 text-white'
                        : 'border border-white/10 bg-[#131724] text-slate-200'
                    }`}
                  >
                    {m.text}
                    {m.toolActions && m.toolActions.length > 0 && (
                      <div className="mt-1.5 border-t border-white/10 pt-1 text-[11px] text-rose-300">
                        {m.toolActions.join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {brainLoading && (
                <div className="text-xs text-slate-400">Marin is thinking...</div>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 border-t border-white/8 bg-[#121520] px-3 py-2">
              <button
                type="button"
                onClick={() =>
                  onSendChat('Be super romantic & teasing with me right now, Marin~')
                }
                className="rounded-lg border border-pink-500/30 bg-pink-500/12 px-2.5 py-1 text-[11px] text-pink-200 hover:bg-pink-500/20"
              >
                Romantic Tease
              </button>
              <button
                type="button"
                onClick={() =>
                  onSendChat('Open the Gaming Room and play 3D Snake or Room Chase with me!')
                }
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
              >
                Play Games
              </button>
              <button
                type="button"
                onClick={() =>
                  onSendChat('Open Daily YouTube Studio so we can film today’s vlog!')
                }
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
              >
                Daily YouTube
              </button>
              <button
                type="button"
                onClick={() =>
                  onSendChat('Switch to Poolside Bikini mode in the Swimming Pool room!')
                }
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
              >
                Pool & Bikini
              </button>
              <button
                type="button"
                onClick={onTriggerAutonomyNow}
                className="flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/15 px-2.5 py-1 text-[11px] text-rose-200 hover:bg-rose-500/25"
              >
                <Sparkles className="h-3 w-3" />
                <span>Act on her own</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatInput.trim() || brainLoading) return;
                onSendChat(chatInput);
                setChatInput('');
              }}
              className="flex items-center gap-2 border-t border-white/8 bg-[#0c0e15] p-3"
            >
              <button
                type="button"
                onClick={toggleVoiceMic}
                disabled={brainLoading || !isVoiceRecognitionSupported()}
                title={
                  !isVoiceRecognitionSupported()
                    ? 'Speech recognition unsupported in this browser'
                    : voiceListening
                    ? 'Stop voice input'
                    : 'Speak directly to Marin (Web Speech API)'
                }
                className={`rounded-lg p-2 transition-colors ${
                  voiceListening
                    ? 'bg-emerald-600 text-white'
                    : 'border border-white/12 bg-[#131724] text-slate-200 hover:bg-white/10 disabled:opacity-40'
                }`}
                aria-label={voiceListening ? 'Stop listening' : 'Speak to Marin'}
              >
                {voiceListening ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              </button>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  voiceListening
                    ? 'Listening to your voice...'
                    : 'Speak with mic or type to Marin...'
                }
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#131724] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={brainLoading}
                className="rounded-lg bg-rose-600 p-2 text-white hover:bg-rose-500 disabled:opacity-50"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </DesktopWindowFrame>
        );
      })}
    </>
  );
};
