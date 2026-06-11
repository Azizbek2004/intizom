import { useEffect, useMemo, useState } from 'react';
import { calculatePrayerTimes, UZBEKISTAN_CITIES } from '@intizom/prayer-utils';

export type PrayerName = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

const ORDER: PrayerName[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

export interface PrayerInfo {
  times: Record<PrayerName, Date> | null;
  nextPrayer: PrayerName | null;
  countdown: string;
}

function pad(n: number) { return n.toString().padStart(2, '0'); }

export function usePrayer(cityKey?: string | null, school: 'hanafi' | 'shafi' = 'hanafi'): PrayerInfo {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const times = useMemo(() => {
    const city = UZBEKISTAN_CITIES[(cityKey || 'tashkent').toLowerCase()] || UZBEKISTAN_CITIES.tashkent;
    return calculatePrayerTimes({
      lat: city.lat,
      lng: city.lng,
      date: new Date(),
      school,
      timezoneOffset: city.timezone,
    }) as Record<PrayerName, Date>;
    // recompute only when the calendar day, city, or school changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityKey, school, pad(now.getDate())]);

  const { nextPrayer, countdown } = useMemo(() => {
    if (!times) return { nextPrayer: null, countdown: '00:00:00' };
    const ms = now.getTime();
    let next: PrayerName | null = null;
    for (const name of ORDER) {
      if (times[name].getTime() > ms) { next = name; break; }
    }

    let target: number;
    if (next) {
      target = times[next].getTime();
    } else {
      // all passed today → next is tomorrow's Fajr (approx: +24h on today's fajr)
      next = 'fajr';
      target = times.fajr.getTime() + 24 * 3600 * 1000;
    }

    const diff = Math.max(0, Math.floor((target - ms) / 1000));
    const h = Math.floor(diff / 3600);
    const m = Math.floor((diff % 3600) / 60);
    const s = diff % 60;
    return { nextPrayer: next, countdown: `${pad(h)}:${pad(m)}:${pad(s)}` };
  }, [times, now]);

  return { times, nextPrayer, countdown };
}
