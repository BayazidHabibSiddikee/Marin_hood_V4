import React from 'react';
import {
  BookOpen,
  CalendarClock,
  CloudRain,
  Play,
  Sparkles,
  Sun,
  Utensils,
} from 'lucide-react';
import type { DailyScheduleSlot, RoomWeatherData } from '../types/desktop';
import {
  buildDailySchedule,
  getActiveScheduleSlot,
  type SimulatedWeatherPreset,
} from '../utils/dailySchedule';
import { WORKSPACE_ROOMS } from '../data/initialDesktop';

interface SchedulePanelProps {
  weatherData: RoomWeatherData | null;
  autoFollow: boolean;
  onToggleAutoFollow: () => void;
  simWeather: SimulatedWeatherPreset;
  onChangeSimWeather: (sim: SimulatedWeatherPreset) => void;
  simHour: number | null;
  onChangeSimHour: (hour: number | null) => void;
  onSyncNow: (slot: DailyScheduleSlot) => void;
}

const CAT_BADGE: Record<DailyScheduleSlot['category'], string> = {
  eat: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  study: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
  work: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  youtube: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
  play: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
  relax: 'bg-pink-500/20 text-pink-300 border-pink-500/30',
};

function fmtHour(h: number): string {
  const whole = Math.floor(h);
  const mins = Math.round((h - whole) * 60);
  return `${String(whole).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export const SchedulePanel: React.FC<SchedulePanelProps> = ({
  weatherData,
  autoFollow,
  onToggleAutoFollow,
  simWeather,
  onChangeSimWeather,
  simHour,
  onChangeSimHour,
  onSyncNow,
}) => {
  const slots = buildDailySchedule(weatherData, simWeather);
  const active = getActiveScheduleSlot(slots, simHour ?? undefined);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0a0d16]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 bg-[#121622] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-amber-400" />
          <div>
            <div className="text-xs font-semibold text-white">
              Time & Weather Daily Routine
            </div>
            <div className="text-[10px] text-slate-400">
              Eat on time · Study · House Work · Daily YouTube · Games
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleAutoFollow}
          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
            autoFollow
              ? 'bg-emerald-600 text-white'
              : 'border border-white/10 bg-white/5 text-slate-300'
          }`}
        >
          {autoFollow ? 'Auto-Schedule: On' : 'Auto-Schedule: Off'}
        </button>
      </div>

      {/* Weather & Time Test Controls */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/8 bg-[#0e121d] px-4 py-2 text-[11px]">
        <select
          value={simWeather}
          onChange={(e) => onChangeSimWeather(e.target.value as SimulatedWeatherPreset)}
          className="rounded-lg border border-white/12 bg-[#141927] px-2 py-1 text-slate-200 focus:outline-none"
        >
          <option value="live">Weather: Live Room Forecast</option>
          <option value="rain">Test Weather: Heavy Rain</option>
          <option value="hot_sun">Test Weather: Hot Sunny (29°C)</option>
          <option value="cold">Test Weather: Chilly (9°C)</option>
        </select>

        <div className="flex items-center gap-1.5 text-slate-300">
          <span>Hour:</span>
          <input
            type="range"
            min={0}
            max={23}
            value={simHour ?? new Date().getHours()}
            onChange={(e) => onChangeSimHour(Number(e.target.value))}
            className="w-24 accent-rose-500"
          />
          <span className="font-mono text-white tabular-nums">
            {simHour !== null ? `${String(simHour).padStart(2, '0')}:00` : 'Live'}
          </span>
          {simHour !== null && (
            <button
              type="button"
              onClick={() => onChangeSimHour(null)}
              className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-white/20"
            >
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSyncNow(active)}
          className="ml-auto flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-500"
        >
          <Play className="h-3 w-3 fill-current" />
          <span>Sync Marin Now</span>
        </button>
      </div>

      <div className="desktop-scroll min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
        {slots.map((slot) => {
          const isCurr = slot.id === active.id;
          return (
            <div
              key={slot.id}
              className={`rounded-xl border p-3 transition-colors ${
                isCurr
                  ? 'border-rose-500/60 bg-rose-500/12'
                  : 'border-white/8 bg-[#121622]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      CAT_BADGE[slot.category]
                    }`}
                  >
                    {slot.category === 'eat' && <Utensils className="mr-1 inline h-3 w-3" />}
                    {slot.category === 'study' && <BookOpen className="mr-1 inline h-3 w-3" />}
                    {slot.category === 'youtube' && <Sparkles className="mr-1 inline h-3 w-3" />}
                    {slot.category}
                  </span>
                  <span className="text-xs font-semibold text-white">{slot.title}</span>
                </div>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {fmtHour(slot.startHour)} – {fmtHour(slot.endHour)}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-300">
                  Room: <strong className="text-white">{WORKSPACE_ROOMS[slot.room]?.label}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => onSyncNow(slot)}
                  className="rounded-md bg-white/8 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-white/15"
                >
                  Run This Activity
                </button>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-sky-300/90">
                {simWeather === 'rain' ? (
                  <CloudRain className="h-3 w-3 shrink-0" />
                ) : (
                  <Sun className="h-3 w-3 shrink-0 text-amber-300" />
                )}
                <span>{slot.reason}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
