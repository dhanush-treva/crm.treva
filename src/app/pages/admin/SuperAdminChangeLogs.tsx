// SuperAdminChangeLogs — Permanent audit trail of all CRM actions

import { useState, useEffect, useCallback } from "react";
import {
  History, RefreshCw, Download, Trash2, ChevronDown, ChevronUp,
  Filter, AlertCircle,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { Badge }  from "../../components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../../components/ui/alert-dialog";
import { getChangeLogs, deleteChangeLog, type CRMChangeLog } from "../../../lib/crmService";

// ── Module badge ──────────────────────────────────────────────────────────────
const MODULE_COLORS: Record<string, string> = {
  contact:  "bg-blue-100 text-blue-700 border-blue-200",
  account:  "bg-violet-100 text-violet-700 border-violet-200",
  deal:     "bg-amber-100 text-amber-700 border-amber-200",
  invoice:  "bg-green-100 text-green-700 border-green-200",
  settings: "bg-slate-100 text-slate-700 border-slate-200",
  support:  "bg-pink-100 text-pink-700 border-pink-200",
};

function ModuleBadge({ module }: { module: string }) {
  const cls = MODULE_COLORS[module.toLowerCase()] ?? "bg-gray-100 text-gray-600 border-gray-200";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${cls}`}>
      {module}
    </span>
  );
}

// ── Action badge ───────────────────────────────────────────────────────────────
const ACTION_COLORS: Record<string, string> = {
  created:        "bg-green-100 text-green-700 border-green-200",
  updated:        "bg-blue-100 text-blue-700 border-blue-200",
  deleted:        "bg-red-100 text-red-700 border-red-200",
  status_changed: "bg-amber-100 text-amber-700 border-amber-200",
};

function ActionBadge({ action }: { action: string }) {
  const cls = ACTION_COLORS[action.toLowerCase()] ?? "bg-gray-100 text-gray-600 border-gray-200";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {action.replace("_", " ")}
    </span>
  );
}

// ── Modules filter list ────────────────────────────────────────────────────────
const MODULE_OPTIONS = ["All", "contact", "account", "deal", "invoice", "settings", "support"];

export function SuperAdminChangeLogs() {
  const [logs,       setLogs]       = useState<CRMChangeLog[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [module,     setModule]     = useState("All");
  const [expanded,   setExpanded]   = useState<number | null>(null);
  const [deleting,   setDeleting]   = useState<number | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getChangeLogs(module === "All" ? undefined : module);
      setLogs(data);
    } catch {
      // noop
    } finally {
      setLoading(false);
    }
  }, [module]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const id = setInterval(loadLogs, 30_000);
    return () => clearInterval(id);
  }, [loadLogs]);

  const handleDelete = async (id: number) => {
    setDeleting(id);
    try {
      await deleteChangeLog(id);
      setLogs(prev => prev.filter(l => l.id !== id));
    } catch {
      // noop
    } finally {
      setDeleting(null);
    }
  };

  // ── Download as CSV (opens as PDF-like text file) ────────────────────────────
  const handleDownload = () => {
    const rows = [
      ["Timestamp", "Module", "Action", "Record Name", "Performed By", "Changes"],
      ...logs.map(l => [
        l.created_at ? new Date(l.created_at).toLocaleString("en-IN") : "",
        l.module,
        l.action,
        l.record_name ?? "",
        l.performed_by ?? "",
        l.changes ? JSON.stringify(l.changes) : "",
      ]),
    ];
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `crm_changelogs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <History className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Change Logs</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Permanent audit trail of all CRM actions</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline" size="sm" className="gap-1.5 text-xs h-8"
            onClick={loadLogs}
            disabled={loading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            variant="outline" size="sm" className="gap-1.5 text-xs h-8"
            onClick={handleDownload}
            disabled={logs.length === 0}
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV
          </Button>
        </div>
      </div>

      {/* ── Filter ─────────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2">
        <Filter className="w-4 h-4 text-muted-foreground" />
        <Select value={module} onValueChange={setModule}>
          <SelectTrigger className="h-8 w-40 text-sm">
            <SelectValue placeholder="Filter by module" />
          </SelectTrigger>
          <SelectContent>
            {MODULE_OPTIONS.map(m => (
              <SelectItem key={m} value={m} className="capitalize">{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {logs.length > 0 && (
          <span className="text-xs text-muted-foreground">{logs.length} entries</span>
        )}
      </div>

      {/* ── Table ──────────────────────────────────────────────────────────── */}
      <div className="border border-border rounded-xl overflow-hidden bg-card">
        {/* Header row */}
        <div className="grid grid-cols-[1fr_100px_110px_1fr_110px_40px] gap-2 px-4 py-2.5 bg-muted/40 text-xs font-semibold text-muted-foreground border-b border-border">
          <span>Timestamp</span>
          <span>Module</span>
          <span>Action</span>
          <span>Record Name</span>
          <span>Performed By</span>
          <span></span>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-muted-foreground">
            <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin opacity-40" />
            Loading change logs…
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center">
            <AlertCircle className="w-8 h-8 mx-auto mb-2 text-muted-foreground opacity-30" />
            <p className="text-sm text-muted-foreground">No change logs yet</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {logs.map(log => (
              <div key={log.id}>
                {/* Main row */}
                <div className="grid grid-cols-[1fr_100px_110px_1fr_110px_40px] gap-2 px-4 py-3 text-sm items-start hover:bg-muted/20 transition-colors">
                  {/* Timestamp */}
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {log.created_at
                        ? new Date(log.created_at).toLocaleString("en-IN", {
                            day: "2-digit", month: "short", year: "numeric",
                            hour: "2-digit", minute: "2-digit",
                          })
                        : "—"}
                    </p>
                  </div>

                  {/* Module */}
                  <ModuleBadge module={log.module} />

                  {/* Action */}
                  <ActionBadge action={log.action} />

                  {/* Record Name + changes expand */}
                  <div>
                    <p className="font-medium truncate">{log.record_name ?? "—"}</p>
                    {log.changes && Object.keys(log.changes).length > 0 && (
                      <button
                        onClick={() => setExpanded(expanded === log.id ? null : (log.id ?? null))}
                        className="flex items-center gap-0.5 text-xs text-primary mt-0.5 hover:underline"
                      >
                        {expanded === log.id ? (
                          <><ChevronUp className="w-3 h-3" /> hide changes</>
                        ) : (
                          <><ChevronDown className="w-3 h-3" /> show changes</>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Performed by */}
                  <p className="text-xs text-muted-foreground">{log.performed_by ?? "—"}</p>

                  {/* Delete */}
                  <div className="flex justify-center">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost" size="icon"
                          className="w-7 h-7 text-muted-foreground hover:text-destructive"
                          disabled={deleting === log.id}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Change Log?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will permanently remove this audit entry. This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => log.id && handleDelete(log.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>

                {/* Expanded changes JSON */}
                {expanded === log.id && log.changes && (
                  <div className="px-4 pb-3">
                    <pre className="bg-muted/50 text-xs rounded-lg px-3 py-2 overflow-x-auto max-h-40 text-muted-foreground">
                      {JSON.stringify(log.changes, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
