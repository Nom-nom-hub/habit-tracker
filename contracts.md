# API Contracts and Integration Plan

Scope now: Replace frontend mocks with real FastAPI + MongoDB backend, add username/password auth, and enable onboarding. Frontend will switch to API calls via REACT_APP_BACKEND_URL (no hardcoded URLs). All backend routes are under `/api`.

## Auth
- POST /api/auth/register
  - body: { username: string (unique, 3-32), password: string (min 6) }
  - 201 -> { token: string, user: { id, username, createdAt } }
- POST /api/auth/login
  - body: { username, password }
  - 200 -> { token, user }
- GET /api/auth/me (Bearer token)
  - 200 -> { id, username, createdAt }

Notes: JWT HS256, default 7d expiry. Passwords hashed with bcrypt (passlib).

## Users (settings)
- GET /api/user/settings
  - 200 -> { theme?: 'light'|'dark', encryptBackups?: boolean, onboardingDone?: boolean }
- PUT /api/user/settings
  - body: { theme?, encryptBackups?, onboardingDone? } -> 200 updated object

## Habits
Habit model
```
{
  id: string,
  name: string,
  goalPerWeek: number (1..7),
  schedule: { type: 'weekdays', weekdays: number[] (0..6) },
  order: number,
  archived: boolean,
  createdAt: string ISO,
}
```
Routes
- GET /api/habits?includeArchived=false
  - 200 -> Habit[] sorted by order
- POST /api/habits
  - body: { name, goalPerWeek?, schedule? } -> 201 Habit
- PATCH /api/habits/{id}
  - body: partial update of { name, goalPerWeek, schedule, archived, order }
  - 200 -> Habit
- DELETE /api/habits/{id} -> 204
- POST /api/habits/{id}/reorder
  - body: { direction: 'up'|'down' } -> 200 { ok: true }

## Checkins (per-day data with mood/notes)
Checkin document
```
{ habitId, date: 'YYYY-MM-DD', checked: boolean, mood?: string, note?: string }
```
Routes
- GET /api/checkins?habitId=...&from=YYYY-MM-DD&to=YYYY-MM-DD
  - 200 -> Checkin[]
- PUT /api/habits/{id}/checkins/{date}
  - body: { checked?: boolean, mood?: string, note?: string }
  - 200 -> Checkin (after upsert). If all falsy and checked=false, server deletes checkin and returns { deleted: true }
- DELETE /api/habits/{id}/checkins/{date}
  - 204

## Onboarding flow (frontend)
- If user has zero habits OR settings.onboardingDone !== true -> show wizard:
  1) Account: login/register (username+password)
  2) Starter habits: choose from list + set goals + weekdays schedule
  3) Preferences: theme + encryptBackups -> PUT /api/user/settings
  - Submit -> create selected habits (POST /api/habits) and mark settings.onboardingDone=true

## What was mocked and will be replaced
- listHabits, createHabit, renameHabit, deleteHabit, reorderHabit, setGoal, setDayMeta, getCheckins, toggleCheckin, getMonthCheckedDates, weekly progress, streaks.
- Local IndexedDB will be used only as an optional cache later (not in this phase).

## Frontend Integration Plan
- Create apiClient with axios using REACT_APP_BACKEND_URL.
- Build AuthContext to hold token and attach Authorization: Bearer header.
- Replace calls in components to use apiClient; shape the responses to match prior component expectations.
- Add OnboardingWizard component gating app until finished.

## Backend Implementation
- Collections: users, habits, checkins, settings
- Indexes: users.username unique; checkins (habitId, date) unique; habits (userId, order)
- Auth: JWT with jose, passlib bcrypt; dependency get_current_user
- Error handling: 400/401 for invalid credentials, 404 for missing resources

## Testing
- Pytest against FastAPI TestClient (no curl). Tests: register/login, CRUD habit, set schedule, upsert checkin, list checkins.