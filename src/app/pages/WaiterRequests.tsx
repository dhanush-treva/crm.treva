import { useState, useEffect } from "react";
import { Bell, CheckCircle, Clock, AlertCircle, ChefHat, Wine } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import {
  DISPATCH_NOTIFICATIONS, type DispatchNotification,
  acknowledgeNotification, subscribeToStore,
} from "../../lib/posStore";

// Static service requests start empty; populated by real waiter calls
const STATIC_REQUESTS: UIRequest[] = [];

interface UIRequest {
  id: string;
  table: string;
  type: string;
  message: string;
  time: string;
  status: "pending" | "in-progress" | "completed";
  priority: "high" | "medium" | "low";
  isDispatch?: boolean;
  dispatchType?: "KOT" | "BOT";
}

const priorityColors: Record<string, string> = {
  high:   "bg-red-100   text-red-700   border-red-200",
  medium: "bg-amber-100 text-amber-700 border-amber-200",
  low:    "bg-green-100 text-green-700 border-green-200",
};

const statusColors: Record<string, string> = {
  pending:       "bg-yellow-100 text-yellow-700",
  "in-progress": "bg-blue-100   text-blue-700",
  completed:     "bg-green-100  text-green-700",
};

function formatTime(ts: number) {
  const diffMs  = Date.now() - ts;
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1)  return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  return `${Math.floor(diffMin / 60)}h ago`;
}

export function WaiterRequests() {
  const [filter, setFilter]   = useState("all");
  const [staticReqs, setStaticReqs] = useState<UIRequest[]>(
    STATIC_REQUESTS.map(r => ({ ...r, status: r.status as UIRequest["status"], priority: r.priority as UIRequest["priority"] }))
  );
  const [, setTick] = useState(0);

  // Re-render whenever posStore changes (new dispatch notifications)
  useEffect(() => {
    const unsub = subscribeToStore(() => setTick(t => t + 1));
    return unsub;
  }, []);

  // Build dispatch requests from posStore
  const dispatchRequests: UIRequest[] = DISPATCH_NOTIFICATIONS.map(n => ({
    id:           `dispatch-${n.id}`,
    table:        n.table,
    type:         n.type === "KOT" ? "🍽️ Food Ready" : "🍹 Drinks Ready",
    message:      `${n.id} · ${n.items.slice(0, 2).join(", ")}${n.items.length > 2 ? ` +${n.items.length - 2} more` : ""} — ready to serve`,
    time:         formatTime(n.dispatchedAt),
    status:       n.acknowledged ? "completed" : "pending",
    priority:     "high",
    isDispatch:   true,
    dispatchType: n.type,
  }));

  const allRequests: UIRequest[] = [...dispatchRequests, ...staticReqs];
  const filtered = filter === "all" ? allRequests : allRequests.filter(r => r.status === filter);
  const pendingCount = allRequests.filter(r => r.status === "pending").length;
  const newDispatches = DISPATCH_NOTIFICATIONS.filter(n => !n.acknowledged).length;

  function handleDone(req: UIRequest) {
    if (req.isDispatch) {
      const notifId = req.id.replace("dispatch-", "");
      acknowledgeNotification(notifId);
    } else {
      setStaticReqs(prev => prev.map(r => r.id === req.id ? { ...r, status: "completed" } : r));
    }
  }

  function handleAssign(req: UIRequest) {
    setStaticReqs(prev => prev.map(r => r.id === req.id ? { ...r, status: "in-progress" } : r));
  }

  function markAllDone() {
    DISPATCH_NOTIFICATIONS.forEach(n => { if (!n.acknowledged) acknowledgeNotification(n.id); });
    setStaticReqs(prev => prev.map(r => ({ ...r, status: "completed" as const })));
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Waiter Requests</h1>
          <p className="text-muted-foreground text-sm mt-1">Real-time requests from tables & kitchen</p>
        </div>
        <div className="flex items-center gap-2">
          {newDispatches > 0 && (
            <Badge className="bg-green-100 text-green-700 gap-1 animate-pulse">
              <ChefHat className="w-3 h-3" />{newDispatches} Food Ready
            </Badge>
          )}
          {pendingCount > 0 && (
            <Badge className="bg-red-100 text-red-700 gap-1">
              <AlertCircle className="w-3 h-3" />{pendingCount} Pending
            </Badge>
          )}
          <Button variant="outline" size="sm" onClick={markAllDone}>Mark All Done</Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Pending",     value: allRequests.filter(r => r.status === "pending").length,       color: "text-yellow-600" },
          { label: "In Progress", value: allRequests.filter(r => r.status === "in-progress").length,   color: "text-blue-600"   },
          { label: "Completed",   value: allRequests.filter(r => r.status === "completed").length,     color: "text-green-600"  },
          { label: "Food Ready",  value: DISPATCH_NOTIFICATIONS.filter(n => !n.acknowledged).length,   color: "text-orange-600" },
        ].map(stat => (
          <Card key={stat.label} className="shadow-sm">
            <CardContent className="pt-4 pb-4">
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className={`text-2xl font-bold mt-1 ${stat.color}`}>{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex gap-2">
        {["all", "pending", "in-progress", "completed"].map(s => (
          <Button key={s} variant={filter === s ? "default" : "outline"} size="sm" onClick={() => setFilter(s)} className="capitalize">
            {s === "all" ? "All" : s}
          </Button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <CheckCircle className="w-10 h-10 mx-auto mb-2 text-green-400" />
            <p className="font-medium">All caught up!</p>
          </div>
        )}
        {filtered.map(req => (
          <Card key={req.id}
            className={`shadow-sm border-l-4 transition-all
              ${req.isDispatch && req.status === "pending"
                ? "border-l-green-500 bg-green-50/30"
                : req.priority === "high" ? "border-l-red-400"
                : req.priority === "medium" ? "border-l-amber-400"
                : "border-l-green-400"}`}>
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center
                    ${req.isDispatch && req.dispatchType === "KOT" ? "bg-orange-100" :
                      req.isDispatch ? "bg-purple-100" : "bg-primary/10"}`}>
                    {req.isDispatch && req.dispatchType === "KOT"
                      ? <ChefHat className="w-5 h-5 text-orange-600" />
                      : req.isDispatch
                      ? <Wine className="w-5 h-5 text-purple-600" />
                      : <Bell className="w-5 h-5 text-primary" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">{req.table}</span>
                      <span className="text-sm text-muted-foreground">·</span>
                      <span className="text-sm font-medium">{req.type}</span>
                      <Badge variant="outline" className={`text-xs ${priorityColors[req.priority]}`}>{req.priority}</Badge>
                      {req.isDispatch && (
                        <Badge className="text-xs bg-green-100 text-green-700 border-green-200">Kitchen Dispatched</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">{req.message}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <Badge className={`text-xs ${statusColors[req.status]}`}>{req.status}</Badge>
                    <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />{req.time}
                    </p>
                  </div>
                  {req.status !== "completed" && (
                    <div className="flex gap-2">
                      {req.status === "pending" && !req.isDispatch && (
                        <Button size="sm" variant="outline" onClick={() => handleAssign(req)}>Assign</Button>
                      )}
                      <Button size="sm" className="gap-1" onClick={() => handleDone(req)}>
                        <CheckCircle className="w-3.5 h-3.5" />Done
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
