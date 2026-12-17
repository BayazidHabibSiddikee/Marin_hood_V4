import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ExternalLink,
  Radio,
  Send,
  Sparkles,
  Square,
  User,
  Users,
  Video,
} from 'lucide-react';
import type { LivestreamState } from '../types/desktop';

interface LivestreamPanelProps {
  livestreamState: LivestreamState;
  onStartStream: (mode: 'solo' | 'with_user', title: string, topic: string) => void;
  onStopStream: () => void;
  onSendStreamMessage: (text: string) => void;
  onTriggerStreamTick: () => void;
  onOpenMeetTab: () => void;
}

export const LivestreamPanel: React.FC<LivestreamPanelProps> = ({
  livestreamState,
  onStartStream,
  onStopStream,
  onSendStreamMessage,
  onTriggerStreamTick,
  onOpenMeetTab,
}) => {
  const [draftMode, setDraftMode] = useState<'solo' | 'with_user'>(livestreamState.mode);
  const [draftTitle, setDraftTitle] = useState(livestreamState.title);
  const [draftTopic, setDraftTopic] = useState(livestreamState.topic);
  const [chatInput, setChatInput] = useState('');
  const [coHostCamOn, setCoHostCamOn] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraftMode(livestreamState.mode);
    setDraftTitle(livestreamState.title);
    setDraftTopic(livestreamState.topic);
  }, [livestreamState.mode, livestreamState.title, livestreamState.topic]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [livestreamState.chat.length]);

  const stopCoHostCamera = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCoHostCamOn(false);
  };

  useEffect(() => {
    if (!livestreamState.isLive || livestreamState.mode !== 'with_user') {
      stopCoHostCamera();
    }
  }, [livestreamState.isLive, livestreamState.mode]);

  useEffect(() => {
    if (coHostCamOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [coHostCamOn]);

  useEffect(() => {
    return () => stopCoHostCamera();
  }, []);

  const toggleCoHostCamera = async () => {
    if (coHostCamOn) {
      stopCoHostCamera();
      return;
    }
    try {
      setCamError(null);
      const media = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = media;
      setCoHostCamOn(true);
    } catch (err) {
      setCamError(
        err instanceof Error ? err.message : 'Unable to start co-host camera preview.'
      );
      setCoHostCamOn(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0b0e17] text-slate-100">
      {/* Broadcast Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#121624] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide ${
              livestreamState.isLive
                ? 'bg-red-600 text-white'
                : 'bg-white/10 text-slate-300'
            }`}
          >
            {livestreamState.isLive ? 'ON AIR' : 'OFFLINE'}
          </span>
          <span className="text-xs font-medium text-slate-200">
            {livestreamState.mode === 'solo' ? 'Marin Solo Broadcast' : 'Co-Host With You'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {livestreamState.isLive && (
            <span className="rounded-md bg-white/8 px-2 py-0.5 font-mono text-[11px] text-rose-300 tabular-nums">
              {livestreamState.viewerCount.toLocaleString()} watching
            </span>
          )}
          <button
            type="button"
            onClick={onOpenMeetTab}
            className="flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/22"
          >
            <Video className="h-3 w-3" />
            <span>Meet Link</span>
          </button>
        </div>
      </div>

      {/* Controls & Setup */}
      <div className="space-y-2.5 border-b border-white/10 bg-[#0e121d] p-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setDraftMode('solo')}
            disabled={livestreamState.isLive}
            className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-65 ${
              draftMode === 'solo'
                ? 'border-rose-500 bg-rose-500/20 text-white'
                : 'border-white/10 bg-[#141928] text-slate-300 hover:border-white/25'
            }`}
          >
            <User className="h-3.5 w-3.5" />
            <span>Marin Solo</span>
          </button>
          <button
            type="button"
            onClick={() => setDraftMode('with_user')}
            disabled={livestreamState.isLive}
            className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-65 ${
              draftMode === 'with_user'
                ? 'border-rose-500 bg-rose-500/20 text-white'
                : 'border-white/10 bg-[#141928] text-slate-300 hover:border-white/25'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Co-Host With You</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            disabled={livestreamState.isLive}
            placeholder="Stream title..."
            className="rounded-lg border border-white/10 bg-[#080a10] px-2.5 py-1.5 text-xs text-slate-100 disabled:opacity-70 focus:border-rose-500 focus:outline-none"
          />
          <input
            type="text"
            value={draftTopic}
            onChange={(e) => setDraftTopic(e.target.value)}
            disabled={livestreamState.isLive}
            placeholder="Topic / Activity..."
            className="rounded-lg border border-white/10 bg-[#080a10] px-2.5 py-1.5 text-xs text-slate-100 disabled:opacity-70 focus:border-rose-500 focus:outline-none"
          />
        </div>

        {livestreamState.meetUri && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
            <span className="truncate font-mono">Meet: {livestreamState.meetUri}</span>
            <a
              href={livestreamState.meetUri}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 shrink-0 font-medium underline"
            >
              <span>Join</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {livestreamState.isLive ? (
            <button
              type="button"
              onClick={onStopStream}
              className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-slate-700"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>End Stream</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onStartStream(
                  draftMode,
                  draftTitle.trim() || 'Marin Live Stream',
                  draftTopic.trim() || 'Hanging out live'
                )
              }
              className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
            >
              <Radio className="h-3.5 w-3.5" />
              <span>Go Live ({draftMode === 'solo' ? 'Solo' : 'Co-Host'})</span>
            </button>
          )}

          <div className="flex items-center gap-1.5">
            {livestreamState.isLive && livestreamState.mode === 'with_user' && (
              <button
                type="button"
                onClick={() => void toggleCoHostCamera()}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                  coHostCamOn
                    ? 'bg-emerald-600 text-white'
                    : 'border border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>{coHostCamOn ? 'Cam On' : 'Co-Host Cam'}</span>
              </button>
            )}
            {livestreamState.isLive && (
              <button
                type="button"
                onClick={onTriggerStreamTick}
                className="flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
              >
                <Sparkles className="h-3 w-3" />
                <span>Viewer Q&A</span>
              </button>
            )}
          </div>
        </div>

        {camError && <p className="text-[11px] text-amber-300">{camError}</p>}
        {coHostCamOn && (
          <div className="overflow-hidden rounded-xl border border-emerald-500/40 bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-28 w-full object-cover"
            />
          </div>
        )}
      </div>

      {/* Live Stream Chat Feed */}
      <div className="desktop-scroll min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {livestreamState.chat.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Start a solo stream (Marin hosts on her own) or Co-Host stream with you!
          </div>
        ) : (
          livestreamState.chat.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl px-3 py-2 text-xs ${
                msg.role === 'marin'
                  ? 'border border-rose-500/30 bg-rose-500/12 text-rose-100'
                  : msg.role === 'user'
                  ? 'border border-sky-500/30 bg-sky-500/12 text-sky-100'
                  : 'border border-white/8 bg-[#131826] text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[11px]">
                  {msg.author}
                  {msg.role === 'marin' ? ' (Host)' : msg.role === 'user' ? ' (Co-Host)' : ''}
                </span>
                <span className="text-[10px] text-slate-400">{msg.timestamp}</span>
              </div>
              <p className="mt-0.5 leading-relaxed">{msg.text}</p>
            </div>
          ))
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Co-Host / Stream Chat Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!chatInput.trim() || !livestreamState.isLive) return;
          onSendStreamMessage(chatInput.trim());
          setChatInput('');
        }}
        className="flex items-center gap-2 border-t border-white/10 bg-[#0c0e15] p-2.5"
      >
        <input
          type="text"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          disabled={!livestreamState.isLive}
          placeholder={
            livestreamState.isLive
              ? 'Say something on stream (Marin reacts live)...'
              : 'Go live to chat on stream...'
          }
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#131724] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 disabled:opacity-60 focus:border-rose-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!livestreamState.isLive}
          className="rounded-lg bg-red-600 p-2 text-white hover:bg-red-500 disabled:opacity-45"
          aria-label="Send stream message"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
};
