import React, { useEffect, useMemo, useState } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Progress } from "./ui/progress";
import { Separator } from "./ui/separator";
import { Calendar } from "./ui/calendar";
import { ScrollArea } from "./ui/scroll-area";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import NoteDrawer from "./NoteDrawer";
import { ArrowDown, ArrowUp, Check, Edit3, Trash2, X, ArchiveRestore, Archive, Cog } from "lucide-react";
import {
  getCheckins,
  toggleCheckin,
  getStreak,
  getLastNDays,
  getWeeklyProgress,
  getMonthCheckedDates,
  dateUtils,
  setSchedule,
} from "../mock/mock";

const accent = { btn: "bg-emerald-600 hover:bg-emerald-700 text-white", border: "border-emerald-200 dark:border-emerald-800", text: "text-emerald-700 dark:text-emerald-300" };

function WeeklyStrip({ onToggle, checks }) {
  const days = useMemo(() => getLastNDays(7), []);
  return (
    <div>
      <div className="block sm:hidden">
        <ScrollArea className="w-full">
          <div className="flex gap-2 pr-2 py-1">
            {days.map((d) => {
              const ymd = dateUtils.toYMD(d);
              const checked = !!checks[ymd];
              return (
                <Button key={ymd} variant={checked ? "default" : "outline"} className={`h-9 min-w-[44px] rounded-md ${checked ? accent.btn : ""}`} onClick={() => onToggle(d)}>
                  <div className="flex flex-col items-center leading-none">
                    <span className="text-[10px] opacity-70">{d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0,2)}</span>
                    <span className="text-sm font-medium">{d.getDate()}</span>
                  </div>
                </Button>
              );
            })}
          </div>
        </ScrollArea>
      </div>
      <div className="hidden sm:grid sm:grid-cols-7 sm:gap-2">
        {days.map((d) => {
          const ymd = dateUtils.toYMD(d);
          const checked = !!checks[ymd];
          return (
            <Button key={ymd} variant={checked ? "default" : "outline"} className={`h-10 rounded-md ${checked ? accent.btn : ""}`} onClick={() => onToggle(d)}>
              <div className="flex flex-col items-center leading-none">
                <span className="text-[10px] opacity-70">{d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0,2)}</span>
                <span className="text-sm font-medium">{d.getDate()}</span>
              </div>
            </Button>
          );
        })}
      </div>
    </div>
  );
}

export default function HabitCard({ habit, onRename, onDelete, onArchive, onReorder, onGoalChange }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(habit.name);
  const [goalEdit, setGoalEdit] = useState(false);
  const [goal, setGoal] = useState(habit.goalPerWeek || 5);

  const [checks, setChecks] = useState({});
  const [streak, setStreak] = useState(0);
  const [progress, setProgress] = useState({ done: 0, total: 7, percent: 0 });
  const [monthDates, setMonthDates] = useState([]);
  const [monthAnchor, setMonthAnchor] = useState(new Date());
  const [schDays, setSchDays] = useState(habit.schedule?.weekdays || [0,1,2,3,4,5,6]);

  async function refresh() { const c = await getCheckins(habit.id); setChecks(c); setStreak(await getStreak(habit.id)); setProgress(await getWeeklyProgress(habit.id)); setMonthDates(await getMonthCheckedDates(habit.id, monthAnchor)); }
  useEffect(() => { refresh(); }, [habit.id, monthAnchor]);

  const handleToggle = async (date) => { await toggleCheckin(habit.id, date); refresh(); };
  const saveName = async () => { const trimmed = name.trim(); if (trimmed && trimmed !== habit.name) await onRename(habit.id, trimmed); setEditing(false); };
  const saveGoal = async () => { const g = Math.max(1, Math.min(7, Number(goal) || 1)); await onGoalChange(habit.id, g); setGoalEdit(false); };

  const updateSchedule = async (vals) => { setSchDays(vals.map(v=>parseInt(v,10))); await setSchedule(habit.id, { type: 'weekdays', weekdays: vals.map(v=>parseInt(v,10)) }); refresh(); };

  return (
    <Card className={`border ${accent.border} bg-card`}> 
      <CardHeader className="flex flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className={`h-8 w-1.5 rounded-full bg-emerald-500 shrink-0`} />
          {editing ? (
            <div className="flex items-center gap-2 min-w-0">
              <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveName()} className="w-full sm:w-56" />
              <Button size="icon" className={accent.btn} onClick={saveName} aria-label="Save name"><Check size={16} /></Button>
              <Button size="icon" variant="outline" onClick={() => { setName(habit.name); setEditing(false); }} aria-label="Cancel edit"><X size={16} /></Button>
            </div>
          ) : (
            <CardTitle className="text-lg flex items-center gap-2 truncate">
              <span className="truncate">{habit.name}</span>
              <Button size="icon" variant="ghost" onClick={() => setEditing(true)} aria-label="Rename habit"><Edit3 size={16} /></Button>
            </CardTitle>
          )}
        </div>
        <div className="flex items-center flex-wrap gap-2 sm:gap-3">
          <div className="text-xs sm:text-sm opacity-80 flex items-center gap-2"><span className="font-medium">Streak:</span> {streak}🔥</div>
          <div className="text-xs sm:text-sm opacity-80 flex items-center gap-2">
            <span className="font-medium">Goal:</span>
            {goalEdit ? (
              <div className="flex items-center gap-1">
                <Input value={goal} type="number" min={1} max={7} className="w-14 h-8" onChange={(e)=>setGoal(e.target.value)} onKeyDown={(e)=> e.key==='Enter' && saveGoal()} />
                <Button size="icon" className={accent.btn} onClick={saveGoal} aria-label="Save goal"><Check size={16}/></Button>
                <Button size="icon" variant="outline" onClick={()=>{ setGoal(habit.goalPerWeek || 5); setGoalEdit(false); }} aria-label="Cancel goal edit"><X size={16}/></Button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <span>{habit.goalPerWeek || 5}/wk</span>
                <Button size="icon" variant="ghost" onClick={()=> setGoalEdit(true)} aria-label="Edit goal"><Edit3 size={16}/></Button>
              </div>
            )}
          </div>
          <NoteDrawer habitId={habit.id} onSaved={refresh} />
          <div className="hidden sm:flex items-center gap-1">
            <Button size="icon" variant="ghost" onClick={() => onReorder(habit.id, 'up')} aria-label="Move up"><ArrowUp size={16} /></Button>
            <Button size="icon" variant="ghost" onClick={() => onReorder(habit.id, 'down')} aria-label="Move down"><ArrowDown size={16} /></Button>
          </div>
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" onClick={() => onArchive(habit.id, !habit.archived)} aria-label={habit.archived ? "Unarchive" : "Archive"}>{habit.archived ? <ArchiveRestore size={18}/> : <Archive size={18}/>} </Button>
            <Button size="icon" variant="ghost" onClick={() => onDelete(habit.id)} aria-label="Delete habit" className="text-red-500 hover:text-red-600"><Trash2 size={18} /></Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs defaultValue="week" className="w-full">
          <TabsList className="w-full sm:w-auto flex flex-wrap gap-2">
            <TabsTrigger value="week">Week</TabsTrigger>
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
            <div className="grow" />
            <div className="flex items-center gap-2 text-xs opacity-70"><Cog size={14}/> Schedule</div>
          </TabsList>
          <div className="pt-2">
            <ToggleGroup type="multiple" value={schDays.map(String)} onValueChange={updateSchedule} className="flex flex-wrap gap-1">
              {['Su','Mo','Tu','We','Th','Fr','Sa'].map((lbl, idx) => (
                <ToggleGroupItem key={idx} value={String(idx)} aria-label={`Toggle ${lbl}`}>{lbl}</ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <TabsContent value="week" className="space-y-3">
            <WeeklyStrip onToggle={handleToggle} checks={checks} />
            <div className="space-y-1">
              <div className="flex justify-between text-xs opacity-70"><span>{progress.done} / {progress.total} days</span><span>{progress.percent}%</span></div>
              <Progress value={progress.percent} className="h-2" />
              <div className={`text-xs ${accent.text}`}>Goal progress: {Math.min(progress.done, habit.goalPerWeek || 5)} / {habit.goalPerWeek || 5}</div>
            </div>
          </TabsContent>
          <TabsContent value="calendar">
            <div className="sm:flex sm:items-start sm:justify-between gap-4">
              <div className="rounded-md p-2 border bg-background">
                <Calendar mode="multiple" selected={monthDates} onSelect={async (selected) => {
                    const prevSet = new Set(monthDates.map((d) => dateUtils.toYMD(d)));
                    const nextArr = (selected || []).map((d) => dateUtils.toYMD(dateUtils.startOfDay(d)));
                    const nextSet = new Set(nextArr);
                    const added = nextArr.filter((k) => !prevSet.has(k));
                    const removed = Array.from(prevSet).filter((k) => !nextSet.has(k));
                    for (const k of added) await toggleCheckin(habit.id, dateUtils.fromYMD(k));
                    for (const k of removed) await toggleCheckin(habit.id, dateUtils.fromYMD(k));
                    refresh();
                  }} onMonthChange={(m) => setMonthAnchor(m)} className="rounded-md" />
              </div>
              <div className="mt-4 sm:mt-0 min-w-[220px] space-y-2">
                <div className={`text-sm ${accent.text}`}>Tip: Tap days on the calendar to mark/unmark. Use Note to add mood/notes.</div>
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