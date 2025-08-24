import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Separator } from "./ui/separator";
import { toggleCheckin, listHabits, isScheduled, dateUtils, getCheckins } from "../mock/mock";

export default function TodayView() {
  const [items, setItems] = useState([]);

  const refresh = async () => {
    const list = await listHabits();
    const today = dateUtils.startOfDay(dateUtils.today());
    const filtered = [];
    for (const h of list) {
      if (isScheduled(h, today)) {
        const c = await getCheckins(h.id);
        const ymd = dateUtils.toYMD(today);
        filtered.push({ id: h.id, name: h.name, checked: !!c[ymd] });
      }
    }
    setItems(filtered);
  };

  useEffect(() => { refresh(); }, []);

  const toggle = async (id) => {
    await toggleCheckin(id, new Date());
    refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Today</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 && <div className="text-sm opacity-70">No habits scheduled today.</div>}
        <div className="flex flex-col gap-2">
          {items.map((i) => (
            <div key={i.id} className="flex items-center justify-between rounded-md border p-2">
              <div className="text-sm">{i.name}</div>
              <Button onClick={() => toggle(i.id)} className={`${i.checked ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''}`} variant={i.checked ? 'default' : 'outline'}>
                {i.checked ? 'Done' : 'Mark'}
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}