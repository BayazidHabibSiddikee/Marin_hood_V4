import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ExternalLink,
  FilePlus,
  GripHorizontal,
  StickyNote,
} from 'lucide-react';
import type { DesktopItem } from '../types/desktop';

interface ScratchpadMemoWidgetProps {
  items: DesktopItem[];
  activeFileId: string;
  collapsed: boolean;
  focusSignal: number;
  onSelectFile: (fileId: string) => void;
  onToggleCollapse: () => void;
  onAutoSaveFile: (fileId: string, content: string) => void;
  onCreateMemoFile: (initialContent?: string) => string;
  onOpenInEditor: (fileId: string) => void;
  onPreviewSync: (fileLabel: string, content: string, statusLabel: string) => void;
}

const POS_STORAGE_KEY = 'marin_os_scratchpad_pos_v1';

export const ScratchpadMemoWidget: React.FC<ScratchpadMemoWidgetProps> = ({
  items,
  activeFileId,
  collapsed,
  focusSignal,
  onSelectFile,
  onToggleCollapse,
  onAutoSaveFile,
  onCreateMemoFile,
  onOpenInEditor,
  onPreviewSync,
}) => {
  const fileItems = useMemo(() => items.filter((it) => it.kind === 'file'), [items]);
  const folderMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const it of items) {
      if (it.kind === 'folder') map.set(it.id, it.name);
    }
    return map;
  }, [items]);

  const activeFile = useMemo(
    () =>
      fileItems.find((f) => f.id === activeFileId) ??
      fileItems.find((f) => f.id === 'file-scratchpad') ??
      fileItems.find((f) => f.parentId === 'folder-notes') ??
      fileItems[0] ??
      null,
    [fileItems, activeFileId]
  );

  const activeFileLabel = useMemo(() => {
    if (!activeFile) return 'Notes/scratchpad.md';
    if (activeFile.parentId) {
      const folderName = folderMap.get(activeFile.parentId);
      if (folderName) return `${folderName}/${activeFile.name}`;
    }
    return activeFile.name;
  }, [activeFile, folderMap]);

  const [draft, setDraft] = useState<string>(() => activeFile?.content ?? '');
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [lastSavedLabel, setLastSavedLabel] = useState<string>('Auto-saved');

  // Optional drag offset from default bottom-right desk corner
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>(() => {
    try {
      const raw = localStorage.getItem(POS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { x?: number; y?: number };
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return { x: parsed.x, y: parsed.y };
        }
      }
    } catch {
      // ignore
    }
    return { x: 0, y: 0 };
  });

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const pendingRef = useRef<{ fileId: string; text: string } | null>(null);
  const lastSyncedUpdatedAtRef = useRef<string>('');
  const lastLoadedFileIdRef = useRef<string>('');
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingRef.current;
    if (pending) {
      pendingRef.current = null;
      onAutoSaveFile(pending.fileId, pending.text);
      const timeStr = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setSaveState('saved');
      setLastSavedLabel(`Saved · ${timeStr}`);
    }
  }, [onAutoSaveFile]);

  // Sync draft when switching files or when external code (Editor / Marin AI) edits the active file
  useEffect(() => {
    const fileId = activeFile?.id ?? '';
    const updatedAt = activeFile?.updatedAt ?? '';
    const content = activeFile?.content ?? '';

    if (fileId !== lastLoadedFileIdRef.current) {
      lastLoadedFileIdRef.current = fileId;
      lastSyncedUpdatedAtRef.current = updatedAt;
      setDraft(content);
      setSaveState('saved');
      return;
    }

    if (updatedAt !== lastSyncedUpdatedAtRef.current && !pendingRef.current) {
      lastSyncedUpdatedAtRef.current = updatedAt;
      setDraft(content);
      setSaveState('saved');
    }
  }, [activeFile?.id, activeFile?.updatedAt, activeFile?.content]);

  // Keep 3D Quick_Memo notepad on Marin's desk synced live
  useEffect(() => {
    const status = saveState === 'saving' ? 'Saving...' : lastSavedLabel;
    onPreviewSync(activeFileLabel, draft, status);
  }, [activeFileLabel, draft, saveState, lastSavedLabel, onPreviewSync]);

  // Focus textarea when requested by clicking 3D desk prop or Dock button
  useEffect(() => {
    if (focusSignal > 0 && !collapsed) {
      const id = window.setTimeout(() => {
        textareaRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(id);
    }
  }, [focusSignal, collapsed]);

  // Flush unsaved memo text on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      if (pendingRef.current) {
        onAutoSaveFile(pendingRef.current.fileId, pendingRef.current.text);
        pendingRef.current = null;
      }
    };
  }, [onAutoSaveFile]);

  const handleTextChange = (nextText: string) => {
    setDraft(nextText);

    let targetId = activeFile?.id ?? '';
    if (!targetId) {
      targetId = onCreateMemoFile(nextText);
      onSelectFile(targetId);
      lastLoadedFileIdRef.current = targetId;
      setSaveState('saved');
      const timeStr = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setLastSavedLabel(`Saved · ${timeStr}`);
      return;
    }

    setSaveState('saving');
    pendingRef.current = { fileId: targetId, text: nextText };

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      const pending = pendingRef.current;
      if (pending) {
        pendingRef.current = null;
        onAutoSaveFile(pending.fileId, pending.text);
        const timeStr = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
        setSaveState('saved');
        setLastSavedLabel(`Saved · ${timeStr}`);
      }
    }, 450);
  };

  const handleSwitchFile = (nextId: string) => {
    flushPendingSave();
    onSelectFile(nextId);
  };

  const handleCreateNote = () => {
    flushPendingSave();
    const newId = onCreateMemoFile('# Quick Memo\n\n');
    onSelectFile(newId);
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 40);
  };

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, select')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: dragOffset.x,
      origY: dragOffset.y,
    };
  };

  const onDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    const maxShiftX = typeof window !== 'undefined' ? window.innerWidth - 320 : 900;
    const maxShiftY = typeof window !== 'undefined' ? window.innerHeight - 280 : 500;
    const clampedX = Math.max(-maxShiftX, Math.min(0, dragStateRef.current.origX + dx));
    const clampedY = Math.max(-maxShiftY, Math.min(60, dragStateRef.current.origY + dy));
    setDragOffset({ x: clampedX, y: clampedY });
  };

  const endDrag = () => {
    if (!dragStateRef.current) return;
    dragStateRef.current = null;
    try {
      localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(dragOffset));
    } catch {
      // ignore
    }
  };

  const lineCount = draft ? draft.split('\n').length : 0;
  const charCount = draft.length;

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onToggleCollapse}
        style={{
          transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`,
        }}
        className="pointer-events-auto fixed bottom-[106px] right-4 z-30 flex items-center gap-2 rounded-xl border border-amber-400/35 bg-[#12141e]/95 px-3 py-2 text-xs font-medium text-amber-200 shadow-xl transition-colors hover:border-amber-400/60 hover:bg-[#181b28]"
        title="Expand Quick Scratchpad Memo"
      >
        <StickyNote className="h-3.5 w-3.5 shrink-0 text-amber-400" />
        <span className="whitespace-nowrap">Quick Memo</span>
        <span className="max-w-[110px] truncate text-[11px] text-slate-400">
          · {activeFile?.name ?? 'scratchpad.md'}
        </span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Quick Scratchpad Memo"
      style={{
        transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`,
      }}
      className="pointer-events-auto fixed bottom-[106px] right-4 z-30 flex w-[288px] flex-col overflow-hidden rounded-xl border border-amber-400/28 bg-[#0e111a]/96 shadow-2xl"
    >
      {/* Draggable Header */}
      <div
        onPointerDown={startDrag}
        onPointerMove={onDragMove}
        onPointerUp={endDrag}
        className="flex cursor-grab items-center justify-between border-b border-white/10 bg-[#151824] px-3 py-2 active:cursor-grabbing"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <StickyNote className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span className="truncate text-xs font-semibold text-amber-100">
            Quick Scratchpad
          </span>
          <GripHorizontal className="h-3 w-3 shrink-0 text-slate-500" />
        </div>
        <button
          type="button"
          onClick={() => {
            flushPendingSave();
            onToggleCollapse();
          }}
          title="Collapse Scratchpad"
          aria-label="Collapse Quick Scratchpad"
          className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* File Target Toolbar */}
      <div className="flex items-center gap-1.5 border-b border-white/8 bg-[#121520] px-2.5 py-1.5">
        <select
          value={activeFile?.id ?? ''}
          onChange={(e) => handleSwitchFile(e.target.value)}
          aria-label="Select memo destination file"
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#090b12] px-2 py-1 text-[11px] font-medium text-slate-200 focus:border-amber-400 focus:outline-none"
        >
          {fileItems.length === 0 ? (
            <option value="">Notes/scratchpad.md</option>
          ) : (
            fileItems.map((file) => {
              const parentName = file.parentId ? folderMap.get(file.parentId) : null;
              return (
                <option key={file.id} value={file.id}>
                  {parentName ? `${parentName}/${file.name}` : file.name}
                </option>
              );
            })
          )}
        </select>

        <button
          type="button"
          onClick={handleCreateNote}
          title="New memo note in Notes folder"
          aria-label="Create new memo note"
          className="flex shrink-0 items-center gap-1 rounded-lg border border-amber-400/25 bg-amber-500/15 px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
        >
          <FilePlus className="h-3 w-3" />
          <span>New</span>
        </button>

        {activeFile && (
          <button
            type="button"
            onClick={() => {
              flushPendingSave();
              onOpenInEditor(activeFile.id);
            }}
            title="Open note in full Editor"
            aria-label="Open note in Editor"
            className="shrink-0 rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/12 hover:text-white"
          >
            <ExternalLink className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Scratchpad Textarea */}
      <textarea
        ref={textareaRef}
        value={draft}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={flushPendingSave}
        rows={7}
        placeholder="Jot a quick desk note — auto-saves directly to Desktop Files..."
        className="desktop-scroll h-44 w-full resize-none bg-[#0b0e16] px-3 py-2.5 text-xs leading-relaxed text-amber-50/95 placeholder:text-slate-500 focus:outline-none"
      />

      {/* Footer Auto-Save Status */}
      <div className="flex items-center justify-between border-t border-white/8 bg-[#121520] px-3 py-1.5 text-[10px] text-slate-400">
        <span className="flex min-w-0 items-center gap-1 truncate">
          <Check
            className={`h-3 w-3 shrink-0 ${
              saveState === 'saving' ? 'text-amber-400' : 'text-emerald-400'
            }`}
          />
          <span className="truncate">
            {saveState === 'saving' ? `Saving to ${activeFileLabel}...` : lastSavedLabel}
          </span>
        </span>
        <span className="ml-2 shrink-0 font-mono tabular-nums text-slate-500">
          {lineCount}L · {charCount}c
        </span>
      </div>
    </aside>
  );
};
