import { useState, useEffect, useRef } from "react";
import {
  CalendarCheck, Clock, Users, Phone, Plus, Check, X,
  Edit2, Bell, Trash2, AlertTriangle, Star, UserCheck,
  MapPin, Mail, RefreshCw
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Switch } from "../components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "../components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "../components/ui/select";
import {
  Tabs, TabsContent, TabsList, TabsTrigger
} from "../components/ui/tabs";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { useOutlet } from "../context/OutletContext";

// ─── Types ─────────────────────────────────────────────────────────────────────

type ReservationStatus = "confirmed" | "pending" | "cancelled" | "late" | "seated" | "completed";
type Occasion = "None" | "Birthday" | "Anniversary" | "Corporate" | "Date Night";
type Source = "Walk-in" | "Phone" | "Zomato" | "UrbanPiper" | "EazyDiner" | "Website";

interface Reservation {
  id: number;
  name: string;
  phone: string;
  email: string;
  pax: number;
  date: string;
  time: string;
  table: string;
  section: string;
  status: ReservationStatus;
  occasion: Occasion;
  source: Source;
  smoking: boolean;
  highChair: boolean;
  accessibility: boolean;
  notes: string;
}

interface SectionOption {
  id: number;
  name: string;
}

interface WaitlistEntry {
  id: number;
  name: string;
  phone: string;
  pax: number;
  addedAt: string;
  position: number;
  isPriority: boolean;
}

interface TableOption {
  id: number;
  code: string;
  status: string;
}

// ── Style maps ─────────────────────────────────────────────────────────────────

const sourceBadgeClass: Record<Source, string> = {
  "Zomato":     "bg-red-100 text-red-700 border-red-200",
  "UrbanPiper": "bg-orange-100 text-orange-700 border-orange-200",
  "EazyDiner":  "bg-green-100 text-green-700 border-green-200",
  "Phone":      "bg-blue-100 text-blue-700 border-blue-200",
  "Walk-in":    "bg-gray-100 text-gray-700 border-gray-200",
  "Website":    "bg-purple-100 text-purple-700 border-purple-200",
};

const statusBadgeClass: Record<ReservationStatus, string> = {
  confirmed: "bg-green-100 text-green-700",
  pending:   "bg-yellow-100 text-yellow-700",
  cancelled: "bg-red-100 text-red-700",
  late:      "bg-orange-100 text-orange-700",
  seated:    "bg-blue-100 text-blue-700",
  completed: "bg-gray-100 text-gray-600",
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function normalizePhone(raw: string) {
  return raw.replace(/\D/g, "").slice(-10);
}

function waitMinutes(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
}

function graceInfo(date: string, time: string): { minutes: number; label: string; color: string } {
  const dt   = new Date(`${date}T${time}:00`);
  const diff = Math.floor((Date.now() - dt.getTime()) / 60000);
  if (diff < 0)   return { minutes: diff, label: `in ${Math.abs(diff)}m`, color: "text-muted-foreground" };
  if (diff < 10)  return { minutes: diff, label: `+${diff}m`, color: "text-amber-500" };
  if (diff < 15)  return { minutes: diff, label: `+${diff}m`, color: "text-orange-500 font-semibold" };
  return { minutes: diff, label: "Grace expired", color: "text-red-600 font-semibold" };
}

// Blank form
const TODAY = new Date().toISOString().split("T")[0];
const BLANK_FORM: Omit<Reservation, "id" | "status"> = {
  name: "", phone: "", email: "", pax: 2,
  date: TODAY, time: "19:00", table: "", section: "",
  occasion: "None", source: "Walk-in",
  smoking: false, highChair: false, accessibility: false, notes: "",
};

// ── Reservation Form ───────────────────────────────────────────────────────────

interface ReservationFormProps {
  form: Omit<Reservation, "id" | "status">;
  onChange: (field: string, value: string | number | boolean) => void;
  dbTables: TableOption[];
  dbSections: SectionOption[];
  isEdit?: boolean;
}

function ReservationForm({ form, onChange, dbTables, dbSections, isEdit }: ReservationFormProps) {
  const filteredTables = form.section
    ? dbTables.filter((t) => (t as any).sectionName === form.section)
    : dbTables;
  return (
    <div className="space-y-4 overflow-y-auto max-h-[70vh] pr-1">
      {/* Row 1: Name & Phone */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs font-medium">Guest Name</Label>
          <Input placeholder="e.g. Rahul Sharma" value={form.name} onChange={e => onChange("name", e.target.value)} className="h-8 text-sm" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs font-medium">Mobile Number</Label>
          <Input placeholder="+91 98765 43210" value={form.phone} onChange={e => onChange("phone", e.target.value)} className="h-8 text-sm" />
        </div>
      </div>

      <div className="space-y-1">
        <Label className="text-xs font-medium">Email</Label>
        <Input placeholder="guest@email.com" value={form.email} onChange={e => onChange("email", e.target.value)} className="h-8 text-sm" />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1">
          <Label className="text-xs font-medium">Date</Label>
          <Input type="date" value={form.date} onChange={e => onChange("date", e.target.value)} className="h-8 text-sm" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs font-medium">Time</Label>
          <Input type="time" value={form.time} onChange={e => onChange("time", e.target.value)} className="h-8 text-sm" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs font-medium">Party Size</Label>
          <Input type="number" min={1} max={50} value={form.pax} onChange={e => onChange("pax", parseInt(e.target.value) || 1)} className="h-8 text-sm" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs font-medium">Section</Label>
          <Select value={form.section} onValueChange={v => { onChange("section", v); onChange("table", ""); }}>
            <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select section" /></SelectTrigger>
            <SelectContent>
              {dbSections.length === 0 ? (
                <SelectItem value="__none__" disabled>No sections in database</SelectItem>
              ) : (
                dbSections.map(s => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs font-medium">Table</Label>
          <Select value={form.table} onValueChange={v => onChange("table", v)}>
            <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select table" /></SelectTrigger>
            <SelectContent>
              {filteredTables.length === 0 ? (
                <SelectItem value="__none__" disabled>No tables available</SelectItem>
              ) : (
                filteredTables.map(t => (
                  <SelectItem key={t.id} value={t.code}>
                    {t.code} {t.status === "available" ? "🟢" : t.status === "occupied" ? "🔴" : "🔵"}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs font-medium">Occasion</Label>
          <Select value={form.occasion} onValueChange={v => onChange("occasion", v)}>
            <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(["None", "Birthday", "Anniversary", "Corporate", "Date Night"] as Occasion[]).map(o => (
                <SelectItem key={o} value={o}>{o}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs font-medium">Booking Source</Label>
          <Select value={form.source} onValueChange={v => onChange("source", v)}>
            <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(["Walk-in", "Phone", "Zomato", "UrbanPiper", "EazyDiner", "Website"] as Source[]).map(s => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {([
          { key: "smoking",       label: "Smoking Area"       },
          { key: "highChair",     label: "High Chair"         },
          { key: "accessibility", label: "Accessibility Req." },
        ] as { key: keyof typeof form; label: string }[]).map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between rounded-md border px-3 py-2">
            <span className="text-xs font-medium">{label}</span>
            <Switch checked={!!form[key]} onCheckedChange={v => onChange(key, v)} />
          </div>
        ))}
      </div>

      <div className="space-y-1">
        <Label className="text-xs font-medium">Special Notes</Label>
        <Textarea placeholder="Allergies, arrangements, preferences..." value={form.notes} onChange={e => onChange("notes", e.target.value)} className="text-sm resize-none h-20" />
      </div>
    </div>
  );
}

// ── Grace Timer cell ──────────────────────────────────────────────────────────

function GraceCell({ date, time, status, onLate }: {
  date: string; time: string; status: ReservationStatus; onLate: () => void;
}) {
  const [, tick] = useState(0);
  const calledLate = useRef(false);

  useEffect(() => {
    if (status !== "confirmed" && status !== "late") return;
    const id = setInterval(() => tick(n => n + 1), 30000);
    return () => clearInterval(id);
  }, [status]);

  const { minutes, label, color } = graceInfo(date, time);

  useEffect(() => {
    if (status === "confirmed" && minutes >= 15 && !calledLate.current) {
      calledLate.current = true;
      onLate();
    }
  }, [minutes, status, onLate]);

  if (status === "cancelled" || status === "completed") return <span className="text-muted-foreground text-xs">—</span>;
  if (status === "seated")    return <Badge className="text-xs bg-blue-100 text-blue-700">Seated</Badge>;
  if (minutes < 0)            return <span className="text-xs text-muted-foreground">{label}</span>;
  if (minutes >= 15) {
    return (
      <div className="flex flex-col gap-1">
        <span className={`text-xs ${color}`}>{label}</span>
        <Badge className="text-xs bg-red-100 text-red-700 w-fit">Table Released</Badge>
      </div>
    );
  }
  return <span className={`text-xs ${color}`}>{label}</span>;
}

// ── Main Component ────────────────────────────────────────────────────────────

export function Reservations() {
  const { currentOutlet } = useOutlet();
  const restaurantId = currentOutlet?.id;

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [dbTables, setDbTables]         = useState<TableOption[]>([]);
  const [dbSections, setDbSections]     = useState<SectionOption[]>([]);
  const [loading, setLoading]           = useState(true);
  const [waitlist, setWaitlist]         = useState<WaitlistEntry[]>([]);

  const [search, setSearch]             = useState("");
  const [dateFilter, setDateFilter]     = useState<"all" | "today" | "tomorrow" | "week">("all");

  const [newOpen, setNewOpen]           = useState(false);
  const [editOpen, setEditOpen]         = useState(false);
  const [editTarget, setEditTarget]     = useState<Reservation | null>(null);

  const [form, setForm]                 = useState<Omit<Reservation, "id" | "status">>({ ...BLANK_FORM });
  const [removeConfirm, setRemoveConfirm] = useState<number | null>(null);
  const [, tickWaitlist]                  = useState(0);

  // Live-refresh waitlist wait-times every minute
  useEffect(() => {
    const id = setInterval(() => tickWaitlist(n => n + 1), 60000);
    return () => clearInterval(id);
  }, []);

  // ── Fetch data from DB ───────────────────────────────────────────────────
  async function fetchData() {
    if (!restaurantId) { setLoading(false); return; }
    setLoading(true);

    // Fetch reservations with guest data
    const { data: resData } = await supabase
      .from("reservations")
      .select(`
        id, reservation_time, pax, source, status,
        guests ( id, name, phone, email )
      `)
      .eq("restaurant_id", restaurantId)
      .order("reservation_time");

    // Fetch dining tables (with section name for filtering)
    const { data: tableData } = await supabase
      .from("dining_tables")
      .select("id, code, status, sections(name)")
      .eq("restaurant_id", restaurantId)
      .order("id");

    // Fetch sections
    const { data: sectionData } = await supabase
      .from("sections")
      .select("id, name")
      .eq("restaurant_id", restaurantId)
      .order("name");

    // Map reservations to local shape
    const mapped: Reservation[] = (resData ?? []).map((r: any) => {
      const dt = new Date(r.reservation_time);
      return {
        id:            r.id,
        name:          r.guests?.name  ?? "Unknown Guest",
        phone:         r.guests?.phone ?? "",
        email:         r.guests?.email ?? "",
        pax:           r.pax,
        date:          dt.toISOString().split("T")[0],
        time:          dt.toTimeString().slice(0, 5),
        table:         "",   // not stored in current schema
        section:       "Indoor" as Section,
        status:        (r.status?.toLowerCase() ?? "pending") as ReservationStatus,
        occasion:      "None" as Occasion,
        source:        (r.source ?? "Walk-in") as Source,
        smoking:       false,
        highChair:     false,
        accessibility: false,
        notes:         "",
      };
    });

    setReservations(mapped);
    setDbTables((tableData ?? []).map((t: any) => ({
      id: t.id, code: t.code, status: t.status,
      sectionName: (t.sections as any)?.name ?? "",
    })));
    setDbSections((sectionData ?? []).map((s: any) => ({ id: s.id, name: s.name })));
    setLoading(false);
  }

  useEffect(() => { fetchData(); }, [restaurantId]);

  // ── Form handlers ────────────────────────────────────────────────────────
  function handleFormChange(field: string, value: string | number | boolean) {
    setForm(prev => ({ ...prev, [field]: value }));
  }

  // ── Save new reservation to DB ────────────────────────────────────────────
  async function saveNew() {
    if (!form.name.trim() || !form.phone.trim()) {
      toast.error("Guest name and phone are required.");
      return;
    }
    if (!restaurantId) return;

    // Upsert guest
    let guestId: number | null = null;
    const { data: existingGuest } = await supabase
      .from("guests")
      .select("id")
      .eq("phone", form.phone)
      .maybeSingle();

    if (existingGuest) {
      guestId = existingGuest.id;
    } else {
      const { data: newGuest, error: gErr } = await supabase
        .from("guests")
        .insert({ restaurant_id: restaurantId, name: form.name, phone: form.phone, email: form.email || null })
        .select("id")
        .single();
      if (gErr) { toast.error("Failed to create guest."); return; }
      guestId = newGuest.id;
    }

    // Create reservation
    const reservationTime = new Date(`${form.date}T${form.time}:00`).toISOString();
    const { error: rErr } = await supabase
      .from("reservations")
      .insert({
        restaurant_id:    restaurantId,
        guest_id:         guestId,
        reservation_time: reservationTime,
        pax:              form.pax,
        source:           form.source,
        status:           "pending",
      });

    if (rErr) { toast.error("Failed to create reservation."); return; }

    toast.success(`Reservation created for ${form.name}`);
    setNewOpen(false);
    fetchData();
  }

  // ── Edit / update reservation ─────────────────────────────────────────────
  async function saveEdit() {
    if (!editTarget) return;
    const reservationTime = new Date(`${form.date}T${form.time}:00`).toISOString();
    const { error } = await supabase
      .from("reservations")
      .update({ reservation_time: reservationTime, pax: form.pax, source: form.source })
      .eq("id", editTarget.id);

    if (error) { toast.error("Failed to update reservation."); return; }
    toast.success(`Reservation updated for ${form.name}`);
    setEditOpen(false);
    fetchData();
  }

  // ── Status helpers ────────────────────────────────────────────────────────
  async function updateStatus(id: number, status: string) {
    await supabase.from("reservations").update({ status: status.toUpperCase() }).eq("id", id);
    setReservations(prev => prev.map(r => r.id === id ? { ...r, status: status as ReservationStatus } : r));
  }

  function markLate(id: number) {
    setReservations(prev => prev.map(r => r.id === id ? { ...r, status: "late" } : r));
    toast.warning("Guest marked as Late — 15-min grace expired.");
  }

  // ── Waitlist ──────────────────────────────────────────────────────────────
  function seatNow(id: number) {
    setWaitlist(prev => prev.filter(w => w.id !== id).map((w, i) => ({ ...w, position: i + 1 })));
    toast.success("Table assigned.");
  }

  function removeFromWaitlist(id: number) {
    setWaitlist(prev => prev.filter(w => w.id !== id).map((w, i) => ({ ...w, position: i + 1 })));
    setRemoveConfirm(null);
  }

  // ── Filter ────────────────────────────────────────────────────────────────
  const TOMORROW = new Date(new Date(TODAY).getTime() + 86400000).toISOString().split("T")[0];
  const WEEK_END  = new Date(new Date(TODAY).getTime() + 7 * 86400000).toISOString().split("T")[0];

  const filtered = reservations.filter(r => {
    const matchSearch = r.name.toLowerCase().includes(search.toLowerCase()) || r.phone.includes(search);
    const matchDate =
      dateFilter === "all"      ? true :
      dateFilter === "today"    ? r.date === TODAY :
      dateFilter === "tomorrow" ? r.date === TOMORROW :
      r.date >= TODAY && r.date <= WEEK_END;
    return matchSearch && matchDate;
  });

  const todayRes    = reservations.filter(r => r.date === TODAY);
  const confirmedN  = todayRes.filter(r => r.status === "confirmed" || r.status === "seated").length;
  const pendingN    = reservations.filter(r => r.status === "pending").length;
  const totalCovers = todayRes.reduce((a, r) => a + r.pax, 0);

  if (!restaurantId) return (
    <div className="p-6 flex items-center justify-center min-h-64">
      <p className="text-muted-foreground">No outlet selected.</p>
    </div>
  );

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Reservations</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Manage table bookings and guest reservations</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} />Refresh
          </Button>
          <Button className="gap-2" onClick={() => { setForm({ ...BLANK_FORM }); setNewOpen(true); }}>
            <Plus className="w-4 h-4" />New Reservation
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Today's Reservations", value: loading ? "…" : todayRes.length,  color: "text-blue-600"   },
          { label: "Confirmed Today",       value: loading ? "…" : confirmedN,       color: "text-green-600"  },
          { label: "Pending",               value: loading ? "…" : pendingN,         color: "text-yellow-600" },
          { label: "Total Covers Today",    value: loading ? "…" : totalCovers,      color: "text-purple-600" },
        ].map(s => (
          <Card key={s.label} className="shadow-sm">
            <CardContent className="pt-4 pb-4">
              <p className="text-sm text-muted-foreground">{s.label}</p>
              <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="reservations">
        <TabsList className="w-fit">
          <TabsTrigger value="reservations">Reservations</TabsTrigger>
          <TabsTrigger value="waitlist">
            Waitlist
            {waitlist.length > 0 && (
              <span className="ml-1.5 rounded-full bg-orange-500 text-white text-[10px] px-1.5 py-0.5 leading-none">{waitlist.length}</span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* RESERVATIONS TAB */}
        <TabsContent value="reservations" className="space-y-3 mt-3">
          <div className="flex gap-3 items-center flex-wrap">
            <Input placeholder="Search by name or phone..." value={search} onChange={e => setSearch(e.target.value)} className="w-72 h-9 text-sm" />
            {(["all", "today", "tomorrow", "week"] as const).map(f => (
              <Button key={f} size="sm" variant={dateFilter === f ? "default" : "outline"}
                onClick={() => setDateFilter(f)} className="capitalize h-9">
                {f === "all" ? "All" : f === "week" ? "This Week" : f.charAt(0).toUpperCase() + f.slice(1)}
              </Button>
            ))}
          </div>

          {loading && (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading reservations…
            </div>
          )}

          {!loading && (
            <Card className="shadow-sm">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[800px]">
                    <thead>
                      <tr className="border-b bg-muted/30">
                        {["#", "Guest", "Date & Time", "Pax", "Source", "Grace Timer", "Status", "Actions"].map(h => (
                          <th key={h} className="text-left text-xs font-medium text-muted-foreground px-3 py-3 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.length === 0 && (
                        <tr>
                          <td colSpan={8} className="px-4 py-8 text-center text-sm text-muted-foreground">
                            {reservations.length === 0 ? "No reservations in database yet." : "No reservations match your filter."}
                          </td>
                        </tr>
                      )}
                      {filtered.map(r => (
                        <tr key={r.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                          <td className="px-3 py-3 text-xs text-muted-foreground">{r.id}</td>
                          <td className="px-3 py-3">
                            <p className="font-medium text-sm">{r.name}</p>
                            <p className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="w-3 h-3" />{r.phone}</p>
                            {r.email && <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5"><Mail className="w-3 h-3" />{r.email}</p>}
                          </td>
                          <td className="px-3 py-3 text-sm whitespace-nowrap">
                            <div className="flex items-center gap-1 text-muted-foreground"><CalendarCheck className="w-3.5 h-3.5" />{r.date}</div>
                            <div className="flex items-center gap-1 text-muted-foreground mt-0.5"><Clock className="w-3.5 h-3.5" />{r.time}</div>
                          </td>
                          <td className="px-3 py-3">
                            <span className="flex items-center gap-1 text-sm"><Users className="w-3.5 h-3.5 text-muted-foreground" />{r.pax}</span>
                          </td>
                          <td className="px-3 py-3">
                            <Badge className={`text-xs border ${sourceBadgeClass[r.source]}`}>{r.source}</Badge>
                          </td>
                          <td className="px-3 py-3 min-w-[100px]">
                            <GraceCell date={r.date} time={r.time} status={r.status} onLate={() => markLate(r.id)} />
                          </td>
                          <td className="px-3 py-3">
                            <Badge className={`text-xs capitalize ${statusBadgeClass[r.status]}`}>{r.status}</Badge>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex gap-1 flex-wrap">
                              {r.status !== "cancelled" && r.status !== "completed" && (
                                <Button size="sm" variant="outline" className="h-7 px-2 text-xs gap-1"
                                  onClick={() => { const { id, status, ...rest } = r; setForm({ ...rest }); setEditTarget(r); setEditOpen(true); }}>
                                  <Edit2 className="w-3 h-3" />Edit
                                </Button>
                              )}
                              {r.status === "pending" && (
                                <Button size="sm" className="h-7 px-2 text-xs gap-1" onClick={() => updateStatus(r.id, "confirmed")}>
                                  <Check className="w-3 h-3" />Confirm
                                </Button>
                              )}
                              {r.status !== "cancelled" && r.status !== "completed" && (
                                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-red-500" onClick={() => updateStatus(r.id, "cancelled")}>
                                  <X className="w-3 h-3" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* WAITLIST TAB */}
        <TabsContent value="waitlist" className="mt-3">
          <Card className="shadow-sm">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-base">Waitlist Queue</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {waitlist.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-8">Waitlist is empty.</p>
              )}
              {waitlist.map(w => (
                <div key={w.id} className="flex items-center justify-between gap-3 border-b last:border-0 px-4 py-3 hover:bg-muted/20 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-bold shrink-0">{w.position}</div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm">{w.name}</p>
                        {w.isPriority && <Badge className="text-[10px] bg-red-100 text-red-700 gap-1"><AlertTriangle className="w-2.5 h-2.5" />Priority</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3" />{w.phone}
                        <span className="mx-1">·</span><Users className="w-3 h-3" />{w.pax} pax
                        <span className="mx-1">·</span><Clock className="w-3 h-3" />Waiting {waitMinutes(w.addedAt)}m
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button size="sm" className="h-7 px-2 text-xs gap-1 bg-green-600 hover:bg-green-700" onClick={() => seatNow(w.id)}><Check className="w-3 h-3" />Seat Now</Button>
                    <Button size="sm" variant="outline" className="h-7 px-2 text-xs gap-1"><Bell className="w-3 h-3" />Notify</Button>
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-red-500" onClick={() => setRemoveConfirm(w.id)}><Trash2 className="w-3 h-3" /></Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* NEW RESERVATION DIALOG */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Plus className="w-4 h-4" />New Reservation</DialogTitle></DialogHeader>
          <ReservationForm form={form} onChange={handleFormChange} dbTables={dbTables} dbSections={dbSections} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button onClick={saveNew}>Create Reservation</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* EDIT RESERVATION DIALOG */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Edit2 className="w-4 h-4" />Edit Reservation</DialogTitle></DialogHeader>
          <ReservationForm form={form} onChange={handleFormChange} dbTables={dbTables} dbSections={dbSections} isEdit />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={saveEdit}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* REMOVE CONFIRM DIALOG */}
      <Dialog open={removeConfirm !== null} onOpenChange={open => { if (!open) setRemoveConfirm(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2 text-red-600"><Trash2 className="w-4 h-4" />Remove from Waitlist</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Are you sure you want to remove this guest from the waitlist?</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoveConfirm(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => removeConfirm !== null && removeFromWaitlist(removeConfirm)}>Remove</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
