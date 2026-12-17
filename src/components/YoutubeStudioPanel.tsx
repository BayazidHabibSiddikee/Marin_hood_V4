import React, { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  Film,
  Flame,
  HardDriveUpload,
  Sparkles,
  Tv,
  Video,
} from 'lucide-react';
import type {
  MarinActionType,
  MarinMood,
  MarinOutfitId,
  RoomWeatherData,
  WallpaperThemeId,
  YoutubeVideoEntry,
} from '../types/desktop';
import { MARIN_OUTFITS, WORKSPACE_ROOMS } from '../data/initialDesktop';
import { recordMarinDailyVlogVideo } from '../utils/videoGenerator';

interface YoutubeStudioPanelProps {
  room: WallpaperThemeId;
  outfit: MarinOutfitId;
  weatherData: RoomWeatherData | null;
  onBroadcastToTv: (entry: YoutubeVideoEntry) => void;
  onTriggerMarinAction: (action: MarinActionType, mood?: MarinMood) => void;
  onSaveScriptToDrive: (name: string, content: string) => void;
  onSpeech: (text: string) => void;
}

const VLOG_STORAGE_KEY = 'marin_os_yt_vlogs_v1';

export const YoutubeStudioPanel: React.FC<YoutubeStudioPanelProps> = ({
  room,
  outfit,
  weatherData,
  onBroadcastToTv,
  onTriggerMarinAction,
  onSaveScriptToDrive,
  onSpeech,
}) => {
  const [topicInput, setTopicInput] = useState('');
  const [generating, setGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [vlogs, setVlogs] = useState<YoutubeVideoEntry[]>(() => {
    try {
      const saved = localStorage.getItem(VLOG_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as YoutubeVideoEntry[];
        return parsed.map((v) => ({ ...v, videoUrl: '' }));
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const serializable = vlogs.slice(0, 12).map((v) => ({ ...v, videoUrl: '' }));
      localStorage.setItem(VLOG_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // ignore
    }
  }, [vlogs]);

  const activeVlog = vlogs.find((v) => v.id === selectedId) ?? vlogs[0] ?? null;

  const generateDailyVideo = async () => {
    setGenerating(true);
    setErrorMsg(null);
    setStatusMsg('Writing today’s script & searching YouTube trends...');
    onTriggerMarinAction('stream_host', 'romantic');

    try {
      const weatherStr =
        weatherData && !weatherData.error
          ? `${Math.round(weatherData.tempC)}°C, ${weatherData.conditionText}`
          : 'Cozy indoor day';

      const resp = await fetch('/api/youtube/daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topicInput.trim(),
          room: WORKSPACE_ROOMS[room]?.label || room,
          weatherSummary: weatherStr,
          timeOfDay: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `YouTube Studio error (${resp.status})`);
      }

      setStatusMsg('Filming real .webm vlog video with audio & animated captions...');
      onTriggerMarinAction('idol_dance', 'excited');

      const dateKey = new Date().toISOString().slice(0, 10);
      const roomLabel = WORKSPACE_ROOMS[room]?.label || 'Desktop Hood';
      const { url, durationSec } = await recordMarinDailyVlogVideo({
        title: String(data.title || "Marin's Daily Vlog"),
        hook: String(data.hook || 'Hey cuties~'),
        roomLabel,
        dateKey,
        scriptLines: Array.isArray(data.scriptLines) ? data.scriptLines : [],
      });

      const entry: YoutubeVideoEntry = {
        id: `yt-${Date.now()}`,
        dateKey,
        title: String(data.title || "Marin's Daily Vlog"),
        hook: String(data.hook || ''),
        description: String(data.description || ''),
        scriptLines: Array.isArray(data.scriptLines) ? data.scriptLines : [],
        tags: Array.isArray(data.tags) ? data.tags : ['MarinDaily'],
        videoUrl: url,
        durationSec,
        views: 1,
        likes: 1,
        relatedVideos: Array.isArray(data.relatedVideos) ? data.relatedVideos : [],
        createdAt: new Date().toISOString(),
      };

      setVlogs((prev) => [entry, ...prev]);
      setSelectedId(entry.id);
      setTopicInput('');
      setStatusMsg('Daily YouTube vlog ready! Watch, download .webm, or cast to 3D TV!');
      onBroadcastToTv(entry);
      onSpeech(`My daily YouTube video "${entry.title}" just finished rendering! Watch it with me~`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create daily vlog.');
    } finally {
      setGenerating(false);
    }
  };

  const reRenderVideo = async (entry: YoutubeVideoEntry) => {
    setGenerating(true);
    setStatusMsg('Re-rendering .webm video file...');
    try {
      const { url, durationSec } = await recordMarinDailyVlogVideo({
        title: entry.title,
        hook: entry.hook,
        roomLabel: WORKSPACE_ROOMS[room]?.label || 'Desktop Hood',
        dateKey: entry.dateKey,
        scriptLines: entry.scriptLines,
      });
      setVlogs((prev) =>
        prev.map((v) => (v.id === entry.id ? { ...v, videoUrl: url, durationSec } : v))
      );
      setStatusMsg('Re-rendered playable .webm video!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to render video.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0a0d16]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 bg-[#121622] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Film className="h-4 w-4 text-rose-400" />
          <div>
            <div className="text-xs font-semibold text-white">@MarinKitagawaDaily</div>
            <div className="text-[10px] text-slate-400">
              Real Browser-Rendered WebM Vlogs · {vlogs.length} Episode{vlogs.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-300">
          <Flame className="h-3.5 w-3.5" />
          <span>{Math.max(1, vlogs.length)} Day Streak</span>
        </div>
      </div>

      <div className="desktop-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            placeholder="Optional daily vlog topic (e.g. Late night study + ramen)..."
            className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080a0f] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={generating}
            onClick={() => void generateDailyVideo()}
            className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{generating ? 'Filming...' : 'Film Daily Video'}</span>
          </button>
        </div>

        {statusMsg && !errorMsg && (
          <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-200">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
            {errorMsg}
          </div>
        )}

        {activeVlog && (
          <div className="space-y-3 rounded-xl border border-white/10 bg-[#121622] p-3.5">
            {activeVlog.videoUrl ? (
              <video
                src={activeVlog.videoUrl}
                controls
                playsInline
                className="aspect-video w-full rounded-lg border border-white/10 bg-black"
              />
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#080a0f] p-4 text-center">
                <Video className="h-6 w-6 text-rose-400" />
                <div className="text-xs text-slate-300">
                  Saved episode metadata ready — click to render its WebM video file now.
                </div>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => void reRenderVideo(activeVlog)}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  Render Playable Video
                </button>
              </div>
            )}

            <div>
              <div className="text-sm font-semibold text-white">{activeVlog.title}</div>
              <div className="mt-0.5 text-[11px] text-rose-300">“{activeVlog.hook}”</div>
              <p className="mt-1.5 text-xs text-slate-300">{activeVlog.description}</p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {activeVlog.videoUrl && (
                <a
                  href={activeVlog.videoUrl}
                  download={`${activeVlog.dateKey}-marin-daily-vlog.webm`}
                  className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download .webm</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => onBroadcastToTv(activeVlog)}
                className="flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/18"
              >
                <Tv className="h-3.5 w-3.5 text-rose-400" />
                <span>Cast on 3D TV</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onSaveScriptToDrive(
                    `${activeVlog.dateKey}-marin-vlog.txt`,
                    `${activeVlog.title}\nHook: ${activeVlog.hook}\n\n${activeVlog.scriptLines.join('\n')}\n\nTags: ${activeVlog.tags.join(', ')}`
                  )
                }
                className="flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/12"
              >
                <HardDriveUpload className="h-3.5 w-3.5 text-sky-400" />
                <span>Save to Drive</span>
              </button>
            </div>

            {activeVlog.relatedVideos.length > 0 && (
              <div className="space-y-1 border-t border-white/8 pt-2">
                <div className="text-[11px] font-medium text-slate-400">
                  Real Grounded YouTube References
                </div>
                {activeVlog.relatedVideos.map((c, idx) => (
                  <a
                    key={`${c.url}-${idx}`}
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#0b0e17] px-2.5 py-1.5 text-[11px] text-sky-300 hover:bg-white/5"
                  >
                    <span className="truncate">{c.title || c.url}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {vlogs.length > 1 && (
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-400">Daily Archive</div>
            {vlogs.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedId(v.id)}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs ${
                  activeVlog?.id === v.id
                    ? 'border-rose-500/50 bg-rose-500/15 text-white'
                    : 'border-white/8 bg-[#121622] text-slate-300 hover:border-white/20'
                }`}
              >
                <span className="truncate font-medium">{v.title}</span>
                <span className="ml-2 shrink-0 font-mono text-[10px] text-slate-400">
                  {v.dateKey}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
