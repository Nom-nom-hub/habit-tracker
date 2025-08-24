import React, { useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Separator } from "./ui/separator";
import { Download, Upload, Save, RotateCcw, Trash2 } from "lucide-react";
import { useToast } from "../hooks/use-toast";
import { createBackupSnapshot, deleteBackup, exportDB, importDB, listBackups, restoreFromBackup } from "../mock/mock";

const accentBtn = "bg-emerald-600 hover:bg-emerald-700 text-white";

export default function BackupTools({ onAfterChange }) {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef(null);
  const { toast } = useToast();

  const refresh = async () => {
    const b = await listBackups();
    setBackups(b);
  };

  React.useEffect(() => { refresh(); }, []);

  const doExport = async () => {
    const json = await exportDB();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `habit-tracker-export-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Exported", description: "Your data JSON was downloaded." });
  };

  const doImport = async (file) => {
    if (!file) return;
    setLoading(true);
    const text = await file.text();
    const ok = await importDB(text);
    setLoading(false);
    if (ok) {
      toast({ title: "Imported", description: "Data replaced from file." });
      onAfterChange && onAfterChange();
      refresh();
    } else {
      toast({ title: "Import failed", description: "The file format was invalid." });
    }
  };

  const snapshot = async () => {
    setLoading(true);
    await createBackupSnapshot();
    setLoading(false);
    toast({ title: "Snapshot created", description: "Backup stored locally (max 10)." });
    refresh();
  };

  const restore = async (id) => {
    setLoading(true);
    const ok = await restoreFromBackup(id);
    setLoading(false);
    if (ok) {
      toast({ title: "Restored", description: "Backup restored successfully." });
      onAfterChange && onAfterChange();
    }
  };

  const removeBackup = async (id) => {
    await deleteBackup(id);
    toast({ title: "Deleted", description: "Backup removed." });
    refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Storage & Tools</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button onClick={doExport} className={`${accentBtn} inline-flex gap-2`}><Download size={16}/> Export JSON</Button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => doImport(e.target.files?.[0])} />
          <Button onClick={() => fileRef.current?.click()} variant="outline" className="inline-flex gap-2"><Upload size={16}/> Import JSON</Button>
          <Button onClick={snapshot} variant="outline" className="inline-flex gap-2"><Save size={16}/> Snapshot</Button>
        </div>
        <Separator />
        <div>
          <div className="text-sm font-medium mb-2">Backups</div>
          {backups.length === 0 && <div className="text-sm opacity-70">No backups yet. Create a snapshot.</div>}
          <div className="space-y-2">
            {backups.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-md border p-2">
                <div className="text-xs sm:text-sm">
                  <div className="font-medium">{new Date(b.ts).toLocaleString()}</div>
                  {b.label && <div className="opacity-70">{b.label}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => restore(b.id)} className={`${accentBtn} inline-flex gap-2`} disabled={loading}><RotateCcw size={14}/> Restore</Button>
                  <Button size="icon" variant="ghost" onClick={() => removeBackup(b.id)} aria-label="Delete backup"><Trash2 size={16}/></Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}