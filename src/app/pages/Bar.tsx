import { useState, useEffect, useCallback } from "react";
import { Wine, Loader2, RefreshCw, AlertCircle, Package } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { supabase } from "@/lib/supabase";
import { useAuth } from "../context/AuthContext";

// Uses: menu_items (id, name, category, price, is_active)
//       inventory_items (id, name, stock, reorder_level, unit)

interface MenuItem { id: number; name: string; category: string; price: number; is_active: boolean; }
interface InvItem  { id: string; name: string; stock: number; reorder_level: number; unit: string; }

export function Bar() {
  const { selectedOutletId } = useAuth();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [invItems,  setInvItems]  = useState<InvItem[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [catFilter, setCatFilter] = useState("All");

  const load = useCallback(async () => {
    if (!selectedOutletId) return;
    setLoading(true);

    const [{ data: menu }, { data: inv }] = await Promise.all([
      supabase.from("menu_items").select("id, name, category, price, is_active")
        .eq("restaurant_id", selectedOutletId).eq("is_active", true).order("name"),
      supabase.from("inventory_items").select("id, name, stock, reorder_level, unit")
        .eq("restaurant_id", selectedOutletId).order("name"),
    ]);

    setMenuItems(menu ?? []);
    setInvItems(inv ?? []);
    setLoading(false);
  }, [selectedOutletId]);

  useEffect(() => { load(); }, [load]);

  const categories = ["All", ...Array.from(new Set((menuItems).map(i => i.category).filter(Boolean)))];
  const filtered   = catFilter === "All" ? menuItems : menuItems.filter(i => i.category === catFilter);
  const lowStock   = invItems.filter(i => i.stock <= i.reorder_level);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold">Bar</h1>
          <p className="text-muted-foreground mt-1">Menu items and inventory for bar operations</p>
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
          {/* Low stock alert */}
          {lowStock.length > 0 && (
            <Card className="border-red-200 bg-red-50">
              <CardContent className="p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-red-700">Low / Out of Stock ({lowStock.length} items)</p>
                  <p className="text-sm text-red-600 mt-0.5">{lowStock.map(i => i.name).join(", ")}</p>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Menu items */}
            <div className="lg:col-span-2 space-y-4">
              <Card className="shadow-sm">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Wine className="w-5 h-5" /> Menu Items
                    </CardTitle>
                    <div className="flex flex-wrap gap-2">
                      {categories.map(c => (
                        <Button
                          key={c}
                          size="sm"
                          variant={catFilter === c ? "default" : "outline"}
                          onClick={() => setCatFilter(c)}
                        >{c}</Button>
                      ))}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {filtered.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <Wine className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      <p>No active menu items found.</p>
                      <p className="text-xs mt-1">Add items in Menu Management.</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Item</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Price</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filtered.map(item => (
                          <TableRow key={item.id}>
                            <TableCell className="font-medium">{item.name}</TableCell>
                            <TableCell><Badge variant="outline">{item.category || "—"}</Badge></TableCell>
                            <TableCell>₹{Number(item.price).toLocaleString("en-IN")}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Inventory status */}
            <div>
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="w-5 h-5" /> Inventory
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {invItems.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8 text-sm">No inventory items found.</p>
                  ) : (
                    <div className="space-y-2">
                      {invItems.map(item => {
                        const pct   = item.reorder_level > 0 ? Math.min(100, (item.stock / item.reorder_level) * 50) : 100;
                        const color = item.stock === 0 ? "text-red-600" : item.stock <= item.reorder_level ? "text-amber-600" : "text-green-600";
                        return (
                          <div key={item.id} className="flex items-center justify-between text-sm border-b pb-2 last:border-0">
                            <span className="font-medium truncate max-w-[140px]">{item.name}</span>
                            <span className={`font-semibold ${color}`}>{item.stock} {item.unit}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
