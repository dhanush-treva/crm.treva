import { useState, useEffect } from "react";
import { Wallet, Plus, TrendingUp, FileText, Tag } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { toast } from "sonner";
import { supabase } from "../../lib/supabase";
import { useOutlet } from "../context/OutletContext";
import { useStaff } from "../context/StaffContext";

interface Expense {
  id: number;
  category: string;
  description: string;
  amount: number;
  paid_to: string | null;
  payment_mode: string;
  expense_date: string;
  staff_id: number | null;
}

const CATEGORY_OPTIONS = [
  "Raw Material", "Utilities", "Staff", "Maintenance",
  "Packaging", "Marketing", "Cleaning", "Other",
];

const CATEGORY_COLORS: Record<string, string> = {
  "Raw Material": "bg-orange-100 text-orange-700",
  "Utilities":    "bg-blue-100 text-blue-700",
  "Staff":        "bg-purple-100 text-purple-700",
  "Maintenance":  "bg-red-100 text-red-700",
  "Packaging":    "bg-green-100 text-green-700",
  "Marketing":    "bg-pink-100 text-pink-700",
  "Cleaning":     "bg-cyan-100 text-cyan-700",
  "Other":        "bg-gray-100 text-gray-700",
};

const PAYMENT_MODES = ["CASH", "UPI", "CARD", "BANK_TRANSFER", "OTHER"];

export function Expenses() {
  const { currentOutlet } = useOutlet();
  const { currentStaff }  = useStaff();
  const outletId = currentOutlet?.id ?? 0;

  const [expenses, setExpenses]   = useState<Expense[]>([]);
  const [loading, setLoading]     = useState(true);
  const [addOpen, setAddOpen]     = useState(false);
  const [saving, setSaving]       = useState(false);

  const [form, setForm] = useState({
    category:     CATEGORY_OPTIONS[0],
    description:  "",
    amount:       "",
    paid_to:      "",
    payment_mode: "CASH",
    expense_date: new Date().toISOString().slice(0, 10),
  });

  async function loadExpenses() {
    // expenses table not in current DB schema - show empty state
    setLoading(false);
  }

  useEffect(() => { loadExpenses(); }, [outletId]);

  async function handleAdd() {
    if (!form.description.trim()) { toast.error("Enter a description"); return; }
    const amt = parseFloat(form.amount);
    if (!amt || amt <= 0) { toast.error("Enter a valid amount"); return; }
    toast.error("Expenses table not yet available in database. Please add it via migration.");
    setAddOpen(false);
  }

  // ── Derived stats ─────────────────────────────────────────────────────────
  const today = new Date().toISOString().slice(0, 10);
  const thisMonth = today.slice(0, 7);

  const todayExpenses = expenses.filter(e => e.expense_date === today);
  const monthExpenses = expenses.filter(e => e.expense_date.startsWith(thisMonth));

  const todayTotal  = todayExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const monthTotal  = monthExpenses.reduce((s, e) => s + Number(e.amount), 0);

  // Category roll-up for current month
  const catMap: Record<string, { count: number; total: number }> = {};
  for (const e of monthExpenses) {
    if (!catMap[e.category]) catMap[e.category] = { count: 0, total: 0 };
    catMap[e.category].count++;
    catMap[e.category].total += Number(e.amount);
  }
  const categoryStats = Object.entries(catMap)
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.total - a.total);

  const largestCat = categoryStats[0] ?? null;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Expenses</h1>
          <p className="text-muted-foreground text-sm mt-1">Track and manage restaurant expenses</p>
        </div>
        <Button className="gap-2" onClick={() => setAddOpen(true)}>
          <Plus className="w-4 h-4" />Add Expense
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "This Month",       value: `₹${monthTotal.toLocaleString("en-IN")}`, sub: `${monthExpenses.length} expenses`,         color: "text-blue-600" },
          { label: "Today",            value: `₹${todayTotal.toLocaleString("en-IN")}`, sub: `${todayExpenses.length} expenses`,          color: "text-green-600" },
          { label: "Categories Used",  value: String(categoryStats.length),              sub: "this month",                                color: "text-amber-600" },
          { label: "Largest Category", value: largestCat?.name ?? "—",                  sub: largestCat ? `₹${largestCat.total.toLocaleString("en-IN")}` : "", color: "text-purple-600" },
        ].map(s => (
          <Card key={s.label} className="shadow-sm">
            <CardContent className="pt-4 pb-4">
              <p className="text-sm text-muted-foreground">{s.label}</p>
              <p className={`text-xl font-bold mt-1 ${s.color}`}>{s.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{s.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="list">
        <TabsList>
          <TabsTrigger value="list">Expense List</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="mt-4">
          <Card className="shadow-sm">
            <CardContent className="p-0">
              {loading ? (
                <p className="text-center py-10 text-muted-foreground text-sm">Loading…</p>
              ) : expenses.length === 0 ? (
                <p className="text-center py-10 text-muted-foreground text-sm">No expenses recorded yet.</p>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="border-b bg-muted/30">
                      {["Description","Category","Amount","Date","Paid To","Mode",""].map(h =>
                        <th key={h} className="text-left text-xs font-medium text-muted-foreground px-4 py-3">{h}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map(e => (
                      <tr key={e.id} className="border-b last:border-0 hover:bg-muted/20">
                        <td className="px-4 py-3 text-sm font-medium">{e.description}</td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className={`text-xs ${CATEGORY_COLORS[e.category] ?? ""}`}>{e.category}</Badge>
                        </td>
                        <td className="px-4 py-3 text-sm font-semibold">₹{Number(e.amount).toLocaleString("en-IN")}</td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">{e.expense_date}</td>
                        <td className="px-4 py-3 text-sm">{e.paid_to ?? "—"}</td>
                        <td className="px-4 py-3 text-sm">{e.payment_mode}</td>
                        <td className="px-4 py-3" />
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories" className="mt-4">
          {categoryStats.length === 0 ? (
            <p className="text-center py-10 text-muted-foreground text-sm">No expenses this month.</p>
          ) : (
            <div className="grid grid-cols-3 gap-4">
              {categoryStats.map(cat => (
                <Card key={cat.name} className="shadow-sm">
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-center justify-between mb-2">
                      <Badge className={`text-xs ${CATEGORY_COLORS[cat.name] ?? "bg-gray-100 text-gray-700"}`}>
                        <Tag className="w-3 h-3 mr-1" />{cat.name}
                      </Badge>
                    </div>
                    <p className="text-xl font-bold">₹{cat.total.toLocaleString("en-IN")}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{cat.count} expenses this month</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Add Expense Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add Expense</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORY_OPTIONS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Input placeholder="e.g. Vegetable purchase" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Amount (₹)</Label>
                <Input type="number" min="1" placeholder="0" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Date</Label>
                <Input type="date" value={form.expense_date} onChange={e => setForm(f => ({ ...f, expense_date: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Paid To</Label>
                <Input placeholder="Vendor name" value={form.paid_to} onChange={e => setForm(f => ({ ...f, paid_to: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Payment Mode</Label>
                <Select value={form.payment_mode} onValueChange={v => setForm(f => ({ ...f, payment_mode: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{PAYMENT_MODES.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleAdd} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
