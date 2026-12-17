import React, { useRef } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import type { OpenWindow } from '../types/desktop';

interface DesktopWindowFrameProps {
  win: OpenWindow;
  icon: React.ReactNode;
  headerActions?: React.ReactNode;
  onFocus: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onResize: (id: string, width: number, height: number) => void;
  onMinimize: (id: string) => void;
  onToggleMaximize: (id: string) => void;
  onClose: (id: string) => void;
  children: React.ReactNode;
}

export const DesktopWindowFrame: React.FC<DesktopWindowFrameProps> = ({
  win,
  icon,
  headerActions,
  onFocus,
  onMove,
  onResize,
  onMinimize,
  onToggleMaximize,
  onClose,
  children,
}) => {
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const resizeRef = useRef<{
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);

  if (win.minimized) return null;

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    onFocus(win.id);
    if (win.maximized) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    };
  };

  const onDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const maxX = Math.max(20, window.innerWidth - 180);
    const maxY = Math.max(60, window.innerHeight - 140);
    const nextX = Math.max(12, Math.min(maxX, dragRef.current.origX + dx));
    const nextY = Math.max(54, Math.min(maxY, dragRef.current.origY + dy));
    onMove(win.id, nextX, nextY);
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    onFocus(win.id);
    if (win.maximized) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origW: win.width,
      origH: win.height,
    };
  };

  const onResizeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeRef.current) return;
    const dx = e.clientX - resizeRef.current.startX;
    const dy = e.clientY - resizeRef.current.startY;
    const nextW = Math.max(320, Math.min(window.innerWidth - 28, resizeRef.current.origW + dx));
    const nextH = Math.max(240, Math.min(window.innerHeight - 140, resizeRef.current.origH + dy));
    onResize(win.id, nextW, nextH);
  };

  const endResize = () => {
    resizeRef.current = null;
  };

  const frameStyle: React.CSSProperties = win.maximized
    ? {
        left: 16,
        top: 56,
        width: 'calc(100vw - 32px)',
        height: 'calc(100vh - 152px)',
        zIndex: win.zIndex,
      }
    : {
        left: win.x,
        top: win.y,
        width: Math.min(win.width, typeof window !== 'undefined' ? window.innerWidth - 24 : win.width),
        height: Math.min(win.height, typeof window !== 'undefined' ? window.innerHeight - 140 : win.height),
        zIndex: win.zIndex,
      };

  return (
    <div
      onPointerDown={() => onFocus(win.id)}
      style={frameStyle}
      className="pointer-events-auto fixed flex flex-col overflow-hidden rounded-xl border border-white/14 bg-[#0c0e15]/96 shadow-2xl"
    >
      {/* Draggable Titlebar */}
      <div
        onPointerDown={startDrag}
        onPointerMove={onDragMove}
        onPointerUp={endDrag}
        onDoubleClick={() => onToggleMaximize(win.id)}
        className="flex cursor-grab items-center justify-between border-b border-white/10 bg-[#121623] px-3.5 py-2.5 active:cursor-grabbing"
      >
        <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-slate-100">
          {icon}
          <span className="truncate">{win.title}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {headerActions}
          <button
            type="button"
            onClick={() => onMinimize(win.id)}
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            title="Minimize"
            aria-label={`Minimize ${win.title}`}
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onToggleMaximize(win.id)}
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            title={win.maximized ? 'Restore' : 'Maximize'}
            aria-label={win.maximized ? `Restore ${win.title}` : `Maximize ${win.title}`}
          >
            {win.maximized ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onClose(win.id)}
            className="rounded-md p-1 text-slate-400 hover:bg-rose-500/25 hover:text-rose-200"
            title="Close"
            aria-label={`Close ${win.title}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Window Content */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>

      {/* Resize Grip */}
      {!win.maximized && (
        <div
          onPointerDown={startResize}
          onPointerMove={onResizeMove}
          onPointerUp={endResize}
          title="Drag to resize window"
          className="absolute bottom-0 right-0 h-4 w-4 cursor-nwse-resize"
        >
          <svg
            viewBox="0 0 12 12"
            className="h-full w-full text-slate-500/70"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M11 5L5 11M11 9L9 11" />
          </svg>
        </div>
      )}
    </div>
  );
};
