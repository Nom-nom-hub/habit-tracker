import React, { useEffect, useState } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent } from "./ui/card";
import HabitCard from "./HabitCard";
import BackupTools from "./BackupTools";
import InsightsDashboard from "./InsightsDashboard";
import { useToast } from "../hooks/use-toast";
import {
  listHabits,
  createHabit,
  renameHabit,
  deleteHabit,
  archiveHabit,
  reorderHabit,
  setGoal,
} from "../mock/mock";
import { Plus, Sun, Moon } from "lucide-react";
import { Switch } from "./ui/switch";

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

export default function HabitApp() {
  const [habits, setHabits] = useState([]);
  const [archived, setArchived] = useState([]);
  const [newName, setNewName] = useState("");
  const { toast } = useToast();

  const refresh = async () => {
    const list = await listHabits();
    const arch = await listHabits({ includeArchived: true }).then((l) => l.filter((h) => h.archived));
    setHabits(list);
    setArchived(arch);
  };

  useEffect(() => { refresh(); }, []);

  const add = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    await createHabit(trimmed);
    setNewName("");
    toast({ title: "Habit added" });
    refresh();
  };

  const rename = async (id, name) => {
    await renameHabit(id, name);
    toast({ title: "Habit renamed" });
    refresh();
  };

  const remove = async (id) => {
    await deleteHabit(id);
    toast({ title: "Habit deleted" });
    refresh();
  };

  const archive = async (id, value) => {
    await archiveHabit(id, value);
    toast({ title: value ? "Habit archived" : "Habit unarchived" });
    refresh();
  };

  const reorder = async (id, dir) => {
    const ok = await reorderHabit(id, dir);
    if (!ok) return;
    refresh();
  };

  const changeGoal = async (id, g) => {
    await setGoal(id, g);
    toast({ title: "Goal updated" });
    refresh();
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
        <div className="mx-auto max-w-5xl px-3 sm:px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-semibold">H</div>
            <div>
              <h1 className="text-lg sm:text-xl font-semibold">Habit Tracker</h1>
              <p className="text-[10px] sm:text-xs opacity-70">Build better routines — one check at a time</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-3 sm:px-4 py-6 space-y-6">
        <Card className={`border ${accent.border} ${accent.bgSoft}`}>
          <CardContent className="py-4">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <Input
                placeholder="Add a habit (e.g., Meditate)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && add()}
                className={`focus-visible:${accent.ring}`}
              />
              <Button onClick={add} className={`${accent.btn} inline-flex gap-2 w-full sm:w-auto`}>
                <Plus size={16} /> Add Habit
              </Button>
            </div>
          </CardContent>
        </Card>

        <InsightsDashboard />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {habits.map((h) => (
            <HabitCard key={h.id} habit={h} onRename={rename} onDelete={remove} onArchive={archive} onReorder={reorder} onGoalChange={changeGoal} />
          ))}
          {habits.length === 0 && (
            <Card>
              <CardContent className="py-6 text-sm opacity-80">
                No habits yet. Add your first habit to get started!
              </CardContent>
            </Card>
          )}
        </div>

        {archived.length > 0 && (
          <div className="space-y-3">
            <div className="text-sm font-medium opacity-80">Archived</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {archived.map((h) => (
                <HabitCard key={h.id} habit={h} onRename={rename} onDelete={remove} onArchive={archive} onReorder={reorder} onGoalChange={changeGoal} />
              ))}
            </div>
          </div>
        )}

        <BackupTools onAfterChange={refresh} />
      </main>
      <footer className="mx-auto max-w-5xl px-3 sm:px-4 pb-8 text-[10px] sm:text-xs opacity-60">IndexedDB + Backups • Data stays on this device</footer>
    </div>
  );
}