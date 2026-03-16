import { useState, useEffect } from "react";
import { Clock, User, MapPin, MoreVertical, CheckCircle2, Circle, ChefHat, AlertCircle, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "../components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "../components/ui/dialog";
import {
  ORDER_STORE, LIVE_KOTS, subscribeToStore, allKotsDispatched,
  type OrderSession,
} from "../../lib/posStore";
import { useStaff } from "../context/StaffContext";

// ── Status display helpers ────────────────────────────────────────────────────
const statusBadge: Record<string, string> = {
  "active":     "bg-blue-100 text-blue-700 border-blue-200",
  "kot-fired":  "bg-orange-100 text-orange-700 border-orange-200",
  "billed":     "bg-yellow-100 text-yellow-700 border-yellow-200",
  "paid":       "bg-green-100 text-green-700 border-green-200",
  "cancelled":  "bg-red-100 text-red-700 border-red-200",
};

const statusLabel: Record<string, string> = {
  "active":    "Taking Order",
  "kot-fired": "In Kitchen",
  "billed":    "Bill Generated",
  "paid":      "Paid",
  "cancelled": "Cancelled",
};

function relTime(iso: string) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (diff < 1)  return "just now";
  if (diff < 60) return `${diff}m ago`;
  return `${Math.floor(diff / 60)}h ago`;
}

// Sections for cashier view — derived from ORDER_STORE table sections
const ALL_SECTIONS = ["All Sections", "Indoor", "Terrace", "Bar Area", "Delivery", "Pickup"];

export function OrderManagement() {
  const { permissions, currentStaff } = useStaff();
  const isCashier = currentStaff.role === "Cashier";

  const [, setTick] = useState(0);
  const [detailsOrder, setDetailsOrder] = useState<OrderSession | null>(null);
  // Cashier section: auto-set from their staff record; they can change manually if needed
  const [selectedSection, setSelectedSection] = useState(
    isCashier && currentStaff.section ? currentStaff.section : "All Sections"
  );
  const [selectedTab, setSelectedTab] = useState("active");

  // Re-render on store changes
  useEffect(() => {
    const unsub = subscribeToStore(() => setTick(t => t + 1));
    return unsub;
  }, []);

  // Derive display orders from posStore
  const activeOrders   = ORDER_STORE.filter(o => o.status === "kot-fired" || o.status === "active");
  const billedOrders   = ORDER_STORE.filter(o => o.status === "billed");
  const paidOrders     = ORDER_STORE.filter(o => o.status === "paid");

  // Filter by section for cashier
  function filterBySection(orders: OrderSession[]) {
    if (selectedSection === "All Sections") return orders;
    return orders.filter(o => o.tableSection === selectedSection);
  }

  // Check if cashier can take payment for an order
  function canPay(order: OrderSession): boolean {
    return order.status === "billed" && allKotsDispatched(order.id);
  }

  // KOT dispatch status for an order
  function getKotDispatchStatus(order: OrderSession): { total: number; dispatched: number } {
    const orderKots = LIVE_KOTS.filter(k => k.orderId === order.id);
    const dispatched = orderKots.filter(k => k.status === "dispatched").length;
    return { total: orderKots.length, dispatched };
  }

  const billedFiltered = filterBySection(billedOrders);
  const activeFiltered = filterBySection(activeOrders);

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Order Management</h1>
          <p className="text-muted-foreground text-sm mt-1">Live view of all orders · KOT/BOT dispatch status</p>
        </div>
        {isCashier && (
          <div className="flex items-center gap-2">
            <Badge className="bg-amber-100 text-amber-700 border-amber-200 text-sm px-3 py-1">CASHIER VIEW</Badge>
            {currentStaff.section && (
              <Badge className="bg-blue-100 text-blue-700 border-blue-200 text-sm px-3 py-1">
                Section: {currentStaff.section}
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "In Kitchen",     value: activeOrders.length,  color: "text-orange-600", border: "border-l-orange-400" },
          { label: "Pending Bills",  value: billedOrders.length,  color: "text-yellow-600", border: "border-l-yellow-400" },
          { label: "Paid Today",     value: paidOrders.length,    color: "text-green-600",  border: "border-l-green-400"  },
          { label: "Ready to Serve", value: LIVE_KOTS.filter(k => k.status === "ready").length, color: "text-blue-600", border: "border-l-blue-400" },
        ].map(s => (
          <Card key={s.label} className={`shadow-sm border-l-4 ${s.border}`}>
            <CardContent className="py-3 px-4">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Section filter (cashier-focused — defaults to their assigned section) */}
      {isCashier && (
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">
            {currentStaff.section
              ? `Showing orders for your assigned section (${currentStaff.section}). Change below if needed.`
              : "No section assigned — showing all sections."}
          </p>
          <div className="flex gap-2 flex-wrap">
            {ALL_SECTIONS.map(s => (
              <Button key={s} size="sm" variant={selectedSection === s ? "default" : "outline"}
                className="text-xs h-7" onClick={() => setSelectedSection(s)}>{s}</Button>
            ))}
          </div>
        </div>
      )}

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList>
          <TabsTrigger value="active">
            In Kitchen <span className="ml-1.5 bg-orange-100 text-orange-700 text-xs px-1.5 rounded-full">{activeOrders.length}</span>
          </TabsTrigger>
          <TabsTrigger value="billed">
            Pending Payment <span className="ml-1.5 bg-yellow-100 text-yellow-700 text-xs px-1.5 rounded-full">{billedOrders.length}</span>
          </TabsTrigger>
          <TabsTrigger value="paid">Paid</TabsTrigger>
        </TabsList>

        {/* ── ACTIVE ORDERS TAB ── */}
        <TabsContent value="active" className="mt-4">
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Order</TableHead>
                  <TableHead>Table</TableHead>
                  <TableHead>Captain</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>KOT/BOT Status</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(isCashier ? activeFiltered : activeOrders).map(order => {
                  const ds = getKotDispatchStatus(order);
                  return (
                    <TableRow key={order.id} className="cursor-pointer hover:bg-muted/20" onClick={() => setDetailsOrder(order)}>
                      <TableCell className="font-mono font-bold text-sm">{order.id}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3 h-3 text-muted-foreground" />
                          <span className="text-sm">{order.tableName ?? order.orderType}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">{order.tableSection ?? ""}</p>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <User className="w-3 h-3 text-muted-foreground" />
                          <span className="text-sm">{order.captainName}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{order.items.reduce((s, i) => s + i.qty, 0)} items</span>
                        <p className="text-xs text-muted-foreground">{order.items.slice(0, 2).map(i => i.name).join(", ")}{order.items.length > 2 ? "…" : ""}</p>
                      </TableCell>
                      <TableCell>
                        {ds.total === 0 ? (
                          <span className="text-xs text-muted-foreground">No KOT fired</span>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <ChefHat className="w-3 h-3 text-orange-500" />
                            <span className="text-xs">
                              {ds.dispatched}/{ds.total} dispatched
                            </span>
                            {ds.dispatched === ds.total
                              ? <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                              : <Circle className="w-3.5 h-3.5 text-yellow-500" />}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs ${statusBadge[order.status] ?? ""}`}>
                          {statusLabel[order.status] ?? order.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          {relTime(order.createdAt)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={e => e.stopPropagation()}>
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={e => { e.stopPropagation(); setDetailsOrder(order); }}>View Details</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {(isCashier ? activeFiltered : activeOrders).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      No active orders {selectedSection !== "All Sections" ? `in ${selectedSection}` : ""}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* ── BILLED / PAYMENT TAB ── */}
        <TabsContent value="billed" className="mt-4">
          {isCashier && (
            <div className="mb-3 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              Payment can only be collected after all KOTs/BOTs for an order have been dispatched from kitchen/bar.
            </div>
          )}
          <div className="space-y-3">
            {(isCashier ? billedFiltered : billedOrders).map(order => {
              const ds = getKotDispatchStatus(order);
              const payable = canPay(order);
              return (
                <Card key={order.id}
                  className={`shadow-sm border-l-4 transition-all cursor-pointer hover:shadow-md
                    ${payable ? "border-l-green-500 bg-green-50/20" : "border-l-yellow-400"}`}
                  onClick={() => setDetailsOrder(order)}>
                  <CardContent className="py-4 px-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="font-mono font-bold">{order.id}</span>
                          <span className="text-muted-foreground">·</span>
                          <span className="font-medium">{order.tableName ?? order.orderType}</span>
                          {order.tableSection && <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{order.tableSection}</span>}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Captain: {order.captainName} · {order.items.reduce((s, i) => s + i.qty, 0)} items
                          {order.customerName && ` · ${order.customerName}`}
                        </p>
                        {/* KOT dispatch status */}
                        <div className="flex items-center gap-2 mt-2">
                          <ChefHat className="w-3.5 h-3.5 text-muted-foreground" />
                          {ds.total === 0 ? (
                            <span className="text-xs text-muted-foreground">No KOTs</span>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs">{ds.dispatched}/{ds.total} dispatched</span>
                              {payable
                                ? <Badge className="text-xs bg-green-100 text-green-700 border-green-200 gap-1"><ShieldCheck className="w-3 h-3" />Ready for Payment</Badge>
                                : <Badge className="text-xs bg-yellow-100 text-yellow-700 border-yellow-200 gap-1"><Clock className="w-3 h-3" />Waiting Kitchen</Badge>}
                            </div>
                          )}
                        </div>
                        {/* Order items */}
                        <div className="flex flex-wrap gap-1 mt-2">
                          {order.items.slice(0, 4).map((item, i) => (
                            <span key={i} className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded">{item.name} x{item.qty}</span>
                          ))}
                          {order.items.length > 4 && <span className="text-xs text-muted-foreground">+{order.items.length - 4} more</span>}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xl font-bold">₹{order.total.toLocaleString("en-IN")}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{relTime(order.billedAt ?? order.createdAt)}</p>
                        {isCashier && (
                          <Button size="sm"
                            disabled={!payable}
                            className={`mt-2 text-xs ${payable ? "bg-green-600 hover:bg-green-700" : "opacity-50"}`}
                            onClick={e => { e.stopPropagation(); setDetailsOrder(order); }}
                          >
                            {payable ? "Collect Payment" : "Awaiting Dispatch"}
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            {(isCashier ? billedFiltered : billedOrders).length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <CheckCircle2 className="w-10 h-10 mx-auto mb-2 text-green-400" />
                <p>No pending bills {selectedSection !== "All Sections" ? `in ${selectedSection}` : ""}</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ── PAID TAB ── */}
        <TabsContent value="paid" className="mt-4">
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Order</TableHead>
                  <TableHead>Table</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paidOrders.map(order => (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono font-bold text-sm">{order.id}</TableCell>
                    <TableCell>{order.tableName ?? order.orderType}</TableCell>
                    <TableCell>{order.customerName ?? "Walk-in"}</TableCell>
                    <TableCell className="font-bold">₹{order.total.toLocaleString("en-IN")}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">{order.paymentMethod ?? "—"}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{order.paidAt ? relTime(order.paidAt) : "—"}</TableCell>
                  </TableRow>
                ))}
                {paidOrders.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No paid orders yet today</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {/* ── Order Detail Dialog ── */}
      {detailsOrder && (
        <Dialog open onOpenChange={() => setDetailsOrder(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                Order {detailsOrder.id}
                <Badge variant="outline" className={`text-xs ${statusBadge[detailsOrder.status] ?? ""}`}>
                  {statusLabel[detailsOrder.status] ?? detailsOrder.status}
                </Badge>
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {/* Table + Captain */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-muted/40 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-0.5">Table</p>
                  <p className="font-medium">{detailsOrder.tableName ?? detailsOrder.orderType}</p>
                  <p className="text-xs text-muted-foreground">{detailsOrder.tableSection ?? ""}</p>
                </div>
                <div className="bg-muted/40 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-0.5">Captain</p>
                  <p className="font-medium">{detailsOrder.captainName}</p>
                  <p className="text-xs text-muted-foreground">{detailsOrder.captainRole}</p>
                </div>
                {detailsOrder.customerName && (
                  <div className="bg-muted/40 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground mb-0.5">Customer</p>
                    <p className="font-medium">{detailsOrder.customerName}</p>
                    <p className="text-xs text-muted-foreground">{detailsOrder.customerPhone ?? ""}</p>
                  </div>
                )}
                <div className="bg-muted/40 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-0.5">Pax / Type</p>
                  <p className="font-medium">{detailsOrder.pax} covers</p>
                  <p className="text-xs text-muted-foreground">{detailsOrder.orderType}</p>
                </div>
              </div>
              {/* Items */}
              <div>
                <p className="text-sm font-semibold mb-2">Items</p>
                <div className="space-y-1.5">
                  {detailsOrder.items.map((item, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <span>{item.name} <span className="text-muted-foreground">x{item.qty}</span></span>
                      <span>₹{(item.price * item.qty).toLocaleString("en-IN")}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t mt-2 pt-2 flex justify-between font-bold">
                  <span>Total</span>
                  <span>₹{detailsOrder.total.toLocaleString("en-IN")}</span>
                </div>
              </div>
              {/* KOT / BOT dispatch status */}
              {detailsOrder.tickets.length > 0 && (
                <div>
                  <p className="text-sm font-semibold mb-2">KOT / BOT Dispatch Status</p>
                  <div className="space-y-1.5">
                    {detailsOrder.tickets.map(t => {
                      const liveKot = LIVE_KOTS.find(k => k.id === t.id);
                      const isDispatched = !liveKot || liveKot.status === "dispatched";
                      const statusLabel =
                        !liveKot          ? "Dispatched" :
                        liveKot.status === "dispatched" ? "Dispatched" :
                        liveKot.status === "ready"       ? "Ready — pending dispatch" :
                        liveKot.status === "in-progress" ? "In Progress" :
                        liveKot.status === "preparing"   ? "Preparing" : "Pending";
                      return (
                        <div key={t.id} className={`flex items-center justify-between text-xs p-2 rounded-lg
                          ${isDispatched ? "bg-green-50 border border-green-200" : "bg-yellow-50 border border-yellow-200"}`}>
                          <div className="flex items-center gap-2">
                            <span className={`font-mono font-bold ${t.type === "KOT" ? "text-orange-700" : "text-purple-700"}`}>{t.id}</span>
                            <span className="text-muted-foreground">·</span>
                            <span className="text-muted-foreground">{t.type === "KOT" ? "Kitchen" : "Bar"}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {isDispatched
                              ? <><CheckCircle2 className="w-3.5 h-3.5 text-green-500" /><span className="text-green-700 font-medium">{statusLabel}</span></>
                              : <><Circle className="w-3.5 h-3.5 text-yellow-500" /><span className="text-yellow-700">{statusLabel}</span></>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {/* Payment gate warning for cashier */}
              {isCashier && detailsOrder.status === "billed" && !canPay(detailsOrder) && (
                <div className="flex items-center gap-2 bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2 text-sm text-yellow-700">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  Waiting for kitchen/bar to dispatch all items before payment can be collected.
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
