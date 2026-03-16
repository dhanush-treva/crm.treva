import { useState, useEffect } from "react";
import { AlertTriangle, Package, TrendingDown, FileText, Pencil, Trash2, IndianRupee, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useOutlet } from "../context/OutletContext";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Progress } from "../components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";

// ── helpers ──────────────────────────────────────────────────────────────────

const statusColors: Record<string, string> = {
  critical: "bg-red-100 text-red-800",
  low: "bg-yellow-100 text-yellow-800",
  good: "bg-green-100 text-green-800",
};

const SUPPLIER_CATEGORIES = ["Food", "Beverage", "Cleaning", "Packaging", "Misc"];
const PAYMENT_TERMS = ["COD", "Net 7", "Net 15", "Net 30", "Net 45", "Net 60"];
const CREDIT_PERIODS = ["0 days", "7 days", "15 days", "30 days", "45 days", "60 days"];
const WASTAGE_REASONS = ["Spoilage", "Spillage", "Over-portion", "Breakage", "Expired"];
const WASTAGE_SECTIONS = ["Kitchen", "Bar"];
const WASTAGE_UNITS = ["kg", "g", "L", "ml", "pcs", "peg", "plate"];

function getItemStatus(stock: number, reorderLevel: number): string {
  if (stock <= reorderLevel * 0.5) return "critical";
  if (stock <= reorderLevel)       return "low";
  return "good";
}

type Supplier = {
  id: number; name: string; contact: string; email: string;
  category: string; paymentTerms: string; creditPeriod: string;
  status: string; totalOrders: number; totalSpend: number;
};

type WastageEntry = {
  id: number; date: string; item: string; qty: number; unit: string;
  reason: string; section: string; loggedBy: string; value: number;
};

function sum(entries: WastageEntry[], from: string) {
  return entries.filter((e) => e.date >= from).reduce((acc, e) => acc + e.value, 0);
}

// ── blank forms ──────────────────────────────────────────────────────────────

const blankSupplier = (): Omit<Supplier, "id" | "totalOrders" | "totalSpend"> => ({
  name: "", contact: "", email: "", category: "Food",
  paymentTerms: "Net 30", creditPeriod: "30 days", status: "Active",
});

const TODAY_DATE = new Date().toISOString().split("T")[0];
const WEEK_START  = new Date(new Date().getTime() - 7  * 86400000).toISOString().split("T")[0];
const MONTH_START = new Date(new Date().getTime() - 30 * 86400000).toISOString().split("T")[0];

const blankWastage = (): Omit<WastageEntry, "id"> => ({
  date: TODAY_DATE, item: "", qty: 0, unit: "kg",
  reason: "Spoilage", section: "Kitchen", loggedBy: "", value: 0,
});

// ── component ────────────────────────────────────────────────────────────────

export function Inventory() {
  const { currentOutlet } = useOutlet();
  const restaurantId = currentOutlet?.id;

  // Inventory items from DB
  const [inventory, setInventory] = useState<{ id: string; name: string; current: number; min: number; max: number; unit: string; status: string }[]>([]);
  const [loadingInventory, setLoadingInventory] = useState(true);

  async function fetchInventory() {
    if (!restaurantId) { setLoadingInventory(false); return; }
    setLoadingInventory(true);
    const { data } = await supabase
      .from("inventory_items")
      .select("id, name, stock, reorder_level, unit")
      .eq("restaurant_id", restaurantId)
      .order("name");

    setInventory(
      (data ?? []).map((i: any) => ({
        id:      i.id,
        name:    i.name,
        current: i.stock ?? 0,
        min:     i.reorder_level ?? 0,
        max:     (i.reorder_level ?? 0) * 5 || 100,
        unit:    i.unit ?? "kg",
        status:  getItemStatus(i.stock ?? 0, i.reorder_level ?? 0),
      }))
    );
    setLoadingInventory(false);
  }

  useEffect(() => { fetchInventory(); }, [restaurantId]);

  // Suppliers state (no DB table yet — empty by default)
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierDialogOpen, setSupplierDialogOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supplierForm, setSupplierForm] = useState(blankSupplier());
  const [supplierError, setSupplierError] = useState("");

  // Wastage state (manual entry — starts empty)
  const [wastage, setWastage] = useState<WastageEntry[]>([]);
  const [wastageDialogOpen, setWastageDialogOpen] = useState(false);
  const [wastageForm, setWastageForm] = useState(blankWastage());
  const [wastageError, setWastageError] = useState("");

  // ── supplier handlers ──────────────────────────────────────────────────────

  function openAddSupplier() {
    setEditingSupplier(null);
    setSupplierForm(blankSupplier());
    setSupplierError("");
    setSupplierDialogOpen(true);
  }

  function openEditSupplier(s: Supplier) {
    setEditingSupplier(s);
    setSupplierForm({
      name: s.name, contact: s.contact, email: s.email,
      category: s.category, paymentTerms: s.paymentTerms,
      creditPeriod: s.creditPeriod, status: s.status,
    });
    setSupplierError("");
    setSupplierDialogOpen(true);
  }

  function saveSupplier() {
    if (!supplierForm.name.trim()) {
      setSupplierError("Supplier name is required.");
      return;
    }
    setSupplierError("");
    if (editingSupplier) {
      setSuppliers((prev) =>
        prev.map((s) => s.id === editingSupplier.id ? { ...editingSupplier, ...supplierForm } : s)
      );
    } else {
      const newId = Math.max(0, ...suppliers.map((s) => s.id)) + 1;
      setSuppliers((prev) => [...prev, { id: newId, ...supplierForm, totalOrders: 0, totalSpend: 0 }]);
    }
    setSupplierDialogOpen(false);
  }

  function deleteSupplier(id: number) {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
  }

  // ── wastage handlers ───────────────────────────────────────────────────────

  function openLogWastage() {
    setWastageForm(blankWastage());
    setWastageError("");
    setWastageDialogOpen(true);
  }

  function saveWastage() {
    if (!wastageForm.item.trim() || !wastageForm.loggedBy.trim()) {
      setWastageError("Item and Logged By fields are required.");
      return;
    }
    setWastageError("");
    const newId = Math.max(0, ...wastage.map((w) => w.id)) + 1;
    setWastage((prev) => [{ id: newId, ...wastageForm }, ...prev]);
    setWastageDialogOpen(false);
  }

  // ── wastage summary ────────────────────────────────────────────────────────

  const wastageToday = sum(wastage, TODAY_DATE);
  const wastageWeek = sum(wastage, WEEK_START);
  const wastageMonth = sum(wastage, MONTH_START);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold">Inventory & Purchase</h1>
          <p className="text-muted-foreground mt-1">
            Track stock levels and manage purchase orders
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={openAddSupplier}>Add Supplier</Button>
          <Button>New Purchase Order</Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Items</p>
                <p className="text-2xl font-semibold mt-1">156</p>
              </div>
              <Package className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Low Stock</p>
                <p className="text-2xl font-semibold mt-1">12</p>
              </div>
              <TrendingDown className="w-8 h-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Critical</p>
                <p className="text-2xl font-semibold mt-1">4</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">PO Pending</p>
                <p className="text-2xl font-semibold mt-1">8</p>
              </div>
              <FileText className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="stock">
        <TabsList>
          <TabsTrigger value="stock">Stock Levels</TabsTrigger>
          <TabsTrigger value="purchase">Purchase Orders</TabsTrigger>
          <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
          <TabsTrigger value="wastage">Wastage</TabsTrigger>
        </TabsList>

        {/* ── Stock Levels ── */}
        <TabsContent value="stock" className="space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={fetchInventory} disabled={loadingInventory}>
              <RefreshCw className={`w-4 h-4 mr-1 ${loadingInventory ? "animate-spin" : ""}`} />Refresh
            </Button>
          </div>
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Inventory Status</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingInventory ? (
                <div className="flex items-center justify-center py-16 text-muted-foreground">
                  <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading inventory…
                </div>
              ) : inventory.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>No inventory items found for this outlet.</p>
                  <p className="text-sm mt-1">Add items to the inventory_items table to see them here.</p>
                </div>
              ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item Name</TableHead>
                    <TableHead>Current Stock</TableHead>
                    <TableHead>Min Level</TableHead>
                    <TableHead>Max Level</TableHead>
                    <TableHead>Stock %</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventory.map((item) => {
                    const percentage = item.max > 0 ? (item.current / item.max) * 100 : 0;
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>{item.current} {item.unit}</TableCell>
                        <TableCell>{item.min} {item.unit}</TableCell>
                        <TableCell>{item.max} {item.unit}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Progress value={percentage} className="w-20" />
                            <span className="text-sm">{percentage.toFixed(0)}%</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={statusColors[item.status]}>
                            {item.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button variant="outline" size="sm">Reorder</Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="purchase" className="space-y-4">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Purchase Orders</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>PO Number</TableHead>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground text-sm">No purchase orders yet. They will appear here once added.</TableCell></TableRow>
                  {([] as {id: string; supplier: string; items: number; amount: number; status: string; date: string}[]).map((po) => (
                    <TableRow key={po.id}>
                      <TableCell className="font-medium">{po.id}</TableCell>
                      <TableCell>{po.supplier}</TableCell>
                      <TableCell>{po.items}</TableCell>
                      <TableCell>₹{po.amount.toLocaleString()}</TableCell>
                      <TableCell>{po.date}</TableCell>
                      <TableCell>
                        <Badge variant={po.status === "received" ? "secondary" : "outline"}>
                          {po.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button variant="outline" size="sm">View</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Suppliers ── */}
        <TabsContent value="suppliers" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={openAddSupplier}>+ Add Supplier</Button>
          </div>

          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Supplier List</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Payment Terms</TableHead>
                    <TableHead>Credit Period</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {suppliers.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell>{s.contact}</TableCell>
                      <TableCell className="text-muted-foreground">{s.email}</TableCell>
                      <TableCell>{s.category}</TableCell>
                      <TableCell>{s.paymentTerms}</TableCell>
                      <TableCell>{s.creditPeriod}</TableCell>
                      <TableCell>
                        <Badge className={s.status === "Active" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"}>
                          {s.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEditSupplier(s)}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => deleteSupplier(s.id)}>
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Purchase history summary */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Supplier-wise Purchase History</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Total Orders</TableHead>
                    <TableHead>Total Spend (₹)</TableHead>
                    <TableHead>Avg Order Value (₹)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {suppliers.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell>{s.category}</TableCell>
                      <TableCell>{s.totalOrders}</TableCell>
                      <TableCell>₹{s.totalSpend.toLocaleString()}</TableCell>
                      <TableCell>
                        {s.totalOrders > 0
                          ? `₹${Math.round(s.totalSpend / s.totalOrders).toLocaleString()}`
                          : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Wastage ── */}
        <TabsContent value="wastage" className="space-y-4">
          {/* Summary cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="shadow-sm">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Wastage Today</p>
                    <p className="text-2xl font-semibold mt-1">₹{wastageToday.toLocaleString()}</p>
                  </div>
                  <IndianRupee className="w-8 h-8 text-red-500" />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">This Week</p>
                    <p className="text-2xl font-semibold mt-1">₹{wastageWeek.toLocaleString()}</p>
                  </div>
                  <TrendingDown className="w-8 h-8 text-orange-500" />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">This Month</p>
                    <p className="text-2xl font-semibold mt-1">₹{wastageMonth.toLocaleString()}</p>
                  </div>
                  <AlertTriangle className="w-8 h-8 text-yellow-500" />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex justify-end">
            <Button onClick={openLogWastage}>+ Log Wastage</Button>
          </div>

          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Wastage Log</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Section</TableHead>
                    <TableHead>Logged By</TableHead>
                    <TableHead>Value (₹)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {wastage.map((w) => (
                    <TableRow key={w.id}>
                      <TableCell>{w.date}</TableCell>
                      <TableCell className="font-medium">{w.item}</TableCell>
                      <TableCell>{w.qty}</TableCell>
                      <TableCell>{w.unit}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{w.reason}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={w.section === "Bar" ? "bg-blue-100 text-blue-800" : "bg-orange-100 text-orange-800"}>
                          {w.section}
                        </Badge>
                      </TableCell>
                      <TableCell>{w.loggedBy}</TableCell>
                      <TableCell className="font-medium text-red-600">₹{w.value}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Add / Edit Supplier Dialog ── */}
      <Dialog open={supplierDialogOpen} onOpenChange={setSupplierDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingSupplier ? "Edit Supplier" : "Add Supplier"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="col-span-2 space-y-1">
              <Label>Supplier Name</Label>
              <Input
                placeholder="e.g. Fresh Farm Co."
                value={supplierForm.name}
                onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Contact Number</Label>
              <Input
                placeholder="+91 98765 43210"
                value={supplierForm.contact}
                onChange={(e) => setSupplierForm({ ...supplierForm, contact: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Email</Label>
              <Input
                placeholder="supplier@example.com"
                value={supplierForm.email}
                onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Category</Label>
              <Select
                value={supplierForm.category}
                onValueChange={(v) => setSupplierForm({ ...supplierForm, category: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SUPPLIER_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Payment Terms</Label>
              <Select
                value={supplierForm.paymentTerms}
                onValueChange={(v) => setSupplierForm({ ...supplierForm, paymentTerms: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PAYMENT_TERMS.map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Credit Period</Label>
              <Select
                value={supplierForm.creditPeriod}
                onValueChange={(v) => setSupplierForm({ ...supplierForm, creditPeriod: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CREDIT_PERIODS.map((p) => (
                    <SelectItem key={p} value={p}>{p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select
                value={supplierForm.status}
                onValueChange={(v) => setSupplierForm({ ...supplierForm, status: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {supplierError && (
            <p className="text-sm text-red-600 px-1">{supplierError}</p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSupplierDialogOpen(false)}>Cancel</Button>
            <Button onClick={saveSupplier}>{editingSupplier ? "Update" : "Add Supplier"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Log Wastage Dialog ── */}
      <Dialog open={wastageDialogOpen} onOpenChange={setWastageDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Log Wastage</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="space-y-1">
              <Label>Date</Label>
              <Input
                type="date"
                value={wastageForm.date}
                onChange={(e) => setWastageForm({ ...wastageForm, date: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Item</Label>
              <Input
                placeholder="e.g. Tomatoes"
                value={wastageForm.item}
                onChange={(e) => setWastageForm({ ...wastageForm, item: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Quantity</Label>
              <Input
                type="number"
                min={0}
                value={wastageForm.qty}
                onChange={(e) => setWastageForm({ ...wastageForm, qty: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div className="space-y-1">
              <Label>Unit</Label>
              <Select
                value={wastageForm.unit}
                onValueChange={(v) => setWastageForm({ ...wastageForm, unit: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {WASTAGE_UNITS.map((u) => (
                    <SelectItem key={u} value={u}>{u}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Reason</Label>
              <Select
                value={wastageForm.reason}
                onValueChange={(v) => setWastageForm({ ...wastageForm, reason: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {WASTAGE_REASONS.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Section</Label>
              <Select
                value={wastageForm.section}
                onValueChange={(v) => setWastageForm({ ...wastageForm, section: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {WASTAGE_SECTIONS.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Logged By</Label>
              <Input
                placeholder="Staff name"
                value={wastageForm.loggedBy}
                onChange={(e) => setWastageForm({ ...wastageForm, loggedBy: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Value (₹)</Label>
              <Input
                type="number"
                min={0}
                placeholder="0"
                value={wastageForm.value}
                onChange={(e) => setWastageForm({ ...wastageForm, value: parseFloat(e.target.value) || 0 })}
              />
            </div>
          </div>
          {wastageError && (
            <p className="text-sm text-red-600 px-1">{wastageError}</p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setWastageDialogOpen(false)}>Cancel</Button>
            <Button onClick={saveWastage}>Log Wastage</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
