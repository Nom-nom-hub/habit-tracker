import React, { useEffect, useMemo, useState } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Progress } from "./ui/progress";
import { Separator } from "./ui/separator";
import { Switch } from "./ui/switch";
import { Calendar } from "./ui/calendar";
import { Plus, Sun, Moon, Trash2, Edit3, Check, X } from "lucide-react";
import {
  listHabits,
  createHabit,
  renameHabit,
  deleteHabit,
  getCheckins,
  toggleCheckin,
  getStreak,
  getLastNDays,
  getWeeklyProgress,
  getMonthCheckedDates,
  dateUtils,
} from "../mock/mock";

// Accent palette (sage/emerald tones)
const accent = {
  ring: "ring-emerald-500",
  text: "text-emerald-700 dark:text-emerald-300",
  bgSoft: "bg-emerald-50 dark:bg-emerald-900/20",
  border: "border-emerald-200 dark:border-emerald-800",
  btn: "bg-emerald-600 hover:bg-emerald-700 text-white",
};

function ThemeToggle() {
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem("theme");
    if (saved) return saved === "dark";
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [isDark]);

  return (
    <div className="flex items-center gap-2">
      <Sun size={16} className="opacity-60" />
      <Switch checked={isDark} onCheckedChange={setIsDark} aria-label="Toggle theme" />
      <Moon size={16} className="opacity-60" />
    </div>
  );
}

function WeeklyStrip({ habitId, onToggle, checks }) {
  const days = useMemo(() => getLastNDays(7), []);
  return (
    <div className="grid grid-cols-7 gap-2">
      {days.map((d) => {
        const ymd = dateUtils.toYMD(d);
        const checked = !!checks[ymd];
        return (
          <Button
            key={ymd}
            variant={checked ? "default" : "outline"}
            className={`h-10 rounded-md ${checked ? accent.btn : ""}`}
            onClick={() => onToggle(d)}
          >
            <div className="flex flex-col items-center leading-none">
              <span className="text-[10px] opacity-70">{d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0,2)}</span>
              <span className="text-sm font-medium">{d.getDate()}</span>
            </div>
          </Button>
        );
      })}
    </div>
  );
}

function HabitCard({ habit, onRename, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(habit.name);
  const [checks, setChecks] = useState({});
  const [streak, setStreak] = useState(0);
  const [progress, setProgress] = useState({ done: 0, total: 7, percent: 0 });
  const [monthDates, setMonthDates] = useState([]);
  const [monthAnchor, setMonthAnchor] = useState(new Date());

  async function refresh() {
    const c = await getCheckins(habit.id);
    setChecks(c);
    setStreak(await getStreak(habit.id));
    setProgress(await getWeeklyProgress(habit.id));
    setMonthDates(await getMonthCheckedDates(habit.id, monthAnchor));
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habit.id, monthAnchor]);

  const handleToggle = async (date) => {
    await toggleCheckin(habit.id, date);
    refresh();
  };

  const saveName = async () => {
    const trimmed = name.trim();
    if (trimmed &amp;&amp; trimmed !== habit.name) {
      await onRename(habit.id, trimmed);
    }
    setEditing(false);
  };

  // For calendar multi selection diffing
  const handleCalendarSelect = async (selected) => {
    // selected can be Date[] or undefined depending on calendar implementation
    // We'll compute diffs against current monthDates
    const prevSet = new Set(monthDates.map((d) => dateUtils.toYMD(d)));
    const nextArr = (selected || []).map((d) => dateUtils.toYMD(dateUtils.startOfDay(d)));
    const nextSet = new Set(nextArr);
    // additions
    const added = nextArr.filter((k) => !prevSet.has(k));
    // removals
    const removed = Array.from(prevSet).filter((k) => !nextSet.has(k));
    // toggle accordingly
    for (const k of added) await toggleCheckin(habit.id, dateUtils.fromYMD(k));
    for (const k of removed) await toggleCheckin(habit.id, dateUtils.fromYMD(k));
    refresh();
  };

  return (
    <Card className={`border ${accent.border} bg-card`}> 
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`h-8 w-1.5 rounded-full bg-emerald-500`} />
          {editing ? (
            <div className="flex items-center gap-2">
              <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' &amp;&amp; saveName()} className="w-56" />
              <Button size="icon" className={accent.btn} onClick={saveName} aria-label="Save name"><Check size={16} /></Button>
              <Button size="icon" variant="outline" onClick={() => { setName(habit.name); setEditing(false); }} aria-label="Cancel edit"><X size={16} /></Button>
            </div>
          ) : (
            <CardTitle className="text-lg flex items-center gap-2">
              <span>{habit.name}</span>
              <Button size="icon" variant="ghost" onClick={() => setEditing(true)} aria-label="Rename habit"><Edit3 size={16} /></Button>
            </CardTitle>
          )}
        </div>
        <div className="flex items-center gap-4">
          <div className="text-sm opacity-80"><span className="font-medium">Streak:</span> {streak}🔥</div>
          <Button size="icon" variant="ghost" onClick={() => onDelete(habit.id)} aria-label="Delete habit" className="text-red-500 hover:text-red-600"><Trash2 size={18} /></Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs defaultValue="week" className="w-full">
          <TabsList>
            <TabsTrigger value="week">Week</TabsTrigger>
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
          </TabsList>
          <TabsContent value="week" className="space-y-3">
            <WeeklyStrip habitId={habit.id} onToggle={handleToggle} checks={checks} />
            <div className="space-y-1">
              <div className="flex justify-between text-xs opacity-70">
                <span>{progress.done} / {progress.total} days</span>
                <span>{progress.percent}%</span>
              </div>
              <Progress value={progress.percent} className="h-2" />
            </div>
          </TabsContent>
          <TabsContent value="calendar">
            <div className="sm:flex sm:items-start sm:justify-between gap-4">
              <div className="rounded-md p-2 border bg-background">
                <Calendar
                  mode="multiple"
                  selected={monthDates}
                  onSelect={handleCalendarSelect}
                  onMonthChange={(m) => setMonthAnchor(m)}
                  className="rounded-md"
                />
              </div>
              <div className="mt-4 sm:mt-0 min-w-[220px] space-y-2">
                <div className={`text-sm ${accent.text}`}>
                  Tip: Tap days on the calendar to mark/unmark.
                </div>
                <div className="text-sm opacity-80">Completed this month: {monthDates.length}</div>
                <Separator />
                <div className="text-xs opacity-70">Anchor month: {monthAnchor.toLocaleString(undefined, { month: 'long', year: 'numeric' })}</div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

export default function HabitApp() {
  const [habits, setHabits] = useState([]);
  const [newName, setNewName] = useState("");

  const refresh = async () => {
    const list = await listHabits();
    setHabits(list);
  };

  useEffect(() => {
    refresh();
  }, []);

  const add = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    await createHabit(trimmed);
    setNewName("");
    refresh();
  };

  const rename = async (id, name) => {
    await renameHabit(id, name);
    refresh();
  };

  const remove = async (id) => {
    await deleteHabit(id);
    refresh();
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-semibold">H</div>
            <div>
              <h1 className="text-xl font-semibold">Habit Tracker</h1>
              <p className="text-xs opacity-70">Build better routines — one check at a time</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 space-y-6">
        <Card className={`border ${accent.border} ${accent.bgSoft}`}>
          <CardContent className="py-4">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <Input
                placeholder="Add a habit (e.g., Meditate)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' &amp;&amp; add()}
                className={`focus-visible:${accent.ring}`}
              />
              <Button onClick={add} className={`${accent.btn} inline-flex gap-2`}>
                <Plus size={16} /> Add Habit
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {habits.map((h) => (
            <HabitCard key={h.id} habit={h} onRename={rename} onDelete={remove} />
          ))}
          {habits.length === 0 &amp;&amp; (
            <Card>
              <CardContent className="py-6 text-sm opacity-80">
                No habits yet. Add your first habit to get started!
              </CardContent>
            </Card>
          )}
        </div>
      </main>
      <footer className="mx-auto max-w-5xl px-4 pb-8 text-xs opacity-60">Local storage only • Your data stays in this browser</footer>
    </div>
  );
}