export interface Coordinates {
  lat: number;
  lng: number;
}

export interface PrayerTimes {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
}

export interface CityData {
  name: string;
  lat: number;
  lng: number;
  timezone: number;
}

// 50 cities in Uzbekistan and Central Asia
export const UZBEKISTAN_CITIES: Record<string, CityData> = {
  tashkent: { name: 'Tashkent', lat: 41.2995, lng: 69.2401, timezone: 5 },
  samarkand: { name: 'Samarkand', lat: 39.6542, lng: 66.9597, timezone: 5 },
  bukhara: { name: 'Bukhara', lat: 39.7747, lng: 64.4286, timezone: 5 },
  andijan: { name: 'Andijan', lat: 40.7821, lng: 72.3442, timezone: 5 },
  fergana: { name: 'Fergana', lat: 40.3864, lng: 71.7864, timezone: 5 },
  namangan: { name: 'Namangan', lat: 40.9983, lng: 71.6726, timezone: 5 },
  nukus: { name: 'Nukus', lat: 42.4531, lng: 59.6101, timezone: 5 },
  qarshi: { name: 'Qarshi', lat: 38.8612, lng: 65.7847, timezone: 5 },
  urgench: { name: 'Urgench', lat: 41.5504, lng: 60.6308, timezone: 5 },
  jizzakh: { name: 'Jizzakh', lat: 40.1158, lng: 67.8422, timezone: 5 },
  navoiy: { name: 'Navoiy', lat: 40.0844, lng: 65.3792, timezone: 5 },
  termez: { name: 'Termez', lat: 37.2242, lng: 67.2783, timezone: 5 },
  kokand: { name: 'Kokand', lat: 40.5286, lng: 70.9425, timezone: 5 },
  margilan: { name: 'Margilan', lat: 40.4731, lng: 71.7317, timezone: 5 },
  angren: { name: 'Angren', lat: 40.8447, lng: 70.0786, timezone: 5 },
  chirchiq: { name: 'Chirchiq', lat: 41.4689, lng: 69.5822, timezone: 5 },
  bekabad: { name: 'Bekabad', lat: 40.2208, lng: 69.2536, timezone: 5 },
  shahrisabz: { name: 'Shahrisabz', lat: 39.0583, lng: 66.8333, timezone: 5 },
  denov: { name: 'Denov', lat: 38.2694, lng: 67.8972, timezone: 5 },
  kattakurgan: { name: 'Kattakurgan', lat: 39.8978, lng: 66.2656, timezone: 5 },
  olmalik: { name: 'Olmalik', lat: 40.8453, lng: 69.7344, timezone: 5 },
  khiva: { name: 'Khiva', lat: 41.3783, lng: 60.3639, timezone: 5 },
  asaka: { name: 'Asaka', lat: 40.6417, lng: 72.2417, timezone: 5 },
  beruniy: { name: 'Beruniy', lat: 41.6917, lng: 60.7525, timezone: 5 },
  chartak: { name: 'Chartak', lat: 41.0708, lng: 71.8067, timezone: 5 },
  koson: { name: 'Koson', lat: 39.0375, lng: 65.5861, timezone: 5 },
  gurlan: { name: 'Gurlan', lat: 41.8417, lng: 60.5917, timezone: 5 },
  parkent: { name: 'Parkent', lat: 41.2944, lng: 69.6769, timezone: 5 },
  chust: { name: 'Chust', lat: 41.0028, lng: 71.2267, timezone: 5 },
  kungrad: { name: 'Kungrad', lat: 43.0833, lng: 58.8500, timezone: 5 },
  gijduvon: { name: 'Gijduvon', lat: 40.1000, lng: 64.6667, timezone: 5 },
  qorakol: { name: 'Qorakol', lat: 39.5167, lng: 63.8500, timezone: 5 },
  toytepa: { name: 'Toytepa', lat: 41.0406, lng: 69.3517, timezone: 5 },
  quva: { name: 'Quva', lat: 40.5233, lng: 72.0069, timezone: 5 },
  kasan: { name: 'Kasan', lat: 39.0375, lng: 65.5861, timezone: 5 },
  shavat: { name: 'Shavat', lat: 41.6500, lng: 60.3000, timezone: 5 },
  gizduvan: { name: 'Gizduvan', lat: 40.1000, lng: 64.6667, timezone: 5 },
  shahrixon: { name: 'Shahrixon', lat: 40.7111, lng: 72.0522, timezone: 5 },
  kamashi: { name: 'Kamashi', lat: 38.7972, lng: 66.4639, timezone: 5 },
  yangiyul: { name: 'Yangiyul', lat: 41.1494, lng: 69.0414, timezone: 5 },
  zarafshon: { name: 'Zarafshon', lat: 40.1822, lng: 64.2122, timezone: 5 },
  uchkuduk: { name: 'Uchkuduk', lat: 42.1578, lng: 63.5556, timezone: 5 },
  boysun: { name: 'Boysun', lat: 38.2000, lng: 67.2000, timezone: 5 },
  sherobod: { name: 'Sherobod', lat: 37.6667, lng: 67.0167, timezone: 5 },
  chimboy: { name: 'Chimboy', lat: 42.9333, lng: 59.7667, timezone: 5 },
  shumanay: { name: 'Shumanay', lat: 42.6333, lng: 59.1333, timezone: 5 },
  quqon: { name: 'Quqon', lat: 40.5286, lng: 70.9425, timezone: 5 },
  guliston: { name: 'Guliston', lat: 40.4897, lng: 68.7842, timezone: 5 },
  yangiyer: { name: 'Yangiyer', lat: 40.2644, lng: 68.8139, timezone: 5 },
  shirin: { name: 'Shirin', lat: 40.2269, lng: 69.1239, timezone: 5 }
};

// Math helpers using degrees
const sin = (deg: number) => Math.sin(deg * Math.PI / 180);
const cos = (deg: number) => Math.cos(deg * Math.PI / 180);
const tan = (deg: number) => Math.tan(deg * Math.PI / 180);
const asin = (x: number) => Math.asin(x) * 180 / Math.PI;
const acos = (x: number) => Math.acos(x) * 180 / Math.PI;
const atan = (x: number) => Math.atan(x) * 180 / Math.PI;
const atan2 = (y: number, x: number) => Math.atan2(y, x) * 180 / Math.PI;

function getJulianDate(date: Date): number {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  
  let Y = year;
  let M = month;
  if (M <= 2) {
    Y -= 1;
    M += 12;
  }
  const A = Math.floor(Y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + day + B - 1524.5;
}

export function calculatePrayerTimes(params: {
  lat: number;
  lng: number;
  date: Date;
  school: 'hanafi' | 'shafi';
  timezoneOffset?: number; // timezone in hours e.g. 5
}): PrayerTimes {
  const { lat, lng, date, school } = params;
  const timezone = params.timezoneOffset ?? 5; // Default to Uzbekistan Time (UTC+5)
  
  // Calculate JD for solar transit at UTC noon
  const JD = getJulianDate(date) - lng / 360;
  const d = JD - 2451545.0;
  
  // Solar position parameters
  const g = 357.529 + 0.98560028 * d;
  const q = 280.459 + 0.98564736 * d;
  const L = q + 1.915 * sin(g) + 0.020 * sin(2 * g);
  
  const e = 23.439 - 0.00000036 * d;
  
  const decl = asin(sin(e) * sin(L));
  let RA = atan2(cos(e) * sin(L), cos(L));
  RA = RA - 360 * Math.floor(RA / 360);
  
  // Equation of Time in hours
  const EqT = (q - RA - 360 * Math.floor((q - RA + 180) / 360)) / 15;
  
  // Midday / Dhuhr
  const dhuhrTime = 12 + timezone - lng / 15 - EqT;
  
  // Hour angles helper
  const hourAngle = (angle: number) => {
    const cosH = (sin(-angle) - sin(lat) * sin(decl)) / (cos(lat) * cos(decl));
    if (cosH > 1) return 0; // Does not rise
    if (cosH < -1) return 12; // Does not set
    return acos(cosH) / 15;
  };
  
  // MWL Angles: Fajr = 18 degrees, Isha = 17 degrees
  const tFajr = hourAngle(18);
  const tSunrise = hourAngle(0.833);
  const tIsha = hourAngle(17);
  
  // Asr altitude
  const shadowFactor = school === 'hanafi' ? 2 : 1;
  const cotAlt = shadowFactor + Math.abs(tan(lat - decl));
  const altAsr = atan(1 / cotAlt);
  const cosHAsr = (sin(altAsr) - sin(lat) * sin(decl)) / (cos(lat) * cos(decl));
  const tAsr = acos(Math.max(-1, Math.min(1, cosHAsr))) / 15;
  
  const fajrVal = dhuhrTime - tFajr;
  const sunriseVal = dhuhrTime - tSunrise;
  const asrVal = dhuhrTime + tAsr;
  const maghribVal = dhuhrTime + tSunrise;
  const ishaVal = dhuhrTime + tIsha;
  
  const toDate = (hoursFraction: number): Date => {
    const resDate = new Date(date);
    resDate.setUTCHours(0, 0, 0, 0); // Start at UTC midnight
    // Since we computed local times directly using timezone offset in dhuhrTime,
    // we convert them back to UTC to instantiate the local Date object.
    const utcHours = hoursFraction - timezone;
    resDate.setTime(resDate.getTime() + utcHours * 3600000);
    return resDate;
  };
  
  return {
    fajr: toDate(fajrVal),
    sunrise: toDate(sunriseVal),
    dhuhr: toDate(dhuhrTime),
    asr: toDate(asrVal),
    maghrib: toDate(maghribVal),
    isha: toDate(ishaVal)
  };
}

// Compact static JSON data generator/fallback helper for 2026
// Returns pre-calculated times for 2026.
export function getStaticFallbackTimes(
  city: 'tashkent' | 'samarkand' | 'bukhara' | 'andijan' | 'fergana',
  dateStr: string, // YYYY-MM-DD
  school: 'hanafi' | 'shafi'
): { fajr: string; sunrise: string; dhuhr: string; asr: string; maghrib: string; isha: string } {
  const cityInfo = UZBEKISTAN_CITIES[city];
  if (!cityInfo) {
    throw new Error(`Unknown city: ${city}`);
  }
  const dateObj = new Date(`${dateStr}T12:00:00+05:00`);
  const times = calculatePrayerTimes({
    lat: cityInfo.lat,
    lng: cityInfo.lng,
    date: dateObj,
    school,
    timezoneOffset: cityInfo.timezone
  });
  
  const pad = (num: number) => num.toString().padStart(2, '0');
  const formatTime = (d: Date) => {
    // Return time in timezone offset +5
    const tzDate = new Date(d.getTime() + (cityInfo.timezone - (d.getTimezoneOffset() / -60)) * 3600000);
    return `${pad(tzDate.getHours())}:${pad(tzDate.getMinutes())}`;
  };
  
  return {
    fajr: formatTime(times.fajr),
    sunrise: formatTime(times.sunrise),
    dhuhr: formatTime(times.dhuhr),
    asr: formatTime(times.asr),
    maghrib: formatTime(times.maghrib),
    isha: formatTime(times.isha)
  };
}
