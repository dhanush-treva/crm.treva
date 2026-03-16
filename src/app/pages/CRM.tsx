import { useState, useRef, useEffect } from "react";
import { Users, Gift, Star, TrendingUp, Send, MessageSquare, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Avatar, AvatarFallback } from "../components/ui/avatar";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "../components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { toast } from "sonner";
import { supabase } from "../../lib/supabase";
import { useOutlet } from "../context/OutletContext";

// ── Types ──────────────────────────────────────────────────────────────────────

type Tier = "New" | "Silver" | "Gold" | "Platinum";

interface Customer {
  id: number;
  name: string;
  phone: string;
  email: string;
  visits: number;
  spent: number;
  points: number;
  tier: Tier;
  notes: string;
}

interface Campaign {
  id: number;
  name: string;
  type: "SMS" | "WhatsApp" | "Email";
  segment: string;
  dateSent: string;
  recipients: number;
}

interface FeedbackLog {
  id: number;
  date: string;
  guestName: string;
  rating: number;
  comment: string;
  staff: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function tierFromPoints(pts: number): Tier {
  if (pts >= 2000) return "Platinum";
  if (pts >= 1000) return "Gold";
  if (pts >= 500)  return "Silver";
  return "New";
}

function tierColor(tier: Tier) {
  switch (tier) {
    case "Platinum": return "bg-purple-100 text-purple-800";
    case "Gold":     return "bg-yellow-100 text-yellow-800";
    case "Silver":   return "bg-gray-200 text-gray-800";
    default:         return "bg-blue-100 text-blue-700";
  }
}

function StarRating({ rating }: { rating: number }) {
  return (
    <span className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          className={`w-4 h-4 ${s <= rating ? "fill-yellow-400 text-yellow-400" : "text-gray-300"}`}
        />
      ))}
    </span>
  );
}

function channelBadgeColor(type: Campaign["type"]) {
  switch (type) {
    case "WhatsApp": return "bg-green-100 text-green-800";
    case "SMS":      return "bg-blue-100 text-blue-800";
    case "Email":    return "bg-orange-100 text-orange-800";
  }
}

// ── Guest Profile Sheet ────────────────────────────────────────────────────────

function GuestProfileSheet({ customer, open, onClose }: { customer: Customer | null; open: boolean; onClose: () => void }) {
  if (!customer) return null;
  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader className="mb-4">
          <SheetTitle>Guest Profile</SheetTitle>
        </SheetHeader>

        <div className="flex items-center gap-4 p-4 bg-muted/40 rounded-lg mb-6">
          <Avatar className="w-16 h-16 text-xl">
            <AvatarFallback>{customer.name.split(" ").map((n) => n[0]).join("") || "G"}</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-semibold">{customer.name || "—"}</h2>
              <Badge className={tierColor(customer.tier)}>{customer.tier}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{customer.phone}{customer.email ? ` · ${customer.email}` : ""}</p>
            <div className="flex gap-4 mt-2 text-sm">
              <span><span className="font-medium">{customer.visits}</span> visits</span>
              <span><span className="font-medium">₹{Number(customer.spent).toLocaleString("en-IN")}</span> total spend</span>
              <span><span className="font-medium">{customer.points}</span> pts</span>
            </div>
          </div>
        </div>

        {customer.notes && (
          <div className="mb-6">
            <h3 className="font-semibold mb-2 text-sm uppercase tracking-wide text-muted-foreground">Notes</h3>
            <p className="text-sm">{customer.notes}</p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ── New Campaign Dialog ────────────────────────────────────────────────────────

function NewCampaignDialog({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (c: Campaign) => void }) {
  const [name, setName] = useState("");
  const [channel, setChannel] = useState<Campaign["type"]>("WhatsApp");
  const [segment, setSegment] = useState("All");
  const [message, setMessage] = useState("");
  const [scheduleDate, setScheduleDate] = useState("");
  const idRef = useRef(100);

  function handleSave() {
    if (!name.trim()) return;
    onSave({ id: idRef.current++, name, type: channel, segment, dateSent: scheduleDate || new Date().toISOString().slice(0, 10), recipients: 0 });
    setName(""); setChannel("WhatsApp"); setSegment("All"); setMessage(""); setScheduleDate("");
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>New Campaign</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label>Campaign Name</Label>
            <Input placeholder="e.g. Diwali Special Offer" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Channel</Label>
              <Select value={channel} onValueChange={(v) => setChannel(v as Campaign["type"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="WhatsApp">WhatsApp</SelectItem>
                  <SelectItem value="SMS">SMS</SelectItem>
                  <SelectItem value="Email">Email</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Target Segment</Label>
              <Select value={segment} onValueChange={setSegment}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All</SelectItem>
                  <SelectItem value="VIP">VIP</SelectItem>
                  <SelectItem value="Regular">Regular</SelectItem>
                  <SelectItem value="Lapsed">Lapsed</SelectItem>
                  <SelectItem value="New">New</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label>Message Template</Label>
            <Textarea placeholder="Enter your message here…" value={message} onChange={(e) => setMessage(e.target.value)} rows={4} />
          </div>
          <div className="space-y-1">
            <Label>Schedule Date</Label>
            <Input type="date" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}><Send className="w-4 h-4 mr-2" />Send Campaign</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Log Feedback Dialog ────────────────────────────────────────────────────────

function LogFeedbackDialog({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (f: FeedbackLog) => void }) {
  const [guestName, setGuestName] = useState("");
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [staff, setStaff] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const idRef = useRef(1000);

  function handleSave() {
    if (!guestName.trim()) return;
    onSave({ id: idRef.current++, date, guestName, rating: Number(rating), comment, staff });
    setGuestName(""); setRating("5"); setComment(""); setStaff(""); setDate(new Date().toISOString().slice(0, 10));
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Log Feedback</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Guest Name</Label>
              <Input placeholder="e.g. Rahul Gupta" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Date</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Rating</Label>
              <Select value={rating} onValueChange={setRating}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[5, 4, 3, 2, 1].map((r) => (
                    <SelectItem key={r} value={String(r)}>{r} Star{r > 1 ? "s" : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Staff Served By</Label>
              <Input placeholder="e.g. Ravi Kumar" value={staff} onChange={(e) => setStaff(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Comments</Label>
            <Textarea placeholder="Guest feedback…" value={comment} onChange={(e) => setComment(e.target.value)} rows={3} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}>Save Feedback</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Add Customer Dialog ────────────────────────────────────────────────────────

function AddCustomerDialog({ open, onClose, outletId, onSaved }: { open: boolean; onClose: () => void; outletId: number; onSaved: () => void }) {
  const [name, setName]   = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!phone.trim()) { toast.error("Phone is required"); return; }
    setSaving(true);
    const { error } = await supabase.from("guests").insert({
      name: name.trim() || null, phone: phone.trim(),
      email: email.trim() || null,
    });
    setSaving(false);
    if (error) { toast.error("Failed to add customer"); return; }
    toast.success("Customer added");
    setName(""); setPhone(""); setEmail("");
    onClose(); onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Add Customer</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1"><Label>Phone *</Label><Input placeholder="+91 98765 43210" value={phone} onChange={e => setPhone(e.target.value)} /></div>
          <div className="space-y-1"><Label>Name</Label><Input placeholder="Full name" value={name} onChange={e => setName(e.target.value)} /></div>
          <div className="space-y-1"><Label>Email</Label><Input placeholder="email@example.com" type="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Saving…" : "Add Customer"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main CRM Component ─────────────────────────────────────────────────────────

export function CRM() {
  const { currentOutlet } = useOutlet();
  const outletId = currentOutlet?.id ?? 0;

  const [customers, setCustomers]   = useState<Customer[]>([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState("");

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  // Campaigns and feedback stay in-memory (no dedicated table yet)
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [campaignDialogOpen, setCampaignDialogOpen] = useState(false);
  const [feedbackLogs, setFeedbackLogs] = useState<FeedbackLog[]>([]);
  const [feedbackDialogOpen, setFeedbackDialogOpen] = useState(false);

  async function loadCustomers() {
    if (!outletId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("guests")
      .select("id, name, phone, email, created_at")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) toast.error("Failed to load customers");
    else {
      setCustomers((data ?? []).map(g => ({
        id:     g.id,
        name:   g.name ?? "",
        phone:  g.phone,
        email:  g.email ?? "",
        visits: 0,
        spent:  0,
        points: 0,
        tier:   "New" as Tier,
        notes:  "",
      })));
    }
    setLoading(false);
  }

  useEffect(() => { loadCustomers(); }, [outletId]);

  const filtered = customers.filter(c =>
    !search ||
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.phone.includes(search)
  );

  // ── Derived stats ────────────────────────────────────────────────────────
  const totalCustomers = customers.length;
  const avgRating = feedbackLogs.length
    ? (feedbackLogs.reduce((s, f) => s + f.rating, 0) / feedbackLogs.length).toFixed(1)
    : "—";
  const platinumCount = customers.filter(c => c.tier === "Platinum" || c.tier === "Gold").length;
  const retentionPct = totalCustomers > 0
    ? Math.round((customers.filter(c => c.visits > 1).length / totalCustomers) * 100)
    : 0;

  function openProfile(customer: Customer) {
    setSelectedCustomer(customer);
    setSheetOpen(true);
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold">CRM & Customers</h1>
          <p className="text-muted-foreground mt-1">Manage customer relationships and loyalty programs</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setCampaignDialogOpen(true)}>Create Campaign</Button>
          <Button onClick={() => setAddOpen(true)}>Add Customer</Button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Customers</p>
                <p className="text-2xl font-semibold mt-1">{totalCustomers.toLocaleString("en-IN")}</p>
              </div>
              <Users className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">VIP Guests</p>
                <p className="text-2xl font-semibold mt-1">{platinumCount}</p>
              </div>
              <Gift className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Avg Rating</p>
                <p className="text-2xl font-semibold mt-1">{avgRating}</p>
              </div>
              <Star className="w-8 h-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Retention Rate</p>
                <p className="text-2xl font-semibold mt-1">{retentionPct}%</p>
              </div>
              <TrendingUp className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs */}
      <Tabs defaultValue="customers">
        <TabsList>
          <TabsTrigger value="customers">Customers</TabsTrigger>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="feedback">Feedback</TabsTrigger>
        </TabsList>

        {/* ── Customers Tab ── */}
        <TabsContent value="customers">
          <Card className="shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Customers</CardTitle>
              <Input
                className="w-60"
                placeholder="Search by name or phone…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-center py-10 text-muted-foreground text-sm">Loading…</p>
              ) : filtered.length === 0 ? (
                <p className="text-center py-10 text-muted-foreground text-sm">No customers found.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Visits</TableHead>
                      <TableHead>Total Spent</TableHead>
                      <TableHead>Points</TableHead>
                      <TableHead>Tier</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((customer) => (
                      <TableRow key={customer.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openProfile(customer)}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar>
                              <AvatarFallback>{customer.name ? customer.name.split(" ").map((n) => n[0]).join("") : "G"}</AvatarFallback>
                            </Avatar>
                            <span className="font-medium">{customer.name || <span className="text-muted-foreground italic">No name</span>}</span>
                          </div>
                        </TableCell>
                        <TableCell>{customer.phone}</TableCell>
                        <TableCell>{customer.visits}</TableCell>
                        <TableCell>₹{Number(customer.spent).toLocaleString("en-IN")}</TableCell>
                        <TableCell>{customer.points}</TableCell>
                        <TableCell>
                          <Badge className={tierColor(customer.tier)}>{customer.tier}</Badge>
                        </TableCell>
                        <TableCell>
                          <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); openProfile(customer); }}>
                            View Profile
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Campaigns Tab ── */}
        <TabsContent value="campaigns">
          <Card className="shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Campaigns</CardTitle>
              <Button size="sm" onClick={() => setCampaignDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />New Campaign
              </Button>
            </CardHeader>
            <CardContent>
              {campaigns.length === 0 ? (
                <p className="text-center py-10 text-muted-foreground text-sm">No campaigns yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Campaign Name</TableHead>
                      <TableHead>Channel</TableHead>
                      <TableHead>Segment</TableHead>
                      <TableHead>Date Sent</TableHead>
                      <TableHead>Recipients</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {campaigns.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium">{c.name}</TableCell>
                        <TableCell><Badge className={channelBadgeColor(c.type)}>{c.type}</Badge></TableCell>
                        <TableCell>{c.segment}</TableCell>
                        <TableCell>{c.dateSent}</TableCell>
                        <TableCell>{c.recipients > 0 ? c.recipients.toLocaleString() : <span className="text-muted-foreground text-xs">Scheduled</span>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Feedback Tab ── */}
        <TabsContent value="feedback">
          <Card className="shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Feedback Collection</CardTitle>
              <Button size="sm" onClick={() => setFeedbackDialogOpen(true)}>
                <MessageSquare className="w-4 h-4 mr-2" />Log Feedback
              </Button>
            </CardHeader>
            <CardContent>
              {feedbackLogs.length === 0 ? (
                <p className="text-center py-10 text-muted-foreground text-sm">No feedback logged yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Guest Name</TableHead>
                      <TableHead>Rating</TableHead>
                      <TableHead>Comments</TableHead>
                      <TableHead>Staff</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {feedbackLogs.map((f) => (
                      <TableRow key={f.id}>
                        <TableCell className="whitespace-nowrap">{f.date}</TableCell>
                        <TableCell className="font-medium">{f.guestName}</TableCell>
                        <TableCell><StarRating rating={f.rating} /></TableCell>
                        <TableCell className="text-sm">{f.comment}</TableCell>
                        <TableCell className="text-sm">{f.staff}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <GuestProfileSheet customer={selectedCustomer} open={sheetOpen} onClose={() => setSheetOpen(false)} />
      <AddCustomerDialog open={addOpen} onClose={() => setAddOpen(false)} outletId={outletId} onSaved={loadCustomers} />
      <NewCampaignDialog
        open={campaignDialogOpen}
        onClose={() => setCampaignDialogOpen(false)}
        onSave={(c) => setCampaigns((prev) => [c, ...prev])}
      />
      <LogFeedbackDialog
        open={feedbackDialogOpen}
        onClose={() => setFeedbackDialogOpen(false)}
        onSave={(f) => setFeedbackLogs((prev) => [f, ...prev])}
      />
    </div>
  );
}
