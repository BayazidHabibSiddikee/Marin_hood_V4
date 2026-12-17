import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Folder,
  FileText,
  Tv,
  Shirt,
  Brain,
  Volume2,
  VolumeX,
  Camera,
  Video,
  VideoOff,
  Music,
  CloudSun,
  Briefcase,
  Radio,
  Gamepad2,
  Film,
  CalendarClock,
  Glasses,
  ScanEye,
} from 'lucide-react';
import type {
  CameraPresetId,
  LivestreamState,
  MusicState,
  OpenWindow,
  RoomWeatherData,
  WallpaperThemeId,
  WindowType,
} from '../types/desktop';
import { WORKSPACE_ROOMS } from '../data/initialDesktop';

interface BottomDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  windows: OpenWindow[];
  onFocusOrRestoreWindow: (id: string) => void;
  activeCamera: CameraPresetId;
  onSelectCamera: (preset: CameraPresetId) => void;
  wallpaperTheme: WallpaperThemeId;
  onSelectWallpaper: (theme: WallpaperThemeId) => void;
  mirrorEnabled: boolean;
  onToggleMirror: () => void;
  musicState: MusicState;
  onToggleMusic: () => void;
  livestreamState: LivestreamState;
  weatherData: RoomWeatherData | null;
  useFahrenheit: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenWindow: (type: WindowType) => void;
  xrMode: 'none' | 'vr' | 'ar';
  onEnterWebXR: (mode: 'immersive-vr' | 'immersive-ar') => void;
  onExitWebXR: () => void;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  collapsed,
  onToggleCollapse,
  windows,
  onFocusOrRestoreWindow,
  activeCamera,
  onSelectCamera,
  wallpaperTheme,
  onSelectWallpaper,
  mirrorEnabled,
  onToggleMirror,
  musicState,
  onToggleMusic,
  livestreamState,
  weatherData,
  useFahrenheit,
  muted,
  onToggleMute,
  onOpenWindow,
  xrMode,
  onEnterWebXR,
  onExitWebXR,
}) => {
  const tempBadge =
    weatherData && !weatherData.loading && !weatherData.error
      ? useFahrenheit
        ? `${Math.round((weatherData.tempC * 9) / 5 + 32)}°F`
        : `${Math.round(weatherData.tempC)}°C`
      : 'Weather';

  return (
    <div
      className="fixed bottom-3 left-1/2 z-40 flex flex-col items-center transition-transform duration-300"
      style={{
        transform: collapsed
          ? 'translate(-50%, calc(100% - 28px))'
          : 'translate(-50%, 0)',
        maxWidth: 'min(1260px, 98vw)',
      }}
    >
      <div className="mb-1 flex items-center gap-2">
        <button
          onClick={onToggleCollapse}
          className="flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/12 bg-[#0c0e15]/95 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white whitespace-nowrap"
        >
          {collapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Show Taskbar (H)</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Wallpaper Mode (H)</span>
            </>
          )}
        </button>

        {/* Running / Minimized Window Tabs */}
        {!collapsed && windows.length > 0 && (
          <div className="flex items-center gap-1 rounded-t-lg border border-b-0 border-white/12 bg-[#0c0e15]/95 px-2 py-1">
            {windows.map((w) => (
              <button
                key={w.id}
                onClick={() => onFocusOrRestoreWindow(w.id)}
                className={`rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                  w.minimized
                    ? 'bg-white/5 text-slate-400 hover:bg-white/12 hover:text-white'
                    : 'bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                }`}
              >
                {w.minimized ? `[Min] ${w.title}` : w.title}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-[#0c0e15]/96 px-3 py-2 shadow-2xl">
        {/* Desktop OS App Launchers */}
        <div className="flex flex-wrap items-center gap-1 border-r border-white/10 pr-2">
          <button
            onClick={() => onOpenWindow('workspace')}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-600/25 px-2.5 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-600/40 whitespace-nowrap"
          >
            <Briefcase className="h-3.5 w-3.5 text-indigo-300" />
            <span>Workspace</span>
          </button>
          <button
            onClick={() => onOpenWindow('livestream')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              livestreamState.isLive
                ? 'bg-red-600 text-white'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>{livestreamState.isLive ? 'LIVE' : 'Live Studio'}</span>
          </button>
          <button
            onClick={() => onOpenWindow('explorer')}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <Folder className="h-3.5 w-3.5 text-sky-400" />
            <span>Files</span>
          </button>
          <button
            onClick={() => onOpenWindow('editor')}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5 text-emerald-400" />
            <span>Editor</span>
          </button>
          <button
            onClick={() => onOpenWindow('tv_browser')}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <Tv className="h-3.5 w-3.5 text-rose-400" />
            <span>TV</span>
          </button>
          <button
            onClick={() => onOpenWindow('weather')}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap tabular-nums"
          >
            <CloudSun className="h-3.5 w-3.5 text-amber-400" />
            <span>{tempBadge}</span>
          </button>
          <button
            onClick={() => onOpenWindow('studio')}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <Shirt className="h-3.5 w-3.5 text-purple-400" />
            <span>Rooms & Dress</span>
          </button>
          <button
            onClick={() => onOpenWindow('games')}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <Gamepad2 className="h-3.5 w-3.5 text-cyan-400" />
            <span>Games</span>
          </button>
          <button
            onClick={() => onOpenWindow('youtube_creator')}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <Film className="h-3.5 w-3.5 text-rose-400" />
            <span>YouTube</span>
          </button>
          <button
            onClick={() => onOpenWindow('schedule')}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <CalendarClock className="h-3.5 w-3.5 text-amber-400" />
            <span>Schedule</span>
          </button>
          <button
            onClick={() => onOpenWindow('brain')}
            className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 whitespace-nowrap"
          >
            <Brain className="h-3.5 w-3.5" />
            <span>Marin AI</span>
          </button>
        </div>

        {/* Camera Presets */}
        <div className="flex items-center gap-1 border-r border-white/10 pr-2">
          <Camera className="mr-0.5 h-3.5 w-3.5 text-slate-400 shrink-0" />
          {(
            [
              { id: 'desktop', label: 'Desk' },
              { id: 'marin', label: 'Marin' },
              { id: 'tv_lounge', label: 'TV' },
              { id: 'wallpaper', label: 'Wide' },
            ] as Array<{ id: CameraPresetId; label: string }>
          ).map((cam) => (
            <button
              key={cam.id}
              onClick={() => onSelectCamera(cam.id)}
              className={`rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                activeCamera === cam.id
                  ? 'bg-white/16 text-white'
                  : 'text-slate-400 hover:bg-white/8 hover:text-slate-200'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>

        {/* 9 Workspace Room Swatches */}
        <div className="flex items-center gap-1 border-r border-white/10 pr-2">
          {(Object.keys(WORKSPACE_ROOMS) as WallpaperThemeId[]).map((tid) => {
            const room = WORKSPACE_ROOMS[tid];
            return (
              <button
                key={tid}
                onClick={() => onSelectWallpaper(tid)}
                title={`${room.label} (${room.city})`}
                className={`h-3.5 w-3.5 rounded-full border transition-transform ${
                  wallpaperTheme === tid
                    ? 'scale-125 border-white'
                    : 'border-white/25 hover:scale-110'
                }`}
                style={{ backgroundColor: room.rimLight }}
                aria-label={room.label}
              />
            );
          })}
        </div>

        {/* Music Dance, Live2D Mirror & Mute */}
        <div className="flex items-center gap-1">
          <button
            onClick={onToggleMusic}
            title={musicState.isPlaying ? `Playing: ${musicState.title}` : 'Start Lo-Fi Beat Dance'}
            className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium whitespace-nowrap ${
              musicState.isPlaying
                ? 'bg-rose-500/25 text-rose-200'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
            <span>{musicState.isPlaying ? 'Beat On' : 'Beat'}</span>
          </button>
          <button
            onClick={onToggleMirror}
            className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium whitespace-nowrap ${
              mirrorEnabled
                ? 'bg-emerald-600/25 text-emerald-300'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            {mirrorEnabled ? (
              <Video className="h-3.5 w-3.5" />
            ) : (
              <VideoOff className="h-3.5 w-3.5" />
            )}
            <span>Mirror</span>
          </button>
          <button
            onClick={() => (xrMode === 'vr' ? onExitWebXR() : onEnterWebXR('immersive-vr'))}
            title="View Marin in WebXR VR Headset Mode"
            className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium whitespace-nowrap ${
              xrMode === 'vr'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Glasses className="h-3.5 w-3.5" />
            <span>{xrMode === 'vr' ? 'Exit VR' : 'VR'}</span>
          </button>
          <button
            onClick={() => (xrMode === 'ar' ? onExitWebXR() : onEnterWebXR('immersive-ar'))}
            title="View Marin in WebXR AR Pass-Through Mode"
            className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium whitespace-nowrap ${
              xrMode === 'ar'
                ? 'bg-cyan-600 text-white'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <ScanEye className="h-3.5 w-3.5" />
            <span>{xrMode === 'ar' ? 'Exit AR' : 'AR'}</span>
          </button>
          <button
            onClick={onToggleMute}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
