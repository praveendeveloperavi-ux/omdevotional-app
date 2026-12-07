const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

// Configure test environment before importing app modules
process.env.PORT = '0';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/om_video_test';
process.env.JWT_SECRET = 'test_jwt_secret_for_om_video_integration_tests_32chars';
process.env.OTP_EXPIRY_MINUTES = '5';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '1';
process.env.OTP_MAX_ATTEMPTS = '3';
process.env.OTP_MAX_RESENDS_PER_WINDOW = '2';
process.env.NODE_ENV = 'development';

const app = require('../src/app');
const connectDatabase = require('../src/config/database');
const { User } = require('../src/models/User');
const OtpRecord = require('../src/models/OtpRecord');
const { SacredEntry } = require('../src/models/SacredEntry');
const SacredLibraryState = require('../src/models/SacredLibraryState');
const PanchangamPreferences = require('../src/models/PanchangamPreferences');
const otpService = require('../src/services/otpService');

let server;
let baseUrl;

const request = async (path, options = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json();
  return { status: response.status, data };
};

test.before(async () => {
  await connectDatabase();
  await User.deleteMany({});
  await OtpRecord.deleteMany({});

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

test.after(async () => {
  otpService.setSmsProvider(null);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('health endpoint returns ok', async () => {
  const res = await request('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.success, true);
});

test('rejects invalid Indian mobile numbers', async () => {
  const res = await request('/api/auth/send-otp', {
    method: 'POST',
    body: { phone: '1234567890', countryCode: '+91' },
  });
  assert.equal(res.status, 400);
  assert.equal(res.data.success, false);
  assert.equal(res.data.code, 'INVALID_INDIAN_PHONE');
});

test('full auth flow: send-otp (dev mock), verify-otp, /me, and logout token revocation', async () => {
  await User.deleteMany({});
  await OtpRecord.deleteMany({});

  // 1. Send OTP in development mode
  const sendRes = await request('/api/auth/send-otp', {
    method: 'POST',
    body: { phone: '9876543210', countryCode: '+91' },
  });
  assert.equal(sendRes.status, 200);
  assert.equal(sendRes.data.success, true);
  assert.equal(sendRes.data.message, 'OTP sent successfully');
  assert.equal(sendRes.data.otp, undefined);

  // Verify OTP is never stored as plain text in MongoDB
  const storedOtp = await OtpRecord.findOne({ phone: '9876543210', countryCode: '+91' });
  assert.ok(storedOtp);
  assert.notEqual(storedOtp.otpHash, '123456');
  assert.equal(storedOtp.otpHash.length, 64);

  // 2. Verify OTP
  const verifyRes = await request('/api/auth/verify-otp', {
    method: 'POST',
    body: {
      phone: '9876543210',
      countryCode: '+91',
      otp: '123456',
      preferredLanguage: 'te',
    },
  });
  assert.equal(verifyRes.status, 200);
  assert.equal(verifyRes.data.success, true);
  assert.ok(verifyRes.data.token);
  assert.equal(verifyRes.data.user.phone, '9876543210');
  assert.equal(verifyRes.data.user.role, 'User');
  assert.equal(verifyRes.data.user.preferredLanguage, 'te');
  assert.equal(verifyRes.data.user.isVerified, true);

  const token = verifyRes.data.token;

  // 3. Get current user via JWT
  const meRes = await request('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.data.user.phone, '9876543210');

  // 4. Logout invalidates token
  const logoutRes = await request('/api/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(logoutRes.status, 200);
  assert.equal(logoutRes.data.success, true);

  const meAfterLogout = await request('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(meAfterLogout.status, 401);
  assert.equal(meAfterLogout.data.code, 'TOKEN_REVOKED');
});

test('supports international country codes and enforces protected route auth', async () => {
  await User.deleteMany({});
  await OtpRecord.deleteMany({});

  const unauthMe = await request('/api/auth/me');
  assert.equal(unauthMe.status, 401);
  assert.equal(unauthMe.data.code, 'UNAUTHORIZED');

  const sendIntl = await request('/api/auth/send-otp', {
    method: 'POST',
    body: { phone: '4155552671', countryCode: '+1' },
  });
  assert.equal(sendIntl.status, 200);

  const verifyIntl = await request('/api/auth/verify-otp', {
    method: 'POST',
    body: {
      phone: '4155552671',
      countryCode: '+1',
      otp: '123456',
      preferredLanguage: 'en',
    },
  });
  assert.equal(verifyIntl.status, 200);
  assert.equal(verifyIntl.data.user.countryCode, '+1');
  assert.equal(verifyIntl.data.user.preferredLanguage, 'en');

  // Verify regional language persistence (e.g. Hindi)
  await request('/api/auth/send-otp', {
    method: 'POST',
    body: { phone: '9876500099', countryCode: '+91' },
  });
  const verifyHindi = await request('/api/auth/verify-otp', {
    method: 'POST',
    body: {
      phone: '9876500099',
      countryCode: '+91',
      otp: '123456',
      preferredLanguage: 'hi',
    },
  });
  assert.equal(verifyHindi.status, 200);
  assert.equal(verifyHindi.data.user.preferredLanguage, 'hi');
});

test('prevents brute-force OTP verification attempts and handles expired OTP', async () => {
  await OtpRecord.deleteMany({});

  process.env.NODE_ENV = 'production';
  let capturedOtp = '';
  otpService.setSmsProvider(async ({ otp }) => {
    capturedOtp = otp;
  });

  const sendRes = await request('/api/auth/send-otp', {
    method: 'POST',
    body: { phone: '9876500001', countryCode: '+91' },
  });
  assert.equal(sendRes.status, 200);
  assert.match(capturedOtp, /^\d{6}$/);

  // 2 wrong attempts -> 400 INVALID_OTP
  for (let i = 0; i < 2; i += 1) {
    const wrongRes = await request('/api/auth/verify-otp', {
      method: 'POST',
      body: { phone: '9876500001', countryCode: '+91', otp: '000000' },
    });
    assert.equal(wrongRes.status, 400);
    assert.equal(wrongRes.data.code, 'INVALID_OTP');
  }

  // 3rd wrong attempt -> locks account OTP verification (429)
  const lockRes = await request('/api/auth/verify-otp', {
    method: 'POST',
    body: { phone: '9876500001', countryCode: '+91', otp: '000000' },
  });
  assert.equal(lockRes.status, 429);
  assert.equal(lockRes.data.code, 'MAX_ATTEMPTS_EXCEEDED');

  // Even correct OTP is now rejected while locked
  const lockedAttempt = await request('/api/auth/verify-otp', {
    method: 'POST',
    body: { phone: '9876500001', countryCode: '+91', otp: capturedOtp },
  });
  assert.equal(lockedAttempt.status, 429);
  assert.equal(lockedAttempt.data.code, 'OTP_LOCKED');

  // Expired OTP check
  await OtpRecord.updateOne(
    { phone: '9876500001', countryCode: '+91' },
    { $set: { lockedUntil: null, attempts: 0, expiresAt: new Date(Date.now() - 1000) } }
  );
  const expiredRes = await request('/api/auth/verify-otp', {
    method: 'POST',
    body: { phone: '9876500001', countryCode: '+91', otp: capturedOtp },
  });
  assert.equal(expiredRes.status, 400);
  assert.equal(expiredRes.data.code, 'OTP_EXPIRED');

  process.env.NODE_ENV = 'development';
  otpService.setSmsProvider(null);
});

test('enforces resend cooldown and max resend limit', async () => {
  await OtpRecord.deleteMany({});

  const first = await request('/api/auth/send-otp', {
    method: 'POST',
    body: { phone: '9876500002', countryCode: '+91' },
  });
  assert.equal(first.status, 200);

  // Immediate resend hits cooldown
  const tooSoon = await request('/api/auth/resend-otp', {
    method: 'POST',
    body: { phone: '9876500002', countryCode: '+91' },
  });
  assert.equal(tooSoon.status, 429);
  assert.equal(tooSoon.data.code, 'OTP_COOLDOWN');

  // Wait past 1s cooldown and hit resend limit (OTP_MAX_RESENDS_PER_WINDOW=2)
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const resend1 = await request('/api/auth/resend-otp', {
    method: 'POST',
    body: { phone: '9876500002', countryCode: '+91' },
  });
  assert.equal(resend1.status, 200);

  await new Promise((resolve) => setTimeout(resolve, 1100));
  const resend2 = await request('/api/auth/resend-otp', {
    method: 'POST',
    body: { phone: '9876500002', countryCode: '+91' },
  });
  assert.equal(resend2.status, 200);

  await new Promise((resolve) => setTimeout(resolve, 1100));
  const resend3 = await request('/api/auth/resend-otp', {
    method: 'POST',
    body: { phone: '9876500002', countryCode: '+91' },
  });
  assert.equal(resend3.status, 429);
  assert.equal(resend3.data.code, 'RESEND_LIMIT_EXCEEDED');
});

test('japa state API enforces auth, syncs targets/history, and merges higher totals', async () => {
  await User.deleteMany({});
  await OtpRecord.deleteMany({});

  const unauth = await request('/api/japa/state');
  assert.equal(unauth.status, 401);

  await request('/api/auth/send-otp', {
    method: 'POST',
    body: { phone: '9876511111', countryCode: '+91' },
  });
  const verify = await request('/api/auth/verify-otp', {
    method: 'POST',
    body: { phone: '9876511111', countryCode: '+91', otp: '123456', preferredLanguage: 'sa' },
  });
  const token = verify.data.token;
  assert.ok(token);

  const initialGet = await request('/api/japa/state', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(initialGet.status, 200);
  assert.equal(initialGet.data.state.japaTarget, 108);

  const deviceAPut = await request('/api/japa/state', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
    body: {
      dailyDate: '2026-12-01',
      dailyCount: 54,
      totalCount: 216,
      japaTarget: 27,
      selectedMantraId: 'custom_1',
      favoriteIds: ['om_namah_shivaya', 'custom_1'],
      customMantras: [
        {
          id: 'custom_1',
          title: 'Sri Rama Raksha',
          sanskrit: 'श्री राम जय राम जय जय राम',
          telugu: 'శ్రీ రామ జయ రామ జయ జయ రామ',
          transliteration: 'Sri Rama Jaya Rama Jaya Jaya Rama',
        },
      ],
      sessions: [
        {
          id: 'sess_1',
          dateKey: '2026-12-01',
          mantraId: 'custom_1',
          mantraTitle: 'Sri Rama Raksha',
          count: 27,
          target: 27,
          malas: 1,
          endedAt: '2026-12-01T05:00:00Z',
        },
      ],
      settings: {
        soundEnabled: false,
        hapticEnabled: true,
        malaAlertEnabled: true,
        screenAwakeEnabled: true,
        reminderEnabled: true,
        reminderTime: '05:30',
        preferredScript: 'both',
      },
    },
  });
  assert.equal(deviceAPut.status, 200);
  assert.equal(deviceAPut.data.state.dailyCount, 54);
  assert.equal(deviceAPut.data.state.totalCount, 216);
  assert.equal(deviceAPut.data.state.settings.reminderTime, '05:30');

  // Second device sends lower stale count plus a second session -> merges max count + both sessions
  const deviceBPut = await request('/api/japa/state', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
    body: {
      dailyDate: '2026-12-01',
      dailyCount: 11,
      totalCount: 150,
      japaTarget: 11,
      sessions: [
        {
          id: 'sess_2',
          dateKey: '2026-12-01',
          mantraId: 'om_namah_shivaya',
          mantraTitle: 'Om Namah Shivaya',
          count: 11,
          target: 11,
          malas: 1,
          endedAt: '2026-12-01T06:00:00Z',
        },
      ],
    },
  });
  assert.equal(deviceBPut.status, 200);
  assert.equal(deviceBPut.data.state.dailyCount, 54);
  assert.equal(deviceBPut.data.state.totalCount, 216);
  assert.equal(deviceBPut.data.state.sessions.length, 2);
  assert.equal(deviceBPut.data.state.customMantras.length, 1);

  // Deleting custom mantra propagates deletion across sync
  const deleteSyncPut = await request('/api/japa/state', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
    body: {
      dailyDate: '2026-12-01',
      dailyCount: 54,
      totalCount: 216,
      japaTarget: 108,
      customMantras: [],
      deletedCustomIds: ['custom_1'],
      settings: {
        soundEnabled: false,
        hapticEnabled: false,
        malaAlertEnabled: true,
        screenAwakeEnabled: false,
        reminderEnabled: true,
        reminderTime: '18:30',
        preferredScript: 'te',
      },
    },
  });
  assert.equal(deleteSyncPut.status, 200);
  assert.equal(deleteSyncPut.data.state.customMantras.length, 0);
  assert.equal(deleteSyncPut.data.state.settings.hapticEnabled, false);
  assert.equal(deleteSyncPut.data.state.settings.reminderTime, '18:30');
  assert.equal(deleteSyncPut.data.state.settings.preferredScript, 'te');
});

test('sacred library API serves 12 deities, restricts admin editorial actions, and syncs user collections', async () => {
  await SacredEntry.deleteMany({});
  await SacredLibraryState.deleteMany({});

  // 1. Published library auto-seeds 12-deity catalog & hides in_review items from regular feed
  const catalogRes = await request('/api/sacred-library');
  assert.equal(catalogRes.status, 200);
  assert.equal(catalogRes.data.entries.length, 13);
  assert.ok(
    catalogRes.data.entries.every((e) => ['published', 'approved'].includes(e.editorialReviewStatus))
  );
  const deitiesCovered = new Set(catalogRes.data.entries.map((e) => e.deity));
  assert.equal(deitiesCovered.size, 12);

  // Filter by deity & verify all 14 structured content fields are present
  const shivaRes = await request('/api/sacred-library?deity=shiva&type=mantra');
  assert.equal(shivaRes.status, 200);
  assert.equal(shivaRes.data.entries.length, 2);
  const sample = shivaRes.data.entries[0];
  for (const field of [
    'title',
    'deity',
    'originalText',
    'teluguScript',
    'sanskritScript',
    'romanTransliteration',
    'teluguMeaning',
    'englishMeaning',
    'sourceAttribution',
    'traditionalContext',
    'pronunciationGuidance',
    'audioRecording',
    'coverArtwork',
    'editorialReviewStatus',
  ]) {
    assert.ok(sample[field] !== undefined && sample[field] !== null, `Missing field ${field}`);
  }

  // 2. Non-admin user cannot call editorial admin endpoints
  await request('/api/auth/send-otp', {
    method: 'POST',
    body: { phone: '9876542222', countryCode: '+91' },
  });
  const userVerify = await request('/api/auth/verify-otp', {
    method: 'POST',
    body: { phone: '9876542222', countryCode: '+91', otp: '123456' },
  });
  const userToken = userVerify.data.token;

  const forbiddenAdmin = await request('/api/sacred-library/admin', {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.equal(forbiddenAdmin.status, 403);

  // 3. Promote user to Admin and test editorial workflow & create
  await User.updateOne({ phone: '9876542222' }, { $set: { role: 'Admin' } });
  const adminAll = await request('/api/sacred-library/admin', {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.equal(adminAll.status, 200);
  assert.equal(adminAll.data.entries.length, 14);

  const publishRes = await request('/api/sacred-library/other_ishavasya_shanti_review/status', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${userToken}` },
    body: { editorialReviewStatus: 'published', isDownloadPermitted: false },
  });
  assert.equal(publishRes.status, 200);
  assert.equal(publishRes.data.entry.editorialReviewStatus, 'published');
  assert.equal(publishRes.data.entry.audioRecording.isDownloadPermitted, false);

  // 4. Sync personal library saved items, downloads & devotional collections
  const putLibState = await request('/api/sacred-library/user-state', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${userToken}` },
    body: {
      savedIds: ['ganesha_vakratunda'],
      downloadedIds: ['ganesha_vakratunda'],
      collections: [
        {
          id: 'col_morning',
          name: 'Morning Prayers',
          description: 'Dawn recitation',
          entryIds: ['ganesha_vakratunda', 'shiva_panchakshari_mantra'],
        },
      ],
      repeatSettings: { ganesha_vakratunda: 11 },
    },
  });
  assert.equal(putLibState.status, 200);
  assert.equal(putLibState.data.libraryState.collections.length, 1);
  assert.equal(putLibState.data.libraryState.repeatSettings.ganesha_vakratunda, 11);
});

test('daily & monthly Panchangam APIs compute validated ephemeris values, Amanta/Purnimanta & user sync', async () => {
  await PanchangamPreferences.deleteMany({});

  // 1. Locations & calendrical conventions catalog
  const locRes = await request('/api/panchangam/locations');
  assert.equal(locRes.status, 200);
  assert.ok(locRes.data.locations.length >= 15);
  assert.ok(locRes.data.calendarSystems.some((s) => s.id === 'amanta'));
  assert.ok(locRes.data.calendarSystems.some((s) => s.id === 'purnimanta'));
  assert.ok(locRes.data.traditions.some((t) => t.id === 'drik_lahiri'));
  assert.ok(locRes.data.sunriseConventions.some((c) => c.id === 'geometric_center'));

  // 2. Daily Panchangam for Dec 1, 2026 Hyderabad (Amanta / Drik Lahiri / Upper Limb)
  const hydDec1 = await request(
    '/api/panchangam/daily?date=2026-12-01&cityId=hyderabad&calendarSystem=amanta&tradition=drik_lahiri'
  );
  assert.equal(hydDec1.status, 200);
  const p = hydDec1.data.panchangam;
  assert.equal(p.samvatsaramIndex, 39); // Sri Parabhava Nama Samvatsaram
  assert.equal(p.shakaYear, 1948);
  assert.equal(p.ayana, 'dakshinayana');
  assert.equal(p.hinduMonthIndex, 7); // Karthika (Amanta)
  assert.equal(p.paksha, 'krishna');
  assert.equal(p.tithiIndex, 7); // Ashtami
  assert.equal(p.nakshatraIndex, 9); // Magha
  assert.equal(p.sunrise, '06:30 AM');
  assert.equal(p.sunset, '05:40 PM');
  assert.ok(p.varjyam.includes('PM'));
  assert.ok(p.amritKalam.includes('AM'));
  assert.ok(p.durmuhurtam.includes('AM'));
  assert.ok(p.rahuKalam.includes('PM'));
  assert.ok(p.sourceAttribution.ephemeris.includes('Astronomy Engine'));

  // 3. Purnimanta switches Krishna Paksha to Margashirsha (8), New York uses EST/EDT local sun times, May 25 detects Adhika Jyeshtha
  const hydPurn = await request('/api/panchangam/daily?date=2026-12-01&cityId=hyderabad&calendarSystem=purnimanta');
  assert.equal(hydPurn.data.panchangam.hinduMonthIndex, 8);

  const nycDec1 = await request('/api/panchangam/daily?date=2026-12-01&cityId=new_york');
  assert.equal(nycDec1.status, 200);
  assert.notEqual(nycDec1.data.panchangam.sunrise, p.sunrise);
  assert.equal(nycDec1.data.panchangam.location.timeZone, 'America/New_York');

  const adhikaRes = await request('/api/panchangam/daily?date=2026-05-25&cityId=hyderabad');
  assert.equal(adhikaRes.status, 200);
  assert.equal(adhikaRes.data.panchangam.isAdhikaMasa, true);
  assert.equal(adhikaRes.data.panchangam.hinduMonthIndex, 2);

  // 4. Monthly Panchangam includes Ekadashi, Pradosham, Pournami, Amavasya, and Sankashti Chaturthi
  const monthlyRes = await request('/api/panchangam/monthly?year=2026&month=12&cityId=hyderabad');
  assert.equal(monthlyRes.status, 200);
  assert.equal(monthlyRes.data.days.length, 31);
  const obsTypes = new Set(monthlyRes.data.observances.map((o) => o.sacredType));
  for (const requiredType of ['ekadashi', 'pradosham', 'pournami', 'amavasya', 'sankashti']) {
    assert.ok(obsTypes.has(requiredType), `Missing monthly sacredType ${requiredType}`);
  }

  // 5. Preferences endpoint requires auth & syncs location/tradition/reminders/offline packs
  const unauthPrefs = await request('/api/panchangam/preferences');
  assert.equal(unauthPrefs.status, 401);

  await request('/api/auth/send-otp', {
    method: 'POST',
    body: { phone: '9876543333', countryCode: '+91' },
  });
  const verify = await request('/api/auth/verify-otp', {
    method: 'POST',
    body: { phone: '9876543333', countryCode: '+91', otp: '123456' },
  });
  const token = verify.data.token;

  const putPrefs = await request('/api/panchangam/preferences', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
    body: {
      cityId: 'tirupati',
      calendarSystem: 'amanta',
      tradition: 'drik_raman',
      sunriseMode: 'center_refraction',
      reminderEnabled: true,
      reminderTime: '05:45',
      ekadashiAlert: true,
      pradoshamAlert: true,
      sankashtiAlert: true,
      downloadedMonths: ['2026-12'],
    },
  });
  assert.equal(putPrefs.status, 200);
  assert.equal(putPrefs.data.preferences.cityId, 'tirupati');
  assert.equal(putPrefs.data.preferences.tradition, 'drik_raman');
  assert.equal(putPrefs.data.preferences.sankashtiAlert, true);
  assert.deepEqual(putPrefs.data.preferences.downloadedMonths, ['2026-12']);
});
