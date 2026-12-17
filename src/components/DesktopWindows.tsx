import React, { useState, useEffect, useRef } from 'react';
import {
  X,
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
} from 'lucide-react';
import type {
  ChatMessage,
  DesktopItem,
  MarinActionType,
  MarinOutfitId,
  MusicState,
  OpenWindow,
  TvState,
  WallpaperThemeId,
} from '../types/desktop';
import { MARIN_OUTFITS, WORKSPACE_ROOMS } from '../data/initialDesktop';

interface DesktopWindowsProps {
  windows: OpenWindow[];
  items: DesktopItem[];
  tvState: TvState;
  musicState: MusicState;
  outfit: MarinOutfitId;
  wallpaperTheme: WallpaperThemeId;
  mirrorEnabled: boolean;
  mirrorError: string | null;
  messages: ChatMessage[];
  brainLoading: boolean;
  brainError: string | null;
  autonomousMode: boolean;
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
}

export const DesktopWindows: React.FC<DesktopWindowsProps> = ({
  windows,
  items,
  tvState,
  musicState,
  outfit,
  wallpaperTheme,
  mirrorEnabled,
  mirrorError,
  messages,
  brainLoading,
  brainError,
  autonomousMode,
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
}) => {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [draftContent, setDraftContent] = useState<Record<string, string>>({});
  const [tvQueryInput, setTvQueryInput] = useState(tvState.query);
  const [ytUrlInput, setYtUrlInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const audioInputRef = useRef<HTMLInputElement | null>(null);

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

  return (
    <div className="pointer-events-none fixed inset-x-5 top-16 bottom-24 z-20 flex flex-wrap items-start justify-between gap-4">
      {windows.map((win) => {
        if (win.type === 'explorer') {
          const visibleItems = items.filter(
            (it) => it.parentId === selectedFolderId && it.kind !== 'tv' && it.kind !== 'clock'
          );
          const currentFolder = items.find((it) => it.id === selectedFolderId);

          return (
            <div
              key={win.id}
              className="pointer-events-auto flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0c0e15]/95 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <Folder className="h-4 w-4 text-sky-400" />
                  <span>{currentFolder ? currentFolder.name : 'Desktop Files'}</span>
                </div>
                <button
                  onClick={() => onCloseWindow(win.id)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                  aria-label="Close Files"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 border-b border-white/8 bg-[#121520] px-4 py-2.5">
                {selectedFolderId && (
                  <button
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

              <div className="desktop-scroll flex-1 space-y-1.5 overflow-y-auto p-3 max-h-72">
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
                        onClick={() => onSendMarinToItem(it.id)}
                        title="Send Marin to touch"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                      >
                        <Hand className="h-3.5 w-3.5" />
                      </button>
                      {it.kind !== 'app' && (
                        <button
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
            </div>
          );
        }

        if (win.type === 'editor') {
          const file =
            items.find((it) => it.id === win.itemId) ||
            items.find((it) => it.kind === 'file');

          return (
            <div
              key={win.id}
              className="pointer-events-auto flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0c0e15]/95 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <FileText className="h-4 w-4 text-emerald-400" />
                  <span className="truncate">{file ? file.name : 'Editor'}</span>
                </div>
                <button
                  onClick={() => onCloseWindow(win.id)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                  aria-label="Close Editor"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {file ? (
                <>
                  <div className="flex items-center justify-between border-b border-white/8 bg-[#121520] px-4 py-2 text-[11px] text-slate-400">
                    <span>Edited by {file.editedBy === 'marin' ? 'Marin' : 'You'}</span>
                    <button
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
                    rows={9}
                    className="desktop-scroll w-full resize-none bg-[#080a0f] p-4 font-mono text-xs leading-relaxed text-slate-200 focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-2 border-t border-white/8 bg-[#121520] px-4 py-2.5">
                    <button
                      onClick={() =>
                        onSaveFile(file.id, draftContent[file.id] ?? file.content ?? '')
                      }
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
            </div>
          );
        }

        if (win.type === 'tv_browser') {
          return (
            <div
              key={win.id}
              className="pointer-events-auto flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0c0e15]/95 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <Tv className="h-4 w-4 text-rose-400" />
                  <span>Marin’s TV Browser & YouTube</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onUpdateTv({ isOn: !tvState.isOn })}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                      tvState.isOn
                        ? 'bg-rose-600 text-white'
                        : 'bg-white/10 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    <Power className="h-3 w-3" />
                    <span>{tvState.isOn ? 'On' : 'Off'}</span>
                  </button>
                  <button
                    onClick={() => onCloseWindow(win.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                    aria-label="Close TV Browser"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Web Search Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!tvQueryInput.trim() || tvState.loading) return;
                  onTvBrowse(tvQueryInput.trim());
                }}
                className="flex items-center gap-2 border-b border-white/8 bg-[#121520] px-4 py-2"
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

              {/* YouTube & Local Music Dance Sync Bar */}
              <div className="flex flex-wrap items-center gap-2 border-b border-white/8 bg-[#0f131d] px-4 py-2">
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
                  onClick={() => audioInputRef.current?.click()}
                  title="Play local audio file for beat-sync dance"
                  className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/12 whitespace-nowrap"
                >
                  <Upload className="h-3 w-3" />
                  <span>Audio</span>
                </button>
                <button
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
                    onClick={onStopMusic}
                    title="Stop Music"
                    className="rounded-lg bg-red-500/20 p-1 text-red-300 hover:bg-red-500/35"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 border-b border-white/8 px-4 py-2">
                {(['browser', 'youtube', 'lofi', 'arcade'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => onUpdateTv({ isOn: true, mode: m })}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize ${
                      tvState.isOn && tvState.mode === m
                        ? 'bg-white/16 text-white'
                        : 'text-slate-400 hover:bg-white/8 hover:text-slate-200'
                    }`}
                  >
                    {m === 'browser'
                      ? 'Web'
                      : m === 'youtube'
                      ? 'YouTube'
                      : m === 'lofi'
                      ? 'Lo-Fi'
                      : 'Arcade'}
                  </button>
                ))}
                <button
                  onClick={() => onTriggerDance('sit_lounge')}
                  className="ml-auto rounded-lg bg-white/8 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/15 whitespace-nowrap"
                >
                  Sit & Watch
                </button>
              </div>

              <div className="desktop-scroll max-h-64 space-y-3 overflow-y-auto p-4">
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
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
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
            </div>
          );
        }

        if (win.type === 'studio') {
          return (
            <div
              key={win.id}
              className="pointer-events-auto flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0c0e15]/95 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <Shirt className="h-4 w-4 text-rose-400" />
                  <span>Rooms, Dress & Live2D Mirror</span>
                </div>
                <button
                  onClick={() => onCloseWindow(win.id)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                  aria-label="Close Wardrobe"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="desktop-scroll space-y-4 overflow-y-auto p-4 max-h-80">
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

                {/* 6 Workspace Rooms */}
                <div>
                  <div className="mb-2 text-xs font-medium text-slate-300">
                    Workspace Room (6 Rooms)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(WORKSPACE_ROOMS) as WallpaperThemeId[]).map((tid) => {
                      const room = WORKSPACE_ROOMS[tid];
                      const active = wallpaperTheme === tid;
                      return (
                        <button
                          key={tid}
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
                              {room.subtitle}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dresses */}
                <div>
                  <div className="mb-2 text-xs font-medium text-slate-300">
                    Marin’s Dress
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(MARIN_OUTFITS) as MarinOutfitId[]).map((oid) => {
                      const o = MARIN_OUTFITS[oid];
                      const active = outfit === oid;
                      return (
                        <button
                          key={oid}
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

                {/* Dances & Poses */}
                <div>
                  <div className="mb-2 text-xs font-medium text-slate-300">
                    Dances & Gestures
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'idol_dance', label: 'Idol Dance' },
                        { id: 'groove', label: 'Groove Dance' },
                        { id: 'twirl_pose', label: 'Twirl Pose' },
                        { id: 'cheer', label: 'Cheer' },
                        { id: 'wave', label: 'Wave' },
                        { id: 'sit_lounge', label: 'Sit in TV Lounge' },
                      ] as Array<{ id: MarinActionType; label: string }>
                    ).map((act) => (
                      <button
                        key={act.id}
                        onClick={() => onTriggerDance(act.id)}
                        className="rounded-lg border border-white/10 bg-[#121622] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-rose-400/50 hover:text-white"
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // Marin AGI Brain & Chat Window
        return (
          <div
            key={win.id}
            className="pointer-events-auto ml-auto flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0c0e15]/95 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Brain className="h-4 w-4 text-rose-400" />
                <span>Marin AGI Brain</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={onToggleAutonomous}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                    autonomousMode
                      ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                      : 'bg-white/8 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {autonomousMode ? 'Free Will: On' : 'Free Will: Off'}
                </button>
                <button
                  onClick={() => onCloseWindow(win.id)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                  aria-label="Close Marin Brain"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {brainError && (
              <div className="border-b border-amber-500/30 bg-amber-500/15 px-4 py-2 text-[11px] text-amber-200">
                {brainError}
              </div>
            )}

            <div className="desktop-scroll flex-1 space-y-2.5 overflow-y-auto p-3.5 max-h-64">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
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
                onClick={() =>
                  onSendChat('Switch to Sakura Terrace room, wear Shizuku Gothic, and dance!')
                }
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
              >
                Sakura room & dance
              </button>
              <button
                onClick={() =>
                  onSendChat('Play Yoasobi Idol on YouTube and dance to the music!')
                }
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
              >
                Play music & dance
              </button>
              <button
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
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Talk to Marin, ask her to switch rooms, play YT, edit files..."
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
          </div>
        );
      })}
    </div>
  );
};
