// SuperAdminSubscriptions — Deals / Pipeline (Kanban) page

import { useState, useEffect, useRef } from "react";
import {
  Plus, Filter, IndianRupee, Calendar, Building2,
  Trash2, X, MessageSquare, Send, Server, ChevronDown,
} from "lucide-react";
import { Button }   from "../../components/ui/button";
import { Input }    from "../../components/ui/input";
import { Badge }    from "../../components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../../components/ui/sheet";
import { Label }    from "../../components/ui/label";
import { Textarea } from "../../components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "../../components/ui/select";
import {
  getDeals, createDeal, updateDeal, deleteDeal,
  getDealComments, addDealComment,
  CRMDeal, CRMDealComment,
} from "../../../lib/crmService";
import { crmSupabase } from "../../../lib/supabaseCRM";

// ── Constants ─────────────────────────────────────────────────────────────────

type DealStage = "New" | "Qualified" | "Interested" | "Opportunities" | "Won" | "Lost";

const STAGES: {
  key: DealStage;
  label: string;
  textColor: string;
  bgColor: string;
  headerBg: string;
  badgeVariant: string;
}[] = [
  { key: "New",           label: "New",           textColor: "text-slate-700",  bgColor: "bg-slate-50",  headerBg: "bg-slate-100",  badgeVariant: "secondary" },
  { key: "Qualified",     label: "Qualified",     textColor: "text-blue-700",   bgColor: "bg-blue-50",   headerBg: "bg-blue-100",   badgeVariant: "secondary" },
  { key: "Interested",    label: "Interested",    textColor: "text-violet-700", bgColor: "bg-violet-50", headerBg: "bg-violet-100", badgeVariant: "secondary" },
  { key: "Opportunities", label: "Opportunities", textColor: "text-amber-700",  bgColor: "bg-amber-50",  headerBg: "bg-amber-100",  badgeVariant: "secondary" },
  { key: "Won",           label: "Won",           textColor: "text-green-700",  bgColor: "bg-green-50",  headerBg: "bg-green-100",  badgeVariant: "secondary" },
  { key: "Lost",          label: "Lost",          textColor: "text-red-700",    bgColor: "bg-red-50",    headerBg: "bg-red-100",    badgeVariant: "secondary" },
];

const STAGE_KEYS = STAGES.map((s) => s.key);

const SOURCES = ["Website", "Organic", "Referral", "Campaign", "Social Media", "Cold Call", "Email", "Event", "Other"];
const CURRENCIES = ["INR", "USD", "EUR", "GBP"];

const PROB_COLOR = (p: number) => {
  if (p >= 75) return "bg-green-100 text-green-700";
  if (p >= 50) return "bg-amber-100 text-amber-700";
  if (p >= 25) return "bg-blue-100 text-blue-700";
  return "bg-slate-100 text-slate-600";
};

const fmt = (v: number) =>
  `₹${(v ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const fmtDate = (d?: string) => (d ? d.slice(0, 10) : "—");

const fmtTs = (ts?: string) => {
  if (!ts) return "";
  const d = new Date(ts);
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const EMPTY_FORM = (): Partial<CRMDeal> => ({
  deal_name: "",
  account_id: undefined,
  contact_id: undefined,
  value: 0,
  currency: "INR",
  stage: "New",
  probability: 20,
  expected_close_date: "",
  source: "Website",
  products: [],
  notes: "",
});

// ── Component ─────────────────────────────────────────────────────────────────

export function SuperAdminSubscriptions() {
  // data
  const [deals, setDeals] = useState<CRMDeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [servicesCount, setServicesCount] = useState<number>(0);

  // filter
  const [stageFilter, setStageFilter] = useState<DealStage | "All">("All");

  // detail drawer
  const [selectedDeal, setSelectedDeal] = useState<CRMDeal | null>(null);
  const [editForm, setEditForm] = useState<Partial<CRMDeal>>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // comments
  const [comments, setComments] = useState<CRMDealComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [addingComment, setAddingComment] = useState(false);
  const commentsEndRef = useRef<HTMLDivElement>(null);

  // add-deal sheet
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [addForm, setAddForm] = useState<Partial<CRMDeal>>(EMPTY_FORM());
  const [addLoading, setAddLoading] = useState(false);
  const [productsInput, setProductsInput] = useState("");

  // drag state
  const dragIdRef = useRef<number | null>(null);

  // ── Load ────────────────────────────────────────────────────────────────────

  const load = async () => {
    setLoading(true);
    try {
      const data = await getDeals();
      setDeals(data as CRMDeal[]);
    } catch (e) {
      console.error("getDeals error", e);
    } finally {
      setLoading(false);
    }
  };

  const loadServicesCount = async () => {
    try {
      const { count } = await crmSupabase
        .from("crm_services")
        .select("id", { count: "exact", head: true });
      setServicesCount(count ?? 0);
    } catch (e) {
      console.error("services count error", e);
    }
  };

  useEffect(() => {
    load();
    loadServicesCount();
  }, []);

  // ── Comments ────────────────────────────────────────────────────────────────

  const loadComments = async (dealId: number) => {
    setCommentsLoading(true);
    try {
      const data = await getDealComments(dealId);
      setComments(data);
    } catch (e) {
      console.error("getDealComments error", e);
    } finally {
      setCommentsLoading(false);
    }
  };

  useEffect(() => {
    if (commentsEndRef.current) {
      commentsEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [comments]);

  // ── Detail Drawer ────────────────────────────────────────────────────────────

  const openDetail = (deal: CRMDeal) => {
    setSelectedDeal(deal);
    setEditForm({ ...deal });
    setComments([]);
    setNewComment("");
    if (deal.id) loadComments(deal.id);
  };

  const closeDetail = () => {
    setSelectedDeal(null);
    setEditForm({});
    setComments([]);
  };

  const handleSaveChanges = async () => {
    if (!selectedDeal?.id) return;
    setSaving(true);
    try {
      const updated = await updateDeal(selectedDeal.id, editForm);
      setDeals((prev) =>
        prev.map((d) => (d.id === selectedDeal.id ? { ...d, ...editForm } : d))
      );
      setSelectedDeal({ ...selectedDeal, ...editForm });
      console.log("updated", updated);
    } catch (e) {
      console.error("updateDeal error", e);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedDeal?.id) return;
    if (!confirm(`Delete deal "${selectedDeal.deal_name}"? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await deleteDeal(selectedDeal.id, selectedDeal.deal_name);
      setDeals((prev) => prev.filter((d) => d.id !== selectedDeal.id));
      closeDetail();
    } catch (e) {
      console.error("deleteDeal error", e);
    } finally {
      setDeleting(false);
    }
  };

  const handleAddComment = async () => {
    if (!selectedDeal?.id || !newComment.trim()) return;
    setAddingComment(true);
    try {
      const c = await addDealComment(selectedDeal.id, newComment.trim());
      setComments((prev) => [...prev, c]);
      setNewComment("");
    } catch (e) {
      console.error("addDealComment error", e);
    } finally {
      setAddingComment(false);
    }
  };

  // ── Add Deal ─────────────────────────────────────────────────────────────────

  const handleAddDeal = async () => {
    if (!addForm.deal_name?.trim()) return;
    setAddLoading(true);
    try {
      const payload: CRMDeal = {
        ...addForm,
        deal_name: addForm.deal_name ?? "",
        stage: addForm.stage ?? "New",
        products: productsInput
          ? productsInput.split(",").map((p) => p.trim()).filter(Boolean)
          : [],
      };
      const created = await createDeal(payload);
      setDeals((prev) => [created as CRMDeal, ...prev]);
      setAddSheetOpen(false);
      setAddForm(EMPTY_FORM());
      setProductsInput("");
    } catch (e) {
      console.error("createDeal error", e);
    } finally {
      setAddLoading(false);
    }
  };

  // ── Drag & Drop ──────────────────────────────────────────────────────────────

  const handleDragStart = (e: React.DragEvent, dealId: number) => {
    dragIdRef.current = dealId;
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = async (e: React.DragEvent, targetStage: DealStage) => {
    e.preventDefault();
    const id = dragIdRef.current;
    if (id === null) return;
    const deal = deals.find((d) => d.id === id);
    if (!deal || deal.stage === targetStage) return;
    // Optimistic update
    setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, stage: targetStage } : d)));
    if (selectedDeal?.id === id) {
      setSelectedDeal((prev) => prev ? { ...prev, stage: targetStage } : prev);
      setEditForm((prev) => ({ ...prev, stage: targetStage }));
    }
    try {
      await updateDeal(id, { stage: targetStage, deal_name: deal.deal_name });
    } catch (e) {
      console.error("updateDeal (drag) error", e);
      // Revert on error
      setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, stage: deal.stage } : d)));
    }
    dragIdRef.current = null;
  };

  // ── Computed ─────────────────────────────────────────────────────────────────

  const visibleDeals =
    stageFilter === "All" ? deals : deals.filter((d) => d.stage === stageFilter);

  const pipelineTotal = deals
    .filter((d) => !["Won", "Lost"].includes(d.stage))
    .reduce((s, d) => s + (d.value ?? 0), 0);

  const wonTotal = deals
    .filter((d) => d.stage === "Won")
    .reduce((s, d) => s + (d.value ?? 0), 0);

  // ── Services Overview Card ───────────────────────────────────────────────────

  const ServicesOverview = () => (
    <Card className="border border-blue-200 bg-blue-50/60">
      <CardHeader className="pb-2 pt-4 px-4">
        <CardTitle className="text-sm font-semibold text-blue-800 flex items-center gap-2">
          <Server className="w-4 h-4" />
          Services Overview
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4">
        <div className="flex items-end gap-2">
          <span className="text-3xl font-bold text-blue-700">{servicesCount}</span>
          <span className="text-sm text-blue-600 mb-1">active services across all accounts</span>
        </div>
      </CardContent>
    </Card>
  );

  // ── Probability Badge ────────────────────────────────────────────────────────

  const ProbBadge = ({ p }: { p?: number }) => (
    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${PROB_COLOR(p ?? 0)}`}>
      {p ?? 0}%
    </span>
  );

  // ── Deal Card ────────────────────────────────────────────────────────────────

  const DealCard = ({ deal }: { deal: CRMDeal }) => (
    <div
      draggable
      onDragStart={(e) => handleDragStart(e, deal.id!)}
      onClick={() => openDetail(deal)}
      className="bg-background rounded-lg border border-border shadow-sm hover:shadow-md transition-all cursor-pointer select-none group"
    >
      <div className="p-3 space-y-2">
        <div className="flex items-start justify-between gap-1">
          <p className="text-sm font-semibold leading-tight text-primary group-hover:underline line-clamp-2">
            {deal.deal_name}
          </p>
          <ProbBadge p={deal.probability} />
        </div>
        {deal.account_name && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Building2 className="w-3 h-3 shrink-0" />
            <span className="truncate">{deal.account_name}</span>
          </div>
        )}
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-foreground flex items-center gap-0.5">
            <IndianRupee className="w-3 h-3" />
            {(deal.value ?? 0).toLocaleString("en-IN")}
          </span>
          {deal.expected_close_date && (
            <span className="text-muted-foreground flex items-center gap-0.5">
              <Calendar className="w-3 h-3" />
              {fmtDate(deal.expected_close_date)}
            </span>
          )}
        </div>
        {deal.products && deal.products.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {deal.products.slice(0, 2).map((p) => (
              <span key={p} className="px-1.5 py-0.5 bg-primary/10 text-primary rounded text-[10px] truncate max-w-[120px]">
                {p}
              </span>
            ))}
            {deal.products.length > 2 && (
              <span className="px-1.5 py-0.5 bg-muted text-muted-foreground rounded text-[10px]">
                +{deal.products.length - 2}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );

  // ── Field helper for edit form ────────────────────────────────────────────────

  const EditField = ({
    label, field, type = "text",
  }: { label: string; field: keyof CRMDeal; type?: string }) => (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        type={type}
        className="h-8 text-sm"
        value={(editForm[field] as string | number | undefined) ?? ""}
        onChange={(e) =>
          setEditForm((prev) => ({
            ...prev,
            [field]: type === "number" ? Number(e.target.value) : e.target.value,
          }))
        }
      />
    </div>
  );

  // ── Render ────────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Deals &amp; Pipeline</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {deals.length} deals &middot; Pipeline:{" "}
            <span className="font-semibold text-foreground">{fmt(pipelineTotal)}</span>
            &nbsp;&middot; Won:{" "}
            <span className="font-semibold text-green-600">{fmt(wonTotal)}</span>
          </p>
        </div>
        <Button size="sm" className="gap-1.5 shrink-0" onClick={() => setAddSheetOpen(true)}>
          <Plus className="w-4 h-4" /> Add Deal
        </Button>
      </div>

      {/* Services Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ServicesOverview />
        <Card className="border border-green-200 bg-green-50/60">
          <CardContent className="px-4 py-4">
            <p className="text-xs font-semibold text-green-700 mb-1">Won Deals</p>
            <p className="text-2xl font-bold text-green-700">
              {deals.filter((d) => d.stage === "Won").length}
            </p>
            <p className="text-xs text-green-600 mt-0.5">{fmt(wonTotal)} total value</p>
          </CardContent>
        </Card>
        <Card className="border border-amber-200 bg-amber-50/60">
          <CardContent className="px-4 py-4">
            <p className="text-xs font-semibold text-amber-700 mb-1">Open Pipeline</p>
            <p className="text-2xl font-bold text-amber-700">
              {deals.filter((d) => !["Won", "Lost"].includes(d.stage)).length}
            </p>
            <p className="text-xs text-amber-600 mt-0.5">{fmt(pipelineTotal)} total value</p>
          </CardContent>
        </Card>
        <Card className="border border-red-200 bg-red-50/60">
          <CardContent className="px-4 py-4">
            <p className="text-xs font-semibold text-red-700 mb-1">Lost Deals</p>
            <p className="text-2xl font-bold text-red-700">
              {deals.filter((d) => d.stage === "Lost").length}
            </p>
            <p className="text-xs text-red-600 mt-0.5">
              {fmt(deals.filter((d) => d.stage === "Lost").reduce((s, d) => s + (d.value ?? 0), 0))} total value
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Stage filter */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <Filter className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        <button
          onClick={() => setStageFilter("All")}
          className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors
            ${stageFilter === "All"
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
        >
          All ({deals.length})
        </button>
        {STAGES.map((s) => {
          const count = deals.filter((d) => d.stage === s.key).length;
          return (
            <button
              key={s.key}
              onClick={() => setStageFilter(s.key)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors
                ${stageFilter === s.key
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
            >
              {s.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Kanban Board */}
      {loading ? (
        <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
          Loading deals…
        </div>
      ) : (
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-3 min-w-max">
            {STAGES.map((stage) => {
              const stageDeals = visibleDeals.filter((d) => d.stage === stage.key);
              const stageTotal = stageDeals.reduce((s, d) => s + (d.value ?? 0), 0);
              return (
                <div
                  key={stage.key}
                  className="w-60 flex-shrink-0 flex flex-col"
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, stage.key)}
                >
                  {/* Column header */}
                  <div className={`${stage.headerBg} rounded-t-lg px-3 py-2.5 border border-b-0 border-border`}>
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-bold uppercase tracking-wide ${stage.textColor}`}>
                        {stage.label}
                      </span>
                      <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full ${stage.bgColor} ${stage.textColor} border border-current/20`}>
                        {stageDeals.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {fmt(stageTotal)}
                    </p>
                  </div>

                  {/* Drop zone + cards */}
                  <div
                    className={`border border-t-0 border-border rounded-b-lg ${stage.bgColor} p-2 space-y-2 min-h-[240px] flex-1`}
                  >
                    {stageDeals.length === 0 && (
                      <div className="flex items-center justify-center h-16 text-[11px] text-muted-foreground border border-dashed border-border/60 rounded-md">
                        Drop here
                      </div>
                    )}
                    {stageDeals.map((deal) => (
                      <DealCard key={deal.id} deal={deal} />
                    ))}
                    <button
                      onClick={() => {
                        setAddForm({ ...EMPTY_FORM(), stage: stage.key });
                        setProductsInput("");
                        setAddSheetOpen(true);
                      }}
                      className="w-full flex items-center justify-center gap-1 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-white/60 rounded-lg transition-colors border border-dashed border-border/60"
                    >
                      <Plus className="w-3 h-3" /> Add deal
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Detail Drawer ─────────────────────────────────────────────────────── */}
      <Sheet open={!!selectedDeal} onOpenChange={(o) => { if (!o) closeDetail(); }}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto flex flex-col gap-0 p-0">
          {selectedDeal && (
            <>
              <SheetHeader className="px-5 py-4 border-b border-border shrink-0">
                <SheetTitle className="text-base font-bold leading-tight pr-6">
                  {selectedDeal.deal_name}
                </SheetTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {selectedDeal.account_name ?? "—"} &middot; {selectedDeal.stage}
                </p>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                {/* Editable fields */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs text-muted-foreground">Deal Name</Label>
                    <Input
                      className="h-8 text-sm"
                      value={editForm.deal_name ?? ""}
                      onChange={(e) => setEditForm((p) => ({ ...p, deal_name: e.target.value }))}
                    />
                  </div>

                  <EditField label="Value (₹)" field="value" type="number" />
                  <EditField label="Probability (%)" field="probability" type="number" />

                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Stage</Label>
                    <Select
                      value={editForm.stage ?? "New"}
                      onValueChange={(v) => setEditForm((p) => ({ ...p, stage: v as DealStage }))}
                    >
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STAGE_KEYS.map((k) => (
                          <SelectItem key={k} value={k}>{k}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Currency</Label>
                    <Select
                      value={editForm.currency ?? "INR"}
                      onValueChange={(v) => setEditForm((p) => ({ ...p, currency: v }))}
                    >
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map((c) => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <EditField label="Close Date" field="expected_close_date" type="date" />

                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Source</Label>
                    <Select
                      value={editForm.source ?? ""}
                      onValueChange={(v) => setEditForm((p) => ({ ...p, source: v }))}
                    >
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue placeholder="Select source" />
                      </SelectTrigger>
                      <SelectContent>
                        {SOURCES.map((s) => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs text-muted-foreground">Products (comma-separated)</Label>
                    <Input
                      className="h-8 text-sm"
                      value={(editForm.products ?? []).join(", ")}
                      onChange={(e) =>
                        setEditForm((p) => ({
                          ...p,
                          products: e.target.value.split(",").map((x) => x.trim()).filter(Boolean),
                        }))
                      }
                    />
                  </div>

                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs text-muted-foreground">Notes</Label>
                    <Textarea
                      className="text-sm resize-none"
                      rows={3}
                      value={editForm.notes ?? ""}
                      onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
                    />
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={handleSaveChanges}
                    disabled={saving}
                  >
                    {saving ? "Saving…" : "Save Changes"}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={handleDelete}
                    disabled={deleting}
                    className="gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {deleting ? "Deleting…" : "Delete"}
                  </Button>
                </div>

                {/* Activity Log / Comments */}
                <div className="border-t border-border pt-4">
                  <div className="flex items-center gap-2 mb-3">
                    <MessageSquare className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-semibold">Activity Log / Comments</span>
                    {comments.length > 0 && (
                      <span className="text-xs text-muted-foreground">({comments.length})</span>
                    )}
                  </div>

                  {commentsLoading ? (
                    <p className="text-xs text-muted-foreground py-3">Loading comments…</p>
                  ) : comments.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-3 italic">
                      No comments yet. Be the first to add one.
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                      {comments.map((c) => (
                        <div key={c.id} className="flex gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                            {(c.author_name ?? "?")[0].toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-baseline gap-2 flex-wrap">
                              <span className="text-xs font-semibold">{c.author_name ?? "Unknown"}</span>
                              <span className="text-[10px] text-muted-foreground">{fmtTs(c.created_at)}</span>
                            </div>
                            <p className="text-sm mt-0.5 text-foreground/90 whitespace-pre-wrap break-words">
                              {c.comment}
                            </p>
                          </div>
                        </div>
                      ))}
                      <div ref={commentsEndRef} />
                    </div>
                  )}

                  {/* Add comment */}
                  <div className="mt-3 flex gap-2 items-end">
                    <Textarea
                      className="flex-1 text-sm resize-none"
                      rows={2}
                      placeholder="Write a comment…"
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleAddComment();
                      }}
                    />
                    <Button
                      size="sm"
                      onClick={handleAddComment}
                      disabled={addingComment || !newComment.trim()}
                      className="shrink-0 gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {addingComment ? "Sending…" : "Add Comment"}
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">Ctrl+Enter to submit</p>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* ── Add Deal Sheet ────────────────────────────────────────────────────── */}
      <Sheet open={addSheetOpen} onOpenChange={(o) => { if (!o) { setAddSheetOpen(false); } }}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto flex flex-col gap-0 p-0">
          <SheetHeader className="px-5 py-4 border-b border-border shrink-0">
            <SheetTitle className="text-base font-bold">Add New Deal</SheetTitle>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Deal Name *</Label>
              <Input
                className="h-8 text-sm"
                placeholder="e.g. Acme Inc CRM Pro"
                value={addForm.deal_name ?? ""}
                onChange={(e) => setAddForm((p) => ({ ...p, deal_name: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Account ID</Label>
                <Input
                  className="h-8 text-sm"
                  type="number"
                  placeholder="Account ID"
                  value={addForm.account_id ?? ""}
                  onChange={(e) =>
                    setAddForm((p) => ({
                      ...p,
                      account_id: e.target.value ? Number(e.target.value) : undefined,
                    }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Contact ID</Label>
                <Input
                  className="h-8 text-sm"
                  type="number"
                  placeholder="Contact ID"
                  value={addForm.contact_id ?? ""}
                  onChange={(e) =>
                    setAddForm((p) => ({
                      ...p,
                      contact_id: e.target.value ? Number(e.target.value) : undefined,
                    }))
                  }
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Value</Label>
                <Input
                  className="h-8 text-sm"
                  type="number"
                  placeholder="0"
                  value={addForm.value ?? ""}
                  onChange={(e) => setAddForm((p) => ({ ...p, value: Number(e.target.value) }))}
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Currency</Label>
                <Select
                  value={addForm.currency ?? "INR"}
                  onValueChange={(v) => setAddForm((p) => ({ ...p, currency: v }))}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Stage</Label>
                <Select
                  value={addForm.stage ?? "New"}
                  onValueChange={(v) => setAddForm((p) => ({ ...p, stage: v as DealStage }))}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STAGE_KEYS.map((k) => (
                      <SelectItem key={k} value={k}>{k}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Probability (%)</Label>
                <Input
                  className="h-8 text-sm"
                  type="number"
                  min={0}
                  max={100}
                  value={addForm.probability ?? 20}
                  onChange={(e) => setAddForm((p) => ({ ...p, probability: Number(e.target.value) }))}
                />
              </div>

              <div className="col-span-2 space-y-1">
                <Label className="text-xs text-muted-foreground">Expected Close Date</Label>
                <Input
                  className="h-8 text-sm"
                  type="date"
                  value={addForm.expected_close_date ?? ""}
                  onChange={(e) => setAddForm((p) => ({ ...p, expected_close_date: e.target.value }))}
                />
              </div>

              <div className="col-span-2 space-y-1">
                <Label className="text-xs text-muted-foreground">Source</Label>
                <Select
                  value={addForm.source ?? "Website"}
                  onValueChange={(v) => setAddForm((p) => ({ ...p, source: v }))}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SOURCES.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-1">
                <Label className="text-xs text-muted-foreground">Products (comma-separated)</Label>
                <Input
                  className="h-8 text-sm"
                  placeholder="e.g. CRM Gold, Annual Maintenance"
                  value={productsInput}
                  onChange={(e) => setProductsInput(e.target.value)}
                />
              </div>

              <div className="col-span-2 space-y-1">
                <Label className="text-xs text-muted-foreground">Notes</Label>
                <Textarea
                  className="text-sm resize-none"
                  rows={3}
                  placeholder="Additional notes…"
                  value={addForm.notes ?? ""}
                  onChange={(e) => setAddForm((p) => ({ ...p, notes: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div className="px-5 py-4 border-t border-border flex gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => { setAddSheetOpen(false); setAddForm(EMPTY_FORM()); setProductsInput(""); }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="flex-1"
              onClick={handleAddDeal}
              disabled={addLoading || !addForm.deal_name?.trim()}
            >
              {addLoading ? "Adding…" : "Add Deal"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
