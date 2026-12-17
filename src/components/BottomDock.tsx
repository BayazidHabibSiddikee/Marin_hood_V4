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
} from 'lucide-react';
import type { CameraPresetId, MusicState, WallpaperThemeId } from '../types/desktop';
import { WORKSPACE_ROOMS } from '../data/initialDesktop';

interface BottomDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeCamera: CameraPresetId;
  onSelectCamera: (preset: CameraPresetId) => void;
  wallpaperTheme: WallpaperThemeId;
  onSelectWallpaper: (theme: WallpaperThemeId) => void;
  mirrorEnabled: boolean;
  onToggleMirror: () => void;
  musicState: MusicState;
  onToggleMusic: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenWindow: (type: 'explorer' | 'editor' | 'tv_browser' | 'studio' | 'brain') => void;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  collapsed,
  onToggleCollapse,
  activeCamera,
  onSelectCamera,
  wallpaperTheme,
  onSelectWallpaper,
  mirrorEnabled,
  onToggleMirror,
  musicState,
  onToggleMusic,
  muted,
  onToggleMute,
  onOpenWindow,
}) => {
  return (
    <div
      className="fixed bottom-4 left-1/2 z-30 flex flex-col items-center transition-transform duration-300"
      style={{
        transform: collapsed
          ? 'translate(-50%, calc(100% - 28px))'
          : 'translate(-50%, 0)',
        maxWidth: 'min(1040px, 95vw)',
      }}
    >
      <button
        onClick={onToggleCollapse}
        className="mb-1.5 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/12 bg-[#0c0e15]/94 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white whitespace-nowrap"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            <span>Show Dock (H)</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            <span>Wallpaper Mode (H)</span>
          </>
        )}
      </button>

      <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/12 bg-[#0c0e15]/95 px-3 py-2 shadow-2xl">
        {/* Desktop Hood OS Launchers */}
        <div className="flex items-center gap-1 border-r border-white/10 pr-2">
          <button
            onClick={() => onOpenWindow('explorer')}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <Folder className="h-3.5 w-3.5 text-sky-400" />
            <span>Files</span>
          </button>
          <button
            onClick={() => onOpenWindow('editor')}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5 text-emerald-400" />
            <span>Editor</span>
          </button>
          <button
            onClick={() => onOpenWindow('tv_browser')}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <Tv className="h-3.5 w-3.5 text-rose-400" />
            <span>TV & Music</span>
          </button>
          <button
            onClick={() => onOpenWindow('studio')}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <Shirt className="h-3.5 w-3.5 text-amber-400" />
            <span>Rooms & Dress</span>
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

        {/* 6 Workspace Room Swatches */}
        <div className="flex items-center gap-1.5 border-r border-white/10 pr-2">
          {(Object.keys(WORKSPACE_ROOMS) as WallpaperThemeId[]).map((tid) => {
            const room = WORKSPACE_ROOMS[tid];
            return (
              <button
                key={tid}
                onClick={() => onSelectWallpaper(tid)}
                title={room.label}
                className={`h-4 w-4 rounded-full border transition-transform ${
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
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              musicState.isPlaying
                ? 'bg-rose-500/25 text-rose-200'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
            <span>{musicState.isPlaying ? 'Beat On' : 'Dance Beat'}</span>
          </button>
          <button
            onClick={onToggleMirror}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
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
