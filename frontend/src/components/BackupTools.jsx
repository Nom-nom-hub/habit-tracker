import React, { useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Separator } from "./ui/separator";
import { Download, Upload, Save, RotateCcw, Trash2, Eye, EyeOff, Lock } from "lucide-react";
import { useToast } from "../hooks/use-toast";
import {
  createBackupSnapshot,
  createEncryptedBackupSnapshot,
  deleteBackup,
  exportDB,
  importDB,
  listBackups,
  restoreFromBackup,
  getAllData,
} from "../mock/mock";
import { encryptJSON, decryptJSON, isEncryptedJSON } from "../lib/crypto";

const accentBtn = "bg-emerald-600 hover:bg-emerald-700 text-white";

export default function BackupTools({ onAfterChange }) {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [encrypt, setEncrypt] = useState(true);
  const [passcode, setPasscode] = useState("");
  const [showPass, setShowPass] = useState(false);
  const fileRef = useRef(null);
  const { toast } = useToast();

  const refresh = async () => {
    const b = await listBackups();
    setBackups(b);
  };

  React.useEffect(() => { refresh(); }, []);

  const requirePass = () => encrypt && passcode.trim().length < 4;

  const doExport = async () => {
    const json = await exportDB();
    let content = json;
    let filename = `habit-tracker-export-${new Date().toISOString().slice(0,10)}.json`;
    if (encrypt) {
      if (requirePass()) { toast({ title: "Enter passcode (min 4)" }); return; }
      const obj = JSON.parse(json);
      const encObj = await encryptJSON(passcode, obj);
      content = JSON.stringify(encObj);
      filename = filename.replace(".json", ".enc.json");
    }
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Exported", description: encrypt ? "Encrypted JSON downloaded" : "JSON downloaded" });
  };

  const doImport = async (file) => {
    if (!file) return;
    setLoading(true);
    const text = await file.text();
    try {
      const parsed = JSON.parse(text);
      if (isEncryptedJSON(parsed)) {
        if (passcode.trim().length < 4) { toast({ title: "Passcode required to decrypt" }); setLoading(false); return; }
        const data = await decryptJSON(passcode, parsed);
        const ok = await importDB(JSON.stringify(data));
        if (ok) { toast({ title: "Imported", description: "Encrypted file decrypted & restored." }); onAfterChange && onAfterChange(); }
      } else {
        const ok = await importDB(text);
        if (ok) { toast({ title: "Imported", description: "Data replaced from file." }); onAfterChange && onAfterChange(); }
      }
    } catch (e) {
      toast({ title: "Import failed", description: "Invalid file or wrong passcode." });
    }
    setLoading(false);
    refresh();
  };

  const snapshot = async () => {
    setLoading(true);
    if (encrypt) {
      if (requirePass()) { toast({ title: "Enter passcode (min 4)" }); setLoading(false); return; }
      const db = await getAllData();
      const encObj = await encryptJSON(passcode, db);
      await createEncryptedBackupSnapshot(encObj);
      toast({ title: "Encrypted snapshot created" });
    } else {
      await createBackupSnapshot();
      toast({ title: "Snapshot created" });
    }
    setLoading(false);
    refresh();
  };

  const restore = async (b) => {
    setLoading(true);
    let ok = false;
    if (b.enc || b.dataEnc) {
      if (passcode.trim().length < 4) { toast({ title: "Passcode required to restore" }); setLoading(false); return; }
      const data = await decryptJSON(passcode, b.dataEnc || b.data);
      ok = await importDB(JSON.stringify(data));
    } else {
      ok = await restoreFromBackup(b.id);
    }
    setLoading(false);
    if (ok) { toast({ title: "Restored" }); onAfterChange && onAfterChange(); }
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
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={doExport} className={`${accentBtn} inline-flex gap-2`}><Download size={16}/> Export JSON</Button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => doImport(e.target.files?.[0])} />
          <Button onClick={() => fileRef.current?.click()} variant="outline" className="inline-flex gap-2"><Upload size={16}/> Import JSON</Button>
          <Button onClick={snapshot} variant="outline" className="inline-flex gap-2" disabled={loading}><Save size={16}/> Snapshot</Button>
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs opacity-70 flex items-center gap-1"><Lock size={14}/> Encrypt</span>
            <label className="inline-flex items-center gap-2 text-xs">
              <input type="checkbox" checked={encrypt} onChange={(e)=>setEncrypt(e.target.checked)} />
              <span>on</span>
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                placeholder="passcode"
                value={passcode}
                onChange={(e)=>setPasscode(e.target.value)}
                className="border rounded-md px-2 py-1 text-xs w-32"
              />
              <button className="absolute right-1 top-1 text-gray-500" onClick={()=>setShowPass(!showPass)} aria-label="Show/Hide">
                {showPass ? <Eye size={14}/> : <EyeOff size={14}/>}
              </button>
            </div>
          </div>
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
                  <div className="opacity-70">{b.enc || b.dataEnc ? 'Encrypted' : 'Plain'}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => restore(b)} className={`${accentBtn} inline-flex gap-2`} disabled={loading}><RotateCcw size={14}/> Restore</Button>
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