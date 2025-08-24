/*
  Mock data layer for Habit Tracker
  - Persists to localStorage only
  - Exposes async-like APIs returning Promises to ease later backend swap
*/

// Storage key
const STORAGE_KEY = "habitTracker_v1";

// Utilities
const today = () => new Date();
const toYMD = (d) => d.toISOString().slice(0, 10);
const fromYMD = (s) => new Date(s + "T00:00:00");
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function defaultSeed() {
  const id1 = uid();
  const id2 = uid();
  const id3 = uid();
  const now = startOfDay(today());
  const db = {
    habits: [
      { id: id1, name: "Drink Water", createdAt: Date.now(), archived: false },
      { id: id2, name: "Exercise", createdAt: Date.now(), archived: false },
      { id: id3, name: "Read", createdAt: Date.now(), archived: false },
    ],
    checkins: {
      // habitId: { yyyy-mm-dd: true }
    },
  };
  // seed some recent checkins
  const makeChecks = (id, days) => {
    db.checkins[id] = db.checkins[id] || {};
    days.forEach((offset) => {
      const d = addDays(now, -offset);
      db.checkins[id][toYMD(d)] = true;
    });
  };
  makeChecks(id1, [0, 1, 3, 4, 6, 7]);
  makeChecks(id2, [0, 2, 3, 5]);
  makeChecks(id3, [1, 2, 3, 4]);
  return db;
}

function loadDB() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = defaultSeed();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return JSON.parse(raw);
  } catch (e) {
    const seeded = defaultSeed();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function saveDB(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

// Public API
export async function listHabits() {
  const db = loadDB();
  return db.habits.filter((h) => !h.archived);
}

export async function createHabit(name) {
  const db = loadDB();
  const h = { id: uid(), name, createdAt: Date.now(), archived: false };
  db.habits.unshift(h);
  saveDB(db);
  return h;
}

export async function renameHabit(id, name) {
  const db = loadDB();
  db.habits = db.habits.map((h) => (h.id === id ? { ...h, name } : h));
  saveDB(db);
  return db.habits.find((h) => h.id === id);
}

export async function deleteHabit(id) {
  const db = loadDB();
  db.habits = db.habits.filter((h) => h.id !== id);
  delete db.checkins[id];
  saveDB(db);
  return true;
}

export async function getCheckins(habitId) {
  const db = loadDB();
  return db.checkins[habitId] || {};
}

export async function toggleCheckin(habitId, date) {
  const db = loadDB();
  const key = toYMD(startOfDay(date));
  db.checkins[habitId] = db.checkins[habitId] || {};
  if (db.checkins[habitId][key]) delete db.checkins[habitId][key];
  else db.checkins[habitId][key] = true;
  saveDB(db);
  return { date: key, checked: !!db.checkins[habitId][key] };
}

export function getStreakSync(habitId) {
  const db = loadDB();
  const checks = db.checkins[habitId] || {};
  let streak = 0;
  let cursor = startOfDay(today());
  while (checks[toYMD(cursor)]) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export async function getStreak(habitId) {
  return getStreakSync(habitId);
}

export function getLastNDays(n) {
  const days = [];
  const now = startOfDay(today());
  for (let i = n - 1; i >= 0; i--) {
    const d = addDays(now, -i);
    days.push(d);
  }
  return days;
}

export async function getWeeklyProgress(habitId) {
  const days = getLastNDays(7);
  const checks = await getCheckins(habitId);
  const done = days.filter((d) =&gt; checks[toYMD(d)]).length;
  return { done, total: days.length, percent: Math.round((done / days.length) * 100) };
}

export async function getMonthCheckedDates(habitId, monthAnchorDate) {
  // Return Date[] of checked dates within the month of monthAnchorDate
  const db = loadDB();
  const checks = db.checkins[habitId] || {};
  const anchor = startOfDay(monthAnchorDate || today());
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const out = [];
  Object.keys(checks).forEach((k) =&gt; {
    const d = fromYMD(k);
    if (d.getFullYear() === year &amp;&amp; d.getMonth() === month) out.push(d);
  });
  return out;
}

export async function upsertManyCheckins(habitId, ymdArray, value) {
  // helper for calendar multi-select diffs
  const db = loadDB();
  db.checkins[habitId] = db.checkins[habitId] || {};
  ymdArray.forEach((k) =&gt; {
    if (value) db.checkins[habitId][k] = true;
    else delete db.checkins[habitId][k];
  });
  saveDB(db);
  return true;
}

export const dateUtils = { toYMD, fromYMD, startOfDay, addDays, today };