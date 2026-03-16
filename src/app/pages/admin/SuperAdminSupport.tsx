// SuperAdminSupport — Support Centre page

import { useState, useEffect } from "react";
import {
  LifeBuoy, Send, RefreshCw, ChevronDown, ChevronUp,
  MapPin, Phone, Mail, Ticket, Clock, CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { Button }  from "../../components/ui/button";
import { Input }   from "../../components/ui/input";
import { Badge }   from "../../components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import {
  createSupportTicket,
  getSupportTickets,
  type CRMSupportTicket,
} from "../../../lib/crmService";

// ── Priority badge ─────────────────────────────────────────────────────────────
function PriorityBadge({ priority }: { priority?: string }) {
  const map: Record<string, string> = {
    urgent: "bg-red-100 text-red-700 border-red-200",
    high:   "bg-orange-100 text-orange-700 border-orange-200",
    medium: "bg-blue-100 text-blue-700 border-blue-200",
    low:    "bg-gray-100 text-gray-600 border-gray-200",
  };
  const cls = map[(priority ?? "low").toLowerCase()] ?? map.low;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {priority ?? "Low"}
    </span>
  );
}

// ── Status badge ───────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status?: string }) {
  const map: Record<string, string> = {
    resolved:    "bg-green-100 text-green-700 border-green-200",
    "in-progress":"bg-blue-100 text-blue-700 border-blue-200",
    open:        "bg-amber-100 text-amber-700 border-amber-200",
    closed:      "bg-gray-100 text-gray-600 border-gray-200",
  };
  const key = (status ?? "open").toLowerCase();
  const cls = map[key] ?? map.open;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {status ?? "Open"}
    </span>
  );
}

// ── Empty form state ───────────────────────────────────────────────────────────
const EMPTY_FORM = {
  subject:     "",
  description: "",
  category:    "General",
  priority:    "Medium",
  raised_by:   "",
  contact:     "",
};

export function SuperAdminSupport() {
  const [form,        setForm]        = useState(EMPTY_FORM);
  const [submitting,  setSubmitting]  = useState(false);
  const [tickets,     setTickets]     = useState<CRMSupportTicket[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [expanded,    setExpanded]    = useState<number | null>(null);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const data = await getSupportTickets();
      setTickets(data);
    } catch {
      // noop
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadTickets(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim()) { toast.error("Subject is required"); return; }
    setSubmitting(true);
    try {
      await createSupportTicket({
        subject:     form.subject.trim(),
        description: form.description.trim() || undefined,
        category:    form.category,
        priority:    form.priority,
        status:      "open",
        raised_by:   form.raised_by.trim() || undefined,
        contact:     form.contact.trim() || undefined,
      });
      toast.success("Ticket created successfully!");
      setForm(EMPTY_FORM);
      await loadTickets();
    } catch {
      toast.error("Failed to create ticket. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <LifeBuoy className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Support Centre</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Raise tickets or contact us directly
            </p>
          </div>
        </div>
        <div className="flex flex-col text-sm text-muted-foreground gap-1">
          <span className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-primary" />
            #93/2nd floor, 8th E cross, 14th Main, Attiguppe, Vijayanagar, Bengaluru 560040
          </span>
          <span className="flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-primary" />
            <a href="tel:+917022922526" className="hover:text-foreground">+91-7022922526</a>
          </span>
          <span className="flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-primary" />
            <a href="mailto:support@treva.in" className="hover:text-foreground">support@treva.in</a>
          </span>
        </div>
      </div>

      {/* ── Two-column layout ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">

        {/* LEFT: Raise a Ticket form ──────────────────────────────────────── */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <Ticket className="w-4 h-4 text-primary" />
              Raise a Ticket
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Subject */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Subject *</label>
                <Input
                  className="h-9 text-sm"
                  placeholder="Brief summary of your issue"
                  value={form.subject}
                  onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                />
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Description</label>
                <textarea
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm
                    placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none min-h-[90px]"
                  placeholder="Describe your issue in detail…"
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                />
              </div>

              {/* Category + Priority */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Category</label>
                  <Select
                    value={form.category}
                    onValueChange={v => setForm(f => ({ ...f, category: v }))}
                  >
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["Billing", "Technical", "General", "Feature Request"].map(c => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Priority</label>
                  <Select
                    value={form.priority}
                    onValueChange={v => setForm(f => ({ ...f, priority: v }))}
                  >
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["Low", "Medium", "High", "Urgent"].map(p => (
                        <SelectItem key={p} value={p}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Your Name + Contact Email */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Your Name</label>
                  <Input
                    className="h-9 text-sm"
                    placeholder="Full name"
                    value={form.raised_by}
                    onChange={e => setForm(f => ({ ...f, raised_by: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Contact Email</label>
                  <Input
                    className="h-9 text-sm"
                    type="email"
                    placeholder="your@email.com"
                    value={form.contact}
                    onChange={e => setForm(f => ({ ...f, contact: e.target.value }))}
                  />
                </div>
              </div>

              <Button type="submit" className="w-full gap-2" disabled={submitting}>
                <Send className="w-4 h-4" />
                {submitting ? "Submitting…" : "Submit Ticket"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* RIGHT: My Tickets ──────────────────────────────────────────────── */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary" />
                My Tickets
                <Badge variant="secondary" className="text-xs ml-1">{tickets.length}</Badge>
              </CardTitle>
              <Button
                variant="ghost" size="sm" className="gap-1.5 text-xs h-7"
                onClick={loadTickets}
                disabled={loading}
              >
                <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="py-12 text-center text-sm text-muted-foreground">Loading…</div>
            ) : tickets.length === 0 ? (
              <div className="py-12 text-center">
                <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-muted-foreground opacity-30" />
                <p className="text-sm text-muted-foreground">No tickets raised yet</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {tickets.map(t => (
                  <div key={t.id} className="px-4 py-3">
                    <button
                      className="w-full text-left"
                      onClick={() => setExpanded(expanded === t.id ? null : (t.id ?? null))}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-mono text-muted-foreground">{t.ticket_no}</span>
                            <span className="text-sm font-medium truncate">{t.subject}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            {t.category && (
                              <Badge variant="outline" className="text-[10px] h-4 px-1.5">{t.category}</Badge>
                            )}
                            <PriorityBadge priority={t.priority} />
                            <StatusBadge   status={t.status}   />
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span className="text-[10px] text-muted-foreground">
                            {t.created_at
                              ? new Date(t.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" })
                              : ""}
                          </span>
                          {expanded === t.id
                            ? <ChevronUp   className="w-3.5 h-3.5 text-muted-foreground" />
                            : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
                        </div>
                      </div>
                    </button>
                    {expanded === t.id && t.description && (
                      <div className="mt-2 text-sm text-muted-foreground bg-muted/40 rounded-lg px-3 py-2">
                        {t.description}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
