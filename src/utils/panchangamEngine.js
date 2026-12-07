const Astronomy = require('astronomy-engine');

const CALENDAR_MIN_YEAR = 1950;
const CALENDAR_MAX_YEAR = 2050;

// Daytime Rahu Kalam, Yamagandam, and Gulika Kalam 1/8th slot indices (0..7) for Sun=0..Sat=6
const RAHU_SLOTS = [7, 1, 6, 4, 5, 3, 2];
const YAMA_SLOTS = [4, 3, 2, 1, 0, 6, 5];
const GULIKA_SLOTS = [6, 5, 4, 3, 2, 1, 0];

// Classical 15-Muhurta daytime Durmuhurtham slots (0-indexed from Sunrise; 2 slots where specified in Telugu Panchangam)
const DURMUHURTAM_SLOTS = [
  [13],       // Sunday: 14th muhurta
  [8, 11],    // Monday: 9th & 12th muhurtas
  [3],        // Tuesday: 4th muhurta (+ night slot)
  [7],        // Wednesday: 8th muhurta
  [5, 11],    // Thursday: 6th & 12th muhurtas
  [3, 11],    // Friday: 4th & 12th muhurtas
  [0, 1],     // Saturday: 1st & 2nd muhurtas combined
];

// Muhurta Chintamani Varjyam (Thyajyam) start offsets in ghatis (out of 60 per Nakshatra, spanning 4 ghatis)
const VARJYAM_START_GHATIS = [
  50, 24, 30, 40, 14, 21, 30, 20, 32,
  30, 20, 18, 21, 20, 14, 14, 10, 14,
  56, 24, 20, 10, 10, 18, 16, 24, 30,
];

const PANCHANGAM_LOCATIONS = [
  { id: 'hyderabad', label: 'Hyderabad, TG', teLabel: 'హైదరాబాద్, TG', lat: 17.385, lon: 78.4867, elevation: 505, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'Telangana & AP' },
  { id: 'vijayawada', label: 'Vijayawada, AP', teLabel: 'విజయవాడ, AP', lat: 16.5062, lon: 80.648, elevation: 23, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'Telangana & AP' },
  { id: 'tirupati', label: 'Tirupati (Tirumala), AP', teLabel: 'తిరుపతి (తిరుమల), AP', lat: 13.6288, lon: 79.4192, elevation: 162, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'Telangana & AP' },
  { id: 'visakhapatnam', label: 'Visakhapatnam, AP', teLabel: 'విశాఖపట్నం, AP', lat: 17.6868, lon: 83.2185, elevation: 45, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'Telangana & AP' },
  { id: 'warangal', label: 'Warangal, TG', teLabel: 'వరంగల్, TG', lat: 17.9689, lon: 79.5941, elevation: 266, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'Telangana & AP' },
  { id: 'rajahmundry', label: 'Rajamahendravaram, AP', teLabel: 'రాజమహేంద్రవరం, AP', lat: 17.0005, lon: 81.804, elevation: 14, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'Telangana & AP' },
  { id: 'guntur', label: 'Guntur, AP', teLabel: 'గుంటూరు, AP', lat: 16.3067, lon: 80.4365, elevation: 33, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'Telangana & AP' },
  { id: 'bengaluru', label: 'Bengaluru, KA', teLabel: 'బెంగళూరు, KA', lat: 12.9716, lon: 77.5946, elevation: 920, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'India' },
  { id: 'chennai', label: 'Chennai, TN', teLabel: 'చెన్నై, TN', lat: 13.0827, lon: 80.2707, elevation: 6, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'India' },
  { id: 'mumbai', label: 'Mumbai, MH', teLabel: 'ముంబై, MH', lat: 19.076, lon: 72.8777, elevation: 14, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'India' },
  { id: 'delhi', label: 'New Delhi, DL', teLabel: 'న్యూఢిల్లీ, DL', lat: 28.6139, lon: 77.209, elevation: 216, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'India' },
  { id: 'varanasi', label: 'Varanasi (Kashi), UP', teLabel: 'వారణాసి (కాశీ), UP', lat: 25.3176, lon: 82.9739, elevation: 81, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'India' },
  { id: 'kolkata', label: 'Kolkata, WB', teLabel: 'కోల్‌కతా, WB', lat: 22.5726, lon: 88.3639, elevation: 9, timeZone: 'Asia/Kolkata', tzOffsetMinutes: 330, region: 'India' },
  { id: 'new_york', label: 'New York, USA', teLabel: 'న్యూయార్క్, USA', lat: 40.7128, lon: -74.006, elevation: 10, timeZone: 'America/New_York', tzOffsetMinutes: -300, region: 'Global Diaspora' },
  { id: 'sanjose', label: 'San Jose (Bay Area), USA', teLabel: 'శాన్ జోస్, USA', lat: 37.3382, lon: -121.8863, elevation: 25, timeZone: 'America/Los_Angeles', tzOffsetMinutes: -480, region: 'Global Diaspora' },
  { id: 'london', label: 'London, UK', teLabel: 'లండన్, UK', lat: 51.5072, lon: -0.1276, elevation: 11, timeZone: 'Europe/London', tzOffsetMinutes: 0, region: 'Global Diaspora' },
  { id: 'singapore', label: 'Singapore', teLabel: 'సింగపూర్', lat: 1.3521, lon: 103.8198, elevation: 15, timeZone: 'Asia/Singapore', tzOffsetMinutes: 480, region: 'Global Diaspora' },
  { id: 'dubai', label: 'Dubai, UAE', teLabel: 'దుబాయ్, UAE', lat: 25.2048, lon: 55.2708, elevation: 5, timeZone: 'Asia/Dubai', tzOffsetMinutes: 240, region: 'Global Diaspora' },
  { id: 'sydney', label: 'Sydney, AU', teLabel: 'సిడ్నీ, AU', lat: -33.8688, lon: 151.2093, elevation: 19, timeZone: 'Australia/Sydney', tzOffsetMinutes: 600, region: 'Global Diaspora' },
];

const CALENDAR_SYSTEMS = [
  { id: 'amanta', label: 'Amanta (Telugu / South)', teLabel: 'అమాంత (తెలుగు సంప్రదాయం)' },
  { id: 'purnimanta', label: 'Purnimanta (North India)', teLabel: 'పూర్ణిమాంత (ఉత్తర భారత)' },
];

const PANCHANGAM_TRADITIONS = [
  { id: 'drik_lahiri', label: 'Drik Siddhanta (Lahiri)', teLabel: 'దృక్ సిద్ధాంతం (లహిరి చిత్రపక్ష)' },
  { id: 'drik_raman', label: 'Drik • Raman Ayanamsa', teLabel: 'దృక్ • బి.వి. రామన్ అయనాంశం' },
  { id: 'surya_siddhanta', label: 'Surya / Vakya Aligned', teLabel: 'సూర్య సిద్ధాంత / వాక్య గణితం' },
];

const SUNRISE_CONVENTIONS = [
  { id: 'upper_limb', label: 'Apparent Upper Limb (Drik Standard)', teLabel: 'సూర్య బింబ ఊర్ధ్వ అంచు (దృక్)', altitudeDeg: -0.8333 },
  { id: 'center_refraction', label: 'Solar Disk Center Apparent', teLabel: 'సూర్య బింబ మధ్యమం (సవక్రీభవన)', altitudeDeg: -0.5833 },
  { id: 'geometric_center', label: 'True Geometric Center (0°)', teLabel: 'సూర్య కేంద్రం (నిరాక్ష 0°)', altitudeDeg: 0 },
];

const DEFAULT_PANCHANGAM_OPTIONS = {
  cityId: 'hyderabad',
  calendarSystem: 'amanta',
  tradition: 'drik_lahiri',
  sunriseMode: 'upper_limb',
};

const dayCache = new Map();
const monthCellsCache = new Map();
const yearObservancesCache = new Map();
const lunarBracketCache = new Map();

const positiveMod = (value, modulus) => ((value % modulus) + modulus) % modulus;

const getDaysInMonth = (year, monthIndex) => new Date(year, monthIndex + 1, 0).getDate();

const clampDay = (year, monthIndex, day) => {
  const maxDay = getDaysInMonth(year, monthIndex);
  return Math.min(Math.max(1, day), maxDay);
};

const resolveLocation = (options = {}) => {
  const base =
    PANCHANGAM_LOCATIONS.find((c) => c.id === options.cityId) || PANCHANGAM_LOCATIONS[0];
  const lat = Number.isFinite(Number(options.lat)) ? Number(options.lat) : base.lat;
  const lon = Number.isFinite(Number(options.lon)) ? Number(options.lon) : base.lon;
  const elevation = Number.isFinite(Number(options.elevation))
    ? Number(options.elevation)
    : base.elevation;
  const timeZone = options.timeZone || base.timeZone;
  const tzOffsetMinutes = Number.isFinite(Number(options.tzOffsetMinutes))
    ? Number(options.tzOffsetMinutes)
    : base.tzOffsetMinutes;
  const label = options.locationName || base.label;
  const teLabel = options.locationTeName || base.teLabel || label;
  return { ...base, lat, lon, elevation, timeZone, tzOffsetMinutes, label, teLabel };
};

const resolveOptions = (options = {}) => {
  const location = resolveLocation(options);
  const calendarSystem = CALENDAR_SYSTEMS.some((s) => s.id === options.calendarSystem)
    ? options.calendarSystem
    : DEFAULT_PANCHANGAM_OPTIONS.calendarSystem;
  const tradition = PANCHANGAM_TRADITIONS.some((t) => t.id === options.tradition)
    ? options.tradition
    : DEFAULT_PANCHANGAM_OPTIONS.tradition;
  const sunriseMode = SUNRISE_CONVENTIONS.some((s) => s.id === options.sunriseMode)
    ? options.sunriseMode
    : DEFAULT_PANCHANGAM_OPTIONS.sunriseMode;
  return { location, calendarSystem, tradition, sunriseMode };
};

// Inspect wall clock in IANA timezone with pure UTC offset fallback if ICU tz unavailable
const formatterCache = new Map();
const getFormatter = (timeZone) => {
  if (!formatterCache.has(timeZone)) {
    formatterCache.set(
      timeZone,
      new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      })
    );
  }
  return formatterCache.get(timeZone);
};

const getZonedParts = (utcDate, timeZone, fallbackOffsetMinutes) => {
  try {
    const parts = getFormatter(timeZone).formatToParts(utcDate);
    const map = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = Number(p.value);
    }
    if (Number.isFinite(map.year) && Number.isFinite(map.month) && Number.isFinite(map.day)) {
      return {
        year: map.year,
        monthIndex: map.month - 1,
        day: map.day,
        hour: map.hour === 24 ? 0 : map.hour,
        minute: map.minute,
        second: map.second || 0,
      };
    }
  } catch {
    // Fallback below
  }
  const shifted = new Date(utcDate.getTime() + fallbackOffsetMinutes * 60000);
  return {
    year: shifted.getUTCFullYear(),
    monthIndex: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
  };
};

const zonedMidnightToUtc = (year, monthIndex, day, timeZone, fallbackOffsetMinutes) => {
  const targetUtcAsWall = Date.UTC(year, monthIndex, day, 0, 0, 0);
  let guess = new Date(targetUtcAsWall - fallbackOffsetMinutes * 60000);
  for (let i = 0; i < 2; i += 1) {
    const parts = getZonedParts(guess, timeZone, fallbackOffsetMinutes);
    const actualAsWall = Date.UTC(
      parts.year,
      parts.monthIndex,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    );
    const diffMs = targetUtcAsWall - actualAsWall;
    if (Math.abs(diffMs) < 1000) break;
    guess = new Date(guess.getTime() + diffMs);
  }
  return guess;
};

const formatDateTimeClock = (utcDate, timeZone, fallbackOffsetMinutes, baseYear, baseMonthIndex, baseDay) => {
  if (!utcDate) return '--:--';
  const rounded = new Date(Math.round(utcDate.getTime() / 60000) * 60000);
  const p = getZonedParts(rounded, timeZone, fallbackOffsetMinutes);
  const period = p.hour >= 12 ? 'PM' : 'AM';
  const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  const clock = `${String(h12).padStart(2, '0')}:${String(p.minute).padStart(2, '0')} ${period}`;

  if (baseYear !== undefined) {
    const baseNum = Date.UTC(baseYear, baseMonthIndex, baseDay);
    const evNum = Date.UTC(p.year, p.monthIndex, p.day);
    const dayDiff = Math.round((evNum - baseNum) / 86400000);
    if (dayDiff > 0) return `${clock} (+${dayDiff}d)`;
    if (dayDiff < 0) return `${clock} (${dayDiff}d)`;
  }
  return clock;
};

const formatClockRange = (startDate, endDate, tz, offsetMin, baseYear, baseMonthIndex, baseDay) =>
  `${formatDateTimeClock(startDate, tz, offsetMin, baseYear, baseMonthIndex, baseDay)} – ${formatDateTimeClock(endDate, tz, offsetMin, baseYear, baseMonthIndex, baseDay)}`;

const formatClockMinutes = (totalMinutes) => {
  const normalized = positiveMod(Math.round(totalMinutes), 1440);
  const hours24 = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
};

const getAyanamsaDeg = (utcDate, tradition = 'drik_lahiri') => {
  const T = Astronomy.MakeTime(utcDate).tt / 36525.0;
  if (tradition === 'drik_raman') {
    return 22.4167 + 1.396886 * T + 0.000307 * T * T;
  }
  if (tradition === 'surya_siddhanta') {
    return 23.852 + 1.397 * T + 0.000308 * T * T;
  }
  return 23.857083 + 1.396886 * T + 0.000307 * T * T;
};

const getSiderealSunLon = (utcDate, tradition) =>
  positiveMod(Astronomy.SunPosition(utcDate).elon - getAyanamsaDeg(utcDate, tradition), 360);

const getSiderealMoonLon = (utcDate, tradition) =>
  positiveMod(Astronomy.EclipticGeoMoon(utcDate).lon - getAyanamsaDeg(utcDate, tradition), 360);

const getElongationDeg = (utcDate) =>
  positiveMod(Astronomy.EclipticGeoMoon(utcDate).lon - Astronomy.SunPosition(utcDate).elon, 360);

const angularDelta = (val, target) => {
  let d = val - target;
  while (d <= -180) d += 360;
  while (d > 180) d -= 360;
  return d;
};

// Finds exact entry and exit Date when monotonic longitude fn crosses boundaries of segment at refDate
const findSegmentBounds = (fn, refDate, segDeg) => {
  const val = fn(refDate);
  const count = Math.round(360 / segDeg);
  const idx = Math.floor(val / segDeg) % count;
  const nextBoundary = (((idx + 1) * segDeg) % 360 + 360) % 360;
  const prevBoundary = ((idx * segDeg) % 360 + 360) % 360;

  let tHi = refDate.getTime();
  let guard = 0;
  while (angularDelta(fn(new Date(tHi)), nextBoundary) < 0 && guard < 40) {
    tHi += 3600000;
    guard += 1;
  }
  let tLo = tHi - 3600000;
  for (let i = 0; i < 18; i += 1) {
    const mid = (tLo + tHi) / 2;
    if (angularDelta(fn(new Date(mid)), nextBoundary) < 0) tLo = mid;
    else tHi = mid;
  }
  const endDate = new Date((tLo + tHi) / 2);

  let bHi = refDate.getTime();
  let bLo = bHi - 3600000;
  guard = 0;
  while (angularDelta(fn(new Date(bLo)), prevBoundary) > 0 && guard < 40) {
    bHi = bLo;
    bLo -= 3600000;
    guard += 1;
  }
  for (let i = 0; i < 18; i += 1) {
    const mid = (bLo + bHi) / 2;
    if (angularDelta(fn(new Date(mid)), prevBoundary) < 0) bLo = mid;
    else bHi = mid;
  }
  const startDate = new Date((bLo + bHi) / 2);

  return { idx, startDate, endDate };
};

const computeKaranaIndexFromHalfTithi = (halfTithi) => {
  if (halfTithi === 0) return 10; // Kimstughna
  if (halfTithi === 57) return 7; // Shakuni
  if (halfTithi === 58) return 8; // Chatushpada
  if (halfTithi === 59) return 9; // Naga
  return (halfTithi - 1) % 7;
};

const searchSunHorizon = (observer, direction, afterDate, sunriseMode) => {
  const preset = SUNRISE_CONVENTIONS.find((s) => s.id === sunriseMode) || SUNRISE_CONVENTIONS[0];
  try {
    const evt =
      preset.id === 'upper_limb'
        ? Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, direction, afterDate, 1.2)
        : Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, direction, afterDate, 1.2, preset.altitudeDeg);
    return evt ? evt.date : null;
  } catch {
    return null;
  }
};

const searchMoonHorizon = (observer, direction, afterDate) => {
  try {
    const evt = Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, direction, afterDate, 1.5);
    return evt ? evt.date : null;
  } catch {
    return null;
  }
};

const computeLunarMonthInfo = (sunriseDate, rawTithi, tradition) => {
  const targetMs = sunriseDate.getTime();
  const brackets = lunarBracketCache.get(tradition) || [];
  const cached = brackets.find((b) => targetMs >= b.prevMs && targetMs < b.nextMs);
  if (cached) {
    const purnimantaMasaIndex =
      !cached.isAdhikaMasa && rawTithi >= 15
        ? (cached.amantaMasaIndex + 1) % 12
        : cached.amantaMasaIndex;
    return {
      isAdhikaMasa: cached.isAdhikaMasa,
      amantaMasaIndex: cached.amantaMasaIndex,
      purnimantaMasaIndex,
      prevNewMoon: cached.prevNewMoon,
      nextNewMoon: cached.nextNewMoon,
    };
  }

  let cursor = new Date(targetMs - 32 * 86400000);
  let prevNm = null;
  for (let step = 0; step < 3; step += 1) {
    const nm = Astronomy.SearchMoonPhase(0, cursor, 35);
    if (!nm || nm.date.getTime() > targetMs) break;
    prevNm = nm;
    cursor = new Date(nm.date.getTime() + 12 * 3600000);
  }
  if (!prevNm) {
    prevNm = Astronomy.SearchMoonPhase(0, new Date(targetMs - 35 * 86400000), 40);
  }
  const nextNm = Astronomy.SearchMoonPhase(0, new Date(prevNm.date.getTime() + 12 * 3600000), 35);
  const rStart = Math.floor(getSiderealSunLon(prevNm.date, tradition) / 30);
  const rEnd = Math.floor(getSiderealSunLon(nextNm.date, tradition) / 30);
  const isAdhikaMasa = rStart === rEnd;
  const amantaMasaIndex = isAdhikaMasa ? (rEnd + 1) % 12 : rEnd;
  const purnimantaMasaIndex =
    !isAdhikaMasa && rawTithi >= 15 ? (amantaMasaIndex + 1) % 12 : amantaMasaIndex;

  const entry = {
    prevMs: prevNm.date.getTime(),
    nextMs: nextNm.date.getTime(),
    prevNewMoon: prevNm.date,
    nextNewMoon: nextNm.date,
    isAdhikaMasa,
    amantaMasaIndex,
  };
  const nextList = [...brackets.slice(-35), entry];
  lunarBracketCache.set(tradition, nextList);

  return {
    isAdhikaMasa,
    amantaMasaIndex,
    purnimantaMasaIndex,
    prevNewMoon: prevNm.date,
    nextNewMoon: nextNm.date,
  };
};

const computeNakGhatiWindow = (nakBounds, ghatiStart, tz, offsetMin, y, m, d) => {
  const durMs = nakBounds.endDate.getTime() - nakBounds.startDate.getTime();
  const start = new Date(nakBounds.startDate.getTime() + (ghatiStart / 60) * durMs);
  const end = new Date(nakBounds.startDate.getTime() + ((ghatiStart + 4) / 60) * durMs);
  return {
    start,
    end,
    formatted: formatClockRange(start, end, tz, offsetMin, y, m, d),
  };
};

const evaluateDynamicFestivals = ({
  sunriseDate,
  nextSunriseDate,
  amantaMasaIndex,
  isAdhikaMasa,
  paksha,
  tithiNumber,
  rawTithiAtSunrise,
  tithiAtSunset,
  tithiAtMoonrise,
  nextSunriseTithi,
  weekday,
  tradition,
}) => {
  const tags = [];
  const flags = {
    isEkadashi: false,
    isPournami: false,
    isAmavasya: false,
    isPradosham: false,
    isSankashtiChaturthi: false,
    isVinayakaChaturthi: false,
    isMasaShivaratri: false,
    isKalashtami: false,
    isSankranti: false,
  };

  // Detect Makara Sankranti (sidereal Sun crossing 270° during [sunrise .. nextSunrise])
  const sunLonStart = getSiderealSunLon(sunriseDate, tradition);
  const sunLonEnd = getSiderealSunLon(nextSunriseDate, tradition);
  const nextDayEnd = getSiderealSunLon(new Date(nextSunriseDate.getTime() + 86400000), tradition);

  if (sunLonStart < 270 && sunLonEnd >= 270) {
    flags.isSankranti = true;
    tags.push({ id: 'makara_sankranti', category: 'festival' });
  } else if (sunLonEnd < 270 && nextDayEnd >= 270) {
    tags.push({ id: 'bhogi', category: 'festival' });
  } else if (sunLonStart >= 270 && sunLonStart - (sunLonEnd - sunLonStart) < 270) {
    tags.push({ id: 'kanuma', category: 'festival' });
  }

  // Kshaya Tithi handling (e.g. Chaitra Shukla Pratipada starts after Amavasya sunrise & ends before next sunrise)
  if (
    rawTithiAtSunrise === 29 &&
    tithiAtSunset === 0 &&
    nextSunriseTithi >= 1 &&
    amantaMasaIndex === 11
  ) {
    const nextMasaInfo = computeLunarMonthInfo(nextSunriseDate, nextSunriseTithi, tradition);
    if (!nextMasaInfo.isAdhikaMasa && nextMasaInfo.amantaMasaIndex === 0) {
      tags.push({ id: 'ugadi', category: 'festival' });
    }
  }

  // Pradosham checks Trayodashi prevalent at Sunset (Pradosha Kala)
  if (tithiAtSunset === 12 || tithiAtSunset === 27) {
    flags.isPradosham = true;
    tags.push({
      id: weekday === 6 ? 'shani_pradosham' : weekday === 1 ? 'soma_pradosham' : 'pradosham',
      category: 'pradosham',
    });
  }

  const ekadashiAtSunrise = rawTithiAtSunrise === 10 || rawTithiAtSunrise === 25;
  const kshayaEkadashi =
    (tithiAtSunset === 10 && nextSunriseTithi !== 10 && rawTithiAtSunrise < 10) ||
    (tithiAtSunset === 25 && nextSunriseTithi !== 25 && rawTithiAtSunrise < 25);

  if (ekadashiAtSunrise || kshayaEkadashi) {
    flags.isEkadashi = true;
    if (!isAdhikaMasa && amantaMasaIndex === 3 && paksha === 'shukla') {
      tags.push({ id: 'toli_ekadashi', category: 'ekadashi' });
    } else if (!isAdhikaMasa && amantaMasaIndex === 7 && paksha === 'shukla') {
      tags.push({ id: 'ksheerabdhi_ekadashi', category: 'ekadashi' });
    } else if (!isAdhikaMasa && amantaMasaIndex === 8 && paksha === 'shukla') {
      tags.push({ id: 'vaikunta_ekadashi', category: 'ekadashi' });
    } else if (!isAdhikaMasa && amantaMasaIndex === 10 && paksha === 'shukla') {
      tags.push({ id: 'bhishma_ekadashi', category: 'ekadashi' });
    } else {
      tags.push({ id: 'ekadashi', category: 'ekadashi' });
    }
  }

  if (rawTithiAtSunrise === 14 || (tithiAtSunset === 14 && nextSunriseTithi !== 14)) {
    flags.isPournami = true;
  }
  if (rawTithiAtSunrise === 29 || (tithiAtSunset === 29 && nextSunriseTithi !== 29)) {
    flags.isAmavasya = true;
  }
  if (tithiAtMoonrise === 18) {
    flags.isSankashtiChaturthi = true;
    tags.push({ id: 'sankashti_chaturthi', category: 'sankashti' });
  } else if (rawTithiAtSunrise === 3) {
    flags.isVinayakaChaturthi = true;
  }
  if (rawTithiAtSunrise === 28 && !isAdhikaMasa) {
    flags.isMasaShivaratri = true;
    if (amantaMasaIndex === 10) {
      tags.push({ id: 'maha_shivaratri', category: 'festival' });
    } else {
      tags.push({ id: 'masa_shivaratri', category: 'observance' });
    }
  }
  if (rawTithiAtSunrise === 22) {
    flags.isKalashtami = true;
    tags.push({
      id: !isAdhikaMasa && amantaMasaIndex === 7 ? 'kalabhairava_jayanti' : 'kalashtami',
      category: 'observance',
    });
  }

  // Named Telugu / Hindu lunar festivals (excluding Adhika Masa for major Nija festivals)
  if (!isAdhikaMasa) {
    const key = `${amantaMasaIndex}:${paksha}:${tithiNumber}`;
    const FIXED_LUNAR_FESTIVALS = {
      '0:shukla:1': { id: 'ugadi', category: 'festival' },
      '0:shukla:9': { id: 'sri_rama_navami', category: 'festival' },
      '0:shukla:15': { id: 'hanuman_jayanti', category: 'festival' },
      '1:shukla:3': { id: 'akshaya_tritiya', category: 'festival' },
      '1:shukla:14': { id: 'narasimha_jayanti', category: 'festival' },
      '1:shukla:15': { id: 'buddha_purnima', category: 'pournami' },
      '1:krishna:10': { id: 'telugu_hanuman_jayanti', category: 'festival' },
      '3:shukla:15': { id: 'guru_purnima', category: 'pournami' },
      '4:shukla:5': { id: 'nagula_panchami', category: 'festival' },
      '4:shukla:15': { id: 'shravana_pournami', category: 'pournami' },
      '4:krishna:8': { id: 'krishna_janmashtami', category: 'festival' },
      '5:shukla:4': { id: 'vinayaka_chavithi', category: 'festival' },
      '5:shukla:14': { id: 'ananta_chaturdashi', category: 'festival' },
      '5:krishna:15': { id: 'mahalaya_amavasya', category: 'amavasya' },
      '6:shukla:1': { id: 'sharad_navaratri', category: 'festival' },
      '6:shukla:8': { id: 'durgashtami', category: 'festival' },
      '6:shukla:10': { id: 'vijayadashami', category: 'festival' },
      '6:shukla:15': { id: 'sharad_purnima', category: 'pournami' },
      '6:krishna:3': { id: 'atla_taddi', category: 'festival' },
      '6:krishna:13': { id: 'dhanteras', category: 'festival' },
      '6:krishna:14': { id: 'naraka_chaturdashi', category: 'festival' },
      '6:krishna:15': { id: 'deepavali', category: 'amavasya' },
      '7:shukla:1': { id: 'bali_pratipada', category: 'festival' },
      '7:shukla:2': { id: 'bhagini_hastha_bhojanam', category: 'festival' },
      '7:shukla:4': { id: 'nagula_chavithi', category: 'festival' },
      '7:shukla:15': { id: 'karthika_pournami', category: 'pournami' },
      '8:shukla:6': { id: 'subrahmanya_shashti', category: 'festival' },
      '10:shukla:5': { id: 'vasant_panchami', category: 'festival' },
      '10:shukla:7': { id: 'ratha_saptami', category: 'festival' },
      '10:shukla:15': { id: 'magha_pournami', category: 'pournami' },
      '11:shukla:15': { id: 'holi_pournami', category: 'pournami' },
    };
    if (FIXED_LUNAR_FESTIVALS[key]) {
      tags.push(FIXED_LUNAR_FESTIVALS[key]);
    }
    if (amantaMasaIndex === 4 && paksha === 'shukla' && weekday === 5 && tithiNumber >= 8 && tithiNumber <= 15) {
      const nextFridayRawTithi = Math.floor(
        getElongationDeg(new Date(sunriseDate.getTime() + 7 * 86400000)) / 12
      );
      if (nextFridayRawTithi > 14 || nextFridayRawTithi < rawTithiAtSunrise) {
        tags.push({ id: 'varalakshmi_vratam', category: 'festival' });
      }
    }
  }

  if (flags.isPournami && !tags.some((t) => t.category === 'pournami')) {
    tags.push({ id: 'pournami', category: 'pournami' });
  }
  if (flags.isAmavasya && !tags.some((t) => t.category === 'amavasya')) {
    tags.push({ id: 'amavasya', category: 'amavasya' });
  }

  let sacredType = null;
  if (flags.isPournami) sacredType = 'pournami';
  else if (flags.isAmavasya) sacredType = 'amavasya';
  else if (flags.isEkadashi) sacredType = 'ekadashi';
  else if (flags.isPradosham) sacredType = 'pradosham';
  else if (flags.isSankashtiChaturthi) sacredType = 'sankashti';
  else if (flags.isVinayakaChaturthi) sacredType = 'chaturthi';
  else if (flags.isMasaShivaratri) sacredType = 'masashivaratri';
  else if (flags.isKalashtami) sacredType = 'ashtami';

  return { sacredType, observanceFlags: flags, festivals: tags };
};

/**
 * Computes full location-aware, timezone-aware, astronomically validated Daily Panchangam
 * for Gregorian date `(year, monthIndex 0..11, day 1..31)`.
 */
const getDailyPanchangamDetails = (year, monthIndex, day, options = {}) => {
  const safeDay = clampDay(year, monthIndex, day);
  const { location, calendarSystem, tradition, sunriseMode } = resolveOptions(options);
  const cacheKey = `${year}-${monthIndex}-${safeDay}|${location.lat.toFixed(4)},${location.lon.toFixed(4)}|${location.timeZone}|${location.tzOffsetMinutes}|${calendarSystem}|${tradition}|${sunriseMode}`;

  if (dayCache.has(cacheKey)) {
    return dayCache.get(cacheKey);
  }

  const dateObj = new Date(year, monthIndex, safeDay);
  const weekday = dateObj.getDay();
  const daysInMonth = getDaysInMonth(year, monthIndex);
  const observer = new Astronomy.Observer(location.lat, location.lon, location.elevation);
  const tz = location.timeZone;
  const tzOff = location.tzOffsetMinutes;

  const midnightUtc = zonedMidnightToUtc(year, monthIndex, safeDay, tz, tzOff);
  const sunriseDate =
    searchSunHorizon(observer, +1, midnightUtc, sunriseMode) ||
    new Date(midnightUtc.getTime() + 6 * 3600000);
  const sunsetDate =
    searchSunHorizon(observer, -1, sunriseDate, sunriseMode) ||
    new Date(sunriseDate.getTime() + 12 * 3600000);
  const nextSunriseDate =
    searchSunHorizon(observer, +1, sunsetDate, sunriseMode) ||
    new Date(sunriseDate.getTime() + 24 * 3600000);

  const moonriseDate = searchMoonHorizon(observer, +1, midnightUtc);
  const moonsetDate = searchMoonHorizon(observer, -1, midnightUtc);

  const daySpanMs = Math.max(60000, sunsetDate.getTime() - sunriseDate.getTime());
  const slotMs = daySpanMs / 8;
  const muhurtaMs = daySpanMs / 15;

  const rahuStart = new Date(sunriseDate.getTime() + RAHU_SLOTS[weekday] * slotMs);
  const rahuEnd = new Date(rahuStart.getTime() + slotMs);
  const yamaStart = new Date(sunriseDate.getTime() + YAMA_SLOTS[weekday] * slotMs);
  const yamaEnd = new Date(yamaStart.getTime() + slotMs);
  const gulikaStart = new Date(sunriseDate.getTime() + GULIKA_SLOTS[weekday] * slotMs);
  const gulikaEnd = new Date(gulikaStart.getTime() + slotMs);

  const brahmaStart = new Date(sunriseDate.getTime() - 96 * 60000);
  const brahmaEnd = new Date(sunriseDate.getTime() - 48 * 60000);
  const abhijitStart = new Date(sunriseDate.getTime() + 7 * muhurtaMs);
  const abhijitEnd = new Date(sunriseDate.getTime() + 8 * muhurtaMs);
  const godhuliStart = new Date(sunsetDate.getTime() - 24 * 60000);
  const godhuliEnd = new Date(sunsetDate.getTime() + 24 * 60000);

  const durSlots = DURMUHURTAM_SLOTS[weekday] || [7];
  const durmuhurtamWindows = [];
  if (weekday === 6) {
    const ds = sunriseDate;
    const de = new Date(sunriseDate.getTime() + 2 * muhurtaMs);
    durmuhurtamWindows.push({
      start: ds,
      end: de,
      formatted: formatClockRange(ds, de, tz, tzOff, year, monthIndex, safeDay),
    });
  } else {
    for (const sIdx of durSlots) {
      const ds = new Date(sunriseDate.getTime() + sIdx * muhurtaMs);
      const de = new Date(sunriseDate.getTime() + (sIdx + 1) * muhurtaMs);
      durmuhurtamWindows.push({
        start: ds,
        end: de,
        formatted: formatClockRange(ds, de, tz, tzOff, year, monthIndex, safeDay),
      });
    }
    if (weekday === 2) {
      const nightSpanMs = Math.max(60000, nextSunriseDate.getTime() - sunsetDate.getTime());
      const nightMuhurtaMs = nightSpanMs / 15;
      const ns = new Date(sunsetDate.getTime() + 6 * nightMuhurtaMs);
      const ne = new Date(sunsetDate.getTime() + 7 * nightMuhurtaMs);
      durmuhurtamWindows.push({
        start: ns,
        end: ne,
        formatted: formatClockRange(ns, ne, tz, tzOff, year, monthIndex, safeDay),
      });
    }
  }

  // Astronomical angular calculations
  const tithiAtSunrise = findSegmentBounds(getElongationDeg, sunriseDate, 12);
  const rawTithi = tithiAtSunrise.idx;
  const paksha = rawTithi < 15 ? 'shukla' : 'krishna';
  const tithiIndex = rawTithi < 15 ? rawTithi : rawTithi - 15;
  const tithiEndBeforeNextSunrise = tithiAtSunrise.endDate.getTime() < nextSunriseDate.getTime();
  const nextRawTithi = (rawTithi + 1) % 30;
  const nextTithiIndex = nextRawTithi < 15 ? nextRawTithi : nextRawTithi - 15;
  const nextPaksha = nextRawTithi < 15 ? 'shukla' : 'krishna';

  const tithiAtSunset = Math.floor(getElongationDeg(sunsetDate) / 12);

  const sidMoonFn = (d) => getSiderealMoonLon(d, tradition);
  const sidSunFn = (d) => getSiderealSunLon(d, tradition);
  const yogaSumFn = (d) => positiveMod(sidMoonFn(d) + sidSunFn(d), 360);

  const nak1 = findSegmentBounds(sidMoonFn, sunriseDate, 360 / 27);
  const nak2 =
    nak1.endDate.getTime() < nextSunriseDate.getTime()
      ? findSegmentBounds(sidMoonFn, new Date(nak1.endDate.getTime() + 60000), 360 / 27)
      : null;

  const moonDegAtSunrise = sidMoonFn(sunriseDate);
  const nakshatraPada = Math.floor((positiveMod(moonDegAtSunrise, 360 / 27) / (360 / 27)) * 4) + 1;

  const yoga1 = findSegmentBounds(yogaSumFn, sunriseDate, 360 / 27);
  const karana1 = findSegmentBounds(getElongationDeg, sunriseDate, 6);
  const karanaIndex = computeKaranaIndexFromHalfTithi(karana1.idx);
  const nextKaranaIndex = computeKaranaIndexFromHalfTithi((karana1.idx + 1) % 60);

  // Collect Varjyam and Amrutha Kalam falling within the Hindu Udaya day [sunrise .. nextSunrise]
  const udayaStartMs = sunriseDate.getTime();
  const udayaEndMs = nextSunriseDate.getTime();
  const varjyamWindows = [];
  const amritKalamWindows = [];
  for (const nak of [nak1, nak2].filter(Boolean)) {
    const vGhati = VARJYAM_START_GHATIS[nak.idx];
    const vWin = computeNakGhatiWindow(nak, vGhati, tz, tzOff, year, monthIndex, safeDay);
    if (vWin.end.getTime() > udayaStartMs && vWin.start.getTime() < udayaEndMs) {
      varjyamWindows.push(vWin);
    }
    const aGhati = (vGhati + 24) % 60;
    const aWin = computeNakGhatiWindow(nak, aGhati, tz, tzOff, year, monthIndex, safeDay);
    if (aWin.end.getTime() > udayaStartMs && aWin.start.getTime() < udayaEndMs) {
      amritKalamWindows.push(aWin);
    }
  }

  // Lunar month (Amanta & Purnimanta), Samvatsaram, Ritu & Ayana
  const monthInfo = computeLunarMonthInfo(sunriseDate, rawTithi, tradition);
  const hinduMonthIndex =
    calendarSystem === 'purnimanta'
      ? monthInfo.purnimantaMasaIndex
      : monthInfo.amantaMasaIndex;

  // Shaka year transitions on Chaitra Shukla Pratipada (amantaMasaIndex === 0)
  const isBeforeChaitra = monthIndex < 4 && monthInfo.amantaMasaIndex >= 9;
  const shakaYear = isBeforeChaitra ? year - 79 : year - 78;
  const vikramYear = isBeforeChaitra ? year + 56 : year + 57;
  const samvatsaramIndex = positiveMod(shakaYear + 11, 60);

  const rituIndex = Math.floor(monthInfo.amantaMasaIndex / 2) % 6;
  const sunSiderealLon = sidSunFn(sunriseDate);
  // Uttarayana when sidereal Sun is in Makara..Mithuna [270..360) or [0..90)
  const ayana = sunSiderealLon >= 270 || sunSiderealLon < 90 ? 'uttarayana' : 'dakshinayana';

  const moonIllumination = Math.round(((1 - Math.cos((getElongationDeg(sunriseDate) * Math.PI) / 180)) / 2) * 100);

  const moonriseForSankashti = searchMoonHorizon(observer, +1, sunriseDate);
  const tithiAtMoonrise = moonriseForSankashti
    ? Math.floor(getElongationDeg(moonriseForSankashti) / 12)
    : tithiAtSunset;
  const nextSunriseTithi = Math.floor(getElongationDeg(nextSunriseDate) / 12);

  const festivalMeta = evaluateDynamicFestivals({
    sunriseDate,
    nextSunriseDate,
    amantaMasaIndex: monthInfo.amantaMasaIndex,
    isAdhikaMasa: monthInfo.isAdhikaMasa,
    paksha,
    tithiNumber: tithiIndex + 1,
    rawTithiAtSunrise: rawTithi,
    tithiAtSunset,
    tithiAtMoonrise,
    nextSunriseTithi,
    weekday,
    tradition,
  });

  const tradObj = PANCHANGAM_TRADITIONS.find((t) => t.id === tradition) || PANCHANGAM_TRADITIONS[0];
  const sysObj = CALENDAR_SYSTEMS.find((s) => s.id === calendarSystem) || CALENDAR_SYSTEMS[0];
  const sunObj = SUNRISE_CONVENTIONS.find((s) => s.id === sunriseMode) || SUNRISE_CONVENTIONS[0];

  const result = {
    year,
    monthIndex,
    day: safeDay,
    daysInMonth,
    weekday,
    samvatsaramIndex,
    shakaYear,
    vikramYear,
    hinduMonthIndex,
    amantaMasaIndex: monthInfo.amantaMasaIndex,
    purnimantaMasaIndex: monthInfo.purnimantaMasaIndex,
    isAdhikaMasa: monthInfo.isAdhikaMasa,
    rituIndex,
    ayana,
    paksha,
    rawTithi,
    tithiIndex,
    tithiNumber: tithiIndex + 1,
    tithiStartClock: formatDateTimeClock(tithiAtSunrise.startDate, tz, tzOff, year, monthIndex, safeDay),
    tithiEndClock: formatDateTimeClock(tithiAtSunrise.endDate, tz, tzOff, year, monthIndex, safeDay),
    nextTithiIndex: tithiEndBeforeNextSunrise ? nextTithiIndex : null,
    nextPaksha: tithiEndBeforeNextSunrise ? nextPaksha : null,
    nakshatraIndex: nak1.idx,
    nakshatraPada,
    nakshatraStartClock: formatDateTimeClock(nak1.startDate, tz, tzOff, year, monthIndex, safeDay),
    nakshatraEndClock: formatDateTimeClock(nak1.endDate, tz, tzOff, year, monthIndex, safeDay),
    nextNakshatraIndex: nak2 ? nak2.idx : null,
    yogaIndex: yoga1.idx,
    yogaEndClock: formatDateTimeClock(yoga1.endDate, tz, tzOff, year, monthIndex, safeDay),
    nextYogaIndex: yoga1.endDate.getTime() < udayaEndMs ? (yoga1.idx + 1) % 27 : null,
    karanaIndex,
    karanaEndClock: formatDateTimeClock(karana1.endDate, tz, tzOff, year, monthIndex, safeDay),
    nextKaranaIndex: karana1.endDate.getTime() < udayaEndMs ? nextKaranaIndex : null,
    moonIllumination,
    sacredType: festivalMeta.sacredType,
    observanceFlags: festivalMeta.observanceFlags,
    festivals: festivalMeta.festivals,
    sunrise: formatDateTimeClock(sunriseDate, tz, tzOff),
    sunset: formatDateTimeClock(sunsetDate, tz, tzOff),
    moonrise: formatDateTimeClock(moonriseDate, tz, tzOff, year, monthIndex, safeDay),
    moonset: formatDateTimeClock(moonsetDate, tz, tzOff, year, monthIndex, safeDay),
    dayDurationMinutes: Math.round(daySpanMs / 60000),
    brahmaMuhurtham: formatClockRange(brahmaStart, brahmaEnd, tz, tzOff, year, monthIndex, safeDay),
    abhijitMuhurtham: formatClockRange(abhijitStart, abhijitEnd, tz, tzOff, year, monthIndex, safeDay),
    abhijitAvoidNote: weekday === 3,
    godhuliMuhurtham: formatClockRange(godhuliStart, godhuliEnd, tz, tzOff, year, monthIndex, safeDay),
    amritKalam:
      amritKalamWindows.length > 0
        ? amritKalamWindows.map((w) => w.formatted).join(' • ')
        : formatClockRange(
            new Date(sunriseDate.getTime() + 90 * 60000),
            new Date(sunriseDate.getTime() + 186 * 60000),
            tz,
            tzOff,
            year,
            monthIndex,
            safeDay
          ),
    amritKalamWindows: amritKalamWindows.map((w) => w.formatted),
    rahuKalam: formatClockRange(rahuStart, rahuEnd, tz, tzOff, year, monthIndex, safeDay),
    yamagandam: formatClockRange(yamaStart, yamaEnd, tz, tzOff, year, monthIndex, safeDay),
    gulikaiKalam: formatClockRange(gulikaStart, gulikaEnd, tz, tzOff, year, monthIndex, safeDay),
    durmuhurtam: durmuhurtamWindows.map((w) => w.formatted).join(' • '),
    durmuhurtamWindows: durmuhurtamWindows.map((w) => w.formatted),
    varjyam: varjyamWindows.length > 0 ? varjyamWindows.map((w) => w.formatted).join(' • ') : '',
    varjyamWindows: varjyamWindows.map((w) => w.formatted),
    location: {
      cityId: location.id,
      label: location.label,
      teLabel: location.teLabel,
      lat: location.lat,
      lon: location.lon,
      elevation: location.elevation,
      timeZone: tz,
      tzOffsetMinutes: tzOff,
    },
    calendarSystem,
    tradition,
    sunriseMode,
    ayanamsaDegrees: Number(getAyanamsaDeg(sunriseDate, tradition).toFixed(4)),
    sourceAttribution: {
      ephemeris: 'VSOP87 / NOVAS via Astronomy Engine v2.1',
      traditionLabel: tradObj.label,
      calendarSystemLabel: sysObj.label,
      sunriseConventionLabel: sunObj.label,
      tables: 'Muhurta Chintamani (Varjyam / Amrutha Ghati) & Drik Panchanga conventions',
    },
  };

  if (dayCache.size > 900) {
    dayCache.clear();
  }
  dayCache.set(cacheKey, result);
  return result;
};

const getDayObservanceSummary = (year, monthIndex, day, options = {}) => {
  const safeDay = clampDay(year, monthIndex, day);
  const { location, calendarSystem, tradition, sunriseMode } = resolveOptions(options);
  const cacheKey = `${year}-${monthIndex}-${safeDay}|${location.lat.toFixed(4)},${location.lon.toFixed(4)}|${location.timeZone}|${location.tzOffsetMinutes}|${calendarSystem}|${tradition}|${sunriseMode}`;

  if (dayCache.has(cacheKey)) {
    const cached = dayCache.get(cacheKey);
    return {
      day: cached.day,
      weekday: cached.weekday,
      paksha: cached.paksha,
      tithiNumber: cached.tithiNumber,
      tithiIndex: cached.tithiIndex,
      rawTithi: cached.rawTithi,
      sacredType: cached.sacredType,
      hinduMonthIndex: cached.hinduMonthIndex,
      isAdhikaMasa: cached.isAdhikaMasa,
      festivals: cached.festivals,
      observanceFlags: cached.observanceFlags,
    };
  }

  const weekday = new Date(year, monthIndex, safeDay).getDay();
  const observer = new Astronomy.Observer(location.lat, location.lon, location.elevation);
  const midnightUtc = zonedMidnightToUtc(
    year,
    monthIndex,
    safeDay,
    location.timeZone,
    location.tzOffsetMinutes
  );
  const sunriseDate =
    searchSunHorizon(observer, +1, midnightUtc, sunriseMode) ||
    new Date(midnightUtc.getTime() + 6 * 3600000);
  const sunsetDate =
    searchSunHorizon(observer, -1, sunriseDate, sunriseMode) ||
    new Date(sunriseDate.getTime() + 12 * 3600000);
  const nextSunriseDate =
    searchSunHorizon(observer, +1, sunsetDate, sunriseMode) ||
    new Date(sunriseDate.getTime() + 24 * 3600000);

  const rawTithi = Math.floor(getElongationDeg(sunriseDate) / 12);
  const paksha = rawTithi < 15 ? 'shukla' : 'krishna';
  const tithiIndex = rawTithi < 15 ? rawTithi : rawTithi - 15;
  const tithiAtSunset = Math.floor(getElongationDeg(sunsetDate) / 12);
  const nextSunriseTithi = Math.floor(getElongationDeg(nextSunriseDate) / 12);

  const needsMoonriseSankashti =
    (rawTithi >= 17 && rawTithi <= 19) || (tithiAtSunset >= 17 && tithiAtSunset <= 19);
  const moonriseForSankashti = needsMoonriseSankashti
    ? searchMoonHorizon(observer, +1, sunriseDate)
    : null;
  const tithiAtMoonrise = moonriseForSankashti
    ? Math.floor(getElongationDeg(moonriseForSankashti) / 12)
    : tithiAtSunset;

  const monthInfo = computeLunarMonthInfo(sunriseDate, rawTithi, tradition);
  const hinduMonthIndex =
    calendarSystem === 'purnimanta'
      ? monthInfo.purnimantaMasaIndex
      : monthInfo.amantaMasaIndex;

  const festivalMeta = evaluateDynamicFestivals({
    sunriseDate,
    nextSunriseDate,
    amantaMasaIndex: monthInfo.amantaMasaIndex,
    isAdhikaMasa: monthInfo.isAdhikaMasa,
    paksha,
    tithiNumber: tithiIndex + 1,
    rawTithiAtSunrise: rawTithi,
    tithiAtSunset,
    tithiAtMoonrise,
    nextSunriseTithi,
    weekday,
    tradition,
  });

  return {
    day: safeDay,
    weekday,
    paksha,
    tithiNumber: tithiIndex + 1,
    tithiIndex,
    rawTithi,
    sacredType: festivalMeta.sacredType,
    hinduMonthIndex,
    isAdhikaMasa: monthInfo.isAdhikaMasa,
    observanceFlags: festivalMeta.observanceFlags,
    festivals: festivalMeta.festivals,
  };
};

/**
 * Builds calendar grid cells (leading blanks + daily summaries + trailing blanks) for `(year, monthIndex)`.
 */
const buildMonthCalendarCells = (year, monthIndex, options = {}) => {
  const { location, calendarSystem, tradition, sunriseMode } = resolveOptions(options);
  const mKey = `${year}-${monthIndex}|${location.id}|${location.timeZone}|${calendarSystem}|${tradition}|${sunriseMode}`;
  if (monthCellsCache.has(mKey)) {
    return monthCellsCache.get(mKey);
  }

  const daysInMonth = getDaysInMonth(year, monthIndex);
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const leadingEmpty = Array.from({ length: firstWeekday }, (_, idx) => ({
    key: `empty-start-${idx}`,
    isEmpty: true,
  }));

  const days = Array.from({ length: daysInMonth }, (_, idx) => {
    const dayNum = idx + 1;
    const summary = getDayObservanceSummary(year, monthIndex, dayNum, options);
    return {
      key: `day-${year}-${monthIndex}-${dayNum}`,
      isEmpty: false,
      ...summary,
    };
  });

  const totalCells = leadingEmpty.length + days.length;
  const trailingCount = (7 - (totalCells % 7)) % 7;
  const trailingEmpty = Array.from({ length: trailingCount }, (_, idx) => ({
    key: `empty-end-${idx}`,
    isEmpty: true,
  }));

  const grid = [...leadingEmpty, ...days, ...trailingEmpty];
  if (monthCellsCache.size > 64) {
    monthCellsCache.clear();
  }
  monthCellsCache.set(mKey, grid);
  return grid;
};

const getMonthlyPanchangam = (year, monthIndex, options = {}) => {
  const daysInMonth = getDaysInMonth(year, monthIndex);
  const days = [];
  const observances = [];

  for (let d = 1; d <= daysInMonth; d += 1) {
    const details = getDailyPanchangamDetails(year, monthIndex, d, options);
    days.push(details);
    if (details.sacredType || (details.festivals && details.festivals.length > 0)) {
      observances.push({
        day: d,
        weekday: details.weekday,
        paksha: details.paksha,
        tithiIndex: details.tithiIndex,
        hinduMonthIndex: details.hinduMonthIndex,
        isAdhikaMasa: details.isAdhikaMasa,
        sacredType: details.sacredType,
        observanceFlags: details.observanceFlags,
        festivals: details.festivals,
      });
    }
  }

  return {
    year,
    monthIndex,
    days,
    observances,
  };
};

const getYearlyObservances = (year, options = {}) => {
  const { location, calendarSystem, tradition, sunriseMode } = resolveOptions(options);
  const yKey = `${year}|${location.lat.toFixed(4)},${location.lon.toFixed(4)}|${location.timeZone}|${location.tzOffsetMinutes}|${calendarSystem}|${tradition}|${sunriseMode}`;
  if (yearObservancesCache.has(yKey)) {
    return yearObservancesCache.get(yKey);
  }

  const observances = [];
  for (let m = 0; m < 12; m += 1) {
    const daysInMonth = getDaysInMonth(year, m);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const summary = getDayObservanceSummary(year, m, d, options);
      if (summary.sacredType || (summary.festivals && summary.festivals.length > 0)) {
        observances.push({
          ...summary,
          year,
          monthIndex: m,
        });
      }
    }
  }

  if (yearObservancesCache.size > 16) {
    yearObservancesCache.clear();
  }
  yearObservancesCache.set(yKey, observances);
  return observances;
};

module.exports = {
  CALENDAR_MIN_YEAR,
  CALENDAR_MAX_YEAR,
  PANCHANGAM_LOCATIONS,
  CALENDAR_SYSTEMS,
  PANCHANGAM_TRADITIONS,
  SUNRISE_CONVENTIONS,
  DEFAULT_PANCHANGAM_OPTIONS,
  getDaysInMonth,
  clampDay,
  formatClockMinutes,
  getDailyPanchangamDetails,
  buildMonthCalendarCells,
  getMonthlyPanchangam,
  getYearlyObservances,
};
