import { useState, useEffect } from "react";
import { Users, QrCode, MapPin, RefreshCw, Plus, Trash2, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { supabase } from "@/lib/supabase";
import { useOutlet } from "../context/OutletContext";
import { toast } from "sonner";

type TableStatus = "available" | "occupied" | "reserved";

interface DbTable {
  id: number; code: string; capacity: number; status: string;
  sections: { id: number; name: string; floors: { id: number; name: string } };
}

interface TableItem {
  id: number; code: string; capacity: number; status: TableStatus;
  sectionId: number; sectionName: string; floorName: string;
}

interface SectionGroup {
  sectionName: string; floorName: string; tables: TableItem[];
}

interface FloorItem {
  id: number; name: string;
}

interface SectionItem {
  id: number; name: string; floor_id: number; floorName: string;
}

const statusColors: Record<TableStatus, string> = {
  available: "border-green-400 text-green-800",
  occupied:  "border-orange-400 text-orange-800",
  reserved:  "border-blue-400 text-blue-800",
};

const statusBg: Record<TableStatus, string> = {
  available: "bg-green-50",
  occupied:  "bg-orange-50",
  reserved:  "bg-blue-50",
};

export function TableManagement() {
  const { currentOutlet } = useOutlet();
  const restaurantId = currentOutlet?.id;

  const [tables, setTables]                   = useState<TableItem[]>([]);
  const [floors, setFloors]                   = useState<FloorItem[]>([]);
  const [sections, setSections]               = useState<SectionItem[]>([]);
  const [loading, setLoading]                 = useState(true);
  const [error, setError]                     = useState<string | null>(null);
  const [selectedTable, setSelectedTable]     = useState<TableItem | null>(null);
  const [selectedSection, setSelectedSection] = useState("All");
  const [floorDesignerOpen, setFloorDesignerOpen] = useState(false);
  const [draggingId, setDraggingId]           = useState<number | null>(null);
  const [tablePositions, setTablePositions]   = useState<Record<number, { x: number; y: number }>>({});

  // Add dialogs
  const [addFloorOpen, setAddFloorOpen]         = useState(false);
  const [addSectionOpen, setAddSectionOpen]     = useState(false);
  const [addTableOpen, setAddTableOpen]         = useState(false);
  const [newFloorName, setNewFloorName]         = useState("");
  const [newSectionName, setNewSectionName]     = useState("");
  const [newSectionFloorId, setNewSectionFloorId] = useState<string>("");
  const [newTableCode, setNewTableCode]         = useState("");
  const [newTableCapacity, setNewTableCapacity] = useState("4");
  const [newTableSectionId, setNewTableSectionId] = useState<string>("");
  const [saving, setSaving]                     = useState(false);

  async function fetchAll() {
    if (!restaurantId) { setLoading(false); return; }
    setLoading(true); setError(null);

    const [tablesRes, floorsRes, sectionsRes] = await Promise.all([
      supabase
        .from("dining_tables")
        .select("id, code, capacity, status, sections(id, name, floors(id, name))")
        .eq("restaurant_id", restaurantId)
        .order("id"),
      supabase
        .from("floors")
        .select("id, name")
        .eq("restaurant_id", restaurantId)
        .order("id"),
      supabase
        .from("sections")
        .select("id, name, floor_id, floors(name)")
        .eq("restaurant_id", restaurantId)
        .order("id"),
    ]);

    if (tablesRes.error) { setError(tablesRes.error.message); setLoading(false); return; }
    if (floorsRes.error) { setError(floorsRes.error.message); setLoading(false); return; }

    const mapped: TableItem[] = ((tablesRes.data ?? []) as DbTable[]).map((t) => ({
      id: t.id, code: t.code, capacity: t.capacity,
      status: (t.status as TableStatus) || "available",
      sectionId:   t.sections?.id ?? 0,
      sectionName: t.sections?.name ?? "—",
      floorName:   t.sections?.floors?.name ?? "—",
    }));

    setTables(mapped);
    setTablePositions((prev) => {
      const next = { ...prev };
      mapped.forEach((t, i) => {
        if (!next[t.id]) next[t.id] = { x: (i % 8) * 110 + 20, y: Math.floor(i / 8) * 100 + 20 };
      });
      return next;
    });

    setFloors((floorsRes.data ?? []).map((f: any) => ({ id: f.id, name: f.name })));
    setSections((sectionsRes.data ?? []).map((s: any) => ({
      id: s.id, name: s.name, floor_id: s.floor_id,
      floorName: (s.floors as any)?.name ?? "—",
    })));

    setLoading(false);
  }

  useEffect(() => { fetchAll(); }, [restaurantId]);

  const totalTables    = tables.length;
  const availableCount = tables.filter((t) => t.status === "available").length;
  const occupiedCount  = tables.filter((t) => t.status === "occupied").length;
  const reservedCount  = tables.filter((t) => t.status === "reserved").length;

  const sectionMap = new Map<string, SectionGroup>();
  tables.forEach((t) => {
    if (!sectionMap.has(t.sectionName)) sectionMap.set(t.sectionName, { sectionName: t.sectionName, floorName: t.floorName, tables: [] });
    sectionMap.get(t.sectionName)!.tables.push(t);
  });
  const sectionGroups = Array.from(sectionMap.values());
  const visibleGroups = selectedSection === "All" ? sectionGroups : sectionGroups.filter((g) => g.sectionName === selectedSection);

  async function cycleStatus(tableId: number) {
    const t = tables.find((x) => x.id === tableId);
    if (!t) return;
    const cycle: Record<TableStatus, TableStatus> = { available: "occupied", occupied: "reserved", reserved: "available" };
    const nextStatus = cycle[t.status];
    setTables((prev) => prev.map((x) => x.id === tableId ? { ...x, status: nextStatus } : x));
    const { error } = await supabase.from("dining_tables").update({ status: nextStatus }).eq("id", tableId);
    if (error) toast.error("Failed to update table status.");
  }

  async function handleAddFloor() {
    if (!newFloorName.trim() || !restaurantId) return;
    setSaving(true);
    const { error } = await supabase.from("floors").insert({ restaurant_id: restaurantId, name: newFloorName.trim() });
    setSaving(false);
    if (error) { toast.error("Failed to add floor: " + error.message); return; }
    toast.success(`Floor "${newFloorName}" added.`);
    setNewFloorName("");
    setAddFloorOpen(false);
    fetchAll();
  }

  async function handleAddSection() {
    if (!newSectionName.trim() || !newSectionFloorId || !restaurantId) {
      toast.error("Select a floor and enter a section name."); return;
    }
    setSaving(true);
    const { error } = await supabase.from("sections").insert({
      restaurant_id: restaurantId,
      floor_id:      parseInt(newSectionFloorId),
      name:          newSectionName.trim(),
    });
    setSaving(false);
    if (error) { toast.error("Failed to add section: " + error.message); return; }
    toast.success(`Section "${newSectionName}" added.`);
    setNewSectionName(""); setNewSectionFloorId("");
    setAddSectionOpen(false);
    fetchAll();
  }

  async function handleAddTable() {
    if (!newTableCode.trim() || !newTableSectionId || !restaurantId) {
      toast.error("Enter a table code and select a section."); return;
    }
    setSaving(true);
    const { error } = await supabase.from("dining_tables").insert({
      restaurant_id: restaurantId,
      section_id:    parseInt(newTableSectionId),
      code:          newTableCode.trim().toUpperCase(),
      capacity:      parseInt(newTableCapacity) || 4,
      status:        "available",
    });
    setSaving(false);
    if (error) { toast.error("Failed to add table: " + error.message); return; }
    toast.success(`Table "${newTableCode.toUpperCase()}" added.`);
    setNewTableCode(""); setNewTableCapacity("4"); setNewTableSectionId("");
    setAddTableOpen(false);
    fetchAll();
  }

  async function handleDeleteFloor(id: number) {
    const { error } = await supabase.from("floors").delete().eq("id", id);
    if (error) { toast.error("Failed to delete floor."); return; }
    toast.success("Floor deleted.");
    fetchAll();
  }

  async function handleDeleteSection(id: number) {
    const { error } = await supabase.from("sections").delete().eq("id", id);
    if (error) { toast.error("Failed to delete section."); return; }
    toast.success("Section deleted.");
    fetchAll();
  }

  async function handleDeleteTable(id: number) {
    const { error } = await supabase.from("dining_tables").delete().eq("id", id);
    if (error) { toast.error("Failed to delete table."); return; }
    toast.success("Table deleted.");
    setSelectedTable(null);
    fetchAll();
  }

  if (!restaurantId) return (
    <div className="p-6 flex items-center justify-center min-h-64">
      <p className="text-muted-foreground">No outlet selected.</p>
    </div>
  );

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold">Table Management</h1>
          <p className="text-muted-foreground mt-1">Live view across all sections and floors</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchAll} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} />Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={() => setFloorDesignerOpen(true)}>Floor Designer</Button>
          <Button size="sm" onClick={() => setAddTableOpen(true)} disabled={sections.length === 0}>
            <Plus className="w-4 h-4 mr-1" />Add Table
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          Failed to load tables: {error}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Total Tables", value: totalTables,    color: "bg-slate-100 text-slate-800"   },
          { label: "Available",    value: availableCount, color: "bg-green-100 text-green-800"   },
          { label: "Occupied",     value: occupiedCount,  color: "bg-orange-100 text-orange-800" },
          { label: "Reserved",     value: reservedCount,  color: "bg-blue-100 text-blue-800"     },
        ].map((s, i) => (
          <Card key={i} className="shadow-sm">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-2xl font-bold mt-0.5">{loading ? "—" : s.value}</p>
              </div>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${s.color}`}>
                {loading ? "…" : s.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="tables">
        <TabsList>
          <TabsTrigger value="tables">Live Table Map</TabsTrigger>
          <TabsTrigger value="sections">Floors &amp; Sections</TabsTrigger>
          <TabsTrigger value="qr">QR Codes</TabsTrigger>
        </TabsList>

        {/* ── LIVE TABLE MAP ── */}
        <TabsContent value="tables" className="space-y-5 mt-4">
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setSelectedSection("All")}
              className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${selectedSection === "All" ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}>
              All Sections
            </button>
            {sectionGroups.map((g) => (
              <button key={g.sectionName} onClick={() => setSelectedSection(g.sectionName)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${selectedSection === g.sectionName ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}>
                {g.sectionName}
              </button>
            ))}
          </div>

          {loading && (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading tables…
            </div>
          )}

          {!loading && tables.length === 0 && (
            <Card className="shadow-sm">
              <CardContent className="p-12 text-center space-y-3">
                <p className="text-muted-foreground font-medium">No tables found.</p>
                <p className="text-sm text-muted-foreground">Add a Floor → Section → Tables to get started.</p>
                <div className="flex gap-2 justify-center pt-1">
                  <Button size="sm" variant="outline" onClick={() => setAddFloorOpen(true)}>
                    <Plus className="w-3 h-3 mr-1" />Add Floor
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setAddSectionOpen(true)} disabled={floors.length === 0}>
                    <Plus className="w-3 h-3 mr-1" />Add Section
                  </Button>
                  <Button size="sm" onClick={() => setAddTableOpen(true)} disabled={sections.length === 0}>
                    <Plus className="w-3 h-3 mr-1" />Add Table
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {!loading && visibleGroups.map((group) => (
            <Card key={group.sectionName} className="shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span>{group.sectionName}</span>
                    <Badge variant="outline" className="text-xs font-normal text-muted-foreground">{group.floorName}</Badge>
                  </div>
                  <div className="flex items-center gap-3 text-sm font-normal text-muted-foreground">
                    <span className="text-green-600">{group.tables.filter((t) => t.status === "available").length} free</span>
                    <span className="text-orange-600">{group.tables.filter((t) => t.status === "occupied").length} occupied</span>
                    <span className="text-blue-600">{group.tables.filter((t) => t.status === "reserved").length} reserved</span>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {group.tables.map((table) => (
                    <div key={table.id}
                      className={`relative p-3 rounded-xl border-2 ${statusColors[table.status]} ${statusBg[table.status]} cursor-pointer transition-all hover:shadow-md`}
                      onClick={() => setSelectedTable(table)}>
                      <div className="text-center">
                        <div className="text-2xl font-bold mb-1">{table.code}</div>
                        <div className="flex items-center justify-center gap-1 text-xs mb-2 text-muted-foreground">
                          <Users className="w-3 h-3" /> {table.capacity} seats
                        </div>
                        <Badge variant="outline" className={`text-xs ${statusColors[table.status]}`}>{table.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}

          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-green-200 border border-green-400" /> Available</div>
            <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-orange-200 border border-orange-400" /> Occupied</div>
            <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-blue-200 border border-blue-400" /> Reserved</div>
          </div>
        </TabsContent>

        {/* ── FLOORS & SECTIONS ── */}
        <TabsContent value="sections" className="space-y-4 mt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Floors &amp; Sections</h2>
            <div className="flex gap-2">
              <Button size="sm" variant="outline"
                onClick={() => { setNewSectionFloorId(""); setAddSectionOpen(true); }}
                disabled={floors.length === 0}>
                <Plus className="w-4 h-4 mr-1" />Add Section
              </Button>
              <Button size="sm" onClick={() => setAddFloorOpen(true)}>
                <Plus className="w-4 h-4 mr-1" />Add Floor
              </Button>
            </div>
          </div>

          {loading && (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading…
            </div>
          )}

          {!loading && floors.length === 0 && (
            <Card className="shadow-sm">
              <CardContent className="p-10 text-center space-y-3">
                <p className="text-muted-foreground">No floors yet. Start by adding a floor.</p>
                <Button size="sm" onClick={() => setAddFloorOpen(true)}>
                  <Plus className="w-4 h-4 mr-1" />Add First Floor
                </Button>
              </CardContent>
            </Card>
          )}

          <div className="space-y-4">
            {floors.map((floor) => {
              const floorSections = sections.filter((s) => s.floor_id === floor.id);
              return (
                <Card key={floor.id} className="shadow-sm">
                  <CardHeader className="pb-2 pt-4">
                    <CardTitle className="flex items-center justify-between text-base">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-primary" />
                        <span>{floor.name}</span>
                        <Badge variant="secondary" className="text-xs">{floorSections.length} section{floorSections.length !== 1 ? "s" : ""}</Badge>
                      </div>
                      <div className="flex gap-1">
                        <Button size="sm" variant="outline" className="h-7 text-xs px-2"
                          onClick={() => { setNewSectionFloorId(String(floor.id)); setAddSectionOpen(true); }}>
                          <Plus className="w-3 h-3 mr-1" />Add Section
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-red-500 hover:text-red-700 hover:bg-red-50"
                          onClick={() => handleDeleteFloor(floor.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    {floorSections.length === 0 && (
                      <p className="text-sm text-muted-foreground py-2 pl-1">No sections — add one above.</p>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-1">
                      {floorSections.map((section) => {
                        const sectionTables = tables.filter((t) => t.sectionId === section.id);
                        return (
                          <div key={section.id} className="rounded-lg border p-3 bg-muted/20">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-1.5">
                                <ChevronRight className="w-3 h-3 text-muted-foreground" />
                                <span className="font-medium text-sm">{section.name}</span>
                              </div>
                              <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-red-400 hover:text-red-600 hover:bg-red-50"
                                onClick={() => handleDeleteSection(section.id)}>
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            </div>
                            <div className="space-y-1 text-xs text-muted-foreground">
                              <div className="flex justify-between"><span>Tables</span><span className="font-medium text-foreground">{sectionTables.length}</span></div>
                              <div className="flex justify-between"><span>Available</span><span className="font-medium text-green-600">{sectionTables.filter((t) => t.status === "available").length}</span></div>
                              <div className="flex justify-between"><span>Occupied</span><span className="font-medium text-orange-600">{sectionTables.filter((t) => t.status === "occupied").length}</span></div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* ── QR CODES ── */}
        <TabsContent value="qr" className="space-y-4 mt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">QR Code Management</h2>
            <Button size="sm" className="gap-2"><QrCode className="w-4 h-4" /> Generate All QR Codes</Button>
          </div>
          <p className="text-sm text-muted-foreground">Guest scans → digital menu → orders trigger KOT/BOT routing.</p>
          {!loading && tables.length === 0 && <p className="text-sm text-muted-foreground">No tables to generate QR codes for.</p>}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {tables.map((table) => (
              <Card key={table.id} className="shadow-sm">
                <CardContent className="p-4 text-center">
                  <div className="w-20 h-20 bg-muted rounded-lg mx-auto mb-3 flex items-center justify-center">
                    <QrCode className="w-12 h-12 text-muted-foreground" />
                  </div>
                  <p className="font-semibold text-sm">{table.code}</p>
                  <p className="text-xs text-muted-foreground">{table.sectionName} · {table.floorName}</p>
                  <div className="flex gap-1 mt-3">
                    <Button size="sm" variant="outline" className="flex-1 h-7 text-xs">Download</Button>
                    <Button size="sm" variant="outline" className="flex-1 h-7 text-xs">Print</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* ── Table Detail Dialog ── */}
      <Dialog open={!!selectedTable} onOpenChange={() => setSelectedTable(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Table {selectedTable?.code} — {selectedTable?.sectionName}</DialogTitle>
            <DialogDescription>Manage this table</DialogDescription>
          </DialogHeader>
          {selectedTable && (
            <div className="space-y-3 py-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-muted"><p className="text-xs text-muted-foreground">Status</p><p className="font-semibold capitalize">{selectedTable.status}</p></div>
                <div className="p-3 rounded-lg bg-muted"><p className="text-xs text-muted-foreground">Seats</p><p className="font-semibold">{selectedTable.capacity}</p></div>
                <div className="p-3 rounded-lg bg-muted"><p className="text-xs text-muted-foreground">Section</p><p className="font-semibold">{selectedTable.sectionName}</p></div>
                <div className="p-3 rounded-lg bg-muted"><p className="text-xs text-muted-foreground">Floor</p><p className="font-semibold">{selectedTable.floorName}</p></div>
              </div>
              <div className="flex gap-2 pt-2">
                <Button size="sm" className="flex-1" variant="outline"
                  onClick={() => { cycleStatus(selectedTable.id); setSelectedTable(null); }}>
                  Change Status
                </Button>
                {selectedTable.status === "available" && <Button size="sm" className="flex-1">Seat Guest</Button>}
                {selectedTable.status === "occupied"  && <Button size="sm" className="flex-1 bg-green-600 hover:bg-green-700">Print Bill</Button>}
                <Button size="sm" variant="ghost" className="text-red-500 hover:text-red-700 hover:bg-red-50"
                  onClick={() => handleDeleteTable(selectedTable.id)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Add Floor Dialog ── */}
      <Dialog open={addFloorOpen} onOpenChange={setAddFloorOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><MapPin className="w-4 h-4 text-primary" />Add Floor</DialogTitle>
          </DialogHeader>
          <div className="space-y-1 py-2">
            <Label className="text-xs font-medium">Floor Name</Label>
            <Input placeholder="e.g. Ground Floor, First Floor, Terrace"
              value={newFloorName} onChange={(e) => setNewFloorName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddFloor()} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddFloorOpen(false)}>Cancel</Button>
            <Button onClick={handleAddFloor} disabled={saving || !newFloorName.trim()}>
              {saving ? "Adding…" : "Add Floor"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Add Section Dialog ── */}
      <Dialog open={addSectionOpen} onOpenChange={setAddSectionOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Plus className="w-4 h-4 text-primary" />Add Section</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-medium">Floor</Label>
              <Select value={newSectionFloorId} onValueChange={setNewSectionFloorId}>
                <SelectTrigger><SelectValue placeholder="Select floor" /></SelectTrigger>
                <SelectContent>
                  {floors.map((f) => <SelectItem key={f.id} value={String(f.id)}>{f.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Section Name</Label>
              <Input placeholder="e.g. Indoor, Outdoor, VIP, Bar Area"
                value={newSectionName} onChange={(e) => setNewSectionName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddSection()} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddSectionOpen(false)}>Cancel</Button>
            <Button onClick={handleAddSection} disabled={saving || !newSectionName.trim() || !newSectionFloorId}>
              {saving ? "Adding…" : "Add Section"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Add Table Dialog ── */}
      <Dialog open={addTableOpen} onOpenChange={setAddTableOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Plus className="w-4 h-4 text-primary" />Add Table</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-medium">Section</Label>
              <Select value={newTableSectionId} onValueChange={setNewTableSectionId}>
                <SelectTrigger><SelectValue placeholder="Select section" /></SelectTrigger>
                <SelectContent>
                  {sections.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name} <span className="text-muted-foreground">({s.floorName})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-medium">Table Code</Label>
                <Input placeholder="e.g. T1, B2" value={newTableCode}
                  onChange={(e) => setNewTableCode(e.target.value)}
                  className="uppercase" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-medium">Capacity (seats)</Label>
                <Input type="number" min={1} max={50} value={newTableCapacity}
                  onChange={(e) => setNewTableCapacity(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddTableOpen(false)}>Cancel</Button>
            <Button onClick={handleAddTable} disabled={saving || !newTableCode.trim() || !newTableSectionId}>
              {saving ? "Adding…" : "Add Table"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Floor Designer ── */}
      <Dialog open={floorDesignerOpen} onOpenChange={setFloorDesignerOpen}>
        <DialogContent className="max-w-4xl w-full">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><MapPin className="w-5 h-5 text-primary" /> Floor Designer</DialogTitle>
            <DialogDescription>Drag tables to rearrange. Click to cycle status.</DialogDescription>
          </DialogHeader>
          <div
            className="relative w-full bg-muted/30 border-2 border-dashed border-border rounded-xl overflow-hidden"
            style={{ height: 480 }}
            onMouseMove={(e) => {
              if (draggingId === null) return;
              const rect = e.currentTarget.getBoundingClientRect();
              setTablePositions((prev) => ({
                ...prev,
                [draggingId]: {
                  x: Math.max(0, Math.min(e.clientX - rect.left - 40, rect.width - 90)),
                  y: Math.max(0, Math.min(e.clientY - rect.top - 20, rect.height - 60)),
                },
              }));
            }}
            onMouseUp={() => setDraggingId(null)}
            onMouseLeave={() => setDraggingId(null)}>
            {tables.map((table) => {
              const pos = tablePositions[table.id] ?? { x: 20, y: 20 };
              const cm: Record<string, string> = {
                available: "bg-green-100 border-green-400 text-green-800",
                occupied:  "bg-orange-100 border-orange-400 text-orange-800",
                reserved:  "bg-blue-100 border-blue-400 text-blue-800",
              };
              return (
                <div key={table.id}
                  className={`absolute select-none cursor-grab active:cursor-grabbing border-2 rounded-xl px-2 py-1.5 text-center shadow-sm hover:shadow-md ${cm[table.status]} ${draggingId === table.id ? "ring-2 ring-primary shadow-lg scale-105" : ""}`}
                  style={{ left: pos.x, top: pos.y, width: 88, userSelect: "none" }}
                  onMouseDown={() => setDraggingId(table.id)}
                  onClick={() => { if (draggingId !== null) return; cycleStatus(table.id); }}>
                  <p className="font-bold text-xs">{table.code}</p>
                  <p className="text-[10px] opacity-70">{table.capacity}p</p>
                  <p className="text-[9px] capitalize opacity-60">{table.status}</p>
                </div>
              );
            })}
            {tables.length === 0 && !loading && (
              <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
                No tables to display
              </div>
            )}
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground mt-1">
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-green-200 border border-green-400 inline-block" /> Available</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-orange-200 border border-orange-400 inline-block" /> Occupied</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-blue-200 border border-blue-400 inline-block" /> Reserved</span>
            <span className="ml-auto">Click to cycle · Drag to reposition</span>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFloorDesignerOpen(false)}>Close</Button>
            <Button onClick={() => setFloorDesignerOpen(false)}>Save Layout</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
