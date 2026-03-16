import { useState, useEffect, useCallback } from "react";
import { Download, Loader2, RefreshCw, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Badge } from "../components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { supabase } from "@/lib/supabase";
import { useAuth } from "../context/AuthContext";

// Uses only real tables:
// visits: id, restaurant_id, total_amount, payment_status, payment_type, checkin_at, checkout_at, pax
// orders: id, visit_id, menu_item_id, qty, status, order_type
// menu_items: id, name, category, price

interface SaleRow  { date: string; visits: number; revenue: number; paid: number; }
interface ItemRow  { name: string; category: string; qty: number; revenue: number; }

export function Reports() {
  const { selectedOutletId } = useAuth();
  const [loading,  setLoading]  = useState(true);
  const [sales,    setSales]    = useState<SaleRow[]>([]);
  const [items,    setItems]    = useState<ItemRow[]>([]);
  const [period,   setPeriod]   = useState<"today"|"week"|"month">("today");

  const load = useCallback(async () => {
    if (!selectedOutletId) return;
    setLoading(true);

    const now   = new Date();
    const start = new Date(now);
    if (period === "today") start.setHours(0, 0, 0, 0);
    else if (period === "week") start.setDate(now.getDate() - 6);
    else start.setDate(1);

    const [{ data: visitData }, { data: orderData }] = await Promise.all([
      supabase.from("visits")
        .select("id, total_amount, payment_status, checkin_at")
        .eq("restaurant_id", selectedOutletId)
        .gte("checkin_at", start.toISOString()),
      supabase.from("orders")
        .select("id, qty, menu_item_id, menu_items(name, category, price), visits!inner(restaurant_id)")
        .eq("visits.restaurant_id", selectedOutletId)
        .gte("created_at", start.toISOString()),
    ]);

    // Group visits by date
    const byDate: Record<string, SaleRow> = {};
    (visitData ?? []).forEach(v => {
      const d = new Date(v.checkin_at).toLocaleDateString("en-IN");
      if (!byDate[d]) byDate[d] = { date: d, visits: 0, revenue: 0, paid: 0 };
      byDate[d].visits++;
      byDate[d].revenue += v.total_amount ?? 0;
      if (v.payment_status === "paid") byDate[d].paid += v.total_amount ?? 0;
    });
    setSales(Object.values(byDate).sort((a, b) => b.date.localeCompare(a.date)));

    // Group orders by menu item
    const byItem: Record<number, ItemRow> = {};
    (orderData ?? []).forEach((o: any) => {
      if (!o.menu_item_id || !o.menu_items) return;
      const mid = o.menu_item_id;
      if (!byItem[mid]) byItem[mid] = { name: o.menu_items.name, category: o.menu_items.category ?? "—", qty: 0, revenue: 0 };
      byItem[mid].qty     += o.qty ?? 1;
      byItem[mid].revenue += (o.qty ?? 1) * (o.menu_items.price ?? 0);
    });
    setItems(Object.values(byItem).sort((a, b) => b.qty - a.qty));

    setLoading(false);
  }, [selectedOutletId, period]);

  useEffect(() => { load(); }, [load]);

  const totalRev  = sales.reduce((s, r) => s + r.revenue, 0);
  const totalPaid = sales.reduce((s, r) => s + r.paid, 0);
  const totalVisits = sales.reduce((s, r) => s + r.visits, 0);
  const fmt = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Reports</h1>
          <p className="text-muted-foreground mt-1">Based on visits and orders in your database</p>
        </div>
        <div className="flex gap-2">
          {(["today","week","month"] as const).map(p => (
            <Button key={p} size="sm" variant={period === p ? "default" : "outline"} onClick={() => setPeriod(p)}>
              {p === "today" ? "Today" : p === "week" ? "This Week" : "This Month"}
            </Button>
          ))}
          <Button variant="outline" size="icon" onClick={load} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
          <Loader2 className="w-5 h-5 animate-spin" /> Loading…
        </div>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: "Total Visits",   value: totalVisits },
              { label: "Total Revenue",  value: fmt(totalRev) },
              { label: "Collected",      value: fmt(totalPaid) },
            ].map(c => (
              <Card key={c.label} className="shadow-sm">
                <CardContent className="p-6">
                  <p className="text-sm text-muted-foreground">{c.label}</p>
                  <p className="text-2xl font-semibold mt-1">{c.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Tabs defaultValue="sales">
            <TabsList>
              <TabsTrigger value="sales">Sales Summary</TabsTrigger>
              <TabsTrigger value="items">Item Performance</TabsTrigger>
            </TabsList>

            <TabsContent value="sales">
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle>Daily Sales</CardTitle>
                </CardHeader>
                <CardContent>
                  {sales.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      <p>No visits in selected period.</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Visits</TableHead>
                          <TableHead>Revenue</TableHead>
                          <TableHead>Collected</TableHead>
                          <TableHead>Pending</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sales.map(row => (
                          <TableRow key={row.date}>
                            <TableCell>{row.date}</TableCell>
                            <TableCell>{row.visits}</TableCell>
                            <TableCell>{fmt(row.revenue)}</TableCell>
                            <TableCell className="text-green-600">{fmt(row.paid)}</TableCell>
                            <TableCell className="text-red-500">{fmt(row.revenue - row.paid)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="items">
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle>Item Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  {items.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      <p>No orders in selected period.</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Item</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Qty Sold</TableHead>
                          <TableHead>Revenue</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {items.map(row => (
                          <TableRow key={row.name}>
                            <TableCell className="font-medium">{row.name}</TableCell>
                            <TableCell><Badge variant="outline">{row.category}</Badge></TableCell>
                            <TableCell>{row.qty}</TableCell>
                            <TableCell>{fmt(row.revenue)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
