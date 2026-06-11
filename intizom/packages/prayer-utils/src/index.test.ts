import { calculatePrayerTimes, getStaticFallbackTimes } from './index';

describe('Prayer Times Calculation', () => {
  it('should calculate correct times for Tashkent on 2026-06-06', () => {
    const date = new Date('2026-06-06T12:00:00+05:00');
    const times = calculatePrayerTimes({
      lat: 41.2995,
      lng: 69.2401,
      date,
      school: 'hanafi',
      timezoneOffset: 5
    });

    const pad = (num: number) => num.toString().padStart(2, '0');
    const formatTime = (d: Date) => {
      const tzDate = new Date(d.getTime() + (5 - (d.getTimezoneOffset() / -60)) * 3600000);
      return `${pad(tzDate.getHours())}:${pad(tzDate.getMinutes())}`;
    };

    expect(formatTime(times.fajr)).toBe('02:44');
    expect(formatTime(times.sunrise)).toBe('04:50');
    expect(formatTime(times.dhuhr)).toBe('12:21');
    expect(formatTime(times.asr)).toBe('17:35');
    expect(formatTime(times.maghrib)).toBe('19:52');
    expect(formatTime(times.isha)).toBe('21:49');
  });

  it('should return correct pre-calculated fallback times for Tashkent', () => {
    const fallback = getStaticFallbackTimes('tashkent', '2026-06-06', 'hanafi');
    expect(fallback.fajr).toBe('02:44');
    expect(fallback.sunrise).toBe('04:50');
    expect(fallback.dhuhr).toBe('12:21');
    expect(fallback.asr).toBe('17:35');
    expect(fallback.maghrib).toBe('19:52');
    expect(fallback.isha).toBe('21:49');
  });
});
