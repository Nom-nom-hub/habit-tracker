/*
  Mock data layer for Habit Tracker (IndexedDB via localForage)
  - Frontend-only persistence
  - Async APIs to ease future backend swap
  - Includes backups, import/export, archive, reorder, weekly goals
  - NOW: notes + mood per day, flexible scheduling (weekdays)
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

function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

const WEEKDAYS = [0,1,2,3,4,5,6]; // Sun..Sat
const defaultSchedule = { type: "weekdays", weekdays: WEEKDAYS.slice() }; // scheduled everyday by default

function defaultSeed() {
  const now = startOfDay(today());
  const habits = [
    { id: uid(), name: "Drink Water", createdAt: Date.now(), archived: false, order: 0, goalPerWeek: 7, schedule: defaultSchedule },
    { id: uid(), name: "Exercise", createdAt: Date.now(), archived: false, order: 1, goalPerWeek: 5, schedule: { type: "weekdays", weekdays: [1,2,3,4,5] } },
    { id: uid(), name: "Read", createdAt: Date.now(), archived: false, order: 2, goalPerWeek: 5, schedule: defaultSchedule },
  ];
  const checkins = {};
  const byIdx = (i) => habits[i].id;
  const mark = (id, offsets) => {
    checkins[id] = checkins[id] || {};
    offsets.forEach((o) => {
      const d = addDays(now, -o);
      checkins[id][toYMD(d)] = { checked: true };
    });
  };
  mark(byIdx(0), [0, 1, 3, 4, 6, 7]);
  mark(byIdx(1), [0, 2, 3, 5]);
  mark(byIdx(2), [1, 2, 3, 4]);
  return { habits, checkins, version: 3 };
}

async function loadDB() { let db = await localforage.getItem(DB_KEY); if (!db) { db = defaultSeed(); await localforage.setItem(DB_KEY, db); } return db; }
async function saveDB(db) { await localforage.setItem(DB_KEY, db); return db; }

// Scheduling helpers
export function isScheduled(habit, date) {
  const d = new Date(date); const dow = d.getDay();
  const sch = habit.schedule || defaultSchedule;
  if (sch.type === 'weekdays') return Array.isArray(sch.weekdays) ? sch.weekdays.includes(dow) : true;
  // fallback treat as every day
  return true;
}

export async function setSchedule(habitId, schedule) {
  const db = await loadDB();
  db.habits = db.habits.map(h => h.id === habitId ? { ...h, schedule: { ...schedule } } : h);
  await saveDB(db);
  return true;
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
  const h = { id: uid(), name, createdAt: Date.now(), archived: false, goalPerWeek: 5, order: db.habits.length, schedule: defaultSchedule };
  db.habits.push(h);
  await saveDB(db);
  return h;
}

export async function renameHabit(id, name) { const db = await loadDB(); db.habits = db.habits.map((h) => (h.id === id ? { ...h, name } : h)); await saveDB(db); return db.habits.find((h) => h.id === id); }
export async function setGoal(id, goalPerWeek) { const g = Math.max(1, Math.min(7, Number(goalPerWeek) || 1)); const db = await loadDB(); db.habits = db.habits.map((h) => (h.id === id ? { ...h, goalPerWeek: g } : h)); await saveDB(db); return db.habits.find((h) => h.id === id); }
export async function archiveHabit(id, value = true) { const db = await loadDB(); db.habits = db.habits.map((h) => (h.id === id ? { ...h, archived: !!value } : h)); await saveDB(db); return true; }

export async function reorderHabit(id, direction) {
  const db = await loadDB();
  const idx = db.habits.findIndex((h) => h.id === id);
  if (idx === -1) return false;
  const swapWith = direction === "up" ? idx - 1 : idx + 1;
  if (swapWith < 0 || swapWith >= db.habits.length) return false;
  const tmp = db.habits[idx]; db.habits[idx] = db.habits[swapWith]; db.habits[swapWith] = tmp;
  db.habits.forEach((h, i) => (h.order = i)); await saveDB(db); return true;
}

export async function deleteHabit(id) { const db = await loadDB(); db.habits = db.habits.filter((h) => h.id !== id); delete db.checkins[id]; db.habits.forEach((h, i) => (h.order = i)); await saveDB(db); return true; }

export async function getCheckins(habitId) { const db = await loadDB(); return db.checkins[habitId] || {}; }

function normalizeEntry(v) { if (!v) return null; if (v === true) return { checked: true }; if (typeof v === 'object') return { checked: !!v.checked, mood: v.mood, note: v.note }; return null; }

export async function toggleCheckin(habitId, date) {
  const db = await loadDB(); const key = toYMD(startOfDay(date)); db.checkins[habitId] = db.checkins[habitId] || {};
  const cur = normalizeEntry(db.checkins[habitId][key]);
  if (cur?.checked) delete db.checkins[habitId][key]; else db.checkins[habitId][key] = { ...(cur || {}), checked: true };
  await saveDB(db); return { date: key, checked: !!db.checkins[habitId][key] };
}

export async function setDayMeta(habitId, date, { note, mood, checked }) {
  const db = await loadDB(); const key = toYMD(startOfDay(date)); db.checkins[habitId] = db.checkins[habitId] || {};
  const cur = normalizeEntry(db.checkins[habitId][key]) || { checked: !!checked };
  const next = { ...cur, note: note ?? cur.note, mood: mood ?? cur.mood, checked: checked ?? cur.checked };
  if (!next.checked && !next.note && !next.mood) delete db.checkins[habitId][key]; else db.checkins[habitId][key] = next;
  await saveDB(db); return true;
}

export function getStreakSync(habitId, db) {
  const checks = (db?.checkins?.[habitId]) || {}; let streak = 0; let cursor = startOfDay(today());
  const habit = db?.habits?.find(h => h.id === habitId);
  for (let i = 0; i < 3650; i++) { // safety bound
    if (!habit || isScheduled(habit, cursor)) {
      const entry = normalizeEntry(checks[toYMD(cursor)]);
      if (entry?.checked) { streak += 1; cursor = addDays(cursor, -1); continue; }
      else break; // scheduled day missed
    }
    cursor = addDays(cursor, -1); // not scheduled, skip
  }
  return streak;
}

export async function getStreak(habitId) { const db = await loadDB(); return getStreakSync(habitId, db); }

export function getLastNDays(n) { const days = []; const now = startOfDay(today()); for (let i = n - 1; i >= 0; i--) days.push(addDays(now, -i)); return days; }

export async function getWeeklyProgress(habitId) {
  const db = await loadDB(); const habit = db.habits.find(h => h.id === habitId);
  const days = getLastNDays(7);
  const checks = await getCheckins(habitId);
  const scheduledDays = days.filter(d => isScheduled(habit, d));
  const done = scheduledDays.filter((d) => normalizeEntry(checks[toYMD(d)])?.checked).length;
  const total = Math.max(1, scheduledDays.length);
  return { done, total, percent: Math.round((done / total) * 100) };
}

export async function getMonthCheckedDates(habitId, monthAnchorDate) {
  const db = await loadDB(); const checks = db.checkins[habitId] || {}; const anchor = startOfDay(monthAnchorDate || today());
  const year = anchor.getFullYear(); const month = anchor.getMonth(); const out = [];
  Object.keys(checks).forEach((k) => { const d = fromYMD(k); if (d.getFullYear() === year && d.getMonth() === month && normalizeEntry(checks[k])?.checked) out.push(d); });
  return out;
}

export async function upsertManyCheckins(habitId, ymdArray, value) {
  const db = await loadDB(); db.checkins[habitId] = db.checkins[habitId] || {};
  ymdArray.forEach((k) => { if (value) db.checkins[habitId][k] = { ...(normalizeEntry(db.checkins[habitId][k]) || {}), checked: true }; else delete db.checkins[habitId][k]; });
  await saveDB(db); return true;
}

// Backups & import/export
export async function createBackupSnapshot(label) { const db = await loadDB(); const backups = (await localforage.getItem(BACKUP_KEY)) || []; const snap = { id: uid(), ts: Date.now(), label: label || "snapshot", data: db }; backups.unshift(snap); const trimmed = backups.slice(0, 10); await localforage.setItem(BACKUP_KEY, trimmed); return snap; }
export async function createEncryptedBackupSnapshot(payload) { const backups = (await localforage.getItem(BACKUP_KEY)) || []; const snap = { id: uid(), ts: Date.now(), label: "snapshot(enc)", dataEnc: payload, enc: true }; backups.unshift(snap); const trimmed = backups.slice(0, 10); await localforage.setItem(BACKUP_KEY, trimmed); return snap; }
export async function listBackups() { const backups = (await localforage.getItem(BACKUP_KEY)) || []; return backups; }
export async function restoreFromBackup(backupId) { const backups = (await localforage.getItem(BACKUP_KEY)) || []; const found = backups.find((b) => b.id === backupId); if (!found) return false; if (found.data) { await localforage.setItem(DB_KEY, found.data); return true; } return false; }
export async function deleteBackup(backupId) { const backups = (await localforage.getItem(BACKUP_KEY)) || []; const next = backups.filter((b) => b.id !== backupId); await localforage.setItem(BACKUP_KEY, next); return true; }
export async function exportDB() { const db = await loadDB(); return JSON.stringify(db, null, 2); }
export async function importDB(jsonString) { try { const parsed = JSON.parse(jsonString); if (!parsed || !Array.isArray(parsed.habits) || typeof parsed.checkins !== 'object') { throw new Error('Invalid format'); } parsed.habits.forEach((h, i) => { if (typeof h.order !== 'number') h.order = i; if (typeof h.goalPerWeek !== 'number') h.goalPerWeek = 5; if (typeof h.archived !== 'boolean') h.archived = false; if (!h.schedule) h.schedule = defaultSchedule; }); parsed.version = 3; await localforage.setItem(DB_KEY, parsed); return true; } catch (e) { console.error('Import failed', e); return false; } }

export async function getAllData() { return await loadDB(); }
export const dateUtils = { toYMD, fromYMD, startOfDay, addDays, today };