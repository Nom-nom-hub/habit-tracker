/*
  Mock data layer for Habit Tracker (IndexedDB via localForage)
  - Frontend-only persistence
  - Async APIs to ease future backend swap
  - Includes backups, import/export, archive, reorder, weekly goals
*/
import localforage from "localforage";

// Keys
const DB_KEY = "habitTracker_db_v2";
const BACKUP_KEY = "habitTracker_backups_v2"; // array of {id, ts, label?, data | dataEnc}

// Configure localforage
localforage.config({
  name: "HabitTracker",
  storeName: "habits_store",
  description: "Habit tracker data store",
});

// Utilities
const today = () => new Date();
const toYMD = (d) => new Date(d).toISOString().slice(0, 10);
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
  const now = startOfDay(today());
  const habits = [
    { id: uid(), name: "Drink Water", createdAt: Date.now(), archived: false, order: 0, goalPerWeek: 7 },
    { id: uid(), name: "Exercise", createdAt: Date.now(), archived: false, order: 1, goalPerWeek: 5 },
    { id: uid(), name: "Read", createdAt: Date.now(), archived: false, order: 2, goalPerWeek: 5 },
  ];
  const checkins = {};
  const byIdx = (i) => habits[i].id;
  const mark = (id, offsets) => {
    checkins[id] = checkins[id] || {};
    offsets.forEach((o) => {
      const d = addDays(now, -o);
      checkins[id][toYMD(d)] = true;
    });
  };
  mark(byIdx(0), [0, 1, 3, 4, 6, 7]);
  mark(byIdx(1), [0, 2, 3, 5]);
  mark(byIdx(2), [1, 2, 3, 4]);
  return { habits, checkins, version: 2 };
}

async function loadDB() {
  let db = await localforage.getItem(DB_KEY);
  if (!db) {
    db = defaultSeed();
    await localforage.setItem(DB_KEY, db);
  }
  return db;
}

async function saveDB(db) {
  await localforage.setItem(DB_KEY, db);
  return db;
}

// Public API
export async function listHabits(opts = { includeArchived: false }) {
  const db = await loadDB();
  const list = db.habits
    .filter((h) => (opts.includeArchived ? true : !h.archived))
    .sort((a, b) => a.order - b.order);
  return list;
}

export async function createHabit(name) {
  const db = await loadDB();
  const h = { id: uid(), name, createdAt: Date.now(), archived: false, goalPerWeek: 5, order: db.habits.length };
  db.habits.push(h);
  await saveDB(db);
  return h;
}

export async function renameHabit(id, name) {
  const db = await loadDB();
  db.habits = db.habits.map((h) => (h.id === id ? { ...h, name } : h));
  await saveDB(db);
  return db.habits.find((h) => h.id === id);
}

export async function setGoal(id, goalPerWeek) {
  const g = Math.max(1, Math.min(7, Number(goalPerWeek) || 1));
  const db = await loadDB();
  db.habits = db.habits.map((h) => (h.id === id ? { ...h, goalPerWeek: g } : h));
  await saveDB(db);
  return db.habits.find((h) => h.id === id);
}

export async function archiveHabit(id, value = true) {
  const db = await loadDB();
  db.habits = db.habits.map((h) => (h.id === id ? { ...h, archived: !!value } : h));
  await saveDB(db);
  return true;
}

export async function reorderHabit(id, direction) {
  const db = await loadDB();
  const idx = db.habits.findIndex((h) => h.id === id);
  if (idx === -1) return false;
  const swapWith = direction === "up" ? idx - 1 : idx + 1;
  if (swapWith < 0 || swapWith >= db.habits.length) return false;
  const tmp = db.habits[idx];
  db.habits[idx] = db.habits[swapWith];
  db.habits[swapWith] = tmp;
  db.habits.forEach((h, i) => (h.order = i));
  await saveDB(db);
  return true;
}

export async function deleteHabit(id) {
  const db = await loadDB();
  db.habits = db.habits.filter((h) => h.id !== id);
  delete db.checkins[id];
  db.habits.forEach((h, i) => (h.order = i));
  await saveDB(db);
  return true;
}

export async function getCheckins(habitId) {
  const db = await loadDB();
  return db.checkins[habitId] || {};
}

export async function toggleCheckin(habitId, date) {
  const db = await loadDB();
  const key = toYMD(startOfDay(date));
  db.checkins[habitId] = db.checkins[habitId] || {};
  if (db.checkins[habitId][key]) delete db.checkins[habitId][key];
  else db.checkins[habitId][key] = true;
  await saveDB(db);
  return { date: key, checked: !!db.checkins[habitId][key] };
}

export function getStreakSync(habitId, db) {
  const checks = (db?.checkins?.[habitId]) || {};
  let streak = 0;
  let cursor = startOfDay(today());
  while (checks[toYMD(cursor)]) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export async function getStreak(habitId) {
  const db = await loadDB();
  return getStreakSync(habitId, db);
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
  const done = days.filter((d) => checks[toYMD(d)]).length;
  return { done, total: days.length, percent: Math.round((done / days.length) * 100) };
}

export async function getMonthCheckedDates(habitId, monthAnchorDate) {
  const db = await loadDB();
  const checks = db.checkins[habitId] || {};
  const anchor = startOfDay(monthAnchorDate || today());
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const out = [];
  Object.keys(checks).forEach((k) => {
    const d = fromYMD(k);
    if (d.getFullYear() === year && d.getMonth() === month) out.push(d);
  });
  return out;
}

export async function upsertManyCheckins(habitId, ymdArray, value) {
  const db = await loadDB();
  db.checkins[habitId] = db.checkins[habitId] || {};
  ymdArray.forEach((k) => {
    if (value) db.checkins[habitId][k] = true;
    else delete db.checkins[habitId][k];
  });
  await saveDB(db);
  return true;
}

// Backups & import/export
export async function createBackupSnapshot(label) {
  const db = await loadDB();
  const backups = (await localforage.getItem(BACKUP_KEY)) || [];
  const snap = { id: uid(), ts: Date.now(), label: label || "snapshot", data: db };
  backups.unshift(snap);
  const trimmed = backups.slice(0, 10);
  await localforage.setItem(BACKUP_KEY, trimmed);
  return snap;
}

export async function createEncryptedBackupSnapshot(payload) {
  // payload: { encObject }
  const backups = (await localforage.getItem(BACKUP_KEY)) || [];
  const snap = { id: uid(), ts: Date.now(), label: "snapshot(enc)", dataEnc: payload, enc: true };
  backups.unshift(snap);
  const trimmed = backups.slice(0, 10);
  await localforage.setItem(BACKUP_KEY, trimmed);
  return snap;
}

export async function listBackups() {
  const backups = (await localforage.getItem(BACKUP_KEY)) || [];
  return backups;
}

export async function restoreFromBackup(backupId) {
  const backups = (await localforage.getItem(BACKUP_KEY)) || [];
  const found = backups.find((b) => b.id === backupId);
  if (!found) return false;
  if (found.data) {
    await localforage.setItem(DB_KEY, found.data);
    return true;
  }
  // For encrypted snapshots, caller must handle decryption and then call importDB on plain JSON
  return false;
}

export async function deleteBackup(backupId) {
  const backups = (await localforage.getItem(BACKUP_KEY)) || [];
  const next = backups.filter((b) => b.id !== backupId);
  await localforage.setItem(BACKUP_KEY, next);
  return true;
}

export async function exportDB() {
  const db = await loadDB();
  return JSON.stringify(db, null, 2);
}

export async function importDB(jsonString) {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || !Array.isArray(parsed.habits) || typeof parsed.checkins !== 'object') {
      throw new Error('Invalid format');
    }
    parsed.habits.forEach((h, i) => {
      if (typeof h.order !== 'number') h.order = i;
      if (typeof h.goalPerWeek !== 'number') h.goalPerWeek = 5;
      if (typeof h.archived !== 'boolean') h.archived = false;
    });
    parsed.version = 2;
    await localforage.setItem(DB_KEY, parsed);
    return true;
  } catch (e) {
    console.error('Import failed', e);
    return false;
  }
}

export async function getAllData() { return await loadDB(); }
export const dateUtils = { toYMD, fromYMD, startOfDay, addDays, today };