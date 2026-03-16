import {
  TrendingUp, TrendingDown, ShoppingBag, Users, DollarSign,
  Package, AlertTriangle, ChefHat, Calendar, Clock,
  ArrowUpRight, ArrowDownRight, Minus, RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { useAuth } from "../context/AuthContext";
import { useOutlet } from "../context/OutletContext";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

// ── Types ─────────────────────────────────────────────────────────────────────
type Period = "today" | "this_week" | "this_month";

interface KpiData {
  revenue: number;
  covers: number;
  orders: number;
  tableCount: number;
  availableTables: number;
  occupiedTables: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function pctChange(current: number, prev: number) {
  return prev === 0 ? 0 : ((current - prev) / prev) * 100;
}

function DeltaBadge({ current, prev }: { current: number; prev: number }) {
  const pct = pctChange(current, prev);
  const abs = Math.abs(pct).toFixed(1);
  if (pct > 0.4)  return <span className="flex items-center gap-0.5 text-sm text-green-600 font-medium"><ArrowUpRight className="w-4 h-4" />+{abs}%</span>;
  if (pct < -0.4) return <span className="flex items-center gap-0.5 text-sm text-red-600 font-medium"><ArrowDownRight className="w-4 h-4" />-{abs}%</span>;
  return <span className="flex items-center gap-0.5 text-sm text-muted-foreground font-medium"><Minus className="w-3 h-3" />{abs}%</span>;
}

function PeriodFilter({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const opts: { key: Period; label: string }[] = [
    { key: "today",      label: "Today" },
    { key: "this_week",  label: "This Week" },
    { key: "this_month", label: "This Month" },
  ];
  return (
    <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
      {opts.map((o) => (
        <button key={o.key} onClick={() => onChange(o.key)}
          className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${value === o.key ? "bg-white shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function KpiCard({ icon: Icon, label, value, current, prev, compareLabel, iconColor = "text-muted-foreground", loading }: {
  icon: React.ElementType; label: string; value: string;
  current: number; prev: number; compareLabel: string; iconColor?: string; loading?: boolean;
}) {
  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        <Icon className={`w-4 h-4 ${iconColor}`} />
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="h-8 w-24 bg-muted animate-pulse rounded" />
        ) : (
          <>
            <div className="text-2xl font-semibold">{value}</div>
            <div className="flex items-center gap-1.5 mt-1">
              <DeltaBadge current={current} prev={prev} />
              <span className="text-sm text-muted-foreground">{compareLabel}</span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ── Period date ranges ────────────────────────────────────────────────────────
function getPeriodRange(period: Period): { from: string; fromPrev: string; toPrev: string } {
  const now   = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (period === "today") {
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    return {
      from:     today.toISOString(),
      fromPrev: yesterday.toISOString(),
      toPrev:   today.toISOString(),
    };
  }
  if (period === "this_week") {
    const startOfWeek = new Date(today); startOfWeek.setDate(today.getDate() - today.getDay());
    const prevWeekStart = new Date(startOfWeek); prevWeekStart.setDate(startOfWeek.getDate() - 7);
    return {
      from:     startOfWeek.toISOString(),
      fromPrev: prevWeekStart.toISOString(),
      toPrev:   startOfWeek.toISOString(),
    };
  }
  // this_month
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return {
    from:     startOfMonth.toISOString(),
    fromPrev: prevMonthStart.toISOString(),
    toPrev:   startOfMonth.toISOString(),
  };
}

// ── Main Component ────────────────────────────────────────────────────────────
export function Dashboard() {
  const { authUser } = useAuth();
  const { currentOutlet } = useOutlet();
  const restaurantId = currentOutlet?.id;

  const [period, setPeriod] = useState<Period>("today");
  const [kpi, setKpi]       = useState<KpiData>({ revenue: 0, covers: 0, orders: 0, tableCount: 0, availableTables: 0, occupiedTables: 0 });
  const [prevKpi, setPrevKpi] = useState<KpiData>({ revenue: 0, covers: 0, orders: 0, tableCount: 0, availableTables: 0, occupiedTables: 0 });
  const [loading, setLoading] = useState(true);
  const [inventoryAlerts, setInventoryAlerts] = useState<{ id: string; name: string; stock: number; reorder_level: number; unit: string }[]>([]);
  const [liveActiveOrders, setLiveActiveOrders] = useState(0);
  const [livePendingBills, setLivePendingBills] = useState(0);
  const [liveKOTCount, setLiveKOTCount]         = useState(0);
  const [liveBOTCount, setLiveBOTCount]         = useState(0);

  // ── Fetch KPI data ──────────────────────────────────────────────────────
  async function fetchKpi() {
    if (!restaurantId) return;
    setLoading(true);

    const { from, fromPrev, toPrev } = getPeriodRange(period);

    // Current period visits
    const { data: currentVisits } = await supabase
      .from("visits")
      .select("id, pax, total_amount")
      .eq("restaurant_id", restaurantId)
      .gte("checkin_at", from);

    // Previous period visits
    const { data: prevVisits } = await supabase
      .from("visits")
      .select("id, pax, total_amount")
      .eq("restaurant_id", restaurantId)
      .gte("checkin_at", fromPrev)
      .lt("checkin_at", toPrev);

    // Orders (current)
    const { data: currentOrders } = await supabase
      .from("orders")
      .select("id, visits!inner(restaurant_id, checkin_at)")
      .eq("visits.restaurant_id", restaurantId)
      .gte("created_at", from);

    // Orders (prev)
    const { data: prevOrders } = await supabase
      .from("orders")
      .select("id, visits!inner(restaurant_id, checkin_at)")
      .eq("visits.restaurant_id", restaurantId)
      .gte("created_at", fromPrev)
      .lt("created_at", toPrev);

    // Tables
    const { data: tableData } = await supabase
      .from("dining_tables")
      .select("id, status")
      .eq("restaurant_id", restaurantId);

    // Inventory alerts
    const { data: invData } = await supabase
      .from("inventory_items")
      .select("id, name, stock, reorder_level, unit")
      .eq("restaurant_id", restaurantId)
      .filter("stock", "lte", "reorder_level");

    // Live active visits (occupied tables) from DB
    const { data: activeVisits } = await supabase
      .from("visits")
      .select("id, payment_status")
      .eq("restaurant_id", restaurantId)
      .eq("status", "active");

    // Live active orders from DB
    const { data: liveOrders } = await supabase
      .from("orders")
      .select("id, status, visit_id")
      .eq("status", "active");

    const activeVisitIds = new Set((activeVisits ?? []).map(v => v.id));
    const activeOrdersForOutlet = (liveOrders ?? []).filter(o => activeVisitIds.has(o.visit_id));

    setLiveActiveOrders((activeVisits ?? []).length);
    setLivePendingBills((activeVisits ?? []).filter(v => v.payment_status === "pending").length);
    // KOTs and BOTs are tracked via posStore when kitchens page is open; show order count as proxy
    setLiveKOTCount(activeOrdersForOutlet.length);
    setLiveBOTCount(0);


    const pv = prevVisits ?? [];
    const tb = tableData ?? [];

    setKpi({
      revenue:         cv.reduce((s, v) => s + (v.total_amount || 0), 0),
      covers:          cv.reduce((s, v) => s + (v.pax || 0), 0),
      orders:          (currentOrders ?? []).length,
      tableCount:      tb.length,
      availableTables: tb.filter((t) => t.status === "available").length,
      occupiedTables:  tb.filter((t) => t.status === "occupied").length,
    });

    setPrevKpi({
      revenue:         pv.reduce((s, v) => s + (v.total_amount || 0), 0),
      covers:          pv.reduce((s, v) => s + (v.pax || 0), 0),
      orders:          (prevOrders ?? []).length,
      tableCount:      tb.length,
      availableTables: tb.filter((t) => t.status === "available").length,
      occupiedTables:  tb.filter((t) => t.status === "occupied").length,
    });

    setInventoryAlerts(
      (invData ?? []).map((i) => ({ id: i.id, name: i.name, stock: i.stock, reorder_level: i.reorder_level, unit: i.unit }))
    );

    setLoading(false);
  }

  useEffect(() => { fetchKpi(); }, [restaurantId, period]);

  const compareLabel = period === "today" ? "vs Yesterday" : period === "this_week" ? "vs Last Week" : "vs Last Month";
  const periodLabel  = period === "today" ? "Today" : period === "this_week" ? "This Week" : "This Month";
  const avgCover     = kpi.covers > 0 ? Math.round(kpi.revenue / kpi.covers) : 0;
  const avgCoverPrev = prevKpi.covers > 0 ? Math.round(prevKpi.revenue / prevKpi.covers) : 0;

  if (!restaurantId) {
    return (
      <div className="p-6 flex items-center justify-center min-h-64">
        <p className="text-muted-foreground">No outlet selected. Please select an outlet first.</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-semibold text-foreground">Overview</h1>
          <p className="text-muted-foreground mt-1">
            {currentOutlet?.name} · Live data
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchKpi} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} />Refresh
          </Button>
        </div>
      </div>

      {/* Period Filter */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="w-4 h-4" />
          <span>Showing <strong className="text-foreground">{periodLabel}</strong> · {compareLabel}</span>
        </div>
        <PeriodFilter value={period} onChange={setPeriod} />
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard icon={DollarSign} label="Total Revenue"       value={`₹${kpi.revenue.toLocaleString("en-IN")}`} current={kpi.revenue} prev={prevKpi.revenue} compareLabel={compareLabel} loading={loading} />
        <KpiCard icon={Users}      label="Total Pax"            value={kpi.covers.toLocaleString("en-IN")}         current={kpi.covers}  prev={prevKpi.covers}  compareLabel={compareLabel} iconColor="text-blue-500"   loading={loading} />
        <KpiCard icon={ShoppingBag} label="Total Orders"     value={kpi.orders.toLocaleString("en-IN")}         current={kpi.orders}  prev={prevKpi.orders}  compareLabel={compareLabel} iconColor="text-amber-500"  loading={loading} />
        <KpiCard icon={Package}    label="Avg Per Cost (APC)" value={`₹${avgCover}`}                             current={avgCover}    prev={avgCoverPrev}    compareLabel={compareLabel} iconColor="text-purple-500" loading={loading} />
      </div>

      {/* Table Status + Live Kitchen */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Table Status</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="grid grid-cols-3 gap-3">
                {[1,2,3].map((i) => <div key={i} className="h-20 bg-muted animate-pulse rounded-xl" />)}
              </div>
            ) : kpi.tableCount === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-8">No tables found in database.</p>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-50 rounded-xl p-4 text-center border border-slate-100">
                  <p className="text-3xl font-bold text-slate-600">{kpi.tableCount}</p>
                  <p className="text-sm font-medium text-slate-700 mt-1">Total Tables</p>
                </div>
                <div className="bg-green-50 rounded-xl p-4 text-center border border-green-100">
                  <p className="text-3xl font-bold text-green-600">{kpi.availableTables}</p>
                  <p className="text-sm font-medium text-green-700 mt-1">Available</p>
                </div>
                <div className="bg-orange-50 rounded-xl p-4 text-center border border-orange-100">
                  <p className="text-3xl font-bold text-orange-600">{kpi.occupiedTables}</p>
                  <p className="text-sm font-medium text-orange-700 mt-1">Occupied</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ChefHat className="w-5 h-5 text-orange-500" />
              Live Kitchen & Bar Status
              <span className="ml-auto flex items-center gap-1 text-xs text-green-600 font-medium">
                <Clock className="w-3 h-3" /> Live
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-orange-50 rounded-xl p-4 text-center border border-orange-100">
                <p className="text-3xl font-bold text-orange-600">{liveKOTCount}</p>
                <p className="text-sm font-medium text-orange-700 mt-1">Kitchen KOTs</p>
                <p className="text-xs text-muted-foreground">in preparation</p>
              </div>
              <div className="bg-purple-50 rounded-xl p-4 text-center border border-purple-100">
                <p className="text-3xl font-bold text-purple-600">{liveBOTCount}</p>
                <p className="text-sm font-medium text-purple-700 mt-1">Bar BOTs</p>
                <p className="text-xs text-muted-foreground">being prepared</p>
              </div>
              <div className="bg-blue-50 rounded-xl p-4 text-center border border-blue-100">
                <p className="text-3xl font-bold text-blue-600">{liveActiveOrders}</p>
                <p className="text-sm font-medium text-blue-700 mt-1">Active Covers</p>
                <p className="text-xs text-muted-foreground">on tables now</p>
              </div>
              <div className="bg-amber-50 rounded-xl p-4 text-center border border-amber-100">
                <p className="text-3xl font-bold text-amber-600">{livePendingBills}</p>
                <p className="text-sm font-medium text-amber-700 mt-1">Pending Bills</p>
                <p className="text-xs text-muted-foreground">awaiting settlement</p>
              </div>
            </div>
            <Button variant="outline" className="w-full mt-4" asChild>
              <a href="/kitchens">View Kitchen Display →</a>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Inventory Alerts */}
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Inventory Alerts
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              {[1,2,3].map((i) => <div key={i} className="h-12 bg-muted animate-pulse rounded-lg" />)}
            </div>
          ) : inventoryAlerts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              ✅ All inventory levels are healthy.
            </p>
          ) : (
            <div className="space-y-3">
              {inventoryAlerts.map((alert) => {
                const isCritical = alert.stock <= alert.reorder_level * 0.5;
                return (
                  <div key={alert.id} className="flex items-center justify-between p-3 rounded-lg border border-border">
                    <div>
                      <p className="font-medium">{alert.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {alert.stock} {alert.unit} remaining · reorder at {alert.reorder_level} {alert.unit}
                      </p>
                    </div>
                    <Badge variant={isCritical ? "destructive" : "secondary"}>
                      {isCritical ? "Critical" : "Low Stock"}
                    </Badge>
                  </div>
                );
              })}
              <Button variant="outline" className="w-full">View Full Inventory</Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary note */}
      {!loading && kpi.revenue === 0 && kpi.orders === 0 && (
        <Card className="shadow-sm border-dashed">
          <CardContent className="p-6 text-center text-muted-foreground">
            <p className="text-sm">No visits or orders recorded for <strong>{periodLabel}</strong>.</p>
            <p className="text-xs mt-1">Data will appear here as visits and orders are created in the database.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
