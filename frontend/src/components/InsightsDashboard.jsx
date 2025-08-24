import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { ScrollArea } from "./ui/scroll-area";
import { getAllData, dateUtils } from "../mock/mock";

const accent = {
  text: "text-emerald-700 dark:text-emerald-300",
  tile: [
    "bg-gray-200 dark:bg-gray-700",
    "bg-emerald-100 dark:bg-emerald-900/40",
    "bg-emerald-200 dark:bg-emerald-900/60",
    "bg-emerald-300 dark:bg-emerald-900/80",
    "bg-emerald-400 dark:bg-emerald-800",
  ],
};

function useLastNDays(n) {
  return useMemo(() => {
    const days = [];
    const now = dateUtils.startOfDay(dateUtils.today());
    for (let i = n - 1; i >= 0; i--) days.push(dateUtils.addDays(now, -i));
    return days;
  }, [n]);
}

export default function InsightsDashboard() {
  const [db, setDb] = useState(null);
  const days30 = useLastNDays(30);

  useEffect(() => { (async () => setDb(await getAllData()))(); }, []);

  const { grid, goalSummary } = useMemo(() => {
    if (!db) return { grid: [], goalSummary: [] };
    const totalHabits = db.habits.filter(h => !h.archived).length || 1;
    const grid = days30.map(d => {
      const ymd = dateUtils.toYMD(d);
      let count = 0;
      db.habits.forEach(h => { if (!h.archived && db.checkins[h.id]?.[ymd]) count += 1; });
      const ratio = count / totalHabits; // 0..1
      let level = 0;
      if (ratio > 0.8) level = 4; else if (ratio > 0.6) level = 3; else if (ratio > 0.3) level = 2; else if (ratio > 0) level = 1; else level = 0;
      return { date: d, level, count, total: totalHabits };
    });

    const now = dateUtils.startOfDay(dateUtils.today());
    const week = [];
    for (let i = 6; i >= 0; i--) week.push(dateUtils.toYMD(dateUtils.addDays(now, -i)));
    const goalSummary = db.habits.map(h => {
      const done = week.filter(k => db.checkins[h.id]?.[k]).length;
      return { id: h.id, name: h.name, goal: h.goalPerWeek || 5, done, archived: h.archived };
    }).filter(x => !x.archived);

    return { grid, goalSummary };
  }, [db, days30]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Insights</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="text-sm font-medium mb-2">Last 30 days</div>
          <ScrollArea className="w-full">
            <div className="grid gap-1 pb-1 pr-2" style={{ display: 'grid', gridTemplateColumns: 'repeat(30, minmax(10px, 1fr))', minWidth: 30 * 14 }}>
              {grid.map((g) => (
                <div key={dateUtils.toYMD(g.date)} className={`h-4 rounded ${accent.tile[g.level]}`} title={`${g.count}/${g.total} on ${g.date.toLocaleDateString()}`} />
              ))}
            </div>
          </ScrollArea>
        </div>
        <div>
          <div className="text-sm font-medium mb-2">Weekly goals</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {goalSummary.map((g) => (
              <div key={g.id} className="text-xs rounded-md border p-2 flex items-center justify-between">
                <span className="truncate mr-3">{g.name}</span>
                <span className={`font-medium ${accent.text}`}>{Math.min(g.done, g.goal)} / {g.goal}</span>
              </div>
            ))}
            {goalSummary.length === 0 && <div className="text-sm opacity-70">No active habits.</div>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}