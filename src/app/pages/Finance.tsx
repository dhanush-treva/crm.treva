import { useState, useEffect, useCallback } from "react";
import { DollarSign, TrendingUp, TrendingDown, FileText, Loader2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { supabase } from "@/lib/supabase";
import { useAuth } from "../context/AuthContext";

// visits: id, restaurant_id, total_amount, payment_status, payment_type, checkin_at
interface MonthPoint { month: string; income: number; }

export function Finance() {
  const { selectedOutletId } = useAuth();
  const [loading, setLoading]         = useState(true);
  const [totalIncome, setTotalIncome] = useState(0);
  const [paidIncome, setPaidIncome]   = useState(0);
  const [pending, setPending]         = useState(0);
  const [cashFlow, setCashFlow]       = useState<MonthPoint[]>([]);

  const load = useCallback(async () => {
    if (!selectedOutletId) return;
    setLoading(true);

    const { data } = await supabase
      .from("visits")
      .select("total_amount, payment_status, checkin_at")
      .eq("restaurant_id", selectedOutletId);

    const rows = data ?? [];
    const total = rows.reduce((s, r) => s + (r.total_amount ?? 0), 0);
    const paid  = rows.filter(r => r.payment_status === "paid").reduce((s, r) => s + (r.total_amount ?? 0), 0);
    setTotalIncome(total);
    setPaidIncome(paid);
    setPending(total - paid);

    // Group by month
    const byMonth: Record<string, number> = {};
    rows.forEach(r => {
      const m = new Date(r.checkin_at).toLocaleString("en-IN", { month: "short" });
      byMonth[m] = (byMonth[m] ?? 0) + (r.total_amount ?? 0);
    });
    setCashFlow(Object.entries(byMonth).map(([month, income]) => ({ month, income })));

    setLoading(false);
  }, [selectedOutletId]);

  useEffect(() => { load(); }, [load]);

  const fmt = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold">Finance & Accounting</h1>
          <p className="text-muted-foreground mt-1">Revenue from visits</p>
        </div>
        <Button variant="outline" size="icon" onClick={load} disabled={loading}>
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
          <Loader2 className="w-5 h-5 animate-spin" /> Loading…
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: "Total Revenue",   value: fmt(totalIncome), icon: <TrendingUp  className="w-8 h-8 text-green-500" /> },
              { label: "Collected",       value: fmt(paidIncome),  icon: <DollarSign  className="w-8 h-8 text-primary"   /> },
              { label: "Pending / Dues",  value: fmt(pending),     icon: <TrendingDown className="w-8 h-8 text-red-500" /> },
            ].map(c => (
              <Card key={c.label} className="shadow-sm">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">{c.label}</p>
                      <p className="text-2xl font-semibold mt-1">{c.value}</p>
                    </div>
                    {c.icon}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="shadow-sm">
            <CardHeader><CardTitle>Revenue by Month</CardTitle></CardHeader>
            <CardContent>
              {cashFlow.length === 0 ? (
                <p className="text-center text-muted-foreground py-12">No visit data yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={cashFlow}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" stroke="#64748B" />
                    <YAxis stroke="#64748B" />
                    <Tooltip contentStyle={{ backgroundColor: "#fff", border: "1px solid #E2E8F0", borderRadius: "8px" }} />
                    <Line type="monotone" dataKey="income" stroke="#10B981" strokeWidth={2} dot={{ fill: "#10B981" }} name="Revenue" />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Tabs defaultValue="gst">
            <TabsList>
              <TabsTrigger value="gst">GST Reports</TabsTrigger>
              <TabsTrigger value="settlement">Settlement</TabsTrigger>
            </TabsList>
            <TabsContent value="gst">
              <Card><CardContent className="p-6 text-center text-muted-foreground">GST reports will appear here</CardContent></Card>
            </TabsContent>
            <TabsContent value="settlement">
              <Card><CardContent className="p-6 text-center text-muted-foreground">Settlement reports will appear here</CardContent></Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
