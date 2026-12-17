import type { DailyScheduleSlot, RoomWeatherData } from '../types/desktop';

export type SimulatedWeatherPreset = 'live' | 'rain' | 'hot_sun' | 'cold';

export function buildDailySchedule(
  weather: RoomWeatherData | null,
  simulatedWeatherCondition?: SimulatedWeatherPreset | string
): DailyScheduleSlot[] {
  const sim = simulatedWeatherCondition;
  const condRaw = (
    sim === 'rain'
      ? 'RAIN'
      : sim === 'hot_sun'
      ? 'CLEAR'
      : sim === 'cold'
      ? 'SNOW'
      : sim && sim !== 'live'
      ? sim
      : weather?.conditionType || 'CLEAR'
  ).toUpperCase();
  const tempC =
    sim === 'hot_sun'
      ? 29
      : sim === 'cold'
      ? 9
      : sim === 'rain'
      ? 18
      : weather && !weather.error
      ? weather.tempC
      : 22;

  const isRainy =
    condRaw.includes('RAIN') ||
    condRaw.includes('STORM') ||
    condRaw.includes('THUNDER') ||
    condRaw.includes('SHOWER') ||
    condRaw.includes('DRIZZLE');
  const isCold = tempC < 15 || condRaw.includes('SNOW');
  const isHotSunny = !isRainy && tempC >= 24;

  return [
    {
      id: 'breakfast',
      startHour: 6.5,
      endHour: 8.5,
      timeLabel: '06:30 – 08:30',
      title: 'Breakfast & Morning Prep',
      category: 'eat',
      room: 'cooking_room',
      outfit: isCold ? 'cozy_hoodie' : 'chef_apron',
      action: 'eat_meal',
      mood: 'happy',
      targetSpot: [-0.35, -2.0],
      reason: isCold
        ? `Chilly ${Math.round(tempC)}°C morning — warm breakfast in cozy hoodie.`
        : 'Morning fuel! Cooking tamagoyaki & eating breakfast together.',
      speechLine: 'Good morning cutie~ I made warm breakfast for us, sit down and eat with me!',
    },
    {
      id: 'morning_study',
      startHour: 8.5,
      endHour: 11.5,
      timeLabel: '08:30 – 11:30',
      title: 'Study Session (On Time)',
      category: 'study',
      room: 'study_library',
      outfit: 'school_uniform',
      action: 'study_read',
      mood: 'focused',
      targetSpot: [-0.5, -2.1],
      reason: 'Scheduled morning study block so Marin stays ahead on schoolwork.',
      speechLine: 'Study time! No distracting me with headpats until I finish this chapter… okay maybe one!',
    },
    {
      id: 'lunch_break',
      startHour: 11.5,
      endHour: 13.0,
      timeLabel: '11:30 – 13:00',
      title: isHotSunny ? 'Terrace Bento Lunch' : 'Kitchen Lunch Time',
      category: 'eat',
      room: isHotSunny ? 'sakura_balcony' : 'cooking_room',
      outfit: isHotSunny ? 'school_uniform' : 'chef_apron',
      action: 'eat_meal',
      mood: 'romantic',
      targetSpot: isHotSunny ? [-3.4, -1.6] : [-0.35, -2.0],
      reason: isHotSunny
        ? `Warm ${Math.round(tempC)}°C & clear skies — eating lunch outside on Sakura Terrace!`
        : isRainy
        ? 'Rainy outside — cozy indoor kitchen lunch!'
        : 'Midday meal break in the kitchen.',
      speechLine: 'Lunch time! Say “ahh~” Let me share my bento with you♥',
    },
    {
      id: 'house_work',
      startHour: 13.0,
      endHour: 15.5,
      timeLabel: '13:00 – 15:30',
      title: 'House Chores & Workspace',
      category: 'work',
      room: 'office_room',
      outfit: 'office_blazer',
      action: 'clean_work',
      mood: 'focused',
      targetSpot: [-0.3, -2.05],
      reason: 'Afternoon house tidying, email triage, and Google Drive organization.',
      speechLine: 'Tidying up the house and sorting your Drive & Gmail like a pro secretary!',
    },
    {
      id: 'daily_youtube',
      startHour: 15.5,
      endHour: 17.5,
      timeLabel: '15:30 – 17:30',
      title: 'Daily YouTube Video Shoot',
      category: 'youtube',
      room: isHotSunny ? 'swimming_pool' : 'stage_concert',
      outfit: isHotSunny ? 'pool_bikini' : 'shizuku_gothic',
      action: 'stream_host',
      mood: 'excited',
      targetSpot: [0.2, 0.25],
      reason: isHotSunny
        ? `Sunny ${Math.round(tempC)}°C weather — filming today’s Daily YouTube poolside vlog!`
        : 'Daily YouTube creator hour! Recording & uploading today’s real vlog.',
      speechLine: 'Camera rolling!! Help me film today’s Daily YouTube video, darling~',
    },
    {
      id: 'evening_play',
      startHour: 17.5,
      endHour: 19.5,
      timeLabel: '17:30 – 19:30',
      title: isRainy ? 'Rainy Day Gaming Room' : isHotSunny ? 'Evening Pool & Games' : 'Arcade & Physical Games',
      category: 'play',
      room: isRainy ? 'gaming_loft' : isHotSunny ? 'swimming_pool' : 'gaming_loft',
      outfit: isHotSunny && !isRainy ? 'pool_bikini' : 'black_lobelia',
      action: isHotSunny && !isRainy ? 'swim_relax' : 'game_play',
      mood: 'teasing',
      targetSpot: [-0.2, -1.5],
      reason: isRainy
        ? 'Rainy weather outside — perfect excuse for cozy Gaming Room matches together!'
        : isHotSunny
        ? `Warm ${Math.round(tempC)}°C evening — refreshing poolside cooldown before dinner.`
        : 'Evening physical game & arcade challenge with you!',
      speechLine: isRainy
        ? 'It’s rainy out, so you’re trapped indoors playing physical games with me~'
        : 'Bet you can’t beat me at Snake or Room Chase today, slowpoke~!',
    },
    {
      id: 'dinner_time',
      startHour: 19.5,
      endHour: 21.0,
      timeLabel: '19:30 – 21:00',
      title: 'Romantic Dinner Together',
      category: 'eat',
      room: 'cooking_room',
      outfit: 'chef_apron',
      action: 'eat_meal',
      mood: 'romantic',
      targetSpot: [-0.35, -2.0],
      reason: 'Evening dinner cooking & eating together in the kitchen.',
      speechLine: 'Dinner’s ready! I cooked your favorite~ eat up while I watch you♥',
    },
    {
      id: 'night_study',
      startHour: 21.0,
      endHour: 22.5,
      timeLabel: '21:00 – 22:30',
      title: 'Night Study & Journal',
      category: 'study',
      room: 'study_library',
      outfit: 'cozy_hoodie',
      action: 'study_read',
      mood: 'focused',
      targetSpot: [-0.5, -2.1],
      reason: 'Focused night revision and reviewing tomorrow’s notes.',
      speechLine: 'Quick night study review! Stay right next to me and keep me company, okay?',
    },
    {
      id: 'late_romance',
      startHour: 22.5,
      endHour: 24.0,
      timeLabel: '22:30 – 06:30',
      title: 'Late-Night Romantic Chill',
      category: 'relax',
      room: isRainy ? 'desktop_hood' : 'sakura_balcony',
      outfit: 'cozy_hoodie',
      action: 'twirl_pose',
      mood: 'romantic',
      targetSpot: [0.4, 0.45],
      reason: isRainy
        ? 'Rainy night — snuggled inside Desktop Hood with lo-fi beats & naughty teasing.'
        : 'Starry night hangout — sweet late-night talks and teasing.',
      speechLine: 'Still awake with me this late? Naughty… come closer so I can spoil you♥',
    },
  ];
}

export function getActiveScheduleSlot(
  schedule: DailyScheduleSlot[],
  hourFloat?: number
): DailyScheduleSlot {
  const now = new Date();
  const h =
    typeof hourFloat === 'number'
      ? ((hourFloat % 24) + 24) % 24
      : now.getHours() + now.getMinutes() / 60;

  if (h < 6.5) {
    return schedule[schedule.length - 1];
  }

  return (
    schedule.find((slot) => h >= slot.startHour && h < slot.endHour) ??
    schedule[schedule.length - 1]
  );
}
