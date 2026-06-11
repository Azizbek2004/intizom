import { calculatePrayerTimes, getStaticFallbackTimes } from './index';

const date = new Date('2026-06-06T12:00:00+05:00');
const times = calculatePrayerTimes({
  lat: 41.2995,
  lng: 69.2401,
  date,
  school: 'hanafi',
  timezoneOffset: 5
});

console.log('--- Prayer Times for Tashkent on 2026-06-06 ---');
console.log('Fajr:', times.fajr.toISOString());
console.log('Sunrise:', times.sunrise.toISOString());
console.log('Dhuhr:', times.dhuhr.toISOString());
console.log('Asr:', times.asr.toISOString());
console.log('Maghrib:', times.maghrib.toISOString());
console.log('Isha:', times.isha.toISOString());

const fallback = getStaticFallbackTimes('tashkent', '2026-06-06', 'hanafi');
console.log('\n--- Pre-calculated formatted fallbacks ---');
console.log(fallback);
