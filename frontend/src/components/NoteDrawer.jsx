import React, { useState } from "react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "./ui/drawer";
import { Button } from "./ui/button";
import { Calendar } from "./ui/calendar";
import { Textarea } from "./ui/textarea";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import { Label } from "./ui/label";
import { setDayMeta, dateUtils } from "../mock/mock";
import { StickyNote } from "lucide-react";

const moods = [
  { v: "😀", label: "Great" },
  { v: "🙂", label: "Good" },
  { v: "😐", label: "Okay" },
  { v: "😕", label: "Low" },
  { v: "😢", label: "Bad" },
];

export default function NoteDrawer({ habitId, onSaved }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(new Date());
  const [note, setNote] = useState("");
  const [mood, setMood] = useState("");

  const save = async () => {
    await setDayMeta(habitId, date, { note, mood, checked: true });
    setOpen(false);
    onSaved && onSaved();
  };

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button variant="outline" className="inline-flex gap-2"><StickyNote size={16}/> Note</Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Add note & mood</DrawerTitle>
        </DrawerHeader>
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-md border p-2">
            <Calendar mode="single" selected={date} onSelect={setDate} className="rounded-md" />
          </div>
          <div className="space-y-3">
            <div>
              <div className="text-xs mb-1">Mood</div>
              <RadioGroup onValueChange={setMood} value={mood} className="flex gap-2">
                {moods.map((m) => (
                  <div key={m.v} className="flex items-center gap-1">
                    <RadioGroupItem id={`m-${m.v}`} value={m.v} />
                    <Label htmlFor={`m-${m.v}`}>{m.v}</Label>
                  </div>
                ))}
              </RadioGroup>
            </div>
            <div>
              <div className="text-xs mb-1">Note</div>
              <Textarea value={note} onChange={(e)=> setNote(e.target.value)} placeholder={`Thoughts for ${dateUtils.toYMD(date)}`} rows={6} />
            </div>
            <div className="flex justify-end">
              <Button onClick={save} className="bg-emerald-600 hover:bg-emerald-700 text-white">Save</Button>
            </div>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}