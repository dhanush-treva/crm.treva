import { useState, useEffect, useCallback } from "react";
import {
  ChefHat, Clock, CheckCircle, Flame,
  Settings, Wine, Bell, AlertTriangle,
} from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "../components/ui/dialog";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { supabase } from "../../lib/supabase";
import { useOutlet } from "../context/OutletContext";
import {
  updateLiveKOT, addDispatchNotification, LIVE_KOTS,
  type LiveKOT,
} from "../../lib/posStore";

// ── DB → LiveKOT mapper ───────────────────────────────────────────────────────

function dbRowToLiveKOT(row: any): LiveKOT {
  // Build item label from menu_item name and qty
  const itemName = row.menu_items?.name ?? "Item";
  const items: string[] = [`${itemName} x${row.qty ?? 1}`];

  // Determine KOT vs BOT from order_type
  const isBot = (row.order_type ?? "").toLowerCase().includes("bar") ||
                (row.order_type ?? "").toLowerCase().includes("bot");
  const kotType = isBot ? "BOT" : "KOT";

  // Get table info from visit → dining_table → section
  const tableCode    = row.visits?.dining_tables?.code ?? "—";
  const sectionName  = row.visits?.dining_tables?.sections?.name ?? "—";

  return {
    id:            `${kotType}-${String(row.id).padStart(4, "0")}`,
    _dbId:         row.id,
    type:          kotType as "KOT" | "BOT",
    table:         tableCode,
    section:       sectionName,
    items,
    status:        dbStatusToUi(row.status),
    priority:      false,
    startedAt:     new Date(row.created_at).getTime(),
    targetMinutes: isBot ? 10 : 15,
    waiter:        "—",
    orderId:       String(row.visit_id),
  } as LiveKOT & { _dbId: number };
}

function dbStatusToUi(s: string): LiveKOT["status"] {
  switch (s) {
    case "active":      return "pending";
    case "PENDING":     return "pending";
    case "IN_PROGRESS": return "in-progress";
    case "READY":       return "ready";
    case "DISPATCHED":  return "dispatched";
    case "DONE":        return "dispatched";
    default:            return "pending";
  }
}

function uiStatusToDb(s: LiveKOT["status"]): string {
  switch (s) {
    case "pending":     return "active";
    case "in-progress": return "active";
    case "preparing":   return "active";
    case "ready":       return "active";
    case "dispatched":  return "active";
    default:            return "active";
  }
}

// ── Styles ────────────────────────────────────────────────────────────────────

const KOT_ALERT_STYLES = `
@keyframes kot-blink {
  0%, 100% { outline-color: transparent; }
  50% { outline-color: #ef4444; }
}
.kot-alert {
  will-change: transform; transform: translateZ(0);
  animation: kot-blink 2s ease-in-out infinite;
  outline: 2px solid transparent;
}
.kot-alert-urgent {
  will-change: transform; transform: translateZ(0);
  animation: kot-blink 1s ease-in-out infinite;
  outline: 2px solid transparent;
  box-shadow: 0 0 12px rgba(239, 68, 68, 0.3);
}
`;

const kotBadgeStyle: Record<string, { bg: string; text: string }> = {
  pending:       { bg: "bg-yellow-50",  text: "text-yellow-700"  },
  "in-progress": { bg: "bg-blue-50",    text: "text-blue-700"    },
  ready:         { bg: "bg-green-50",   text: "text-green-700"   },
  preparing:     { bg: "bg-purple-50",  text: "text-purple-700"  },
  dispatched:    { bg: "bg-slate-100",  text: "text-slate-600"   },
};

// ── KOT / BOT Card ────────────────────────────────────────────────────────────

function KOTCard({ item, type, onStatusChange }: {
  item: LiveKOT & { _dbId?: number };
  type: "kot" | "bot";
  onStatusChange: (id: string, status: LiveKOT["status"]) => void;
}) {
  const [now, setNow] = useState(Date.now());
  const [showLateDialog, setShowLateDialog] = useState(false);
  const [lateReasonInput, setLateReasonInput] = useState("");
  const [lateReason, setLateReason] = useState("");
  const [markedLateAt, setMarkedLateAt] = useState<number | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const isBot     = type === "bot";
  const elapsed   = (now - item.startedAt) / 60_000;
  const remaining = item.targetMinutes - elapsed;

  type TimerState = "ready" | "in-prep" | "delayed";
  const timerState: TimerState =
    item.status === "ready" || item.status === "dispatched" ? "ready" :
    elapsed < item.targetMinutes ? "in-prep" : "delayed";

  const snoozeActive = markedLateAt !== null && (now - markedLateAt) <  5 * 60_000;
  const escalated    = markedLateAt !== null && (now - markedLateAt) >= 5 * 60_000;
  const alertActive  = timerState === "delayed" && !snoozeActive;

  const borderColor =
    timerState === "ready"   ? "border-l-green-400"  :
    timerState === "in-prep" ? "border-l-yellow-400" : "border-l-red-500";

  const cardAnim =
    alertActive && escalated  ? "ring-2 ring-red-600 shadow-md shadow-red-200" :
    alertActive               ? "ring-1 ring-red-400"                           : "";

  const timerLabel =
    timerState === "ready"   ? "✅ READY"                                             :
    timerState === "in-prep" ? `🟡 IN PREP · ${Math.ceil(remaining)}m left`          :
                               `🔴 DELAYED · +${Math.floor(elapsed - item.targetMinutes)}m`;

  const timerPillCls =
    timerState === "ready"   ? "text-green-700  bg-green-50  border border-green-200"  :
    timerState === "in-prep" ? "text-yellow-700 bg-yellow-50 border border-yellow-200" :
                               "text-red-700    bg-red-50    border border-red-300 font-semibold";

  const progressBarCls =
    timerState === "ready"   ? "bg-green-400"  :
    timerState === "in-prep" ? "bg-yellow-400" : "bg-red-500";

  const badge = kotBadgeStyle[item.status] ?? kotBadgeStyle["pending"];

  return (
    <>
      <Card className={`shadow-sm border-l-4 ${borderColor} ${cardAnim} transition-colors transition-shadow`} style={{ transform: "translateZ(0)" }}>
        <CardContent className="py-3 px-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`font-bold text-xs font-mono px-1.5 py-0.5 rounded ${isBot ? "bg-purple-100 text-purple-800" : "bg-orange-100 text-orange-800"}`}>
                {item.id}
              </span>
              {item.priority && (
                <Badge className="text-xs bg-red-100 text-red-700 border border-red-300 gap-0.5 px-1.5">
                  <Flame className="w-3 h-3" /> RUSH / VIP
                </Badge>
              )}
            </div>
            <Badge className={`text-xs capitalize ${badge.bg} ${badge.text}`}>{item.status}</Badge>
          </div>

          <div className="flex items-center justify-between mb-1">
            <p className="font-semibold text-sm">{item.table}</p>
            <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">{item.section}</span>
          </div>

          <ul className="space-y-0.5 mb-2">
            {item.items.map((it, i) => (
              <li key={i} className="text-xs text-muted-foreground flex items-center gap-1">
                <span className="w-1 h-1 rounded-full bg-muted-foreground flex-shrink-0" />{it}
              </li>
            ))}
          </ul>

          <div className={`inline-flex items-center gap-1 text-xs rounded-full px-2 py-0.5 mb-2 ${timerPillCls}`}>
            <Clock className="w-3 h-3" />{timerLabel}
          </div>

          <div className="mb-2">
            <div className="flex justify-between text-xs text-muted-foreground mb-0.5">
              <span>Elapsed: {Math.floor(elapsed)}m</span>
              <span>Target: {item.targetMinutes}m</span>
            </div>
            <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
              <div className={`h-full rounded-full transition-all ${progressBarCls}`}
                style={{ width: `${Math.min((elapsed / item.targetMinutes) * 100, 100)}%` }} />
            </div>
          </div>

          {snoozeActive && (
            <div className="mb-2 flex items-center gap-1.5 text-xs text-orange-700 bg-orange-50 border border-orange-200 rounded px-2 py-1">
              <AlertTriangle className="w-3 h-3 flex-shrink-0" />
              <span><strong>Marked Late</strong> · {lateReason}</span>
            </div>
          )}
          {escalated && (
            <div className="mb-2 flex items-center gap-1.5 text-xs text-red-700 bg-red-50 border border-red-300 rounded px-2 py-1 font-semibold kot-alert-urgent">
              <AlertTriangle className="w-3 h-3 flex-shrink-0" />
              ⚠️ Manager Notified
            </div>
          )}

          <div className="mt-2 pt-2 border-t flex items-center justify-between gap-1 flex-wrap">
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="w-3 h-3" />{Math.floor(elapsed)}m ago · {item.waiter}
            </span>
            <div className="flex gap-1 flex-wrap">
              {item.status === "pending" && (
                <Button size="sm" className="h-6 text-xs px-2" onClick={() => onStatusChange(item.id, "in-progress")}>Start</Button>
              )}
              {item.status === "in-progress" && (
                <Button size="sm" className="h-6 text-xs px-2 gap-1 bg-blue-600 hover:bg-blue-700" onClick={() => onStatusChange(item.id, "ready")}>
                  <CheckCircle className="w-3 h-3" />Ready
                </Button>
              )}
              {item.status === "preparing" && (
                <Button size="sm" className="h-6 text-xs px-2 gap-1 bg-purple-600 hover:bg-purple-700" onClick={() => onStatusChange(item.id, "ready")}>
                  <CheckCircle className="w-3 h-3" />Ready
                </Button>
              )}
              {item.status === "ready" && (
                <Button size="sm" className="h-6 text-xs px-2 gap-1 bg-green-600 hover:bg-green-700" onClick={() => onStatusChange(item.id, "dispatched")}>
                  <Bell className="w-3 h-3" />Dispatch → Waiter
                </Button>
              )}
              {timerState === "delayed" && !snoozeActive && item.status !== "dispatched" && (
                <Button size="sm" variant="outline"
                  className="h-6 text-xs px-2 border-red-400 text-red-600 hover:bg-red-50"
                  onClick={() => setShowLateDialog(true)}>
                  Mark Late
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showLateDialog} onOpenChange={setShowLateDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-4 h-4" /> Mark Order as Late
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <p className="text-sm text-muted-foreground">
              <strong>{item.id}</strong> · {item.table} — Enter a reason for the delay.
              The alert will snooze for <strong>5 minutes</strong>.
            </p>
            <div className="space-y-1">
              <Label className="text-xs">Reason for delay</Label>
              <Textarea rows={3} className="text-sm"
                placeholder="e.g. Ingredient not ready, Equipment issue…"
                value={lateReasonInput} onChange={e => setLateReasonInput(e.target.value)} />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowLateDialog(false)}>Cancel</Button>
            <Button size="sm" className="bg-red-600 hover:bg-red-700"
              onClick={() => { setMarkedLateAt(Date.now()); setLateReason(lateReasonInput); setLateReasonInput(""); setShowLateDialog(false); }}
              disabled={!lateReasonInput.trim()}>
              Confirm &amp; Snooze 5 min
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Page component ────────────────────────────────────────────────────────────

export function Kitchens() {
  const { currentOutlet } = useOutlet();
  const outletId = currentOutlet?.id ?? 0;

  const [kots, setKots] = useState<(LiveKOT & { _dbId: number })[]>([]);
  const [bots, setBots] = useState<(LiveKOT & { _dbId: number })[]>([]);

  const [activeKitchenStation, setActiveKitchenStation] = useState("All");
  const [activeBarStation,     setActiveBarStation]     = useState("All");

  // ── Fetch helper ────────────────────────────────────────────────────────────
  const fetchKots = useCallback(async () => {
    if (!outletId) return;
    const { data, error } = await supabase
      .from("orders")
      .select(`
        id, visit_id, menu_item_id, qty, status, created_at, order_type,
        menu_items ( name ),
        visits (
          id, table_id,
          dining_tables ( code, sections ( name ) )
        )
      `)
      .eq("status", "active")
      .order("created_at", { ascending: true });

    if (error) { console.error("kots fetch error", error); return; }
    const rows = (data ?? []).map(r => ({ ...dbRowToLiveKOT(r), _dbId: r.id }));

    setKots(rows.filter(r => r.type === "KOT") as (LiveKOT & { _dbId: number })[]);
    setBots(rows.filter(r => r.type === "BOT") as (LiveKOT & { _dbId: number })[]);

    // Keep posStore in sync so Dashboard KOT counters stay accurate
    LIVE_KOTS.length = 0;
    rows.forEach(r => LIVE_KOTS.push(r));
  }, [outletId]);

  // ── Initial load + Realtime subscription ────────────────────────────────────
  useEffect(() => {
    fetchKots();

    const channel = supabase
      .channel(`orders-kds-${outletId}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "orders",
      }, () => {
        // Re-fetch on any INSERT / UPDATE / DELETE
        fetchKots();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [outletId, fetchKots]);

  // ── Status change: write to DB, let Realtime re-fetch ───────────────────────
  async function handleStatusChange(id: string, newUiStatus: LiveKOT["status"]) {
    const item = [...kots, ...bots].find(k => k.id === id);
    if (!item) return;

    const dbStatus = uiStatusToDb(newUiStatus);
    const extra: Record<string, string> = {};
    // ready_at not in orders table
    // dispatched_at not in orders table

    // Optimistic UI update
    updateLiveKOT(id, { status: newUiStatus });
    if (item.type === "KOT") setKots(prev => prev.map(k => k.id === id ? { ...k, status: newUiStatus } : k));
    else                     setBots(prev => prev.map(b => b.id === id ? { ...b, status: newUiStatus } : b));

    await supabase
      .from("orders")
      .update({ status: dbStatus, ...extra })
      .eq("id", item._dbId);

    if (newUiStatus === "dispatched") {
      addDispatchNotification({ ...item, status: "dispatched" });
    }
  }

  const filteredKOTs = activeKitchenStation === "All" ? kots : kots.filter(k => k.section === activeKitchenStation);
  const filteredBOTs = activeBarStation     === "All" ? bots : bots.filter(b => b.section === activeBarStation);

  return (
    <div className="p-6 space-y-5">
      <style>{KOT_ALERT_STYLES}</style>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Kitchens & Bar</h1>
          <p className="text-muted-foreground text-sm mt-1">Live KOT display (Kitchen) · Live BOT display (Bar)</p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5"><Settings className="w-3.5 h-3.5" />Settings</Button>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <Card className="shadow-sm border-l-4 border-l-orange-400">
          <CardContent className="py-3 px-4">
            <p className="text-xs text-muted-foreground">Kitchen KOTs</p>
            <p className="text-2xl font-bold text-orange-600">{kots.length}</p>
            <p className="text-xs text-muted-foreground">{kots.filter(k => k.status === "ready").length} ready to dispatch</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm border-l-4 border-l-purple-400">
          <CardContent className="py-3 px-4">
            <p className="text-xs text-muted-foreground">Bar BOTs</p>
            <p className="text-2xl font-bold text-purple-600">{bots.length}</p>
            <p className="text-xs text-muted-foreground">{bots.filter(b => b.status === "ready").length} ready to serve</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm border-l-4 border-l-yellow-400">
          <CardContent className="py-3 px-4">
            <p className="text-xs text-muted-foreground">Pending</p>
            <p className="text-2xl font-bold text-yellow-600">
              {kots.filter(k => k.status === "pending").length + bots.filter(b => b.status === "pending" || b.status === "preparing").length}
            </p>
            <p className="text-xs text-muted-foreground">awaiting prep</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm border-l-4 border-l-red-400">
          <CardContent className="py-3 px-4">
            <p className="text-xs text-muted-foreground">Priority / VIP</p>
            <p className="text-2xl font-bold text-red-600">{[...kots, ...bots].filter(k => k.priority).length}</p>
            <p className="text-xs text-muted-foreground">rush orders</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="kitchen">
        <TabsList>
          <TabsTrigger value="kitchen" className="gap-2">
            <ChefHat className="w-4 h-4" />
            🔴 Kitchen KOT
            <span className="bg-orange-100 text-orange-700 text-xs px-1.5 py-0.5 rounded-full font-bold">{kots.length}</span>
          </TabsTrigger>
          <TabsTrigger value="bar" className="gap-2">
            <Wine className="w-4 h-4" />
            🟣 Bar BOT
            <span className="bg-purple-100 text-purple-700 text-xs px-1.5 py-0.5 rounded-full font-bold">{bots.length}</span>
          </TabsTrigger>
        </TabsList>

        {/* ── KITCHEN KOT TAB ── */}
        <TabsContent value="kitchen" className="mt-4 space-y-4">
          <div className="flex gap-2 flex-wrap">
            {["All", "Indoor", "Terrace", "Bar Area", "Online"].map(n => (
              <Button key={n} size="sm" variant={activeKitchenStation === n ? "default" : "outline"} className="text-xs h-7"
                onClick={() => setActiveKitchenStation(n)}>{n}</Button>
            ))}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredKOTs.map(k => <KOTCard key={k.id} item={k} type="kot" onStatusChange={handleStatusChange} />)}
            {filteredKOTs.length === 0 && (
              <div className="col-span-4 text-center py-10 text-muted-foreground">
                <CheckCircle className="w-10 h-10 mx-auto mb-2 text-green-400" />
                <p>All clear — no pending KOTs</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ── BAR BOT TAB ── */}
        <TabsContent value="bar" className="mt-4 space-y-4">
          <div className="p-3 rounded-lg bg-purple-50 border border-purple-200 text-xs text-purple-700">
            🟣 <strong>Bar BOT (Bar Order Ticket)</strong> — Drink items fire a separate BOT to the bar. Bartender prepares; Dispatch notifies the waiter.
          </div>
          <div className="flex gap-2 flex-wrap">
            {["All", "Bar Area", "Indoor", "Terrace"].map(n => (
              <Button key={n} size="sm" variant={activeBarStation === n ? "default" : "outline"} className="text-xs h-7"
                onClick={() => setActiveBarStation(n)}>{n}</Button>
            ))}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredBOTs.map(b => <KOTCard key={b.id} item={b} type="bot" onStatusChange={handleStatusChange} />)}
            {filteredBOTs.length === 0 && (
              <div className="col-span-4 text-center py-10 text-muted-foreground">
                <CheckCircle className="w-10 h-10 mx-auto mb-2 text-green-400" />
                <p>All clear — no pending BOTs</p>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
